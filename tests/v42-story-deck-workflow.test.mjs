// Reels Studio v4.2 - StoryDeck Original Multi-World Engine, Remotion Starter & Workspace Workflow Tests (MIT)
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  buildStoryDeckHtml,
  buildStoryDeckSfxCues,
  parseDeckCaption,
  STORY_DECK_CAST,
  STORY_DECK_CATALOG,
  STORY_DECK_KINDS,
  STORY_DECK_WORLDS,
} from '../engine/core/story-deck-engine.mjs';
import { createKernel } from '../engine/core/kernel.mjs';
import { buildExtendedChecks, compareNodeSemver, detectTools } from '../engine/modules/env.mjs';
import { buildEditDecisionTable, renderStyleProfileMarkdown, resolveVersionedOutputPath } from '../engine/modules/edit-flow.mjs';
import { UI_MICRO_SFX_TYPES } from '../engine/modules/tonal-sfx.mjs';
import { buildDeckSfxPlan } from '../skills/viral-story-deck/scripts/render-deck.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const BIN_PATH = path.join(REPO_ROOT, 'bin', 'reels-studio.mjs');
const SKILL_DIR = path.join(REPO_ROOT, 'skills', 'viral-story-deck');

const HAN_RE = /[\u4E00-\u9FFF\u3400-\u4DBF]/;
const FORBIDDEN_HOME = ['/', 'Users', '/', 'macbook'].join('');
const VALID_SFX_IDS = new Set(UI_MICRO_SFX_TYPES.map((s) => s.id));

let TMP_ROOT = '';
let KERNEL = null;
let SAMPLE_A = '';
let SAMPLE_B = '';

function runCli(args) {
  const res = spawnSync(process.execPath, [BIN_PATH, ...args], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
    timeout: 60_000,
  });
  let json = null;
  try {
    json = JSON.parse(res.stdout);
  } catch {}
  return { ...res, json };
}

function makeSyntheticClip(outPath, { color = '#D95D39', duration = 2.2, freq = 440, withSilence = false } = {}) {
  const audioExpr = withSilence
    ? `aevalsrc=if(between(t\\,0.7\\,1.3)\\,0\\,0.35*sin(2*PI*${freq}*t)):s=48000:d=${duration}`
    : `sine=frequency=${freq}:sample_rate=48000:duration=${duration}`;
  execFileSync(
    'ffmpeg',
    [
      '-y', '-hide_banner', '-loglevel', 'error',
      '-f', 'lavfi', '-i', `color=c=${color}:s=360x640:r=30:d=${duration}`,
      '-f', 'lavfi', '-i', audioExpr,
      '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '128k', '-shortest',
      outPath,
    ],
    { stdio: 'pipe', timeout: 30_000 },
  );
}

before(async () => {
  TMP_ROOT = fs.mkdtempSync(path.join(os.tmpdir(), 'reels-story-deck-test-'));
  KERNEL = await createKernel({ repoRoot: REPO_ROOT });
  SAMPLE_A = path.join(TMP_ROOT, 'ref-a.mp4');
  SAMPLE_B = path.join(TMP_ROOT, 'ref-b.mp4');
  makeSyntheticClip(SAMPLE_A, { color: '#D95D39', duration: 2.2, freq: 440, withSilence: true });
  makeSyntheticClip(SAMPLE_B, { color: '#2EC4B6', duration: 2.4, freq: 523, withSilence: false });
});

after(() => {
  if (TMP_ROOT && fs.existsSync(TMP_ROOT)) {
    fs.rmSync(TMP_ROOT, { recursive: true, force: true });
  }
});

