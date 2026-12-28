/**
 * Game #32: Starlight Battle (Classic Two Not Touch / Star Battle) — Deterministic Engine
 *
 * Implements authentic Nikoli / Penny Dell Star Battle rules:
 *  - Place exactly `starsPerUnit` (1 on 6x6 warm-ups, 2 on 8x8 & 9x9 classics) golden stars
 *    in EVERY row, EVERY column, and EVERY bold-bordered jewel region
 *  - Zero 8-way contact: no two stars may touch horizontally, vertically, OR diagonally
 *  - Optional `Auto-×` helper marks 8-way halos & remaining empty cells in satisfied units
 *    bundled into ONE Undo snapshot
 *  - Multi-cell drag-to-mark `×` committed as ONE Undo snapshot
 *  - Smart non-spoiler 1-cell Hint + full multi-step Undo/Redo (including post-solve)
 */

import {
  STARLIGHT_BATTLE_SEED_BOARDS,
  type StarCoord,
  type StarlightBattleBoard,
  type StarlightBattleData,
} from './seeds';

export { STARLIGHT_BATTLE_SEED_BOARDS };
export type { StarCoord, StarlightBattleBoard, StarlightBattleData };

/** 0 = empty, 1 = golden astrolabe star, 2 = cross mark (×) */
export type StarCellMark = 0 | 1 | 2;
export type StarTool = 'star' | 'mark' | 'erase';
export type UnitStatus = 'under' | 'satisfied' | 'over';

export interface StarSnapshot {
  marks: StarCellMark[][];
}

export interface StarlightBattleState {
  marks: StarCellMark[][];
  tool: StarTool;
  autoCross: boolean;
  undoStack: StarSnapshot[];
  redoStack: StarSnapshot[];
  hintsUsed: number;
  replayIndex: number;
  boardId?: string;
}

export interface StarlightBattleEvaluation {
  placedStars: StarCoord[];
  rowCounts: number[];
  colCounts: number[];
  regionCounts: number[];
  rowStatus: UnitStatus[];
  colStatus: UnitStatus[];
  regionStatus: UnitStatus[];
  /** Stars touching another star horizontally, vertically, or diagonally */
  collidingStarKeys: Set<string>;
  /** Stars residing in any over-filled row, column, or region */
  overUnitStarKeys: Set<string>;
  satisfiedUnitCount: number;
  totalUnitCount: number;
  isSolved: boolean;
}

export interface StarHintResult {
  state: StarlightBattleState;
  cell: { r: number; c: number } | null;
  action: 'already-solved' | 'removed-wrong' | 'placed-star';
}

export const STARLIGHT_BATTLE_WIT = {
  touchQuip: 'Stars cannot touch—keep every horizontal, vertical, and diagonal neighbor clear!',
  overUnitQuip: 'One row, column, or jewel chamber holds too many stars.',
  halfwayQuip: 'Half the astrolabe charted—tight regions will force the remaining stars.',
  winQuip: 'Every row, column, and chamber shines in flawless Two-Not-Touch balance!',
} as const;

const MAX_UNDO_STEPS = 120;
const DIRS8: ReadonlyArray<readonly [number, number]> = [
  [-1, -1],
  [-1, 0],
  [-1, 1],
  [0, -1],
  [0, 1],
  [1, -1],
  [1, 0],
  [1, 1],
];

export function starKey(r: number, c: number): string {
  return `${r},${c}`;
}

export function getStarlightBattleSeedPool(
  primary?: StarlightBattleData,
): StarlightBattleBoard[] {
  const pool: StarlightBattleBoard[] = [];
  const seen = new Set<string>();
  const add = (board: StarlightBattleBoard | undefined) => {
    if (!board || seen.has(board.id)) return;
    seen.add(board.id);
    pool.push({
      id: board.id,
      difficulty: board.difficulty,
      title: board.title,
      subtitle: board.subtitle,
      size: board.size,
      starsPerUnit: board.starsPerUnit,
      regions: board.regions.map((r) => [...r]),
      solutionStars: board.solutionStars.map(([r, c]) => [r, c] as StarCoord),
      revealToast: board.revealToast,
    });
  };
  if (primary) {
    if (Array.isArray(primary.boards) && primary.boards.length > 0) {
      for (const extra of primary.boards) add(extra);
    } else {
      add(primary);
    }
  }
  for (const seed of STARLIGHT_BATTLE_SEED_BOARDS) {
    add(seed);
  }
  return pool;
}

export function createEmptyStarMarks(size: number): StarCellMark[][] {
  return Array.from({ length: size }, () => Array.from({ length: size }, () => 0 as StarCellMark));
}

export function cloneStarSnapshot(marks: StarCellMark[][]): StarSnapshot {
  return { marks: marks.map((r) => [...r]) };
}

