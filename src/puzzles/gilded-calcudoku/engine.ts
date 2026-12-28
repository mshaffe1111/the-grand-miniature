/**
 * Game #22: Gilded Calcudoku (Brass-Caged KenKen) Engine
 *
 * Pure deterministic arithmetic cage evaluator (+, −, ×, ÷, =), Latin-square
 * row/column clash detector, Graphite pencil candidate tracker with auto-prune,
 * non-spoiler single-cell Hint, and full multi-step Undo/Redo (including post-solve).
 */

import type { CalcudokuCage, GildedCalcudokuData } from '../../contracts';
import bonusGamesSeed from '../../../content/shared/bonus-games-seed.json';

export type { CalcudokuCage, GildedCalcudokuData };

export type CalcudokuOp = '+' | '−' | '×' | '÷' | '=';
export type CalcudokuTool = 'fill' | 'pencil' | 'erase';

export interface CalcudokuSnapshot {
  values: number[][];
  notes: number[][][];
}

export interface GildedCalcudokuState {
  values: number[][];
  notes: number[][][];
  revealed: boolean[][];
  selectedRow: number;
  selectedCol: number;
  tool: CalcudokuTool;
  undoStack: CalcudokuSnapshot[];
  redoStack: CalcudokuSnapshot[];
  hintsUsed: number;
  replayIndex: number;
  boardId?: string;
  solvedBoardIds?: string[];
}

export interface CageEvaluation {
  id: string;
  status: 'incomplete' | 'satisfied' | 'mismatch';
}

export interface CalcudokuEvaluation {
  duplicateCells: Set<string>;
  cageStatusById: Record<string, 'incomplete' | 'satisfied' | 'mismatch'>;
  mismatchedCageIds: string[];
  satisfiedCageCount: number;
  totalCageCount: number;
  filledCells: number;
  totalCells: number;
  isSolved: boolean;
}

export interface CalcudokuWitCopy {
  completionStamp: string;
  startQuip: string;
  halfwayQuip: string;
  cageMismatchQuip: string;
  rowClashQuip: string;
  winQuip: string;
}

const MAX_UNDO_DEPTH = 120;

const DEFAULT_CALCUDOKU_WIT: CalcudokuWitCopy = {
  completionStamp: 'BALANCED',
  startQuip: 'Etched cages, crisp arithmetic, and zero room for guesswork.',
  halfwayQuip: 'Half the brass ledger balanced—prime factors are talking.',
  cageMismatchQuip: "Check that cage's arithmetic—the brass tally refuses to budge.",
  rowClashQuip: 'Duplicate digit spotted in the same lane—watch your columns.',
  winQuip: 'Every cage reconciled to the decimal—pure clockwork math.',
};

export const GILDED_CALCUDOKU_WIT: CalcudokuWitCopy = (() => {
  const game = bonusGamesSeed.bonusGames.find((g) => g.type === 'gilded-calcudoku');
  const wit = game?.livingWorldWit as Partial<CalcudokuWitCopy> | undefined;
  return {
    completionStamp: wit?.completionStamp ?? DEFAULT_CALCUDOKU_WIT.completionStamp,
    startQuip: wit?.startQuip ?? DEFAULT_CALCUDOKU_WIT.startQuip,
    halfwayQuip: wit?.halfwayQuip ?? DEFAULT_CALCUDOKU_WIT.halfwayQuip,
    cageMismatchQuip: wit?.cageMismatchQuip ?? DEFAULT_CALCUDOKU_WIT.cageMismatchQuip,
    rowClashQuip: wit?.rowClashQuip ?? DEFAULT_CALCUDOKU_WIT.rowClashQuip,
    winQuip: wit?.winQuip ?? DEFAULT_CALCUDOKU_WIT.winQuip,
  };
})();

export function getGildedCalcudokuSeedPool(primary?: GildedCalcudokuData): GildedCalcudokuData[] {
  const game = bonusGamesSeed.bonusGames.find((g) => g.type === 'gilded-calcudoku');
  const seeded: GildedCalcudokuData[] = (
    (game?.starterPuzzles ?? []) as unknown as GildedCalcudokuData[]
  ).map((raw) => ({
    ...raw,
    kind: 'gilded-calcudoku',
  }));
  if (!primary) return seeded;
  const combined: GildedCalcudokuData[] = [];
  const seen = new Set<string>();
  const pushUnique = (board: GildedCalcudokuData) => {
    if (!board || !board.id || !Array.isArray(board.cages) || board.cages.length === 0) return;
    if (seen.has(board.id)) return;
    seen.add(board.id);
    const { boards: _ignored, ...rest } = board;
    combined.push({ ...rest, kind: 'gilded-calcudoku' });
  };
  if (Array.isArray(primary.boards) && primary.boards.length > 0) {
    for (const b of primary.boards) pushUnique({ ...b, kind: 'gilded-calcudoku' });
  } else {
    pushUnique(primary);
  }
  for (const b of seeded) pushUnique(b);
  return combined;
}

