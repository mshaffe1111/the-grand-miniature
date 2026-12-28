import type { BitCascadeBoard } from '../shared/types';

export type BitCascadeCellKind = 'wall' | 'fixed' | 'target' | 'guard' | 'open';

export interface BitCascadeState {
  boardId: string;
  seeds: [number, number][];
  undoStack: [number, number][][];
}

export interface BitCascadeEvaluation {
  litSet: Set<string>;
  seedSet: Set<string>;
  waveIndexByCell: Map<string, number>;
  waves: [number, number][][];
  waveCount: number;
  litTargetCount: number;
  totalTargets: number;
  allTargetsLit: boolean;
  trippedGuards: [number, number][];
  isGuardOverload: boolean;
  isWaveShort: boolean;
  isSolved: boolean;
  seedsRemaining: number;
}

export interface BitCascadeToggleResult {
  accepted: boolean;
  action?: 'planted' | 'removed';
  reason?: 'not-plantable' | 'budget-full';
  state: BitCascadeState;
}

const ORTHO_DIRS: ReadonlyArray<readonly [number, number]> = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
];

export function bitCellKey(r: number, c: number): string {
  return `${r}:${c}`;
}

export function createInitialBitCascadeState(board: BitCascadeBoard): BitCascadeState {
  return {
    boardId: board.id,
    seeds: [],
    undoStack: [],
  };
}

export function getBitCascadeCellKind(
  board: BitCascadeBoard,
  r: number,
  c: number,
): BitCascadeCellKind {
  if (board.walls.some(([wr, wc]) => wr === r && wc === c)) return 'wall';
  if (board.fixedOnes.some(([fr, fc]) => fr === r && fc === c)) return 'fixed';
  if (board.targets.some(([tr, tc]) => tr === r && tc === c)) return 'target';
  if (board.guards.some(([gr, gc]) => gr === r && gc === c)) return 'guard';
  return 'open';
}

export function toggleBitCascadeSeed(
  state: BitCascadeState,
  board: BitCascadeBoard,
  r: number,
  c: number,
): BitCascadeToggleResult {
  if (r < 0 || r >= board.rows || c < 0 || c >= board.cols) {
    return { accepted: false, reason: 'not-plantable', state };
  }
  if (getBitCascadeCellKind(board, r, c) !== 'open') {
    return { accepted: false, reason: 'not-plantable', state };
  }
  const existingIdx = state.seeds.findIndex(([sr, sc]) => sr === r && sc === c);
  const snapshot: [number, number][] = state.seeds.map(([sr, sc]) => [sr, sc]);
  if (existingIdx >= 0) {
    return {
      accepted: true,
      action: 'removed',
      state: {
        boardId: state.boardId,
        seeds: state.seeds.filter((_, i) => i !== existingIdx),
        undoStack: [...state.undoStack, snapshot],
      },
    };
  }
  if (state.seeds.length >= board.seedBudget) {
    return { accepted: false, reason: 'budget-full', state };
  }
  return {
    accepted: true,
    action: 'planted',
    state: {
      boardId: state.boardId,
      seeds: [...snapshot, [r, c]],
      undoStack: [...state.undoStack, snapshot],
    },
  };
}

export function undoBitCascade(state: BitCascadeState): BitCascadeState {
  if (state.undoStack.length === 0) return state;
  const prev = state.undoStack[state.undoStack.length - 1];
  return {
    boardId: state.boardId,
    seeds: prev.map(([r, c]) => [r, c]),
    undoStack: state.undoStack.slice(0, -1),
  };
}

export function resetBitCascade(board: BitCascadeBoard): BitCascadeState {
  return createInitialBitCascadeState(board);
}

export function evaluateBitCascade(
  state: BitCascadeState,
  board: BitCascadeBoard,
): BitCascadeEvaluation {
  const wallSet = new Set<string>(board.walls.map(([r, c]) => bitCellKey(r, c)));
  const seedSet = new Set<string>(state.seeds.map(([r, c]) => bitCellKey(r, c)));
  const litSet = new Set<string>();
  const waveIndexByCell = new Map<string, number>();

  for (const [r, c] of board.fixedOnes) {
    const key = bitCellKey(r, c);
    litSet.add(key);
    waveIndexByCell.set(key, 0);
  }
  for (const [r, c] of state.seeds) {
    const key = bitCellKey(r, c);
    litSet.add(key);
    waveIndexByCell.set(key, 0);
  }

  const waves: [number, number][][] = [];
  let waveIdx = 0;
  while (true) {
    const toFlip: [number, number][] = [];
    for (let r = 0; r < board.rows; r++) {
      for (let c = 0; c < board.cols; c++) {
        const key = bitCellKey(r, c);
        if (litSet.has(key) || wallSet.has(key)) continue;
        let cnt = 0;
        for (const [dr, dc] of ORTHO_DIRS) {
          if (litSet.has(bitCellKey(r + dr, c + dc))) {
            cnt++;
            if (cnt >= 2) break;
          }
        }
        if (cnt >= 2) toFlip.push([r, c]);
      }
    }
    if (toFlip.length === 0) break;
    waveIdx++;
    waves.push(toFlip);
    for (const [r, c] of toFlip) {
      const key = bitCellKey(r, c);
      litSet.add(key);
      waveIndexByCell.set(key, waveIdx);
    }
  }

  let litTargetCount = 0;
  for (const [r, c] of board.targets) {
    if (litSet.has(bitCellKey(r, c))) litTargetCount++;
  }
  const allTargetsLit = board.targets.length > 0 && litTargetCount === board.targets.length;
  const trippedGuards: [number, number][] = [];
  for (const [r, c] of board.guards) {
    if (litSet.has(bitCellKey(r, c))) trippedGuards.push([r, c]);
  }
  const isGuardOverload = trippedGuards.length > 0;
  const isSolved = allTargetsLit && !isGuardOverload;
  const isWaveShort = state.seeds.length >= board.seedBudget && !isGuardOverload && !allTargetsLit;

  return {
    litSet,
    seedSet,
    waveIndexByCell,
    waves,
    waveCount: waveIdx,
    litTargetCount,
    totalTargets: board.targets.length,
    allTargetsLit,
    trippedGuards,
    isGuardOverload,
    isWaveShort,
    isSolved,
    seedsRemaining: Math.max(0, board.seedBudget - state.seeds.length),
  };
}
