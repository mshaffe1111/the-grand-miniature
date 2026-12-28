import { sanitizeBoardTitle, sanitizeCrosswordAuthorNote } from './saveHygiene';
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
import megaPack3Raw from '../../../content/arcade/mega-puzzle-pack3.json';
import { isAnthologyVaultCode, stripAnthologyVaultTargets } from './vaultWordGuard';
import { getVol2ClassicCrosswordReplayPool } from './vol2ReplayBank';
import {
  getVol3ConnectionsReplayPool,
  getVol3MiniCrosswordReplayPool,
  getVol3MurdleReplayPool,
  getVol3NonogramReplayPool,
  getVol3RebusReplayPool,
  getVol3WordleData,
  getVol3WordSearchReplayPool,
} from './vol3ReplayBank';
import {
  getVol4ConnectionsReplayPool,
  getVol4HangmanReplayData,
  getVol4MiniCrosswordReplayPool,
  getVol4MurdleReplayPool,
  getVol4RebusReplayPool,
  getVol4WordleData,
} from './vol4ReplayBank';
import {
  getVol5ConnectionsReplayPool,
  getVol5HangmanReplayData,
  getVol5MiniCrosswordReplayPool,
  getVol5MurdleReplayPool,
  getVol5RebusReplayPool,
} from './vol5ReplayBank';
import {
  getVol6ConnectionsReplayPool,
  getVol6HangmanReplayData,
  getVol6MiniCrosswordReplayPool,
  getVol6MurdleReplayPool,
  getVol6RebusReplayPool,
} from './vol6ReplayBank';
import {
  getVol7ConnectionsReplayPool,
  getVol7HangmanReplayData,
  getVol7MiniCrosswordReplayPool,
  getVol7MurdleReplayPool,
  getVol7RebusReplayPool,
} from './vol7ReplayBank';
import {
  getVol8ConnectionsReplayPool,
  getVol8HangmanReplayData,
  getVol8MiniCrosswordReplayPool,
  getVol8MurdleReplayPool,
  getVol8RebusReplayPool,
} from './vol8ReplayBank';
import {
  getVol9ConnectionsReplayPool,
  getVol9HangmanReplayData,
  getVol9MiniCrosswordReplayPool,
  getVol9MurdleReplayPool,
  getVol9RebusReplayPool,
} from './vol9ReplayBank';
import {
  getVol10ConnectionsReplayPool,
  getVol10HangmanReplayData,
  getVol10MiniCrosswordReplayPool,
  getVol10MurdleReplayPool,
  getVol10RebusReplayPool,
} from './vol10ReplayBank';
import {
  getMegaPackConnectionsBoards,
  getMegaPackHangmanEntries,
  getMegaPackMiniCrosswords,
  getMegaPackMurdleCases,
  getMegaPackNonogramBoards,
  getMegaPackRebusGalleries,
  getMegaPackWordSearchBoards,
} from '../content/megaReplayBank';
import type {
  ConnectionsData,
  ConnectionsGroup,
  CrosswordClue,
  HangmanData,
  MiniCrosswordData,
  MurdleData,
  MurdleEntity,
  NonogramData,
  RebusData,
  RebusItem,
  WordleData,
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
    title: sanitizeBoardTitle(raw.title),
    authorNote: sanitizeCrosswordAuthorNote(raw.authorNote, raw.rows >= 7 ? 'classic-crossword' : 'mini-crossword'),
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
    title: sanitizeBoardTitle(raw.title),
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
    title: sanitizeBoardTitle(raw.title),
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
    title: sanitizeBoardTitle(raw.title),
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
    title: sanitizeBoardTitle(raw.title),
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
  if (primary.id.startsWith('v10-')) return getVol10MiniCrosswordReplayPool(primary);
  if (primary.id.startsWith('v9-')) return getVol9MiniCrosswordReplayPool(primary);
  if (primary.id.startsWith('v8-')) return getVol8MiniCrosswordReplayPool(primary);
  if (primary.id.startsWith('v7-')) return getVol7MiniCrosswordReplayPool(primary);
  if (primary.id.startsWith('v6-')) return getVol6MiniCrosswordReplayPool(primary);
  if (primary.id.startsWith('v5-')) return getVol5MiniCrosswordReplayPool(primary);
  if (primary.id.startsWith('v4-')) return getVol4MiniCrosswordReplayPool(primary);
  if (primary.id.startsWith('v3-')) {
    return getVol3MiniCrosswordReplayPool(primary);
  }
  if (primary.id.startsWith('v2-') && primary.kind === 'classic-crossword') {
    return getVol2ClassicCrosswordReplayPool(primary);
  }
  if (primary.kind === 'mini-crossword' && primary.id.startsWith('p01-mini-crossword')) {
    const rawList = (replayBankRaw.bonusMiniCrosswords ?? []) as RawBonusMini[];
    const seen = new Set<string>([primary.id]);
    const extras = [
      ...rawList.map((raw) => mapBonusCrossword(raw, 'mini-crossword')),
      ...getMegaPackMiniCrosswords(),
    ].filter((b) => !seen.has(b.id) && Boolean(seen.add(b.id)));
    return [primary, ...extras];
  }
  if (primary.kind === 'classic-crossword' && primary.id.startsWith('p11-classic-crossword')) {
    const vol1List = (replayBankRaw.bonusClassicCrosswords ?? []) as RawBonusMini[];
    const pack3List = (
      (megaPack3Raw as unknown as { classicCrosswordReplayBoards?: RawBonusMini[] })
        .classicCrosswordReplayBoards ?? []
    );
    const seen = new Set<string>([primary.id]);
    const extras = [...vol1List, ...pack3List]
      .filter((raw) => raw?.id && !seen.has(raw.id) && Boolean(seen.add(raw.id)))
      .map((raw) => mapBonusCrossword(raw, 'classic-crossword'));
    return [primary, ...extras];
  }
  return [primary];
}

