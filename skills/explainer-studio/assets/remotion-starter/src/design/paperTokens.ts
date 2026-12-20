// Tactile Paper-Cutout & Editorial Collage Tokens (v4: Cắt Giấy Thủ Công + Remotion)
// Follows reels-studio/docs/papercraft/paper-ui.md ("Ink, not black; cream, not white")
import { loadFont as loadBeVietnamPro } from '@remotion/google-fonts/BeVietnamPro';
import { loadFont as loadJetBrainsMono } from '@remotion/google-fonts/JetBrainsMono';
import { loadFont as loadPlayfairDisplay } from '@remotion/google-fonts/PlayfairDisplay';
import { Easing, interpolate } from 'remotion';

const playfair = loadPlayfairDisplay('normal', {
  weights: ['600', '700'],
  subsets: ['latin', 'latin-ext', 'vietnamese'],
});

const beVietnamPro = loadBeVietnamPro('normal', {
  weights: ['400', '500', '600', '700'],
  subsets: ['latin', 'latin-ext', 'vietnamese'],
});

const jetBrainsMono = loadJetBrainsMono('normal', {
  weights: ['500', '600', '700'],
  subsets: ['latin', 'latin-ext', 'vietnamese'],
});

export const FONTS = {
  display: playfair.fontFamily,
  body: beVietnamPro.fontFamily,
  mono: jetBrainsMono.fontFamily,
} as const;

export const PAPER = {
  // Paper stocks (cream, never pure #FFFFFF)
  creamPage: '#F6EEDB',
  warmCard: '#FBF5E8',
  kraftLight: '#E7D5B7',
  kraftMid: '#CFAF85',
  espressoCard: '#281D16',
  espressoDeep: '#1E1510',
  // Hand inks (ink, never pure #000000)
  ink: '#2C1E16',
  inkMuted: '#634D3E',
  inkLight: '#FBF5E8',
  inkLightMuted: '#D9C8B0',
  // Colored construction cardstock accents
  emerald: '#197A4C',
  emeraldBright: '#2DB372',
  terracotta: '#C45A34',
  ochre: '#D69637',
  sage: '#587E62',
  washiTape: 'rgba(241, 224, 184, 0.78)',
  washiEdge: 'rgba(186, 158, 108, 0.42)',
  shadowSoft: 'rgba(44, 30, 22, 0.22)',
  shadowDeep: 'rgba(24, 15, 10, 0.42)',
} as const;

export const CROSS_DISSOLVE_FRAMES = 12;

/** Deterministic pseudo-random helper for stop-motion paper boil */
export function paperHash(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/** Quantized 10fps stop-motion jitter (step every 3 frames at 30fps) */
export function stopMotionJitter(frame: number, seed: number, degAmp = 0.45, pxAmp = 1.2) {
  const step = Math.floor(frame / 3);
  const r1 = paperHash(step * 17 + seed) * 2 - 1;
  const r2 = paperHash(step * 31 + seed + 7) * 2 - 1;
  const r3 = paperHash(step * 47 + seed + 19) * 2 - 1;
  return {
    deg: r1 * degAmp,
    dx: r2 * pxAmp,
    dy: r3 * pxAmp,
  };
}

export function computeCopyExitOpacity(
  localFrame: number,
  sceneDurationInFrames: number,
  hasOutroOverlap: boolean
): number {
  if (!hasOutroOverlap) return 1;
  return interpolate(
    localFrame,
    [sceneDurationInFrames - 4, sceneDurationInFrames + 8],
    [1, 0],
    {
      easing: Easing.out(Easing.cubic),
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    }
  );
}
