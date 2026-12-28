/**
 * Sprint 4 Quantity Wave 4 — Mega Puzzle Packs #4 & #5 Replay Bank
 * (`content/arcade/mega-puzzle-pack4.json` + `content/arcade/mega-puzzle-pack5.json`).
 *
 * Pure logic boards from Pack #6 live in `./megaReplayBankPart2.ts` so every
 * bundle chunk stays comfortably under 500 kB.
 *
 * Exposes 80 verified word, deduction, visual-logic & arcade boards:
 *  - Pack #4 (48): Connections (+8), Murdles (+6 w/ explicit culprit pointers),
 *    Rebuses (+10 / 2 five-card galleries), 5x5 Mini Crosswords (+8), Hangmans (+16)
 *  - Pack #5 (32): Word Searches (+8 w/ adult clues), 8x8 Nonograms (+8),
 *    Brass Cross-Wordles (+8: `cw24-25..32`), Clockwork Jumbles (+8: `cj-25..32`)
 */

import megaPack4Raw from '../../../content/arcade/mega-puzzle-pack4.json';
import megaPack5Raw from '../../../content/arcade/mega-puzzle-pack5.json';
import type {
  ClockworkJumbleData,
  ConnectionsData,
  ConnectionsGroup,
  CrossWordleClueEntry,
  CrossWordleData,
  CrosswordClue,
  HangmanEntry,
  JumbleWordItem,
  MiniCrosswordData,
  MurdleData,
  MurdleEntity,
  NonogramData,
  RebusData,
  RebusItem,
  WordSearchData,
  WordSearchWord,
} from '../../contracts';

export {
  getMegaPackQueens6x6Boards,
  getMegaPackQueens7x7Boards,
  getMegaPackQueensBoards,
  getMegaPackSudoku6x6Boards,
  getMegaPackSudoku9x9Boards,
  getMegaPackSudokuBoards,
  getMegaPackZipBoards,
} from './megaReplayBankPart2';

const MEGA_WORD_SEARCH_PALETTE = [
  '#267A4F', // Press Emerald
  '#D99B26', // Burnished Gold
  '#1D5FA7', // Archival Sapphire
  '#C23B2B', // Escapement Ruby
  '#7A468E', // Royal Amethyst
  '#1A8278', // Peacock Teal
  '#D46D2A', // Copper Amber
  '#B84267', // Claret Rose
] as const;

interface RawMegaConnections {
  id: string;
  shortTitle: string;
  title: string;
  subtitle: string;
  maxMistakes: number;
  shuffledTiles: string[];
  categories: Array<{
    tier: number;
    colorHex: string;
    textHex: string;
    title: string;
    words: string[];
    celebrationLine: string;
  }>;
}

interface RawMegaMurdle {
  id: string;
  shortTitle: string;
  title: string;
  gridSize?: number;
  setupBlurb: string;
  finalQuestion?: string;
  suspects: Array<{ id: string; name: string; role?: string; bio?: string; quote?: string }>;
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

interface RawMegaRebus {
  id: string;
  displaySpec: {
    primitive: string;
    text?: string;
    word?: string;
    token?: string;
    count?: number;
    topText?: string;
    bottomText?: string;
    leftText?: string;
    rightText?: string;
    outerLeft?: string;
    inner?: string;
    outerRight?: string;
    accentHex?: string;
    innerHex?: string;
  };
  acceptedAnswers: string[];
  hint: string;
  revealNote: string;
}

interface RawMegaCrosswordClue {
  number: number;
  answer: string;
  row: number;
  col: number;
  length?: number;
  clue: string;
}

interface RawMegaMiniCrossword {
  id: string;
  shortTitle: string;
  title: string;
  authorNote: string;
  rows: number;
  cols: number;
  grid: string[];
  clues: {
    across: RawMegaCrosswordClue[];
    down: RawMegaCrosswordClue[];
  };
}

interface RawMegaHangman {
  id: string;
  category: string;
  phrase: string;
  hint: string;
  flavorNote: string;
}

interface RawMegaWordSearch {
  id: string;
  shortTitle: string;
  title: string;
  editorialIntro: string;
  revealToast: string;
  recommendedGridSize: number;
  words: string[];
  adultClues?: Array<{ word: string; clue: string }>;
  grid: string[];
  placements: Array<{
    word: string;
    start: [number, number];
    end: [number, number];
  }>;
}

interface RawMegaNonogram {
  id: string;
  shortTitle: string;
  title: string;
  subtitle?: string;
  revealTitle: string;
  revealToast?: string;
  flavorNote?: string;
  rows: number;
  cols: number;
  matrix: number[][];
  rowClues: number[][];
  colClues: number[][];
}

interface RawMegaCrossWordle {
  id: string;
  order?: number;
  difficulty?: string;
  title: string;
  subtitle: string;
  rows: number;
  cols: number;
  screwCells: number[][];
  lockedAnchorCells?: number[][];
  parSwaps: number;
  minSwaps: number;
  startGrid: string[];
  initialFeedback?: string[];
  solutionGrid: string[];
  words: {
    across: Array<{ row: number; word: string; clue: string }>;
    down: Array<{ col: number; word: string; clue: string }>;
  };
  revealToast?: string;
}

interface RawMegaClockworkJumble {
  id: string;
  order?: number;
  difficulty?: string;
  title: string;
  riddleSetup: string;
  punchlinePrompt: string;
  punchlineAnswer: string;
  punchlinePattern: number[];
  words: Array<{
    word: string;
    scrambled: string;
    circledIndices: number[];
  }>;
  circledLetterBank: string;
  revealToast?: string;
}

function makeShortEntityLabel(fullName: string, kind: 'suspect' | 'item' | 'location'): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return fullName;
  if (kind === 'suspect') {
    const first = parts[0];
    if (
      /^(chef|dr\.?|doctor|mr\.?|ms\.?|sir|lady|baron|madame|maestro|inspector|captain|chief)$/i.test(
        first,
      ) &&
      parts[1]
    ) {
      return parts[1];
    }
    return first;
  }
  return parts[parts.length - 1];
}