export const getClassicCrosswordReplayPool = getMiniCrosswordReplayPool;

/**
 * Returns `[primary, ...vol1BonusConnections]` for Vol. 1 Page 8 (`p08-connections`),
 * Vols 3–10 replay boards for `v3-`..`v10-`, or `[primary]` cleanly for other fixtures.
 */
export function getConnectionsReplayPool(primary: ConnectionsData): ConnectionsData[] {
  if (primary.id.startsWith('v10-')) return getVol10ConnectionsReplayPool(primary);
  if (primary.id.startsWith('v9-')) return getVol9ConnectionsReplayPool(primary);
  if (primary.id.startsWith('v8-')) return getVol8ConnectionsReplayPool(primary);
  if (primary.id.startsWith('v7-')) return getVol7ConnectionsReplayPool(primary);
  if (primary.id.startsWith('v6-')) return getVol6ConnectionsReplayPool(primary);
  if (primary.id.startsWith('v5-')) return getVol5ConnectionsReplayPool(primary);
  if (primary.id.startsWith('v4-')) return getVol4ConnectionsReplayPool(primary);
  if (primary.id.startsWith('v3-')) {
    return getVol3ConnectionsReplayPool(primary);
  }
  if (!primary.id.startsWith('p08-connections')) {
    return [primary];
  }
  const rawList = (replayBankRaw.connectionsReplayBoards ?? []) as RawConnectionsBoard[];
  const seen = new Set<string>([primary.id]);
  const extras = [...rawList.map(mapBonusConnections), ...getMegaPackConnectionsBoards()].filter(
    (b) => !seen.has(b.id) && Boolean(seen.add(b.id)),
  );
  return [primary, ...extras];
}

/**
 * Returns `[primary, ...vol1BonusMurdleCases]` for Vol. 1 Page 10 (`p10-murdle`),
 * Vols 3–10 replay cases for `v3-`..`v10-`, or `[primary]` cleanly for other fixtures.
 */
