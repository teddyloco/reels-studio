// MIT License — Reels Studio Explainer Starter
import React from 'react';
import { Audio, Sequence, staticFile } from 'remotion';

export type SfxKind =
  | 'impact'
  | 'whoosh'
  | 'pop'
  | 'click'
  | 'bell'
  | 'switch'
  | 'keystroke';

const DEFAULT_VOLUMES: Record<SfxKind, number> = {
  impact: 0.72,
  whoosh: 0.62,
  pop: 0.70,
  click: 0.60,
  bell: 0.75,
  switch: 0.65,
  keystroke: 0.55,
};

export interface BeatCue {
  time: number;
  intensity: number;
  kind?: string;
}

export const SfxCue: React.FC<{
  type: SfxKind;
  from: number;
  volume?: number;
  durationInFrames?: number;
}> = ({ type, from, volume, durationInFrames = 48 }) => {
  if (from < 0) return null;
  const vol = volume ?? DEFAULT_VOLUMES[type];
  return (
    <Sequence from={from} durationInFrames={durationInFrames} layout="none">
      <Audio src={staticFile(`audio/sfx/${type}.wav`)} volume={vol} />
    </Sequence>
  );
};

export function snapToBeat(targetSec: number, cues: BeatCue[] = [], toleranceSec = 0.15): number {
  if (!cues.length) return targetSec;
  let best = targetSec;
  let bestDist = Infinity;
  for (const cue of cues) {
    const dist = Math.abs(cue.time - targetSec);
    if (dist <= toleranceSec && dist < bestDist) {
      bestDist = dist;
      best = cue.time;
    }
  }
  return best;
}

export function secToFrame(sec: number, fps = 24): number {
  return Math.round(sec * fps);
}
