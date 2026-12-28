import type { SelfCountBoard } from '../shared/types';

export interface SelfCountUndoEntry {
  grid: number[][];
  editedCell: { row: number; col: number };
}

export interface SelfCountState {
  boardId: string;
  grid: number[][];
  undoStack: SelfCountUndoEntry[];
  /** Exact (row, col) cell restored by the most recent Undo so UI snaps focus straight back! */
  lastUndoneCell?: { row: number; col: number } | null;
}

export type SelfCountCellStatus = 'empty' | 'under' | 'exact' | 'over';

export interface SelfCountCellAudit {
  value: number;
  actualCount: number;
  maxPossibleCount: number;
  status: SelfCountCellStatus;
}

export interface SelfCountEvaluation {
  cells: SelfCountCellAudit[][];
  filledCount: number;
  totalCells: number;
  exactCount: number;
  conflictCount: number;
  isSolved: boolean;
}

function cloneGrid(grid: readonly (readonly number[])[]): number[][] {
  return grid.map((row) => row.slice());
}

export function createInitialSelfCountState(board: SelfCountBoard): SelfCountState {
  return {
    boardId: board.id,
    grid: cloneGrid(board.givens),
    undoStack: [],
    lastUndoneCell: null,
  };
}

export function isSelfCountGiven(board: SelfCountBoard, row: number, col: number): boolean {
  return (board.givens[row]?.[col] ?? 0) > 0;
}

export function setSelfCountCell(
  state: SelfCountState,
  board: SelfCountBoard,
  row: number,
  col: number,
  digit: number,
): SelfCountState {
  if (row < 0 || row >= board.size || col < 0 || col >= board.size) return state;
  if (isSelfCountGiven(board, row, col)) return state;
  if (digit < 0 || digit > board.maxDigit) return state;
  if (state.grid[row][col] === digit) return state;

  const prev = cloneGrid(state.grid);
  const next = cloneGrid(state.grid);
  next[row][col] = digit;
  return {
    boardId: state.boardId,
    grid: next,
    undoStack: [...state.undoStack, { grid: prev, editedCell: { row, col } }],
    lastUndoneCell: null,
  };
}

/**
 * Reverts the last edit AND returns `lastUndoneCell` pointing directly at the exact `(row, col)`
 * cell that was reverted so `SelfCountBookView` snaps cell focus straight back with zero extra taps!
 */
export function undoSelfCount(state: SelfCountState): SelfCountState {
  if (state.undoStack.length === 0) return state;
  const entry = state.undoStack[state.undoStack.length - 1];
  return {
    boardId: state.boardId,
    grid: cloneGrid(entry.grid),
    undoStack: state.undoStack.slice(0, -1),
    lastUndoneCell: { row: entry.editedCell.row, col: entry.editedCell.col },
  };
}

export function resetSelfCount(board: SelfCountBoard): SelfCountState {
  return createInitialSelfCountState(board);
}

export function evaluateSelfCount(
  state: SelfCountState,
  board: SelfCountBoard,
): SelfCountEvaluation {
  const n = board.size;
  const cells: SelfCountCellAudit[][] = [];
  let filledCount = 0;
  let exactCount = 0;
  let conflictCount = 0;

  for (let r = 0; r < n; r++) {
    const rowAudits: SelfCountCellAudit[] = [];
    for (let c = 0; c < n; c++) {
      const val = state.grid[r]?.[c] ?? 0;
      if (val === 0) {
        rowAudits.push({ value: 0, actualCount: 0, maxPossibleCount: 2 * n - 1, status: 'empty' });
        continue;
      }
      filledCount++;
      let actual = 0;
      let empties = 0;
      for (let cc = 0; cc < n; cc++) {
        const v = state.grid[r]?.[cc] ?? 0;
        if (v === val) actual++;
        else if (v === 0) empties++;
      }
      for (let rr = 0; rr < n; rr++) {
        if (rr === r) continue;
        const v = state.grid[rr]?.[c] ?? 0;
        if (v === val) actual++;
        else if (v === 0) empties++;
      }
      const maxPossible = actual + empties;
      let status: SelfCountCellStatus;
      if (actual > val || maxPossible < val) {
        status = 'over';
        conflictCount++;
      } else if (actual === val) {
        status = 'exact';
        exactCount++;
      } else {
        status = 'under';
      }
      rowAudits.push({ value: val, actualCount: actual, maxPossibleCount: maxPossible, status });
    }
    cells.push(rowAudits);
  }

  const totalCells = n * n;
  const isSolved = filledCount === totalCells && exactCount === totalCells && conflictCount === 0;
  return { cells, filledCount, totalCells, exactCount, conflictCount, isSolved };
}