export function getMurdleReplayPool(primary: MurdleData): MurdleData[] {
  if (primary.id.startsWith('v10-')) return getVol10MurdleReplayPool(primary);
  if (primary.id.startsWith('v9-')) return getVol9MurdleReplayPool(primary);
  if (primary.id.startsWith('v8-')) return getVol8MurdleReplayPool(primary);
  if (primary.id.startsWith('v7-')) return getVol7MurdleReplayPool(primary);
  if (primary.id.startsWith('v6-')) return getVol6MurdleReplayPool(primary);
  if (primary.id.startsWith('v5-')) return getVol5MurdleReplayPool(primary);
  if (primary.id.startsWith('v4-')) return getVol4MurdleReplayPool(primary);
  if (primary.id.startsWith('v3-')) {
    return getVol3MurdleReplayPool(primary);
  }
  if (!primary.id.startsWith('p10-murdle')) {
    return [primary];
  }
  const rawList = (replayBankRaw.murdleReplayCases ?? []) as unknown as RawMurdleCase[];
  const seen = new Set<string>([primary.id]);
  const extras = [...rawList.map(mapBonusMurdle), ...getMegaPackMurdleCases()].filter(
    (c) => !seen.has(c.id) && Boolean(seen.add(c.id)),
  );
  return [primary, ...extras];
}

/**
 * Returns `[primary (5 main cards), bonusEncore (+2 curio sight-puns)]` for Vol. 1 Page 9 (`p09-rebus`),
 * Vols 3–10 bonus galleries for `v3-`..`v10-`, or `[primary]` cleanly for other fixtures.
 */
export function getRebusReplayPool(primary: RebusData): RebusData[] {
  if (primary.id.startsWith('v10-')) return getVol10RebusReplayPool(primary);
  if (primary.id.startsWith('v9-')) return getVol9RebusReplayPool(primary);
  if (primary.id.startsWith('v8-')) return getVol8RebusReplayPool(primary);
  if (primary.id.startsWith('v7-')) return getVol7RebusReplayPool(primary);
  if (primary.id.startsWith('v6-')) return getVol6RebusReplayPool(primary);
  if (primary.id.startsWith('v5-')) return getVol5RebusReplayPool(primary);
  if (primary.id.startsWith('v4-')) return getVol4RebusReplayPool(primary);
  if (primary.id.startsWith('v3-')) {
    return getVol3RebusReplayPool(primary);
  }
  if (!primary.id.startsWith('p09-rebus')) {
    return [primary];
  }
  const rawList = (replayBankRaw.rebusReplayPuzzles ?? []) as unknown as RawRebusItem[];
  const megaGalleries = getMegaPackRebusGalleries();
  const pools: RebusData[] = [primary];
  if (rawList.length > 0) {
    pools.push({
      id: 'p09b-rebus-curio-encore',
      kind: 'rebus',
      title: 'Curio Cabinet Sight-Puns',
      subtitle: 'Two extra brass-framed visual idioms from the Royal Pocket Press.',
      items: rawList.map(mapBonusRebusItem),
    });
  }
  const seen = new Set<string>(pools.map((g) => g.id));
  for (const gal of megaGalleries) {
    if (!seen.has(gal.id)) {
      seen.add(gal.id);
      pools.push(gal);
    }
  }
  return pools;
}

/**
 * Unified Multi-Volume Hangman Replay Bank delegator (Vols 4–10 -> `vol4..vol10ReplayBank.ts`;
 * Vol. 1 (`p07-hangman`) & Vol. 3 (`v3-`) append curated Mega Pack #4 idioms deduped by id/phrase;
 * isolated unit fixtures return `primary` untouched).
 */
