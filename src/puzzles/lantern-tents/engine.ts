/**
 * Game #30: Lantern Tents (Classic Tents & Trees) — Pure Deterministic Logic Engine
 *
 * Implements complete Tents & Trees mathematical rules:
 *  - Exact 1-to-1 orthogonal bijection between clockwork trees and pitched lantern tents
 *    (verified via Kuhn augmenting-path maximum bipartite matching)
 *  - Zero 8-way contact between tents (no orthogonal OR diagonal touching)
 *  - Exact row & column tally accounting (under / satisfied / over)
 *  - Tactile cell cycling (0=empty -> 1=tent -> 2=grass -> 0), single-snapshot drag grass painting,
 *    1-tap Auto-Grass on satisfied rows/cols, smart 1-cell Hint, and multi-step Undo/Redo (including post-solve)
 */

import {
  LANTERN_TENTS_SEED_BOARDS,
  type LanternTentsBoard,
  type LanternTentsData,
  type TentCoord,
} from './seeds';

export { LANTERN_TENTS_SEED_BOARDS };
export type { LanternTentsBoard, LanternTentsData, TentCoord };

/** 0 = open meadow, 1 = brass lantern tent, 2 = ruled-out grass (×) */
export type TentsCellMark = 0 | 1 | 2;
export type TentsTool = 'tent' | 'grass';
export type TentsTallyStatus = 'under' | 'satisfied' | 'over';

export interface TentsSnapshot {
  marks: TentsCellMark[][];
}

export interface LanternTentsState {
  /** rows x cols: 0 = empty, 1 = tent, 2 = grass (tree squares always stay 0) */
  marks: TentsCellMark[][];
  tool: TentsTool;
  undoStack: TentsSnapshot[];
  redoStack: TentsSnapshot[];
  hintsUsed: number;
  replayIndex: number;
  boardId?: string;
}

export interface BipartiteMatchResult {
  matchedCount: number;
  isPerfectBijection: boolean;
  unmatchedTreeKeys: Set<string>;
  unmatchedTentKeys: Set<string>;
}

export interface LanternTentsEvaluation {
  treeSet: Set<string>;
  placedTents: TentCoord[];
  rowCounts: number[];
  colCounts: number[];
  rowStatus: TentsTallyStatus[];
  colStatus: TentsTallyStatus[];
  satisfiedLaneCount: number;
  totalLaneCount: number;
  /** Tents touching another tent horizontally, vertically, or diagonally */
  collidingTentKeys: Set<string>;
  /** Tents not orthogonally adjacent to ANY tree */
  orphanTentKeys: Set<string>;
  matching: BipartiteMatchResult;
  allLanesSatisfied: boolean;
  isSolved: boolean;
}

export interface TentsHintResult {
  state: LanternTentsState;
  cell: { r: number; c: number } | null;
  action: 'already-solved' | 'removed-wrong' | 'pitched-tent';
}

export const LANTERN_TENTS_WIT = {
  collisionQuip: 'Tents cannot touch—not even at diagonal corners!',
  overshootQuip: 'One row or column tally has too many brass tents.',
  orphanQuip: 'Every tent needs its own orthogonally adjacent tree.',
  bijectionQuip: 'Each tree claims one unique tent—check paired camps!',
  halfwayQuip: 'Half the clearing pitched—tap satisfied numbers to Auto-Grass.',
  winQuip: 'Every pine has its glowing brass pavilion—camp settled!',
} as const;

const MAX_UNDO_STEPS = 120;
const DIRS4: ReadonlyArray<readonly [number, number]> = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
];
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

export function tentKey(r: number, c: number): string {
  return `${r},${c}`;
}

export function getLanternTentsSeedPool(primary?: LanternTentsData): LanternTentsBoard[] {
  const pool: LanternTentsBoard[] = [];
  const seen = new Set<string>();
  const add = (board: LanternTentsBoard | undefined) => {
    if (!board || seen.has(board.id)) return;
    seen.add(board.id);
    pool.push({
      id: board.id,
      difficulty: board.difficulty,
      title: board.title,
      subtitle: board.subtitle,
      rows: board.rows,
      cols: board.cols,
      rowClues: [...board.rowClues],
      colClues: [...board.colClues],
      trees: board.trees.map(([r, c]) => [r, c] as TentCoord),
      solutionTents: board.solutionTents.map(([r, c]) => [r, c] as TentCoord),
      revealToast: board.revealToast,
    });
  };
  if (primary) {
    if (Array.isArray(primary.boards) && primary.boards.length > 0) {
      for (const extra of primary.boards) {
        add(extra);
      }
    } else {
      add(primary);
    }
  }
  for (const seed of LANTERN_TENTS_SEED_BOARDS) {
    add(seed);
  }
  return pool;
}

