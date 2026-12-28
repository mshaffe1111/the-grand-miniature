import { sanitizeBoardTitle, sanitizeCrosswordAuthorNote } from './saveHygiene';
/**
 * Typed Issue No. 2 Replay Bank Adapter (`content/vol2/vol2-replay-bank.json`).
 * Powers zero-clutter post-solve bonus board switchers across Vol. 2:
 *  - Sudoku 6x6 (`+3` bonus 6x6 boards -> 4 total on Vol. 2 Page 3)
 *  - Sudoku 9x9 (`+2` bonus 9x9 boards -> 3 total on Vol. 2 Page 4)
 *  - Queens 6x6 (`+3` bonus 6x6 boards -> 4 total on Vol. 2 Page 5)
 *  - Queens 7x7 (`+2` bonus 7x7 boards -> 3 total on Vol. 2 Page 5b)
 *  - Cryptogram (`+3` nautical quotes -> 8 total quotes on Vol. 2 Page 6)
 *  - Codeword (multi-board `boards` packs + future Vol. 2 Codeword bank entries)
 *  - Word Ladder (`+3` 4-letter harbor ladders -> 4 total on Vol. 2 Page 8)
 *  - Maze / Zip (`+2` Hamiltonian Zip routes -> 3 total on Vol. 2 Page 10b)
 *  - Classic Crossword 7x7 (`+2` harbor 7x7 boards)
 *
 * Non-Vol.2 puzzles gracefully return a 1-item pool (`[primary]`) so zero
 * unrelated pages or isolated unit fixtures are altered.
 */

import vol2ReplayRaw from '../../../content/vol2/vol2-replay-bank.json';
import newerGamesExpansionRaw from '../../../content/arcade/newer-games-expansion-pack.json';
import newerGamesExpansion2Raw from '../../../content/arcade/newer-games-expansion-pack2.json';
import megaPack3Raw from '../../../content/arcade/mega-puzzle-pack3.json';
import {
  getMegaPackQueensBoards,
  getMegaPackSudokuBoards,
  getMegaPackZipBoards,
} from '../content/megaReplayBankPart2';
import type {
  CodewordData,
  CrosswordClue,
  CryptogramData,
  MazeZipData,
  MiniCrosswordData,
  QueensData,
  SudokuData,
  WordLadderData,
} from '../../contracts';

interface RawVol2Sudoku {
  id: string;
  title: string;
  tierLabel?: string;
  shortTitle?: string;
  boxRows: number;
  boxCols: number;
  puzzle: number[][];
  solution: number[][];
  completionToast?: string;
}

interface RawVol2Queens {
  id: string;
  size: number;
  title: string;
  subtitle: string;
  regionPalette: Array<{ regionId: number; tintHex: string }>;
  regions: number[][];
  solutionColsByRow: number[];
  completionToast?: string;
}

interface RawVol2Cryptogram {
  id: string;
  plaintext: string;
  ciphertext: string;
  attribution: string;
  hint: string;
}

interface RawVol2WordLadder {
  id: string;
  title: string;
  startWord: string;
  endWord?: string;
  targetWord?: string;
  rungs: Array<{ word: string; clue: string }>;
  revealToast?: string;
}

interface RawVol2Zip {
  id: string;
  title: string;
  subtitle: string;
  rows: number;
  cols: number;
  waypoints: Array<{ number: number; r: number; c: number }>;
  solutionPath: Array<[number, number]>;
  completionToast?: string;
}

interface RawVol2ClassicClue {
  number: number;
  answer: string;
  row: number;
  col: number;
  clue: string;
}

interface RawVol2ClassicCrossword {
  id: string;
  title: string;
  authorNote: string;
  rows: number;
  cols: number;
  grid: string[];
  clues: {
    across: RawVol2ClassicClue[];
    down: RawVol2ClassicClue[];
  };
}