export function starMarksEqual(a: StarCellMark[][], b: StarCellMark[][]): boolean {
  if (a.length !== b.length) return false;
  for (let r = 0; r < a.length; r++) {
    if (a[r].length !== b[r].length) return false;
    for (let c = 0; c < a[r].length; c++) {
      if (a[r][c] !== b[r][c]) return false;
    }
  }
  return true;
}

export function createInitialStarlightState(
  board: StarlightBattleBoard,
  replayIndex = 0,
): StarlightBattleState {
  return {
    marks: createEmptyStarMarks(board.size),
    tool: 'star',
    autoCross: true,
    undoStack: [],
    redoStack: [],
    hintsUsed: 0,
    replayIndex,
  };
}

function sanitizeMarks(raw: unknown, size: number): StarCellMark[][] {
  const out = createEmptyStarMarks(size);
  if (!Array.isArray(raw)) return out;
  for (let r = 0; r < Math.min(size, raw.length); r++) {
    const row = raw[r];
    if (!Array.isArray(row)) continue;
    for (let c = 0; c < Math.min(size, row.length); c++) {
      const v = row[c];
      if (v === 1 || v === 2) out[r][c] = v;
    }
  }
  return out;
}

export function hydrateStarlightState(
  board: StarlightBattleBoard,
  saved: StarlightBattleState | null | undefined,
  replayIndex = 0,
): StarlightBattleState {
  if (!saved || (saved.boardId && saved.boardId !== board.id)) {
    return { ...createInitialStarlightState(board, replayIndex), boardId: board.id };
  }
  const marks = sanitizeMarks(saved.marks, board.size);
  const tool: StarTool =
    saved.tool === 'mark' || saved.tool === 'erase' ? saved.tool : 'star';
  const sanitizeStack = (rawStack: unknown): StarSnapshot[] => {
    if (!Array.isArray(rawStack)) return [];
    return rawStack.slice(-MAX_UNDO_STEPS).map((entry) => {
      const rec = entry as Partial<StarSnapshot> | null;
      return { marks: sanitizeMarks(rec?.marks, board.size) };
    });
  };
  return {
    marks,
    tool,
    autoCross: typeof saved.autoCross === 'boolean' ? saved.autoCross : true,
    undoStack: sanitizeStack(saved.undoStack),
    redoStack: sanitizeStack(saved.redoStack),
    hintsUsed: typeof saved.hintsUsed === 'number' && saved.hintsUsed >= 0 ? saved.hintsUsed : 0,
    replayIndex:
      typeof saved.replayIndex === 'number' && saved.replayIndex >= 0
        ? saved.replayIndex
        : replayIndex,
  };
}

export function evaluateStarlightBattle(
  state: Pick<StarlightBattleState, 'marks'>,
  board: StarlightBattleBoard,
): StarlightBattleEvaluation {
  const n = board.size;
  const target = board.starsPerUnit;
  const placedStars: StarCoord[] = [];
  const starSet = new Set<string>();
  const rowCounts = new Array<number>(n).fill(0);
  const colCounts = new Array<number>(n).fill(0);
  const regionCounts = new Array<number>(n).fill(0);

  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (state.marks[r]?.[c] === 1) {
        placedStars.push([r, c]);
        starSet.add(starKey(r, c));
        rowCounts[r] += 1;
        colCounts[c] += 1;
        const regId = board.regions[r]?.[c] ?? 0;
        if (regId >= 0 && regId < n) {
          regionCounts[regId] += 1;
        }
      }
    }
  }

  const toStatus = (cnt: number): UnitStatus =>
    cnt > target ? 'over' : cnt === target ? 'satisfied' : 'under';
  const rowStatus = rowCounts.map(toStatus);
  const colStatus = colCounts.map(toStatus);
  const regionStatus = regionCounts.map(toStatus);

  const collidingStarKeys = new Set<string>();
  const overUnitStarKeys = new Set<string>();
  for (const [r, c] of placedStars) {
    const k = starKey(r, c);
    for (const [dr, dc] of DIRS8) {
      if (starSet.has(starKey(r + dr, c + dc))) {
        collidingStarKeys.add(k);
        collidingStarKeys.add(starKey(r + dr, c + dc));
      }
    }
    const regId = board.regions[r]?.[c] ?? 0;
    if (rowStatus[r] === 'over' || colStatus[c] === 'over' || regionStatus[regId] === 'over') {
      overUnitStarKeys.add(k);
    }
  }

  const satisfiedUnitCount =
    rowStatus.filter((s) => s === 'satisfied').length +
    colStatus.filter((s) => s === 'satisfied').length +
    regionStatus.filter((s) => s === 'satisfied').length;
  const totalUnitCount = n * 3;
  const isSolved =
    placedStars.length === n * target &&
    collidingStarKeys.size === 0 &&
    overUnitStarKeys.size === 0 &&
    satisfiedUnitCount === totalUnitCount;

  return {
    placedStars,
    rowCounts,
    colCounts,
    regionCounts,
    rowStatus,
    colStatus,
    regionStatus,
    collidingStarKeys,
    overUnitStarKeys,
    satisfiedUnitCount,
    totalUnitCount,
    isSolved,
  };
}

