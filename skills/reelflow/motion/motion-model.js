/**
 * Mô hình dữ liệu tách khung thời gian cho Motion Studio (pure ESM).
 */

export const ALLOWED_RATIOS = Object.freeze(['9:16', '16:9', '1:1', '3:4', '4:3']);
export const ALLOWED_RESOLUTIONS = Object.freeze(['360p', '720p']);
export const ALLOWED_SPEECH_AGENTS = Object.freeze(['ChatGPT', 'Gemini']);
export const MIN_FRAMES = 1;
export const MAX_FRAMES = 8;

/**
 * Làm tròn số thực tới 3 chữ số thập phân để tránh lệch dấu phẩy động.
 * @param {number} value
 * @returns {number}
 */
function round3(value) {
  return Math.round(value * 1000) / 1000;
}

/**
 * Chia tổng thời lượng video thành danh sách đoạn khung liên tiếp có tổng khớp duration.
 * @param {number} duration Tổng thời lượng tính bằng giây (> 0)
 * @param {number} [frames] Số lượng khung chia (số nguyên từ 1 đến 8)
 * @returns {Array<{ index: number, start: number, end: number, duration: number }>}
 */
export function splitFrames(duration, frames = 2) {
  if (typeof duration !== 'number' || !Number.isFinite(duration) || duration <= 0) {
    throw new RangeError('duration must be a finite number greater than 0');
  }
  if (!Number.isInteger(frames) || frames < MIN_FRAMES || frames > MAX_FRAMES) {
    throw new RangeError(`frames must be an integer between ${MIN_FRAMES} and ${MAX_FRAMES}`);
  }

  const total = round3(duration);
  const segments = [];
  let cursor = 0;

  for (let i = 0; i < frames; i += 1) {
    const end = i === frames - 1 ? total : round3((total * (i + 1)) / frames);
    const segDuration = round3(end - cursor);
    segments.push({
      index: i,
      start: cursor,
      end,
      duration: segDuration
    });
    cursor = end;
  }

  return segments;
}

/**
 * Dựng kế hoạch Motion chuẩn hoá kèm danh sách đoạn khung và 4 hàng track timeline.
 * @param {{
 *   duration?: number,
 *   ratio?: string,
 *   resolution?: string,
 *   sourceUrl?: string,
 *   refImage?: string,
 *   speechAgent?: string,
 *   syncDialogue?: boolean,
 *   showSubtitles?: boolean,
 *   translateDialogue?: boolean,
 *   autoDownload?: boolean,
 *   frames?: number
 * }} [input]
 * @returns {Record<string, unknown>}
 */
export function buildMotionPlan(input = {}) {
  const duration = input.duration ?? 12.6;
  const frames = input.frames ?? 2;
  const ratio = input.ratio ?? '9:16';
  const resolution = input.resolution ?? '720p';
  const sourceUrl = typeof input.sourceUrl === 'string' ? input.sourceUrl.trim() : '';
  const refImage = typeof input.refImage === 'string' ? input.refImage.trim() : '';
  const speechAgent = input.speechAgent ?? 'ChatGPT';
  const syncDialogue = Boolean(input.syncDialogue ?? true);
  const showSubtitles = Boolean(input.showSubtitles ?? true);
  const translateDialogue = Boolean(input.translateDialogue ?? false);
  const autoDownload = Boolean(input.autoDownload ?? false);

  let segments = [];
  const validSplitInputs = (
    typeof duration === 'number'
    && Number.isFinite(duration)
    && duration > 0
    && Number.isInteger(frames)
    && frames >= MIN_FRAMES
    && frames <= MAX_FRAMES
  );

  if (validSplitInputs) {
    segments = splitFrames(duration, frames);
  }

  const tracks = [
    {
      id: 'SOURCE',
      label: 'SOURCE',
      enabled: true,
      blocks: segments.map((s) => ({
        index: s.index,
        label: `Clip ${s.index + 1} (${s.start.toFixed(1)}–${s.end.toFixed(1)}s)`,
        start: s.start,
        end: s.end
      }))
    },
    {
      id: 'AUDIO',
      label: 'AUDIO',
      enabled: syncDialogue,
      blocks: segments.map((s) => ({
        index: s.index,
        label: `${speechAgent} ${s.start.toFixed(1)}–${s.end.toFixed(1)}s`,
        start: s.start,
        end: s.end
      }))
    },
    {
      id: 'SUB',
      label: 'SUB',
      enabled: showSubtitles,
      blocks: segments.map((s) => ({
        index: s.index,
        label: translateDialogue ? `Sub (TR) #${s.index + 1}` : `Sub #${s.index + 1}`,
        start: s.start,
        end: s.end
      }))
    },
    {
      id: 'FLOW',
      label: 'FLOW',
      enabled: true,
      blocks: segments.map((s) => ({
        index: s.index,
        label: `Flow ${resolution} · ${s.start.toFixed(1)}–${s.end.toFixed(1)}s`,
        start: s.start,
        end: s.end
      }))
    }
  ];

  return {
    duration,
    frames,
    ratio,
    resolution,
    sourceUrl,
    refImage,
    speechAgent,
    syncDialogue,
    showSubtitles,
    translateDialogue,
    autoDownload,
    segments,
    tracks
  };
}

