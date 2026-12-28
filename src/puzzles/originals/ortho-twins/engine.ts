import type { OrthoDir, OrthoTwinsBoard } from '../shared/types';

export interface OrthoTwinsSnapshot {
  goldPos: [number, number];
  silverPos: [number, number];
}

export interface OrthoTwinsState {
  boardId: string;
  goldPos: [number, number];
  silverPos: [number, number];
  moves: number;
  undoStack: OrthoTwinsSnapshot[];
}

export interface OrthoTwinsStepResult {
  accepted: boolean;
  reason?: 'both-blocked';
  isWallDesync: boolean;
  goldMoved: boolean;
  silverMoved: boolean;
  state: OrthoTwinsState;
}

export interface OrthoTwinsEvaluation {
  isSolved: boolean;
  hitPar: boolean;
  moves: number;
  par: number;
  goldOnGoal: boolean;
  silverOnGoal: boolean;
}

export const ORTHO_CW90: Readonly<Record<OrthoDir, OrthoDir>> = {
  U: 'R',
  R: 'D',
  D: 'L',
  L: 'U',
};

export const ORTHO_DELTA: Readonly<Record<OrthoDir, readonly [number, number]>> = {
  U: [-1, 0],
  R: [0, 1],
  D: [1, 0],
  L: [0, -1],
};

function samePos(a: readonly [number, number], b: readonly [number, number]): boolean {
  return a[0] === b[0] && a[1] === b[1];
}

function isBlocked(r: number, c: number, board: OrthoTwinsBoard): boolean {
  if (r < 0 || r >= board.rows || c < 0 || c >= board.cols) return true;
  return board.walls.some(([wr, wc]) => wr === r && wc === c);
}

export function createInitialOrthoTwinsState(board: OrthoTwinsBoard): OrthoTwinsState {
  return {
    boardId: board.id,
    goldPos: [board.goldStart[0], board.goldStart[1]],
    silverPos: [board.silverStart[0], board.silverStart[1]],
    moves: 0,
    undoStack: [],
  };
}

export function stepOrthoTwins(
  state: OrthoTwinsState,
  board: OrthoTwinsBoard,
  dir: OrthoDir,
): OrthoTwinsStepResult {
  const [dgr, dgc] = ORTHO_DELTA[dir];
  const [dsr, dsc] = ORTHO_DELTA[ORTHO_CW90[dir]];
  const gTryR = state.goldPos[0] + dgr;
  const gTryC = state.goldPos[1] + dgc;
  const gCand: [number, number] = isBlocked(gTryR, gTryC, board)
    ? [state.goldPos[0], state.goldPos[1]]
    : [gTryR, gTryC];
  const sTryR = state.silverPos[0] + dsr;
  const sTryC = state.silverPos[1] + dsc;
  const sCand: [number, number] = isBlocked(sTryR, sTryC, board)
    ? [state.silverPos[0], state.silverPos[1]]
    : [sTryR, sTryC];

  let gNext: [number, number];
  let sNext: [number, number];
  if (
    samePos(gCand, sCand) ||
    (samePos(gCand, state.silverPos) && samePos(sCand, state.goldPos))
  ) {
    gNext = [state.goldPos[0], state.goldPos[1]];
    sNext = [state.silverPos[0], state.silverPos[1]];
  } else {
    gNext = gCand;
    sNext = sCand;
  }

  const goldMoved = !samePos(gNext, state.goldPos);
  const silverMoved = !samePos(sNext, state.silverPos);
  if (!goldMoved && !silverMoved) {
    return {
      accepted: false,
      reason: 'both-blocked',
      isWallDesync: false,
      goldMoved: false,
      silverMoved: false,
      state,
    };
  }

  return {
    accepted: true,
    isWallDesync: goldMoved !== silverMoved,
    goldMoved,
    silverMoved,
    state: {
      boardId: state.boardId,
      goldPos: gNext,
      silverPos: sNext,
      moves: state.moves + 1,
      undoStack: [
        ...state.undoStack,
        {
          goldPos: [state.goldPos[0], state.goldPos[1]],
          silverPos: [state.silverPos[0], state.silverPos[1]],
        },
      ],
    },
  };
}

export function undoOrthoTwins(state: OrthoTwinsState): OrthoTwinsState {
  if (state.undoStack.length === 0) return state;
  const prev = state.undoStack[state.undoStack.length - 1];
  return {
    boardId: state.boardId,
    goldPos: [prev.goldPos[0], prev.goldPos[1]],
    silverPos: [prev.silverPos[0], prev.silverPos[1]],
    moves: Math.max(0, state.moves - 1),
    undoStack: state.undoStack.slice(0, -1),
  };
}

export function resetOrthoTwins(board: OrthoTwinsBoard): OrthoTwinsState {
  return createInitialOrthoTwinsState(board);
}

export function evaluateOrthoTwins(
  state: OrthoTwinsState,
  board: OrthoTwinsBoard,
): OrthoTwinsEvaluation {
  const goldOnGoal = samePos(state.goldPos, board.goldGoal);
  const silverOnGoal = samePos(state.silverPos, board.silverGoal);
  const isSolved = goldOnGoal && silverOnGoal;
  return {
    isSolved,
    hitPar: isSolved && state.moves <= board.par,
    moves: state.moves,
    par: board.par,
    goldOnGoal,
    silverOnGoal,
  };
}
