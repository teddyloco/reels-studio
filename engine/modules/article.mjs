// `quick --article`: bài đã viết xong → 1 ảnh PNG + 1 video MP4 1080x1920. Hợp đồng: docs/article-contract.md.
// Chữ trên hình chỉ lấy từ bài đưa vào: không thêm giá, %, thông số hay cam kết; thiếu thì ẩn.

import fs from 'node:fs';
import path from 'node:path';
import { buildContentOnlyData } from '../core/content-only.mjs';
import { ERROR_CODES, ReelsStudioError } from '../core/errors.mjs';
import { runCmd, whichBin } from '../core/exec.mjs';
import { ensureDirSafe, guardNotOverwriteSource, publishTransaction, sha256File, withSafeTempDir } from '../core/paths.mjs';
import { buildTemplateHtml } from './templates.mjs';

export const ARTICLE_SCHEMA = 'reels.article.v1';
export const RESULT_SCHEMA = 'reels.article.result.v1';
export const ARTICLE_LIMITS = Object.freeze({ title: 90, subtitle: 120, point: 90, points: 6, minPoints: 2, cta: 70 });

const TEMPLATE = 'checklist-lead-magnet';
const LUFS = -14;
const FIELDS = new Set(['schema', 'id', 'title', 'subtitle', 'points', 'cta', 'accent']);
// Chữ to hơn mẫu gốc để đọc được trên điện thoại; bài dài thì template tự thu nhỏ cho vừa khung.
const READABLE_CSS = `<style>h1{font-size:76px!important;line-height:1.18!important}.sub{font-size:36px!important}
.cl-txt{font-size:40px!important;line-height:1.3!important;min-width:0}.kw-cta{font-size:38px!important}
h1,.sub,.cl-txt,.kw-cta{overflow-wrap:anywhere}</style></head>`;

// Phóng rất chậm cả khung để đoạn cuối (đã hiện đủ ý) không bị tính là đứng hình.
const SLOW_ZOOM = `<script>(function(){const stage=document.getElementById('stage'),seek=window.seek,dur=window.__duration;
window.seek=function(t){seek(t);stage.style.transform='scale('+(1+0.07*Math.min(1,t/dur)).toFixed(5)+')';};})();</script></body>`;

const invalid = (message, hint) => new ReelsStudioError(ERROR_CODES.INPUT_INVALID, message, hint ? { hint } : {});

function cleanText(value, field, max) {
  if (value === undefined || value === null) return '';
  if (typeof value !== 'string') throw invalid(`"${field}" phải là chuỗi chữ`);
  const text = value.replace(/[\u200b\u2060\ufeff\u202a-\u202e\u2066-\u2069]/g, '').replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim();
  // Không tự cắt chữ: cắt ngang có thể làm mất điều kiện đi kèm và đổi nghĩa câu.
  if ([...text].length > max) throw invalid(`"${field}" dài ${[...text].length} ký tự, tối đa ${max}. Hãy viết ngắn lại.`);
  return text;
}

