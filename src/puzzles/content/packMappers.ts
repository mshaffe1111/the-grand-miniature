import { sanitizeBoardTitle, sanitizeCrosswordAuthorNote } from '../shared/saveHygiene';
/**
 * Pure TypeScript Pack Mappers (`docs/SPRINT6_WAVE7_8_LAZY_BLUEPRINT.md`).
 *
 * ZERO JSON imports live in this file — it compiles cleanly into `puzzles-shared`
 * so all 13 Sprint 6 lazy chunks stay pure data + thin wrappers (< 95 kB each, +0 kB boot).
 */

import { isAnthologyVaultCode } from '../shared/vaultWordGuard';
import type {
  CalcudokuCage,
  ClockworkBridgesData,
  ClockworkIsland,
  ClockworkJumbleData,
  ClockworkSolutionBridge,
  CodewordData,
  ConnectionsData,
  ConnectionsGroup,
  CrosswordClue,
  CrossWordleClueEntry,
  CrossWordleData,
  CryptogramData,
  GildedCalcudokuData,
  HangmanEntry,
  JumbleWordItem,
  LanternGalleryData,
  LetterWheelHive,
  MazeZipData,
  MiniCrosswordData,
  MurdleData,
  MurdleEntity,
  NonogramData,
  QueensData,
  RebusData,
  RebusItem,
  SudokuData,
  WordLadderData,
  WordleEntry,
  WordSearchData,
  WordSearchWord,
} from '../../contracts';

const PACK_WS_PALETTE = [
  '#267A4F',
  '#D99B26',
  '#1D5FA7',
  '#C23B2B',
  '#7A468E',
  '#1A8278',
  '#D46D2A',
  '#B84267',
] as const;

type CryptogramEntry = CryptogramData['entries'][number];

interface RawCrosswordClue {
  number: number;
  answer: string;
  row: number;
  col: number;
  clue: string;
}

interface RawCrossword {
  id: string;
  title: string;
  authorNote?: string;
  rows: number;
  cols: number;
  grid: string[];
  clues: {
    across: RawCrosswordClue[];
    down: RawCrosswordClue[];
  };
}

interface RawWordSearch {
  id: string;
  shortTitle?: string;
  title: string;
  editorialIntro?: string;
  revealToast?: string;
  recommendedGridSize?: number;
  words: string[];
  adultClues?: Array<{ word: string; clue: string }>;
  grid: string[];
  placements: Array<{
    word: string;
    start: [number, number];
    end: [number, number];
  }>;
}

interface RawNonogram {
  id: string;
  title: string;
  revealTitle: string;
  revealToast?: string;
  subtitle?: string;
  rows: number;
  cols: number;
  matrix: number[][];
  rowClues: number[][];
  colClues: number[][];
}

interface RawMaze {
  id: string;
  title: string;
  subtitle?: string;
  rows: number;
  cols: number;
  start: { row: number; col: number };
  goal: { row: number; col: number };
  startLabel?: string;
  goalLabel?: string;
  walls: number[][];
  solutionPath: Array<[number, number]>;
  completionToast?: string;
  flavorNote?: string;
}

interface RawZip {
  id: string;
  title: string;
  subtitle?: string;
  rows: number;
  cols: number;
  waypoints: Array<{ number: number; r?: number; c?: number; row?: number; col?: number }>;
  solutionPath: Array<[number, number]>;
  completionToast?: string;
  flavorNote?: string;
}

interface RawCodeword {
  id: string;
  title: string;
  editorialIntro?: string;
  subtitle?: string;
  rows: number;
  cols: number;
  grid: string[];
  letterToCode: Record<string, number>;
  starterLetters: string[];
  completionToast?: string;
  flavorNote?: string;
}

interface RawLetterWheel {
  id: string;
  order?: number;
  title: string;
  center: string;
  outer: string[];
  featuredPangrams: string[];
  flavorNote?: string;
  validWords?: string[];
}

interface RawWordLadder {
  id: string;
  title: string;
  startWord: string;
  endWord: string;
  rungs: Array<{ word: string; clue: string }>;
  revealToast?: string;
}

interface RawCryptogram {
  id: string;
  plaintext: string;
  ciphertext: string;
  attribution: string;
  hint: string;
}

