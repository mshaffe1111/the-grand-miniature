import type { BrassTensionBoard, BrassTensionPin } from '../shared/types';

export interface BrassTensionState {
  boardId: string;
  pressedOrder: string[];
}

export interface BrassTensionEvaluation {
  rowGauges: number[];
  colGauges: number[];
  pressedSet: Set<string>;
  armedPinIds: Set<string>;
  remainingCount: number;
  isSolved: boolean;
  isDeadlocked: boolean;
}

export interface BrassTensionPressResult {
  accepted: boolean;
  reason?: 'already-pressed' | 'unknown-pin' | 'locked';
  state: BrassTensionState;
}

export function createInitialBrassTensionState(board: BrassTensionBoard): BrassTensionState {
  return {
    boardId: board.id,
    pressedOrder: [],
  };
}

export function evaluateBrassTension(
  state: BrassTensionState,
  board: BrassTensionBoard,
): BrassTensionEvaluation {
  const rowGauges = Array.from({ length: board.rows }, () => 0);
  const colGauges = Array.from({ length: board.cols }, () => 0);
  const pinById = new Map<string, BrassTensionPin>(board.pins.map((p) => [p.id, p]));
  const pressedSet = new Set<string>();

  for (const pid of state.pressedOrder) {
    const pin = pinById.get(pid);
    if (!pin || pressedSet.has(pid)) continue;
    pressedSet.add(pid);
    rowGauges[pin.row] += pin.delta;
    colGauges[pin.col] += pin.delta;
  }

  const armedPinIds = new Set<string>();
  let remainingCount = 0;
  for (const pin of board.pins) {
    if (pressedSet.has(pin.id)) continue;
    remainingCount++;
    if (rowGauges[pin.row] + colGauges[pin.col] === pin.target) {
      armedPinIds.add(pin.id);
    }
  }

  const isSolved = remainingCount === 0 && board.pins.length > 0;
  const isDeadlocked = !isSolved && armedPinIds.size === 0;
  return { rowGauges, colGauges, pressedSet, armedPinIds, remainingCount, isSolved, isDeadlocked };
}

export function pressBrassTensionPin(
  state: BrassTensionState,
  board: BrassTensionBoard,
  pinId: string,
): BrassTensionPressResult {
  const pin = board.pins.find((p) => p.id === pinId);
  if (!pin) return { accepted: false, reason: 'unknown-pin', state };
  const ev = evaluateBrassTension(state, board);
  if (ev.pressedSet.has(pinId)) return { accepted: false, reason: 'already-pressed', state };
  if (!ev.armedPinIds.has(pinId)) return { accepted: false, reason: 'locked', state };
  return {
    accepted: true,
    state: {
      boardId: state.boardId,
      pressedOrder: [...state.pressedOrder, pinId],
    },
  };
}

export function stepBackBrassTension(state: BrassTensionState): BrassTensionState {
  if (state.pressedOrder.length === 0) return state;
  return {
    boardId: state.boardId,
    pressedOrder: state.pressedOrder.slice(0, -1),
  };
}

export function resetBrassTension(board: BrassTensionBoard): BrassTensionState {
  return createInitialBrassTensionState(board);
}