export function validateArticle(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw invalid('Bài phải là một đối tượng JSON');
  if (raw.schema !== undefined && raw.schema !== ARTICLE_SCHEMA) throw invalid(`"schema" phải là "${ARTICLE_SCHEMA}"`);
  const unknown = Object.keys(raw).filter((k) => !FIELDS.has(k));
  if (unknown.length) throw invalid(`Trường không được hỗ trợ: ${unknown.join(', ')}`, `Chỉ nhận: ${[...FIELDS].join(', ')}`);

  const title = cleanText(raw.title, 'title', ARTICLE_LIMITS.title);
  if (!/[\p{L}\p{N}]/u.test(title)) throw invalid('Bài thiếu "title"');
  if (!Array.isArray(raw.points)) throw invalid('Bài thiếu danh sách "points"');
  const points = raw.points.map((p, i) => cleanText(p, `points[${i}]`, ARTICLE_LIMITS.point)).filter(Boolean);
  if (points.length < ARTICLE_LIMITS.minPoints || points.length > ARTICLE_LIMITS.points) {
    throw invalid(`"points" cần ${ARTICLE_LIMITS.minPoints} đến ${ARTICLE_LIMITS.points} ý, đang có ${points.length}`);
  }
  const accent = cleanText(raw.accent, 'accent', 7);
  if (accent && !/^#[0-9a-fA-F]{6}$/.test(accent)) throw invalid('"accent" phải là màu dạng #RRGGBB');

  return {
    schema: ARTICLE_SCHEMA,
    id: cleanText(raw.id, 'id', 80),
    title,
    subtitle: cleanText(raw.subtitle, 'subtitle', ARTICLE_LIMITS.subtitle),
    points,
    cta: cleanText(raw.cta, 'cta', ARTICLE_LIMITS.cta),
    accent,
  };
}

/**
 * Markdown: "# tiêu đề", các dòng gạch đầu dòng là ý, dòng "CTA: ..." là lời kêu gọi. Đoạn văn xuôi khác bị bỏ qua.
 * Dòng viết liền ngay dưới một ý hoặc CTA là phần còn lại của câu đó, phải nối vào, không được bỏ.
 */
export function parseArticleMarkdown(text) {
  const body = String(text)
    .replace(/^\uFEFF/, '')
    .replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '')
    // Ghi chú HTML là chữ nội bộ, không bao giờ lên hình (kể cả ghi chú chưa đóng).
    .replace(/<!--[\s\S]*?(?:-->|$)/g, '');
  const plain = (s) => s.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/\*\*|__|`/g, '').trim();
  let title = '';
  const points = [];
  const ctas = [];
  let open = null; // ý hoặc CTA đang viết dở
  let listed = false; // đã qua dòng trống sau một ý
  let fenced = false;
  for (const line of body.split(/\r?\n/)) {
    if (/^\s*(```|~~~)/.test(line)) {
      fenced = !fenced;
      open = null;
      continue;
    }
    if (fenced) continue;
    if (!line.trim()) {
      listed = listed || Boolean(open);
      open = null;
      continue;
    }
    // Đường kẻ ngang ngắt đoạn: chữ sau nó không thuộc ý phía trên.
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) {
      open = null;
      listed = false;
      continue;
    }
    const heading = /^#{1,6}\s+(.+)$/.exec(line);
    const item = /^(\s*)(?:[-*+]|\d{1,2}[.)])\s+(.+)$/.exec(line);
    const cta = /^\s*(?:(?:[-*+]|\d{1,2}[.)])\s+)?(?:\*\*)?CTA(?:\*\*)?\s*:\s*(?:\*\*)?\s*(.+)$/i.exec(line);
    if (heading) {
      if (!title && line.startsWith('# ')) title = plain(heading[1]);
      open = null;
      listed = false;
    } else if (cta) {
      open = { list: ctas, at: ctas.push(plain(cta[1])) - 1 };
      listed = false;
    } else if (item) {
      if (item[1].includes('\t') || item[1].length > 1) throw invalid(`Gạch đầu dòng thụt lề không lên hình được: "${line.trim()}". Gộp vào ý phía trên hoặc bỏ thụt lề.`);
      open = { list: points, at: points.push(plain(item[2])) - 1 };
      listed = false;
    } else if (/^\s*(?:\*\*)?CTA(?:\*\*)?\s*:/i.test(line)) {
      throw invalid('Dòng "CTA:" đang để trống: viết lời kêu gọi ngay sau dấu hai chấm');
    } else if (open) {
      open.list[open.at] = `${open.list[open.at]} ${plain(line)}`;
    } else if (listed && /^\s+\S/.test(line)) {
      throw invalid(`Đoạn thụt lề sau một ý sẽ bị mất: "${line.trim()}". Gộp vào ý đó hoặc bỏ đi.`);
    } else {
      listed = false;
    }
  }
  if (ctas.length > 1) throw invalid('Markdown chỉ được có một dòng "CTA:"');
  if (!title || points.length === 0) {
    throw invalid('Markdown cần một dòng "# Tiêu đề" và ít nhất một dòng gạch đầu dòng "- ý"');
  }
  return { title, points, ...(ctas.length ? { cta: ctas[0] } : {}) };
}

