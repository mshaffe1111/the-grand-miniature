import { sanitizeBoardTitle, sanitizeCrosswordAuthorNote } from './saveHygiene';
/**
 * Typed Issue No. 3 Replay Bank Adapter (`content/vol3/vol3-replay-bank.json`).
 * Powers zero-clutter post-round bonus board switchers across Vol. 3 (*Conservatory & Symphony*):
 *  - Mini Crossword (`+2` bonus 5x5 Minis -> 3 total)
 *  - Classic Crossword (`+1` bonus 7x7 Conservatory Encore -> 2 total)
 *  - Nonogram (`+2` bonus 8x8 Nonograms: Brass Horn & Violin -> 3 total)
 *  - Word Search (`+2` bonus 9x9 Conservatory searches -> 3 total)
 *  - Connections (`+2` Symphony & Conservatory boards -> 3 total)
 *  - Murdle (`+2` Conservatory deduction cases -> 3 total)
 *  - Rebus (`+2` Encore cards: Broken Record & Read Between the Lines)
 *  - Wordle (`+10` musical replay target words appended cleanly to entries & allowedGuesses)
 *
 * Non-Vol.3 puzzles gracefully return `[primary]` / `primary` untouched so zero
 * Vol. 1, Vol. 2, or isolated unit fixtures are altered.
 */

import vol3ReplayRaw from '../../../content/vol3/vol3-replay-bank.json';
import { isAnthologyVaultCode, stripAnthologyVaultTargets } from './vaultWordGuard';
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
  WordleData,
} from '../../contracts';

const VOL3_WORD_SEARCH_PALETTE = [
  '#267A4F',
  '#D99B26',
  '#1D5FA7',
  '#C23B2B',
  '#7A468E',
  '#1A8278',
  '#D46D2A',
  '#B84267',
] as const;

interface RawVol3Clue {
  number: number;
  answer: string;
  row: number;
  col: number;
  length: number;
  clue: string;
}

interface RawVol3Crossword {
  id: string;
  shortTitle: string;
  title: string;
  authorNote: string;
  rows: number;
  cols: number;
  grid: string[];
  clues: {
    across: RawVol3Clue[];
    down: RawVol3Clue[];
  };
}

