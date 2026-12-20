// MIT License — Reels Studio Explainer Starter
import React from 'react';
import {
  AbsoluteFill,
  Easing,
  Img,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { loadFont as loadBarlow } from '@remotion/google-fonts/BarlowCondensed';
import { loadFont as loadSerif } from '@remotion/google-fonts/SourceSerif4';
import { loadFont as loadBVP } from '@remotion/google-fonts/BeVietnamPro';

export const { fontFamily: ATLAS_HEADING } = loadBarlow('normal', {
  weights: ['600', '700', '800'],
  subsets: ['latin', 'latin-ext', 'vietnamese'],
});
export const { fontFamily: ATLAS_SERIF } = loadSerif('normal', {
  weights: ['400', '600'],
  subsets: ['latin', 'latin-ext', 'vietnamese'],
});
export const { fontFamily: ATLAS_SANS } = loadBVP('normal', {
  weights: ['400', '500', '600', '700'],
  subsets: ['latin', 'latin-ext', 'vietnamese'],
});

export const ATLAS_TOKENS = {
  yellow: '#FFCC00',
  ink: '#141414',
  paper: '#FFFFFF',
  cream: '#F6F1E7',
  navy: '#0B2239',
  teal: '#1C7C8C',
  coral: '#E4572E',
  moss: '#5B7F3B',
  sand: '#D9C6A0',
  muted: '#6B6B6B',
};

const CLAMP = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

export const AtlasCanvas: React.FC<{
  mode?: 'light' | 'dark';
  kicker?: string;
  headline: string;
  children: React.ReactNode;
}> = ({ mode = 'light', kicker, headline, children }) => {
  const frame = useCurrentFrame();
  const isDark = mode === 'dark';
  const headerProg = interpolate(frame, [0, 14], [0, 1], {
    easing: Easing.out(Easing.cubic),
    ...CLAMP,
  });

  return (
    <AbsoluteFill
      style={{
        backgroundColor: isDark ? ATLAS_TOKENS.navy : ATLAS_TOKENS.cream,
        color: isDark ? '#FFFFFF' : ATLAS_TOKENS.ink,
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          position: 'absolute',
          left: 80,
          top: 56,
          maxWidth: 1320,
          opacity: headerProg,
          transform: `translateY(${(1 - headerProg) * 14}px)`,
          zIndex: 20,
        }}
      >
        {kicker ? (
          <div
            style={{
              fontFamily: ATLAS_HEADING,
              fontWeight: 600,
              fontSize: 25,
              letterSpacing: '0.14em',
              textTransform: 'uppercase',
              color: isDark ? ATLAS_TOKENS.yellow : ATLAS_TOKENS.teal,
              marginBottom: 8,
            }}
          >
            {kicker}
          </div>
        ) : null}
        <div
          style={{
            fontFamily: ATLAS_HEADING,
            fontWeight: 800,
            fontSize: 70,
            lineHeight: 1.06,
            textTransform: 'uppercase',
            letterSpacing: '0.015em',
            color: isDark ? '#FFFFFF' : ATLAS_TOKENS.ink,
          }}
        >
          {headline}
        </div>
        <div
          style={{
            width: 112,
            height: 6,
            background: ATLAS_TOKENS.yellow,
            marginTop: 12,
          }}
        />
      </div>
      {children}
    </AbsoluteFill>
  );
};

export const AccentFrame: React.FC<{
  color?: string;
  thickness?: number;
}> = ({ color = ATLAS_TOKENS.yellow, thickness = 14 }) => (
  <div
    style={{
      position: 'absolute',
      inset: 0,
      border: `${thickness}px solid ${color}`,
      pointerEvents: 'none',
      boxSizing: 'border-box',
      zIndex: 800,
    }}
  />
);

export const HeroCutout: React.FC<{
  src: string;
  left?: number;
  right?: number;
  top: number;
  width: number;
  height: number;
  enterFrame?: number;
  floatAmp?: number;
}> = ({ src, left, right, top, width, height, enterFrame = 0, floatAmp = 6 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const spr = spring({
    frame: Math.max(0, frame - enterFrame),
    fps,
    config: { damping: 24, stiffness: 140 },
  });
  const idleY = floatAmp ? Math.sin((frame / fps) * 1.8) * floatAmp : 0;

  return (
    <div
      style={{
        position: 'absolute',
        left,
        right,
        top,
        width,
        height,
        opacity: spr,
        transform: `translateY(${(1 - spr) * 26 + idleY}px) scale(${0.95 + spr * 0.05})`,
      }}
    >
      <Img
        src={staticFile(src)}
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'contain',
          filter: 'drop-shadow(0 10px 24px rgba(0, 0, 0, 0.22))',
        }}
      />
    </div>
  );
};