function mapPairList(pairs: number[][] | undefined): [number, number][] {
  if (!Array.isArray(pairs)) return [];
  return pairs
    .filter((p) => Array.isArray(p) && p.length >= 2)
    .map((p) => [Number(p[0]), Number(p[1])] as [number, number]);
}

function mapMegaConnections(raw: RawMegaConnections): ConnectionsData {
  const groups = raw.categories.slice(0, 4).map((cat, idx): ConnectionsGroup => {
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
    groups: groups as [ConnectionsGroup, ConnectionsGroup, ConnectionsGroup, ConnectionsGroup],
    initialOrder: [...raw.shuffledTiles],
  };
}

function mapMegaMurdle(raw: RawMegaMurdle): MurdleData {
  const suspects: MurdleEntity[] = raw.suspects.map((s) => ({
    id: s.id,
    name: s.name,
    shortLabel: makeShortEntityLabel(s.name, 'suspect'),
    blurb: s.quote ?? s.bio ?? s.role ?? s.name,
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
    solution[suspectId] = { itemId: pair.item, locationId: pair.location };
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

function mapMegaRebusItem(raw: RawMegaRebus): RebusItem {
  const spec = raw.displaySpec;
  const accentHex = spec.accentHex ?? spec.innerHex ?? '#1D4E89';

  switch (spec.primitive) {
    case 'STACKED_OVER':
      return {
        id: raw.id,
        layoutType: 'stack',
        primaryText: spec.topText ?? 'TRY 2',
        secondaryText: spec.bottomText ?? 'STAND',
        accentHex,
        acceptedAnswers: [...raw.acceptedAnswers],
        hint: raw.hint,
        revealNote: raw.revealNote,
      };
    case 'NESTED_WORD': {
      const outer = `${(spec.outerLeft ?? 'PO').trim()}|${(spec.outerRight ?? 'D').trim()}`;
      return {
        id: raw.id,
        layoutType: 'inside',
        primaryText: outer,
        secondaryText: (spec.inner ?? 'P P').trim().toUpperCase(),
        accentHex,
        acceptedAnswers: [...raw.acceptedAnswers],
        hint: raw.hint,
        revealNote: raw.revealNote,
      };
    }
    case 'REPEATED_ROW': {
      const count = Math.max(2, Math.min(12, spec.count ?? 7));
      const token = (spec.token ?? 'C').trim().toUpperCase();
      return {
        id: raw.id,
        layoutType: 'repeat',
        primaryText: token,
        secondaryText: `row:${count}`,
        accentHex,
        acceptedAnswers: [...raw.acceptedAnswers],
        hint: raw.hint,
        revealNote: raw.revealNote,
      };
    }
    case 'SIDE_BY_SIDE':
      return {
        id: raw.id,
        layoutType: 'repeat',
        primaryText: (spec.leftText ?? 'SIDE').trim().toUpperCase(),
        secondaryText: `beside:${(spec.rightText ?? 'SIDE').trim().toUpperCase()}`,
        accentHex,
        acceptedAnswers: [...raw.acceptedAnswers],
        hint: raw.hint,
        revealNote: raw.revealNote,
      };
    case 'WORD_PLUS_BLANK':
      return {
        id: raw.id,
        layoutType: 'repeat',
        primaryText: (spec.word ?? 'POINT').trim().toUpperCase(),
        secondaryText: 'blank',
        accentHex,
        acceptedAnswers: [...raw.acceptedAnswers],
        hint: raw.hint,
        revealNote: raw.revealNote,
      };
    case 'OUTSIDE_BOX':
      return {
        id: raw.id,
        layoutType: 'repeat',
        primaryText: (spec.word ?? 'STAND').trim().toUpperCase(),
        secondaryText: 'outside-box',
        accentHex,
        acceptedAnswers: [...raw.acceptedAnswers],
        hint: raw.hint,
        revealNote: raw.revealNote,
      };
    case 'VERTICAL_ASCEND':
      return {
        id: raw.id,
        layoutType: 'repeat',
        primaryText: (spec.word ?? 'MIXED').trim().toUpperCase(),
        secondaryText: 'ascend',
        accentHex,
        acceptedAnswers: [...raw.acceptedAnswers],
        hint: raw.hint,
        revealNote: raw.revealNote,
      };
    case 'TOP_ALIGNED':
      return {
        id: raw.id,
        layoutType: 'stack',
        primaryText: (spec.word ?? 'BANANA').trim().toUpperCase(),
        secondaryText: '·  ·  ·',
        accentHex,
        acceptedAnswers: [...raw.acceptedAnswers],
        hint: raw.hint,
        revealNote: raw.revealNote,
      };
    case 'GIANT_FONT':
      return {
        id: raw.id,
        layoutType: 'repeat',
        primaryText: (spec.word ?? 'TIME').trim().toUpperCase(),
        secondaryText: 'giant',
        accentHex,
        acceptedAnswers: [...raw.acceptedAnswers],
        hint: raw.hint,
        revealNote: raw.revealNote,
      };
    case 'MISSPELLED_WORD':
    default:
      return {
        id: raw.id,
        layoutType: 'repeat',
        primaryText: (spec.text ?? spec.word ?? 'SPELING').trim().toUpperCase(),
        secondaryText: 'misspelled',
        accentHex,
        acceptedAnswers: [...raw.acceptedAnswers],
        hint: raw.hint,
        revealNote: raw.revealNote,
      };
  }
}

function mapMegaMiniCrossword(raw: RawMegaMiniCrossword): MiniCrosswordData {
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
    kind: 'mini-crossword',
    title: raw.title,
    authorNote: raw.authorNote,
    rows: raw.rows,
    cols: raw.cols,
    solutionGrid: [...raw.grid],
    clues,
  };
}

function mapMegaHangmanEntry(raw: RawMegaHangman): HangmanEntry {
  return {
    id: raw.id,
    phrase: raw.phrase.toUpperCase(),
    category: raw.category,
    hint: raw.hint,
    flavorNote: raw.flavorNote,
  };
}

function mapMegaWordSearch(raw: RawMegaWordSearch): WordSearchData {
  const words: WordSearchWord[] = raw.placements.map((pl, idx) => ({
    word: pl.word.toUpperCase(),
    startRow: pl.start[0],
    startCol: pl.start[1],
    endRow: pl.end[0],
    endCol: pl.end[1],
    highlightHex: MEGA_WORD_SEARCH_PALETTE[idx % MEGA_WORD_SEARCH_PALETTE.length],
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

function mapMegaNonogram(raw: RawMegaNonogram): NonogramData {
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
    flavorNote: raw.revealToast ?? raw.flavorNote ?? `${raw.revealTitle} revealed cleanly!`,
  };
}

function mapMegaCrossWordle(raw: RawMegaCrossWordle): CrossWordleData {
  const across: CrossWordleClueEntry[] = raw.words.across.map((w) => ({
    row: w.row,
    word: w.word.toUpperCase(),
    clue: w.clue,
  }));
  const down: CrossWordleClueEntry[] = raw.words.down.map((w) => ({
    col: w.col,
    word: w.word.toUpperCase(),
    clue: w.clue,
  }));
  return {
    id: raw.id,
    kind: 'cross-wordle',
    order: raw.order,
    difficulty: raw.difficulty,
    title: raw.title,
    subtitle: raw.subtitle,
    rows: raw.rows,
    cols: raw.cols,
    screwCells: mapPairList(raw.screwCells),
    lockedAnchorCells: raw.lockedAnchorCells ? mapPairList(raw.lockedAnchorCells) : undefined,
    parSwaps: raw.parSwaps,
    minSwaps: raw.minSwaps,
    startGrid: raw.startGrid.map((r) => r.toUpperCase()),
    initialFeedback: raw.initialFeedback ? [...raw.initialFeedback] : undefined,
    solutionGrid: raw.solutionGrid.map((r) => r.toUpperCase()),
    words: { across, down },
    revealToast: raw.revealToast,
  };
}

function mapMegaClockworkJumble(raw: RawMegaClockworkJumble): ClockworkJumbleData {
  const words: JumbleWordItem[] = raw.words.map((w) => ({
    word: w.word.toUpperCase(),
    scrambled: w.scrambled.toUpperCase(),
    circledIndices: [...w.circledIndices],
  }));
  return {
    id: raw.id,
    kind: 'clockwork-jumble',
    order: raw.order,
    difficulty: raw.difficulty,
    title: raw.title,
    riddleSetup: raw.riddleSetup,
    punchlinePrompt: raw.punchlinePrompt,
    punchlineAnswer: raw.punchlineAnswer.toUpperCase(),
    punchlinePattern: [...raw.punchlinePattern],
    words,
    circledLetterBank: raw.circledLetterBank.toUpperCase(),
    revealToast: raw.revealToast,
  };
}

export function getMegaPackConnectionsBoards(): ConnectionsData[] {
  const rawList = (megaPack4Raw.connectionsReplayBoards ?? []) as unknown as RawMegaConnections[];
  return rawList.map(mapMegaConnections);
}

export function getMegaPackMurdleCases(): MurdleData[] {
  const rawList = (megaPack4Raw.murdleReplayCases ?? []) as unknown as RawMegaMurdle[];
  return rawList.map(mapMegaMurdle);
}

export function getMegaPackRebusItems(): RebusItem[] {
  const rawList = (megaPack4Raw.rebusReplayPuzzles ?? []) as unknown as RawMegaRebus[];
  return rawList.map(mapMegaRebusItem);
}

export function getMegaPackRebusGalleries(): RebusData[] {
  const all = getMegaPackRebusItems();
  if (all.length === 0) return [];
  const firstHalf = all.slice(0, 5);
  const secondHalf = all.slice(5);
  const galleries: RebusData[] = [
    {
      id: 'mega-rebus-encore-1',
      kind: 'rebus',
      title: 'Grand Press Encore Sight-Puns I',
      subtitle: 'Five grayscale-crisp visual idioms from Mega Pack #4.',
      items: firstHalf,
    },
  ];
  if (secondHalf.length > 0) {
    galleries.push({
      id: 'mega-rebus-encore-2',
      kind: 'rebus',
      title: 'Grand Press Encore Sight-Puns II',
      subtitle: 'Five more grayscale-crisp visual idioms from Mega Pack #4.',
      items: secondHalf,
    });
  }
  return galleries;
}

export function getMegaPackMiniCrosswords(): MiniCrosswordData[] {
  const rawList = (megaPack4Raw.bonusMiniCrosswords ?? []) as unknown as RawMegaMiniCrossword[];
  return rawList.map(mapMegaMiniCrossword);
}

export function getMegaPackHangmanEntries(): HangmanEntry[] {
  const rawList = (megaPack4Raw.hangmanReplayRounds ?? []) as unknown as RawMegaHangman[];
  return rawList.map(mapMegaHangmanEntry);
}

export function getMegaPackWordSearchBoards(): WordSearchData[] {
  const rawList = (megaPack5Raw.wordSearchReplayBoards ?? []) as unknown as RawMegaWordSearch[];
  return rawList.map(mapMegaWordSearch);
}

export function getMegaPackWordSearchAdultClues(boardId: string): Record<string, string> {
  const rawList = (megaPack5Raw.wordSearchReplayBoards ?? []) as unknown as RawMegaWordSearch[];
  const found = rawList.find((b) => b.id === boardId);
  if (!found?.adultClues) return {};
  const map: Record<string, string> = {};
  for (const entry of found.adultClues) {
    map[entry.word.toUpperCase()] = entry.clue;
  }
  return map;
}

export function getMegaPackNonogramBoards(): NonogramData[] {
  const rawList = (megaPack5Raw.nonogramReplayBoards ?? []) as unknown as RawMegaNonogram[];
  return rawList.map(mapMegaNonogram);
}

export function getMegaPackCrossWordleBoards(): CrossWordleData[] {
  const rawList = (megaPack5Raw.bonusCrossWordleBoards ?? []) as unknown as RawMegaCrossWordle[];
  return rawList.map(mapMegaCrossWordle);
}

export function getMegaPackClockworkJumbleBoards(): ClockworkJumbleData[] {
  const rawList = (megaPack5Raw.bonusClockworkJumbleBoards ??
    []) as unknown as RawMegaClockworkJumble[];
  return rawList.map(mapMegaClockworkJumble);
}