/** --article nhận đường dẫn tệp .json/.md, hoặc chuỗi JSON viết thẳng. */
function loadArticle(input) {
  if (typeof input !== 'string' || !input.trim()) throw invalid('--article cần một tệp .json/.md hoặc chuỗi JSON');
  let text = input;
  let source = null;
  if (!input.trimStart().startsWith('{')) {
    source = path.resolve(input);
    if (!fs.existsSync(source) || !fs.statSync(source).isFile() || fs.lstatSync(source).isSymbolicLink()) {
      throw new ReelsStudioError(ERROR_CODES.SOURCE_INVALID, `Không tìm thấy bài: ${input}`);
    }
    if (fs.statSync(source).size > 200_000) throw invalid('Tệp bài quá lớn (tối đa 200 KB)');
    text = fs.readFileSync(source, 'utf8');
    if (/\.(md|markdown)$/i.test(source)) return { article: validateArticle(parseArticleMarkdown(text)), source };
  }
  let raw;
  try {
    raw = JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch (err) {
    throw invalid(`JSON không đọc được: ${err.message}`);
  }
  return { article: validateArticle(raw), source };
}

async function loudness(ffmpeg, file, filter) {
  const res = await runCmd(ffmpeg, ['-hide_banner', '-nostats', '-i', file, '-af', `${filter}loudnorm=I=${LUFS}:print_format=json`, '-f', 'null', '-']);
  const json = /\{[^{}]*"input_i"[^{}]*\}/.exec(res.stderr);
  const value = json ? Number(JSON.parse(json[0]).input_i) : NaN;
  if (!Number.isFinite(value)) throw new ReelsStudioError(ERROR_CODES.RENDER_FAILED, 'Không đo được âm lượng nhạc nền');
  return value;
}

/**
 * Ghép nhạc nền tự tổng hợp, đưa về khoảng -14 LUFS.
 * Nhạc có đỉnh nhọn nên loudnorm không đạt đích: tăng âm, chặn đỉnh, đo lại rồi bù phần thiếu.
 */
async function addMusic(ffmpeg, silentVideo, bed, outFile) {
  let gain = LUFS - (await loudness(ffmpeg, bed, ''));
  const chain = () => `volume=${gain.toFixed(2)}dB,alimiter=limit=0.7:attack=5:release=50:level=disabled`;
  for (let i = 0; i < 4; i += 1) {
    const miss = LUFS - (await loudness(ffmpeg, bed, `${chain()},`));
    if (Math.abs(miss) <= 0.15) break;
    gain += miss;
  }
  await runCmd(ffmpeg, [
    '-y', '-v', 'error', '-i', silentVideo, '-i', bed, '-map', '0:v:0', '-map', '1:a:0',
    '-c:v', 'copy', '-af', chain(), '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-shortest',
    '-movflags', '+faststart', outFile,
  ]);
}

/** Trang dựng hình của một bài đã kiểm: mọi chữ trên trang đến từ bài. */
export function buildArticleHtml(article, duration = 12) {
  const data = buildContentOnlyData(TEMPLATE, {
    title: article.title,
    points: article.points,
    cta: article.cta,
    duration,
    ...(article.subtitle ? { subtitle: article.subtitle } : {}),
    ...(article.accent ? { accent: article.accent } : {}),
  });
  return buildTemplateHtml(TEMPLATE, data).html
    .replace('</head>', () => READABLE_CSS)
    .replace('</body>', () => SLOW_ZOOM);
}

/** Mỗi thư mục ra chỉ một lượt dựng tại một thời điểm, để ket-qua.json luôn đúng bài. */
async function withOutDirLock(outDir, work) {
  const lock = path.join(outDir, '.article.lock');
  const take = () => fs.writeFileSync(lock, String(process.pid), { flag: 'wx' });
  try {
    take();
  } catch (err) {
    if (err.code !== 'EEXIST') throw err;
    const owner = Number(fs.readFileSync(lock, 'utf8'));
    let alive = true;
    try {
      process.kill(owner, 0);
    } catch (probe) {
      alive = probe.code === 'EPERM';
    }
    if (!owner || alive) {
      throw new ReelsStudioError(ERROR_CODES.PATH_FORBIDDEN, `Thư mục đang có lượt dựng khác: ${outDir}`, {
        hint: `Mỗi bài dùng một --out-dir riêng. Nếu chắc không còn lượt nào chạy, xoá ${lock}`,
      });
    }
    fs.rmSync(lock, { force: true });
    take();
  }
  try {
    return await work();
  } finally {
    fs.rmSync(lock, { force: true });
  }
}

export async function buildArticle({ flags, run }) {
  const { article, source } = loadArticle(flags.article);
  if (!flags['out-dir'] || flags['out-dir'] === true) throw invalid('Cần --out-dir <thư mục>');
  const duration = Number(flags.duration ?? 12);
  if (!Number.isFinite(duration) || duration < 6 || duration > 30) throw invalid('--duration phải từ 6 đến 30 giây');

  const html = buildArticleHtml(article, duration);

  const outDir = path.resolve(flags['out-dir']);
  ensureDirSafe(outDir);
  const sources = source ? [source] : [];
  const out = { video: path.join(outDir, 'video.mp4'), image: path.join(outDir, 'anh.png'), result: path.join(outDir, 'ket-qua.json') };
  const ffmpeg = whichBin(['ffmpeg']);
  if (!ffmpeg) throw new ReelsStudioError(ERROR_CODES.TOOL_MISSING, 'Cần cài ffmpeg');

  // Ba đích phải ghi được và không phải chính tệp bài, biết trước khi tốn công dựng.
  for (const dest of Object.values(out)) {
    guardNotOverwriteSource(dest, sources);
    if (fs.lstatSync(dest, { throwIfNoEntry: false })?.isSymbolicLink()) {
      throw new ReelsStudioError(ERROR_CODES.PATH_FORBIDDEN, `Không ghi đè liên kết: ${dest}`);
    }
  }

  return withOutDirLock(outDir, () => withSafeTempDir('reels-article', async (tmp) => {
    // Lỗi giữa chừng thì thư mục không được còn kết quả cũ báo "đạt".
    fs.rmSync(out.result, { force: true });
    const page = path.join(tmp, 'index.html');
    const silent = path.join(tmp, 'silent.mp4');
    const bed = path.join(tmp, 'bed.wav');
    const video = path.join(tmp, 'video.mp4');
    const image = path.join(tmp, 'anh.png');
    fs.writeFileSync(page, html, 'utf8');
    await run('motion-render', [page], { out: silent, fps: '30', duration: String(duration) });
    await run('synth', ['bed'], { out: bed, duration: String(duration), seed: article.id || article.title });
    await addMusic(ffmpeg, silent, bed, video);
    // Ảnh đăng bài = khung cuối, lúc đã hiện đủ mọi ý.
    await runCmd(ffmpeg, ['-y', '-v', 'error', '-sseof', '-0.1', '-i', video, '-frames:v', '1', '-update', '1', image]);

    // Kiểm và lấy mã băm trên chính tệp vừa dựng, rồi mới công bố cả ba một lượt.
    const check = await run('check', [video], { lufs: String(LUFS), size: '1080x1920', fps: '30' });
    const result = {
      schema: RESULT_SCHEMA,
      id: article.id,
      ok: true,
      // Đường dẫn tính từ thư mục chứa ket-qua.json, để chép cả thư mục đi nơi khác vẫn đúng.
      image: { file: 'anh.png', width: 1080, height: 1920, sha256: sha256File(image) },
      video: { file: 'video.mp4', width: 1080, height: 1920, duration_sec: duration, sha256: sha256File(video) },
      text: { title: article.title, subtitle: article.subtitle, points: article.points, cta: article.cta },
      check: {
        verdict: check.verdict,
        lufs: check.metrics?.loudness?.input_i ?? null,
        black_frames: check.metrics?.black_segments?.length ?? null,
        frozen_segments: check.metrics?.freeze_segments?.length ?? null,
      },
    };
    const staged = path.join(tmp, 'ket-qua.json');
    fs.writeFileSync(staged, `${JSON.stringify(result, null, 2)}\n`, 'utf8');
    publishTransaction(
      [
        { stagedPath: video, destPath: out.video },
        { stagedPath: image, destPath: out.image },
        { stagedPath: staged, destPath: out.result },
      ],
      { sources },
    );
    return { ...result, out_dir: outDir, result_file: out.result };
  }));
}