interface RawCrossWordle {
  id: string;
  order?: number;
  difficulty?: string;
  title: string;
  subtitle: string;
  rows: number;
  cols: number;
  screwCells: [number, number][];
  lockedAnchorCells?: [number, number][];
  parSwaps: number;
  minSwaps: number;
  startGrid: string[];
  initialFeedback?: string[];
  solutionGrid: string[];
  words: {
    across: CrossWordleClueEntry[];
    down: CrossWordleClueEntry[];
  };
  revealToast?: string;
}

interface RawJumble {
  id: string;
  order?: number;
  difficulty?: string;
  title: string;
  riddleSetup: string;
  punchlinePrompt: string;
  punchlineAnswer: string;
  punchlinePattern: number[];
  words: JumbleWordItem[];
  circledLetterBank: string;
  revealToast?: string;
}

interface RawConnections {
  id: string;
  title: string;
  subtitle: string;
  maxMistakes?: number;
  shuffledTiles: string[];
  categories: Array<{
    tier: number;
    colorHex: string;
    textHex: string;
    title: string;
    tiles?: string[];
    words?: string[];
    celebrationLine: string;
  }>;
}

interface RawMurdle {
  id: string;
  shortTitle: string;
  title: string;
  setupBlurb: string;
  finalQuestion?: string;
  suspects: Array<{ id: string; name: string; role?: string; bio?: string; quote?: string }>;
  items: Array<{ id: string; name: string }>;
  locations: Array<{ id: string; name: string }>;
  clues: Array<string | { index: number; text: string }>;
  solution: {
    culprit: string;
    item: string;
    location: string;
    assignments: Record<string, { item: string; location: string }>;
  };
  revealNote: string;
}

interface RawRebus {
  id: string;
  galleryIndex?: number;
  layout?: string;
  displaySpec: {
    layout?: string;
    left?: string;
    right?: string;
    top?: string;
    bottom?: string;
    outer?: string;
    inner?: string;
    leftOuter?: string;
    rightOuter?: string;
    text?: string;
    repeatCount?: number;
    accentHex?: string;
  };
  acceptedAnswers: string[];
  hint: string;
  revealNote: string;
}

interface RawHangman {
  id: string;
  category: string;
  phrase: string;
  hint: string;
  flavorNote: string;
}

interface RawWordle {
  id: string;
  word: string;
  flavorNote?: string;
  revealNote?: string;
}

interface RawBridges {
  id: string;
  order?: number;
  difficulty?: string;
  title: string;
  subtitle: string;
  rows: number;
  cols: number;
  islands: ClockworkIsland[];
  solutionBridges: ClockworkSolutionBridge[];
  revealToast?: string;
}

interface RawCalcudoku {
  id: string;
  order?: number;
  difficulty?: string;
  title: string;
  subtitle: string;
  size: number;
  cages: CalcudokuCage[];
  solution: number[][];
  revealToast?: string;
}

interface RawLantern {
  id: string;
  order?: number;
  difficulty?: string;
  title: string;
  subtitle: string;
  rows: number;
  cols: number;
  grid: string[];
  solutionLanterns: [number, number][];
  revealToast?: string;
}

interface RawSudoku {
  id: string;
  title: string;
  tierLabel?: string;
  shortTitle?: string;
  boxRows: number;
  boxCols: number;
  flavorNote?: string;
  puzzle: number[][];
  solution: number[][];
  completionToast?: string;
}

interface RawQueens {
  id: string;
  size: number;
  title: string;
  subtitle: string;
  flavorNote?: string;
  regionPalette: Array<{ regionId: number; tintHex: string }>;
  regions: number[][];
  solutionColsByRow: number[];
  completionToast?: string;
}

