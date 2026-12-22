// Genuine Paper-Cutout & Stop-Motion Collage UI Primitives for Remotion 30fps
import React from 'react';
import {
  AbsoluteFill,
  Img,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { FONTS, PAPER, stopMotionJitter } from '../design/paperTokens';

export type PaperScrimDirection =
  | 'cream-left'
  | 'cream-right'
  | 'espresso-left'
  | 'cream-bands';

const PAPER_SCRIMS: Record<PaperScrimDirection, (a: number) => string> = {
  'cream-left': (a) =>
    `linear-gradient(90deg, rgba(246,238,219,${Math.min(0.95, a)}) 0%, rgba(246,238,219,${(a * 0.84).toFixed(2)}) 41%, rgba(246,238,219,0.12) 60%, rgba(246,238,219,0.0) 76%)`,
  'cream-right': (a) =>
    `linear-gradient(270deg, rgba(246,238,219,${Math.min(0.96, a)}) 0%, rgba(246,238,219,${(a * 0.86).toFixed(2)}) 39%, rgba(246,238,219,0.06) 62%, rgba(246,238,219,0.0) 76%)`,
  'espresso-left': (a) =>
    `linear-gradient(90deg, rgba(32,23,17,${Math.min(0.92, a)}) 0%, rgba(32,23,17,${(a * 0.78).toFixed(2)}) 48%, rgba(32,23,17,0.16) 68%, rgba(32,23,17,0.04) 100%)`,
  'cream-bands': (a) =>
    `linear-gradient(180deg, rgba(246,238,219,${Math.min(0.94, a)}) 0%, rgba(246,238,219,${(a * 0.78).toFixed(2)}) 21%, rgba(246,238,219,0.0) 34%, rgba(32,23,17,0.0) 76%, rgba(32,23,17,0.44) 100%)`,
};

export interface PaperBackdropPlateProps {
  src: string;
  scrimDirection?: PaperScrimDirection;
  scrimOpacity?: number;
  zoomFrom?: number;
  zoomTo?: number;
  panXFrom?: number;
  panXTo?: number;
  sceneDurationInFrames?: number;
}

export const PaperBackdropPlate: React.FC<PaperBackdropPlateProps> = ({
  src,
  scrimDirection = 'cream-left',
  scrimOpacity = 0.9,
  zoomFrom = 1.0,
  zoomTo = 1.055,
  panXFrom = 0,
  panXTo = -14,
  sceneDurationInFrames,
}) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const span = Math.max(1, sceneDurationInFrames ?? durationInFrames);
  const t = interpolate(frame, [0, span], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const scale = interpolate(t, [0, 1], [zoomFrom, zoomTo]);
  const panX = interpolate(t, [0, 1], [panXFrom, panXTo]);

  return (
    <AbsoluteFill style={{ overflow: 'hidden' }}>
      <Img
        src={staticFile(src)}
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          transform: `scale(${scale.toFixed(4)}) translate3d(${panX.toFixed(2)}px, 0, 0)`,
          filter: 'contrast(1.03) saturate(1.04)',
        }}
      />
      <AbsoluteFill
        style={{
          background: PAPER_SCRIMS[scrimDirection](scrimOpacity),
          pointerEvents: 'none',
        }}
      />
      {/* Subtle warm studio vignette */}
      <AbsoluteFill
        style={{
          background:
            'radial-gradient(ellipse at 50% 50%, rgba(0,0,0,0) 64%, rgba(38,25,16,0.18) 100%)',
          pointerEvents: 'none',
        }}
      />
    </AbsoluteFill>
  );
};

/** Lightweight GPU-accelerated 10fps stop-motion paper-fiber shimmer overlay (zero CPU feTurbulence lag) */
export const PaperGrainOverlay: React.FC<{ opacity?: number }> = ({ opacity = 0.045 }) => {
  const frame = useCurrentFrame();
  const step = Math.floor(frame / 3);
  const shiftX = ((step * 37) % 96) - 48;
  const shiftY = ((step * 53) % 96) - 48;

  return (
    <AbsoluteFill
      style={{
        pointerEvents: 'none',
        opacity,
        backgroundImage:
          'radial-gradient(rgba(44,30,22,0.45) 1px, transparent 1px), radial-gradient(rgba(196,158,108,0.35) 1px, transparent 1px)',
        backgroundSize: '28px 28px, 41px 41px',
        backgroundPosition: `${shiftX}px ${shiftY}px, ${-shiftY}px ${shiftX}px`,
      }}
    />
  );
};

