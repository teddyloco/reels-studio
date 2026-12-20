// MIT License — Explainer Studio Clean Brand Watermark
import React from 'react';
import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import { loadFont as loadBVP } from '@remotion/google-fonts/BeVietnamPro';

const { fontFamily: bvpFamily } = loadBVP('normal', {
  weights: ['600', '700'],
  subsets: ['latin', 'latin-ext', 'vietnamese'],
});

export interface BrandWatermarkProps {
  title?: string;
  domain?: string;
  accentColor?: string;
  logoSide?: 'left' | 'right';
  visible?: boolean;
  mark?: React.ReactNode;
}

const DefaultGeometricMark: React.FC<{ size: number; accent: string }> = ({ size, accent }) => (
  <svg width={size} height={size} viewBox="0 0 40 40" fill="none">
    <circle cx={20} cy={20} r={18} fill="#0B0E13" stroke={accent} strokeWidth={1.75} />
    <circle cx={20} cy={20} r={10} stroke="#F8F8F5" strokeWidth={1.75} />
    <polygon points="17,15 26,20 17,25" fill={accent} />
  </svg>
);

export const BrandWatermark: React.FC<BrandWatermarkProps> = ({
  title = 'Reels Studio',
  domain = 'editorial · 30fps',
  accentColor = '#D4A359',
  logoSide = 'left',
  visible = true,
  mark,
}) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  if (!visible) return null;

  const isVertical = height > width;
  const opacity = interpolate(frame, [0, 18], [0, 1], {
    easing: Easing.out(Easing.cubic),
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const shiftY = interpolate(frame, [0, 18], [-10, 0], {
    easing: Easing.out(Easing.cubic),
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const markSize = isVertical ? 30 : 34;

  return (
    <AbsoluteFill style={{ pointerEvents: 'none', zIndex: 999 }}>
      <div
        style={{
          position: 'absolute',
          top: isVertical ? 72 : 34,
          right: isVertical ? 34 : 40,
          display: 'flex',
          flexDirection: logoSide === 'left' ? 'row' : 'row-reverse',
          alignItems: 'center',
          gap: 10,
          padding: isVertical ? '6px 14px 6px 8px' : '6px 15px 6px 8px',
          borderRadius: 9999,
          background: 'rgba(11, 14, 19, 0.78)',
          backdropFilter: 'blur(10px)',
          border: '1px solid rgba(255, 255, 255, 0.14)',
          boxShadow: '0 4px 18px rgba(0, 0, 0, 0.28)',
          opacity,
          transform: `translateY(${shiftY}px)`,
        }}
      >
        {mark || <DefaultGeometricMark size={markSize} accent={accentColor} />}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: logoSide === 'left' ? 'flex-start' : 'flex-end',
            gap: 1,
          }}
        >
          <span
            style={{
              fontFamily: bvpFamily,
              fontSize: isVertical ? 13 : 14,
              fontWeight: 700,
              color: '#F8F8F5',
              lineHeight: 1.25,
              whiteSpace: 'nowrap',
            }}
          >
            {title}
          </span>
          {domain ? (
            <span
              style={{
                fontFamily: bvpFamily,
                fontSize: isVertical ? 11 : 11,
                fontWeight: 600,
                color: accentColor,
                lineHeight: 1.2,
                letterSpacing: '0.35px',
                whiteSpace: 'nowrap',
              }}
            >
              {domain}
            </span>
          ) : null}
        </div>
      </div>
    </AbsoluteFill>
  );
};