export function getHangmanReplayData(primary: HangmanData): HangmanData {
  if (primary.id.startsWith('v10-')) return getVol10HangmanReplayData(primary);
  if (primary.id.startsWith('v9-')) return getVol9HangmanReplayData(primary);
  if (primary.id.startsWith('v8-')) return getVol8HangmanReplayData(primary);
  if (primary.id.startsWith('v7-')) return getVol7HangmanReplayData(primary);
  if (primary.id.startsWith('v6-')) return getVol6HangmanReplayData(primary);
  if (primary.id.startsWith('v5-')) return getVol5HangmanReplayData(primary);
  if (primary.id.startsWith('v4-')) return getVol4HangmanReplayData(primary);
  if (primary.id.startsWith('v3-') || primary.id.startsWith('p07-hangman')) {
    const existingIds = new Set(primary.entries.map((e) => e.id));
    const existingPhrases = new Set(primary.entries.map((e) => e.phrase.toUpperCase()));
    const extras = getMegaPackHangmanEntries().filter(
      (e) => !existingIds.has(e.id) && !existingPhrases.has(e.phrase.toUpperCase()),
    );
    if (extras.length === 0) return primary;
    return { ...primary, entries: [...primary.entries, ...extras] };
  }
  return primary;
}

interface RawPack3WordleTarget {
  id?: string;
  word: string;
  flavorNote?: string;
  revealNote?: string;
}

/**
 * Unified Multi-Volume Wordle Replay Bank delegator + 10-Word Anthology Vault-Code Guard:
 *  - Strips ALL 10 anthology Back-Cover Vault codes from secret `entries` across every live
 *    volume while preserving them inside `allowedGuesses`.
 *  - Vol. 1 (`p05-wordle`): appends `+40` curated targets from `mega-puzzle-pack3.json` (vault-filtered).
 *  - Vol. 3 (`v3-`): delegates cleanly to `getVol3WordleData` (vault-filtered).
 */
export function getWordleReplayData(primary: WordleData): WordleData {
  if (primary.id.startsWith('v3-')) return getVol3WordleData(primary);
  if (primary.id.startsWith('v4-')) return getVol4WordleData(primary);
  const guardedPrimary = stripAnthologyVaultTargets(primary);
  if (!guardedPrimary.id.startsWith('p05-wordle')) return guardedPrimary;

  const rawList = (
    (megaPack3Raw as unknown as { wordleReplayTargets?: RawPack3WordleTarget[] })
      .wordleReplayTargets ?? []
  );
  if (rawList.length === 0) return guardedPrimary;

  const existingWords = new Set(guardedPrimary.entries.map((e) => e.word.trim().toUpperCase()));
  const allowedSet = new Set(guardedPrimary.allowedGuesses.map((w) => w.trim().toUpperCase()));
  const extraEntries: Array<{ word: string; definition: string }> = [];

  for (const t of rawList) {
    if (typeof t?.word !== 'string') continue;
    const up = t.word.trim().toUpperCase();
    if (up.length !== guardedPrimary.wordLength) continue;
    allowedSet.add(up);
    if (isAnthologyVaultCode(up) || existingWords.has(up)) continue;
    existingWords.add(up);
    extraEntries.push({
      word: up,
      definition: t.flavorNote ?? t.revealNote ?? 'Hand-picked Royal Pocket Press five-letter target.',
    });
  }

  return {
    ...guardedPrimary,
    entries: [...guardedPrimary.entries, ...extraEntries],
    allowedGuesses: Array.from(allowedSet),
  };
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
  const seen = new Set<string>([primary.id]);
  const extras = [...rawList.map(mapBonusNonogram), ...getMegaPackNonogramBoards()].filter(
    (b) => !seen.has(b.id) && Boolean(seen.add(b.id)),
  );
  return [primary, ...extras];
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
  const seen = new Set<string>([primary.id]);
  const extras = [...rawList.map(mapBonusWordSearch), ...getMegaPackWordSearchBoards()].filter(
    (b) => !seen.has(b.id) && Boolean(seen.add(b.id)),
  );
  return [primary, ...extras];
}