export function buildTreeSet(board: Pick<LanternTentsBoard, 'trees'>): Set<string> {
  return new Set(board.trees.map(([r, c]) => tentKey(r, c)));
}

export function createEmptyTentMarks(rows: number, cols: number): TentsCellMark[][] {
  return Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => 0 as TentsCellMark),
  );
}

export function cloneTentSnapshot(marks: TentsCellMark[][]): TentsSnapshot {
  return { marks: marks.map((row) => [...row]) };
}

export function tentMarksEqual(a: TentsCellMark[][], b: TentsCellMark[][]): boolean {
  if (a.length !== b.length) return false;
  for (let r = 0; r < a.length; r++) {
    if (a[r].length !== b[r].length) return false;
    for (let c = 0; c < a[r].length; c++) {
      if (a[r][c] !== b[r][c]) return false;
    }
  }
  return true;
}

export function createInitialLanternTentsState(
  board: LanternTentsBoard,
  replayIndex = 0,
): LanternTentsState {
  return {
    marks: createEmptyTentMarks(board.rows, board.cols),
    tool: 'tent',
    undoStack: [],
    redoStack: [],
    hintsUsed: 0,
    replayIndex,
  };
}

function sanitizeMarks(raw: unknown, board: LanternTentsBoard, treeSet: Set<string>): TentsCellMark[][] {
  const out = createEmptyTentMarks(board.rows, board.cols);
  if (!Array.isArray(raw)) return out;
  for (let r = 0; r < Math.min(board.rows, raw.length); r++) {
    const row = raw[r];
    if (!Array.isArray(row)) continue;
    for (let c = 0; c < Math.min(board.cols, row.length); c++) {
      if (treeSet.has(tentKey(r, c))) continue;
      const v = row[c];
      if (v === 1 || v === 2) {
        out[r][c] = v;
      }
    }
  }
  return out;
}

export function hydrateLanternTentsState(
  board: LanternTentsBoard,
  saved: LanternTentsState | null | undefined,
  replayIndex = 0,
): LanternTentsState {
  if (!saved || (saved.boardId && saved.boardId !== board.id)) {
    return { ...createInitialLanternTentsState(board, replayIndex), boardId: board.id };
  }
  const treeSet = buildTreeSet(board);
  const marks = sanitizeMarks(saved.marks, board, treeSet);
  const tool: TentsTool = saved.tool === 'grass' ? 'grass' : 'tent';
  const sanitizeStack = (rawStack: unknown): TentsSnapshot[] => {
    if (!Array.isArray(rawStack)) return [];
    return rawStack.slice(-MAX_UNDO_STEPS).map((entry) => {
      const rec = entry as Partial<TentsSnapshot> | null;
      return { marks: sanitizeMarks(rec?.marks, board, treeSet) };
    });
  };
  return {
    marks,
    tool,
    undoStack: sanitizeStack(saved.undoStack),
    redoStack: sanitizeStack(saved.redoStack),
    hintsUsed: typeof saved.hintsUsed === 'number' && saved.hintsUsed >= 0 ? saved.hintsUsed : 0,
    replayIndex:
      typeof saved.replayIndex === 'number' && saved.replayIndex >= 0
        ? saved.replayIndex
        : replayIndex,
  };
}

/**
 * Exact Kuhn augmenting-path maximum bipartite matching between `trees` and `tents`
 * where edges exist iff a tree and tent are orthogonally adjacent (N/E/S/W).
 */
