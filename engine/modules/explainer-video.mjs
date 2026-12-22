// Reels Studio v4.3 — Explainer Video: catalog 132 mẫu Code-Cinema (MIT)
// Làm sạch từ upstream doorlessai/explainer-video (xem skills/explainer-video/NOTICE).
// Lệnh: explainer-video ls | search <kw> | show <id> | stats — chỉ đọc catalog tĩnh, 0 mạng, 0 token.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ERROR_CODES, ReelsStudioError } from '../core/errors.mjs';
import { ZERO_PAYWALL, ZERO_WATERMARK } from '../core/kernel.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..', '..');
export const EXPLAINER_VIDEO_DIR = path.join(REPO_ROOT, 'skills', 'explainer-video');
export const EXPLAINER_VIDEO_STYLES_DIR = path.join(EXPLAINER_VIDEO_DIR, 'styles');
const ID_RE = /^[a-z0-9][a-z0-9-]{1,60}$/;

const bad = (msg, hint = '') => new ReelsStudioError(ERROR_CODES.INPUT_INVALID, msg, { hint });

let cachedCatalog = null;

function relFromRepo(absPath) {
  return path.relative(REPO_ROOT, absPath).split(path.sep).join('/');
}

function readStyleMeta(sid, dir) {
  const metaPath = path.join(dir, 'style.json');
  if (!fs.existsSync(metaPath)) return null;
  let raw;
  try {
    raw = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
  } catch {
    return null;
  }
  const bc = raw.benchmarkChannel && typeof raw.benchmarkChannel === 'object' ? raw.benchmarkChannel : null;
  const demoFile = path.join(dir, 'demo', 'index.html');
  const styleFile = path.join(dir, 'STYLE.md');
  return {
    id: String(raw.id || sid),
    order: Number(raw.order) || 0,
    station: String(raw.station || ''),
    station_title: String(raw.stationTitleEn || raw.station || ''),
    title: String(raw.titleEn || sid),
    tagline: String(raw.taglineEn || ''),
    palette: Array.isArray(raw.palette) ? raw.palette : [],
    bgm: String(raw.bgm || ''),
    best_for: Array.isArray(raw.bestForEn) ? raw.bestForEn : [],
    demo_title: String(raw.demoTitleEn || ''),
    duration: Number(raw.duration) || 0,
    fps: Number(raw.fps) || 30,
    supports: Array.isArray(raw.supports) ? raw.supports : ['16:9'],
    tech: Array.isArray(raw.tech) ? raw.tech : [],
    benchmark: bc
      ? {
          name: String(bc.name || ''),
          handle: String(bc.handle || ''),
          subscribers: String(bc.subscribersDisplay || ''),
        }
      : null,
    has_demo: fs.existsSync(demoFile),
    style_path: relFromRepo(styleFile),
    demo_path: relFromRepo(demoFile),
  };
}

export function loadCatalog({ refresh = false } = {}) {
  if (cachedCatalog && !refresh) return cachedCatalog;
  if (!fs.existsSync(EXPLAINER_VIDEO_STYLES_DIR)) return [];
  const items = [];
  for (const ent of fs.readdirSync(EXPLAINER_VIDEO_STYLES_DIR, { withFileTypes: true })) {
    if (!ent.isDirectory() || !ID_RE.test(ent.name)) continue;
    const meta = readStyleMeta(ent.name, path.join(EXPLAINER_VIDEO_STYLES_DIR, ent.name));
    if (meta) items.push(meta);
  }
  items.sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
  cachedCatalog = items;
  return cachedCatalog;
}

export function filterCatalog({ station = '', aspect = '' } = {}) {
  let items = loadCatalog();
  const st = String(station || '').trim().toLowerCase();
  if (st) items = items.filter((s) => s.station.toLowerCase() === st || s.station.toLowerCase().startsWith(`${st}-`) || s.station_title.toLowerCase().includes(st));
  const asp = String(aspect || '').trim();
  if (asp) items = items.filter((s) => s.supports.includes(asp));
  return items;
}

export function searchStyles(query, { station = '', aspect = '', limit = 20 } = {}) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) throw bad('Cần từ khoá cho "explainer-video search <kw>"');
  const terms = q.split(/\s+/).filter(Boolean);
  const pool = filterCatalog({ station, aspect });
  const scored = [];
  for (const s of pool) {
    const hay = [s.id, s.title, s.tagline, s.demo_title, s.station, s.station_title, ...s.best_for, ...s.tech].join(' ').toLowerCase();
    let score = 0;
    for (const t of terms) {
      if (!hay.includes(t)) continue;
      score += 1;
      if (s.id.includes(t)) score += 2;
      if (s.title.toLowerCase().includes(t)) score += 2;
      if (s.tagline.toLowerCase().includes(t)) score += 1;
    }
    if (score > 0) scored.push({ score, style: s });
  }
  scored.sort((a, b) => b.score - a.score || a.style.order - b.style.order);
  const max = Math.max(1, Math.min(Number(limit) || 20, 132));
  return scored.slice(0, max).map((x) => ({ ...x.style, score: x.score }));
}

export function showStyle(id) {
  const sid = String(id || '').trim();
  if (!sid || !ID_RE.test(sid)) throw bad(`Mã mẫu không hợp lệ: "${id || ''}"`, 'Mã mẫu chỉ gồm chữ thường, số và dấu gạch nối.');
  const found = loadCatalog().find((s) => s.id === sid);
  if (!found) throw bad(`Không có mẫu "${sid}" trong 132 mẫu`, 'Chạy "reels explainer-video ls" để xem danh sách.');
  const mdAbs = path.join(REPO_ROOT, found.style_path);
  const styleMd = fs.existsSync(mdAbs) ? fs.readFileSync(mdAbs, 'utf8') : '';
  return { ...found, style_bytes: Buffer.byteLength(styleMd, 'utf8'), style_md: styleMd };
}

