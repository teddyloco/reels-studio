// Reels Studio v4.3.0 — Explainer Video: 132 cleaned Code-Cinema styles (MIT, vendored from doorlessai/explainer-video)
// Hygiene, catalog, CLI/MCP integration, motion-render --serve-root hooks & version sync (0 mocks).

import assert from 'node:assert/strict';
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import { before, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { ERROR_CODES } from '../engine/core/errors.mjs';
import { createKernel, VERSION } from '../engine/core/kernel.mjs';
import {
  EXPLAINER_VIDEO_DIR,
  catalogStats,
  filterCatalog,
  loadCatalog,
  searchStyles,
  showStyle,
} from '../engine/modules/explainer-video.mjs';
import { findRemoteUrl, scrubbedEnv, SEEK2MP4_VERSION, withCsp } from '../engine/core/seek2mp4.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');
const SKILL_DIR = path.join(REPO_ROOT, 'skills', 'explainer-video');
const STYLES_DIR = path.join(SKILL_DIR, 'styles');

const CJK_RE = /[\u4E00-\u9FFF\u3400-\u4DBF\u3000-\u303F\uFF00-\uFFEF]/;
const PROMO_RE = /renoise\.ai|openspeaker\.ai|mcp\.openspeaker|r=403259|utm_medium|utm_source|utm_campaign/i;
const LOCAL_PATH_RE = /\/Users\/[a-zA-Z0-9._-]+/;

let KERNEL = null;

before(async () => {
  KERNEL = await createKernel();
});

