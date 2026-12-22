import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const repo = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

/** Dựng đúng bố cục bản .zip rồi chạy launcher với một engine giả ghi lại môi trường nó nhận. */
function launch(t, settings) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'reels-launcher-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const core = path.join(dir, 'engine-root', 'engine', 'core');
  const bin = path.join(dir, 'engine-root', 'bin');
  for (const d of [core, bin, path.join(dir, 'ReelsStudio')]) fs.mkdirSync(d, { recursive: true });
  fs.copyFileSync(path.join(repo, 'apps/windows/launcher.mjs'), path.join(dir, 'launcher.mjs'));
  fs.copyFileSync(path.join(repo, 'engine/core/user-settings.mjs'), path.join(core, 'user-settings.mjs'));
  const out = path.join(dir, 'env.json');
  fs.writeFileSync(
    path.join(bin, 'reels-studio.mjs'),
    `import fs from 'node:fs';\nfs.writeFileSync(${JSON.stringify(out)}, JSON.stringify(process.env));\n`,
  );
  fs.writeFileSync(path.join(dir, 'ReelsStudio', 'settings.json'), settings);
  const env = { PATH: process.env.PATH, APPDATA: dir, REELS_LIBRARY: path.join(dir, 'lib'), OPENAI_MODEL: 'from-shell' };
  const run = spawnSync(process.execPath, [path.join(dir, 'launcher.mjs'), '--no-browser'], { env, encoding: 'utf8', timeout: 30000 });
  assert.equal(run.status, 0, run.stderr);
  return JSON.parse(fs.readFileSync(out, 'utf8'));
}

test('launcher Windows chỉ nạp tên trong danh sách từ settings.json', (t) => {
  const got = launch(t, JSON.stringify({
    OPENAI_API_KEY: 'test-key',
    OPENAI_BASE_URL: 'https://example.invalid/v1',
    OPENAI_MODEL: '',
    NODE_OPTIONS: '--no-warnings',
    REELS_CHROMIUM_BIN: 'other.exe',
    HTTPS_PROXY: 'http://example.invalid:1',
  }));
  assert.equal(got.OPENAI_API_KEY, 'test-key');
  assert.equal(got.OPENAI_BASE_URL, 'https://example.invalid/v1');
  assert.equal(got.OPENAI_MODEL, 'from-shell');
  assert.equal(got.NODE_OPTIONS, undefined);
  assert.equal(got.HTTPS_PROXY, undefined);
  assert.match(got.REELS_CHROMIUM_BIN, /headless_shell\.exe$/);
});

test('launcher Windows vẫn chạy khi settings.json hỏng', (t) => {
  assert.equal(launch(t, 'không phải json').OPENAI_API_KEY, undefined);
});

/** Engine giả chỉ in `body` ra stdout; trả về kết quả chạy launcher. */
function launchWithEngine(t, body) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'reels-launcher-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const core = path.join(dir, 'engine-root', 'engine', 'core');
  const bin = path.join(dir, 'engine-root', 'bin');
  for (const d of [core, bin]) fs.mkdirSync(d, { recursive: true });
  fs.copyFileSync(path.join(repo, 'apps/windows/launcher.mjs'), path.join(dir, 'launcher.mjs'));
  fs.copyFileSync(path.join(repo, 'engine/core/user-settings.mjs'), path.join(core, 'user-settings.mjs'));
  fs.writeFileSync(path.join(bin, 'reels-studio.mjs'), body);
  const env = { PATH: process.env.PATH, APPDATA: dir, REELS_LIBRARY: path.join(dir, 'lib') };
  return spawnSync(process.execPath, [path.join(dir, 'launcher.mjs'), '--no-browser'], { env, encoding: 'utf8', timeout: 30000 });
}

test('launcher Windows báo lỗi khi engine trả ok:false (cổng bận)', (t) => {
  const run = launchWithEngine(t, `console.log(JSON.stringify({ ok: false, error: { message: 'port 7717 busy' } }));\nprocess.exitCode = 1;\n`);
  assert.equal(run.status, 1, run.stderr);
  assert.doesNotMatch(run.stdout, /đang chạy/);
  assert.match(run.stderr, /port 7717 busy/);
});

test('launcher Windows tắt engine và thoát khác 0 khi dòng đầu không phải ok:true', (t) => {
  const run = launchWithEngine(t, `console.log('{"ok":false}');\nsetInterval(() => {}, 1000);\n`);
  assert.equal(run.status, 1, run.stderr);
  assert.doesNotMatch(run.stdout, /đang chạy/);
});

test('launcher Windows đọc trọn dòng JSON dù bị cắt làm đôi', (t) => {
  const run = launchWithEngine(t, `process.stdout.write('{"ok":');\nsetTimeout(() => process.stdout.write('true}\\n'), 300);\n`);
  assert.equal(run.status, 0, run.stderr);
  assert.match(run.stdout, /đang chạy/);
});