function makeShortLabel(fullName: string, kind: 'suspect' | 'item' | 'location'): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return fullName;
  if (kind === 'suspect') {
    const first = parts[0];
    if (
      /^(chef|dr\.?|doctor|mr\.?|ms\.?|sir|lady|baron|madame|maestro|inspector|conductor|duchess|professor|captain)$/i.test(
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

function pickStarterPlaintextLetters(plaintext: string): string[] {
  const freq = new Map<string, number>();
  for (const ch of plaintext.toUpperCase()) {
    if (/^[A-Z]$/.test(ch)) {
      freq.set(ch, (freq.get(ch) ?? 0) + 1);
    }
  }
  const ranked = Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([ch]) => ch);
  if (ranked.length >= 4) return [ranked[1], ranked[3]];
  return ranked.slice(0, 2);
}

export function mapPackCrosswords(
  rawList: unknown,
  kind: 'mini-crossword' | 'classic-crossword',
): MiniCrosswordData[] {
  const list = (Array.isArray(rawList) ? rawList : []) as RawCrossword[];
  return list.map((raw) => {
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
      authorNote: sanitizeCrosswordAuthorNote(raw.authorNote, kind),
      rows: raw.rows,
      cols: raw.cols,
      solutionGrid: [...raw.grid],
      clues,
    };
  });
}

export function mapPackWordSearches(rawList: unknown): WordSearchData[] {
  const list = (Array.isArray(rawList) ? rawList : []) as RawWordSearch[];
  return list.map((raw) => {
    const clueByWord = new Map<string, string>();
    for (const item of raw.adultClues ?? []) {
      const k = item.word.trim().toUpperCase();
      if (k && item.clue) clueByWord.set(k, item.clue);
    }
    const words: WordSearchWord[] = raw.placements.map((pl, idx) => {
      const up = pl.word.toUpperCase();
      const inlineClue = clueByWord.get(up);
      return {
        word: up,
        ...(inlineClue ? { clue: inlineClue } : {}),
        startRow: pl.start[0],
        startCol: pl.start[1],
        endRow: pl.end[0],
        endCol: pl.end[1],
        highlightHex: PACK_WS_PALETTE[idx % PACK_WS_PALETTE.length],
      };
    });
    return {
      id: raw.id,
      kind: 'word-search',
      title: sanitizeBoardTitle(raw.title),
      theme: raw.shortTitle ?? raw.title,
      editorialIntro: raw.editorialIntro ?? 'Sweep straight across, down, or diagonally to find each hidden word.',
      revealToast: raw.revealToast ?? 'Every hidden word circled!',
      rows: raw.grid.length,
      cols: raw.grid[0]?.length ?? raw.recommendedGridSize ?? 9,
      grid: raw.grid.map((row) => row.toUpperCase()),
      words,
    };
  });
}

export function extractPackWordSearchAdultClues(rawList: unknown): Record<string, string> {
  const list = (Array.isArray(rawList) ? rawList : []) as RawWordSearch[];
  const out: Record<string, string> = {};
  for (const board of list) {
    for (const item of board.adultClues ?? []) {
      const k = item.word.trim().toUpperCase();
      if (k && item.clue) out[k] = item.clue;
    }
  }
  return out;
}

export function mapPackNonograms(rawList: unknown): NonogramData[] {
  const list = (Array.isArray(rawList) ? rawList : []) as RawNonogram[];
  return list.map((raw) => {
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
      flavorNote: raw.revealToast ?? raw.subtitle ?? `Revealed ${raw.revealTitle}!`,
    };
  });
}

export function mapPackMazes(rawList: unknown): MazeZipData[] {
  const list = (Array.isArray(rawList) ? rawList : []) as RawMaze[];
  return list.map((raw) => ({
    id: raw.id,
    kind: 'maze-zip',
    title: sanitizeBoardTitle(raw.title),
    subtitle: raw.subtitle ?? 'Chart the winding corridor from start to finish.',
    mode: 'maze',
    rows: raw.rows,
    cols: raw.cols,
    walls: raw.walls.map((r) => [...r]),
    waypoints: [
      { number: 1, row: raw.start.row, col: raw.start.col },
      { number: 2, row: raw.goal.row, col: raw.goal.col },
    ],
    solutionPath: raw.solutionPath.map(([r, c]) => [r, c] as [number, number]),
    flavorNote: raw.completionToast ?? raw.flavorNote ?? 'Every winding corridor cleared!',
  }));
}

