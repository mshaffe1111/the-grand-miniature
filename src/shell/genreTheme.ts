/**
 * Canonical Mid-Century Risograph & Editorial Print Color Signatures for ALL 35 PuzzleKinds
 * across the Grand Miniature Anthology & Brass Arcade.
 * All primary ink hues meet WCAG AA (>= 4.5:1) against warm cotton rag (#F7F3E9)
 * and paper-white (#FAF7F0) for joyful, color-coded magazine variety with zero blank defaults.
 */

import type { PuzzleKind } from '../contracts/puzzle';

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
  | 'jumble'
  | 'filigree'
  | 'thread'
  | 'kakuro'
  | 'tents'
  | 'skyscrapers'
  | 'starlight'
  | 'tectonic'
  | 'hitori'
  | 'nurikabe';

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

const CLASSIC_GENRE_THEMES: Record<string, GenreThemeMeta> = {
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
    badge: 'SUDOKU',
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
  'letter-wheel': {
    badge: 'LETTER WHEEL',
    sealMotto: 'PANGRAM ACE',
    primary: '#653C78',
    secondary: '#D49A2A',
    icon: 'wheel',
  },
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
  'clockwork-jumble': {
    badge: 'JUMBLE',
    sealMotto: 'UNSCRAMBLED',
    primary: '#9A3424',
    secondary: '#D49A2A',
    icon: 'jumble',
  },
  'brass-filigree': {
    badge: 'FILIGREE',
    sealMotto: 'LOOPED',
    primary: '#8F5E1E',
    secondary: '#1B6B6E',
    icon: 'filigree',
  },
  'golden-thread': {
    badge: 'STRANDS',
    sealMotto: 'WOVEN',
    primary: '#1B6B6E',
    secondary: '#D49A2A',
    icon: 'thread',
  },
  'brass-kakuro': {
    badge: 'KAKURO',
    sealMotto: 'BALANCED',
    primary: '#1D4E89',
    secondary: '#D49A2A',
    icon: 'kakuro',
  },
  'lantern-tents': {
    badge: 'TENTS',
    sealMotto: 'PITCHED',
    primary: '#266541',
    secondary: '#F0B841',
    icon: 'tents',
  },
  'clockwork-skyscrapers': {
    badge: 'SKYSCRAPERS',
    sealMotto: 'TOWERED',
    primary: '#1D4E89',
    secondary: '#D49A2A',
    icon: 'skyscrapers',
  },
  'starlight-battle': {
    badge: 'STAR BATTLE',
    sealMotto: 'STARRED',
    primary: '#653C78',
    secondary: '#F0B841',
    icon: 'starlight',
  },
  'clockwork-tectonic': {
    badge: 'TECTONIC',
    sealMotto: 'CHAMBERED',
    primary: '#C23B2B',
    secondary: '#1B6B6E',
    icon: 'tectonic',
  },
  'brass-hitori': {
    badge: 'HITORI',
    sealMotto: 'ETCHED',
    primary: '#8F5E1E',
    secondary: '#5B4636',
    icon: 'hitori',
  },
  'brass-nurikabe': {
    badge: 'NURIKABE',
    sealMotto: 'STREAMED',
    primary: '#1B6B6E',
    secondary: '#D49A2A',
    icon: 'nurikabe',
  },
};

const ORIGINAL_GENRE_THEMES: Record<string, GenreThemeMeta> = {
  'leap-spell': {
    badge: 'ONLY HERE',
    sealMotto: 'WORD VAULT',
    primary: '#1D4E89',
    secondary: '#D49A2A',
    icon: 'quill',
  },
  'ortho-twins': {
    badge: 'ONLY HERE',
    sealMotto: 'IN SYNC',
    primary: '#653C78',
    secondary: '#D49A2A',
    icon: 'compass',
  },
  'bit-cascade': {
    badge: 'ONLY HERE',
    sealMotto: 'LIT CLEAN',
    primary: '#1B6B6E',
    secondary: '#D49A2A',
    icon: 'lantern',
  },
  'brass-tension': {
    badge: 'ONLY HERE',
    sealMotto: 'BALANCED',
    primary: '#8F5E1E',
    secondary: '#C23B2B',
    icon: 'numgrid',
  },
  'stride-sort': {
    badge: 'ONLY HERE',
    sealMotto: 'SORTED',
    primary: '#9A3424',
    secondary: '#D49A2A',
    icon: 'ladder',
  },
  'self-count': {
    badge: 'ONLY HERE',
    sealMotto: 'EXACT COUNT',
    primary: '#24536E',
    secondary: '#D49A2A',
    icon: 'calcudoku',
  },
  'twin-press': {
    badge: 'ONLY HERE',
    sealMotto: 'PROOF MATCH',
    primary: '#7C242B',
    secondary: '#D49A2A',
    icon: 'mosaic',
  },
  'sum-twin': {
    badge: 'ONLY HERE',
    sealMotto: 'SUM BALANCED',
    primary: '#266541',
    secondary: '#D49A2A',
    icon: 'tiles',
  },
};

export const GENRE_THEMES: Record<PuzzleKind, GenreThemeMeta> = {
  ...CLASSIC_GENRE_THEMES,
  ...ORIGINAL_GENRE_THEMES,
} as Record<PuzzleKind, GenreThemeMeta>;

export function getGenreTheme(kind: PuzzleKind | string): GenreThemeMeta {
  if (kind in ORIGINAL_GENRE_THEMES) {
    return ORIGINAL_GENRE_THEMES[String(kind)]!;
  }
  if (kind in GENRE_THEMES) {
    return GENRE_THEMES[kind as PuzzleKind];
  }
  return GENRE_THEMES['mini-crossword'];
}
