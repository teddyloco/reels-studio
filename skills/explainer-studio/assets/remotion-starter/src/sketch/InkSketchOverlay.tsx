// MIT License — Reels Studio Explainer Starter
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import glyphsData from '../../public/fonts/stroke-glyphs-vn.json';
import {
  SKETCH_LIGHT_THEME,
  StrokeEngine,
  type GlyphDataset,
  type InkTheme,
} from './strokeEngine';

const HANDWRITING_FAMILY = 'MaliHandwriting';
let fontPromise: Promise<void> | null = null;

export const loadHandwritingFont = () => {
  if (!fontPromise) {
    const face = new FontFace(
      HANDWRITING_FAMILY,
      `url(${staticFile('fonts/Mali-Medium.ttf')})`
    );
    fontPromise = face.load().then((loaded) => {
      document.fonts.add(loaded);
    });
  }
  return fontPromise;
};

export type SketchBuildFn = (engine: StrokeEngine) => void;

export interface InkSketchOverlayProps {
  width: number;
  height: number;
  unit?: number | [number, number];
  theme?: InkTheme;
  build: SketchBuildFn;
  quality?: number;
  stylus?: boolean;
  seed?: number;
  style?: React.CSSProperties;
}

const StylusTip: React.FC<{
  x: number;
  y: number;
  lift: number;
  dark: boolean;
  fade?: number;
}> = ({ x, y, lift, dark, fade = 1 }) => {
  const len = 260;
  const angle = -0.64;
  const raise = lift * 14;
  const tx = x;
  const ty = y - raise;
  const ex = tx + Math.cos(angle) * len;
  const ey = ty + Math.sin(angle) * len;

  return (
    <svg
      style={{ position: 'absolute', inset: 0, overflow: 'visible', pointerEvents: 'none', opacity: fade }}
      width="100%"
      height="100%"
    >
      <line
        x1={tx + 6 + raise * 0.6}
        y1={ty + 8 + raise * 0.8}
        x2={ex + 14 + raise}
        y2={ey + 18 + raise}
        stroke="#1A120C"
        strokeWidth={8}
        strokeLinecap="round"
        strokeOpacity={0.12}
      />
      <line
        x1={tx + Math.cos(angle) * 28}
        y1={ty + Math.sin(angle) * 28}
        x2={ex}
        y2={ey}
        stroke={dark ? '#ECE6DA' : '#FAF8F4'}
        strokeWidth={18}
        strokeLinecap="round"
      />
      <polygon
        points={`${tx},${ty} ${tx + Math.cos(angle - 0.3) * 30},${ty + Math.sin(angle - 0.3) * 30} ${tx + Math.cos(angle + 0.3) * 30},${ty + Math.sin(angle + 0.3) * 30}`}
        fill="#949088"
      />
      <polygon
        points={`${tx},${ty} ${tx + Math.cos(angle - 0.3) * 10},${ty + Math.sin(angle - 0.3) * 10} ${tx + Math.cos(angle + 0.3) * 10},${ty + Math.sin(angle + 0.3) * 10}`}
        fill="#3B312B"
      />
    </svg>
  );
};

export const InkSketchOverlay: React.FC<InkSketchOverlayProps> = ({
  width,
  height,
  unit = 1024,
  theme = SKETCH_LIGHT_THEME,
  build,
  quality = 1.25,
  stylus = true,
  seed,
  style,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const [handle] = useState(() => delayRender('InkSketchOverlay: font and engine'));
  const [ready, setReady] = useState(false);
  const released = useRef(false);
  const washRef = useRef<HTMLCanvasElement>(null);
  const inkRef = useRef<HTMLCanvasElement>(null);
  const buildRef = useRef(build);
  buildRef.current = build;

  useEffect(() => {
    loadHandwritingFont().then(() => setReady(true));
  }, []);

  const engine = useMemo(() => {
    if (!ready) return null;
    const unitPair: [number, number] = Array.isArray(unit) ? unit : [unit, unit];
    const e = new StrokeEngine({
      width,
      height,
      unit: unitPair,
      quality,
      seed,
      theme,
      glyphs: glyphsData as unknown as GlyphDataset,
    });
    buildRef.current(e);
    return e;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, width, height, quality, seed, theme, Array.isArray(unit) ? unit.join('x') : unit]);

  useLayoutEffect(() => {
    if (!engine || !washRef.current || !inkRef.current) return;
    engine.render(t, washRef.current.getContext('2d')!, inkRef.current.getContext('2d')!);
    if (!released.current) {
      released.current = true;
      continueRender(handle);
    }
  }, [engine, t, handle]);

  const nib = stylus && engine ? engine.nibAt(t) : null;
  const cw = engine?.BW ?? 1;
  const ch = engine?.BH ?? 1;
  const layerStyle: React.CSSProperties = {
    position: 'absolute',
    left: 0,
    top: 0,
    width,
    height,
  };

  return (
    <div style={{ position: 'absolute', left: 0, top: 0, width, height, pointerEvents: 'none', ...style }}>
      <canvas
        ref={washRef}
        width={cw}
        height={ch}
        style={{ ...layerStyle, mixBlendMode: theme.blend }}
      />
      <canvas ref={inkRef} width={cw} height={ch} style={layerStyle} />
      {nib ? (
        <StylusTip
          x={nib.p[0]}
          y={nib.p[1]}
          lift={nib.lift}
          dark={theme.blend !== 'multiply'}
          fade={nib.park === undefined ? 1 : 1 - nib.park}
        />
      ) : null}
    </div>
  );
};
