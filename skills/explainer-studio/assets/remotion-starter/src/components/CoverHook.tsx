// MIT License — Reels Studio Explainer Starter
import React from 'react';
import {
  AbsoluteFill,
  Img,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { loadFont as loadBarlow } from '@remotion/google-fonts/BarlowCondensed';
import { loadFont as loadBVP } from '@remotion/google-fonts/BeVietnamPro';

const { fontFamily: barlowFamily } = loadBarlow('normal', {
  weights: ['700', '800'],
  subsets: ['latin', 'latin-ext', 'vietnamese'],
});
const { fontFamily: bvpFamily } = loadBVP('normal', {
  weights: ['600', '700'],
  subsets: ['latin', 'latin-ext', 'vietnamese'],
});

export const COVER_HOOK_SECONDS = 1.25;
export const COVER_FADE_OVERLAP = 8;
export const coverHookFrames = (fps: number) => Math.round(COVER_HOOK_SECONDS * fps);

export type CoverHookProps = {
  title?: string;
  highlight?: string;
  kicker?: string;
  background?: string;
  subject?: string;
  accentColor?: string;
  backgroundColor?: string;
  figure?: React.ReactNode;
  durationInFrames?: number;
};

const renderHighlighted = (title: string, highlight: string | undefined, accentColor: string) => {
  if (!highlight || !title.includes(highlight)) return title;
  const idx = title.indexOf(highlight);
  const before = title.slice(0, idx);
  const after = title.slice(idx + highlight.length);
  return (
    <>
      {before}
      <span
        style={{
          color: '#141414',
          background: accentColor,
          padding: '0.02em 0.18em',
          borderRadius: 4,
          display: 'inline-block',
          lineHeight: 1.04,
        }}
      >
        {highlight}
      </span>
      {after}
    </>
  );
};

export const CoverHook: React.FC<CoverHookProps> = ({
  title = 'EXPLAINER STUDIO',
  highlight,
  kicker = 'EXPLAINER STUDIO',
  background,
  subject,
  accentColor = '#FFCC00',
  backgroundColor = '#0B2239',
  figure,
  durationInFrames,
}) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const vertical = height > width;
  const unit = Math.min(width, height) / 1080;

  const opacity = durationInFrames
    ? interpolate(frame, [durationInFrames - COVER_FADE_OVERLAP, durationInFrames], [1, 0], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
      })
    : 1;

  const frameBorder = vertical ? 12 : 14;

  return (
    <AbsoluteFill
      style={{
        backgroundColor,
        opacity,
        overflow: 'hidden',
      }}
    >
      {background ? (
        <Img
          src={staticFile(background)}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            opacity: 0.72,
          }}
        />
      ) : null}

      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: vertical
            ? 'linear-gradient(180deg, rgba(11,34,57,0.88) 0%, rgba(11,34,57,0.35) 50%, rgba(11,34,57,0.92) 100%)'
            : 'linear-gradient(90deg, rgba(11,34,57,0.92) 0%, rgba(11,34,57,0.68) 48%, rgba(11,34,57,0.32) 100%)',
        }}
      />

      {figure ? (
        <div
          style={{
            position: 'absolute',
            right: vertical ? 60 : 70,
            bottom: vertical ? 240 : 60,
            width: vertical ? width - 120 : width * 0.46,
            height: vertical ? height * 0.42 : height * 0.78,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {figure}
        </div>
      ) : subject ? (
        <Img
          src={staticFile(subject)}
          style={{
            position: 'absolute',
            right: vertical ? 80 : 70,
            bottom: vertical ? 250 : 60,
            width: vertical ? width - 160 : width * 0.44,
            height: vertical ? height * 0.44 : height * 0.80,
            objectFit: 'contain',
            filter: 'drop-shadow(0 18px 36px rgba(0, 0, 0, 0.45))',
          }}
        />
      ) : null}

      <div
        style={{
          position: 'absolute',
          left: vertical ? 72 : 84,
          top: vertical ? 190 : 180,
          width: vertical ? width - 190 : width * 0.48,
          display: 'flex',
          flexDirection: 'column',
          gap: 18 * unit,
        }}
      >
        <div
          style={{
            fontFamily: bvpFamily,
            fontWeight: 700,
            fontSize: (vertical ? 24 : 22) * unit,
            letterSpacing: '0.16em',
            color: accentColor,
            textTransform: 'uppercase',
          }}
        >
          {kicker}
        </div>
        <div
          style={{
            fontFamily: barlowFamily,
            fontWeight: 800,
            fontSize: (vertical ? 112 : 104) * unit,
            lineHeight: 1.02,
            color: '#FFFFFF',
            textTransform: 'uppercase',
            letterSpacing: '0.015em',
            whiteSpace: 'pre-line',
            textShadow: '0 6px 28px rgba(0, 0, 0, 0.45)',
          }}
        >
          {renderHighlighted(title, highlight, accentColor)}
        </div>
        <div
          style={{
            width: 140 * unit,
            height: 7 * unit,
            background: accentColor,
          }}
        />
      </div>

      <div
        style={{
          position: 'absolute',
          inset: 0,
          border: `${frameBorder}px solid ${accentColor}`,
          pointerEvents: 'none',
          boxSizing: 'border-box',
        }}
      />
    </AbsoluteFill>
  );
};
