/**
 * Sprint 4 Quantity Wave 4 — Mega Puzzle Pack #6 Pure Logic Replay Bank
 * (`content/arcade/mega-puzzle-pack6.json`).
 *
 * Split into its own module (`megaReplayBankPart2.ts`) so Vite code-splitting
 * keeps every bundle chunk cleanly under 500 kB.
 *
 * Exposes 32 mathematically proven unique logic boards:
 *  - Sudoku 6x6 (`+6`: `sud-pack-01..06`)
 *  - Sudoku 9x9 (`+6`: `sud-pack-07..12`)
 *  - Queens 6x6 (`+6`: `q-pack-01..06`)
 *  - Queens 7x7 (`+6`: `q-pack-07..12`)
 *  - Zip Hamiltonian Paths (`+8`: `zip-pack-01..08`)
 */

import megaPack6Raw from '../../../content/arcade/mega-puzzle-pack6.json';
import type { MazeZipData, QueensData, SudokuData } from '../../contracts';

interface RawMegaSudoku {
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

interface RawMegaQueens {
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

interface RawMegaZip {
  id: string;
  title: string;
  subtitle: string;
  rows: number;
  cols: number;
  flavorNote?: string;
  waypoints: Array<{ number: number; r: number; c: number }>;
  solutionPath: Array<[number, number]>;
  completionToast?: string;
}

function mapMegaSudoku(raw: RawMegaSudoku, size: 6 | 9): SudokuData {
  return {
    id: raw.id,
    kind: 'sudoku',
    title: raw.title,
    subtitle: raw.tierLabel ?? raw.shortTitle ?? `${size}x${size} Sudoku`,
    size,
    boxRows: raw.boxRows,
    boxCols: raw.boxCols,
    givens: raw.puzzle.map((row) => [...row]),
    solution: raw.solution.map((row) => [...row]),
    flavorNote: raw.completionToast ?? raw.flavorNote ?? 'Every row, column, and box aligned!',
  };
}

function mapMegaQueens(raw: RawMegaQueens): QueensData {
  const sortedPalette = [...raw.regionPalette].sort((a, b) => a.regionId - b.regionId);
  return {
    id: raw.id,
    kind: 'queens',
    title: raw.title,
    subtitle: raw.subtitle,
    size: raw.size,
    regions: raw.regions.map((row) => [...row]),
    regionHexes: sortedPalette.map((entry) => entry.tintHex),
    solutionCols: [...raw.solutionColsByRow],
    flavorNote: raw.completionToast ?? raw.flavorNote ?? 'Every royal chamber crowned clean!',
  };
}

function mapMegaZip(raw: RawMegaZip): MazeZipData {
  return {
    id: raw.id,
    kind: 'maze-zip',
    title: raw.title,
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
    flavorNote: raw.completionToast ?? raw.flavorNote ?? 'Unbroken Hamiltonian line complete!',
  };
}

export function getMegaPackSudoku6x6Boards(): SudokuData[] {
  const rawList = (megaPack6Raw.sudoku6x6ReplayBoards ?? []) as unknown as RawMegaSudoku[];
  return rawList.map((raw) => mapMegaSudoku(raw, 6));
}

export function getMegaPackSudoku9x9Boards(): SudokuData[] {
  const rawList = (megaPack6Raw.sudoku9x9ReplayBoards ?? []) as unknown as RawMegaSudoku[];
  return rawList.map((raw) => mapMegaSudoku(raw, 9));
}

export function getMegaPackSudokuBoards(size: 6 | 9): SudokuData[] {
  return size === 6 ? getMegaPackSudoku6x6Boards() : getMegaPackSudoku9x9Boards();
}

export function getMegaPackQueens6x6Boards(): QueensData[] {
  const rawList = (megaPack6Raw.queens6x6ReplayBoards ?? []) as unknown as RawMegaQueens[];
  return rawList.map(mapMegaQueens);
}

export function getMegaPackQueens7x7Boards(): QueensData[] {
  const rawList = (megaPack6Raw.queens7x7ReplayBoards ?? []) as unknown as RawMegaQueens[];
  return rawList.map(mapMegaQueens);
}

export function getMegaPackQueensBoards(size: 6 | 7): QueensData[] {
  return size === 6 ? getMegaPackQueens6x6Boards() : getMegaPackQueens7x7Boards();
}

export function getMegaPackZipBoards(): MazeZipData[] {
  const rawList = (megaPack6Raw.zipReplayBoards ?? []) as unknown as RawMegaZip[];
  return rawList.map(mapMegaZip);
}