/**
 * Kiểm tra tính hợp lệ của kế hoạch Motion.
 * @param {Record<string, unknown>} plan
 * @returns {{ ok: boolean, errors: string[] }}
 */
export function validateMotionPlan(plan) {
  const errors = [];
  if (!plan || typeof plan !== 'object') {
    return { ok: false, errors: ['Motion plan must be an object.'] };
  }

  if (typeof plan.duration !== 'number' || !Number.isFinite(plan.duration) || plan.duration <= 0) {
    errors.push('duration must be a finite number greater than 0.');
  }

  if (!Number.isInteger(plan.frames) || plan.frames < MIN_FRAMES || plan.frames > MAX_FRAMES) {
    errors.push(`frames must be an integer between ${MIN_FRAMES} and ${MAX_FRAMES}.`);
  }

  if (!ALLOWED_RATIOS.includes(plan.ratio)) {
    errors.push(`Unsupported video ratio: "${String(plan.ratio)}".`);
  }

  if (!ALLOWED_RESOLUTIONS.includes(plan.resolution)) {
    errors.push(`Unsupported Flow resolution: "${String(plan.resolution)}".`);
  }

  if (!ALLOWED_SPEECH_AGENTS.includes(plan.speechAgent)) {
    errors.push(`Unsupported speech agent: "${String(plan.speechAgent)}".`);
  }

  if (!Array.isArray(plan.segments) || plan.segments.length === 0) {
    errors.push('segments must be a non-empty array.');
  } else {
    if (Number.isInteger(plan.frames) && plan.segments.length !== plan.frames) {
      errors.push(`segments length (${plan.segments.length}) must equal frames (${plan.frames}).`);
    }
    let total = 0;
    let expectedStart = 0;
    for (let i = 0; i < plan.segments.length; i += 1) {
      const seg = plan.segments[i];
      if (!seg || typeof seg !== 'object') {
        errors.push(`Segment at index ${i} is invalid.`);
        continue;
      }
      if (typeof seg.start !== 'number' || typeof seg.end !== 'number' || seg.end <= seg.start) {
        errors.push(`Segment ${i} must satisfy start < end.`);
      }
      if (Math.abs(seg.start - expectedStart) > 0.01) {
        errors.push(`Segment ${i} start (${seg.start}) does not connect to previous end (${expectedStart}).`);
      }
      expectedStart = seg.end;
      total += typeof seg.duration === 'number' ? seg.duration : (seg.end - seg.start);
    }

    if (typeof plan.duration === 'number' && Number.isFinite(plan.duration) && plan.duration > 0) {
      if (Math.abs(round3(total) - round3(plan.duration)) > 0.01) {
        errors.push(`Total segment duration (${round3(total)}) does not match plan duration (${round3(plan.duration)}).`);
      }
    }
  }

  return { ok: errors.length === 0, errors };
}
