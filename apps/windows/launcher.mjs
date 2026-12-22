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
child.stdout.once('data', () => {
  const url = `http://127.0.0.1:7717/?token=${token}`;
  console.log(`Reels Studio đang chạy: ${url}\nĐóng cửa sổ này để tắt.`);
  if (!process.argv.includes('--no-browser')) spawn('cmd', ['/c', 'start', '', url], { stdio: 'ignore' });
});
child.on('exit', (code) => {
  if (code) console.error('Không bật được engine. Có thể cổng 7717 đang bận.');
  process.exit(code ?? 0);
});
