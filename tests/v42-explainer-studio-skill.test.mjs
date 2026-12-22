import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  assertSafeDownloadUrl,
  compileArtDirectorPrompt,
  defaultSizeForAspect,
  generateGptImage,
  inspectPngBuffer,
  loadArtDirectorCompiler,
  parseReservationOrAuthBlock,
  resolveSafeOutputPath,
} from '../skills/explainer-studio/scripts/art-director-gpt-image.mjs';
import { alignWordsMonotonic } from '../skills/explainer-studio/scripts/voice-bridge-reels.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');
const SKILL_DIR = path.join(REPO_ROOT, 'skills', 'explainer-studio');

function makeValidPngBuffer(width = 1536, height = 1024) {
  const chunks = [];
  chunks.push(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));

  const ihdr = Buffer.alloc(25);
  ihdr.writeUInt32BE(13, 0);
  ihdr.write('IHDR', 4, 'ascii');
  ihdr.writeUInt32BE(width, 8);
  ihdr.writeUInt32BE(height, 12);
  ihdr[16] = 8;
  ihdr[17] = 2;
  chunks.push(ihdr);

  const idatPayload = Buffer.alloc(1100, 0x42);
  const idat = Buffer.alloc(12 + idatPayload.length);
  idat.writeUInt32BE(idatPayload.length, 0);
  idat.write('IDAT', 4, 'ascii');
  idatPayload.copy(idat, 8);
  chunks.push(idat);

  const iend = Buffer.alloc(12);
  iend.writeUInt32BE(0, 0);
  iend.write('IEND', 4, 'ascii');
  chunks.push(iend);

  return Buffer.concat(chunks);
}