export function computeTreeTentMatching(
  trees: readonly TentCoord[],
  tents: readonly TentCoord[],
): BipartiteMatchResult {
  const tentIndexByKey = new Map<string, number>();
  tents.forEach(([r, c], idx) => tentIndexByKey.set(tentKey(r, c), idx));

  const adj: number[][] = trees.map(([tr, tc]) => {
    const nbrs: number[] = [];
    for (const [dr, dc] of DIRS4) {
      const ti = tentIndexByKey.get(tentKey(tr + dr, tc + dc));
      if (ti !== undefined) nbrs.push(ti);
    }
    return nbrs;
  });

  const matchTent = new Array<number>(tents.length).fill(-1);
  const matchTree = new Array<number>(trees.length).fill(-1);

  const tryAugment = (treeIdx: number, visited: boolean[]): boolean => {
    for (const tentIdx of adj[treeIdx]) {
      if (visited[tentIdx]) continue;
      visited[tentIdx] = true;
      if (matchTent[tentIdx] === -1 || tryAugment(matchTent[tentIdx], visited)) {
        matchTent[tentIdx] = treeIdx;
        matchTree[treeIdx] = tentIdx;
        return true;
      }
    }
    return false;
  };

  let matchedCount = 0;
  for (let u = 0; u < trees.length; u++) {
    if (tryAugment(u, new Array<boolean>(tents.length).fill(false))) {
      matchedCount += 1;
    }
  }

  const unmatchedTreeKeys = new Set<string>();
  trees.forEach(([r, c], idx) => {
    if (matchTree[idx] === -1) unmatchedTreeKeys.add(tentKey(r, c));
  });
  const unmatchedTentKeys = new Set<string>();
  tents.forEach(([r, c], idx) => {
    if (matchTent[idx] === -1) unmatchedTentKeys.add(tentKey(r, c));
  });

  return {
    matchedCount,
    isPerfectBijection:
      trees.length > 0 &&
      trees.length === tents.length &&
      matchedCount === trees.length,
    unmatchedTreeKeys,
    unmatchedTentKeys,
  };
}

export function evaluateLanternTents(
  state: Pick<LanternTentsState, 'marks'>,
  board: LanternTentsBoard,
): LanternTentsEvaluation {
  const treeSet = buildTreeSet(board);
  const placedTents: TentCoord[] = [];
  const tentSet = new Set<string>();
  const rowCounts = new Array<number>(board.rows).fill(0);
  const colCounts = new Array<number>(board.cols).fill(0);

  for (let r = 0; r < board.rows; r++) {
    for (let c = 0; c < board.cols; c++) {
      if (state.marks[r]?.[c] === 1 && !treeSet.has(tentKey(r, c))) {
        placedTents.push([r, c]);
        tentSet.add(tentKey(r, c));
        rowCounts[r] += 1;
        colCounts[c] += 1;
      }
    }
  }

  const rowStatus: TentsTallyStatus[] = rowCounts.map((cnt, r) => {
    const target = board.rowClues[r] ?? 0;
    return cnt > target ? 'over' : cnt === target ? 'satisfied' : 'under';
  });
  const colStatus: TentsTallyStatus[] = colCounts.map((cnt, c) => {
    const target = board.colClues[c] ?? 0;
    return cnt > target ? 'over' : cnt === target ? 'satisfied' : 'under';
  });

  const satisfiedLaneCount =
    rowStatus.filter((s) => s === 'satisfied').length +
    colStatus.filter((s) => s === 'satisfied').length;
  const totalLaneCount = board.rows + board.cols;
  const allLanesSatisfied = satisfiedLaneCount === totalLaneCount;

  // Check 8-way tent-to-tent collisions & orphan tents (not adjacent to any tree)
  const collidingTentKeys = new Set<string>();
  const orphanTentKeys = new Set<string>();
  for (const [r, c] of placedTents) {
    const k = tentKey(r, c);
    for (const [dr, dc] of DIRS8) {
      if (tentSet.has(tentKey(r + dr, c + dc))) {
        collidingTentKeys.add(k);
        collidingTentKeys.add(tentKey(r + dr, c + dc));
      }
    }
    const touchesTree = DIRS4.some(([dr, dc]) => treeSet.has(tentKey(r + dr, c + dc)));
    if (!touchesTree) {
      orphanTentKeys.add(k);
    }
  }

  const matching = computeTreeTentMatching(board.trees, placedTents);
  const isSolved =
    allLanesSatisfied &&
    collidingTentKeys.size === 0 &&
    orphanTentKeys.size === 0 &&
    matching.isPerfectBijection;

  return {
    treeSet,
    placedTents,
    rowCounts,
    colCounts,
    rowStatus,
    colStatus,
    satisfiedLaneCount,
    totalLaneCount,
    collidingTentKeys,
    orphanTentKeys,
    matching,
    allLanesSatisfied,
    isSolved,
  };
}

