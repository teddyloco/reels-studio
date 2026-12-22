// MIT License — Reels Studio Explainer Starter
import React from 'react';
import { interpolate, useCurrentFrame } from 'remotion';
import katex from 'katex';
import { loadFont as loadBVP } from '@remotion/google-fonts/BeVietnamPro';

export const { fontFamily: BP_FONT } = loadBVP('normal', {
  weights: ['500', '700', '800'],
  subsets: ['latin', 'latin-ext', 'vietnamese'],
});

export const BLUEPRINT_THEME = {
  bg: '#141414',
  edge: 'rgba(255, 255, 255, 0.88)',
  hidden: '#8A8A8A',
  yellow: '#FFCC00',
  coral: '#E4572E',
  coralText: '#FF7A52',
  sand: '#D9C6A0',
  teal: '#1C7C8C',
  tealLine: '#5CC8D7',
  moss: '#5B7F3B',
  mossLine: '#9CCB6B',
  grey: '#6B6B6B',
  dimOpacity: 0.18,
};

export type Point3 = [number, number, number];

export interface IsoCamera {
  yaw: number;
  pitch: number;
  scale: number;
  cx: number;
  cy: number;
}

export function projectPoint(p: Point3, cam: IsoCamera): [number, number] {
  const yr = (cam.yaw * Math.PI) / 180;
  const pr = (cam.pitch * Math.PI) / 180;
  const x1 = p[0] * Math.cos(yr) - p[2] * Math.sin(yr);
  const z1 = p[0] * Math.sin(yr) + p[2] * Math.cos(yr);
  const y2 = p[1] * Math.cos(pr) - z1 * Math.sin(pr);
  return [cam.cx + x1 * cam.scale, cam.cy - y2 * cam.scale];
}

export const DiagramStage: React.FC<{
  width: number;
  height: number;
  children: React.ReactNode;
  style?: React.CSSProperties;
}> = ({ width, height, children, style }) => (
  <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={style}>
    {children}
  </svg>
);

