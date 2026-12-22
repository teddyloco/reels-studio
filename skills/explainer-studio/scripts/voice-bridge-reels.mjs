#!/usr/bin/env node
// MIT License — Explainer Studio Voice & Alignment Bridge (Reels Studio 48kHz)
// 1. Directs speech via `reels-studio voice-direct`
// 2. Synthesizes 48kHz stereo WAV via `reels-studio tts --provider vieneu` or `--provider gemini` (NEVER `say`/`espeak`)
// 3. Aligns true spoken timestamps via `reels-studio` local-asr.py (faster-whisper) onto clean orthographic script text
// 4. Produces broadcast-mastered `-14 LUFS` / `TP <= -1.5 dBTP` WAV + `subtitles.json` + `scene-timings.json`

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const REELS_ROOT = path.resolve(__dirname, '../../..');
const REELS_BIN = path.join(REELS_ROOT, 'bin', 'reels-studio.mjs');
const LOCAL_ASR_SCRIPT = path.join(REELS_ROOT, 'scripts', 'local-asr.py');

function parseCliArgs(argv) {
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) continue;
    const eq = a.indexOf('=');
    if (eq !== -1) {
      flags[a.slice(2, eq)] = a.slice(eq + 1);
      continue;
    }
    const key = a.slice(2);
    const next = argv[i + 1];
    if (next !== undefined && !next.startsWith('--')) {
      flags[key] = next;
      i++;
    } else {
      flags[key] = true;
    }
  }
  return flags;
}