interface RawVol3Connections {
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

interface RawVol3Nonogram {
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

interface RawVol3WordSearch {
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

interface RawVol3Murdle {
  id: string;
  shortTitle: string;
  title: string;
  setupBlurb: string;
  finalQuestion?: string;
  suspects: Array<{ id: string; name: string; role?: string; quote?: string; iconHint?: string }>;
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

interface RawVol3Rebus {
  id: string;
  displaySpec: {
    primitive: string;
    leftText?: string;
    rightText?: string;
    topText?: string;
    middleText?: string;
    bottomText?: string;
    accentHex?: string;
  };
  acceptedAnswers: string[];
  hint: string;
  revealNote: string;
}

interface RawVol3WordleTarget {
  id: string;
  word: string;
  hint?: string;
  revealNote: string;
}

function isVol3Id(id: string): boolean {
  return id.startsWith('v3-');
}

function makeVol3ShortLabel(fullName: string, kind: 'suspect' | 'item' | 'location'): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return fullName;
  if (kind === 'suspect') {
    const first = parts[0];
    if (/^(chef|dr\.?|mr\.?|ms\.?|sir|lady|baron|madame|maestro|inspector)$/i.test(first) && parts[1]) {
      return parts[1];
    }
    return first;
  }
  return parts[parts.length - 1];
}

function mapVol3Crossword(
  raw: RawVol3Crossword,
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

function mapVol3Connections(raw: RawVol3Connections): ConnectionsData {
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
    title: sanitizeBoardTitle(raw.title),
    subtitle: raw.subtitle,
    maxMistakes: raw.maxMistakes || 4,
    groups: groups as [ConnectionsGroup, ConnectionsGroup, ConnectionsGroup, ConnectionsGroup],
    initialOrder: [...raw.shuffledTiles],
  };
}

function mapVol3Nonogram(raw: RawVol3Nonogram): NonogramData {
  const revealPalette = ['#F7F3E9', '#B88928', '#5A3E10'];
  const revealColorGrid = raw.matrix.map((row, r) =>
    row.map((val, c) => (val === 0 ? 0 : (r + c) % 3 === 0 ? 2 : 1)),
  );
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

function mapVol3WordSearch(raw: RawVol3WordSearch): WordSearchData {
  const words: WordSearchWord[] = raw.placements.map((pl, idx) => ({
    word: pl.word.toUpperCase(),
    startRow: pl.start[0],
    startCol: pl.start[1],
    endRow: pl.end[0],
    endCol: pl.end[1],
    highlightHex: VOL3_WORD_SEARCH_PALETTE[idx % VOL3_WORD_SEARCH_PALETTE.length],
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
    grid: raw.grid.map((r) => r.toUpperCase()),
    words,
  };
}

function mapVol3Murdle(raw: RawVol3Murdle): MurdleData {
  const suspects: MurdleEntity[] = raw.suspects.map((s) => ({
    id: s.id,
    name: s.name,
    shortLabel: makeVol3ShortLabel(s.name, 'suspect'),
    blurb: s.quote ?? s.iconHint ?? s.role ?? s.name,
  }));
  const items: MurdleEntity[] = raw.items.map((it) => ({
    id: it.id,
    name: it.name,
    shortLabel: makeVol3ShortLabel(it.name, 'item'),
    blurb: it.name,
  }));
  const locations: MurdleEntity[] = raw.locations.map((loc) => ({
    id: loc.id,
    name: loc.name,
    shortLabel: makeVol3ShortLabel(loc.name, 'location'),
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

function mapVol3RebusItem(raw: RawVol3Rebus): RebusItem {
  const spec = raw.displaySpec;
  if (spec.primitive === 'SPLIT_CRACK') {
    return {
      id: raw.id,
      layoutType: 'split',
      primaryText: spec.leftText ?? 'REC',
      secondaryText: spec.rightText ?? 'ORD',
      accentHex: spec.accentHex ?? '#1C1B19',
      acceptedAnswers: [...raw.acceptedAnswers],
      hint: raw.hint,
      revealNote: raw.revealNote,
    };
  }
  return {
    id: raw.id,
    layoutType: 'inside',
    primaryText: spec.topText ?? 'LINES',
    secondaryText: spec.middleText ?? 'READ',
    accentHex: spec.accentHex ?? '#1C1B19',
    acceptedAnswers: [...raw.acceptedAnswers],
    hint: raw.hint,
    revealNote: raw.revealNote,
  };
}

export function getVol3MiniCrosswordReplayPool(primary: MiniCrosswordData): MiniCrosswordData[] {
  if (!isVol3Id(primary.id)) return [primary];
  if (primary.kind === 'mini-crossword') {
    const rawList = (vol3ReplayRaw.bonusMiniCrosswords ?? []) as unknown as RawVol3Crossword[];
    return [primary, ...rawList.map((r) => mapVol3Crossword(r, 'mini-crossword'))];
  }
  if (primary.kind === 'classic-crossword') {
    const rawList = (vol3ReplayRaw.bonusClassicCrosswords ?? []) as unknown as RawVol3Crossword[];
    return [primary, ...rawList.map((r) => mapVol3Crossword(r, 'classic-crossword'))];
  }
  return [primary];
}

export function getVol3ConnectionsReplayPool(primary: ConnectionsData): ConnectionsData[] {
  if (!isVol3Id(primary.id)) return [primary];
  const rawList = (vol3ReplayRaw.connectionsReplayBoards ?? []) as unknown as RawVol3Connections[];
  return [primary, ...rawList.map(mapVol3Connections)];
}

export function getVol3NonogramReplayPool(primary: NonogramData): NonogramData[] {
  if (!isVol3Id(primary.id)) return [primary];
  const rawList = (vol3ReplayRaw.nonogramReplayBoards ?? []) as unknown as RawVol3Nonogram[];
  return [primary, ...rawList.map(mapVol3Nonogram)];
}

export function getVol3WordSearchReplayPool(primary: WordSearchData): WordSearchData[] {
  if (!isVol3Id(primary.id)) return [primary];
  const rawList = (vol3ReplayRaw.wordSearchReplayBoards ?? []) as unknown as RawVol3WordSearch[];
  return [primary, ...rawList.map(mapVol3WordSearch)];
}

export function getVol3MurdleReplayPool(primary: MurdleData): MurdleData[] {
  if (!isVol3Id(primary.id)) return [primary];
  const rawList = (vol3ReplayRaw.murdleReplayCases ?? []) as unknown as RawVol3Murdle[];
  return [primary, ...rawList.map(mapVol3Murdle)];
}

const VOL3_REBUS_FALLBACK_BONUS: RebusItem = {
  id: 'v3-rb13-broken-heart',
  layoutType: 'split',
  primaryText: 'HE',
  secondaryText: 'ART',
  accentHex: '#1C1B19',
  acceptedAnswers: ['BROKEN HEART', 'A BROKEN HEART'],
  hint: 'A classic blues-ballad ache—notice the jagged crack right down the middle.',
  revealNote: 'Split right down the center—time for an upbeat brass encore!',
};

function normalizeRebusAnswerKey(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim();
}

export function getVol3RebusReplayPool(primary: RebusData): RebusData[] {
  if (!isVol3Id(primary.id)) return [primary];
  const rawList = (vol3ReplayRaw.rebusReplayPuzzles ?? []) as unknown as RawVol3Rebus[];
  if (rawList.length === 0) return [primary];

  // [P2-POLISH-V3P09-REBUS-DUPE-BONUS]: Deduplicate bonus cards against primary acceptedAnswers
  // so BONUS 1/2 never repeats primary Card 1 ("BROKEN RECORD"), keeping 2 genuinely unseen cards!
  const primaryAnswers = new Set<string>();
  for (const item of primary.items) {
    for (const ans of item.acceptedAnswers) {
      primaryAnswers.add(normalizeRebusAnswerKey(ans));
    }
  }
  const seenBonusAnswers = new Set<string>();
  const uniqueBonusItems: RebusItem[] = [];
  for (const raw of rawList) {
    const mapped = mapVol3RebusItem(raw);
    const keys = mapped.acceptedAnswers.map(normalizeRebusAnswerKey);
    if (keys.some((k) => primaryAnswers.has(k) || seenBonusAnswers.has(k))) continue;
    keys.forEach((k) => seenBonusAnswers.add(k));
    uniqueBonusItems.push(mapped);
  }
  if (uniqueBonusItems.length < 2) {
    const fallbackKeys = VOL3_REBUS_FALLBACK_BONUS.acceptedAnswers.map(normalizeRebusAnswerKey);
    if (!fallbackKeys.some((k) => primaryAnswers.has(k) || seenBonusAnswers.has(k))) {
      uniqueBonusItems.unshift(VOL3_REBUS_FALLBACK_BONUS);
    }
  }
  if (uniqueBonusItems.length === 0) return [primary];

  const bonusGallery: RebusData = {
    id: 'v3-p09b-rebus-conservatory-encore',
    kind: 'rebus',
    title: 'Conservatory Sight-Puns',
    subtitle: 'Two extra grayscale-crisp visual idioms from Issue No. 3.',
    items: uniqueBonusItems,
  };
  return [primary, bonusGallery];
}

export function getVol3WordleData(primary: WordleData): WordleData {
  if (!isVol3Id(primary.id)) return primary;
  const guardedPrimary = stripAnthologyVaultTargets(primary);
  const rawList = (vol3ReplayRaw.wordleReplayTargets ?? []) as unknown as RawVol3WordleTarget[];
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
      definition: t.revealNote,
    });
  }

  return {
    ...guardedPrimary,
    entries: [...guardedPrimary.entries, ...extraEntries],
    allowedGuesses: Array.from(allowedSet),
  };
}
