// MIT License — Reels Studio Explainer Starter
import React from 'react';
import { Audio, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';

export interface DuckWindow {
  from: number;
  duration: number;
}

export interface SoundTrackProps {
  src?: string;
  swellVolume?: number;
  duckedVolume?: number;
  fadeInFrames?: number;
  fadeOutFrames?: number;
  pauses?: DuckWindow[];
  transitionFrames?: number[];
  enableDucking?: boolean;
}

export function computeTrackGain(
  frame: number,
  totalFrames: number,
  opts: {
    swellVolume?: number;
    duckedVolume?: number;
    fadeInFrames?: number;
    fadeOutFrames?: number;
    pauses?: DuckWindow[];
    transitionFrames?: number[];
    enableDucking?: boolean;
  } = {}
): number {
  const {
    swellVolume = 0.28,
    duckedVolume = 0.12,
    fadeInFrames = 20,
    fadeOutFrames = 36,
    pauses = [],
    transitionFrames = [],
    enableDucking = true,
  } = opts;

  if (frame < fadeInFrames) {
    return swellVolume * Math.max(0, frame / Math.max(1, fadeInFrames));
  }
  const rem = totalFrames - frame;
  if (rem <= fadeOutFrames) {
    return swellVolume * Math.max(0, rem / Math.max(1, fadeOutFrames));
  }
  if (!enableDucking) {
    return swellVolume;
  }

  for (const tf of transitionFrames) {
    if (frame >= tf - 6 && frame <= tf + 18) {
      return swellVolume;
    }
  }
  for (const w of pauses) {
    if (frame >= w.from && frame <= w.from + w.duration) {
      return swellVolume;
    }
  }
  return duckedVolume;
}

export const SoundTrack: React.FC<SoundTrackProps> = ({
  src = '',
  swellVolume = 0.28,
  duckedVolume = 0.12,
  fadeInFrames = 20,
  fadeOutFrames = 36,
  pauses = [],
  transitionFrames = [],
  enableDucking = true,
}) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  if (!src) return null;
  const gain = computeTrackGain(frame, durationInFrames, {
    swellVolume,
    duckedVolume,
    fadeInFrames,
    fadeOutFrames,
    pauses,
    transitionFrames,
    enableDucking,
  });
  return <Audio src={staticFile(src)} volume={() => gain} />;
};
