// Tệp tải về đưa vào bản cài phải được ghim SHA-256 và kiểm trước khi giải nén.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const repo = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => fs.readFileSync(path.join(repo, p), 'utf8');
const scripts = {
  'apps/macos/scripts/package.sh': /^fetch \S+ [0-9a-f]{64} \S+$/,
  'apps/macos/scripts/build-ffmpeg.sh': /^fetch \S+ [0-9a-f]{64}$/,
  'apps/windows/package.ps1': /^Get-File \S+ \S+ '[0-9a-f]{64}'$/,
};

for (const [file, pinned] of Object.entries(scripts)) {
  test(`${file}: mọi lần tải đều kèm SHA-256`, () => {
    const calls = read(file).split('\n').map((l) => l.trimEnd()).filter((l) => /^(fetch|Get-File) /.test(l));
    assert.ok(calls.length >= 2);
    for (const call of calls) assert.match(call, pinned);
    assert.doesNotMatch(read(file), /curl[^\n]*\|\s*tar/);
  });
}

test('pip chỉ cài wheel đã ghim hash, gồm cả phụ thuộc', () => {
  for (const file of ['apps/macos/scripts/package.sh', 'apps/windows/package.ps1']) {
    assert.match(read(file), /pip install [^\n]*--require-hashes[^\n]*--only-binary=:all:[^\n]*requirements-playwright\.txt/);
  }
  const req = read('apps/requirements-playwright.txt').replace(/\\\n/g, ' ').split('\n').filter((l) => l && !l.startsWith('#'));
  assert.deepEqual(req.map((l) => l.split('==')[0]).sort(), ['greenlet', 'playwright', 'pyee', 'typing-extensions']);
  for (const line of req) assert.match(line, /==\S+.*--hash=sha256:[0-9a-f]{64}/);
});

test('hàm fetch dừng trước khi giải nén khi sai hash', { skip: process.platform === 'win32' }, (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'reels-pin-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.writeFileSync(path.join(dir, 'a.txt'), 'a');
  assert.equal(spawnSync('tar', ['-czf', 'a.tar.gz', 'a.txt'], { cwd: dir }).status, 0);
  for (const file of ['apps/macos/scripts/package.sh', 'apps/macos/scripts/build-ffmpeg.sh']) {
    const fn = read(file).match(/^fetch\(\) \{.*\}$/m)[0];
    const out = path.join(dir, path.basename(file));
    fs.mkdirSync(path.join(out, 'sources'), { recursive: true });
    fs.mkdirSync(path.join(out, 'licenses'));
    const args = file.endsWith('package.sh') ? '"$3"' : '';
    const run = spawnSync('bash', ['-c', `set -euo pipefail; WORK="$1"; PREFIX="$1"; ${fn}\nfetch "$2" ${'0'.repeat(64)} ${args}; echo REACHED`,
      'bash', out, `file://${path.join(dir, 'a.tar.gz')}`, out], { encoding: 'utf8' });
    assert.notEqual(run.status, 0, file);
    assert.doesNotMatch(run.stdout, /REACHED/);
    assert.ok(!fs.existsSync(path.join(out, 'a.txt')), file);
  }
});

test('scan-secrets báo lỗi khi thư mục không tồn tại', { skip: process.platform === 'win32' }, () => {
  const run = spawnSync('bash', [path.join(repo, 'apps/macos/scripts/scan-secrets.sh'), path.join(os.tmpdir(), 'reels-khong-ton-tai-xyz')], { encoding: 'utf8' });
  assert.notEqual(run.status, 0, run.stdout);
});

// pip trên Windows đọc requirements bằng cp1252; cmd đọc .cmd theo codepage của máy.
test('tệp công cụ Windows đọc chỉ chứa ASCII', () => {
  for (const file of ['apps/requirements-playwright.txt', 'apps/windows/Reels Studio.cmd']) {
    assert.doesNotMatch(read(file), /[^\x00-\x7f]/, file);
  }
});

test('scan-secrets báo lỗi khi grep không đọc được tệp', { skip: process.platform === 'win32' }, (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'reels-scan-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.writeFileSync(path.join(dir, 'grep'), '#!/bin/sh\nexit 2\n', { mode: 0o755 });
  const run = spawnSync('bash', [path.join(repo, 'apps/macos/scripts/scan-secrets.sh'), dir],
    { encoding: 'utf8', env: { ...process.env, PATH: `${dir}:${process.env.PATH}` } });
  assert.notEqual(run.status, 0, run.stdout);
});