describe('Reels Studio v4.3.0 — Explainer Video Skill Pack (132 styles, MIT, cleaned)', () => {
  test('1. Skill hygiene: SKILL.md 201..4096 B, LICENSE + NOTICE + 5 references, 0 CJK/promo/leak, 0 empty files', () => {
    assert.ok(fs.existsSync(SKILL_DIR), 'Missing skills/explainer-video');
    const skillMd = path.join(SKILL_DIR, 'SKILL.md');
    const size = fs.statSync(skillMd).size;
    assert.ok(size > 200 && size <= 4096, `skills/explainer-video/SKILL.md must be 201..4096 B, got ${size}`);
    const skillText = fs.readFileSync(skillMd, 'utf8');
    assert.ok(skillText.includes('name: explainer-video'));
    assert.ok(skillText.includes('serve-root'));

    const license = fs.readFileSync(path.join(SKILL_DIR, 'LICENSE'), 'utf8');
    assert.ok(license.includes('MIT License') && license.includes('Crazy Mei'), 'LICENSE must keep upstream MIT copyright');
    const notice = fs.readFileSync(path.join(SKILL_DIR, 'NOTICE'), 'utf8');
    assert.ok(notice.includes('doorlessai/explainer-video'), 'NOTICE must record upstream URL');
    assert.ok(notice.includes('Three.js r170'), 'NOTICE must record bundled Three.js r170');

    for (const ref of ['director-playbook.md', 'retention-hooks.md', 'dual-aspect-qa.md', 'audio-tts-guide.md', 'style-catalog.md']) {
      const p = path.join(SKILL_DIR, 'references', ref);
      assert.ok(fs.existsSync(p), `Missing reference: ${ref}`);
      assert.ok(fs.statSync(p).size > 500, `Reference too small: ${ref}`);
    }

    const textExts = new Set(['.md', '.json', '.js', '.mjs', '.html', '.txt', '.py', '.sh']);
    const walk = (dir) => {
      for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, ent.name);
        if (ent.isDirectory()) {
          if (ent.name === 'vendor' || ent.name === 'node_modules') continue;
          walk(full);
          continue;
        }
        const st = fs.statSync(full);
        const rel = path.relative(REPO_ROOT, full);
        assert.ok(st.size > 0, `Empty 0-byte file shipped: ${rel}`);
        if (!textExts.has(path.extname(ent.name).toLowerCase()) && ent.name !== 'LICENSE' && ent.name !== 'NOTICE') continue;
        const txt = fs.readFileSync(full, 'utf8');
        assert.equal(CJK_RE.test(txt), false, `CJK found in ${rel}`);
        assert.equal(PROMO_RE.test(txt), false, `Affiliate/tracking promo found in ${rel}`);
        assert.equal(LOCAL_PATH_RE.test(txt), false, `Local user path found in ${rel}`);
        assert.equal(txt.includes('/node_modules/'), false, `node_modules reference found in ${rel}`);
      }
    };
    walk(SKILL_DIR);
  });

  test('2. 132 style templates: STYLE.md + style.json + demo/index.html, no *Zh fields, vendor three import map, runtime window.seek hook', () => {
    const dirs = fs.readdirSync(STYLES_DIR, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name);
    assert.equal(dirs.length, 132, `Expected 132 style folders, got ${dirs.length}`);

    for (const sid of dirs) {
      const dir = path.join(STYLES_DIR, sid);
      const styleMd = path.join(dir, 'STYLE.md');
      const metaPath = path.join(dir, 'style.json');
      const demo = path.join(dir, 'demo', 'index.html');
      for (const f of [styleMd, metaPath, demo]) {
        assert.ok(fs.existsSync(f), `Missing ${path.relative(REPO_ROOT, f)}`);
        assert.ok(fs.statSync(f).size > 100, `Unexpected tiny file ${path.relative(REPO_ROOT, f)}`);
      }
      const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
      assert.equal(meta.id, sid, `style.json id mismatch in ${sid}`);
      for (const key of Object.keys(meta)) {
        assert.equal(/Zh$/.test(key), false, `Uncleaned *Zh field ${key} in styles/${sid}/style.json`);
      }
      assert.equal(CJK_RE.test(JSON.stringify(meta)), false, `CJK left in styles/${sid}/style.json`);
      assert.equal(CJK_RE.test(fs.readFileSync(styleMd, 'utf8')), false, `CJK left in styles/${sid}/STYLE.md`);

      const html = fs.readFileSync(demo, 'utf8');
      assert.equal(CJK_RE.test(html), false, `CJK left in styles/${sid}/demo/index.html`);
      assert.equal(html.includes('/node_modules/'), false, `styles/${sid} demo still references /node_modules/`);
      if (html.includes('importmap')) {
        assert.ok(html.includes('/vendor/three/three.module.min.js'), `styles/${sid} demo must map three to /vendor/three/three.module.min.js`);
      }
      assert.ok(html.includes('/core/runtime/stage.js'), `styles/${sid} demo must import /core/runtime/stage.js`);
    }

    const indexMd = fs.readFileSync(path.join(STYLES_DIR, 'INDEX.md'), 'utf8');
    assert.equal((indexMd.match(/^\| \d{2,3} \|/gm) || []).length, 132, 'styles/INDEX.md must list 132 rows');
    assert.equal(CJK_RE.test(indexMd), false, 'styles/INDEX.md must be CJK-free');

    const stageJs = fs.readFileSync(path.join(SKILL_DIR, 'core', 'runtime', 'stage.js'), 'utf8');
    assert.ok(stageJs.includes('window.seek = (t) => this.seekTo(t);'), 'stage.js must expose window.seek for reels motion-render');
    assert.ok(stageJs.includes('window.seekTo = (t) => this.seekTo(t);'));
    const runtimeFiles = fs.readdirSync(path.join(SKILL_DIR, 'core', 'runtime')).filter((f) => f.endsWith('.js'));
    assert.ok(runtimeFiles.length >= 10, `Expected >= 10 runtime files, got ${runtimeFiles.length}`);

    const three = path.join(SKILL_DIR, 'vendor', 'three', 'three.module.min.js');
    assert.ok(fs.existsSync(three) && fs.statSync(three).size > 500_000, 'Bundled Three.js r170 module missing');
    assert.ok(fs.readFileSync(three, 'utf8').includes('const t="170"'), 'Bundled three must be r170');
    for (const rel of ['geometries/RoundedBoxGeometry.js', 'environments/RoomEnvironment.js', 'objects/MarchingCubes.js', 'utils/BufferGeometryUtils.js']) {
      assert.ok(fs.existsSync(path.join(SKILL_DIR, 'vendor', 'three', 'jsm', rel)), `Missing three jsm: ${rel}`);
    }
  });

  test('3. Catalog + CLI explainer-video ls/search/show/stats work on 132 styles', async () => {
    const catalog = loadCatalog();
    assert.equal(catalog.length, 132);
    assert.equal(new Set(catalog.map((s) => s.id)).size, 132);
    const orders = catalog.map((s) => s.order).sort((a, b) => a - b);
    assert.ok(orders.every((v, i) => v === i + 1), 'style orders must be unique 1..132');

    const stats = catalogStats();
    assert.equal(stats.total, 132);
    assert.equal(stats.with_demo, 132);
    assert.equal(stats.stations, 8);
    assert.equal(stats.aspects['16:9'], 132);
    assert.equal(stats.aspects['9:16'], 132);

    const ls = await KERNEL.runCommand('explainer-video', ['ls'], {});
    assert.equal(ls.action, 'ls');
    assert.equal(ls.count, 132);
    assert.equal(ls.total, 132);
    assert.equal(ls.styles.length, 132);
    assert.equal(ls.styles[0].id, 'macbook-3d-showcase');

    const lsTech = await KERNEL.runCommand('explainer-video', ['ls'], { station: '03-ai-tech' });
    assert.equal(lsTech.count, 18);
    assert.ok(lsTech.styles.every((s) => s.station === '03-ai-tech'));
    assert.equal(filterCatalog({ aspect: '9:16' }).length, 132);

    const search = await KERNEL.runCommand('explainer-video', ['search', '3d globe'], {});
    assert.equal(search.action, 'search');
    assert.ok(search.results.length > 0);
    assert.ok(search.results.some((r) => r.id === '3d-globe-network'));

    const show = await KERNEL.runCommand('explainer-video', ['show', 'vox-halftone'], {});
    assert.equal(show.action, 'show');
    assert.equal(show.id, 'vox-halftone');
    assert.equal(show.title, 'Editorial Halftone & Relief Map');
    assert.ok(show.style_md.includes('Vox'));
    assert.equal(show.demo_path, 'skills/explainer-video/styles/vox-halftone/demo/index.html');

    const statsCmd = await KERNEL.runCommand('explainer-video', ['stats'], {});
    assert.equal(statsCmd.action, 'stats');
    assert.equal(statsCmd.total, 132);

    await assert.rejects(() => KERNEL.runCommand('explainer-video', ['show', '../package.json'], {}), (err) => err.code === ERROR_CODES.INPUT_INVALID);
    await assert.rejects(() => KERNEL.runCommand('explainer-video', ['show', 'does-not-exist'], {}), (err) => err.code === ERROR_CODES.INPUT_INVALID);
    assert.throws(() => searchStyles(''), (err) => err.code === ERROR_CODES.INPUT_INVALID);
    assert.ok(showStyle('vox-halftone').style_bytes > 1000);
  });

  test('4. MCP tool reels_explainer_video + service registered; motion-render --serve-root + window.DUR wired', async () => {
    const service = KERNEL.getService('explainer-video');
    assert.ok(service && typeof service.loadCatalog === 'function');
    const tool = KERNEL.mcpTools.find((t) => t.name === 'reels_explainer_video');
    assert.ok(tool, 'Missing MCP tool reels_explainer_video');
    const viaMcp = await tool.handler({ action: 'show', id: 'vox-halftone' });
    assert.equal(viaMcp.id, 'vox-halftone');
    const mcpLs = await tool.handler({ action: 'ls', station: '03-ai-tech' });
    assert.equal(mcpLs.count, 18);

    const renderPy = fs.readFileSync(path.join(REPO_ROOT, 'scripts', 'render-html-motion.py'), 'utf8');
    assert.ok(renderPy.includes('--serve-root'), 'render-html-motion.py must support --serve-root');
    assert.ok(renderPy.includes('window.DUR'), 'render-html-motion.py must detect window.DUR for ExplainerStage demos');
    const scenesSrc = fs.readFileSync(path.join(REPO_ROOT, 'engine', 'modules', 'scenes.mjs'), 'utf8');
    assert.ok(scenesSrc.includes("flags['serve-root']"), 'motion-render CLI must pass --serve-root');
    assert.ok(scenesSrc.includes('serve_root'), 'reels_motion_render MCP schema must expose serve_root');
  });

  test('5. v4.3.0 version sync, attribution in NOTICE/docs/README, kernel counts', () => {
    assert.equal(VERSION, '4.3.0');
    const pkg = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'package.json'), 'utf8'));
    assert.equal(pkg.version, '4.3.0');
    assert.equal(pkg.dependencies, undefined);
    assert.ok(pkg.scripts.test.includes('tests/v43-explainer-video.test.mjs'));

    assert.equal(KERNEL.plugins.length, 43);
    assert.equal(KERNEL.commands.size, 126);
    assert.ok(KERNEL.commands.has('explainer-video'));
    for (const name of ['.claude-plugin/plugin.json', '.claude-plugin/marketplace.json', '.codex-plugin/plugin.json', 'gemini-extension.json']) {
      const j = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, name), 'utf8'));
      const ver = j.version || (j.plugins && j.plugins[0].version) || '';
      assert.equal(ver, '4.3.0', `${name} version must be 4.3.0`);
    }
    const plugin = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, '.claude-plugin', 'plugin.json'), 'utf8'));
    assert.ok(plugin.skills.includes('./skills/explainer-video'), 'plugin.json must list ./skills/explainer-video');
    assert.ok(plugin.description.includes('132 Explainer Video'));

    const notice = fs.readFileSync(path.join(REPO_ROOT, 'NOTICE'), 'utf8');
    assert.ok(notice.includes('https://github.com/doorlessai/explainer-video'));
    assert.ok(notice.includes('skills/explainer-video/'));
    const doc = fs.readFileSync(path.join(REPO_ROOT, 'docs', 'procedural-canvas-and-motion-packs.md'), 'utf8');
    assert.ok(doc.includes('skills/explainer-video/'));
    const readme = fs.readFileSync(path.join(REPO_ROOT, 'README.md'), 'utf8');
    assert.ok(readme.includes('explainer-video'));
    assert.ok(readme.includes('v4.3'));
  });
});

