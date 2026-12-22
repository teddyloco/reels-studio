/**
 * Cổng kiểm tra chất lượng dự án ReelFlow:
 * - node --check mọi tệp .js/.mjs
 * - JSON.parse mọi tệp .json
 * - Quét chuỗi nhãn hiệu cấm (0 hit, trừ tệp đặc tả đầu vào)
 * - Quét ký tự CJK (0 hit)
 * - Quét kích thước tệp nguồn (< 40 KB)
 * - Kiểm tra manifest.json và các tệp bắt buộc
 */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MAX_SOURCE_BYTES = 40 * 1024;
const SKIP_SCAN_FILES = new Set(['SPEC.md', 'BUILD-ORDER.md']);
const CJK_REGEX = /[\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF]/u;

// Giải mã danh sách chuỗi cấm tại thời điểm chạy để bản thân script cũng sạch 100%
const BANNED_CODEPOINTS = [
  [116, 111, 98, 121, 102, 108, 111, 119],
  [116, 111, 98, 121],
  [116, 111, 98, 121, 46, 118, 110],
  [108, 97, 98, 115, 46, 116, 111, 98, 121],
  [116, 111, 98, 121, 32, 115, 116, 117, 100, 105, 111],
  [97, 117, 116, 111, 102, 108, 111, 119]
];
const BANNED_TERMS = BANNED_CODEPOINTS.map((codes) => String.fromCharCode(...codes));
const MARKER_PATTERNS = [
  new RegExp(`\\b${'TO'}${'DO'}\\b`),
  new RegExp(`\\b${'FIX'}${'ME'}\\b`)
];

const EXPECTED_HOSTS = [
  'https://flow.google.com/*',
  'https://chatgpt.com/*',
  'https://grok.com/*',
  'https://gemini.google.com/*',
  'https://muse.ai/*'
];

const REQUIRED_FILES = [
  'manifest.json',
  'background.js',
  'sidepanel/index.html',
  'sidepanel/sidepanel.css',
  'sidepanel/sidepanel.js',
  'sidepanel/op-page.js',
  'sidepanel/workflow-engine.js',
  'motion/motion-model.js',
  'content/provider-driver.js',
  'content/provider-driver-lib.js',
  'shared/protocol.js',
  'shared/storage.js',
  'shared/i18n.js',
  'rules/providers.json',
  'rules/models.json',
  'preview/index.html',
  'preview/preview.js',
  'preview/preview.css',
  'scripts/check.mjs',
  'tests/workflow-engine.test.mjs',
  'tests/motion-model.test.mjs',
  'tests/manifest-brand.test.mjs',
  'tests/provider-driver.test.mjs',
  'tests/storage-protocol.test.mjs',
  'README.md',
  'LICENSE',
  'NOTICE'
];

/**
 * Đệ quy thu thập toàn bộ tệp trong thư mục dự án.
 * @param {string} dir
 * @param {string[]} [acc]
 * @returns {string[]}
 */
function walkFiles(dir, acc = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === '.git' || entry.name === 'node_modules') {
      continue;
    }
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkFiles(full, acc);
    } else if (entry.isFile()) {
      acc.push(full);
    }
  }
  return acc;
}

const files = walkFiles(ROOT).sort();
const errors = [];
let jsCount = 0;
let jsonCount = 0;
let scannedCount = 0;

for (const absPath of files) {
  const rel = path.relative(ROOT, absPath).split(path.sep).join('/');
  const ext = path.extname(rel).toLowerCase();
  const stat = fs.statSync(absPath);

  if (!SKIP_SCAN_FILES.has(rel)) {
    scannedCount += 1;

    if (stat.size >= MAX_SOURCE_BYTES) {
      errors.push(`[SIZE] ${rel} is ${stat.size} bytes (limit < ${MAX_SOURCE_BYTES})`);
    }

    const content = fs.readFileSync(absPath, 'utf8');
    const lower = content.toLowerCase();

    for (const term of BANNED_TERMS) {
      if (lower.includes(term)) {
        errors.push(`[BRAND] Forbidden term matched in ${rel}`);
        break;
      }
    }

    if (CJK_REGEX.test(content)) {
      errors.push(`[CJK] CJK character detected in ${rel}`);
    }

    for (const rx of MARKER_PATTERNS) {
      if (rx.test(content)) {
        errors.push(`[MARKER] Leftover unfinished marker in ${rel}`);
      }
    }
  }

  if (ext === '.js' || ext === '.mjs') {
    jsCount += 1;
    try {
      execFileSync(process.execPath, ['--check', absPath], { stdio: 'pipe' });
    } catch (err) {
      const detail = err.stderr ? String(err.stderr).trim() : String(err);
      errors.push(`[SYNTAX] ${rel}: ${detail}`);
    }
  } else if (ext === '.json') {
    jsonCount += 1;
    try {
      JSON.parse(fs.readFileSync(absPath, 'utf8'));
    } catch (err) {
      errors.push(`[JSON] ${rel}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }
}

// Kiểm tra đủ tệp bắt buộc theo kiến trúc SPEC
for (const reqRel of REQUIRED_FILES) {
  if (!fs.existsSync(path.join(ROOT, reqRel))) {
    errors.push(`[STRUCTURE] Missing required file: ${reqRel}`);
  }
}

// Kiểm tra manifest.json
const manifestPath = path.join(ROOT, 'manifest.json');
try {
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  if (manifest.manifest_version !== 3) {
    errors.push('[MANIFEST] manifest_version must be 3');
  }
  if (manifest.name !== 'ReelFlow — AI Workflow Studio') {
    errors.push(`[MANIFEST] Unexpected name: ${manifest.name}`);
  }
  if (manifest.short_name !== 'ReelFlow') {
    errors.push(`[MANIFEST] Unexpected short_name: ${manifest.short_name}`);
  }
  if (manifest.version !== '0.1.0') {
    errors.push(`[MANIFEST] Unexpected version: ${manifest.version}`);
  }
  if (Array.isArray(manifest.permissions) && manifest.permissions.includes('<all_urls>')) {
    errors.push('[MANIFEST] permissions must not include <all_urls>');
  }
  if (manifest.side_panel?.default_path !== 'sidepanel/index.html') {
    errors.push('[MANIFEST] side_panel.default_path must be sidepanel/index.html');
  }
  if (manifest.background?.service_worker !== 'background.js' || manifest.background?.type !== 'module') {
    errors.push('[MANIFEST] background must be background.js with type module');
  }
  const hosts = Array.isArray(manifest.host_permissions) ? manifest.host_permissions : [];
  if (hosts.length !== EXPECTED_HOSTS.length || EXPECTED_HOSTS.some((h) => !hosts.includes(h))) {
    errors.push('[MANIFEST] host_permissions must match the 5 expected provider hosts');
  }
} catch (err) {
  errors.push(`[MANIFEST] Unable to validate manifest.json: ${err instanceof Error ? err.message : String(err)}`);
}

console.log(`ReelFlow Check Summary:`);
console.log(`- JS/MJS syntax checked: ${jsCount}`);
console.log(`- JSON parsed: ${jsonCount}`);
console.log(`- Source files scanned (brand/CJK/size/marker): ${scannedCount}`);

if (errors.length > 0) {
  console.error(`CHECK: FAIL (${errors.length} issue(s))`);
  for (const item of errors) {
    console.error(`  - ${item}`);
  }
  process.exit(1);
}

console.log('CHECK: PASS (0 errors)');
process.exit(0);
