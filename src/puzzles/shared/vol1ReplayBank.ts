/**
 * Typed Issue No. 1 Replay Bank Adapter (`content/vol1/vol1-replay-bank.json`).
 * Powers zero-clutter post-round bonus board switchers across Vol. 1:
 *  - Mini Crossword (`+4` bonus 5x5 Minis -> 5 total on Page 1)
 *  - Nonogram (`+2` bonus 8x8 Nonograms -> 3 total on Page 4)
 *  - Word Search (`+2` bonus 9x9 Word Searches -> 3 total on Page 6)
 *  - Connections (`+2` brass-watch & pocket-press boards -> 3 total on Page 8)
 *  - Rebus (`+2` bonus curio sight-puns -> Bonus Encore Gallery on Page 9)
 *  - Murdle (`+2` proven-unique micro-cases -> 3 total on Page 10)
 *  - Classic Crossword (`+1` bonus 7x7 Standing Encores -> 2 total on Page 11)
 *
 * Non-Vol.1 puzzles gracefully return a 1-item pool (`[primary]`) so zero unrelated pages or unit fixtures are altered.
 */

import replayBankRaw from '../../../content/vol1/vol1-replay-bank.json';
import { getVol2ClassicCrosswordReplayPool } from './vol2ReplayBank';
import {
  getVol3ConnectionsReplayPool,
  getVol3MiniCrosswordReplayPool,
  getVol3MurdleReplayPool,
  getVol3NonogramReplayPool,
  getVol3RebusReplayPool,
  getVol3WordSearchReplayPool,
} from './vol3ReplayBank';
import type {
  ConnectionsData,
  ConnectionsGroup,
  CrosswordClue,
  MiniCrosswordData,
  MurdleData,
  MurdleEntity,
  NonogramData,
  RebusData,
  RebusItem,
  WordSearchData,
  WordSearchWord,
} from '../../contracts';

const JEWEL_WORD_SEARCH_CYCLE = [
  '#267A4F', // Press Emerald
  '#D99B26', // Burnished Gold
  '#1D5FA7', // Archival Sapphire
  '#C23B2B', // Escapement Ruby
  '#7A468E', // Royal Amethyst
  '#1A8278', // Peacock Teal
  '#D46D2A', // Copper Amber
  '#B84267', // Claret Rose
] as const;

interface RawBonusClue {
  number: number;
  answer: string;
  row: number;
  col: number;
  length: number;
  clue: string;
}

interface RawBonusMini {
  id: string;
  shortTitle: string;
  title: string;
  authorNote: string;
  rows: number;
  cols: number;
  grid: string[];
  clues: {
    across: RawBonusClue[];
    down: RawBonusClue[];
  };
}

interface RawConnectionsCategory {
  tier: number;
  colorHex: string;
  textHex: string;
  title: string;
  words: string[];
  celebrationLine: string;
}

interface RawConnectionsBoard {
  id: string;
  shortTitle: string;
  title: string;
  subtitle: string;
  maxMistakes: number;
  shuffledTiles: string[];
  categories: RawConnectionsCategory[];
}

interface RawMurdleCase {
  id: string;
  shortTitle: string;
  title: string;
  setupBlurb: string;
  finalQuestion?: string;
  suspects: Array<{ id: string; name: string; role: string; quote: string }>;
  items: Array<{ id: string; name: string }>;
  locations: Array<{ id: string; name: string }>;
  clues: Array<{ index: number; text: string }>;
  solution: {
    culprit: string;
    item: string;
    location: string;
    assignments: Record<string, { item: string; location: string }>;
  };
  revealNote: string;
}

interface RawRebusItem {
  id: string;
  order: number;
  layoutCue: string;
  displaySpec: {
    primitive: string;
    items?: string[];
    highlightedIndex?: number;
    mutedHex?: string;
    accentHex?: string;
    outerLeft?: string;
    inner?: string;
    outerRight?: string;
    outerHex?: string;
    innerHex?: string;
  };
  acceptedAnswers: string[];
  hint: string;
  lateralNudge?: string;
  revealNote: string;
}

interface RawNonogramBoard {
  id: string;
  shortTitle: string;
  title: string;
  subtitle: string;
  revealTitle: string;
  flavorNote: string;
  rows: number;
  cols: number;
  matrix: number[][];
  rowClues: number[][];
  colClues: number[][];
}

interface RawWordSearchBoard {
  id: string;
  shortTitle: string;
  title: string;
  editorialIntro: string;
  revealToast: string;
  recommendedGridSize: number;
  words: string[];
  grid: string[];
  placements: Array<{
    word: string;
    start: [number, number];
    end: [number, number];
  }>;
}

