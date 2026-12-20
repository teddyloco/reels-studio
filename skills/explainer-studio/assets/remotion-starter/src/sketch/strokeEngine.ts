// MIT License — Reels Studio Explainer Starter

export type Pt = [number, number];
export type InkLayer = 'light' | 'ink' | 'accent';

export type InkTheme = {
  ink: string;
  light: string;
  accent: string;
  highlight: string;
  blend: 'multiply' | 'normal';
};

export const SKETCH_LIGHT_THEME: InkTheme = {
  ink: '#43362E',
  light: '#A8998A',
  accent: '#E4572E',
  highlight: '#FFCC00',
  blend: 'multiply',
};

export const SKETCH_DARK_THEME: InkTheme = {
  ink: '#F6F1E7',
  light: '#D9C6A0',
  accent: '#FF7A52',
  highlight: '#FFCC00',
  blend: 'normal',
};

export interface GlyphDataset {
  version: number;
  font: string;
  count: number;
  glyphs: Record<string, { adv: number; strokes: number[][][] }>;
}

function hashSeed(n: number): () => number {
  let state = n | 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function valueNoise2d(x: number, y: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const h = (ix: number, iy: number) => {
    let k = Math.imul(ix | 0, 374761393) + Math.imul(iy | 0, 668265263);
    k = Math.imul(k ^ (k >>> 13), 1274126177);
    return ((k ^ (k >>> 16)) >>> 0) / 4294967296;
  };
  const a = h(xi, yi);
  const b = h(xi + 1, yi);
  const c = h(xi, yi + 1);
  const d = h(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

function catmullRomSpline(points: Pt[], step = 2.5): Pt[] {
  if (points.length < 2) return points.slice();
  const out: Pt[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];
    const dist = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const steps = Math.max(1, Math.ceil(dist / step));
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      const t2 = t * t;
      const t3 = t2 * t;
      out.push([
        0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
        0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
      ]);
    }
  }
  out.push(points[points.length - 1]);
  return out;
}

function measureLength(pts: Pt[]): number {
  let len = 0;
  for (let i = 1; i < pts.length; i++) {
    len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  }
  return len;
}

interface StrokeOp {
  kind: 'stroke';
  pts: Pt[];
  w: number;
  layer: InkLayer;
  seed: number;
  t0: number;
  dur: number;
}

interface WashOp {
  kind: 'wash';
  lines: [Pt, Pt][];
  color: string;
  alpha: number;
  w: number;
  t0: number;
  dur: number;
}

type OpItem = StrokeOp | WashOp;

export interface NibState {
  p: Pt;
  lift: number;
  park?: number;
}

export class StrokeEngine {
  readonly width: number;
  readonly height: number;
  readonly unit: [number, number];
  readonly quality: number;
  readonly BW: number;
  readonly BH: number;
  readonly theme: InkTheme;
  readonly glyphs: GlyphDataset['glyphs'];

  private ops: OpItem[] = [];
  private rng: () => number;
  private maxTime = 0;

  constructor(cfg: {
    width: number;
    height: number;
    unit?: [number, number];
    quality?: number;
    seed?: number;
    theme: InkTheme;
    glyphs: GlyphDataset;
  }) {
    this.width = cfg.width;
    this.height = cfg.height;
    this.unit = cfg.unit ?? [1024, 1024];
    this.quality = cfg.quality ?? 1.25;
    this.BW = Math.max(1, Math.round(this.width * this.quality));
    this.BH = Math.max(1, Math.round(this.height * this.quality));
    this.theme = cfg.theme;
    this.glyphs = cfg.glyphs.glyphs || {};
    this.rng = hashSeed(cfg.seed ?? 2026);
  }

  get end(): number {
    return this.maxTime;
  }

  private toCanvas(pt: Pt): Pt {
    return [
      (pt[0] / this.unit[0]) * this.width,
      (pt[1] / this.unit[1]) * this.height,
    ];
  }

  private register(op: OpItem): number {
    this.ops.push(op);
    const fin = op.t0 + op.dur;
    if (fin > this.maxTime) this.maxTime = fin;
    return fin;
  }

  freehand(
    pts: Pt[],
    opts: { w?: number; layer?: InkLayer; smooth?: boolean; wobble?: number } = {},
    t0 = 0,
    dur = 0.55
  ): number {
    const mapped = pts.map((p) => this.toCanvas(p));
    const dense = opts.smooth === false ? mapped : catmullRomSpline(mapped, 3);
    const wob = opts.wobble ?? 1.2;
    const seed = Math.floor(this.rng() * 10000);
    const wobbled = dense.map(([x, y], idx) => {
      if (wob <= 0) return [x, y] as Pt;
      const dx = (valueNoise2d(idx * 0.18, seed) - 0.5) * wob;
      const dy = (valueNoise2d(seed, idx * 0.18) - 0.5) * wob;
      return [x + dx, y + dy] as Pt;
    });
    return this.register({
      kind: 'stroke',
      pts: wobbled,
      w: opts.w ?? 3.2,
      layer: opts.layer ?? 'ink',
      seed,
      t0,
      dur: Math.max(0.08, dur),
    });
  }

  oval(
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    opts: { rot?: number; turn?: number; w?: number; layer?: InkLayer } = {},
    t0 = 0,
    dur = 0.65
  ): number {
    const rot = opts.rot ?? -0.15;
    const turn = opts.turn ?? 1.12;
    const steps = 42;
    const cosR = Math.cos(rot);
    const sinR = Math.sin(rot);
    const pts: Pt[] = [];
    for (let i = 0; i <= steps; i++) {
      const a = -0.3 + (i / steps) * Math.PI * 2 * turn;
      const lx = Math.cos(a) * rx;
      const ly = Math.sin(a) * ry;
      pts.push([cx + lx * cosR - ly * sinR, cy + lx * sinR + ly * cosR]);
    }
    return this.freehand(
      pts,
      { w: opts.w ?? 3.8, layer: opts.layer ?? 'accent', wobble: 1.6 },
      t0,
      dur
    );
  }

  curvedArrow(
    pts: Pt[],
    opts: { w?: number; head?: number; layer?: InkLayer } = {},
    t0 = 0,
    dur = 0.7
  ): number {
    const w = opts.w ?? 4.0;
    const layer = opts.layer ?? 'accent';
    const headLen = opts.head ?? 28;
    const bodyDur = dur * 0.72;
    const tEndBody = this.freehand(pts, { w, layer, wobble: 1.0 }, t0, bodyDur);

    const last = pts[pts.length - 1];
    const prev = pts[Math.max(0, pts.length - 2)];
    const angle = Math.atan2(last[1] - prev[1], last[0] - prev[0]);
    const wing = 0.48;
    const pLeft: Pt = [
      last[0] - Math.cos(angle - wing) * headLen,
      last[1] - Math.sin(angle - wing) * headLen,
    ];
    const pRight: Pt = [
      last[0] - Math.cos(angle + wing) * headLen,
      last[1] - Math.sin(angle + wing) * headLen,
    ];
    this.freehand([pLeft, last], { w, layer, smooth: false, wobble: 0.5 }, tEndBody, dur * 0.14);
    return this.freehand([pRight, last], { w, layer, smooth: false, wobble: 0.5 }, tEndBody + dur * 0.14, dur * 0.14);
  }

  dashedPath(
    pts: Pt[],
    opts: { dash?: number; gap?: number; w?: number; layer?: InkLayer } = {},
    t0 = 0,
    dur = 0.75
  ): number {
    const mapped = catmullRomSpline(pts, 4);
    const dash = opts.dash ?? 20;
    const gap = opts.gap ?? 14;
    const w = opts.w ?? 2.6;
    const layer = opts.layer ?? 'light';
    const segs: Pt[][] = [];
    let current: Pt[] = [];
    let acc = 0;
    let drawing = true;

    for (let i = 0; i < mapped.length; i++) {
      if (i > 0) {
        acc += Math.hypot(mapped[i][0] - mapped[i - 1][0], mapped[i][1] - mapped[i - 1][1]);
      }
      if (drawing) {
        current.push(mapped[i]);
        if (acc >= dash) {
          if (current.length >= 2) segs.push(current);
          current = [];
          acc = 0;
          drawing = false;
        }
      } else if (acc >= gap) {
        current = [mapped[i]];
        acc = 0;
        drawing = true;
      }
    }
    if (drawing && current.length >= 2) segs.push(current);

    let cursor = t0;
    const perSeg = dur / Math.max(1, segs.length);
    for (const s of segs) {
      cursor = this.freehand(s, { w, layer, smooth: false, wobble: 0.6 }, cursor, perSeg);
    }
    return t0 + dur;
  }

  markerWash(
    poly: Pt[],
    opts: { color?: string; alpha?: number; spacing?: number; angle?: number } = {},
    t0 = 0,
    dur = 0.35
  ): number {
    if (poly.length < 3) return t0;
    const xs = poly.map((p) => p[0]);
    const ys = poly.map((p) => p[1]);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    const spacing = opts.spacing ?? 14;
    const lines: [Pt, Pt][] = [];
    for (let y = minY + spacing * 0.4; y <= maxY; y += spacing) {
      lines.push([this.toCanvas([minX, y]), this.toCanvas([maxX, y - 3])]);
    }
    return this.register({
      kind: 'wash',
      lines,
      color: opts.color ?? this.theme.highlight,
      alpha: opts.alpha ?? 0.55,
      w: Math.max(6, (spacing / this.unit[1]) * this.height * 1.15),
      t0,
      dur: Math.max(0.1, dur),
    });
  }

  measureText(text: string, sizeUnit: number): number {
    let w = 0;
    for (const ch of text) {
      const g = this.glyphs[ch] ?? this.glyphs[' '];
      w += (g ? g.adv : 0.45) * sizeUnit;
    }
    return w;
  }

  handwrite(
    text: string,
    x: number,
    y: number,
    sizeUnit = 46,
    opts: { layer?: InkLayer; w?: number; cps?: number } = {},
    t0 = 0,
    dur?: number
  ): number {
    const strokesToSchedule: Pt[][] = [];
    let penX = x;
    for (const ch of text) {
      const g = this.glyphs[ch] ?? this.glyphs[' '];
      const adv = g ? g.adv : 0.45;
      if (g && g.strokes) {
        for (const st of g.strokes) {
          if (st.length < 2) continue;
          const mapped: Pt[] = st.map(([nx, ny]) => [penX + nx * sizeUnit, y + ny * sizeUnit]);
          strokesToSchedule.push(mapped);
        }
      }
      penX += adv * sizeUnit;
    }

    if (!strokesToSchedule.length) return t0;
    const totalDur = dur ?? Math.max(0.28, text.length / (opts.cps ?? 18));
    const lengths = strokesToSchedule.map((s) => Math.max(4, measureLength(s)));
    const totalLen = lengths.reduce((a, b) => a + b, 0);
    let cursor = t0;
    const layer = opts.layer ?? 'ink';
    const w = opts.w ?? Math.max(2.2, (sizeUnit / 46) * 2.8);

    for (let i = 0; i < strokesToSchedule.length; i++) {
      const sliceDur = (lengths[i] / totalLen) * totalDur;
      this.freehand(strokesToSchedule[i], { w, layer, smooth: true, wobble: 0.4 }, cursor, sliceDur);
      cursor += sliceDur;
    }
    return t0 + totalDur;
  }

  render(t: number, washCtx: CanvasRenderingContext2D, inkCtx: CanvasRenderingContext2D): void {
    washCtx.clearRect(0, 0, this.BW, this.BH);
    inkCtx.clearRect(0, 0, this.BW, this.BH);

    const scaleX = this.BW / this.width;
    const scaleY = this.BH / this.height;

    washCtx.save();
    washCtx.scale(scaleX, scaleY);
    washCtx.lineCap = 'round';
    washCtx.lineJoin = 'round';

    inkCtx.save();
    inkCtx.scale(scaleX, scaleY);
    inkCtx.lineCap = 'round';
    inkCtx.lineJoin = 'round';

    for (const op of this.ops) {
      if (t < op.t0) continue;
      const p = clamp01((t - op.t0) / op.dur);

      if (op.kind === 'wash') {
        const totalLines = op.lines.length;
        const floatCount = p * totalLines;
        washCtx.strokeStyle = op.color;
        washCtx.globalAlpha = op.alpha;
        washCtx.lineWidth = op.w;
        for (let i = 0; i < totalLines; i++) {
          const lineProg = clamp01(floatCount - i);
          if (lineProg <= 0) break;
          const [a, b] = op.lines[i];
          const ex = a[0] + (b[0] - a[0]) * lineProg;
          const ey = a[1] + (b[1] - a[1]) * lineProg;
          washCtx.beginPath();
          washCtx.moveTo(a[0], a[1]);
          washCtx.lineTo(ex, ey);
          washCtx.stroke();
        }
      } else {
        const count = op.pts.length;
        if (count < 2) continue;
        const limit = Math.max(1, Math.floor((count - 1) * p));
        const frac = (count - 1) * p - limit;
        inkCtx.strokeStyle = this.theme[op.layer];
        inkCtx.globalAlpha = op.layer === 'light' ? 0.62 : 0.96;
        inkCtx.lineWidth = op.w;
        inkCtx.beginPath();
        inkCtx.moveTo(op.pts[0][0], op.pts[0][1]);
        for (let i = 1; i <= limit; i++) {
          inkCtx.lineTo(op.pts[i][0], op.pts[i][1]);
        }
        if (limit < count - 1 && frac > 0) {
          const cur = op.pts[limit];
          const nxt = op.pts[limit + 1];
          inkCtx.lineTo(cur[0] + (nxt[0] - cur[0]) * frac, cur[1] + (nxt[1] - cur[1]) * frac);
        }
        inkCtx.stroke();
      }
    }

    washCtx.restore();
    inkCtx.restore();
  }

  nibAt(t: number): NibState | null {
    if (this.ops.length === 0) return null;
    for (const op of this.ops) {
      if (op.kind !== 'stroke') continue;
      if (t >= op.t0 && t <= op.t0 + op.dur) {
        const p = clamp01((t - op.t0) / op.dur);
        const idx = Math.min(op.pts.length - 1, Math.floor(p * (op.pts.length - 1)));
        return { p: op.pts[idx], lift: 0 };
      }
    }
    const lastStroke = [...this.ops].reverse().find((o): o is StrokeOp => o.kind === 'stroke' && t >= o.t0);
    if (!lastStroke) return null;
    const elapsedSinceEnd = t - this.maxTime;
    if (elapsedSinceEnd > 0) {
      const park = clamp01(elapsedSinceEnd / 0.45);
      if (park >= 1) return null;
      return {
        p: lastStroke.pts[lastStroke.pts.length - 1],
        lift: park,
        park,
      };
    }
    return {
      p: lastStroke.pts[lastStroke.pts.length - 1],
      lift: 0.7,
    };
  }
}
