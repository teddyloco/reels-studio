// API cho app native: danh sách mẫu và job dựng video 1080x1920 từ nội dung người dùng.

import fs from 'node:fs';
import path from 'node:path';
import { ERROR_CODES, ReelsStudioError } from './errors.mjs';
import { ensureContainedNonSymlink, ensureDirSafe, publishStagedFile, safeWriteText } from './paths.mjs';
import { PRICE_SLOT_TEMPLATES } from './content-only.mjs';
import { mixAudio } from './studio-sound.mjs';
import { runCmd } from './exec.mjs';
import { jobContext } from './job-runtime.mjs';
import { VIENEU_PRESET_VOICES } from '../modules/speech.mjs';
import { TEMPLATE_CATALOG } from '../modules/templates.mjs';

// glb-showcase cần tệp 3D người dùng đưa vào, app chưa có ô chọn.
const HIDDEN = new Set(['glb-showcase']);
export const MAX_POINTS = 5;

export function appTemplates() {
  return TEMPLATE_CATALOG.filter((t) => !HIDDEN.has(t.id)).map((t) => ({
    id: t.id,
    name: t.name,
    category: t.category,
    webgl: Boolean(t.webgl),
    has_price: Boolean(PRICE_SLOT_TEMPLATES[t.id]),
  }));
}

function text(value, max) {
  return typeof value === 'string' ? value.replace(/\0/g, '').trim().slice(0, max) : '';
}

function invalid(message) {
  return new ReelsStudioError(ERROR_CODES.INPUT_INVALID, message);
}

/** Thư mục dự án con nằm trong thư mục Studio đang mở; bỏ trống = chính nó. */
export function projectFolder(rootDir, folder) {
  if (folder === undefined || folder === null || folder === '') return rootDir;
  if (typeof folder !== 'string' || !/^[a-z0-9][a-z0-9_-]{0,63}$/i.test(folder)) throw invalid('Tên thư mục dự án không hợp lệ.');
  const full = ensureContainedNonSymlink(folder, rootDir);
  ensureDirSafe(full, rootDir);
  return full;
}

export function parseRenderRequest(p) {
  const template = text(p.template, 64);
  if (!appTemplates().some((t) => t.id === template)) throw invalid('Chọn một mẫu có trong danh sách.');
  const title = text(p.title, 120);
  if (!title) throw invalid('Nhập tiêu đề video.');
  const rawPoints = Array.isArray(p.points) ? p.points : [];
  // Lệnh template tách ý theo ';' và xuống dòng, nên bỏ hai ký tự này trong từng ý.
  const points = rawPoints.map((x) => text(x, 240).replace(/[;\n]+/g, ', ')).filter(Boolean);
  if (points.length > MAX_POINTS) throw invalid(`Tối đa ${MAX_POINTS} ý.`);
  const duration = p.duration === undefined ? 12 : Number(p.duration);
  if (!Number.isFinite(duration) || duration < 4 || duration > 60) throw invalid('Thời lượng từ 4 đến 60 giây.');
  const voice = text(p.voice, 64);
  if (voice && !VIENEU_PRESET_VOICES.some((v) => v.id === voice)) throw invalid('Chọn một giọng đọc có trong danh sách.');
  return { template, title, points, cta: text(p.cta, 120), price: text(p.price, 40), duration, ...(voice ? { voice } : {}) };
}

/** Chia đều thời lượng: tiêu đề + từng ý + câu kêu gọi. */
export function sceneList({ title, points, cta, duration }) {
  const lines = [title, ...points, ...(cta ? [cta] : [])];
  const step = duration / lines.length;
  return lines.map((line, i) => ({
    index: i,
    kind: i === 0 ? 'title' : cta && i === lines.length - 1 ? 'cta' : 'point',
    text: line,
    start: Number((i * step).toFixed(3)),
    end: Number(((i + 1) * step).toFixed(3)),
  }));
}

export async function runTemplateRender({ kernel, projectDir, job, params }) {
  const request = parseRenderRequest(params);
  projectDir = projectFolder(projectDir, params.folder);
  const workRel = path.join('studio-out', job.id);
  ensureDirSafe(path.join(projectDir, 'studio-out'), projectDir);
  const workDir = ensureContainedNonSymlink(workRel, projectDir);
  const priceKey = PRICE_SLOT_TEMPLATES[request.template]?.price;
  const file = `video-${job.id}.mp4`;
  const staged = path.join(workDir, 'out.mp4');
  const stopIfCanceled = () => {
    if (jobContext.getStore()?.canceled) throw new ReelsStudioError(ERROR_CODES.RENDER_FAILED, 'Job canceled');
  };
  let result;
  try {
    ensureDirSafe(workDir, projectDir);
    // Đọc lời trước để video đủ dài, không cắt mất đoạn cuối.
    const wav = path.join(workDir, 'voice.wav');
    let duration = request.duration;
    if (request.voice) {
      job.summary = `Đang đọc lời bằng giọng ${request.voice}…`;
      const speech = await kernel.runCommand('tts', [], {
        provider: 'vieneu',
        voice: request.voice,
        text: [request.title, ...request.points, request.cta].filter(Boolean).join('. '),
        out: wav,
      });
      const needed = Math.ceil((Number(speech?.duration) || 0) + 0.5);
      if (needed > 60) throw invalid(`Lời đọc dài ${needed} giây, quá 60 giây. Rút ngắn các ý rồi tạo lại.`);
      duration = Math.max(duration, needed);
    }
    stopIfCanceled();
    // papercut-reel không có ô kêu gọi: đưa câu kêu gọi thành ý cuối để không bị mất.
    const ctaAsPoint = request.template === 'papercut-reel' && request.cta;
    const data = {
      title: request.title,
      points: ctaAsPoint ? [...request.points, request.cta] : request.points,
      ...(request.cta && !ctaAsPoint ? { cta: request.cta } : {}),
      ...(priceKey && request.price ? { [priceKey]: request.price } : {}),
      duration,
    };
    result = await kernel.runCommand('template', ['render', request.template], {
      'out-dir': workDir,
      data: JSON.stringify(data),
      'content-only': true,
      render: true,
      out: staged,
    });
    let output = staged;
    if (request.voice) {
      output = path.join(workDir, 'voiced.mp4');
      const mix = new URLSearchParams({ video: path.relative(projectDir, staged), mode: 'fx', gain: '1' });
      await mixAudio(projectDir, mix, wav, output, { nested: true, exec: runCmd });
    }
    stopIfCanceled();
    publishStagedFile(output, path.join(projectDir, file), { rootDir: projectDir });
  } finally {
    fs.rmSync(workDir, { recursive: true, force: true });
  }

  const duration = Number(result.duration) || request.duration;
  const reel = { version: 1, file, ...request, duration, scenes: sceneList({ ...request, duration }) };
  const sidecar = `video-${job.id}.reel.json`;
  safeWriteText(path.join(projectDir, sidecar), `${JSON.stringify(reel, null, 2)}\n`, { rootDir: projectDir });
  job.output_file = file;
  job.summary = 'Đã lưu MP4 vào dự án.';
  return { file, sidecar, width: result.rendered?.width, height: result.rendered?.height, scenes: reel.scenes };
}