export const CalloutPin: React.FC<{
  index: number;
  title: string;
  detail: string;
  anchorX: number;
  anchorY: number;
  boxX: number;
  boxY: number;
  startFrame?: number;
  dark?: boolean;
}> = ({ index, title, detail, anchorX, anchorY, boxX, boxY, startFrame = 0, dark = false }) => {
  const frame = useCurrentFrame();
  const prog = interpolate(frame, [startFrame, startFrame + 14], [0, 1], {
    easing: Easing.out(Easing.cubic),
    ...CLAMP,
  });
  const lineColor = dark ? '#FFFFFF' : ATLAS_TOKENS.ink;

  return (
    <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', opacity: prog }}>
      <svg style={{ position: 'absolute', inset: 0 }} width="100%" height="100%">
        <line
          x1={anchorX}
          y1={anchorY}
          x2={boxX}
          y2={boxY + 26}
          stroke={lineColor}
          strokeWidth={2}
          strokeDasharray="1000"
          strokeDashoffset={(1 - prog) * 1000}
        />
        <circle cx={anchorX} cy={anchorY} r={6} fill={ATLAS_TOKENS.yellow} stroke={lineColor} strokeWidth={2} />
      </svg>
      <div
        style={{
          position: 'absolute',
          left: boxX,
          top: boxY,
          maxWidth: 340,
          background: dark ? 'rgba(11, 34, 57, 0.92)' : '#FFFFFF',
          border: `1.5px solid ${dark ? 'rgba(255,255,255,0.22)' : ATLAS_TOKENS.ink}`,
          borderRadius: 4,
          padding: '10px 14px',
          boxShadow: '0 6px 18px rgba(0, 0, 0, 0.14)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}>
          <span
            style={{
              width: 24,
              height: 24,
              borderRadius: '50%',
              background: ATLAS_TOKENS.yellow,
              color: ATLAS_TOKENS.ink,
              fontFamily: ATLAS_SANS,
              fontWeight: 700,
              fontSize: 13,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            {index}
          </span>
          <span
            style={{
              fontFamily: ATLAS_HEADING,
              fontWeight: 700,
              fontSize: 22,
              textTransform: 'uppercase',
              color: dark ? '#FFFFFF' : ATLAS_TOKENS.ink,
            }}
          >
            {title}
          </span>
        </div>
        <div
          style={{
            fontFamily: ATLAS_SANS,
            fontWeight: 500,
            fontSize: 17,
            lineHeight: 1.35,
            color: dark ? '#D6E2EC' : '#333333',
          }}
        >
          {detail}
        </div>
      </div>
    </div>
  );
};

export const FactCard: React.FC<{
  heading: string;
  items: string[];
  left?: number;
  right?: number;
  top: number;
  width?: number;
  startFrame?: number;
  dark?: boolean;
}> = ({ heading, items, left, right, top, width = 560, startFrame = 0, dark = false }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const spr = spring({
    frame: Math.max(0, frame - startFrame),
    fps,
    config: { damping: 24, stiffness: 150 },
  });

  return (
    <div
      style={{
        position: 'absolute',
        left,
        right,
        top,
        width,
        background: dark ? 'rgba(15, 38, 62, 0.94)' : '#FFFFFF',
        borderTop: `5px solid ${ATLAS_TOKENS.yellow}`,
        borderLeft: `1px solid ${dark ? 'rgba(255,255,255,0.14)' : '#DED8CC'}`,
        borderRight: `1px solid ${dark ? 'rgba(255,255,255,0.14)' : '#DED8CC'}`,
        borderBottom: `1px solid ${dark ? 'rgba(255,255,255,0.14)' : '#DED8CC'}`,
        borderRadius: 4,
        padding: '20px 24px',
        boxShadow: '0 10px 26px rgba(0, 0, 0, 0.16)',
        opacity: spr,
        transform: `translateY(${(1 - spr) * 18}px)`,
      }}
    >
      <div
        style={{
          fontFamily: ATLAS_HEADING,
          fontWeight: 700,
          fontSize: 26,
          letterSpacing: '0.06em',
          textTransform: 'uppercase',
          color: dark ? ATLAS_TOKENS.yellow : ATLAS_TOKENS.teal,
          marginBottom: 12,
        }}
      >
        {heading}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {items.map((item, i) => (
          <div
            key={i}
            style={{
              display: 'flex',
              gap: 10,
              alignItems: 'flex-start',
              fontFamily: ATLAS_SANS,
              fontWeight: 500,
              fontSize: 21,
              lineHeight: 1.4,
              color: dark ? '#F1F5F9' : ATLAS_TOKENS.ink,
            }}
          >
            <span style={{ color: ATLAS_TOKENS.yellow, fontWeight: 700 }}>▸</span>
            <span>{item}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

export const BigMetric: React.FC<{
  target: number;
  suffix?: string;
  label: string;
  left?: number;
  right?: number;
  top: number;
  startFrame?: number;
  dark?: boolean;
}> = ({ target, suffix = '', label, left, right, top, startFrame = 0, dark = false }) => {
  const frame = useCurrentFrame();
  const prog = interpolate(frame, [startFrame, startFrame + 24], [0, 1], {
    easing: Easing.out(Easing.cubic),
    ...CLAMP,
  });
  const current = Math.round(target * prog);

  return (
    <div style={{ position: 'absolute', left, right, top, opacity: prog }}>
      <div
        style={{
          fontFamily: ATLAS_HEADING,
          fontWeight: 800,
          fontSize: 120,
          lineHeight: 0.95,
          color: ATLAS_TOKENS.yellow,
        }}
      >
        {current}
        <span style={{ fontSize: 56, marginLeft: 4 }}>{suffix}</span>
      </div>
      <div
        style={{
          fontFamily: ATLAS_SANS,
          fontWeight: 600,
          fontSize: 22,
          color: dark ? '#E2E8F0' : ATLAS_TOKENS.ink,
          marginTop: 6,
          maxWidth: 360,
        }}
      >
        {label}
      </div>
    </div>
  );
};

export const SourceBar: React.FC<{ text: string; dark?: boolean }> = ({ text, dark = false }) => (
  <div
    style={{
      position: 'absolute',
      left: 80,
      bottom: 34,
      fontFamily: ATLAS_SANS,
      fontWeight: 500,
      fontSize: 17,
      color: dark ? 'rgba(255, 255, 255, 0.68)' : ATLAS_TOKENS.muted,
    }}
  >
    {text}
  </div>
);

export interface SubtitleCue {
  startFrame: number;
  endFrame: number;
  text: string;
}

export const SubtitleTrack: React.FC<{ cues: SubtitleCue[]; bottom?: number }> = ({
  cues,
  bottom = 86,
}) => {
  const frame = useCurrentFrame();
  const active = cues.find((c) => frame >= c.startFrame && frame <= c.endFrame);
  if (!active) return null;

  return (
    <div
      style={{
        position: 'absolute',
        left: '50%',
        bottom,
        transform: 'translateX(-50%)',
        maxWidth: '78%',
        padding: '10px 22px',
        borderRadius: 8,
        background: 'rgba(11, 22, 36, 0.86)',
        border: '1px solid rgba(255, 204, 0, 0.45)',
        boxShadow: '0 8px 24px rgba(0, 0, 0, 0.35)',
        zIndex: 900,
        textAlign: 'center',
      }}
    >
      <span
        style={{
          fontFamily: ATLAS_SANS,
          fontWeight: 600,
          fontSize: 30,
          lineHeight: 1.32,
          color: '#FFFFFF',
        }}
      >
        {active.text}
      </span>
    </div>
  );
};
