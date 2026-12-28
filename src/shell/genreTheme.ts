/**
 * Canonical Mid-Century Risograph & Editorial Print Color Signatures for ALL 20 PuzzleKinds
 * across Volume 1, Volume 2, and Volume 3.
 * All primary ink hues meet WCAG AA (>= 4.5:1) against warm cotton rag (#F7F3E9)
 * and paper-white (#FAF7F0) for joyful, color-coded magazine variety with zero blank defaults.
 */

import type { PuzzleKind } from '../contracts/puzzle';

/** Upcoming Sprint 3 anthology mechanics pre-wired in shell guides, themes, and mood filters (zero dead buttons until published!) */
export type Sprint3PuzzleKind =
  | 'clockwork-bridges'
  | 'gilded-calcudoku'
  | 'lantern-gallery'
  | 'cross-wordle'
  | 'letter-wheel'
  | 'clockwork-jumble';

export type ShellPuzzleKind = PuzzleKind | Sprint3PuzzleKind;

export type GenreIconKey =
  | 'grid'
  | 'magnifier'
  | 'pencil'
  | 'mosaic'
  | 'tiles'
  | 'compass'
  | 'quill'
  | 'chains'
  | 'speech'
  | 'clue'
  | 'twin'
  | 'eye'
  | 'numgrid'
  | 'crown'
  | 'cipher'
  | 'ladder'
  | 'maze'
  | 'bridges'
  | 'calcudoku'
  | 'lantern'
  | 'wheel'
  | 'jumble';

export interface GenreThemeMeta {
  /** Short editorial category stamp (e.g. WORD, ART HUNT, 4x4 GROUPS, MYSTERY GRID) */
  badge: string;
  /** Collectible seal motto printed inside the SOLVED! rubber stamp */
  sealMotto: string;
  /** Primary WCAG-AA risograph ink hex (>= 4.5:1 on #F7F3E9 & #FAF7F0) */
  primary: string;
  /** Secondary warm editorial accent hex */
  secondary: string;
  /** Miniature hand-inked SVG icon key */
  icon: GenreIconKey;
}