export function catalogStats() {
  const all = loadCatalog();
  const byStation = new Map();
  let withDemo = 0;
  const aspect = { '16:9': 0, '9:16': 0 };
  for (const s of all) {
    if (s.has_demo) withDemo += 1;
    if (s.supports.includes('16:9')) aspect['16:9'] += 1;
    if (s.supports.includes('9:16')) aspect['9:16'] += 1;
    const key = s.station || 'unknown';
    if (!byStation.has(key)) byStation.set(key, { station: key, station_title: s.station_title, count: 0 });
    byStation.get(key).count += 1;
  }
  const stations = [...byStation.values()].sort((a, b) => a.station.localeCompare(b.station));
  return {
    total: all.length,
    with_demo: withDemo,
    aspects: aspect,
    stations: stations.length,
    by_station: stations,
    zero_watermark: ZERO_WATERMARK,
    zero_paywall: ZERO_PAYWALL,
  };
}

export default {
  name: 'explainer-video',
  version: '4.3.0',
  provides: ['explainer-video'],
  needs: [],
  register(api) {
    api.registerService('explainer-video', { loadCatalog, filterCatalog, searchStyles, showStyle, catalogStats });

    api.registerCommand({
      name: 'explainer-video',
      summary: 'Tra kho 132 mẫu Code-Cinema Explainer Video (Vox, Kurzgesagt, Fern, 3Blue1Brown...) đã làm sạch trong skills/explainer-video',
      usage:
        'reels-studio explainer-video [ls | search <kw> | show <id> | stats] [--station <slug>] [--aspect 16:9|9:16] [--limit 20]',
      async run({ args, flags }) {
        const action = String(args[0] || 'ls').toLowerCase();
        const aspect = flags.aspect && flags.aspect !== true ? String(flags.aspect).trim() : '';
        if (aspect && !['16:9', '9:16'].includes(aspect)) {
          throw bad(`--aspect không hợp lệ: "${aspect}" (chỉ nhận 16:9 hoặc 9:16)`);
        }
        const station = flags.station && flags.station !== true ? String(flags.station).trim() : '';

        if (action === 'ls' || action === 'list') {
          const items = filterCatalog({ station, aspect });
          return {
            action: 'ls',
            count: items.length,
            total: loadCatalog().length,
            ...(station ? { station } : {}),
            ...(aspect ? { aspect } : {}),
            styles: items.map((s) => ({
              id: s.id,
              order: s.order,
              station: s.station,
              title: s.title,
              supports: s.supports,
              duration: s.duration,
              bgm: s.bgm,
              demo: s.demo_path,
              style: s.style_path,
            })),
            zero_watermark: ZERO_WATERMARK,
            zero_paywall: ZERO_PAYWALL,
          };
        }

        if (action === 'search') {
          const kw = args.slice(1).join(' ').trim();
          const limit = flags.limit && flags.limit !== true ? Number.parseInt(String(flags.limit), 10) : 20;
          const matched = searchStyles(kw, { station, aspect, limit });
          return {
            action: 'search',
            query: kw,
            count: matched.length,
            total: loadCatalog().length,
            results: matched.map((s) => ({
              id: s.id,
              order: s.order,
              station: s.station,
              title: s.title,
              tagline: s.tagline,
              best_for: s.best_for,
              supports: s.supports,
              duration: s.duration,
              demo: s.demo_path,
              score: s.score,
            })),
          };
        }

        if (action === 'show') {
          return { action: 'show', ...showStyle(args[1]) };
        }

        if (action === 'stats') {
          return { action: 'stats', ...catalogStats() };
        }

        throw bad(`Hành động không hợp lệ: "${action}"`, 'Dùng ls | search <kw> | show <id> | stats.');
      },
    });

    api.registerMcpTool({
      name: 'reels_explainer_video',
      description: 'Tra cứu 132 mẫu Explainer Video Code-Cinema đã làm sạch (Vox, Kurzgesagt, Fern, 3Blue1Brown...) trong skills/explainer-video: ls, search, show, stats',
      inputSchema: {
        type: 'object',
        properties: {
          action: { type: 'string', enum: ['ls', 'search', 'show', 'stats'], description: 'ls (mặc định) | search | show | stats' },
          id: { type: 'string', description: 'Mã mẫu cho action=show' },
          query: { type: 'string', description: 'Từ khoá cho action=search' },
          station: { type: 'string', description: 'Lọc theo nhóm, vd 03-ai-tech' },
          aspect: { type: 'string', description: 'Lọc theo tỉ lệ 16:9 | 9:16' },
          limit: { type: 'number', description: 'Số kết quả tối đa cho search (mặc định 20)' },
        },
      },
      handler: (args = {}) => {
        const action = args.action ? String(args.action) : 'ls';
        const pos = [action];
        if (action === 'search' && args.query) pos.push(String(args.query));
        if (action === 'show' && args.id) pos.push(String(args.id));
        const flags = {};
        if (args.station) flags.station = String(args.station);
        if (args.aspect) flags.aspect = String(args.aspect);
        if (args.limit !== undefined) flags.limit = String(args.limit);
        return api.kernel.runCommand('explainer-video', pos, flags);
      },
    });
  },
};