function foldToken(tok) {
  return String(tok || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function tokenizeWords(text) {
  return String(text || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

function splitCleanPhrases(text, maxWords = 10) {
  const rawSentences = String(text || '')
    .replace(/\r\n/g, '\n')
    .split(/(?<=[.!?;:\n])\s+/)
    .map((s) => s.replace(/\s+/g, ' ').trim())
    .filter(Boolean);

  const chunks = [];
  for (const sent of rawSentences) {
    const words = tokenizeWords(sent);
    if (words.length <= maxWords) {
      chunks.push(sent);
      continue;
    }
    // Split at commas first if possible
    const subParts = sent.split(/(?<=,)\s+/).map((p) => p.trim()).filter(Boolean);
    for (const part of subParts) {
      const pw = tokenizeWords(part);
      if (pw.length <= maxWords) {
        chunks.push(part);
      } else {
        for (let i = 0; i < pw.length; i += maxWords) {
          chunks.push(pw.slice(i, i + maxWords).join(' '));
        }
      }
    }
  }
  return chunks.filter((c) => tokenizeWords(c).length > 0);
}

function parseTrailingJson(stdout) {
  const lines = String(stdout || '').trim().split(/\r?\n/).filter(Boolean);
  for (let i = lines.length - 1; i >= 0; i--) {
    const candidate = lines.slice(i).join('\n');
    try {
      return JSON.parse(candidate);
    } catch {
      // keep scanning upward
    }
  }
  return null;
}

export function probeAudio(filePath) {
  const probe = spawnSync('ffprobe', [
    '-v', 'error',
    '-show_entries', 'format=duration,size:stream=codec_name,sample_rate,channels',
    '-of', 'json',
    filePath,
  ], { encoding: 'utf8' });
  if (probe.status !== 0) {
    throw new Error(`ffprobe failed for ${filePath}: ${probe.stderr}`);
  }
  const info = JSON.parse(probe.stdout);
  const st = (info.streams || []).find((s) => s.sample_rate) || {};
  const vol = spawnSync('ffmpeg', [
    '-hide_banner', '-i', filePath, '-af', 'volumedetect', '-f', 'null', '-',
  ], { encoding: 'utf8' });
  const volText = `${vol.stdout || ''}\n${vol.stderr || ''}`;
  const meanMatch = volText.match(/mean_volume:\s*([-0-9.]+)\s*dB/);
  const maxMatch = volText.match(/max_volume:\s*([-0-9.]+)\s*dB/);
  return {
    duration_sec: Number(Number(info?.format?.duration || 0).toFixed(3)),
    size_bytes: Number(info?.format?.size || 0),
    codec: st.codec_name || null,
    sample_rate: st.sample_rate ? Number(st.sample_rate) : null,
    channels: st.channels ? Number(st.channels) : null,
    mean_volume_db: meanMatch ? Number(meanMatch[1]) : null,
    max_volume_db: maxMatch ? Number(maxMatch[1]) : null,
  };
}

export function measureEbur128(filePath) {
  const res = spawnSync('ffmpeg', [
    '-hide_banner', '-i', filePath,
    '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json',
    '-f', 'null', '-',
  ], { encoding: 'utf8' });
  const combined = `${res.stdout || ''}\n${res.stderr || ''}`;
  const m = combined.match(/\{[\s\S]*?"input_i"[\s\S]*?\}/);
  if (!m) return null;
  try {
    return JSON.parse(m[0]);
  } catch {
    return null;
  }
}

export function masterBroadcastAudio({ voiceWav, outWav, bgmPath = null, bgmGainDb = -23, durationSec = null }) {
  const voiceStats = probeAudio(voiceWav);
  const totalDur = durationSec || voiceStats.duration_sec;
  const tmpPre = `${outWav}.pre.wav`;

  if (bgmPath && fs.existsSync(bgmPath)) {
    const fadeStart = Math.max(0, totalDur - 1.5).toFixed(3);
    const filter = [
      `[0:a]aformat=sample_rates=48000:channel_layouts=stereo,apad=whole_dur=${totalDur.toFixed(3)},atrim=duration=${totalDur.toFixed(3)},asplit=2[vo_mix][vo_sc]`,
      `[1:a]aformat=sample_rates=48000:channel_layouts=stereo,aloop=loop=-1:size=2147483647,atrim=duration=${totalDur.toFixed(3)},lowpass=f=1200,volume=${bgmGainDb}dB,afade=t=in:st=0:d=0.4,afade=t=out:st=${fadeStart}:d=1.5[bgm]`,
      '[bgm][vo_sc]sidechaincompress=threshold=0.03:ratio=5:attack=15:release=220[bgm_duck]',
      '[vo_mix][bgm_duck]amix=inputs=2:duration=longest:normalize=0[pre]',
    ].join(';');
    const mixRes = spawnSync('ffmpeg', [
      '-y', '-hide_banner', '-loglevel', 'error',
      '-i', voiceWav, '-i', bgmPath,
      '-filter_complex', filter,
      '-map', '[pre]', '-ar', '48000', '-ac', '2', '-c:a', 'pcm_s16le', tmpPre,
    ], { encoding: 'utf8' });
    if (mixRes.status !== 0) {
      throw new Error(`BGM ducking mix failed: ${mixRes.stderr}`);
    }
  } else {
    const copyRes = spawnSync('ffmpeg', [
      '-y', '-hide_banner', '-loglevel', 'error',
      '-i', voiceWav, '-ar', '48000', '-ac', '2', '-c:a', 'pcm_s16le', tmpPre,
    ], { encoding: 'utf8' });
    if (copyRes.status !== 0) {
      throw new Error(`Voice format convert failed: ${copyRes.stderr}`);
    }
  }

  // Pass 1 measure integrated loudness + true peak
  const m1 = measureEbur128(tmpPre);
  const inputI = Number.parseFloat(m1?.input_i ?? '-20');
  const gainDb = Number.isFinite(inputI) ? (-14.0 - inputI) : 0;
  const clampedGain = Math.max(-18, Math.min(24, gainDb));

  // Pass 2 pure linear gain + 192kHz oversampled true-peak brickwall limiter (-1.8 dBTP margin to guarantee <= -1.5 dBTP)
  const af = [
    `volume=${clampedGain.toFixed(3)}dB`,
    'aresample=192000',
    'alimiter=limit=0.8128:attack=5:release=50:level=disabled',
    'aresample=48000',
  ].join(',');
  const normRes = spawnSync('ffmpeg', [
    '-y', '-hide_banner', '-loglevel', 'error',
    '-i', tmpPre, '-af', af,
    '-ar', '48000', '-ac', '2', '-c:a', 'pcm_s16le', outWav,
  ], { encoding: 'utf8' });
  try {
    fs.unlinkSync(tmpPre);
  } catch {}
  if (normRes.status !== 0) {
    throw new Error(`Broadcast linear mastering failed: ${normRes.stderr}`);
  }
  const measuredOut = measureEbur128(outWav);
  return {
    out_wav: outWav,
    linear_gain_db: Number(clampedGain.toFixed(3)),
    measured_lufs: measuredOut ? Number.parseFloat(measuredOut.input_i) : null,
    measured_tp_dbtp: measuredOut ? Number.parseFloat(measuredOut.input_tp) : null,
    stats: probeAudio(outWav),
  };
}

function resolveWhisperPython() {
  const envPy = String(process.env.REELS_STUDIO_VIENEU_PYTHON || process.env.VIENEU_PYTHON || '').trim();
  if (envPy && fs.existsSync(envPy)) return envPy;
  const doc = spawnSync(process.execPath, [REELS_BIN, 'doctor'], { encoding: 'utf8' });
  if (doc.status === 0) {
    const parsed = parseTrailingJson(doc.stdout);
    const p = parsed?.tools?.['faster-whisper']?.path || parsed?.tools?.['vieneu-tts']?.path;
    if (p && fs.existsSync(p)) return p;
  }
  return 'python3';
}

export function alignWordsMonotonic(groundWords, asrWords, totalDuration) {
  const n = groundWords.length;
  const m = asrWords.length;
  if (n === 0) return [];
  if (m === 0) {
    const dur = Math.max(1, totalDuration);
    return groundWords.map((w, idx) => ({
      word: w,
      start: Number(((idx / n) * dur).toFixed(3)),
      end: Number((((idx + 1) / n) * dur).toFixed(3)),
    }));
  }

  const gNorm = groundWords.map(foldToken);
  const aNorm = asrWords.map((w) => foldToken(w.word));

  // Anchor matching via monotonic greedy + LCS window + smooth linear interpolation for unmatched stretches
  const anchors = [];
  let ai = 0;
  for (let gi = 0; gi < n && ai < m; gi++) {
    if (!gNorm[gi]) continue;
    const searchLimit = Math.min(m, ai + 10);
    for (let k = ai; k < searchLimit; k++) {
      if (aNorm[k] && (aNorm[k] === gNorm[gi] || (gNorm[gi].length >= 4 && aNorm[k].includes(gNorm[gi].slice(0, 4))))) {
        anchors.push({ gi, start: asrWords[k].start, end: asrWords[k].end });
        ai = k + 1;
        break;
      }
    }
  }

  if (anchors.length < Math.max(3, Math.floor(n * 0.15))) {
    // Weighted proportional fallback over total active speech span
    const speechStart = asrWords[0].start;
    const speechEnd = asrWords[m - 1].end;
    const weights = groundWords.map((w) => Math.max(1, w.length));
    const totalW = weights.reduce((a, b) => a + b, 0);
    let cursor = speechStart;
    return groundWords.map((w, idx) => {
      const span = (weights[idx] / totalW) * Math.max(0.5, speechEnd - speechStart);
      const st = cursor;
      const en = cursor + span;
      cursor = en;
      return { word: w, start: Number(st.toFixed(3)), end: Number(en.toFixed(3)) };
    });
  }

  // Interpolate timestamps for all ground words using anchors
  const result = new Array(n);
  const firstStart = anchors[0].gi === 0 ? anchors[0].start : Math.max(0, asrWords[0].start);
  const lastEnd = anchors[anchors.length - 1].gi === n - 1
    ? anchors[anchors.length - 1].end
    : Math.max(anchors[anchors.length - 1].end, asrWords[m - 1].end);

  const pts = [
    { gi: -1, start: firstStart, end: firstStart },
    ...anchors,
    { gi: n, start: lastEnd, end: lastEnd },
  ];

  for (let p = 0; p < pts.length - 1; p++) {
    const left = pts[p];
    const right = pts[p + 1];
    if (left.gi >= 0 && left.gi < n) {
      result[left.gi] = { word: groundWords[left.gi], start: left.start, end: left.end };
    }
    const gap = right.gi - left.gi - 1;
    if (gap > 0) {
      const spanStart = left.gi < 0 ? firstStart : left.end;
      const spanEnd = Math.max(spanStart + 0.05 * gap, right.start);
      const weights = [];
      for (let k = left.gi + 1; k < right.gi; k++) weights.push(Math.max(1, groundWords[k].length));
      const sumW = weights.reduce((a, b) => a + b, 0);
      let cursor = spanStart;
      for (let idx = 0; idx < gap; idx++) {
        const gi = left.gi + 1 + idx;
        const step = (weights[idx] / sumW) * (spanEnd - spanStart);
        result[gi] = {
          word: groundWords[gi],
          start: Number(cursor.toFixed(3)),
          end: Number((cursor + step).toFixed(3)),
        };
        cursor += step;
      }
    }
  }
  return result;
}

function synthViaReelsGemini({ textPath, scriptText, emotion, voice = 'Charon', outWav }) {
  const ttsArgs = [
    REELS_BIN, 'tts',
    '--provider', 'gemini',
    '--voice', voice,
    '--emotion', emotion,
    '--text', textPath ? `@${textPath}` : scriptText,
    '--out', outWav,
  ];
  const run = spawnSync(process.execPath, ttsArgs, { encoding: 'utf8', timeout: 240_000 });
  const parsed = parseTrailingJson(run.stdout);
  if (run.status === 0 && parsed?.ok && fs.existsSync(outWav)) {
    return { ok: true, provider: 'gemini', voice, sample_rate: 48000, ...parsed };
  }
  throw new Error(parsed?.error || run.stderr || run.stdout || `reels tts --provider gemini failed (exit ${run.status})`);
}

async function main() {
  const flags = parseCliArgs(process.argv.slice(2));
  const pretty = Boolean(flags.pretty);
  const emit = (obj, code = 0) => {
    process.stdout.write(`${JSON.stringify(obj, null, pretty ? 2 : 0)}\n`);
    process.exit(code);
  };

  if (!flags.text || !flags.out) {
    emit({
      ok: false,
      error: 'Usage: voice-bridge-reels.mjs --text <@narration.txt> --out <narration_raw.wav> [--subtitles-out subtitles.json] [--timings-out scene-timings.json] [--master-out voice-master-preview.wav] [--bgm bgm.mp3] [--provider auto|vieneu|gemini] [--voice "Thanh Bình"] [--emotion storyteller] [--fps 30] [--pretty]',
    }, 2);
  }

  let textPath = null;
  let scriptText = String(flags.text);
  if (scriptText.startsWith('@')) {
    textPath = path.resolve(scriptText.slice(1));
    scriptText = fs.readFileSync(textPath, 'utf8').trim();
  }
  if (!scriptText) {
    emit({ ok: false, error: 'Narration text is empty' }, 2);
  }

  const outWav = path.resolve(String(flags.out));
  fs.mkdirSync(path.dirname(outWav), { recursive: true });
  const providerPref = String(flags.provider || 'auto').toLowerCase();
  const emotion = String(flags.emotion || 'storyteller');
  const voiceVieneu = String(flags.voice || 'Thanh Bình');
  const voiceGemini = String(flags['gemini-voice'] || 'Charon');
  const fps = Number(flags.fps || 30);
  const tailPadSec = Number(flags['tail-pad'] || 1.6);

  // 1. Voice Direction via reels-studio
  const baseNoExt = outWav.replace(/\.(wav|mp3)$/i, '');
  const vdRes = spawnSync(process.execPath, [
    REELS_BIN, 'voice-direct',
    '--text', textPath ? `@${textPath}` : scriptText,
    '--emotion', emotion,
    '--voice', voiceVieneu,
  ], { encoding: 'utf8' });
  const directorNotes = vdRes.status === 0 ? parseTrailingJson(vdRes.stdout) : null;
  const directorNotesPath = `${baseNoExt}.director-notes.json`;
  if (directorNotes) {
    fs.writeFileSync(directorNotesPath, `${JSON.stringify(directorNotes, null, 2)}\n`, 'utf8');
  }

  // 2. Synthesize 48kHz voice (strictly VieNeu or Gemini 48kHz — NEVER `say` or `espeak`)
  let ttsMeta = null;
  let vieneuErr = null;
  if (flags['reuse-voice'] && fs.existsSync(outWav)) {
    const existingStats = probeAudio(outWav);
    if (existingStats.sample_rate === 48000 && existingStats.duration_sec >= 3) {
      ttsMeta = { provider: 'reused-48khz', sample_rate: 48000, reused: true };
    }
  }
  if (!ttsMeta && (providerPref === 'auto' || providerPref === 'vieneu')) {
    const ttsArgs = [
      REELS_BIN, 'tts',
      '--provider', 'vieneu',
      '--mode', String(flags.mode || 'v3turbo'),
      '--voice', voiceVieneu,
      '--emotion', emotion,
      '--text', textPath ? `@${textPath}` : scriptText,
      '--out', outWav,
    ];
    if (flags['allow-download'] !== 'false') ttsArgs.push('--allow-download');
    const ttsRun = spawnSync(process.execPath, ttsArgs, { encoding: 'utf8', timeout: 240_000 });
    const parsed = parseTrailingJson(ttsRun.stdout);
    if (ttsRun.status === 0 && parsed?.ok && fs.existsSync(outWav)) {
      ttsMeta = { provider: 'vieneu', mode: flags.mode || 'v3turbo', voice: voiceVieneu, ...parsed };
    } else {
      vieneuErr = parsed?.error || ttsRun.stderr || ttsRun.stdout || `exit ${ttsRun.status}`;
    }
  }

  if (!ttsMeta && (providerPref === 'auto' || providerPref === 'gemini')) {
    try {
      ttsMeta = synthViaReelsGemini({
        textPath,
        scriptText,
        emotion,
        voice: voiceGemini,
        outWav,
      });
      if (vieneuErr) ttsMeta.vieneu_fallback_reason = String(vieneuErr).slice(0, 240);
    } catch (err) {
      emit({
        ok: false,
        error: 'Both VieNeu-TTS v3 Turbo and Gemini 48kHz TTS failed (refusing robotic fallback like say/espeak).',
        vieneu_error: vieneuErr ? String(vieneuErr).slice(0, 300) : null,
        gemini_error: err?.message || String(err),
      }, 1);
    }
  }

  if (!ttsMeta || !fs.existsSync(outWav)) {
    emit({ ok: false, error: 'No 48kHz audio produced', vieneu_error: vieneuErr }, 1);
  }

  const audioStats = probeAudio(outWav);
  if (audioStats.sample_rate !== 48000 || audioStats.duration_sec < 3 || (audioStats.mean_volume_db ?? -99) < -50) {
    emit({ ok: false, error: 'Synthesized audio failed 48kHz / loudness sanity check', audioStats }, 1);
  }

  // 3. Word-level alignment using faster-whisper + clean ground-truth script text
  const pyBin = resolveWhisperPython();
  const asrRun = spawnSync(pyBin, [
    LOCAL_ASR_SCRIPT,
    '--audio', outWav,
    '--lang', 'vi',
    '--model', String(flags['asr-model'] || 'small'),
    '--engine', 'faster-whisper',
    '--allow-download',
  ], { encoding: 'utf8', timeout: 240_000 });

  const asrJson = asrRun.status === 0 ? parseTrailingJson(asrRun.stdout) : null;
  const asrWords = (asrJson?.segments || []).flatMap((seg) => seg.words || []);

  // Split narration into paragraph blocks (= scenes)
  const paragraphs = scriptText
    .replace(/\r\n/g, '\n')
    .split(/\n{2,}/)
    .map((p) => p.replace(/\s+/g, ' ').trim())
    .filter(Boolean);

  const groundWords = tokenizeWords(paragraphs.join(' '));
  const alignedWords = alignWordsMonotonic(groundWords, asrWords, audioStats.duration_sec);

  // Build scene-timings.json from paragraph word spans
  const scenes = [];
  let wordOffset = 0;
  for (let i = 0; i < paragraphs.length; i++) {
    const pWords = tokenizeWords(paragraphs[i]);
    const slice = alignedWords.slice(wordOffset, wordOffset + pWords.length);
    wordOffset += pWords.length;
    const rawStart = i === 0 ? 0 : (slice[0]?.start ?? (scenes[i - 1]?.endSec ?? 0));
    const rawEnd = slice[slice.length - 1]?.end ?? audioStats.duration_sec;
    scenes.push({
      index: i + 1,
      id: `scene-${String(i + 1).padStart(2, '0')}`,
      text: paragraphs[i],
      wordCount: pWords.length,
      startSec: Number(rawStart.toFixed(3)),
      endSec: Number(rawEnd.toFixed(3)),
    });
  }

  // Smooth contiguous scene boundaries at 30fps without overlaps or gaps
  const totalSec = Number((audioStats.duration_sec + tailPadSec).toFixed(3));
  for (let i = 0; i < scenes.length; i++) {
    const startSec = i === 0 ? 0 : scenes[i - 1].endSec;
    const endSec = i < scenes.length - 1
      ? Number(((scenes[i].endSec + scenes[i + 1].startSec) / 2).toFixed(3))
      : totalSec;
    const startFrame = Math.round(startSec * fps);
    const endFrame = i < scenes.length - 1
      ? Math.round(endSec * fps)
      : Math.ceil(totalSec * fps);
    scenes[i].startSec = Number((startFrame / fps).toFixed(3));
    scenes[i].endSec = Number((endFrame / fps).toFixed(3));
    scenes[i].startFrame = startFrame;
    scenes[i].durationInFrames = Math.max(30, endFrame - startFrame);
  }

  // Build clean Vietnamese subtitles.json (max 10 words per cue, 100% clean script spelling)
  const phrases = [];
  for (const para of paragraphs) {
    phrases.push(...splitCleanPhrases(para, 10));
  }
  const subtitles = [];
  let pCursor = 0;
  for (let i = 0; i < phrases.length; i++) {
    const pw = tokenizeWords(phrases[i]);
    const slice = alignedWords.slice(pCursor, pCursor + pw.length);
    pCursor += pw.length;
    const st = slice[0]?.start ?? (subtitles[i - 1]?.end ?? 0);
    const en = Math.max(st + 0.4, slice[slice.length - 1]?.end ?? st + 1.2);
    subtitles.push({
      id: i + 1,
      start: Number(st.toFixed(3)),
      end: Number(en.toFixed(3)),
      startFrame: Math.round(st * fps),
      endFrame: Math.round(en * fps),
      text: phrases[i],
    });
  }
  for (let i = 0; i < subtitles.length - 1; i++) {
    if (subtitles[i].end > subtitles[i + 1].start) {
      const mid = Number(((subtitles[i].end + subtitles[i + 1].start) / 2).toFixed(3));
      subtitles[i].end = mid;
      subtitles[i].endFrame = Math.round(mid * fps);
      subtitles[i + 1].start = mid;
      subtitles[i + 1].startFrame = Math.round(mid * fps);
    }
  }

  const subtitlesPath = path.resolve(String(flags['subtitles-out'] || path.join(path.dirname(outWav), 'subtitles.json')));
  const timingsPath = path.resolve(String(flags['timings-out'] || path.join(path.dirname(outWav), 'scene-timings.json')));
  fs.mkdirSync(path.dirname(subtitlesPath), { recursive: true });
  fs.mkdirSync(path.dirname(timingsPath), { recursive: true });

  fs.writeFileSync(subtitlesPath, `${JSON.stringify({ ok: true, fps, durationSec: totalSec, cues: subtitles }, null, 2)}\n`, 'utf8');
  fs.writeFileSync(timingsPath, `${JSON.stringify({
    ok: true,
    fps,
    speechDurationSec: audioStats.duration_sec,
    totalDurationSec: totalSec,
    totalFrames: scenes.reduce((acc, s) => acc + s.durationInFrames, 0),
    asrEngine: asrJson?.engine || 'fallback-weighted',
    asrModel: asrJson?.model || null,
    asrWordsCount: asrWords.length,
    scenes,
  }, null, 2)}\n`, 'utf8');

  let masterReport = null;
  if (flags['master-out']) {
    const masterOut = path.resolve(String(flags['master-out']));
    masterReport = masterBroadcastAudio({
      voiceWav: outWav,
      outWav: masterOut,
      bgmPath: flags.bgm ? path.resolve(String(flags.bgm)) : null,
      durationSec: totalSec,
    });
  }

  emit({
    ok: true,
    tts: ttsMeta,
    audio_stats: audioStats,
    director_notes_path: directorNotes ? directorNotesPath : null,
    subtitles_path: subtitlesPath,
    timings_path: timingsPath,
    master_preview: masterReport,
    total_frames_30fps: scenes.reduce((acc, s) => acc + s.durationInFrames, 0),
    scenes_count: scenes.length,
    cues_count: subtitles.length,
  }, 0);
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  main();
}