function isVol2Id(id: string): boolean {
  return id.startsWith('v2-');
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

export function getVol2SudokuReplayPool(primary: SudokuData): SudokuData[] {
  if (!isVol2Id(primary.id)) return [primary];
  const rawList: RawVol2Sudoku[] =
    primary.size === 6
      ? ((vol2ReplayRaw.sudoku6x6ReplayBoards ?? []) as unknown as RawVol2Sudoku[])
      : primary.size === 9
        ? ((vol2ReplayRaw.sudoku9x9ReplayBoards ?? []) as unknown as RawVol2Sudoku[])
        : [];
  if (rawList.length === 0) return [primary];

  const mapped: SudokuData[] = rawList.map((raw) => ({
    id: raw.id,
    kind: 'sudoku',
    title: sanitizeBoardTitle(raw.title),
    subtitle: raw.tierLabel ?? primary.subtitle,
    size: primary.size,
    boxRows: raw.boxRows,
    boxCols: raw.boxCols,
    givens: raw.puzzle.map((r) => [...r]),
    solution: raw.solution.map((r) => [...r]),
    flavorNote: raw.completionToast ?? primary.flavorNote,
  }));

  const megaMapped =
    primary.size === 6 || primary.size === 9 ? getMegaPackSudokuBoards(primary.size) : [];
  const seen = new Set<string>([primary.id]);
  return [primary, ...[...mapped, ...megaMapped].filter((b) => !seen.has(b.id) && seen.add(b.id))];
}

export function getVol2QueensReplayPool(primary: QueensData): QueensData[] {
  if (!isVol2Id(primary.id)) return [primary];
  const rawList: RawVol2Queens[] =
    primary.size === 6
      ? ((vol2ReplayRaw.queens6x6ReplayBoards ?? []) as unknown as RawVol2Queens[])
      : primary.size === 7
        ? ((vol2ReplayRaw.queens7x7ReplayBoards ?? []) as unknown as RawVol2Queens[])
        : [];
  if (rawList.length === 0) return [primary];

  const mapped: QueensData[] = rawList.map((raw) => {
    const sortedPalette = [...raw.regionPalette].sort((a, b) => a.regionId - b.regionId);
    return {
      id: raw.id,
      kind: 'queens',
      title: sanitizeBoardTitle(raw.title),
      subtitle: raw.subtitle,
      size: raw.size,
      regions: raw.regions.map((r) => [...r]),
      regionHexes: sortedPalette.map((p) => p.tintHex),
      solutionCols: [...raw.solutionColsByRow],
      flavorNote: raw.completionToast ?? primary.flavorNote,
    };
  });

  const megaMapped =
    primary.size === 6 || primary.size === 7 ? getMegaPackQueensBoards(primary.size) : [];
  const seen = new Set<string>([primary.id]);
  return [primary, ...[...mapped, ...megaMapped].filter((b) => !seen.has(b.id) && seen.add(b.id))];
}

export function getVol2CryptogramData(primary: CryptogramData): CryptogramData {
  if (!isVol2Id(primary.id)) return primary;
  const vol2List = (vol2ReplayRaw.cryptogramReplayPuzzles ?? []) as unknown as RawVol2Cryptogram[];
  const expansionList = (newerGamesExpansionRaw.cryptogramReplayPuzzles ?? []) as unknown as RawVol2Cryptogram[];
  const expansion2List = (newerGamesExpansion2Raw.cryptogramReplayPuzzles ?? []) as unknown as RawVol2Cryptogram[];
  const rawList = [...vol2List, ...expansionList, ...expansion2List];
  if (rawList.length === 0) return primary;

  const existingIds = new Set(primary.entries.map((e) => e.id));
  const seenIds = new Set(existingIds);
  const extraEntries = rawList
    .filter((raw) => {
      if (!raw?.id || seenIds.has(raw.id)) return false;
      seenIds.add(raw.id);
      return true;
    })
    .map((raw) => ({
      id: raw.id,
      author: raw.attribution,
      plaintext: raw.plaintext.toUpperCase(),
      ciphertext: raw.ciphertext.toUpperCase(),
      starterLetters: pickStarterPlaintextLetters(raw.plaintext),
      hint: raw.hint,
    }));

  if (extraEntries.length === 0) return primary;
  return {
    ...primary,
    entries: [...primary.entries, ...extraEntries],
  };
}

export function getVol2WordLadderReplayPool(primary: WordLadderData): WordLadderData[] {
  if (!isVol2Id(primary.id)) return [primary];
  const vol2List = (vol2ReplayRaw.wordLadderReplayPuzzles ?? []) as unknown as RawVol2WordLadder[];
  const expansionList = (newerGamesExpansionRaw.wordLadderReplayPuzzles ?? []) as unknown as RawVol2WordLadder[];
  const expansion2List = (newerGamesExpansion2Raw.wordLadderReplayPuzzles ?? []) as unknown as RawVol2WordLadder[];
  const rawList = [...vol2List, ...expansionList, ...expansion2List];
  if (rawList.length === 0) return [primary];

  // Build unified uppercase dictionary containing primary.allowedWords PLUS every
  // ladder's startWord, endWord/targetWord, and rungs ([S4-WL-DICT-01] prevents
  // valid expansion rung words like BASK/BALE/BIND/BENT from missing the 2,415-word base dict).
  const sharedAllowed = new Set<string>(
    primary.allowedWords.map((w) => w.trim().toUpperCase()).filter(Boolean),
  );
  const primaryStart = primary.startWord.trim().toUpperCase();
  const primaryEnd = primary.endWord.trim().toUpperCase();
  sharedAllowed.add(primaryStart);
  sharedAllowed.add(primaryEnd);
  const primaryRungs = primary.rungs
    .filter((r, idx) => !(idx === 0 && r.word.trim().toUpperCase() === primaryStart))
    .map((r) => {
      const upper = r.word.trim().toUpperCase();
      sharedAllowed.add(upper);
      return { word: upper, clue: r.clue };
    });

  const normalizedBonus = rawList.map((raw) => {
    const startUpper = raw.startWord.trim().toUpperCase();
    const endUpper = (raw.endWord ?? raw.targetWord ?? '').trim().toUpperCase();
    const rungs = raw.rungs
      .filter((r, idx) => !(idx === 0 && r.word.trim().toUpperCase() === startUpper))
      .map((r) => {
        const upper = r.word.trim().toUpperCase();
        sharedAllowed.add(upper);
        return { word: upper, clue: r.clue };
      });
    sharedAllowed.add(startUpper);
    if (endUpper) sharedAllowed.add(endUpper);
    return { raw, startUpper, endUpper, rungs };
  });

  const mergedAllowed = Array.from(sharedAllowed);

  const normalizedPrimary: WordLadderData = {
    ...primary,
    startWord: primaryStart,
    endWord: primaryEnd,
    rungs: primaryRungs,
    allowedWords: mergedAllowed,
  };

  const mapped: WordLadderData[] = normalizedBonus.map(({ raw, startUpper, endUpper, rungs }) => ({
    id: raw.id,
    kind: 'word-ladder',
    title: sanitizeBoardTitle(raw.title),
    subtitle: raw.revealToast ?? primary.subtitle,
    startWord: startUpper,
    endWord: endUpper,
    rungs,
    allowedWords: mergedAllowed,
  }));

  const seen = new Set<string>([normalizedPrimary.id]);
  return [normalizedPrimary, ...mapped.filter((b) => !seen.has(b.id) && seen.add(b.id))];
}

export function getVol2MazeZipReplayPool(primary: MazeZipData): MazeZipData[] {
  if (!isVol2Id(primary.id) || primary.mode !== 'zip') return [primary];
  const rawList = (vol2ReplayRaw.zipReplayBoards ?? []) as unknown as RawVol2Zip[];
  if (rawList.length === 0) return [primary];

  const mapped: MazeZipData[] = rawList.map((raw) => ({
    id: raw.id,
    kind: 'maze-zip',
    title: sanitizeBoardTitle(raw.title),
    subtitle: raw.subtitle,
    mode: 'zip',
    rows: raw.rows,
    cols: raw.cols,
    waypoints: raw.waypoints.map((wp) => ({
      number: wp.number,
      row: wp.r,
      col: wp.c,
    })),
    solutionPath: raw.solutionPath.map(([r, c]) => [r, c] as [number, number]),
    flavorNote: raw.completionToast ?? primary.flavorNote,
  }));

  const megaMapped = getMegaPackZipBoards();
  const seen = new Set<string>([primary.id]);
  return [primary, ...[...mapped, ...megaMapped].filter((b) => !seen.has(b.id) && seen.add(b.id))];
}

export function getVol2ClassicCrosswordReplayPool(primary: MiniCrosswordData): MiniCrosswordData[] {
  if (!isVol2Id(primary.id) || primary.kind !== 'classic-crossword') return [primary];
  const rawList = (
    (vol2ReplayRaw as unknown as { classicCrossword7x7ReplayBoards?: RawVol2ClassicCrossword[] })
      .classicCrossword7x7ReplayBoards ?? []
  );
  if (rawList.length === 0) return [primary];

  const mapped: MiniCrosswordData[] = rawList.map((raw) => {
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
      kind: 'classic-crossword',
      title: sanitizeBoardTitle(raw.title),
      authorNote: sanitizeCrosswordAuthorNote(raw.authorNote, raw.rows >= 7 ? 'classic-crossword' : 'mini-crossword'),
      rows: raw.rows,
      cols: raw.cols,
      solutionGrid: [...raw.grid],
      clues,
    };
  });

  const seen = new Set<string>([primary.id]);
  return [primary, ...mapped.filter((b) => !seen.has(b.id) && seen.add(b.id))];
}

