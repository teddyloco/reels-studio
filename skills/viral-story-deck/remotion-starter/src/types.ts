export type WorldId = 'desk-journal' | 'swiss-poster' | 'glass-deck';
export type CastId = 'cat' | 'fox' | 'owl' | 'kiko' | 'none';
export type CardKind =
  | 'hook'
  | 'myth-fact'
  | 'gauge'
  | 'steps'
  | 'bars'
  | 'quote'
  | 'before-after'
  | 'checklist'
  | 'cta';

export interface DeckCard {
  id: string;
  kind: CardKind;
  tab: string;
  durationSec: number;
  kicker?: string;
  headline: string;
  body?: string;
  caption: string;
  badge?: string;
  metric?: number;
  unit?: string;
  before?: { label: string; value: string; note: string };
  after?: { label: string; value: string; note: string };
  items?: string[];
  bars?: Array<{ label: string; value: number; text: string }>;
}

export type StoryDeckProps = {
  world: WorldId;
  cast: CastId;
  title: string;
  cards: DeckCard[];
};

export interface WorldTheme {
  id: WorldId;
  bg: string;
  surface: string;
  surfaceAlt: string;
  ink: string;
  muted: string;
  border: string;
  accent: string;
  accent2: string;
  accentText: string;
  highlight: string;
  radius: number;
}

export const WORLD_THEMES: Record<WorldId, WorldTheme> = {
  'desk-journal': {
    id: 'desk-journal',
    bg: '#FBF6EC',
    surface: '#FFFFFF',
    surfaceAlt: '#F3EBD9',
    ink: '#1C1917',
    muted: '#6B5E51',
    border: '#D6CBB8',
    accent: '#D95D39',
    accent2: '#2F6F5E',
    accentText: '#FFFFFF',
    highlight: '#FDE68A',
    radius: 26,
  },
  'swiss-poster': {
    id: 'swiss-poster',
    bg: '#F2EFE9',
    surface: '#FFFFFF',
    surfaceAlt: '#E6E1D6',
    ink: '#111111',
    muted: '#4B4B4B',
    border: '#111111',
    accent: '#E63946',
    accent2: '#F4B400',
    accentText: '#FFFFFF',
    highlight: '#111111',
    radius: 4,
  },
  'glass-deck': {
    id: 'glass-deck',
    bg: '#0B191C',
    surface: 'rgba(18, 39, 44, 0.88)',
    surfaceAlt: 'rgba(255, 255, 255, 0.12)',
    ink: '#F8F5EE',
    muted: '#A9C2C0',
    border: 'rgba(255, 255, 255, 0.22)',
    accent: '#2EC4B6',
    accent2: '#FF9F68',
    accentText: '#071417',
    highlight: 'rgba(46, 196, 182, 0.22)',
    radius: 38,
  },
};
