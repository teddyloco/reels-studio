// Bật engine từ bản .zip Windows rồi mở giao diện web cục bộ.

import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const runtime = path.join(root, 'runtime');
const settingsFile = path.join(process.env.APPDATA || os.homedir(), 'ReelsStudio', 'settings.json');
const library = process.env.REELS_LIBRARY || path.join(os.homedir(), 'Videos', 'Reels Studio');
fs.mkdirSync(library, { recursive: true });

// Tệp cài đặt nằm ở thư mục người dùng, ai sửa cũng được: chỉ nạp các tên trong danh sách,
// không để PATH, NODE_OPTIONS... lọt vào tiến trình engine.
const { loadSettingsFile } = await import(pathToFileURL(path.join(root, 'engine-root', 'engine', 'core', 'user-settings.mjs')));
const saved = loadSettingsFile(settingsFile);

const token = process.env.REELS_STUDIO_TOKEN || crypto.randomBytes(24).toString('hex');
const pathKey = Object.keys(process.env).find((k) => k.toLowerCase() === 'path') || 'Path';
const env = {
  ...process.env,
  ...saved,
  [pathKey]: [path.join(runtime, 'bin'), path.join(runtime, 'python'), process.env[pathKey]].join(path.delimiter),
  REELS_CHROMIUM_BIN: path.join(runtime, 'chromium', 'headless_shell.exe'),
  REELS_STUDIO_SETTINGS_FILE: settingsFile,
  REELS_STUDIO_TOKEN: token,
  PYTHONDONTWRITEBYTECODE: '1',
};

const child = spawn(
  process.execPath,
  [path.join(root, 'engine-root', 'bin', 'reels-studio.mjs'), 'studio', '--project', library, '--port', '7717'],
  { env, stdio: ['ignore', 'pipe', 'inherit'] },
);
// Engine in đúng một dòng JSON khi bật: chỉ mở trình duyệt khi ok === true (cổng bận thì ok:false).
let output = '';
let answered = false;
let failed = false;
child.stdout.on('data', (chunk) => {
  if (answered) return;
  output += chunk;
  const end = output.indexOf('\n');
  if (end < 0) return;
  answered = true;
  let boot = null;
  try {
    boot = JSON.parse(output.slice(0, end));
  } catch {}
  if (boot?.ok !== true) {
    failed = true;
    console.error(`Không bật được engine. ${boot?.error?.message ?? 'Có thể cổng 7717 đang bận.'}`);
    child.kill();
    return;
  }
  const url = `http://127.0.0.1:7717/?token=${token}`;
  console.log(`Reels Studio đang chạy: ${url}\nĐóng cửa sổ này để tắt.`);
  if (!process.argv.includes('--no-browser')) spawn('cmd', ['/c', 'start', '', url], { stdio: 'ignore' });
});
child.stdout.setEncoding('utf8');
// 'close' chứ không phải 'exit': chờ đọc hết stdout rồi mới quyết mã thoát.
child.on('close', (code) => {
  if (code && !failed) console.error('Không bật được engine. Có thể cổng 7717 đang bận.');
  process.exit(failed ? 1 : (code ?? 0));
});