/** Applies Auto-× around a newly placed star (8-way halo + remaining empty cells in satisfied row/col/region) */
function applyAutoCrossAroundStar(
  marks: StarCellMark[][],
  board: StarlightBattleBoard,
  r: number,
  c: number,
): void {
  const n = board.size;
  const target = board.starsPerUnit;
  // 1. 8-way halo
  for (const [dr, dc] of DIRS8) {
    const nr = r + dr;
    const nc = c + dc;
    if (nr >= 0 && nr < n && nc >= 0 && nc < n && marks[nr][nc] === 0) {
      marks[nr][nc] = 2;
    }
  }
  // 2. If row hits target, auto-× remaining empty cells in row
  let rCnt = 0;
  for (let cc = 0; cc < n; cc++) if (marks[r][cc] === 1) rCnt += 1;
  if (rCnt === target) {
    for (let cc = 0; cc < n; cc++) if (marks[r][cc] === 0) marks[r][cc] = 2;
  }
  // 3. If col hits target, auto-× remaining empty cells in col
  let cCnt = 0;
  for (let rr = 0; rr < n; rr++) if (marks[rr][c] === 1) cCnt += 1;
  if (cCnt === target) {
    for (let rr = 0; rr < n; rr++) if (marks[rr][c] === 0) marks[rr][c] = 2;
  }
  // 4. If region hits target, auto-× remaining empty cells in region
  const regId = board.regions[r][c];
  let regCnt = 0;
  for (let rr = 0; rr < n; rr++) {
    for (let cc = 0; cc < n; cc++) {
      if (board.regions[rr][cc] === regId && marks[rr][cc] === 1) regCnt += 1;
    }
  }
  if (regCnt === target) {
    for (let rr = 0; rr < n; rr++) {
      for (let cc = 0; cc < n; cc++) {
        if (board.regions[rr][cc] === regId && marks[rr][cc] === 0) marks[rr][cc] = 2;
      }
    }
  }
}

export function setStarCell(
  state: StarlightBattleState,
  board: StarlightBattleBoard,
  r: number,
  c: number,
  value: StarCellMark,
  pushUndo = true,
  allowAutoCross = true,
): StarlightBattleState {
  if (r < 0 || r >= board.size || c < 0 || c >= board.size) return state;
  if (state.marks[r][c] === value) return state;

  const prevSnap = cloneStarSnapshot(state.marks);
  const nextMarks = state.marks.map((row) => [...row]);
  nextMarks[r][c] = value;

  if (value === 1 && allowAutoCross && state.autoCross) {
    applyAutoCrossAroundStar(nextMarks, board, r, c);
  }

  if (!pushUndo) {
    return { ...state, marks: nextMarks };
  }
  return {
    ...state,
    marks: nextMarks,
    undoStack: [...state.undoStack.slice(-(MAX_UNDO_STEPS - 1)), prevSnap],
    redoStack: [],
  };
}

/**
 * Cycles a cell according to the active tool:
 *  - 'star' tool:  0 (empty) -> 1 (brass star) -> 2 (× mark) -> 0 (empty)
 *  - 'mark' tool:  2 (× mark) -> 0 (empty); 0 or 1 -> 2 (× mark)
 *  - 'erase' tool: any non-empty -> 0 (empty)
 */
export function cycleStarCell(
  state: StarlightBattleState,
  board: StarlightBattleBoard,
  r: number,
  c: number,
  toolOverride?: StarTool,
): StarlightBattleState {
  if (r < 0 || r >= board.size || c < 0 || c >= board.size) return state;
  const cur = state.marks[r][c];
  const mode = toolOverride ?? state.tool;
  if (mode === 'erase') {
    return setStarCell(state, board, r, c, 0, true, false);
  }
  const nextVal: StarCellMark =
    mode === 'mark'
      ? cur === 2
        ? 0
        : 2
      : cur === 0
        ? 1
        : cur === 1
          ? 2
          : 0;
  return setStarCell(state, board, r, c, nextVal, true, true);
}

export function commitStarStroke(
  beforeSnapshot: StarSnapshot,
  afterState: StarlightBattleState,
): StarlightBattleState {
  if (starMarksEqual(beforeSnapshot.marks, afterState.marks)) {
    return afterState;
  }
  return {
    ...afterState,
    undoStack: [
      ...afterState.undoStack.slice(-(MAX_UNDO_STEPS - 1)),
      cloneStarSnapshot(beforeSnapshot.marks),
    ],
    redoStack: [],
  };
}