function makeShortEntityLabel(fullName: string, kind: 'suspect' | 'item' | 'location'): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return fullName;
  if (kind === 'suspect') {
    // Prefer given name unless prefixed by title like "Chef Barnaby"
    const first = parts[0];
    if (/^(chef|dr\.?|mr\.?|ms\.?|sir|lady|inspector)$/i.test(first) && parts[1]) {
      return parts[1];
    }
    return first;
  }
  // For items & locations, the final noun is crispest on compact 360px Murdle headers
  // (e.g. "Silver Tweezers" -> "Tweezers", "Escapement Belfry" -> "Belfry")
  return parts[parts.length - 1];
}

function mapBonusCrossword(
  raw: RawBonusMini,
  kind: 'mini-crossword' | 'classic-crossword',
): MiniCrosswordData {
  const clues: CrosswordClue[] = [
    ...raw.clues.across.map((c) => ({
      number: c.number,
      direction: 'across' as const,
      clue: c.clue,
      answer: c.answer.toUpperCase(),
      row: c.row,
      col: c.col,
    })),
    ...raw.clues.down.map((c) => ({
      number: c.number,
      direction: 'down' as const,
      clue: c.clue,
      answer: c.answer.toUpperCase(),
      row: c.row,
      col: c.col,
    })),
  ];

  return {
    id: raw.id,
    kind,
    title: raw.title,
    authorNote: raw.authorNote,
    rows: raw.rows,
    cols: raw.cols,
    solutionGrid: [...raw.grid],
    clues,
  };
}

function mapBonusConnections(raw: RawConnectionsBoard): ConnectionsData {
  const mappedGroups = raw.categories.slice(0, 4).map((cat, idx): ConnectionsGroup => {
    const diff = Math.min(4, Math.max(1, cat.tier || idx + 1)) as 1 | 2 | 3 | 4;
    const words = [
      cat.words[0] ?? '',
      cat.words[1] ?? '',
      cat.words[2] ?? '',
      cat.words[3] ?? '',
    ] as [string, string, string, string];
    return {
      id: `${raw.id}-g${diff}`,
      difficulty: diff,
      category: cat.title,
      explanation: cat.celebrationLine,
      bandHex: cat.colorHex,
      textHex: cat.textHex,
      words,
    };
  });

  return {
    id: raw.id,
    kind: 'connections',
    title: raw.title,
    subtitle: raw.subtitle,
    maxMistakes: raw.maxMistakes || 4,
    groups: mappedGroups as [ConnectionsGroup, ConnectionsGroup, ConnectionsGroup, ConnectionsGroup],
    initialOrder: [...raw.shuffledTiles],
  };
}