describe('motion-render --engine seek2mp4 (optional engine, stand-in CLI)', () => {
  // The stand-in records what it was given, so no Electron is needed here.
  function sandbox({ version = SEEK2MP4_VERSION } = {}) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'reels-s2m-test-'));
    fs.mkdirSync(path.join(dir, 'pkg', 'dist'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'pkg', 'package.json'), JSON.stringify({ name: 'seek2mp4', version, type: 'commonjs' }));
    const cli = path.join(dir, 'pkg', 'dist', 'cli.js');
    fs.writeFileSync(cli, `const fs = require('fs'); const a = process.argv.slice(2);
      fs.writeFileSync(a[a.indexOf('-o') + 1], 'mp4');
      fs.writeFileSync(${JSON.stringify(path.join(dir, 'seen.json'))}, JSON.stringify({ a, html: fs.readFileSync(a[1], 'utf8'), env: process.env }));`);
    const html = path.join(dir, 'film.html');
    fs.writeFileSync(html, '<!doctype html><script>window.seek = () => {};</script>');
    return { dir, cli, html, out: path.join(dir, 'out.mp4') };
  }

  async function withEnv(vars, fn) {
    const before = Object.fromEntries(Object.keys(vars).map((k) => [k, process.env[k]]));
    Object.assign(process.env, vars);
    try {
      return await fn();
    } finally {
      for (const [k, v] of Object.entries(before)) {
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
      }
    }
  }

  const render = (html, flags) => KERNEL.runCommand('motion-render', [html], flags);

  test('default engine stays playwright; REELS_RENDER_ENGINE yields to unsupported options', async () => {
    const s = sandbox();
    const dry = await render(s.html, { out: s.out, 'dry-run': true });
    assert.equal(dry.engine, 'playwright');
    await withEnv({ REELS_RENDER_ENGINE: 'seek2mp4' }, async () => {
      assert.equal((await render(s.html, { out: s.out, duration: '2', 'dry-run': true })).engine, 'seek2mp4');
      assert.equal((await render(s.html, { out: s.out, 'dry-run': true })).engine, 'playwright');
      const linked = path.join(s.dir, 'linked.html');
      fs.writeFileSync(linked, '<p>https://example.com</p>');
      assert.equal((await render(linked, { out: s.out, duration: '2', 'dry-run': true })).engine, 'playwright');
      assert.equal((await render(s.html, { out: s.out, webgl: true, 'dry-run': true })).engine, 'playwright');
    });
    await assert.rejects(render(s.html, { out: s.out, engine: 'seek2mp4', webgl: true }), { code: ERROR_CODES.INPUT_INVALID });
    await assert.rejects(render(s.html, { out: s.out, engine: 'nope' }), { code: ERROR_CODES.INPUT_INVALID });
    fs.rmSync(s.dir, { recursive: true, force: true });
  });

  test('passes a CSP-guarded copy and a clean environment, then removes the copy', async () => {
    const s = sandbox();
    await withEnv({ REELS_SEEK2MP4_CLI: s.cli, FAKE_API_TOKEN: 'x' }, async () => {
      const res = await render(s.html, { out: s.out, engine: 'seek2mp4', duration: '2' });
      assert.equal(res.engine, 'seek2mp4');
    });
    const seen = JSON.parse(fs.readFileSync(path.join(s.dir, 'seen.json'), 'utf8'));
    assert.match(seen.html, /^<!doctype html><meta http-equiv="Content-Security-Policy"/);
    assert.match(seen.html, /frame-src 'none'.*navigation\.addEventListener\('navigate'/);
    assert.equal(seen.env.FAKE_API_TOKEN, undefined);
    assert.equal(seen.a[seen.a.indexOf('--duration') + 1], '2');
    assert.deepEqual(fs.readdirSync(s.dir).filter((f) => f.startsWith('.seek2mp4-')), []);
    fs.rmSync(s.dir, { recursive: true, force: true });
  });

  test('refuses external links, a missing duration and any other version', async () => {
    const s = sandbox();
    const old = sandbox({ version: '0.2.8' });
    await withEnv({ REELS_SEEK2MP4_CLI: s.cli }, async () => {
      await assert.rejects(render(s.html, { out: s.out, engine: 'seek2mp4' }), { code: ERROR_CODES.INPUT_INVALID });
      fs.writeFileSync(s.html, '<img src="https://example.com/a.png">');
      await assert.rejects(render(s.html, { out: s.out, engine: 'seek2mp4', duration: '2' }), { code: ERROR_CODES.SOURCE_INVALID });
    });
    await withEnv({ REELS_SEEK2MP4_CLI: old.cli }, async () => {
      await assert.rejects(render(old.html, { out: old.out, engine: 'seek2mp4', duration: '2' }), { code: ERROR_CODES.TOOL_MISSING });
    });
    assert.ok(!fs.existsSync(path.join(s.dir, 'seen.json')));
    fs.rmSync(s.dir, { recursive: true, force: true });
    fs.rmSync(old.dir, { recursive: true, force: true });
  });

  test('link scan and env filter', () => {
    assert.equal(findRemoteUrl('<svg xmlns="http://www.w3.org/2000/svg"></svg> // comment'), null);
    assert.ok(findRemoteUrl('<script src="//cdn.example.com/x.js"></script>'));
    assert.ok(findRemoteUrl("new WebSocket('wss://example.com')"));
    assert.equal(withCsp('<html>').indexOf('<meta'), 0);
    assert.ok(withCsp('<!-- a --><!doctype html>').startsWith('<!-- a --><!doctype html><meta'));
    assert.ok(withCsp('<!-- a --><script>1</script><!-- b --><!doctype html>').startsWith('<meta'));
    assert.ok(withCsp('<!-- x -->'.repeat(2000)).startsWith('<meta'));
    assert.deepEqual(scrubbedEnv({ PATH: '/bin', GITHUB_TOKEN: 'x' }), { PATH: '/bin', GITHUB_TOKEN: undefined });
  });
});