export function mapPackZips(rawList: unknown): MazeZipData[] {
  const list = (Array.isArray(rawList) ? rawList : []) as RawZip[];
  return list.map((raw) => ({
    id: raw.id,
    kind: 'maze-zip',
    title: sanitizeBoardTitle(raw.title),
    subtitle: raw.subtitle ?? 'Connect every numbered stop in one unbroken path.',
    mode: 'zip',
    rows: raw.rows,
    cols: raw.cols,
    waypoints: raw.waypoints.map((wp) => ({
      number: wp.number,
      row: wp.row ?? wp.r ?? 0,
      col: wp.col ?? wp.c ?? 0,
    })),
    solutionPath: raw.solutionPath.map(([r, c]) => [r, c] as [number, number]),
    flavorNote: raw.completionToast ?? raw.flavorNote ?? 'Unbroken Hamiltonian line complete!',
  }));
}

export function mapPackCodewords(
  rawList: unknown,
  fallbackSubtitle = 'Crack every numbered letter!',
): CodewordData[] {
  const list = (Array.isArray(rawList) ? rawList : []) as RawCodeword[];
  return list.map((raw) => ({
    id: raw.id,
    kind: 'codeword',
    title: sanitizeBoardTitle(raw.title),
    subtitle: raw.editorialIntro ?? raw.subtitle ?? fallbackSubtitle,
    rows: raw.rows,
    cols: raw.cols,
    solutionGrid: [...raw.grid],
    letterToCode: { ...raw.letterToCode },
    starterLetters: [...raw.starterLetters],
    flavorNote: raw.completionToast ?? raw.flavorNote ?? 'Every numbered letter cracked!',
  }));
}

export function mapPackLetterWheelHives(rawList: unknown): LetterWheelHive[] {
  const list = (Array.isArray(rawList) ? rawList : []) as RawLetterWheel[];
  return list.map((raw) => ({
    id: raw.id,
    order: raw.order,
    title: sanitizeBoardTitle(raw.title),
    center: raw.center.toUpperCase(),
    outer: raw.outer.map((ch) => ch.toUpperCase()),
    featuredPangrams: raw.featuredPangrams.map((w) => w.toUpperCase()),
    flavorNote: raw.flavorNote,
    validWords: raw.validWords?.map((w) => w.toUpperCase()),
  }));
}

export function mapPackWordLadders(
  rawList: unknown,
  baseAllowedWords: string[],
): WordLadderData[] {
  const list = (Array.isArray(rawList) ? rawList : []) as RawWordLadder[];
  const sharedAllowed = new Set<string>(
    baseAllowedWords.map((w) => w.trim().toUpperCase()).filter(Boolean),
  );
  const prepared = list.map((raw) => {
    const startUpper = raw.startWord.trim().toUpperCase();
    const endUpper = raw.endWord.trim().toUpperCase();
    sharedAllowed.add(startUpper);
    sharedAllowed.add(endUpper);
    const rungs = raw.rungs
      .filter((r, idx) => !(idx === 0 && r.word.trim().toUpperCase() === startUpper))
      .map((r) => {
        const up = r.word.trim().toUpperCase();
        sharedAllowed.add(up);
        return { word: up, clue: r.clue };
      });
    return { raw, startUpper, endUpper, rungs };
  });
  const allowedWords = Array.from(sharedAllowed);
  return prepared.map(({ raw, startUpper, endUpper, rungs }) => ({
    id: raw.id,
    kind: 'word-ladder',
    title: sanitizeBoardTitle(raw.title),
    subtitle: raw.revealToast ?? 'Change one letter per rung to climb from start to finish.',
    startWord: startUpper,
    endWord: endUpper,
    rungs,
    allowedWords,
  }));
}

export function mapPackCryptogramEntries(rawList: unknown): CryptogramEntry[] {
  const list = (Array.isArray(rawList) ? rawList : []) as RawCryptogram[];
  return list.map((raw) => ({
    id: raw.id,
    author: raw.attribution,
    plaintext: raw.plaintext.toUpperCase(),
    ciphertext: raw.ciphertext.toUpperCase(),
    starterLetters: pickStarterPlaintextLetters(raw.plaintext),
    hint: raw.hint,
  }));
}