export const IsoSegment: React.FC<{
  a: Point3;
  b: Point3;
  camera: IsoCamera;
  startFrame: number;
  durFrames?: number;
  color?: string;
  width?: number;
  dashed?: boolean;
}> = ({
  a,
  b,
  camera,
  startFrame,
  durFrames = 14,
  color = BLUEPRINT_THEME.edge,
  width = 3,
  dashed = false,
}) => {
  const frame = useCurrentFrame();
  const prog = interpolate(frame, [startFrame, startFrame + durFrames], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  if (prog <= 0) return null;
  const [x1, y1] = projectPoint(a, camera);
  const [x2, y2] = projectPoint(b, camera);
  const cx = x1 + (x2 - x1) * prog;
  const cy = y1 + (y2 - y1) * prog;
  return (
    <line
      x1={x1}
      y1={y1}
      x2={cx}
      y2={cy}
      stroke={dashed ? BLUEPRINT_THEME.hidden : color}
      strokeWidth={width}
      strokeDasharray={dashed ? '10 8' : undefined}
      strokeLinecap="round"
    />
  );
};

export const IsoPlane: React.FC<{
  pts: Point3[];
  camera: IsoCamera;
  startFrame: number;
  fill?: string;
  stroke?: string;
  fillOpacity?: number;
}> = ({
  pts,
  camera,
  startFrame,
  fill = BLUEPRINT_THEME.teal,
  stroke = BLUEPRINT_THEME.tealLine,
  fillOpacity = 0.28,
}) => {
  const frame = useCurrentFrame();
  const op = interpolate(frame, [startFrame, startFrame + 12], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  if (op <= 0) return null;
  const projected = pts.map((p) => projectPoint(p, camera).join(',')).join(' ');
  return (
    <polygon
      points={projected}
      fill={fill}
      fillOpacity={fillOpacity * op}
      stroke={stroke}
      strokeOpacity={op}
      strokeWidth={2}
    />
  );
};

export const IsoVertex: React.FC<{
  at: Point3;
  camera: IsoCamera;
  label: string;
  color?: string;
  startFrame?: number;
}> = ({ at, camera, label, color = BLUEPRINT_THEME.yellow, startFrame = 0 }) => {
  const frame = useCurrentFrame();
  const op = interpolate(frame, [startFrame, startFrame + 8], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  if (op <= 0) return null;
  const [x, y] = projectPoint(at, camera);
  return (
    <g opacity={op}>
      <circle cx={x} cy={y} r={6} fill={color} />
      <text
        x={x + 12}
        y={y - 10}
        fill={color}
        fontFamily={BP_FONT}
        fontWeight={700}
        fontSize={24}
      >
        {label}
      </text>
    </g>
  );
};

export const FormulaBlock: React.FC<{
  tex: string;
  startFrame?: number;
  style?: React.CSSProperties;
}> = ({ tex, startFrame = 0, style }) => {
  const frame = useCurrentFrame();
  const op = interpolate(frame, [startFrame, startFrame + 12], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const html = katex.renderToString(tex, {
    throwOnError: false,
    displayMode: true,
    output: 'html',
  });
  return (
    <div
      style={{
        opacity: op,
        color: '#FFFFFF',
        fontSize: 38,
        padding: '12px 24px',
        border: `1px solid ${BLUEPRINT_THEME.tealLine}`,
        borderRadius: 6,
        background: 'rgba(28, 124, 140, 0.14)',
        ...style,
      }}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
};

export const SectionPill: React.FC<{ index: number; label: string }> = ({ index, label }) => (
  <div
    style={{
      display: 'inline-flex',
      alignItems: 'center',
      gap: 10,
      padding: '8px 18px',
      borderRadius: 9999,
      border: `1.5px solid ${BLUEPRINT_THEME.yellow}`,
      background: 'rgba(255, 204, 0, 0.12)',
      fontFamily: BP_FONT,
      fontWeight: 700,
      fontSize: 22,
      color: BLUEPRINT_THEME.yellow,
    }}
  >
    <span>{String(index).padStart(2, '0')}</span>
    <span style={{ color: '#FFFFFF' }}>{label}</span>
  </div>
);

export const KaraokeSubtitle: React.FC<{
  words: { text: string; startFrame: number; endFrame: number; highlight?: boolean }[];
}> = ({ words }) => {
  const frame = useCurrentFrame();
  return (
    <div
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        justifyContent: 'center',
        gap: '6px 10px',
        fontFamily: BP_FONT,
        fontWeight: 700,
        fontSize: 34,
        lineHeight: 1.35,
      }}
    >
      {words.map((w, idx) => {
        const isActive = frame >= w.startFrame && frame <= w.endFrame;
        const isRead = frame > w.endFrame;
        let color = BLUEPRINT_THEME.grey;
        if (isActive) color = BLUEPRINT_THEME.yellow;
        else if (isRead) color = w.highlight ? BLUEPRINT_THEME.coralText : '#FFFFFF';
        return (
          <span key={idx} style={{ color }}>
            {w.text}
          </span>
        );
      })}
    </div>
  );
};

export const ComparisonMatrix: React.FC<{
  headers: string[];
  rows: string[][];
}> = ({ headers, rows }) => (
  <div
    style={{
      width: '100%',
      border: `1px solid ${BLUEPRINT_THEME.grey}`,
      borderRadius: 6,
      overflow: 'hidden',
      fontFamily: BP_FONT,
    }}
  >
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: `repeat(${headers.length}, 1fr)`,
        background: 'rgba(255, 204, 0, 0.16)',
        padding: '12px 16px',
        fontWeight: 800,
        fontSize: 22,
        color: BLUEPRINT_THEME.yellow,
      }}
    >
      {headers.map((h, i) => (
        <div key={i}>{h}</div>
      ))}
    </div>
    {rows.map((r, ri) => (
      <div
        key={ri}
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${headers.length}, 1fr)`,
          padding: '12px 16px',
          fontWeight: 500,
          fontSize: 20,
          color: '#FFFFFF',
          borderTop: `1px solid rgba(255,255,255,0.12)`,
        }}
      >
        {r.map((cell, ci) => (
          <div key={ci}>{cell}</div>
        ))}
      </div>
    ))}
  </div>
);
