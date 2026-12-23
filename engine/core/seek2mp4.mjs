// Optional motion-render engine: seek2mp4 (Apache-2.0, https://github.com/TongDucThanhNam/seek2mp4).
// Not a dependency of this repo: the user installs the pinned version and points REELS_SEEK2MP4_CLI at it.
// seek2mp4 runs the page without a browser sandbox, so only pages generated locally belong here.

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { ReelsStudioError, ERROR_CODES } from './errors.mjs';
import { runCmd } from './exec.mjs';
import { withSafeTempDir } from './paths.mjs';

export const SEEK2MP4_VERSION = '0.2.9';
export const RENDER_ENGINES = Object.freeze(['playwright', 'seek2mp4']);

// Same chain and bitrate as scripts/render-html-motion.py, so both engines sound alike.
const AUDIO_FILTER = 'highpass=f=45,alimiter=limit=0.84:attack=7:release=80:level=disabled';

// Blocks every subresource and fetch that is not local. No frames: a child document would not inherit this.
const CSP = "default-src file: data: blob: 'unsafe-inline' 'unsafe-eval'; object-src 'none'; frame-src 'none'; form-action 'none'";

// CSP does not cover navigation. A guard for pages we generated, not a sandbox: a hostile page can undo it.
const NAV_GUARD = "<script>window.navigation&&navigation.addEventListener('navigate',e=>{if(!e.destination.sameDocument)e.preventDefault()});window.open=()=>null</script>";

const REMOTE_URL_RE = /(?:\b(?:https?|wss?|ftp):\/\/(?!www\.w3\.org\/)|(?:\b(?:src|href)\s*=\s*["']?|url\(\s*["']?)\/\/)[^\s"'<>)]*/i;

// Only these reach the renderer process: no API keys or tokens from the caller's shell.
const ENV_ALLOW_RE = /^(PATH|HOME|USER|LOGNAME|LANG|LANGUAGE|LC_.*|TZ|TMPDIR|TMP|TEMP|DISPLAY|XDG_.*|SYSTEMROOT|WINDIR|APPDATA|LOCALAPPDATA|USERPROFILE|PATHEXT|COMSPEC|SEEK2MP4_.*|ELECTRON_OVERRIDE_DIST_PATH)$/i;

export function findRemoteUrl(html) {
  const m = REMOTE_URL_RE.exec(String(html));
  return m ? m[0] : null;
}

export function withCsp(html) {
  const meta = `<meta http-equiv="Content-Security-Policy" content="${CSP}">`;
  // Must come before the first script or stylesheet, so put it right after the doctype.
  const doctype = /^\uFEFF?(?:\s|<!--(?:(?!-->)[\s\S])*-->)*<!doctype[^>]*>/i.exec(html);
  const at = doctype ? doctype[0].length : 0;
  return html.slice(0, at) + meta + NAV_GUARD + html.slice(at);
}

export function scrubbedEnv(env = process.env) {
  const out = {};
  // A key set to undefined is dropped by child_process, which overrides the inherited value.
  for (const key of Object.keys(env)) out[key] = ENV_ALLOW_RE.test(key) ? env[key] : undefined;
  return out;
}

export function resolveSeek2mp4Cli(env = process.env) {
  const cli = env.REELS_SEEK2MP4_CLI ? path.resolve(env.REELS_SEEK2MP4_CLI) : '';
  const hint = `Install it (npm install seek2mp4@${SEEK2MP4_VERSION}), run "seek2mp4 setup" once, `
    + 'and set REELS_SEEK2MP4_CLI to node_modules/seek2mp4/dist/cli.js. See docs/seek2mp4.md.';
  if (!cli || !fs.existsSync(cli)) {
    throw new ReelsStudioError(ERROR_CODES.TOOL_MISSING, `seek2mp4 not found. ${hint}`, { exitCode: 2 });
  }
  let pkg = null;
  try {
    pkg = JSON.parse(fs.readFileSync(path.join(path.dirname(cli), '..', 'package.json'), 'utf8'));
  } catch { /* reported below */ }
  if (pkg?.name !== 'seek2mp4' || pkg?.version !== SEEK2MP4_VERSION) {
    throw new ReelsStudioError(
      ERROR_CODES.TOOL_MISSING,
      `REELS_SEEK2MP4_CLI must be seek2mp4 ${SEEK2MP4_VERSION}, found ${pkg?.name ?? 'unknown'} ${pkg?.version ?? ''}. ${hint}`,
      { exitCode: 2 },
    );
  }
  return cli;
}

async function audioSeconds(file) {
  const res = await runCmd('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file], {
    timeoutMs: 30_000,
  });
  return Number.parseFloat(String(res.stdout).trim());
}

export async function renderWithSeek2mp4({ html, out, width, height, fps, duration, audio, contactSheet, query }) {
  const cli = resolveSeek2mp4Cli();
  if (!(duration > 0)) {
    throw new ReelsStudioError(ERROR_CODES.INPUT_INVALID, '--engine seek2mp4 needs --duration <seconds>');
  }
  const source = fs.readFileSync(html, 'utf8');
  const remote = findRemoteUrl(source);
  if (remote) {
    throw new ReelsStudioError(
      ERROR_CODES.SOURCE_INVALID,
      `seek2mp4 only renders self-contained local pages, found an external link: ${remote}. Use --engine playwright.`,
    );
  }

  await withSafeTempDir('reels-seek2mp4-', async (tmp) => {
    let seconds = duration;
    let audioTrack = '';
    if (audio) {
      // The Playwright engine ends the video with the shorter stream (-shortest). Keep that.
      const len = await audioSeconds(audio);
      if (Number.isFinite(len) && len > 0) seconds = Math.min(duration, len);
      audioTrack = path.join(tmp, 'audio.m4a');
      await runCmd('ffmpeg', [
        '-y', '-hide_banner', '-loglevel', 'error', '-i', audio, '-vn', '-t', String(seconds),
        '-af', AUDIO_FILTER, '-c:a', 'aac', '-b:a', '256k', '-ar', '48000', '-ac', '2', audioTrack,
      ], { timeoutMs: 120_000 });
    }

    // The guarded copy sits beside the original so relative asset paths keep working.
    const guarded = path.join(path.dirname(html), `.seek2mp4-${crypto.randomBytes(6).toString('hex')}.html`);
    fs.writeFileSync(guarded, withCsp(source), { flag: 'wx' });
    try {
      const args = [
        cli, 'render', guarded, '-o', out,
        '--width', String(width), '--height', String(height), '--fps', String(fps),
        '--duration', String(seconds), '--crf', '16',
      ];
      if (audioTrack) args.push('--audio', audioTrack);
      if (query) args.push('--query', String(query).replace(/^\?/, ''));
      const workers = Number.parseInt(process.env.REELS_SEEK2MP4_WORKERS ?? '', 10);
      if (workers > 0) args.push('--workers', String(workers));
      await runCmd(process.execPath, args, {
        timeoutMs: 600_000,
        errorCode: ERROR_CODES.RENDER_FAILED,
        env: scrubbedEnv(),
      });
    } finally {
      fs.rmSync(guarded, { force: true });
    }

    if (contactSheet) {
      fs.mkdirSync(path.dirname(contactSheet), { recursive: true });
      await runCmd('ffmpeg', [
        '-y', '-hide_banner', '-loglevel', 'error', '-i', out,
        '-vf', `fps=${(12 / Math.max(seconds, 0.5)).toFixed(4)},scale=360:-1,tile=4x3:padding=6:color=#0b0f19`,
        '-frames:v', '1', contactSheet,
      ], { timeoutMs: 120_000 });
    }
  });
}
