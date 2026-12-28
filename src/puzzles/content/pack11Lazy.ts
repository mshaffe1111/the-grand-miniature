/**
 * Sprint 5 Quantity Wave 6 — Lazy Chunk (`content-mega-pack11`)
 * Loads `content/arcade/mega-puzzle-pack11.json` (+60 certified boards) strictly on demand:
 *  - Clockwork Bridges (+12)
 *  - Gilded Calcudoku (+12)
 *  - Lantern Gallery (+12)
 *  - Sudoku (+12: 6x 6x6 + 6x 9x9)
 *  - Queens (+12: 6x 6x6 + 6x 7x7)
 */

import megaPack11Raw from '../../../content/arcade/mega-puzzle-pack11.json';
import type {
  CalcudokuCage,
  ClockworkBridgesData,
  ClockworkIsland,
  ClockworkSolutionBridge,
  GildedCalcudokuData,
  LanternGalleryData,
  QueensData,
  SudokuData,
} from '../../contracts';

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

export function getPack11ClockworkBridges(): ClockworkBridgesData[] {
  const list = (megaPack11Raw.clockworkBridgesBoards ?? []) as unknown as RawBridges[];
  return list.map((raw) => ({
    id: raw.id,
    kind: 'clockwork-bridges',
    order: raw.order,
    difficulty: raw.difficulty,
    title: raw.title,
    subtitle: raw.subtitle,
    rows: raw.rows,
    cols: raw.cols,
    islands: raw.islands.map((isl) => ({ ...isl })),
    solutionBridges: raw.solutionBridges.map((sb) => ({ ...sb })),
    revealToast: raw.revealToast,
  }));
}

export function getPack11GildedCalcudoku(): GildedCalcudokuData[] {
  const list = (megaPack11Raw.gildedCalcudokuBoards ?? []) as unknown as RawCalcudoku[];
  return list.map((raw) => ({
    id: raw.id,
    kind: 'gilded-calcudoku',
    order: raw.order,
    difficulty: raw.difficulty,
    title: raw.title,
    subtitle: raw.subtitle,
    size: raw.size,
    cages: raw.cages.map((c) => ({ ...c, cells: c.cells.map(([r, col]) => [r, col] as [number, number]) })),
    solution: raw.solution.map((row) => [...row]),
    revealToast: raw.revealToast,
  }));
}

export function getPack11LanternGallery(): LanternGalleryData[] {
  const list = (megaPack11Raw.lanternGalleryBoards ?? []) as unknown as RawLantern[];
  return list.map((raw) => ({
    id: raw.id,
    kind: 'lantern-gallery',
    order: raw.order,
    difficulty: raw.difficulty,
    title: raw.title,
    subtitle: raw.subtitle,
    rows: raw.rows,
    cols: raw.cols,
    grid: [...raw.grid],
    solutionLanterns: raw.solutionLanterns.map(([r, c]) => [r, c] as [number, number]),
    revealToast: raw.revealToast,
  }));
}

export function getPack11SudokuBoards(size: 6 | 9): SudokuData[] {
  const list = (megaPack11Raw.sudokuReplayBoards ?? []) as unknown as RawSudoku[];
  return list
    .filter((raw) => raw.solution.length === size)
    .map((raw) => ({
      id: raw.id,
      kind: 'sudoku',
      title: raw.title,
      subtitle: raw.tierLabel ?? raw.shortTitle ?? `${size}x${size} Sudoku`,
      size,
      boxRows: raw.boxRows,
      boxCols: raw.boxCols,
      givens: raw.puzzle.map((r) => [...r]),
      solution: raw.solution.map((r) => [...r]),
      flavorNote: raw.completionToast ?? raw.flavorNote ?? 'Every row, column, and box aligned!',
    }));
}

export function getPack11QueensBoards(size: 6 | 7): QueensData[] {
  const list = (megaPack11Raw.queensReplayBoards ?? []) as unknown as RawQueens[];
  return list
    .filter((raw) => raw.size === size)
    .map((raw) => {
      const sortedPalette = [...raw.regionPalette].sort((a, b) => a.regionId - b.regionId);
      return {
        id: raw.id,
        kind: 'queens',
        title: raw.title,
        subtitle: raw.subtitle,
        size: raw.size,
        regions: raw.regions.map((r) => [...r]),
        regionHexes: sortedPalette.map((entry) => entry.tintHex),
        solutionCols: [...raw.solutionColsByRow],
        flavorNote: raw.completionToast ?? raw.flavorNote ?? 'Every royal chamber crowned clean!',
      };
    });
}