export const GENRE_THEMES: Record<PuzzleKind, GenreThemeMeta> = {
  'mini-crossword': {
    badge: 'WORD',
    sealMotto: 'WORD CRAFT',
    primary: '#1D4E89',
    secondary: '#DF9B35',
    icon: 'grid',
  },
  'classic-crossword': {
    badge: 'CROSSWORD',
    sealMotto: 'SUNDAY ACE',
    primary: '#173F6E',
    secondary: '#DF9B35',
    icon: 'grid',
  },
  'whats-wrong': {
    badge: 'ART HUNT',
    sealMotto: 'KEEN EYE',
    primary: '#C23B2B',
    secondary: '#DF8234',
    icon: 'magnifier',
  },
  'dot-to-dot': {
    badge: 'TRACE & COLOR',
    sealMotto: 'STUDIO ART',
    primary: '#266541',
    secondary: '#DF8234',
    icon: 'pencil',
  },
  coloring: {
    badge: 'COLORING',
    sealMotto: 'STUDIO ART',
    primary: '#266541',
    secondary: '#DF8234',
    icon: 'pencil',
  },
  nonogram: {
    badge: 'PICTURE LOGIC',
    sealMotto: 'PURE LOGIC',
    primary: '#1A6B6A',
    secondary: '#D4553B',
    icon: 'mosaic',
  },
  wordle: {
    badge: '5-LETTER',
    sealMotto: '5-LETTER ACE',
    primary: '#266541',
    secondary: '#D49A2A',
    icon: 'tiles',
  },
  'word-search': {
    badge: 'WORD HUNT',
    sealMotto: 'SHARP SCAN',
    primary: '#7A3B69',
    secondary: '#DF8234',
    icon: 'compass',
  },
  hangman: {
    badge: 'WORD RESCUE',
    sealMotto: 'QUICK WIT',
    primary: '#286699',
    secondary: '#C23B2B',
    icon: 'quill',
  },
  connections: {
    badge: '4×4 GROUPS',
    sealMotto: 'LINK MASTER',
    primary: '#3B3F8C',
    secondary: '#D49A2A',
    icon: 'chains',
  },
  rebus: {
    badge: 'PICTURE PUN',
    sealMotto: 'CLEVER EYE',
    primary: '#B44425',
    secondary: '#DF8234',
    icon: 'speech',
  },
  murdle: {
    badge: 'MYSTERY GRID',
    sealMotto: 'CASE CLOSED',
    primary: '#7C242B',
    secondary: '#C98E23',
    icon: 'clue',
  },
  'spot-the-difference': {
    badge: 'SPOT DIFFS',
    sealMotto: 'EAGLE EYE',
    primary: '#B02E34',
    secondary: '#286699',
    icon: 'twin',
  },
  'hidden-pictures': {
    badge: 'HIDDEN ART',
    sealMotto: 'FINDER PRO',
    primary: '#355E3B',
    secondary: '#D49A2A',
    icon: 'eye',
  },
  sudoku: {
    badge: '9×9 NUMBERS',
    sealMotto: 'NUMBER SAGE',
    primary: '#24536E',
    secondary: '#C23B2B',
    icon: 'numgrid',
  },
  queens: {
    badge: 'CROWN LOGIC',
    sealMotto: 'ROYAL CROWN',
    primary: '#64316B',
    secondary: '#D49A2A',
    icon: 'crown',
  },
  cryptogram: {
    badge: 'CIPHER QUOTE',
    sealMotto: 'CODEBREAKER',
    primary: '#5B4636',
    secondary: '#D49A2A',
    icon: 'cipher',
  },
  codeword: {
    badge: 'CODE GRID',
    sealMotto: 'DECODED',
    primary: '#2B5B6C',
    secondary: '#DF8234',
    icon: 'cipher',
  },
  'word-ladder': {
    badge: 'WORD LADDER',
    sealMotto: 'TOP RUNG',
    primary: '#8A4F24',
    secondary: '#266541',
    icon: 'ladder',
  },
  'maze-zip': {
    badge: 'INK PATH',
    sealMotto: 'PATHFINDER',
    primary: '#2F5D50',
    secondary: '#C23B2B',
    icon: 'maze',
  },
};

export const SPRINT3_GENRE_THEMES: Record<Sprint3PuzzleKind, GenreThemeMeta> = {
  'clockwork-bridges': {
    badge: 'BRIDGES',
    sealMotto: 'SPAN MASTER',
    primary: '#1E5B63',
    secondary: '#D49A2A',
    icon: 'bridges',
  },
  'gilded-calcudoku': {
    badge: 'MATH CAGES',
    sealMotto: 'CAGE SAGE',
    primary: '#734B16',
    secondary: '#1D4E89',
    icon: 'calcudoku',
  },
  'lantern-gallery': {
    badge: 'LIGHT UP',
    sealMotto: 'ILLUMINATED',
    primary: '#8B4513',
    secondary: '#F0B841',
    icon: 'lantern',
  },
  'cross-wordle': {
    badge: 'CROSS WORD',
    sealMotto: 'WORD WEAVER',
    primary: '#266541',
    secondary: '#D49A2A',
    icon: 'tiles',
  },
  'letter-wheel': {
    badge: 'LETTER WHEEL',
    sealMotto: 'PANGRAM ACE',
    primary: '#653C78',
    secondary: '#D49A2A',
    icon: 'wheel',
  },
  'clockwork-jumble': {
    badge: 'JUMBLE',
    sealMotto: 'UNSCRAMBLED',
    primary: '#9A3424',
    secondary: '#D49A2A',
    icon: 'jumble',
  },
};

export function getGenreTheme(kind: ShellPuzzleKind | string): GenreThemeMeta {
  if (kind in GENRE_THEMES) {
    return GENRE_THEMES[kind as PuzzleKind];
  }
  if (kind in SPRINT3_GENRE_THEMES) {
    return SPRINT3_GENRE_THEMES[kind as Sprint3PuzzleKind];
  }
  return GENRE_THEMES['mini-crossword'];
}