export function normalizeCalcudokuOp(op: string): CalcudokuOp {
  if (op === '+' || op === '=') return op;
  if (op === '-' || op === '−') return '−';
  if (op === '*' || op === 'x' || op === 'X' || op === '×') return '×';
  if (op === '/' || op === '÷') return '÷';
  return '+';
}

export function formatCageLabel(cage: CalcudokuCage): string {
  const norm = normalizeCalcudokuOp(cage.op);
  return norm === '=' ? `${cage.target}` : `${cage.target}${norm}`;
}

export function getCageAnchorCell(cage: CalcudokuCage): [number, number] {
  let best = cage.cells[0] ?? [0, 0];
  for (const cell of cage.cells) {
    if (cell[0] < best[0] || (cell[0] === best[0] && cell[1] < best[1])) {
      best = cell;
    }
  }
  return best;
}

export function buildCageIndex(puzzle: GildedCalcudokuData): {
  cageIdGrid: string[][];
  cageById: Map<string, CalcudokuCage>;
  anchorCageByKey: Map<string, CalcudokuCage>;
} {
  const cageIdGrid = Array.from({ length: puzzle.size }, () =>
    Array.from({ length: puzzle.size }, () => ''),
  );
  const cageById = new Map<string, CalcudokuCage>();
  const anchorCageByKey = new Map<string, CalcudokuCage>();

  for (const cage of puzzle.cages) {
    cageById.set(cage.id, cage);
    const [ar, ac] = getCageAnchorCell(cage);
    anchorCageByKey.set(`${ar},${ac}`, cage);
    for (const [r, c] of cage.cells) {
      if (r >= 0 && r < puzzle.size && c >= 0 && c < puzzle.size) {
        cageIdGrid[r][c] = cage.id;
      }
    }
  }
  return { cageIdGrid, cageById, anchorCageByKey };
}

function cloneValues(grid: number[][]): number[][] {
  return grid.map((row) => [...row]);
}

function cloneNotes(notes: number[][][]): number[][][] {
  return notes.map((row) => row.map((cell) => [...cell]));
}

function makeSnapshot(state: GildedCalcudokuState): CalcudokuSnapshot {
  return {
    values: cloneValues(state.values),
    notes: cloneNotes(state.notes),
  };
}

export function createInitialCalcudokuState(
  puzzle: GildedCalcudokuData,
  replayIndex = 0,
): GildedCalcudokuState {
  const n = puzzle.size;
  return {
    values: Array.from({ length: n }, () => Array.from({ length: n }, () => 0)),
    notes: Array.from({ length: n }, () => Array.from({ length: n }, () => [])),
    revealed: Array.from({ length: n }, () => Array.from({ length: n }, () => false)),
    selectedRow: 0,
    selectedCol: 0,
    tool: 'fill',
    undoStack: [],
    redoStack: [],
    hintsUsed: 0,
    replayIndex,
  };
}