describe('Reels Studio v4.2 — Explainer Studio Skill & OpenAI-Compatible GPT Image Bridge', () => {
  test('1. skills/explainer-studio hygiene: SKILL.md 201..4096 B, PLAYBOOK.md > 4096 B, MIT + SIL OFL-1.1 notice, 0 leaks, 0 unverified audio', () => {
    const hanRe = /[\u4E00-\u9FFF\u3400-\u4DBF]/;
    const localUserPathRe = /\/Users\/[a-zA-Z0-9._-]+/;
    const forbiddenInternalRe = /ags-gateway-shield|content-image-studio\.key|\.omp\/agent\/models\.yml|cx-agents-only|AGENTSEA ATLAS|AgentSeaHandwriting|animated-shorts|LicenseRef-AgentSea-Proprietary/i;

    const skillMdPath = path.join(SKILL_DIR, 'SKILL.md');
    const playbookPath = path.join(SKILL_DIR, 'PLAYBOOK.md');
    const licensePath = path.join(SKILL_DIR, 'LICENSE');
    const oflPath = path.join(SKILL_DIR, 'assets', 'remotion-starter', 'public', 'fonts', 'OFL.txt');
    const maliFontPath = path.join(SKILL_DIR, 'assets', 'remotion-starter', 'public', 'fonts', 'Mali-Medium.ttf');

    assert.ok(fs.existsSync(skillMdPath), 'Missing SKILL.md');
    const skillSize = fs.statSync(skillMdPath).size;
    assert.ok(skillSize > 200 && skillSize <= 4096, `SKILL.md must be 201..4096 bytes, got ${skillSize}`);

    assert.ok(fs.existsSync(playbookPath), 'Missing PLAYBOOK.md');
    assert.ok(fs.statSync(playbookPath).size > 4096, 'PLAYBOOK.md must exceed 4096 bytes');
    assert.ok(fs.existsSync(licensePath), 'Missing LICENSE');
    assert.ok(fs.existsSync(oflPath), 'Missing SIL OFL-1.1 license file for bundled Mali font');
    assert.ok(fs.existsSync(maliFontPath), 'Missing Mali-Medium.ttf');

    const walk = (cur) => {
      for (const entry of fs.readdirSync(cur, { withFileTypes: true })) {
        if (entry.name === 'node_modules') continue;
        const full = path.join(cur, entry.name);
        if (entry.isDirectory()) {
          walk(full);
          continue;
        }
        const st = fs.statSync(full);
        const rel = path.relative(REPO_ROOT, full);
        assert.ok(st.size > 0, `Empty 0-byte file found: ${rel}`);
        const ext = path.extname(entry.name).toLowerCase();
        assert.equal(['.mp3', '.wav'].includes(ext), false, `Unverified binary audio must not be bundled: ${rel}`);
        if (['.md', '.mjs', '.js', '.ts', '.tsx', '.py', '.json', '.txt'].includes(ext) || entry.name === 'LICENSE') {
          const text = fs.readFileSync(full, 'utf8');
          assert.equal(hanRe.test(text), false, `CJK character found in ${rel}`);
          assert.equal(localUserPathRe.test(text), false, `Hardcoded /Users/ path found in ${rel}`);
          assert.equal(forbiddenInternalRe.test(text), false, `Internal or proprietary reference leaked in ${rel}`);
        }
      }
    };
    walk(SKILL_DIR);
  });

  test('2. Bundled scripts pass Node ESM syntax checks', () => {
    for (const script of ['art-director-gpt-image.mjs', 'voice-bridge-reels.mjs', 'qa-render.mjs']) {
      const full = path.join(SKILL_DIR, 'scripts', script);
      assert.ok(fs.existsSync(full), `Missing script ${script}`);
      const res = spawnSync(process.execPath, ['--check', full], { encoding: 'utf8' });
      assert.equal(res.status, 0, `${script} failed --check: ${res.stderr}`);
    }
  });

  test('3. compileArtDirectorPrompt compiles 7-Part Studio Brief with ZERO TEXT guard by default', async () => {
    const compiler = await loadArtDirectorCompiler('');
    assert.equal(compiler.source, 'built-in-mit');
    const brief = compileArtDirectorPrompt('Quiet luxury studio pedestal', compiler, {
      aspectRatio: '16:9',
      domain: 'gpt_image_2',
      allowText: false,
    });
    assert.ok(brief.includes('[STUDIO IMAGE BRIEF'), 'Compiled prompt missing header');
    assert.ok(brief.includes('Do NOT render any text'), 'Compiled prompt missing zero-text constraint');
  });

  test('4. parseReservationOrAuthBlock and generateGptImage fail fast on HTTP 429 quota/reservation or 403', async () => {
    assert.equal(parseReservationOrAuthBlock(429, { error: { code: 'insufficient_quota', message: 'quota' } }), true);
    assert.equal(parseReservationOrAuthBlock(403, 'forbidden'), true);

    let callCount = 0;
    const mockFetch = async () => {
      callCount++;
      return new Response(
        JSON.stringify({
          type: 'error',
          error: {
            code: 'insufficient_quota',
            status: 429,
            message: 'Quota exceeded for image generation',
          },
        }),
        { status: 429, headers: { 'content-type': 'application/json' } },
      );
    };

    const tmpOut = path.join(os.tmpdir(), `explainer-quota-${Date.now()}.png`);
    await assert.rejects(
      () =>
        generateGptImage({
          prompt: 'Architectural sphere',
          outPath: tmpOut,
          model: 'gpt-image-1',
          baseUrl: 'https://api.openai.com/v1',
          fetchImpl: mockFetch,
        }),
      (err) => err?.blockedByPolicy === true && err?.status === 429,
    );
    assert.equal(callCount, 1, 'Should fail fast on first model instead of retrying fallback models');
    assert.equal(fs.existsSync(tmpOut), false, 'Should not leave output file on policy failure');
  });

  test('5. generateGptImage works end-to-end with mock OpenAI-compatible response and writes PNG + IHDR dims', async () => {
    const fakePng = makeValidPngBuffer(1536, 1024);
    assert.deepEqual(inspectPngBuffer(fakePng)?.width, 1536);

    const mockFetch = async (url, init) => {
      assert.equal(String(url), 'https://api.openai.com/v1/images/generations');
      const reqBody = JSON.parse(init.body);
      assert.equal(reqBody.model, 'gpt-image-1');
      assert.equal(reqBody.size, '1536x1024');
      assert.ok(reqBody.prompt.includes('[STUDIO IMAGE BRIEF'), 'Prompt was not studio-compiled');
      return new Response(
        JSON.stringify({
          created: 1700000000,
          model: 'gpt-image-1',
          data: [{ b64_json: fakePng.toString('base64') }],
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    };

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'explainer-gpt-ok-'));
    const outFile = path.join(tmpDir, 'plate-01.png');
    try {
      const res = await generateGptImage({
        prompt: 'Obsidian desk with precision bronze mechanism',
        outPath: outFile,
        model: 'gpt-image-1',
        size: '1536x1024',
        aspectRatio: '16:9',
        baseUrl: 'https://api.openai.com/v1',
        fetchImpl: mockFetch,
      });
      assert.equal(res.ok, true);
      assert.equal(res.model_used, 'gpt-image-1');
      assert.deepEqual(res.dimensions, { width: 1536, height: 1024, format: 'png' });
      assert.ok(fs.existsSync(outFile), 'Output PNG was not written');
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  test('6. defaultSizeForAspect maps 4:5 to 1024x1536 and --dry-run-compile honors explicit --size', () => {
    assert.equal(defaultSizeForAspect('4:5'), '1024x1536');
    assert.equal(defaultSizeForAspect(' 4:5 '), '1024x1536');
    assert.equal(defaultSizeForAspect('9:16'), '1024x1536');
    assert.equal(defaultSizeForAspect('2:3'), '1024x1536');
    assert.equal(defaultSizeForAspect('3:4'), '1024x1536');
    assert.equal(defaultSizeForAspect('1:1'), '1024x1024');
    assert.equal(defaultSizeForAspect('16:9'), '1536x1024');

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'explainer-45-aspect-'));
    try {
      const manifestPath = path.join(tmpDir, 'plan.json');
      fs.writeFileSync(
        manifestPath,
        JSON.stringify({
          plates: [{ id: 'portrait-45', aspect_ratio: '4:5', prompt: 'Editorial ceramic cup on warm stone table' }],
        }),
        'utf8',
      );
      const scriptPath = path.join(SKILL_DIR, 'scripts', 'art-director-gpt-image.mjs');
      const res = spawnSync(
        process.execPath,
        [scriptPath, '--manifest', manifestPath, '--out-dir', tmpDir, '--dry-run-compile'],
        { encoding: 'utf8' },
      );
      assert.equal(res.status, 0, res.stderr || res.stdout);
      const out = JSON.parse(res.stdout);
      assert.equal(out.ok, true);
      assert.equal(out.items[0].aspect_ratio, '4:5');
      assert.equal(out.items[0].size, '1024x1536');

      const resExplicit = spawnSync(
        process.execPath,
        [scriptPath, '--manifest', manifestPath, '--out-dir', tmpDir, '--size', '1024x1024', '--dry-run-compile'],
        { encoding: 'utf8' },
      );
      assert.equal(resExplicit.status, 0, resExplicit.stderr || resExplicit.stdout);
      assert.equal(JSON.parse(resExplicit.stdout).items[0].size, '1024x1024');
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  test('7. Security guards block path traversal, symlink clobber, and SSRF download URLs', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'explainer-sec-'));
    try {
      assert.throws(() => resolveSafeOutputPath(tmpDir, '../../escape.png'), /Path traversal/);
      assert.throws(() => resolveSafeOutputPath(tmpDir, '/tmp/abs.png'), /absolute out_file/);

      const targetFile = path.join(tmpDir, 'real.png');
      fs.writeFileSync(targetFile, 'orig');
      const linkPath = path.join(tmpDir, 'link.png');
      fs.symlinkSync(targetFile, linkPath);
      assert.throws(() => resolveSafeOutputPath(tmpDir, 'link.png'), /symlink/i);

      assert.throws(() => assertSafeDownloadUrl('http://example.com/a.png'), /non-HTTPS/i);
      assert.throws(() => assertSafeDownloadUrl('https://169.254.169.254/latest/meta-data'), /private\/loopback\/metadata/i);
      assert.throws(() => assertSafeDownloadUrl('https://127.0.0.1/img.png'), /private\/loopback\/metadata/i);
      assert.throws(() => assertSafeDownloadUrl('https://10.0.0.5/img.png'), /private\/loopback\/metadata/i);
      assert.throws(() => assertSafeDownloadUrl('https://user:pass@cdn.example.com/a.png'), /credentials/i);
      assert.equal(assertSafeDownloadUrl('https://cdn.example.com/plate.png'), 'https://cdn.example.com/plate.png');

      // Also verify generateGptImage rejects SSRF item.url returned by remote API
      const ssrfFetch = async () => new Response(
        JSON.stringify({ data: [{ url: 'https://169.254.169.254/secret' }] }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
      await assert.rejects(
        () => generateGptImage({
          prompt: 'Warm desk',
          outPath: path.join(tmpDir, 'out.png'),
          model: 'gpt-image-1',
          baseUrl: 'https://api.openai.com/v1',
          fetchImpl: ssrfFetch,
        }),
        /private\/loopback\/metadata/i,
      );
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  test('8. voice-bridge alignWordsMonotonic aligns clean Vietnamese words monotonically', () => {
    const ground = ['Sáng', 'thứ', 'Hai', 'làm', 'gọn', 'đơn'];
    const asr = [
      { word: 'Sang', start: 0.2, end: 0.5 },
      { word: 'Hai', start: 0.9, end: 1.2 },
      { word: 'gon', start: 1.8, end: 2.1 },
      { word: 'don', start: 2.2, end: 2.6 },
    ];
    const aligned = alignWordsMonotonic(ground, asr, 3.0);
    assert.equal(aligned.length, ground.length);
    assert.deepEqual(aligned.map((x) => x.word), ground);
    for (let i = 0; i < aligned.length; i++) {
      assert.ok(aligned[i].end >= aligned[i].start, `Invalid word span at ${i}`);
      if (i > 0) assert.ok(aligned[i].start >= aligned[i - 1].start, `Non-monotonic word start at ${i}`);
    }
    // Empty ASR falls back cleanly over total duration
    const fallback = alignWordsMonotonic(ground, [], 3.0);
    assert.equal(fallback.length, ground.length);
    assert.equal(fallback[0].start, 0);
    assert.equal(fallback[fallback.length - 1].end, 3);
  });
});