function mapBonusMurdle(raw: RawMurdleCase): MurdleData {
  const suspects: MurdleEntity[] = raw.suspects.map((s) => ({
    id: s.id,
    name: s.name,
    shortLabel: makeShortEntityLabel(s.name, 'suspect'),
    blurb: s.quote,
  }));
  const items: MurdleEntity[] = raw.items.map((it) => ({
    id: it.id,
    name: it.name,
    shortLabel: makeShortEntityLabel(it.name, 'item'),
    blurb: it.name,
  }));
  const locations: MurdleEntity[] = raw.locations.map((loc) => ({
    id: loc.id,
    name: loc.name,
    shortLabel: makeShortEntityLabel(loc.name, 'location'),
    blurb: loc.name,
  }));

  const solution: Record<string, { itemId: string; locationId: string }> = {};
  for (const [suspectId, pair] of Object.entries(raw.solution.assignments)) {
    if (!pair) continue;
    solution[suspectId] = {
      itemId: pair.item,
      locationId: pair.location,
    };
  }

  const caseNumMatch = raw.shortTitle.match(/#?\d+/);
  const caseNumber = caseNumMatch ? `CASE ${caseNumMatch[0]}` : raw.shortTitle.toUpperCase();

  return {
    id: raw.id,
    kind: 'murdle',
    title: raw.title,
    caseNumber,
    intro: raw.finalQuestion ? `${raw.setupBlurb} ${raw.finalQuestion}` : raw.setupBlurb,
    suspects,
    items,
    locations,
    clues: raw.clues.map((c) => c.text),
    solution,
    culpritSuspectId: raw.solution.culprit,
    epilogue: raw.revealNote,
  };
}

function mapBonusRebusItem(raw: RawRebusItem): RebusItem {
  const spec = raw.displaySpec;
  if (spec.primitive === 'ORDINAL_HIGHLIGHT') {
    const words = spec.items ?? ['HAND', 'HAND'];
    return {
      id: raw.id,
      layoutType: 'repeat',
      primaryText: words[0] ?? 'HAND',
      secondaryText: words[1] ?? words[0] ?? 'HAND',
      accentHex: spec.accentHex || '#C23B2B',
      acceptedAnswers: [...raw.acceptedAnswers],
      hint: raw.hint,
      revealNote: raw.revealNote,
    };
  }
  if (spec.primitive === 'NESTED_WORD') {
    const outer = `${spec.outerLeft ?? 'U'}${spec.outerRight ?? 'S'}`;
    return {
      id: raw.id,
      layoutType: 'inside',
      primaryText: outer,
      secondaryText: spec.inner ?? 'JUST',
      accentHex: spec.innerHex || '#C23B2B',
      acceptedAnswers: [...raw.acceptedAnswers],
      hint: raw.hint,
      revealNote: raw.revealNote,
    };
  }
  return {
    id: raw.id,
    layoutType: 'stack',
    primaryText: raw.acceptedAnswers[0] ?? raw.id,
    accentHex: spec.accentHex || '#C23B2B',
    acceptedAnswers: [...raw.acceptedAnswers],
    hint: raw.hint,
    revealNote: raw.revealNote,
  };
}

function mapBonusNonogram(raw: RawNonogramBoard): NonogramData {
  // Custom collector-edition jewel reveal palette for each bonus plate
  let revealPalette: string[] | undefined;
  let revealColorGrid: number[][] | undefined;

  if (raw.id === 'nono02-loupe') {
    // 0: Burnished Brass rim, 1: Sapphire lens glint, 2: Dark Walnut handle
    revealPalette = ['#C9A045', '#1D5FA7', '#5E3824'];
    revealColorGrid = raw.matrix.map((row, r) =>
      row.map((val, c) => {
        if (val !== 1) return 0;
        if (r === 2 && c === 2) return 1; // Crystal lens sparkle
        if (r >= 6 || (r === 5 && c >= 5)) return 2; // Turned walnut handle
        return 0; // Burnished antique brass bezel
      }),
    );
  } else if (raw.id === 'nono03-tophat') {
    // 0: Silk Charcoal Crown, 1: Ruby Escapement Ribbon, 2: Antique Brass Band Clasp
    revealPalette = ['#232730', '#B8293D', '#C9A045'];
    revealColorGrid = raw.matrix.map((row, r) =>
      row.map((val, c) => {
        if (val !== 1) return 0;
        if (r === 5) return c === 3 || c === 4 ? 2 : 1; // Ruby ribbon + brass buckle
        if (r === 4) return 1; // Ruby silk band edges
        return 0; // Brushed silk obsidian top hat
      }),
    );
  }

  return {
    id: raw.id,
    kind: 'nonogram',
    title: raw.title,
    revealTitle: raw.revealTitle,
    rows: raw.rows,
    cols: raw.cols,
    rowClues: raw.rowClues.map((r) => [...r]),
    colClues: raw.colClues.map((c) => [...c]),
    solution: raw.matrix.map((r) => [...r]),
    revealPalette,
    revealColorGrid,
    flavorNote: raw.flavorNote,
  };
}

function mapBonusWordSearch(raw: RawWordSearchBoard): WordSearchData {
  const words: WordSearchWord[] = raw.placements.map((pl, idx) => ({
    word: pl.word.toUpperCase(),
    startRow: pl.start[0],
    startCol: pl.start[1],
    endRow: pl.end[0],
    endCol: pl.end[1],
    highlightHex: JEWEL_WORD_SEARCH_CYCLE[idx % JEWEL_WORD_SEARCH_CYCLE.length],
  }));

  return {
    id: raw.id,
    kind: 'word-search',
    title: raw.title,
    theme: raw.shortTitle,
    editorialIntro: raw.editorialIntro,
    revealToast: raw.revealToast,
    rows: raw.grid.length,
    cols: raw.grid[0]?.length ?? raw.recommendedGridSize,
    grid: raw.grid.map((row) => row.toUpperCase()),
    words,
  };
}

/**
 * Returns `[primary, ...vol1BonusMinis]` for Vol. 1 Page 1 (`p01-mini-crossword`),
 * `[primary, ...vol1BonusClassics]` for Vol. 1 Page 11 (`p11-classic-crossword`),
 * or `[primary]` cleanly for custom test fixtures.
 */
export function getMiniCrosswordReplayPool(primary: MiniCrosswordData): MiniCrosswordData[] {
  if (primary.id.startsWith('v3-')) {
    return getVol3MiniCrosswordReplayPool(primary);
  }
  if (primary.id.startsWith('v2-') && primary.kind === 'classic-crossword') {
    return getVol2ClassicCrosswordReplayPool(primary);
  }
  if (primary.kind === 'mini-crossword' && primary.id.startsWith('p01-mini-crossword')) {
    const rawList = (replayBankRaw.bonusMiniCrosswords ?? []) as RawBonusMini[];
    return [primary, ...rawList.map((raw) => mapBonusCrossword(raw, 'mini-crossword'))];
  }
  if (primary.kind === 'classic-crossword' && primary.id.startsWith('p11-classic-crossword')) {
    const rawList = (replayBankRaw.bonusClassicCrosswords ?? []) as RawBonusMini[];
    return [primary, ...rawList.map((raw) => mapBonusCrossword(raw, 'classic-crossword'))];
  }
  return [primary];
}

/**
 * Returns `[primary, ...vol1BonusConnections]` for Vol. 1 Page 8 (`p08-connections`),
 * Vol. 3 Conservatory boards for `v3-`, or `[primary]` cleanly for other fixtures.
 */
export function getConnectionsReplayPool(primary: ConnectionsData): ConnectionsData[] {
  if (primary.id.startsWith('v3-')) {
    return getVol3ConnectionsReplayPool(primary);
  }
  if (!primary.id.startsWith('p08-connections')) {
    return [primary];
  }
  const rawList = (replayBankRaw.connectionsReplayBoards ?? []) as RawConnectionsBoard[];
  return [primary, ...rawList.map(mapBonusConnections)];
}

/**
 * Returns `[primary, ...vol1BonusMurdleCases]` for Vol. 1 Page 10 (`p10-murdle`),
 * Vol. 3 Conservatory cases for `v3-`, or `[primary]` cleanly for other fixtures.
 */
export function getMurdleReplayPool(primary: MurdleData): MurdleData[] {
  if (primary.id.startsWith('v3-')) {
    return getVol3MurdleReplayPool(primary);
  }
  if (!primary.id.startsWith('p10-murdle')) {
    return [primary];
  }
  const rawList = (replayBankRaw.murdleReplayCases ?? []) as unknown as RawMurdleCase[];
  return [primary, ...rawList.map(mapBonusMurdle)];
}

/**
 * Returns `[primary (5 main cards), bonusEncore (+2 curio sight-puns)]` for Vol. 1 Page 9 (`p09-rebus`),
 * Vol. 3 Conservatory bonus cards for `v3-`, or `[primary]` cleanly for other fixtures.
 */
export function getRebusReplayPool(primary: RebusData): RebusData[] {
  if (primary.id.startsWith('v3-')) {
    return getVol3RebusReplayPool(primary);
  }
  if (!primary.id.startsWith('p09-rebus')) {
    return [primary];
  }
  const rawList = (replayBankRaw.rebusReplayPuzzles ?? []) as unknown as RawRebusItem[];
  if (rawList.length === 0) return [primary];
  const bonusGallery: RebusData = {
    id: 'p09b-rebus-curio-encore',
    kind: 'rebus',
    title: 'Curio Cabinet Bonus Sight-Puns',
    subtitle: 'Two extra brass-framed visual idioms from the Royal Pocket Press.',
    items: rawList.map(mapBonusRebusItem),
  };
  return [primary, bonusGallery];
}

/**
 * Returns `[primary, nono02-loupe, nono03-tophat]` for Vol. 1 Page 4 (`p04-nonogram`),
 * Vol. 3 Conservatory Nonograms for `v3-`, or `[primary]` cleanly for other fixtures.
 */
export function getNonogramReplayPool(primary: NonogramData): NonogramData[] {
  if (primary.id.startsWith('v3-')) {
    return getVol3NonogramReplayPool(primary);
  }
  if (!primary.id.startsWith('p04-nonogram')) {
    return [primary];
  }
  const rawList = (replayBankRaw.nonogramReplayBoards ?? []) as unknown as RawNonogramBoard[];
  return [primary, ...rawList.map(mapBonusNonogram)];
}

/**
 * Returns `[primary, ws02-vaudeville, ws03-stained-glass]` for Vol. 1 Page 6 (`p06-word-search`),
 * Vol. 3 Conservatory Word Searches for `v3-`, or `[primary]` cleanly for other fixtures.
 */
export function getWordSearchReplayPool(primary: WordSearchData): WordSearchData[] {
  if (primary.id.startsWith('v3-')) {
    return getVol3WordSearchReplayPool(primary);
  }
  if (!primary.id.startsWith('p06-word-search')) {
    return [primary];
  }
  const rawList = (replayBankRaw.wordSearchReplayBoards ?? []) as unknown as RawWordSearchBoard[];
  return [primary, ...rawList.map(mapBonusWordSearch)];
}