interface RawVol2Codeword {
  id: string;
  title: string;
  editorialIntro?: string;
  subtitle?: string;
  rows: number;
  cols: number;
  grid?: string[];
  solutionGrid?: string[];
  letterToCode: Record<string, number>;
  starterLetters: string[];
  completionToast?: string;
  flavorNote?: string;
}

export function getVol2CodewordReplayPool(primary: CodewordData): CodewordData[] {
  const combined: CodewordData[] = [];
  const seen = new Set<string>();
  const pushUnique = (board: CodewordData) => {
    if (!board || !board.id || !Array.isArray(board.solutionGrid) || board.solutionGrid.length === 0) {
      return;
    }
    if (seen.has(board.id)) return;
    seen.add(board.id);
    const { boards: _ignored, ...rest } = board;
    combined.push({ ...rest, kind: 'codeword' });
  };

  pushUnique(primary);
  if (Array.isArray(primary.boards)) {
    for (const b of primary.boards) {
      pushUnique({ ...b, kind: 'codeword' });
    }
  }

  if (isVol2Id(primary.id)) {
    const bankBoards = [
      ...((vol2ReplayRaw as unknown as { codewordReplayBoards?: RawVol2Codeword[] })
        .codewordReplayBoards ?? []),
      ...((megaPack3Raw as unknown as { codewordReplayBoards?: RawVol2Codeword[] })
        .codewordReplayBoards ?? []),
    ];
    for (const raw of bankBoards) {
      const grid = raw.solutionGrid ?? raw.grid;
      if (!Array.isArray(grid) || grid.length === 0) continue;
      pushUnique({
        id: raw.id,
        kind: 'codeword',
        title: sanitizeBoardTitle(raw.title),
        subtitle: raw.editorialIntro ?? raw.subtitle ?? primary.subtitle,
        rows: raw.rows,
        cols: raw.cols,
        solutionGrid: [...grid],
        letterToCode: { ...raw.letterToCode },
        starterLetters: [...raw.starterLetters],
        flavorNote: raw.completionToast ?? raw.flavorNote ?? primary.flavorNote,
      });
    }
  }

  return combined.length > 0 ? combined : [primary];
}