export function setTentCell(
  state: LanternTentsState,
  board: LanternTentsBoard,
  r: number,
  c: number,
  value: TentsCellMark,
  pushUndo = true,
): LanternTentsState {
  if (r < 0 || r >= board.rows || c < 0 || c >= board.cols) return state;
  if (buildTreeSet(board).has(tentKey(r, c))) return state;
  if (state.marks[r][c] === value) return state;

  const prevSnap = cloneTentSnapshot(state.marks);
  const nextMarks = state.marks.map((row) => [...row]);
  nextMarks[r][c] = value;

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
 * Cycles an open meadow cell:
 *  - 'tent' tool:  0 (empty) -> 1 (brass lantern tent) -> 2 (grass ×) -> 0 (empty)
 *  - 'grass' tool: 2 (grass ×) -> 0 (empty); 0 or 1 -> 2 (grass ×)
 */
export function cycleTentCell(
  state: LanternTentsState,
  board: LanternTentsBoard,
  r: number,
  c: number,
  toolOverride?: TentsTool,
): LanternTentsState {
  if (r < 0 || r >= board.rows || c < 0 || c >= board.cols) return state;
  if (buildTreeSet(board).has(tentKey(r, c))) return state;
  const cur = state.marks[r][c];
  const mode = toolOverride ?? state.tool;
  const nextVal: TentsCellMark =
    mode === 'grass'
      ? cur === 2
        ? 0
        : 2
      : cur === 0
        ? 1
        : cur === 1
          ? 2
          : 0;
  return setTentCell(state, board, r, c, nextVal, true);
}

/** Collapses a multi-cell drag paint stroke into ONE Undo history snapshot */
export function commitTentStroke(
  beforeSnapshot: TentsSnapshot,
  afterState: LanternTentsState,
): LanternTentsState {
  if (tentMarksEqual(beforeSnapshot.marks, afterState.marks)) {
    return afterState;
  }
  return {
    ...afterState,
    undoStack: [
      ...afterState.undoStack.slice(-(MAX_UNDO_STEPS - 1)),
      cloneTentSnapshot(beforeSnapshot.marks),
    ],
    redoStack: [],
  };
}

export function setLanternTentsTool(
  state: LanternTentsState,
  tool: TentsTool,
): LanternTentsState {
  if (state.tool === tool) return state;
  return { ...state, tool };
}

/** 1-tap Auto-Grass: fills every remaining empty meadow tile in a satisfied row with grass (×) */
export function autoGrassRow(
  state: LanternTentsState,
  board: LanternTentsBoard,
  r: number,
): LanternTentsState {
  if (r < 0 || r >= board.rows) return state;
  const ev = evaluateLanternTents(state, board);
  if (ev.rowStatus[r] !== 'satisfied') return state;

  let changed = false;
  const nextMarks = state.marks.map((row) => [...row]);
  for (let c = 0; c < board.cols; c++) {
    if (!ev.treeSet.has(tentKey(r, c)) && nextMarks[r][c] === 0) {
      nextMarks[r][c] = 2;
      changed = true;
    }
  }
  if (!changed) return state;
  return {
    ...state,
    marks: nextMarks,
    undoStack: [...state.undoStack.slice(-(MAX_UNDO_STEPS - 1)), cloneTentSnapshot(state.marks)],
    redoStack: [],
  };
}

/** 1-tap Auto-Grass: fills every remaining empty meadow tile in a satisfied column with grass (×) */
export function autoGrassCol(
  state: LanternTentsState,
  board: LanternTentsBoard,
  c: number,
): LanternTentsState {
  if (c < 0 || c >= board.cols) return state;
  const ev = evaluateLanternTents(state, board);
  if (ev.colStatus[c] !== 'satisfied') return state;

  let changed = false;
  const nextMarks = state.marks.map((row) => [...row]);
  for (let r = 0; r < board.rows; r++) {
    if (!ev.treeSet.has(tentKey(r, c)) && nextMarks[r][c] === 0) {
      nextMarks[r][c] = 2;
      changed = true;
    }
  }
  if (!changed) return state;
  return {
    ...state,
    marks: nextMarks,
    undoStack: [...state.undoStack.slice(-(MAX_UNDO_STEPS - 1)), cloneTentSnapshot(state.marks)],
    redoStack: [],
  };
}

export function undoLanternTents(state: LanternTentsState): LanternTentsState {
  if (state.undoStack.length === 0) return state;
  const prev = state.undoStack[state.undoStack.length - 1];
  return {
    ...state,
    marks: cloneTentSnapshot(prev.marks).marks,
    undoStack: state.undoStack.slice(0, -1),
    redoStack: [...state.redoStack.slice(-(MAX_UNDO_STEPS - 1)), cloneTentSnapshot(state.marks)],
  };
}

export function redoLanternTents(state: LanternTentsState): LanternTentsState {
  if (state.redoStack.length === 0) return state;
  const next = state.redoStack[state.redoStack.length - 1];
  return {
    ...state,
    marks: cloneTentSnapshot(next.marks).marks,
    undoStack: [...state.undoStack.slice(-(MAX_UNDO_STEPS - 1)), cloneTentSnapshot(state.marks)],
    redoStack: state.redoStack.slice(0, -1),
  };
}

export function computeLanternTentsProgressPercent(
  state: Pick<LanternTentsState, 'marks'>,
  board: LanternTentsBoard,
): number {
  const ev = evaluateLanternTents(state, board);
  if (ev.isSolved) return 100;
  const solSet = new Set(board.solutionTents.map(([r, c]) => tentKey(r, c)));
  let correct = 0;
  let wrong = 0;
  for (const [r, c] of ev.placedTents) {
    if (solSet.has(tentKey(r, c))) correct += 1;
    else wrong += 1;
  }
  if (board.solutionTents.length === 0) return 0;
  const net = Math.max(0, correct - wrong * 0.5);
  return Math.min(99, Math.round((net / board.solutionTents.length) * 100));
}

/**
 * Smart non-spoiler 1-cell Hint:
 *  1. First removes 1 wrongly placed tent (turning it into grass ×), prioritizing colliding/orphan/overshoot tents.
 *  2. Otherwise pitches 1 missing solution tent cleanly.
 */
export function applyLanternTentsHint(
  state: LanternTentsState,
  board: LanternTentsBoard,
): TentsHintResult {
  const ev = evaluateLanternTents(state, board);
  if (ev.isSolved) {
    return { state, cell: null, action: 'already-solved' };
  }

  const solSet = new Set(board.solutionTents.map(([r, c]) => tentKey(r, c)));

  // Pass 1: Remove 1 erroneous tent
  let worstWrong: { r: number; c: number; score: number } | null = null;
  for (const [r, c] of ev.placedTents) {
    const k = tentKey(r, c);
    if (!solSet.has(k)) {
      let score = 10;
      if (ev.collidingTentKeys.has(k)) score += 80;
      if (ev.orphanTentKeys.has(k)) score += 60;
      if (ev.rowStatus[r] === 'over' || ev.colStatus[c] === 'over') score += 50;
      if (!worstWrong || score > worstWrong.score) {
        worstWrong = { r, c, score };
      }
    }
  }
  if (worstWrong) {
    const nextState = setTentCell(state, board, worstWrong.r, worstWrong.c, 2, true);
    return {
      state: { ...nextState, hintsUsed: state.hintsUsed + 1 },
      cell: { r: worstWrong.r, c: worstWrong.c },
      action: 'removed-wrong',
    };
  }

  // Pass 2: Pitch 1 missing solution tent (preferring one erroneously marked grass ×, or high-clue lane)
  let bestMissing: { r: number; c: number; score: number } | null = null;
  for (const [r, c] of board.solutionTents) {
    if (state.marks[r][c] === 1) continue;
    let score = (board.rowClues[r] ?? 0) + (board.colClues[c] ?? 0);
    if (state.marks[r][c] === 2) score += 30;
    if (!bestMissing || score > bestMissing.score) {
      bestMissing = { r, c, score };
    }
  }
  if (bestMissing) {
    const nextState = setTentCell(state, board, bestMissing.r, bestMissing.c, 1, true);
    return {
      state: { ...nextState, hintsUsed: state.hintsUsed + 1 },
      cell: { r: bestMissing.r, c: bestMissing.c },
      action: 'pitched-tent',
    };
  }

  return { state, cell: null, action: 'already-solved' };
}