/** Hand-cut Washi Masking Tape strip */
export const WashiTape: React.FC<{
  top?: number;
  left?: number | string;
  right?: number | string;
  width?: number;
  rotateDeg?: number;
  color?: string;
}> = ({
  top = -11,
  left,
  right,
  width = 86,
  rotateDeg = -3,
  color = PAPER.washiTape,
}) => (
  <div
    style={{
      position: 'absolute',
      top,
      left,
      right,
      width,
      height: 22,
      backgroundColor: color,
      borderTop: `1px solid ${PAPER.washiEdge}`,
      borderBottom: `1px solid ${PAPER.washiEdge}`,
      transform: `rotate(${rotateDeg}deg)`,
      clipPath:
        'polygon(2% 0%, 98% 2%, 100% 24%, 97% 50%, 100% 78%, 97% 100%, 3% 98%, 0% 75%, 3% 48%, 0% 20%)',
      boxShadow: '0 2px 5px rgba(44, 30, 22, 0.14)',
      pointerEvents: 'none',
    }}
  />
);

/** Brass pushpin brad for pinned paper cards */
export const BrassPin: React.FC<{ top?: number; left?: number; right?: number }> = ({
  top = 12,
  left,
  right,
}) => (
  <div
    style={{
      position: 'absolute',
      top,
      left,
      right,
      width: 15,
      height: 15,
      borderRadius: 999,
      background: 'radial-gradient(circle at 35% 32%, #F8DF9D 0%, #C88F35 60%, #7C5318 100%)',
      boxShadow: '2px 4px 6px rgba(32, 20, 12, 0.42), inset 0 1px 1px rgba(255,255,255,0.6)',
      pointerEvents: 'none',
    }}
  />
);

export interface TornPaperCardProps {
  children: React.ReactNode;
  triggerSec?: number;
  baseRotateDeg?: number;
  paperColor?: string;
  accentEdgeColor?: string;
  tape?: 'center' | 'corners' | 'pin' | 'none';
  seed?: number;
  style?: React.CSSProperties;
  dimmed?: boolean;
  darkTheme?: boolean;
}

