// Khoá người dùng tự nhập (bản Windows), lưu trong thư mục người dùng, không nằm trong bản cài.

import fs from 'node:fs';
import path from 'node:path';

export const SETTING_NAMES = Object.freeze(['OPENAI_BASE_URL', 'OPENAI_API_KEY', 'OPENAI_MODEL']);
const SECRET = 'OPENAI_API_KEY';

export function settingsEnabled() {
  return Boolean(process.env.REELS_STUDIO_SETTINGS_FILE);
}

/** Đọc tệp cài đặt, chỉ lấy các tên trong SETTING_NAMES có giá trị chữ không rỗng. */
export function loadSettingsFile(file) {
  try {
    const data = JSON.parse(fs.readFileSync(file, 'utf8'));
    return Object.fromEntries(
      SETTING_NAMES.filter((n) => typeof data[n] === 'string' && data[n]).map((n) => [n, data[n]]),
    );
  } catch {
    return {};
  }
}

function load() {
  return loadSettingsFile(process.env.REELS_STUDIO_SETTINGS_FILE);
}

export function readUserSettings({ mask = false } = {}) {
  const data = load();
  if (mask && data[SECRET]) data[SECRET] = '••••';
  return data;
}

/** Ghi cài đặt và nạp ngay vào tiến trình. Ô khoá để nguyên dấu che thì giữ khoá cũ. */
export function writeUserSettings(input) {
  const data = load();
  for (const name of SETTING_NAMES) {
    const value = input?.[name];
    if (typeof value !== 'string' || (name === SECRET && value === '••••')) continue;
    const clean = value.trim().slice(0, 500);
    if (clean) {
      data[name] = clean;
      process.env[name] = clean;
    } else {
      delete data[name];
      delete process.env[name];
    }
  }
  const file = process.env.REELS_STUDIO_SETTINGS_FILE;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`, { mode: 0o600 });
}