export function setStarTool(state: StarlightBattleState, tool: StarTool): StarlightBattleState {
  if (state.tool === tool) return state;
  return { ...state, tool };
}

export function toggleStarAutoCross(state: StarlightBattleState): StarlightBattleState {
  return { ...state, autoCross: !state.autoCross };
}

export function undoStarlight(state: StarlightBattleState): StarlightBattleState {
  if (state.undoStack.length === 0) return state;
  const prev = state.undoStack[state.undoStack.length - 1];
  return {
    ...state,
    marks: cloneStarSnapshot(prev.marks).marks,
    undoStack: state.undoStack.slice(0, -1),
    redoStack: [...state.redoStack.slice(-(MAX_UNDO_STEPS - 1)), cloneStarSnapshot(state.marks)],
  };
}

export function redoStarlight(state: StarlightBattleState): StarlightBattleState {
  if (state.redoStack.length === 0) return state;
  const next = state.redoStack[state.redoStack.length - 1];
  return {
    ...state,
    marks: cloneStarSnapshot(next.marks).marks,
    undoStack: [...state.undoStack.slice(-(MAX_UNDO_STEPS - 1)), cloneStarSnapshot(state.marks)],
    redoStack: state.redoStack.slice(0, -1),
  };
}

export function computeStarlightProgressPercent(
  state: Pick<StarlightBattleState, 'marks'>,
  board: StarlightBattleBoard,
): number {
  const ev = evaluateStarlightBattle(state, board);
  if (ev.isSolved) return 100;
  const solSet = new Set(board.solutionStars.map(([r, c]) => starKey(r, c)));
  let correct = 0;
  let wrong = 0;
  for (const [r, c] of ev.placedStars) {
    if (solSet.has(starKey(r, c))) correct += 1;
    else wrong += 1;
  }
  if (board.solutionStars.length === 0) return 0;
  const net = Math.max(0, correct - wrong * 0.5);
  return Math.min(99, Math.round((net / board.solutionStars.length) * 100));
}

/**
 * Smart non-spoiler 1-cell Hint:
 *  1. First removes 1 erroneously placed star (prioritizing touching or over-unit stars), turning it into ×.
 *  2. Otherwise places 1 missing canonical solution star cleanly (respecting Auto-× if enabled!).
 */
export function applyStarlightHint(
  state: StarlightBattleState,
  board: StarlightBattleBoard,
): StarHintResult {
  const ev = evaluateStarlightBattle(state, board);
  if (ev.isSolved) {
    return { state, cell: null, action: 'already-solved' };
  }

  const solSet = new Set(board.solutionStars.map(([r, c]) => starKey(r, c)));
  let worstWrong: { r: number; c: number; score: number } | null = null;
  for (const [r, c] of ev.placedStars) {
    const k = starKey(r, c);
    if (!solSet.has(k)) {
      let score = 10;
      if (ev.collidingStarKeys.has(k)) score += 80;
      if (ev.overUnitStarKeys.has(k)) score += 60;
      if (!worstWrong || score > worstWrong.score) {
        worstWrong = { r, c, score };
      }
    }
  }

  if (worstWrong) {
    const nextState = setStarCell(state, board, worstWrong.r, worstWrong.c, 2, true, false);
    return {
      state: { ...nextState, hintsUsed: state.hintsUsed + 1 },
      cell: { r: worstWrong.r, c: worstWrong.c },
      action: 'removed-wrong',
    };
  }

  // Pick a missing solution star (preferring one inside the smallest unfinished region)
  const regionSizes = new Array<number>(board.size).fill(0);
  for (let r = 0; r < board.size; r++) {
    for (let c = 0; c < board.size; c++) {
      regionSizes[board.regions[r][c]] += 1;
    }
  }
  let bestMissing: { r: number; c: number; score: number } | null = null;
  for (const [r, c] of board.solutionStars) {
    if (state.marks[r][c] === 1) continue;
    let score = 20 - regionSizes[board.regions[r][c]];
    if (state.marks[r][c] === 2) score += 30;
    if (!bestMissing || score > bestMissing.score) {
      bestMissing = { r, c, score };
    }
  }

  if (bestMissing) {
    const nextState = setStarCell(state, board, bestMissing.r, bestMissing.c, 1, true, true);
    return {
      state: { ...nextState, hintsUsed: state.hintsUsed + 1 },
      cell: { r: bestMissing.r, c: bestMissing.c },
      action: 'placed-star',
    };
  }

  return { state, cell: null, action: 'already-solved' };
}