export function hydrateCalcudokuState(
  puzzle: GildedCalcudokuData,
  saved: GildedCalcudokuState | null | undefined,
  fallbackReplayIndex = 0,
): GildedCalcudokuState {
  const preservedSolvedIds = Array.isArray(saved?.solvedBoardIds)
    ? saved.solvedBoardIds.filter((id): id is string => typeof id === 'string')
    : undefined;
  if (
    !saved ||
    typeof saved !== 'object' ||
    !Array.isArray(saved.values) ||
    (saved.boardId && saved.boardId !== puzzle.id)
  ) {
    return {
      ...createInitialCalcudokuState(puzzle, fallbackReplayIndex),
      boardId: puzzle.id,
      ...(preservedSolvedIds?.length ? { solvedBoardIds: preservedSolvedIds } : {}),
    };
  }
  const n = puzzle.size;
  const values = Array.from({ length: n }, (_, r) =>
    Array.from({ length: n }, (_, c) => {
      const v = saved.values[r]?.[c];
      return typeof v === 'number' && v >= 1 && v <= n ? Math.floor(v) : 0;
    }),
  );
  const notes = Array.from({ length: n }, (_, r) =>
    Array.from({ length: n }, (_, c) => {
      const arr = saved.notes?.[r]?.[c];
      if (!Array.isArray(arr)) return [];
      return Array.from(new Set(arr.filter((d) => typeof d === 'number' && d >= 1 && d <= n))).sort(
        (a, b) => a - b,
      );
    }),
  );
  const revealed = Array.from({ length: n }, (_, r) =>
    Array.from({ length: n }, (_, c) => Boolean(saved.revealed?.[r]?.[c])),
  );

  return {
    values,
    notes,
    revealed,
    selectedRow: Math.min(n - 1, Math.max(0, saved.selectedRow ?? 0)),
    selectedCol: Math.min(n - 1, Math.max(0, saved.selectedCol ?? 0)),
    tool: saved.tool === 'pencil' || saved.tool === 'erase' ? saved.tool : 'fill',
    undoStack: Array.isArray(saved.undoStack)
      ? saved.undoStack.slice(-MAX_UNDO_DEPTH).map((snap) => ({
          values: cloneValues(snap.values),
          notes: cloneNotes(snap.notes),
        }))
      : [],
    redoStack: Array.isArray(saved.redoStack)
      ? saved.redoStack.slice(-MAX_UNDO_DEPTH).map((snap) => ({
          values: cloneValues(snap.values),
          notes: cloneNotes(snap.notes),
        }))
      : [],
    hintsUsed: typeof saved.hintsUsed === 'number' && saved.hintsUsed >= 0 ? saved.hintsUsed : 0,
    replayIndex:
      typeof saved.replayIndex === 'number' && saved.replayIndex >= 0
        ? saved.replayIndex
        : fallbackReplayIndex,
    boardId: puzzle.id,
    ...(preservedSolvedIds?.length ? { solvedBoardIds: preservedSolvedIds } : {}),
  };
}

/**
 * Evaluates whether a completed cage satisfies its arithmetic target.
 * Order-independent for subtraction (−) and exact integer division (÷).
 */
export function evaluateCageArithmetic(cage: CalcudokuCage, values: number[][]): 'incomplete' | 'satisfied' | 'mismatch' {
  const nums: number[] = [];
  for (const [r, c] of cage.cells) {
    const v = values[r]?.[c] ?? 0;
    if (v <= 0) return 'incomplete';
    nums.push(v);
  }
  const op = normalizeCalcudokuOp(cage.op);
  switch (op) {
    case '=':
      return nums.length === 1 && nums[0] === cage.target ? 'satisfied' : 'mismatch';
    case '+':
      return nums.reduce((acc, v) => acc + v, 0) === cage.target ? 'satisfied' : 'mismatch';
    case '×':
      return nums.reduce((acc, v) => acc * v, 1) === cage.target ? 'satisfied' : 'mismatch';
    case '−': {
      const sorted = [...nums].sort((a, b) => b - a);
      const diff = sorted.slice(1).reduce((acc, v) => acc - v, sorted[0] ?? 0);
      return diff === cage.target ? 'satisfied' : 'mismatch';
    }
    case '÷': {
      const sorted = [...nums].sort((a, b) => b - a);
      const denom = sorted.slice(1).reduce((acc, v) => acc * v, 1);
      if (denom === 0) return 'mismatch';
      const hi = sorted[0] ?? 0;
      return hi % denom === 0 && hi / denom === cage.target ? 'satisfied' : 'mismatch';
    }
  }
}

export function evaluateCalcudoku(
  state: GildedCalcudokuState,
  puzzle: GildedCalcudokuData,
): CalcudokuEvaluation {
  const n = puzzle.size;
  const duplicateCells = new Set<string>();
  let filledCells = 0;

  // Row duplicates
  for (let r = 0; r < n; r++) {
    const seen = new Map<number, number[]>();
    for (let c = 0; c < n; c++) {
      const v = state.values[r]?.[c] ?? 0;
      if (v > 0) {
        filledCells++;
        const cols = seen.get(v) ?? [];
        cols.push(c);
        seen.set(v, cols);
      }
    }
    for (const cols of seen.values()) {
      if (cols.length > 1) {
        for (const c of cols) duplicateCells.add(`${r},${c}`);
      }
    }
  }

  // Column duplicates
  for (let c = 0; c < n; c++) {
    const seen = new Map<number, number[]>();
    for (let r = 0; r < n; r++) {
      const v = state.values[r]?.[c] ?? 0;
      if (v > 0) {
        const rows = seen.get(v) ?? [];
        rows.push(r);
        seen.set(v, rows);
      }
    }
    for (const rows of seen.values()) {
      if (rows.length > 1) {
        for (const r of rows) duplicateCells.add(`${r},${c}`);
      }
    }
  }

  const cageStatusById: Record<string, 'incomplete' | 'satisfied' | 'mismatch'> = {};
  const mismatchedCageIds: string[] = [];
  let satisfiedCageCount = 0;

  for (const cage of puzzle.cages) {
    const status = evaluateCageArithmetic(cage, state.values);
    cageStatusById[cage.id] = status;
    if (status === 'satisfied') satisfiedCageCount++;
    if (status === 'mismatch') mismatchedCageIds.push(cage.id);
  }

  const totalCells = n * n;
  const totalCageCount = puzzle.cages.length;
  const isSolved =
    filledCells === totalCells &&
    duplicateCells.size === 0 &&
    satisfiedCageCount === totalCageCount &&
    totalCageCount > 0;

  return {
    duplicateCells,
    cageStatusById,
    mismatchedCageIds,
    satisfiedCageCount,
    totalCageCount,
    filledCells,
    totalCells,
    isSolved,
  };
}

