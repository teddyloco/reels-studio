// MIT License — Reels Studio Explainer Starter
import React from 'react';

export type GridPreset =
  | 'hero-left'
  | 'hero-right'
  | 'hero-center'
  | 'split-diagonal'
  | 'split-diagonal-alt'
  | 'stack-top';

export interface SceneZoneCoords {
  preset: GridPreset;
  hero: {
    left?: number;
    right?: number;
    top: number;
    maxWidth: number;
    maxHeight: number;
    rotate: number;
  };
  panel: {
    left?: number;
    right?: number;
    top: number;
    width: number;
    rotate: number;
  };
  kicker: {
    left?: number;
    right?: number;
    top: number;
  };
}

const GRID_TABLE: Record<GridPreset, SceneZoneCoords> = {
  'hero-left': {
    preset: 'hero-left',
    hero: { left: 96, top: 200, maxWidth: 740, maxHeight: 720, rotate: -1 },
    panel: { right: 88, top: 250, width: 700, rotate: 0.8 },
    kicker: { left: 88, top: 72 },
  },
  'hero-right': {
    preset: 'hero-right',
    hero: { right: 88, top: 200, maxWidth: 740, maxHeight: 720, rotate: 1 },
    panel: { left: 88, top: 250, width: 700, rotate: -0.8 },
    kicker: { left: 88, top: 72 },
  },
  'hero-center': {
    preset: 'hero-center',
    hero: { left: 460, top: 150, maxWidth: 980, maxHeight: 700, rotate: 0 },
    panel: { left: 88, top: 430, width: 520, rotate: 0 },
    kicker: { left: 88, top: 72 },
  },
  'split-diagonal': {
    preset: 'split-diagonal',
    hero: { left: 80, top: 170, maxWidth: 680, maxHeight: 580, rotate: -1.5 },
    panel: { right: 88, top: 380, width: 720, rotate: 1.2 },
    kicker: { left: 88, top: 72 },
  },
  'split-diagonal-alt': {
    preset: 'split-diagonal-alt',
    hero: { right: 80, top: 170, maxWidth: 680, maxHeight: 580, rotate: 1.5 },
    panel: { left: 88, top: 380, width: 720, rotate: -1.2 },
    kicker: { left: 88, top: 72 },
  },
  'stack-top': {
    preset: 'stack-top',
    hero: { left: 360, top: 150, maxWidth: 1200, maxHeight: 480, rotate: 0 },
    panel: { left: 160, top: 560, width: 780, rotate: 0 },
    kicker: { left: 88, top: 64 },
  },
};

const SEQUENCE: GridPreset[] = [
  'hero-left',
  'hero-right',
  'split-diagonal',
  'hero-center',
  'split-diagonal-alt',
  'stack-top',
];

export function selectSceneGrid(
  sceneIndex: number,
  totalScenes: number,
  override?: GridPreset
): SceneZoneCoords {
  if (override) return GRID_TABLE[override];
  if (sceneIndex === 0) return GRID_TABLE['hero-left'];
  const offset = (totalScenes * 7 + 1) % SEQUENCE.length;
  const pick = SEQUENCE[(sceneIndex + offset) % SEQUENCE.length];
  return GRID_TABLE[pick];
}

export function zoneBoxStyle(box: {
  left?: number;
  right?: number;
  top: number;
}): React.CSSProperties {
  return {
    position: 'absolute',
    left: box.left,
    right: box.right,
    top: box.top,
  };
}