/** Hand-cut torn cardstock card with physical slam-in spring & 10fps stop-motion boil */
export const TornPaperCard: React.FC<TornPaperCardProps> = ({
  children,
  triggerSec = 0,
  baseRotateDeg = -0.8,
  paperColor,
  accentEdgeColor = PAPER.emerald,
  tape = 'center',
  seed = 1,
  style,
  dimmed = false,
  darkTheme = false,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const startF = Math.round(triggerSec * fps);
  const reached = frame >= startF - 1;

  const sp = spring({
    frame: Math.max(0, frame - startF),
    fps,
    config: { damping: 15, stiffness: 195, mass: 0.72 },
  });

  const jitter = stopMotionJitter(frame, seed, 0.36, 0.9);
  const scale = reached ? interpolate(sp, [0, 1], [1.09, 1.0]) : 1.04;
  const enterY = reached ? interpolate(sp, [0, 1], [-16, 0]) : -8;
  const enterRot = reached ? interpolate(sp, [0, 1], [baseRotateDeg - 4.2, baseRotateDeg]) : baseRotateDeg;
  const opacity = reached ? interpolate(sp, [0, 1], [0, dimmed ? 0.32 : 1]) : dimmed ? 0.24 : 0;

  const bg = paperColor ?? (darkTheme ? '#31241C' : PAPER.warmCard);
  const borderCol = darkTheme ? 'rgba(251, 245, 232, 0.16)' : 'rgba(92, 67, 50, 0.20)';

  return (
    <div
      style={{
        position: 'relative',
        opacity,
        transform: `translate3d(${jitter.dx.toFixed(2)}px, ${(enterY + jitter.dy).toFixed(2)}px, 0) rotate(${(enterRot + jitter.deg).toFixed(2)}deg) scale(${scale.toFixed(4)})`,
        filter: darkTheme
          ? 'drop-shadow(0 12px 22px rgba(14, 9, 6, 0.48)) drop-shadow(0 3px 5px rgba(14, 9, 6, 0.35))'
          : 'drop-shadow(0 11px 20px rgba(44, 30, 22, 0.18)) drop-shadow(0 3px 4px rgba(44, 30, 22, 0.12))',
        ...style,
      }}
    >
      {/* Inner cut-paper sheet with subtly deckled edge + double-layer white cut lip */}
      <div
        style={{
          position: 'relative',
          backgroundColor: bg,
          border: `1.5px solid ${borderCol}`,
          borderLeft: `5px solid ${accentEdgeColor}`,
          borderRadius: 4,
          padding: '15px 22px',
          clipPath:
            'polygon(0.4% 0%, 99.4% 0.6%, 100% 24%, 99.5% 52%, 100% 80%, 99.3% 100%, 0.6% 99.4%, 0% 72%, 0.4% 40%, 0% 14%)',
        }}
      >
        {children}
      </div>

      {tape === 'center' && <WashiTape top={-11} left="42%" width={82} rotateDeg={baseRotateDeg > 0 ? -4 : 3} />}
      {tape === 'corners' && (
        <>
          <WashiTape top={-10} left={16} width={64} rotateDeg={-12} />
          <WashiTape top={-10} right={16} width={64} rotateDeg={11} />
        </>
      )}
      {tape === 'pin' && <BrassPin top={10} right={14} />}
    </div>
  );
};

/** Hand-stamped tilted rubber ink stamp */
export const RubberStamp: React.FC<{
  text: string;
  triggerSec: number;
  color?: string;
  rotateDeg?: number;
  style?: React.CSSProperties;
}> = ({ text, triggerSec, color = PAPER.emerald, rotateDeg = -4.5, style }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const startF = Math.round(triggerSec * fps);
  const reached = frame >= startF;

  const sp = spring({
    frame: Math.max(0, frame - startF),
    fps,
    config: { damping: 12, stiffness: 240, mass: 0.65 },
  });

  if (!reached) return null;
  const scale = interpolate(sp, [0, 1], [1.42, 1.0]);
  const op = interpolate(sp, [0, 0.4], [0, 0.96], { extrapolateRight: 'clamp' });

  return (
    <div
      style={{
        display: 'inline-block',
        opacity: op,
        transform: `rotate(${rotateDeg}deg) scale(${scale.toFixed(4)})`,
        border: `3px solid ${color}`,
        outline: `1.5px dashed ${color}`,
        outlineOffset: 3,
        borderRadius: 6,
        padding: '6px 16px',
        fontFamily: FONTS.mono,
        fontSize: 15,
        fontWeight: 700,
        letterSpacing: '0.16em',
        color,
        backgroundColor: 'rgba(251, 245, 232, 0.08)',
        ...style,
      }}
    >
      {text}
    </div>
  );
};

export interface SubtitleCue {
  id: number;
  start: number;
  end: number;
  text: string;
}

/** Torn dark espresso cardstock subtitle slip taped at the bottom with kinetic word highlight */
export const TornPaperSubtitle: React.FC<{
  cues: SubtitleCue[];
  bottomPx?: number;
  maxWidthPx?: number;
}> = ({ cues, bottomPx = 34, maxWidthPx = 1140 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const nowSec = frame / fps;

  const active = cues.find((c) => nowSec >= c.start - 0.04 && nowSec <= c.end + 0.06);
  if (!active) return null;

  const progress = interpolate(nowSec, [active.start, active.end], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const opacity = interpolate(
    nowSec,
    [active.start - 0.04, active.start + 0.07, active.end - 0.05, active.end + 0.06],
    [0, 1, 1, 0],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
  );
  const jitter = stopMotionJitter(frame, active.id * 13, 0.25, 0.6);
  const words = active.text.split(/\s+/).filter(Boolean);
  const spokenIndex = Math.floor(progress * words.length);

  return (
    <AbsoluteFill
      style={{
        pointerEvents: 'none',
        justifyContent: 'flex-end',
        alignItems: 'center',
        paddingBottom: bottomPx,
      }}
    >
      <div
        style={{
          position: 'relative',
          opacity,
          transform: `translate3d(${jitter.dx.toFixed(2)}px, ${jitter.dy.toFixed(2)}px, 0) rotate(${jitter.deg.toFixed(2)}deg)`,
          filter: 'drop-shadow(0 12px 24px rgba(24, 15, 10, 0.42))',
        }}
      >
        <div
          style={{
            maxWidth: maxWidthPx,
            padding: '13px 30px 15px',
            backgroundColor: 'rgba(38, 28, 22, 0.94)',
            border: '1.5px solid rgba(251, 245, 232, 0.16)',
            clipPath:
              'polygon(0.5% 4%, 99.3% 0%, 100% 30%, 99.6% 68%, 99.8% 100%, 0.4% 97%, 0% 62%, 0.3% 26%)',
            position: 'relative',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              fontFamily: FONTS.body,
              fontSize: 28,
              fontWeight: 600,
              lineHeight: 1.38,
              textAlign: 'center',
              color: PAPER.inkLight,
            }}
          >
            {words.map((w, idx) => {
              const isCurrent = idx === Math.min(spokenIndex, words.length - 1);
              const isSpoken = idx < spokenIndex;
              return (
                <span
                  key={`${active.id}-${idx}`}
                  style={{
                    color: isCurrent
                      ? '#F5CD7A'
                      : isSpoken
                        ? PAPER.inkLight
                        : 'rgba(251, 245, 232, 0.72)',
                    marginRight: idx < words.length - 1 ? 8 : 0,
                  }}
                >
                  {w}
                </span>
              );
            })}
          </div>
          {/* Stitched ink progress underline */}
          <div
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              bottom: 0,
              height: 3.5,
              backgroundColor: 'rgba(251, 245, 232, 0.12)',
            }}
          >
            <div
              style={{
                height: '100%',
                width: `${(progress * 100).toFixed(2)}%`,
                background: `linear-gradient(90deg, ${PAPER.emeraldBright} 0%, ${PAPER.ochre} 100%)`,
              }}
            />
          </div>
        </div>
        <WashiTape top={-9} left={22} width={54} rotateDeg={-16} />
        <WashiTape top={-9} right={22} width={54} rotateDeg={15} />
      </div>
    </AbsoluteFill>
  );
};