export function selectCalcudokuCell(
  state: GildedCalcudokuState,
  puzzle: GildedCalcudokuData,
  row: number,
  col: number,
): GildedCalcudokuState {
  const r = Math.min(puzzle.size - 1, Math.max(0, row));
  const c = Math.min(puzzle.size - 1, Math.max(0, col));
  if (r === state.selectedRow && c === state.selectedCol) return state;
  return { ...state, selectedRow: r, selectedCol: c };
}

export function moveCalcudokuSelection(
  state: GildedCalcudokuState,
  puzzle: GildedCalcudokuData,
  dir: 'up' | 'down' | 'left' | 'right',
): GildedCalcudokuState {
  const dr = dir === 'up' ? -1 : dir === 'down' ? 1 : 0;
  const dc = dir === 'left' ? -1 : dir === 'right' ? 1 : 0;
  return selectCalcudokuCell(state, puzzle, state.selectedRow + dr, state.selectedCol + dc);
}

export function setCalcudokuTool(state: GildedCalcudokuState, tool: CalcudokuTool): GildedCalcudokuState {
  if (state.tool === tool) return state;
  return { ...state, tool };
}

export function inputCalcudokuDigit(
  state: GildedCalcudokuState,
  puzzle: GildedCalcudokuData,
  digit: number,
): GildedCalcudokuState {
  if (digit < 1 || digit > puzzle.size) return state;
  const r = state.selectedRow;
  const c = state.selectedCol;

  if (state.tool === 'erase') {
    return eraseCalcudokuCell(state);
  }

  if (state.tool === 'pencil') {
    if (state.values[r][c] !== 0) return state;
    const prev = makeSnapshot(state);
    const nextNotes = cloneNotes(state.notes);
    const curList = nextNotes[r][c];
    nextNotes[r][c] = curList.includes(digit)
      ? curList.filter((d) => d !== digit)
      : [...curList, digit].sort((a, b) => a - b);
    return {
      ...state,
      notes: nextNotes,
      undoStack: [...state.undoStack, prev].slice(-MAX_UNDO_DEPTH),
      redoStack: [],
    };
  }

  // Firm digit entry (tapping the same digit toggles it off cleanly)
  const prev = makeSnapshot(state);
  const nextValues = cloneValues(state.values);
  const nextNotes = cloneNotes(state.notes);
  const isClearing = nextValues[r][c] === digit;
  nextValues[r][c] = isClearing ? 0 : digit;
  nextNotes[r][c] = [];

  // Auto-prune candidate digit from pencil marks in the same row & column
  if (!isClearing) {
    for (let i = 0; i < puzzle.size; i++) {
      if (i !== c && nextNotes[r][i].includes(digit)) {
        nextNotes[r][i] = nextNotes[r][i].filter((d) => d !== digit);
      }
      if (i !== r && nextNotes[i][c].includes(digit)) {
        nextNotes[i][c] = nextNotes[i][c].filter((d) => d !== digit);
      }
    }
  }

  return {
    ...state,
    values: nextValues,
    notes: nextNotes,
    undoStack: [...state.undoStack, prev].slice(-MAX_UNDO_DEPTH),
    redoStack: [],
  };
}

