// MIT License — Explainer Studio Cinematic Subtitle Bar
import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import { loadFont as loadBVP } from '@remotion/google-fonts/BeVietnamPro';

const { fontFamily: bvpFamily } = loadBVP('normal', {
  weights: ['500', '600', '700'],
  subsets: ['latin', 'latin-ext', 'vietnamese'],
});

export interface SubtitleCue {
  id?: number;
  start: number;
  end: number;
  text: string;
}

export interface CinematicSubtitleProps {
  cues: SubtitleCue[];
  bottom?: number;
  maxWidth?: number;
  fontSize?: number;
  accentColor?: string;
}

export const CinematicSubtitle: React.FC<CinematicSubtitleProps> = ({
  cues,
  bottom = 52,
  maxWidth = 1040,
  fontSize = 29,
  accentColor = '#D4A359',
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const nowSec = frame / fps;

  const active = cues.find((c) => nowSec >= c.start && nowSec <= c.end);
  if (!active || !active.text) return null;

  const fadeFrames = 0.12;
  const opacity = interpolate(
    nowSec,
    [active.start, active.start + fadeFrames, Math.max(active.start + fadeFrames, active.end - fadeFrames), active.end],
    [0, 1, 1, 0],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
  );

  return (
    <AbsoluteFill style={{ pointerEvents: 'none', zIndex: 900 }}>
      <div
        style={{
          position: 'absolute',
          left: '50%',
          bottom,
          transform: 'translateX(-50%)',
          maxWidth,
          padding: '12px 26px',
          borderRadius: 12,
          background: 'rgba(11, 14, 19, 0.78)',
          border: `1px solid rgba(255, 255, 255, 0.14)`,
          borderBottom: `2px solid ${accentColor}`,
          boxShadow: '0 10px 30px rgba(0, 0, 0, 0.38)',
          backdropFilter: 'blur(12px)',
          opacity,
          textAlign: 'center',
        }}
      >
        <span
          style={{
            fontFamily: bvpFamily,
            fontSize,
            fontWeight: 600,
            color: '#F8F8F5',
            lineHeight: 1.38,
            letterSpacing: '0.01em',
            whiteSpace: 'pre-wrap',
          }}
        >
          {active.text}
        </span>
      </div>
    </AbsoluteFill>
  );
};
