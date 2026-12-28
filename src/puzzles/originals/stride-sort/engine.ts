import type { StrideSortBoard } from '../shared/types';

export interface StrideSortState {
  boardId: string;
  tiles: number[];
  moves: number;
  undoStack: number[][];
}

export interface StrideSortSwapResult {
  accepted: boolean;
  state: StrideSortState;
  reason?: 'out-of-bounds' | 'invalid-distance';
}

export interface StrideSortEvaluation {
  isSolved: boolean;
  hitPar: boolean;
  moves: number;
  par: number;
  inPlaceCount: number;
}

export function createInitialStrideSortState(board: StrideSortBoard): StrideSortState {
  return {
    boardId: board.id,
    tiles: board.start.slice(),
    moves: 0,
    undoStack: [],
  };
}

export function getStrideLegalTargets(tiles: readonly number[], fromIndex: number): number[] {
  if (fromIndex < 0 || fromIndex >= tiles.length) return [];
  const k = tiles[fromIndex];
  const targets: number[] = [];
  if (fromIndex - k >= 0) targets.push(fromIndex - k);
  if (fromIndex + k < tiles.length) targets.push(fromIndex + k);
  return targets;
}

export function applyStrideSwap(
  state: StrideSortState,
  fromIndex: number,
  toIndex: number,
): StrideSortSwapResult {
  const n = state.tiles.length;
  if (fromIndex < 0 || fromIndex >= n || toIndex < 0 || toIndex >= n || fromIndex === toIndex) {
    return { accepted: false, state, reason: 'out-of-bounds' };
  }
  if (Math.abs(toIndex - fromIndex) !== state.tiles[fromIndex]) {
    return { accepted: false, state, reason: 'invalid-distance' };
  }
  const nextTiles = state.tiles.slice();
  const tmp = nextTiles[fromIndex];
  nextTiles[fromIndex] = nextTiles[toIndex];
  nextTiles[toIndex] = tmp;
  return {
    accepted: true,
    state: {
      boardId: state.boardId,
      tiles: nextTiles,
      moves: state.moves + 1,
      undoStack: [...state.undoStack, state.tiles.slice()],
    },
  };
}

export function undoStrideSort(state: StrideSortState): StrideSortState {
  if (state.undoStack.length === 0) return state;
  const prev = state.undoStack[state.undoStack.length - 1];
  return {
    boardId: state.boardId,
    tiles: prev.slice(),
    moves: Math.max(0, state.moves - 1),
    undoStack: state.undoStack.slice(0, -1),
  };
}

export function resetStrideSort(board: StrideSortBoard): StrideSortState {
  return createInitialStrideSortState(board);
}

export function evaluateStrideSort(
  state: StrideSortState,
  board: StrideSortBoard,
): StrideSortEvaluation {
  let inPlaceCount = 0;
  for (let i = 0; i < board.goal.length; i++) {
    if (state.tiles[i] === board.goal[i]) inPlaceCount++;
  }
  const isSolved = inPlaceCount === board.goal.length && state.tiles.length === board.goal.length;
  return {
    isSolved,
    hitPar: isSolved && state.moves <= board.par,
    moves: state.moves,
    par: board.par,
    inPlaceCount,
  };
}
