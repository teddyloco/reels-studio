// MIT License — Explainer Studio Editorial Plate Component
import React from 'react';
import {
  AbsoluteFill,
  Easing,
  Img,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';

export interface EditorialPlateProps {
  src: string;
  zoomFrom?: number;
  zoomTo?: number;
  panXFrom?: number;
  panXTo?: number;
  scrimDirection?: 'left' | 'right' | 'bottom' | 'vignette' | 'light-right';
  scrimOpacity?: number;
  filterCss?: string;
}

const SCRIMS: Record<NonNullable<EditorialPlateProps['scrimDirection']>, (alpha: number) => string> = {
  left: (a) =>
    `linear-gradient(90deg, rgba(11,14,19,${Math.min(0.94, a)}) 0%, rgba(11,14,19,${(a * 0.72).toFixed(2)}) 46%, rgba(11,14,19,0.12) 78%, rgba(11,14,19,0.22) 100%)`,
  right: (a) =>
    `linear-gradient(270deg, rgba(11,14,19,${Math.min(0.94, a)}) 0%, rgba(11,14,19,${(a * 0.72).toFixed(2)}) 46%, rgba(11,14,19,0.12) 78%, rgba(11,14,19,0.22) 100%)`,
  bottom: (a) =>
    `linear-gradient(180deg, rgba(11,14,19,${(a * 0.45).toFixed(2)}) 0%, rgba(11,14,19,0.08) 38%, rgba(11,14,19,${Math.min(0.92, a)}) 100%)`,
  vignette: (a) =>
    `radial-gradient(ellipse at 50% 48%, rgba(11,14,19,0.08) 28%, rgba(11,14,19,${Math.min(0.88, a)}) 100%)`,
  'light-right': (a) =>
    `linear-gradient(270deg, rgba(244,244,239,${Math.min(0.96, a)}) 0%, rgba(244,244,239,${(a * 0.78).toFixed(2)}) 42%, rgba(244,244,239,0.04) 70%)`,
};

export const EditorialPlate: React.FC<EditorialPlateProps> = ({
  src,
  zoomFrom = 1.0,
  zoomTo = 1.055,
  panXFrom = 0,
  panXTo = -14,
  scrimDirection = 'left',
  scrimOpacity = 0.86,
  filterCss = 'contrast(1.03) saturate(1.02)',
}) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const progress = interpolate(frame, [0, Math.max(1, durationInFrames)], [0, 1], {
    easing: Easing.out(Easing.quad),
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const scale = interpolate(progress, [0, 1], [zoomFrom, zoomTo]);
  const panX = interpolate(progress, [0, 1], [panXFrom, panXTo]);
  const scrimGradient = SCRIMS[scrimDirection](scrimOpacity);

  return (
    <AbsoluteFill style={{ overflow: 'hidden' }}>
      <Img
        src={staticFile(src)}
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          transform: `scale(${scale.toFixed(4)}) translate3d(${panX.toFixed(2)}px, 0, 0)`,
          filter: filterCss,
        }}
      />
      <AbsoluteFill style={{ background: scrimGradient, pointerEvents: 'none' }} />
    </AbsoluteFill>
  );
};