describe('StoryDeck Original Multi-World Engine & Creator Workflow (v4.2)', () => {
  test('1. Hygiene: SKILL.md <= 4096 B, PLAYBOOK > 4096 B, Remotion starter files intact, 0 CJK, 0 home leak, 0 #1D9BF0, 0 leftover derivative refs', () => {
    const skillPath = path.join(SKILL_DIR, 'SKILL.md');
    const playbookPath = path.join(SKILL_DIR, 'PLAYBOOK.md');
    const licensePath = path.join(SKILL_DIR, 'LICENSE');
    const enginePath = path.join(REPO_ROOT, 'engine', 'core', 'story-deck-engine.mjs');
    const remotionFiles = [
      'remotion-starter/package.json',
      'remotion-starter/tsconfig.json',
      'remotion-starter/remotion.config.ts',
      'remotion-starter/src/index.ts',
      'remotion-starter/src/types.ts',
      'remotion-starter/src/components/MascotCast.tsx',
      'remotion-starter/src/components/DeckChrome.tsx',
      'remotion-starter/src/StoryDeckVideo.tsx',
      'remotion-starter/src/Root.tsx',
    ].map((rel) => path.join(SKILL_DIR, rel));

    for (const fp of [skillPath, playbookPath, licensePath, enginePath, ...remotionFiles]) {
      assert.ok(fs.existsSync(fp), `Missing file: ${fp}`);
      const txt = fs.readFileSync(fp, 'utf8');
      assert.equal(HAN_RE.test(txt), false, `Found Han/CJK in ${fp}`);
      assert.equal(txt.includes(FORBIDDEN_HOME), false, `Found home path in ${fp}`);
      assert.equal(txt.toUpperCase().includes('#1D9BF0'), false, `Found forbidden hex in ${fp}`);
      assert.equal(txt.includes('\u2014'), false, `Found em-dash in ${fp}`);
    }

    const sBytes = fs.statSync(skillPath).size;
    assert.ok(sBytes > 200 && sBytes <= 4096, `skills/viral-story-deck/SKILL.md must be 201..4096 B, got ${sBytes}`);
    assert.ok(fs.statSync(playbookPath).size > 4096);

    const mainBytes = fs.statSync(path.join(REPO_ROOT, 'skills', 'reels-studio', 'SKILL.md')).size;
    assert.ok(mainBytes > 200 && mainBytes <= 4096, `Main SKILL.md must be <= 4096 B, got ${mainBytes}`);

    // Remotion Root registers all 3 original compositions & relative TS imports resolve cleanly
    const rootTsx = fs.readFileSync(path.join(SKILL_DIR, 'remotion-starter/src/Root.tsx'), 'utf8');
    for (const id of ['DeskJournalReel', 'SwissPosterReel', 'GlassDeckReel']) {
      assert.ok(rootTsx.includes(`id="${id}"`), `Missing Remotion composition ${id}`);
    }
    const typesTs = fs.readFileSync(path.join(SKILL_DIR, 'remotion-starter/src/types.ts'), 'utf8');
    assert.match(typesTs, /export type StoryDeckProps\s*=/, 'StoryDeckProps must be a type alias for Remotion 4 Composition');
    for (const fp of remotionFiles.filter((f) => /\.(ts|tsx)$/.test(f))) {
      const src = fs.readFileSync(fp, 'utf8');
      for (const m of src.matchAll(/\bfrom\s+['"](\.\.?\/[^'"]+)['"]/g)) {
        const base = path.resolve(path.dirname(fp), m[1]);
        const ok = ['', '.ts', '.tsx', '/index.ts', '/index.tsx'].some((ext) => fs.existsSync(base + ext));
        assert.ok(ok, `Broken relative import "${m[1]}" in ${path.relative(REPO_ROOT, fp)}`);
      }
    }

    // Old derivative files removed
    assert.equal(fs.existsSync(path.join(REPO_ROOT, 'engine/core/editorial-grid-template.mjs')), false);
    assert.equal(fs.existsSync(path.join(REPO_ROOT, 'skills/editorial-grid-reels')), false);
  });

  test('2. All 3 StoryDeck worlds & 4 mascots render valid 0-CDN HTML, distinct progress chrome, SFX cues & story-deck restyle pack', () => {
    assert.equal(STORY_DECK_CATALOG.length, 3);
    assert.deepEqual(Object.keys(STORY_DECK_WORLDS), ['desk-journal', 'swiss-poster', 'glass-deck']);
    assert.deepEqual(STORY_DECK_CAST.map((c) => c.id), ['cat', 'fox', 'owl', 'kiko', 'none']);
    assert.equal(STORY_DECK_KINDS.length, 10);

    const toks = parseDeckCaption('Cắt từ [14 lần] xuống *đúng 2 khung*');
    assert.deepEqual(toks[2], { text: '14 lần', em: false, hi: true });
    assert.deepEqual(toks[4], { text: 'đúng 2 khung', em: true, hi: false });

    const markers = { 'desk-journal': 'tab-chip', 'swiss-poster': 'sw-bars', 'glass-deck': 'orb-arc' };
    for (const worldId of Object.keys(STORY_DECK_WORLDS)) {
      const html = buildStoryDeckHtml(worldId, { cast: 'owl' });
      assert.ok(html.includes('window.seek'));
      assert.ok(html.includes('window.__hfSeek'));
      assert.ok(html.includes('window.__sfxCues'));
      assert.ok(html.includes(markers[worldId]), `${worldId} missing distinct chrome ${markers[worldId]}`);
      assert.equal(/https?:\/\//i.test(html), false, `${worldId} HTML must contain zero external URLs`);
      assert.equal(HAN_RE.test(html), false);
      const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
      assert.ok(scripts.length >= 1);
      for (const m of scripts) assert.doesNotThrow(() => new Function(m[1]));

      const cues = buildStoryDeckSfxCues(worldId, {}, 30);
      assert.ok(cues.length >= 6);
      for (const c of cues) assert.ok(VALID_SFX_IDS.has(c.sfx), `Unknown SFX: ${c.sfx}`);
      assert.equal(buildDeckSfxPlan(worldId).count, cues.length);
    }

    // CLI render with --cast fox + --avatar + symlink guard
    const avatarSvg = path.join(TMP_ROOT, 'host.svg');
    fs.writeFileSync(avatarSvg, '<svg width="64" height="64"><circle cx="32" cy="32" r="28" fill="#D95D39"/></svg>');
    const outDir = path.join(TMP_ROOT, 'render-swiss');
    const r = runCli(['template', 'render', 'swiss-poster', '--cast', 'fox', '--avatar', avatarSvg, '--out-dir', outDir, '--json']);
    assert.equal(r.status, 0, r.stderr || r.stdout);
    assert.equal(r.json.cast, 'fox');
    assert.ok(fs.existsSync(r.json.sfx_cues_file));
    assert.ok(fs.readFileSync(r.json.html, 'utf8').includes('data:image/svg+xml;base64,'));

    const sym = path.join(TMP_ROOT, 'sym.svg');
    fs.symlinkSync(avatarSvg, sym);
    assert.notEqual(runCli(['template', 'render', 'desk-journal', '--avatar', sym, '--out-dir', path.join(TMP_ROOT, 'bad'), '--json']).status, 0);

    // Restyle pack story-deck generates 4 styles + gallery.html
    const packDir = path.join(TMP_ROOT, 'pack-story');
    const pr = runCli(['template', 'restyle', '--pack', 'story-deck', '--title', 'Kỹ năng quản lý thời gian', '--points', 'Chốt 1 việc lõi;Tắt thông báo;Đo kết quả', '--out-dir', packDir, '--json']);
    assert.equal(pr.status, 0, pr.stderr || pr.stdout);
    assert.equal(pr.json.count, 4);
    assert.ok(fs.existsSync(path.join(packDir, 'gallery.html')));
  });

  test('3. doctor keeps 6 core checks, adds extended_checks & passes --smoke real probe', () => {
    assert.ok(compareNodeSemver('22.19.0', [22, 19, 0]) === 0);
    assert.ok(compareNodeSemver('22.18.9', [22, 19, 0]) < 0);
    assert.deepEqual(buildExtendedChecks(detectTools()).map((c) => c.id), ['node_hyperframes', 'yt-dlp', 'hyperframes', 'remotion', 'chrome']);
    const doc = runCli(['doctor', '--smoke', '--json']);
    assert.equal(doc.status, 0, doc.stderr || doc.stdout);
    assert.equal(doc.json.ready, true);
    assert.deepEqual(doc.json.checks.map((c) => c.id), ['node', 'ffmpeg', 'ffprobe', 'python3', 'whisper', 'vieneu']);
    assert.equal(doc.json.smoke.all_core_passed, true);
  });

  test('4. style-profile init-workspace (01-nguon-tho/02-hoc-nhip/03-ban-dung + ho-so-phong-cach.md), export-md & analyze-ref', async () => {
    const ws = path.join(TMP_ROOT, 'Xuong-Video');
    const init = await KERNEL.runCommand('style-profile', ['init-workspace'], { dir: ws });
    assert.equal(init.ok, true);
    assert.ok(fs.existsSync(path.join(ws, '01-nguon-tho')));
    assert.ok(fs.existsSync(path.join(ws, '02-hoc-nhip')));
    assert.ok(fs.existsSync(path.join(ws, '03-ban-dung')));
    assert.equal(path.basename(init.profile_md), 'ho-so-phong-cach.md');
    assert.ok(fs.existsSync(init.profile_md));

    fs.writeFileSync(init.profile_md, '# Keep\n');
    const init2 = await KERNEL.runCommand('style-profile', ['init-workspace'], { dir: ws });
    assert.equal(init2.profile_created, false);
    assert.equal(fs.readFileSync(init.profile_md, 'utf8'), '# Keep\n');

    await KERNEL.runCommand('style-profile', ['set'], { 'project-dir': ws, patch: JSON.stringify({ brand_name: 'Milo Lab' }) });
    const exp = await KERNEL.runCommand('style-profile', ['export-md'], { 'project-dir': ws });
    assert.ok(exp.markdown.includes('# Hồ Sơ Phong Cách - Milo Lab'));
    assert.ok(exp.markdown.includes('## Quy tắc tránh lặp & không làm'));
    assert.ok(renderStyleProfileMarkdown().includes('sáng tạo bố cục'));

    const ana = await KERNEL.runCommand('style-profile', ['analyze-ref', SAMPLE_A, SAMPLE_B], {
      'project-dir': ws,
      'out-dir': path.join(TMP_ROOT, 'strips'),
      save: true,
      'export-md': true,
    });
    assert.equal(ana.inspiration_only, true);
    assert.equal(ana.do_not_reuse_assets, true);
    assert.equal(ana.count, 2);
    assert.ok(ana.videos[0].silence_count >= 1);
    assert.ok(fs.existsSync(ana.videos[0].filmstrip));
    assert.equal(path.basename(ana.profile_md), 'ho-so-phong-cach.md');
  });

  test('5. edit-flow assemble --auto-version & --edit-table, remotion-bridge themes (remotion & hyperframes), guides (21) & prompts (34)', async () => {
    const dd = path.join(TMP_ROOT, 'drafts');
    fs.mkdirSync(dd, { recursive: true });
    const d1 = path.join(dd, 'draft.mp4');
    assert.equal(resolveVersionedOutputPath(d1), d1);
    fs.writeFileSync(d1, 'v1');
    assert.equal(path.basename(resolveVersionedOutputPath(d1)), 'draft-v2.mp4');

    const proj = path.join(TMP_ROOT, 'flow');
    fs.mkdirSync(proj, { recursive: true });
    await KERNEL.runCommand('edit-flow', ['start-brief'], { 'project-dir': proj, kind: 'edit' });
    await KERNEL.runCommand('edit-flow', ['submit-brief'], { 'project-dir': proj, kind: 'edit', goal: 'Version test', platform: 'reels', 'target-sec': '10' });
    await KERNEL.runCommand('edit-flow', ['submit-plan'], {
      'project-dir': proj,
      summary: 'Skip middle silence',
      beats: JSON.stringify([
        { index: 1, media_id: 'm1', start: 0.0, end: 0.6, text: 'Mở đầu.' },
        { index: 2, media_id: 'm1', start: 1.4, end: 2.0, text: 'Chốt gọn.' },
      ]),
    });
    const out = path.join(proj, '03-ban-dung', 'draft.mp4');
    fs.mkdirSync(path.dirname(out), { recursive: true });
    const a1 = await KERNEL.runCommand('edit-flow', ['assemble'], { 'project-dir': proj, source: SAMPLE_A, out, 'auto-version': true, 'edit-table': true });
    assert.ok(fs.existsSync(a1.edit_table_file));
    assert.ok(a1.edit_table_md.includes('Cắt bỏ') && a1.edit_table_md.includes('Giữ lại'));
    assert.ok(buildEditDecisionTable([]).markdown.includes('Mốc giây bản dựng'));
    const a2 = await KERNEL.runCommand('edit-flow', ['assemble'], { 'project-dir': proj, source: SAMPLE_A, out, 'auto-version': true });
    assert.equal(path.basename(a2.out), 'draft-v2.mp4');

    const planFile = path.join(TMP_ROOT, 'plan.json');
    fs.writeFileSync(planFile, JSON.stringify({ aspect: '9:16', fps: 30, scenes: [{ id: 's1', title: 'Chặng 1', caption: 'Bắt đầu', duration_sec: 3 }] }));
    const hf = runCli(['remotion-bridge', '--plan', planFile, '--out', path.join(TMP_ROOT, 'hf-glass'), '--format', 'hyperframes', '--theme', 'glass-deck', '--json']);
    assert.equal(hf.status, 0, hf.stderr || hf.stdout);
    assert.equal(hf.json.theme, 'glass-deck');
    const hfHtml = fs.readFileSync(path.join(TMP_ROOT, 'hf-glass', 'index.html'), 'utf8');
    assert.ok(hfHtml.includes('window.seek = window.__hfSeek') && hfHtml.includes('#0B191C'));

    const rem = runCli(['remotion-bridge', '--plan', planFile, '--out', path.join(TMP_ROOT, 'rem-desk'), '--format', 'remotion', '--theme', 'desk-journal', '--json']);
    assert.equal(rem.status, 0, rem.stderr || rem.stdout);
    assert.equal(rem.json.theme, 'desk-journal');
    assert.ok(fs.readFileSync(path.join(TMP_ROOT, 'rem-desk/src/ReelsComposition.tsx'), 'utf8').includes('#FBF6EC'));

    assert.equal((await KERNEL.runCommand('guide', ['show', 'story-deck-original-formats'], {})).slug, 'story-deck-original-formats');
    assert.equal((await KERNEL.runCommand('guide', ['show', 'creator-workspace-workflow'], {})).slug, 'creator-workspace-workflow');
    const pLs = await KERNEL.runCommand('prompts', ['ls'], {});
    assert.equal(pLs.total, 34);
    assert.ok(pLs.prompts.some((p) => p.id === 'xk-08-story-deck-3-phong-cach'));
  });
});