export function mapPackCrossWordles(rawList: unknown): CrossWordleData[] {
  const list = (Array.isArray(rawList) ? rawList : []) as RawCrossWordle[];
  return list.map((raw) => ({
    id: raw.id,
    kind: 'cross-wordle',
    order: raw.order,
    difficulty: raw.difficulty,
    title: sanitizeBoardTitle(raw.title),
    subtitle: raw.subtitle,
    rows: raw.rows,
    cols: raw.cols,
    screwCells: raw.screwCells.map(([r, c]) => [r, c] as [number, number]),
    lockedAnchorCells: raw.lockedAnchorCells?.map(([r, c]) => [r, c] as [number, number]),
    parSwaps: raw.parSwaps,
    minSwaps: raw.minSwaps,
    startGrid: [...raw.startGrid],
    initialFeedback: raw.initialFeedback ? [...raw.initialFeedback] : undefined,
    solutionGrid: [...raw.solutionGrid],
    words: {
      across: raw.words.across.map((w) => ({ ...w, word: w.word.toUpperCase() })),
      down: raw.words.down.map((w) => ({ ...w, word: w.word.toUpperCase() })),
    },
    revealToast: raw.revealToast,
  }));
}

export function mapPackClockworkJumbles(rawList: unknown): ClockworkJumbleData[] {
  const list = (Array.isArray(rawList) ? rawList : []) as RawJumble[];
  return list.map((raw) => ({
    id: raw.id,
    kind: 'clockwork-jumble',
    order: raw.order,
    difficulty: raw.difficulty,
    title: sanitizeBoardTitle(raw.title),
    riddleSetup: raw.riddleSetup,
    punchlinePrompt: raw.punchlinePrompt,
    punchlineAnswer: raw.punchlineAnswer.toUpperCase(),
    punchlinePattern: [...raw.punchlinePattern],
    words: raw.words.map((w) => ({
      word: w.word.toUpperCase(),
      scrambled: w.scrambled.toUpperCase(),
      circledIndices: [...w.circledIndices],
    })),
    circledLetterBank: raw.circledLetterBank.toUpperCase(),
    revealToast: raw.revealToast,
  }));
}

