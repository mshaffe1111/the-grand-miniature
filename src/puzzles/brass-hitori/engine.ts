/**
 * Game #34: Brass Hitori (Classic Nikoli Hitori) — Pure Deterministic 3-Rule Engine
 *
 * Evaluates all 3 canonical Nikoli Hitori laws live on every move:
 *  1. Unshaded duplicates: no number appears twice unshaded in the same row or column
 *  2. Shaded separation: no two shaded squares touch orthogonally (N/E/S/W)
 *  3. White connectivity: all unshaded squares form ONE single orthogonally connected component (live BFS)
 *
 * Tactile controls:
 *  - Cycle open (0) -> shaded walnut stamp (1) -> circled keep ring (2) -> open (0)
 *  - Explicit Shade | Keep | Clear tool selection + multi-step Undo/Redo (including post-solve)
 *  - Smart non-spoiler 1-cell Hint
 */

import {
  BRASS_HITORI_SEED_BOARDS,
  type BrassHitoriBoard,
  type BrassHitoriData,
  type HitoriCoord,
} from './seeds';

export { BRASS_HITORI_SEED_BOARDS };
export type { BrassHitoriBoard, BrassHitoriData, HitoriCoord };

/** 0 = open unshaded, 1 = shaded dark walnut stamp, 2 = circled emerald-gold keep */
export type HitoriCellMark = 0 | 1 | 2;
export type HitoriTool = 'shade' | 'keep' | 'clear';

export interface HitoriSnapshot {
  marks: HitoriCellMark[][];
}

export interface BrassHitoriState {
  marks: HitoriCellMark[][];
  tool: HitoriTool;
  undoStack: HitoriSnapshot[];
  redoStack: HitoriSnapshot[];
  hintsUsed: number;
  replayIndex: number;
  boardId?: string;
}

export interface BrassHitoriEvaluation {
  /** Unshaded cells sharing a duplicate number in the same row or column */
  duplicateCells: Set<string>;
  /** Shaded cells orthogonally adjacent (N/E/S/W) to another shaded cell */
  adjacentShadedCells: Set<string>;
  /** Unshaded cells stranded in a disconnected pocket (smaller BFS components) */
  disconnectedWhiteCells: Set<string>;
  /** Connected components of unshaded cells sorted largest-first */
  whiteComponents: Array<Array<readonly [number, number]>>;
  shadedCount: number;
  isSolved: boolean;
}

export interface HitoriHintResult {
  state: BrassHitoriState;
  cell: { r: number; c: number } | null;
  action: 'already-solved' | 'unshaded-wrong' | 'shaded-cell';
}

export const BRASS_HITORI_WIT = {
  adjacentShadeQuip: 'Shaded stamps cannot touch orthogonally—keep N/E/S/W neighbors white!',
  disconnectedQuip: 'A white pocket got pinched off—all unshaded tiles must stay connected!',
  duplicateQuip: 'Duplicates still remain in a row or column—stamp one out.',
  halfwayQuip: 'Half the duplicates stamped out—watch those diagonal corridors.',
  winQuip: 'Spotless ledger—zero duplicates, zero touching stamps, one unbroken field!',
} as const;

const MAX_UNDO_STEPS = 120;
const DIRS4: ReadonlyArray<readonly [number, number]> = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
];

export function hitoriKey(r: number, c: number): string {
  return `${r},${c}`;
}

