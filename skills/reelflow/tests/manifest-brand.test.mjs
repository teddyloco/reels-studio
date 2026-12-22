import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SKIP_SCAN = new Set(['SPEC.md', 'BUILD-ORDER.md']);
const CJK_REGEX = /[\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF]/u;

const BANNED_TERMS = [
  [116, 111, 98, 121, 102, 108, 111, 119],
  [116, 111, 98, 121],
  [116, 111, 98, 121, 46, 118, 110],
  [108, 97, 98, 115, 46, 116, 111, 98, 121],
  [116, 111, 98, 121, 32, 115, 116, 117, 100, 105, 111],
  [97, 117, 116, 111, 102, 108, 111, 119]
].map((codes) => String.fromCharCode(...codes));

function listAllFiles(dir, acc = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === '.git' || entry.name === 'node_modules') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) listAllFiles(full, acc);
    else if (entry.isFile()) acc.push(full);
  }
  return acc;
}

test('manifest.json conforms to MV3 ReelFlow specification', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'));
  assert.equal(manifest.manifest_version, 3);
  assert.equal(manifest.name, 'ReelFlow — AI Workflow Studio');
  assert.equal(manifest.short_name, 'ReelFlow');
  assert.equal(manifest.version, '0.1.0');
  assert.deepEqual(manifest.permissions, ['storage', 'tabs', 'scripting', 'sidePanel']);
  assert.equal(manifest.permissions.includes('<all_urls>'), false);

  const expectedHosts = [
    'https://flow.google.com/*',
    'https://chatgpt.com/*',
    'https://grok.com/*',
    'https://gemini.google.com/*',
    'https://muse.ai/*'
  ];
  assert.deepEqual(manifest.host_permissions, expectedHosts);
  assert.equal(manifest.side_panel.default_path, 'sidepanel/index.html');
  assert.equal(manifest.background.service_worker, 'background.js');
  assert.equal(manifest.background.type, 'module');
  assert.equal(manifest.content_scripts.length, 1);
  assert.deepEqual(manifest.content_scripts[0].matches, expectedHosts);
  assert.equal(manifest.content_scripts[0].run_at, 'document_idle');
  assert.equal(manifest.content_scripts[0].all_frames, false);
});

test('rules/providers.json and rules/models.json define all 5 providers and limits', () => {
  const providersJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'rules/providers.json'), 'utf8'));
  const modelsJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'rules/models.json'), 'utf8'));
  const expected = ['flow', 'chatgpt', 'grok', 'gemini', 'muse'];

  assert.equal(providersJson.version, 1);
  assert.equal(modelsJson.version, 1);
  assert.equal(modelsJson.defaultProvider, 'flow');
  assert.equal(modelsJson.limits.quantityMax, 4);
  assert.equal(modelsJson.limits.maxRefImages, 10);

  for (const id of expected) {
    assert.ok(providersJson.providers[id], `Missing provider ${id} in providers.json`);
    assert.ok(Array.isArray(providersJson.providers[id].selectors.composer));
    assert.ok(Array.isArray(providersJson.providers[id].selectors.submit));
    assert.ok(modelsJson.providers[id], `Missing provider ${id} in models.json`);
    assert.ok(modelsJson.providers[id].models.length > 0);
  }
});

test('repository contains zero forbidden brand strings and zero CJK characters', () => {
  const files = listAllFiles(ROOT);
  const hits = [];

  for (const absPath of files) {
    const rel = path.relative(ROOT, absPath).split(path.sep).join('/');
    if (SKIP_SCAN.has(rel)) continue;
    const text = fs.readFileSync(absPath, 'utf8');
    const lower = text.toLowerCase();

    for (const term of BANNED_TERMS) {
      if (lower.includes(term)) {
        hits.push(`brand:${rel}`);
        break;
      }
    }
    if (CJK_REGEX.test(text)) {
      hits.push(`cjk:${rel}`);
    }
  }

  assert.deepEqual(hits, []);
});

test('LICENSE and NOTICE include MIT and spec-built attribution', () => {
  const license = fs.readFileSync(path.join(ROOT, 'LICENSE'), 'utf8');
  const notice = fs.readFileSync(path.join(ROOT, 'NOTICE'), 'utf8');
  assert.ok(license.includes('MIT License'));
  assert.ok(license.includes('ReelFlow contributors'));
  assert.ok(notice.toLowerCase().includes('built from behavioural specification'));
});