export function mapPackConnections(rawList: unknown): ConnectionsData[] {
  const list = (Array.isArray(rawList) ? rawList : []) as RawConnections[];
  return list.map((raw) => {
    const groups = raw.categories.slice(0, 4).map((cat, idx): ConnectionsGroup => {
      const diff = Math.min(4, Math.max(1, cat.tier || idx + 1)) as 1 | 2 | 3 | 4;
      const src = cat.tiles ?? cat.words ?? [];
      const words = [
        src[0] ?? '',
        src[1] ?? '',
        src[2] ?? '',
        src[3] ?? '',
      ] as [string, string, string, string];
      return {
        id: `${raw.id}-g${diff}`,
        difficulty: diff,
        category: cat.title,
        explanation: cat.celebrationLine ?? '',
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
  });
}

export function mapPackMurdles(rawList: unknown): MurdleData[] {
  const list = (Array.isArray(rawList) ? rawList : []) as RawMurdle[];
  return list.map((raw) => {
    const suspects: MurdleEntity[] = raw.suspects.map((s) => ({
      id: s.id,
      name: s.name,
      shortLabel: makeShortLabel(s.name, 'suspect'),
      blurb: s.quote ?? s.bio ?? s.role ?? s.name,
    }));
    const items: MurdleEntity[] = raw.items.map((it) => ({
      id: it.id,
      name: it.name,
      shortLabel: makeShortLabel(it.name, 'item'),
      blurb: it.name,
    }));
    const locations: MurdleEntity[] = raw.locations.map((loc) => ({
      id: loc.id,
      name: loc.name,
      shortLabel: makeShortLabel(loc.name, 'location'),
      blurb: loc.name,
    }));
    const solution: Record<string, { itemId: string; locationId: string }> = {};
    for (const [sid, pair] of Object.entries(raw.solution.assignments)) {
      if (!pair) continue;
      solution[sid] = { itemId: pair.item, locationId: pair.location };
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
      clues: raw.clues.map((c) => (typeof c === 'string' ? c : c.text)),
      solution,
      culpritSuspectId: raw.solution.culprit,
      epilogue: raw.revealNote,
    };
  });
}

function mapPackRebusItem(raw: RawRebus): RebusItem {
  const spec = raw.displaySpec ?? {};
  const kind = (spec.layout ?? raw.layout ?? 'stack').toLowerCase();
  const accentHex = spec.accentHex ?? '#1C1B19';

  if (kind === 'split') {
    return {
      id: raw.id,
      layoutType: 'split',
      primaryText: spec.left ?? '',
      secondaryText: spec.right ?? '',
      accentHex,
      acceptedAnswers: [...raw.acceptedAnswers],
      hint: raw.hint,
      revealNote: raw.revealNote,
    };
  }
  if (kind === 'stack') {
    return {
      id: raw.id,
      layoutType: 'stack',
      primaryText: spec.top ?? '',
      secondaryText: spec.bottom ?? '',
      accentHex,
      acceptedAnswers: [...raw.acceptedAnswers],
      hint: raw.hint,
      revealNote: raw.revealNote,
    };
  }
  if (kind === 'inside') {
    const outerWord =
      spec.leftOuter || spec.rightOuter
        ? `${spec.leftOuter ?? ''} ${spec.rightOuter ?? ''}`.trim()
        : spec.outer ?? '';
    return {
      id: raw.id,
      layoutType: 'inside',
      primaryText: outerWord,
      secondaryText: spec.inner ?? '',
      accentHex,
      acceptedAnswers: [...raw.acceptedAnswers],
      hint: raw.hint,
      revealNote: raw.revealNote,
    };
  }
  if (kind === 'upside-down') {
    return {
      id: raw.id,
      layoutType: 'upside-down',
      primaryText: spec.text ?? '',
      accentHex,
      acceptedAnswers: [...raw.acceptedAnswers],
      hint: raw.hint,
      revealNote: raw.revealNote,
    };
  }
  if (kind === 'repeat') {
    const count = Math.max(2, Math.min(4, spec.repeatCount ?? 2));
    const token = spec.text ?? '';
    return {
      id: raw.id,
      layoutType: 'repeat',
      primaryText: Array.from({ length: count }, () => token).join(' '),
      accentHex,
      acceptedAnswers: [...raw.acceptedAnswers],
      hint: raw.hint,
      revealNote: raw.revealNote,
    };
  }
  return {
    id: raw.id,
    layoutType: 'stack',
    primaryText: spec.text ?? spec.top ?? '',
    secondaryText: spec.bottom,
    accentHex,
    acceptedAnswers: [...raw.acceptedAnswers],
    hint: raw.hint,
    revealNote: raw.revealNote,
  };
}

export function mapPackRebusGalleries(
  rawList: unknown,
  galleryIdPrefix: string,
  startGalleryNum: number,
  subtitle = 'Crisp grayscale visual idioms from The Grand Press vault.',
): RebusData[] {
  const list = (Array.isArray(rawList) ? rawList : []) as RawRebus[];
  if (list.length === 0) return [];
  const items = list.map(mapPackRebusItem);
  const galleries: RebusData[] = [];
  for (let i = 0; i < items.length; i += 5) {
    const slice = items.slice(i, i + 5);
    const gNum = Math.floor(i / 5) + 1;
    galleries.push({
      id: `${galleryIdPrefix}-rebus-gallery-${gNum}`,
      kind: 'rebus',
      title: `Grand Press Sight-Puns · Gallery ${startGalleryNum + gNum - 1}`,
      subtitle,
      items: slice,
    });
  }
  return galleries;
}

export function mapPackHangmanEntries(rawList: unknown): HangmanEntry[] {
  const list = (Array.isArray(rawList) ? rawList : []) as RawHangman[];
  return list
    .filter((raw) => !isAnthologyVaultCode(raw.phrase.trim().toUpperCase()))
    .map((raw) => ({
      id: raw.id,
      phrase: raw.phrase.toUpperCase(),
      category: raw.category,
      hint: raw.hint,
      flavorNote: raw.flavorNote,
    }));
}

export function mapPackWordleEntries(rawList: unknown): WordleEntry[] {
  const list = (Array.isArray(rawList) ? rawList : []) as RawWordle[];
  const seen = new Set<string>();
  const out: WordleEntry[] = [];
  for (const raw of list) {
    const up = raw.word.trim().toUpperCase();
    if (up.length !== 5 || isAnthologyVaultCode(up) || seen.has(up)) continue;
    seen.add(up);
    out.push({
      word: up,
      definition: raw.revealNote ?? raw.flavorNote ?? 'Crisp five-letter collector word.',
    });
  }
  return out;
}

export function mapPackClockworkBridges(rawList: unknown): ClockworkBridgesData[] {
  const list = (Array.isArray(rawList) ? rawList : []) as RawBridges[];
  return list.map((raw) => ({
    id: raw.id,
    kind: 'clockwork-bridges',
    order: raw.order,
    difficulty: raw.difficulty,
    title: sanitizeBoardTitle(raw.title),
    subtitle: raw.subtitle,
    rows: raw.rows,
    cols: raw.cols,
    islands: raw.islands.map((isl) => ({ ...isl })),
    solutionBridges: raw.solutionBridges.map((sb) => ({ ...sb })),
    revealToast: raw.revealToast,
  }));
}

export function mapPackGildedCalcudoku(rawList: unknown): GildedCalcudokuData[] {
  const list = (Array.isArray(rawList) ? rawList : []) as RawCalcudoku[];
  return list.map((raw) => ({
    id: raw.id,
    kind: 'gilded-calcudoku',
    order: raw.order,
    difficulty: raw.difficulty,
    title: sanitizeBoardTitle(raw.title),
    subtitle: raw.subtitle,
    size: raw.size,
    cages: raw.cages.map((c) => ({
      ...c,
      cells: c.cells.map(([r, col]) => [r, col] as [number, number]),
    })),
    solution: raw.solution.map((row) => [...row]),
    revealToast: raw.revealToast,
  }));
}

export function mapPackLanternGallery(rawList: unknown): LanternGalleryData[] {
  const list = (Array.isArray(rawList) ? rawList : []) as RawLantern[];
  return list.map((raw) => ({
    id: raw.id,
    kind: 'lantern-gallery',
    order: raw.order,
    difficulty: raw.difficulty,
    title: sanitizeBoardTitle(raw.title),
    subtitle: raw.subtitle,
    rows: raw.rows,
    cols: raw.cols,
    grid: [...raw.grid],
    solutionLanterns: raw.solutionLanterns.map(([r, c]) => [r, c] as [number, number]),
    revealToast: raw.revealToast,
  }));
}

export function mapPackSudokuBoards(rawList: unknown, size: 6 | 9): SudokuData[] {
  const list = (Array.isArray(rawList) ? rawList : []) as RawSudoku[];
  return list
    .filter((raw) => raw.solution.length === size)
    .map((raw) => ({
      id: raw.id,
      kind: 'sudoku',
      title: sanitizeBoardTitle(raw.title),
      subtitle: raw.tierLabel ?? raw.shortTitle ?? `${size}x${size} Sudoku`,
      size,
      boxRows: raw.boxRows,
      boxCols: raw.boxCols,
      givens: raw.puzzle.map((r) => [...r]),
      solution: raw.solution.map((r) => [...r]),
      flavorNote: raw.completionToast ?? raw.flavorNote ?? 'Every row, column, and box aligned!',
    }));
}

export function mapPackQueensBoards(
  rawList: unknown,
  size: 6 | 7,
  includeLargerThanSeven = false,
): QueensData[] {
  const list = (Array.isArray(rawList) ? rawList : []) as RawQueens[];
  return list
    .filter((raw) => (includeLargerThanSeven && size === 7 ? raw.size >= 7 : raw.size === size))
    .map((raw) => {
      const sortedPalette = [...raw.regionPalette].sort((a, b) => a.regionId - b.regionId);
      return {
        id: raw.id,
        kind: 'queens',
        title: sanitizeBoardTitle(raw.title),
        subtitle: raw.subtitle,
        size: raw.size,
        regions: raw.regions.map((r) => [...r]),
        regionHexes: sortedPalette.map((entry) => entry.tintHex),
        solutionCols: [...raw.solutionColsByRow],
        flavorNote: raw.completionToast ?? raw.flavorNote ?? 'Every royal chamber crowned clean!',
      };
    });
}

export function stripPackExtraKeys<T extends { id: string }>(rawList: unknown): T[] {
  const list = (Array.isArray(rawList) ? rawList : []) as Array<Record<string, unknown>>;
  return list.map((item) => {
    const { noSpoilerOnLoss: _ns, verification: _ver, ...rest } = item;
    return rest as unknown as T;
  });
}
