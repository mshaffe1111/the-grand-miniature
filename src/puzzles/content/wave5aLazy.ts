/**
 * Sprint 5 Quantity Wave 5A — Lazy Chunk (`content-mega-wave5a`)
 * Loads `content/arcade/mega-puzzle-pack7.json` (+32 certified boards) strictly on demand:
 *  - Mini Crosswords (+6)
 *  - Classic 7x7 Crosswords (+4)
 *  - Word Searches (+8, with full Adult Clues map)
 *  - Nonograms (+8)
 *  - Mazes (+6)
 */

import megaPack7Raw from '../../../content/arcade/mega-puzzle-pack7.json';
import type {
  CrosswordClue,
  MazeZipData,
  MiniCrosswordData,
  NonogramData,
  WordSearchData,
  WordSearchWord,
} from '../../contracts';

const WAVE5A_WS_PALETTE = [
  '#267A4F',
  '#D99B26',
  '#1D5FA7',
  '#C23B2B',
  '#7A468E',
  '#1A8278',
  '#D46D2A',
  '#B84267',
] as const;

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
  authorNote: string;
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
  subtitle: string;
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

function mapCrossword(
  raw: RawCrossword,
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

export function getWave5MiniCrosswords(): MiniCrosswordData[] {
  const list = (megaPack7Raw.bonusMiniCrosswords ?? []) as unknown as RawCrossword[];
  return list.map((r) => mapCrossword(r, 'mini-crossword'));
}

export function getWave5ClassicCrosswords(): MiniCrosswordData[] {
  const list = (megaPack7Raw.classicCrosswordReplayBoards ?? []) as unknown as RawCrossword[];
  return list.map((r) => mapCrossword(r, 'classic-crossword'));
}

export function getWave5WordSearches(): WordSearchData[] {
  const list = (megaPack7Raw.wordSearchReplayBoards ?? []) as unknown as RawWordSearch[];
  return list.map((raw) => {
    const words: WordSearchWord[] = raw.placements.map((pl, idx) => ({
      word: pl.word.toUpperCase(),
      startRow: pl.start[0],
      startCol: pl.start[1],
      endRow: pl.end[0],
      endCol: pl.end[1],
      highlightHex: WAVE5A_WS_PALETTE[idx % WAVE5A_WS_PALETTE.length],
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
  });
}

let cachedWave5WsClues: Record<string, string> | null = null;
export function getWave5WordSearchAdultClues(): Record<string, string> {
  if (cachedWave5WsClues) return cachedWave5WsClues;
  const out: Record<string, string> = {};
  const list = (megaPack7Raw.wordSearchReplayBoards ?? []) as unknown as RawWordSearch[];
  for (const board of list) {
    for (const item of board.adultClues ?? []) {
      const k = item.word.trim().toUpperCase();
      if (k && item.clue) out[k] = item.clue;
    }
  }
  cachedWave5WsClues = out;
  return out;
}

export function getWave5Nonograms(): NonogramData[] {
  const list = (megaPack7Raw.nonogramReplayBoards ?? []) as unknown as RawNonogram[];
  return list.map((raw) => {
    const revealPalette = ['#F7F3E9', '#B88928', '#5A3E10'];
    const revealColorGrid = raw.matrix.map((row, r) =>
      row.map((val, c) => (val === 0 ? 0 : (r + c) % 3 === 0 ? 2 : 1)),
    );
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
      flavorNote: raw.revealToast ?? raw.subtitle ?? `Revealed ${raw.revealTitle}!`,
    };
  });
}

export function getWave5Mazes(): MazeZipData[] {
  const list = (megaPack7Raw.mazeReplayBoards ?? []) as unknown as RawMaze[];
  return list.map((raw) => ({
    id: raw.id,
    kind: 'maze-zip',
    title: raw.title,
    subtitle: raw.subtitle,
    mode: 'maze',
    rows: raw.rows,
    cols: raw.cols,
    start: { row: raw.start.row, col: raw.start.col },
    goal: { row: raw.goal.row, col: raw.goal.col },
    startLabel: raw.startLabel,
    goalLabel: raw.goalLabel,
    walls: raw.walls.map((r) => [...r]),
    waypoints: [],
    solutionPath: raw.solutionPath.map(([r, c]) => [r, c] as [number, number]),
    flavorNote: raw.completionToast ?? raw.flavorNote ?? 'Every winding corridor cleared!',
  }));
}