export function eraseCalcudokuCell(state: GildedCalcudokuState): GildedCalcudokuState {
  const r = state.selectedRow;
  const c = state.selectedCol;
  if (state.values[r][c] === 0 && state.notes[r][c].length === 0) return state;
  const prev = makeSnapshot(state);
  const nextValues = cloneValues(state.values);
  const nextNotes = cloneNotes(state.notes);
  nextValues[r][c] = 0;
  nextNotes[r][c] = [];
  return {
    ...state,
    values: nextValues,
    notes: nextNotes,
    undoStack: [...state.undoStack, prev].slice(-MAX_UNDO_DEPTH),
    redoStack: [],
  };
}

export function undoCalcudoku(state: GildedCalcudokuState): GildedCalcudokuState {
  if (state.undoStack.length === 0) return state;
  const prev = state.undoStack[state.undoStack.length - 1];
  return {
    ...state,
    values: cloneValues(prev.values),
    notes: cloneNotes(prev.notes),
    undoStack: state.undoStack.slice(0, -1),
    redoStack: [...state.redoStack, makeSnapshot(state)].slice(-MAX_UNDO_DEPTH),
  };
}

export function redoCalcudoku(state: GildedCalcudokuState): GildedCalcudokuState {
  if (state.redoStack.length === 0) return state;
  const next = state.redoStack[state.redoStack.length - 1];
  return {
    ...state,
    values: cloneValues(next.values),
    notes: cloneNotes(next.notes),
    undoStack: [...state.undoStack, makeSnapshot(state)].slice(-MAX_UNDO_DEPTH),
    redoStack: state.redoStack.slice(0, -1),
  };
}

export function computeCalcudokuProgressPercent(
  state: GildedCalcudokuState,
  puzzle: GildedCalcudokuData,
): number {
  const ev = evaluateCalcudoku(state, puzzle);
  if (ev.isSolved) return 100;
  if (ev.totalCells === 0) return 0;
  const raw = Math.round((ev.filledCells / ev.totalCells) * 100);
  const penalty = ev.duplicateCells.size > 0 || ev.mismatchedCageIds.length > 0 ? 8 : 0;
  return Math.max(0, Math.min(95, raw - penalty));
}

/**
 * Non-spoiler single-cell hint:
 * 1) Fix one currently misplaced digit first.
 * 2) Else fill selected empty cell (or first empty cell) with its exact solution digit.
 */
export function applyCalcudokuHint(
  state: GildedCalcudokuState,
  puzzle: GildedCalcudokuData,
): { state: GildedCalcudokuState; cell: { r: number; c: number } | null; fixedWrong: boolean } {
  const ev = evaluateCalcudoku(state, puzzle);
  if (ev.isSolved) return { state, cell: null, fixedWrong: false };

  const n = puzzle.size;
  let targetCell: { r: number; c: number } | null = null;
  let fixedWrong = false;

  // Step 1: Check for any wrong non-zero cell
  for (let r = 0; r < n && !targetCell; r++) {
    for (let c = 0; c < n; c++) {
      if (state.values[r][c] !== 0 && state.values[r][c] !== puzzle.solution[r][c]) {
        targetCell = { r, c };
        fixedWrong = true;
        break;
      }
    }
  }

  // Step 2: Selected cell if empty, else first empty cell
  if (!targetCell) {
    if (state.values[state.selectedRow][state.selectedCol] === 0) {
      targetCell = { r: state.selectedRow, c: state.selectedCol };
    } else {
      for (let r = 0; r < n && !targetCell; r++) {
        for (let c = 0; c < n; c++) {
          if (state.values[r][c] === 0) {
            targetCell = { r, c };
            break;
          }
        }
      }
    }
  }

  if (!targetCell) return { state, cell: null, fixedWrong: false };

  const { r, c } = targetCell;
  const digit = puzzle.solution[r][c];
  const prev = makeSnapshot(state);
  const nextValues = cloneValues(state.values);
  const nextNotes = cloneNotes(state.notes);
  const nextRevealed = state.revealed.map((row) => [...row]);
  nextValues[r][c] = digit;
  nextNotes[r][c] = [];
  nextRevealed[r][c] = true;

  for (let i = 0; i < n; i++) {
    if (i !== c) nextNotes[r][i] = nextNotes[r][i].filter((d) => d !== digit);
    if (i !== r) nextNotes[i][c] = nextNotes[i][c].filter((d) => d !== digit);
  }

  return {
    state: {
      ...state,
      values: nextValues,
      notes: nextNotes,
      revealed: nextRevealed,
      selectedRow: r,
      selectedCol: c,
      undoStack: [...state.undoStack, prev].slice(-MAX_UNDO_DEPTH),
      redoStack: [],
      hintsUsed: state.hintsUsed + 1,
    },
    cell: targetCell,
    fixedWrong,
  };
}
