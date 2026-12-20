// MIT License — Reels Studio Explainer Starter
import React from 'react';
import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { loadFont as loadLexend } from '@remotion/google-fonts/Lexend';
import { loadFont as loadBVP } from '@remotion/google-fonts/BeVietnamPro';

export const { fontFamily: NOTEBOOK_HEADING } = loadLexend('normal', {
  weights: ['600', '700', '800'],
  subsets: ['latin', 'latin-ext', 'vietnamese'],
});
export const { fontFamily: NOTEBOOK_SANS } = loadBVP('normal', {
  weights: ['400', '500', '600', '700'],
  subsets: ['latin', 'latin-ext', 'vietnamese'],
});

export const NOTEBOOK_PALETTE = {
  paper: '#FDFBF7',
  board: '#1B4332',
  sticky: '#FEF9E7',
  ink: '#1A1A24',
  lime: '#FFE600',
  mint: '#00F5D4',
  amber: '#FF9E00',
  sky: '#00BBF9',
};

export const GridPaperBg: React.FC<{
  tone?: 'paper' | 'board';
  children: React.ReactNode;
}> = ({ tone = 'paper', children }) => {
  const isBoard = tone === 'board';
  const gridColor = isBoard ? 'rgba(255,255,255,0.06)' : 'rgba(26,26,36,0.06)';
  return (
    <AbsoluteFill
      style={{
        backgroundColor: isBoard ? NOTEBOOK_PALETTE.board : NOTEBOOK_PALETTE.paper,
        backgroundImage: `linear-gradient(${gridColor} 1px, transparent 1px), linear-gradient(90deg, ${gridColor} 1px, transparent 1px)`,
        backgroundSize: '40px 40px',
        color: isBoard ? '#FFFFFF' : NOTEBOOK_PALETTE.ink,
      }}
    >
      {children}
    </AbsoluteFill>
  );
};

export const HighlightMarker: React.FC<{
  children: React.ReactNode;
  color?: string;
  startFrame?: number;
  durationFrames?: number;
}> = ({
  children,
  color = NOTEBOOK_PALETTE.lime,
  startFrame = 0,
  durationFrames = 14,
}) => {
  const frame = useCurrentFrame();
  const pct = interpolate(frame, [startFrame, startFrame + durationFrames], [0, 100], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  return (
    <span
      style={{
        position: 'relative',
        display: 'inline-block',
        padding: '0 6px',
        zIndex: 1,
      }}
    >
      <span
        style={{
          position: 'absolute',
          left: 0,
          bottom: 2,
          height: '42%',
          width: `${pct}%`,
          backgroundColor: color,
          zIndex: -1,
          borderRadius: 3,
        }}
      />
      {children}
    </span>
  );
};

export const StickyNote: React.FC<{
  title: string;
  body: string;
  left?: number;
  right?: number;
  top: number;
  width?: number;
  rotate?: number;
  startFrame?: number;
}> = ({ title, body, left, right, top, width = 540, rotate = -1.2, startFrame = 0 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const spr = spring({
    frame: Math.max(0, frame - startFrame),
    fps,
    config: { damping: 14, stiffness: 140 },
  });

  return (
    <div
      style={{
        position: 'absolute',
        left,
        right,
        top,
        width,
        background: NOTEBOOK_PALETTE.sticky,
        border: `2.5px solid ${NOTEBOOK_PALETTE.ink}`,
        borderRadius: 6,
        padding: '24px 26px',
        boxShadow: `6px 8px 0px ${NOTEBOOK_PALETTE.ink}`,
        opacity: spr,
        transform: `rotate(${rotate}deg) scale(${0.92 + spr * 0.08})`,
      }}
    >
      <div
        style={{
          position: 'absolute',
          top: -12,
          left: '38%',
          width: 96,
          height: 22,
          background: 'rgba(0, 245, 212, 0.72)',
          transform: 'rotate(-2deg)',
        }}
      />
      <div
        style={{
          fontFamily: NOTEBOOK_HEADING,
          fontWeight: 800,
          fontSize: 30,
          color: NOTEBOOK_PALETTE.ink,
          marginBottom: 10,
        }}
      >
        {title}
      </div>
      <div
        style={{
          fontFamily: NOTEBOOK_SANS,
          fontWeight: 500,
          fontSize: 22,
          lineHeight: 1.42,
          color: '#2B2B38',
        }}
      >
        {body}
      </div>
    </div>
  );
};

export const StickerFrame: React.FC<{
  children: React.ReactNode;
  rotate?: number;
  floatAmp?: number;
  enterFrame?: number;
}> = ({ children, rotate = -1.5, floatAmp = 7, enterFrame = 0 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const spr = spring({
    frame: Math.max(0, frame - enterFrame),
    fps,
    config: { damping: 13, stiffness: 150 },
  });
  const floatY = Math.sin((frame / fps) * 2.4) * floatAmp;
  return (
    <div
      style={{
        opacity: spr,
        transform: `translateY(${floatY}px) rotate(${rotate}deg) scale(${0.86 + spr * 0.14})`,
        filter: 'drop-shadow(0 0 0 #ffffff) drop-shadow(5px 7px 0 rgba(26,26,36,0.85))',
      }}
    >
      {children}
    </div>
  );
};

export const TypewriterLine: React.FC<{
  text: string;
  startFrame?: number;
  charsPerSec?: number;
}> = ({ text, startFrame = 0, charsPerSec = 28 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const elapsedSec = Math.max(0, (frame - startFrame) / fps);
  const shown = Math.min(text.length, Math.floor(elapsedSec * charsPerSec));
  const blink = Math.floor((frame / fps) * 3) % 2 === 0;
  return (
    <span style={{ fontFamily: NOTEBOOK_HEADING, fontWeight: 700 }}>
      {text.slice(0, shown)}
      {shown < text.length && blink ? '|' : ''}
    </span>
  );
};