export function getBrassHitoriSeedPool(primary?: BrassHitoriData): BrassHitoriBoard[] {
  const pool: BrassHitoriBoard[] = [];
  const seen = new Set<string>();
  const add = (board: BrassHitoriBoard | undefined) => {
    if (!board || seen.has(board.id)) return;
    seen.add(board.id);
    pool.push({
      id: board.id,
      difficulty: board.difficulty,
      title: board.title,
      subtitle: board.subtitle,
      size: board.size,
      numbers: board.numbers.map((r) => [...r]),
      solutionShaded: board.solutionShaded.map(([r, c]) => [r, c] as HitoriCoord),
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
  for (const seed of BRASS_HITORI_SEED_BOARDS) {
    add(seed);
  }
  return pool;
}

export function createEmptyHitoriMarks(size: number): HitoriCellMark[][] {
  return Array.from({ length: size }, () =>
    Array.from({ length: size }, () => 0 as HitoriCellMark),
  );
}

export function cloneHitoriSnapshot(marks: HitoriCellMark[][]): HitoriSnapshot {
  return { marks: marks.map((r) => [...r]) };
}

export function createInitialHitoriState(
  board: BrassHitoriBoard,
  replayIndex = 0,
): BrassHitoriState {
  return {
    marks: createEmptyHitoriMarks(board.size),
    tool: 'shade',
    undoStack: [],
    redoStack: [],
    hintsUsed: 0,
    replayIndex,
    boardId: board.id,
  };
}

function sanitizeMarks(raw: unknown, size: number): HitoriCellMark[][] {
  const out = createEmptyHitoriMarks(size);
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

export function hydrateHitoriState(
  board: BrassHitoriBoard,
  saved: BrassHitoriState | null | undefined,
  replayIndex = 0,
): BrassHitoriState {
  if (!saved || (saved.boardId && saved.boardId !== board.id)) {
    return { ...createInitialHitoriState(board, replayIndex), boardId: board.id };
  }
  const marks = sanitizeMarks(saved.marks, board.size);
  const tool: HitoriTool =
    saved.tool === 'keep' || saved.tool === 'clear' ? saved.tool : 'shade';
  const sanitizeStack = (rawStack: unknown): HitoriSnapshot[] => {
    if (!Array.isArray(rawStack)) return [];
    return rawStack.slice(-MAX_UNDO_STEPS).map((entry) => {
      const rec = entry as Partial<HitoriSnapshot> | null;
      return { marks: sanitizeMarks(rec?.marks, board.size) };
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
    boardId: board.id,
  };
}

export function setHitoriCell(
  state: BrassHitoriState,
  board: BrassHitoriBoard,
  r: number,
  c: number,
  value: HitoriCellMark,
  pushUndo = true,
): BrassHitoriState {
  if (r < 0 || r >= board.size || c < 0 || c >= board.size) return state;
  if (state.marks[r][c] === value) return state;

  const prevSnap = cloneHitoriSnapshot(state.marks);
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
 * Cycles a square according to the active tool:
 *  - 'shade' tool: 0 (open) -> 1 (shaded walnut) -> 2 (circled emerald-gold) -> 0 (open)
 *  - 'keep' tool:  2 (circled) -> 0 (open); 0 or 1 -> 2 (circled)
 *  - 'clear' tool: any non-open -> 0 (open)
 */
export function cycleHitoriCell(
  state: BrassHitoriState,
  board: BrassHitoriBoard,
  r: number,
  c: number,
  toolOverride?: HitoriTool,
): BrassHitoriState {
  if (r < 0 || r >= board.size || c < 0 || c >= board.size) return state;
  const cur = state.marks[r][c];
  const mode = toolOverride ?? state.tool;
  if (mode === 'clear') {
    return setHitoriCell(state, board, r, c, 0, true);
  }
  const nextVal: HitoriCellMark =
    mode === 'keep'
      ? cur === 2
        ? 0
        : 2
      : cur === 0
        ? 1
        : cur === 1
          ? 2
          : 0;
  return setHitoriCell(state, board, r, c, nextVal, true);
}

export function setHitoriTool(state: BrassHitoriState, tool: HitoriTool): BrassHitoriState {
  if (state.tool === tool) return state;
  return { ...state, tool };
}

export function undoHitori(state: BrassHitoriState): BrassHitoriState {
  if (state.undoStack.length === 0) return state;
  const prev = state.undoStack[state.undoStack.length - 1];
  return {
    ...state,
    marks: cloneHitoriSnapshot(prev.marks).marks,
    undoStack: state.undoStack.slice(0, -1),
    redoStack: [...state.redoStack.slice(-(MAX_UNDO_STEPS - 1)), cloneHitoriSnapshot(state.marks)],
  };
}

export function redoHitori(state: BrassHitoriState): BrassHitoriState {
  if (state.redoStack.length === 0) return state;
  const next = state.redoStack[state.redoStack.length - 1];
  return {
    ...state,
    marks: cloneHitoriSnapshot(next.marks).marks,
    undoStack: [...state.undoStack.slice(-(MAX_UNDO_STEPS - 1)), cloneHitoriSnapshot(state.marks)],
    redoStack: state.redoStack.slice(0, -1),
  };
}

export function evaluateBrassHitori(
  state: Pick<BrassHitoriState, 'marks'>,
  board: BrassHitoriBoard,
): BrassHitoriEvaluation {
  const n = board.size;
  const duplicateCells = new Set<string>();
  const adjacentShadedCells = new Set<string>();
  let shadedCount = 0;

  // Rule 1: Unshaded row duplicates
  for (let r = 0; r < n; r++) {
    const byNum = new Map<number, number[]>();
    for (let c = 0; c < n; c++) {
      if (state.marks[r]?.[c] === 1) {
        shadedCount += 1;
        continue;
      }
      const num = board.numbers[r][c];
      const cols = byNum.get(num) ?? [];
      cols.push(c);
      byNum.set(num, cols);
    }
    for (const cols of byNum.values()) {
      if (cols.length > 1) {
        for (const c of cols) duplicateCells.add(hitoriKey(r, c));
      }
    }
  }

  // Rule 1: Unshaded column duplicates
  for (let c = 0; c < n; c++) {
    const byNum = new Map<number, number[]>();
    for (let r = 0; r < n; r++) {
      if (state.marks[r]?.[c] === 1) continue;
      const num = board.numbers[r][c];
      const rows = byNum.get(num) ?? [];
      rows.push(r);
      byNum.set(num, rows);
    }
    for (const rows of byNum.values()) {
      if (rows.length > 1) {
        for (const r of rows) duplicateCells.add(hitoriKey(r, c));
      }
    }
  }

  // Rule 2: Orthogonally adjacent shaded squares
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (state.marks[r]?.[c] !== 1) continue;
      if (r + 1 < n && state.marks[r + 1]?.[c] === 1) {
        adjacentShadedCells.add(hitoriKey(r, c));
        adjacentShadedCells.add(hitoriKey(r + 1, c));
      }
      if (c + 1 < n && state.marks[r]?.[c + 1] === 1) {
        adjacentShadedCells.add(hitoriKey(r, c));
        adjacentShadedCells.add(hitoriKey(r, c + 1));
      }
    }
  }

  // Rule 3: Live BFS white connectivity check
  const visited = Array.from({ length: n }, () => Array.from({ length: n }, () => false));
  const whiteComponents: Array<Array<readonly [number, number]>> = [];
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (state.marks[r]?.[c] === 1 || visited[r][c]) continue;
      const comp: Array<readonly [number, number]> = [];
      const queue: Array<[number, number]> = [[r, c]];
      visited[r][c] = true;
      while (queue.length > 0) {
        const [cr, cc] = queue.shift()!;
        comp.push([cr, cc]);
        for (const [dr, dc] of DIRS4) {
          const nr = cr + dr;
          const nc = cc + dc;
          if (
            nr >= 0 &&
            nr < n &&
            nc >= 0 &&
            nc < n &&
            state.marks[nr]?.[nc] !== 1 &&
            !visited[nr][nc]
          ) {
            visited[nr][nc] = true;
            queue.push([nr, nc]);
          }
        }
      }
      whiteComponents.push(comp);
    }
  }

  whiteComponents.sort((a, b) => b.length - a.length);
  const disconnectedWhiteCells = new Set<string>();
  for (let i = 1; i < whiteComponents.length; i++) {
    for (const [r, c] of whiteComponents[i]) {
      disconnectedWhiteCells.add(hitoriKey(r, c));
    }
  }

  const isSolved =
    duplicateCells.size === 0 &&
    adjacentShadedCells.size === 0 &&
    disconnectedWhiteCells.size === 0 &&
    whiteComponents.length === 1;

  return {
    duplicateCells,
    adjacentShadedCells,
    disconnectedWhiteCells,
    whiteComponents,
    shadedCount,
    isSolved,
  };
}

export function computeHitoriProgressPercent(
  state: Pick<BrassHitoriState, 'marks'>,
  board: BrassHitoriBoard,
): number {
  const ev = evaluateBrassHitori(state, board);
  if (ev.isSolved) return 100;
  const solSet = new Set(board.solutionShaded.map(([r, c]) => hitoriKey(r, c)));
  let correct = 0;
  let wrong = 0;
  for (let r = 0; r < board.size; r++) {
    for (let c = 0; c < board.size; c++) {
      if (state.marks[r]?.[c] === 1) {
        if (solSet.has(hitoriKey(r, c))) correct += 1;
        else wrong += 1;
      }
    }
  }
  if (board.solutionShaded.length === 0) return 0;
  const net = Math.max(0, correct - wrong * 0.5);
  return Math.min(99, Math.round((net / board.solutionShaded.length) * 100));
}

/**
 * Smart non-spoiler 1-cell Hint:
 *  1. First unshades 1 erroneously shaded square (converting it to a circled emerald keep!), prioritizing adjacent-shaded or disconnect-causing shades.
 *  2. Otherwise shades 1 missing canonical solution square (prioritizing active unshaded duplicates).
 */
export function applyHitoriHint(
  state: BrassHitoriState,
  board: BrassHitoriBoard,
): HitoriHintResult {
  const ev = evaluateBrassHitori(state, board);
  if (ev.isSolved) {
    return { state, cell: null, action: 'already-solved' };
  }

  const solSet = new Set(board.solutionShaded.map(([r, c]) => hitoriKey(r, c)));

  // Pass 1: Remove 1 wrongly shaded square
  let worstWrong: { r: number; c: number; score: number } | null = null;
  for (let r = 0; r < board.size; r++) {
    for (let c = 0; c < board.size; c++) {
      const k = hitoriKey(r, c);
      if (state.marks[r][c] === 1 && !solSet.has(k)) {
        let score = 10;
        if (ev.adjacentShadedCells.has(k)) score += 80;
        if (ev.disconnectedWhiteCells.size > 0) score += 40;
        if (!worstWrong || score > worstWrong.score) {
          worstWrong = { r, c, score };
        }
      }
    }
  }

  if (worstWrong) {
    const nextState = setHitoriCell(state, board, worstWrong.r, worstWrong.c, 2, true);
    return {
      state: { ...nextState, hintsUsed: state.hintsUsed + 1 },
      cell: { r: worstWrong.r, c: worstWrong.c },
      action: 'unshaded-wrong',
    };
  }

  // Pass 2: Shade 1 missing solution cell (preferring one currently in duplicateCells!)
  let bestMissing: { r: number; c: number; score: number } | null = null;
  for (const [r, c] of board.solutionShaded) {
    if (state.marks[r][c] === 1) continue;
    let score = ev.duplicateCells.has(hitoriKey(r, c)) ? 50 : 10;
    if (state.marks[r][c] === 2) score += 25;
    if (!bestMissing || score > bestMissing.score) {
      bestMissing = { r, c, score };
    }
  }

  if (bestMissing) {
    const nextState = setHitoriCell(state, board, bestMissing.r, bestMissing.c, 1, true);
    return {
      state: { ...nextState, hintsUsed: state.hintsUsed + 1 },
      cell: { r: bestMissing.r, c: bestMissing.c },
      action: 'shaded-cell',
    };
  }

  return { state, cell: null, action: 'already-solved' };
}
