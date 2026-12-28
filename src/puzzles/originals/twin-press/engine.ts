import type { TwinPressBoard, TwinPressTransform } from '../shared/types';

export interface TwinPressState {
  boardId: string;
  stamp: number[][];
  undoStack: number[][][];
}

export interface TwinPressEvaluation {
  proof: number[][];
  matchedCells: number;
  totalCells: number;
  carvedCount: number;
  isSolved: boolean;
}

function createBlankGrid(size: number): number[][] {
  return Array.from({ length: size }, () => Array.from({ length: size }, () => 0));
}

function cloneGrid(grid: readonly (readonly number[])[]): number[][] {
  return grid.map((row) => row.slice());
}

export function getTwinPressPartnerCell(
  r: number,
  c: number,
  size: number,
  transform: TwinPressTransform,
): { row: number; col: number } {
  if (transform === 'rot90_cw') return { row: c, col: size - 1 - r };
  if (transform === 'rot90_ccw') return { row: size - 1 - c, col: r };
  return { row: size - 1 - r, col: size - 1 - c };
}

export function createInitialTwinPressState(board: TwinPressBoard): TwinPressState {
  return {
    boardId: board.id,
    stamp: createBlankGrid(board.size),
    undoStack: [],
  };
}

export function toggleTwinPressCell(
  state: TwinPressState,
  r: number,
  c: number,
): TwinPressState {
  const n = state.stamp.length;
  if (r < 0 || r >= n || c < 0 || c >= n) return state;
  const prev = cloneGrid(state.stamp);
  const next = cloneGrid(state.stamp);
  next[r][c] = next[r][c] === 1 ? 0 : 1;
  return {
    boardId: state.boardId,
    stamp: next,
    undoStack: [...state.undoStack, prev],
  };
}

export function undoTwinPress(state: TwinPressState): TwinPressState {
  if (state.undoStack.length === 0) return state;
  const prev = state.undoStack[state.undoStack.length - 1];
  return {
    boardId: state.boardId,
    stamp: cloneGrid(prev),
    undoStack: state.undoStack.slice(0, -1),
  };
}

export function resetTwinPress(board: TwinPressBoard): TwinPressState {
  return createInitialTwinPressState(board);
}

export function evaluateTwinPress(
  state: TwinPressState,
  board: TwinPressBoard,
): TwinPressEvaluation {
  const n = board.size;
  const proof = createBlankGrid(n);
  let carvedCount = 0;

  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (state.stamp[r]?.[c] === 1) {
        carvedCount++;
        proof[r][c] += 1;
        const partner = getTwinPressPartnerCell(r, c, n, board.transform);
        proof[partner.row][partner.col] += 1;
      }
    }
  }

  let matchedCells = 0;
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (proof[r][c] === board.target[r][c]) matchedCells++;
    }
  }
  const totalCells = n * n;
  return { proof, matchedCells, totalCells, carvedCount, isSolved: matchedCells === totalCells };
}
