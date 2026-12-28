/**
 * Game #27: Brass Filigree (Nikoli Slitherlink) — Deterministic Loop Engine
 *
 * Pure graph-theoretic Slitherlink evaluator:
 *  - Exact single closed-loop topology check (all touched vertices degree === 2, 1 connected component)
 *  - Branch violation detection (vertex degree > 2 -> crimson pin alert)
 *  - Premature closed mini-loop detection (closed sub-loop when other edges or unsolved clues remain)
 *  - Clue satisfaction accounting (0-3)
 *  - Tactile 3-state cycling (0=empty -> 1=brass wire -> 2=ruled-out cross) + single-snapshot drag strokes
 *  - Smart non-spoiler 1-edge Hint + full multi-step Undo/Redo (including post-solve)
 */

import {
  BRASS_FILIGREE_SEED_BOARDS,
  type BrassFiligreeBoard,
  type BrassFiligreeData,
  type FiligreeClue,
} from './seeds';

export { BRASS_FILIGREE_SEED_BOARDS };
export type { BrassFiligreeBoard, BrassFiligreeData, FiligreeClue };

/** 0 = empty, 1 = brass filigree wire, 2 = ruled-out cross (×) */
export type FiligreeEdgeMark = 0 | 1 | 2;
export type FiligreeOrientation = 'h' | 'v';
export type FiligreeTool = 'line' | 'cross';
export type FiligreeClueStatus = 'under' | 'satisfied' | 'over';

export interface FiligreeEdgeRef {
  orientation: FiligreeOrientation;
  r: number;
  c: number;
}

export interface FiligreeSnapshot {
  edgesH: FiligreeEdgeMark[][];
  edgesV: FiligreeEdgeMark[][];
}

export interface BrassFiligreeState {
  /** (rows + 1) x cols */
  edgesH: FiligreeEdgeMark[][];
  /** rows x (cols + 1) */
  edgesV: FiligreeEdgeMark[][];
  tool: FiligreeTool;
  undoStack: FiligreeSnapshot[];
  redoStack: FiligreeSnapshot[];
  hintsUsed: number;
  replayIndex: number;
  boardId?: string;
}

export interface FiligreeLoopComponent {
  vertices: Array<readonly [number, number]>;
  edges: string[];
  isClosedLoop: boolean;
}

export interface BrassFiligreeEvaluation {
  clueCounts: number[][];
  clueStatus: Array<Array<FiligreeClueStatus | null>>;
  satisfiedClueCount: number;
  totalClueCount: number;
  overClueCells: Array<readonly [number, number]>;
  /** (rows + 1) x (cols + 1) vertex degrees */
  vertexDegrees: number[][];
  /** Vertices with degree > 2 (illegal branch/fork) */
  branchVertices: Array<readonly [number, number]>;
  /** Vertices with degree === 1 (open loose ends) */
  openEndVertices: Array<readonly [number, number]>;
  /** Connected components of drawn brass edges */
  components: FiligreeLoopComponent[];
  /** Edges belonging to any premature closed mini-loop */
  prematureLoopEdges: Set<string>;
  totalDrawnEdges: number;
  solutionEdgeCount: number;
  allCluesSatisfied: boolean;
  isSingleClosedLoop: boolean;
  isSolved: boolean;
}

export interface FiligreeHintResult {
  state: BrassFiligreeState;
  edgeKey: string | null;
  edgeRef: FiligreeEdgeRef | null;
  action: 'already-solved' | 'removed-wrong' | 'placed-wire';
}

export const BRASS_FILIGREE_WIT = {
  branchQuip: 'Brass wires cannot fork—keep every pin to at most two strands.',
  miniLoopQuip: 'Mini-loop detected—weave ONE grand closed loop around all clues.',
  overClueQuip: 'One numbered plaque has too many brass wires touching it.',
  halfwayQuip: 'The brass band is taking shape—mind the corners.',
  winQuip: 'One unbroken brass band—every pin seated to the mark.',
} as const;

const MAX_UNDO_STEPS = 120;

export function makeFiligreeEdgeKey(
  orientation: FiligreeOrientation,
  r: number,
  c: number,
): string {
  return `${orientation}:${r}:${c}`;
}

export function parseFiligreeEdgeKey(key: string): FiligreeEdgeRef | null {
  const parts = key.split(':');
  if (parts.length !== 3) return null;
  const orientation = parts[0];
  if (orientation !== 'h' && orientation !== 'v') return null;
  const r = Number(parts[1]);
  const c = Number(parts[2]);
  if (!Number.isInteger(r) || !Number.isInteger(c) || r < 0 || c < 0) return null;
  return { orientation, r, c };
}

export function getBrassFiligreeSeedPool(primary?: BrassFiligreeData): BrassFiligreeBoard[] {
  const pool: BrassFiligreeBoard[] = [];
  const seen = new Set<string>();
  const add = (board: BrassFiligreeBoard | undefined) => {
    if (!board || seen.has(board.id)) return;
    seen.add(board.id);
    pool.push({
      id: board.id,
      difficulty: board.difficulty,
      title: board.title,
      subtitle: board.subtitle,
      rows: board.rows,
      cols: board.cols,
      clues: board.clues,
      solutionH: board.solutionH,
      solutionV: board.solutionV,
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
  for (const seed of BRASS_FILIGREE_SEED_BOARDS) {
    add(seed);
  }
  return pool;
}

export function createEmptyEdgeGrids(rows: number, cols: number): FiligreeSnapshot {
  const edgesH: FiligreeEdgeMark[][] = Array.from({ length: rows + 1 }, () =>
    Array.from({ length: cols }, () => 0 as FiligreeEdgeMark),
  );
  const edgesV: FiligreeEdgeMark[][] = Array.from({ length: rows }, () =>
    Array.from({ length: cols + 1 }, () => 0 as FiligreeEdgeMark),
  );
  return { edgesH, edgesV };
}

export function cloneFiligreeSnapshot(snap: FiligreeSnapshot): FiligreeSnapshot {
  return {
    edgesH: snap.edgesH.map((row) => [...row]),
    edgesV: snap.edgesV.map((row) => [...row]),
  };
}

export function snapshotsEqual(a: FiligreeSnapshot, b: FiligreeSnapshot): boolean {
  if (a.edgesH.length !== b.edgesH.length || a.edgesV.length !== b.edgesV.length) return false;
  for (let r = 0; r < a.edgesH.length; r++) {
    for (let c = 0; c < a.edgesH[r].length; c++) {
      if (a.edgesH[r][c] !== b.edgesH[r][c]) return false;
    }
  }
  for (let r = 0; r < a.edgesV.length; r++) {
    for (let c = 0; c < a.edgesV[r].length; c++) {
      if (a.edgesV[r][c] !== b.edgesV[r][c]) return false;
    }
  }
  return true;
}

export function createInitialFiligreeState(
  puzzle: BrassFiligreeBoard,
  replayIndex = 0,
): BrassFiligreeState {
  const { edgesH, edgesV } = createEmptyEdgeGrids(puzzle.rows, puzzle.cols);
  return {
    edgesH,
    edgesV,
    tool: 'line',
    undoStack: [],
    redoStack: [],
    hintsUsed: 0,
    replayIndex,
  };
}

function sanitizeEdgeGrid(
  raw: unknown,
  expectedRows: number,
  expectedCols: number,
): FiligreeEdgeMark[][] {
  const out: FiligreeEdgeMark[][] = Array.from({ length: expectedRows }, () =>
    Array.from({ length: expectedCols }, () => 0 as FiligreeEdgeMark),
  );
  if (!Array.isArray(raw)) return out;
  for (let r = 0; r < Math.min(expectedRows, raw.length); r++) {
    const row = raw[r];
    if (!Array.isArray(row)) continue;
    for (let c = 0; c < Math.min(expectedCols, row.length); c++) {
      const v = row[c];
      if (v === 1 || v === 2) {
        out[r][c] = v;
      }
    }
  }
  return out;
}

export function hydrateFiligreeState(
  puzzle: BrassFiligreeBoard,
  saved: BrassFiligreeState | null | undefined,
  replayIndex = 0,
): BrassFiligreeState {
  if (!saved || (saved.boardId && saved.boardId !== puzzle.id)) {
    return { ...createInitialFiligreeState(puzzle, replayIndex), boardId: puzzle.id };
  }
  const edgesH = sanitizeEdgeGrid(saved.edgesH, puzzle.rows + 1, puzzle.cols);
  const edgesV = sanitizeEdgeGrid(saved.edgesV, puzzle.rows, puzzle.cols + 1);
  const tool: FiligreeTool = saved.tool === 'cross' ? 'cross' : 'line';
  const sanitizeStack = (rawStack: unknown): FiligreeSnapshot[] => {
    if (!Array.isArray(rawStack)) return [];
    return rawStack.slice(-MAX_UNDO_STEPS).map((entry) => {
      const rec = entry as Partial<FiligreeSnapshot> | null;
      return {
        edgesH: sanitizeEdgeGrid(rec?.edgesH, puzzle.rows + 1, puzzle.cols),
        edgesV: sanitizeEdgeGrid(rec?.edgesV, puzzle.rows, puzzle.cols + 1),
      };
    });
  };
  return {
    edgesH,
    edgesV,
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

export function getFiligreeEdgeValue(
  state: Pick<BrassFiligreeState, 'edgesH' | 'edgesV'>,
  orientation: FiligreeOrientation,
  r: number,
  c: number,
): FiligreeEdgeMark {
  if (orientation === 'h') {
    return state.edgesH[r]?.[c] ?? 0;
  }
  return state.edgesV[r]?.[c] ?? 0;
}

function isValidEdgeCoord(
  puzzle: BrassFiligreeBoard,
  orientation: FiligreeOrientation,
  r: number,
  c: number,
): boolean {
  if (orientation === 'h') {
    return r >= 0 && r <= puzzle.rows && c >= 0 && c < puzzle.cols;
  }
  return r >= 0 && r < puzzle.rows && c >= 0 && c <= puzzle.cols;
}

export function setFiligreeEdge(
  state: BrassFiligreeState,
  puzzle: BrassFiligreeBoard,
  orientation: FiligreeOrientation,
  r: number,
  c: number,
  value: FiligreeEdgeMark,
  pushUndo = true,
): BrassFiligreeState {
  if (!isValidEdgeCoord(puzzle, orientation, r, c)) return state;
  const current = getFiligreeEdgeValue(state, orientation, r, c);
  if (current === value) return state;

  const nextSnap = cloneFiligreeSnapshot({ edgesH: state.edgesH, edgesV: state.edgesV });
  if (orientation === 'h') {
    nextSnap.edgesH[r][c] = value;
  } else {
    nextSnap.edgesV[r][c] = value;
  }

  if (!pushUndo) {
    return {
      ...state,
      edgesH: nextSnap.edgesH,
      edgesV: nextSnap.edgesV,
    };
  }

  const prevSnap = cloneFiligreeSnapshot({ edgesH: state.edgesH, edgesV: state.edgesV });
  return {
    ...state,
    edgesH: nextSnap.edgesH,
    edgesV: nextSnap.edgesV,
    undoStack: [...state.undoStack.slice(-(MAX_UNDO_STEPS - 1)), prevSnap],
    redoStack: [],
  };
}

/**
 * Cycles an edge according to the active tool:
 *  - 'line' tool:  0 (empty) -> 1 (brass wire) -> 2 (ruled-out ×) -> 0 (empty)
 *  - 'cross' tool: 2 (ruled-out ×) -> 0 (empty); 0 or 1 -> 2 (ruled-out ×)
 */
export function cycleFiligreeEdge(
  state: BrassFiligreeState,
  puzzle: BrassFiligreeBoard,
  orientation: FiligreeOrientation,
  r: number,
  c: number,
  toolOverride?: FiligreeTool,
): BrassFiligreeState {
  if (!isValidEdgeCoord(puzzle, orientation, r, c)) return state;
  const current = getFiligreeEdgeValue(state, orientation, r, c);
  const mode = toolOverride ?? state.tool;
  const nextVal: FiligreeEdgeMark =
    mode === 'cross'
      ? current === 2
        ? 0
        : 2
      : current === 0
        ? 1
        : current === 1
          ? 2
          : 0;
  return setFiligreeEdge(state, puzzle, orientation, r, c, nextVal, true);
}

/**
 * Wraps a multi-edge drag stroke into ONE clean Undo history entry.
 */
export function commitFiligreeStroke(
  beforeSnapshot: FiligreeSnapshot,
  afterState: BrassFiligreeState,
): BrassFiligreeState {
  const afterSnap: FiligreeSnapshot = {
    edgesH: afterState.edgesH,
    edgesV: afterState.edgesV,
  };
  if (snapshotsEqual(beforeSnapshot, afterSnap)) {
    return afterState;
  }
  return {
    ...afterState,
    undoStack: [
      ...afterState.undoStack.slice(-(MAX_UNDO_STEPS - 1)),
      cloneFiligreeSnapshot(beforeSnapshot),
    ],
    redoStack: [],
  };
}

export function setFiligreeTool(state: BrassFiligreeState, tool: FiligreeTool): BrassFiligreeState {
  if (state.tool === tool) return state;
  return { ...state, tool };
}

export function undoFiligree(state: BrassFiligreeState): BrassFiligreeState {
  if (state.undoStack.length === 0) return state;
  const prev = state.undoStack[state.undoStack.length - 1];
  const currentSnap = cloneFiligreeSnapshot({ edgesH: state.edgesH, edgesV: state.edgesV });
  return {
    ...state,
    edgesH: cloneFiligreeSnapshot(prev).edgesH,
    edgesV: cloneFiligreeSnapshot(prev).edgesV,
    undoStack: state.undoStack.slice(0, -1),
    redoStack: [...state.redoStack.slice(-(MAX_UNDO_STEPS - 1)), currentSnap],
  };
}

export function redoFiligree(state: BrassFiligreeState): BrassFiligreeState {
  if (state.redoStack.length === 0) return state;
  const next = state.redoStack[state.redoStack.length - 1];
  const currentSnap = cloneFiligreeSnapshot({ edgesH: state.edgesH, edgesV: state.edgesV });
  return {
    ...state,
    edgesH: cloneFiligreeSnapshot(next).edgesH,
    edgesV: cloneFiligreeSnapshot(next).edgesV,
    undoStack: [...state.undoStack.slice(-(MAX_UNDO_STEPS - 1)), currentSnap],
    redoStack: state.redoStack.slice(0, -1),
  };
}

export function evaluateBrassFiligree(
  state: Pick<BrassFiligreeState, 'edgesH' | 'edgesV'>,
  puzzle: BrassFiligreeBoard,
): BrassFiligreeEvaluation {
  const { rows, cols } = puzzle;

  // 1. Clue cell accounting
  const clueCounts: number[][] = [];
  const clueStatus: Array<Array<FiligreeClueStatus | null>> = [];
  const overClueCells: Array<readonly [number, number]> = [];
  let satisfiedClueCount = 0;
  let totalClueCount = 0;

  for (let r = 0; r < rows; r++) {
    const countRow: number[] = [];
    const statusRow: Array<FiligreeClueStatus | null> = [];
    for (let c = 0; c < cols; c++) {
      const top = state.edgesH[r]?.[c] === 1 ? 1 : 0;
      const bottom = state.edgesH[r + 1]?.[c] === 1 ? 1 : 0;
      const left = state.edgesV[r]?.[c] === 1 ? 1 : 0;
      const right = state.edgesV[r]?.[c + 1] === 1 ? 1 : 0;
      const count = top + bottom + left + right;
      countRow.push(count);

      const clue = puzzle.clues[r]?.[c] ?? null;
      if (clue === null) {
        statusRow.push(null);
      } else {
        totalClueCount += 1;
        if (count > clue) {
          statusRow.push('over');
          overClueCells.push([r, c]);
        } else if (count === clue) {
          statusRow.push('satisfied');
          satisfiedClueCount += 1;
        } else {
          statusRow.push('under');
        }
      }
    }
    clueCounts.push(countRow);
    clueStatus.push(statusRow);
  }

  // 2. Vertex degree & adjacency graph for drawn edges (value === 1)
  const vertexDegrees: number[][] = Array.from({ length: rows + 1 }, () =>
    Array.from({ length: cols + 1 }, () => 0),
  );
  const adj = new Map<string, Array<{ to: string; edgeKey: string }>>();
  const addAdj = (u: string, v: string, edgeKey: string) => {
    const listU = adj.get(u) ?? [];
    listU.push({ to: v, edgeKey });
    adj.set(u, listU);
    const listV = adj.get(v) ?? [];
    listV.push({ to: u, edgeKey });
    adj.set(v, listV);
  };

  let totalDrawnEdges = 0;
  let solutionEdgeCount = 0;

  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (puzzle.solutionH[r]?.[c] === 1) solutionEdgeCount += 1;
      if (state.edgesH[r]?.[c] === 1) {
        totalDrawnEdges += 1;
        vertexDegrees[r][c] += 1;
        vertexDegrees[r][c + 1] += 1;
        addAdj(`${r},${c}`, `${r},${c + 1}`, makeFiligreeEdgeKey('h', r, c));
      }
    }
  }
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c <= cols; c++) {
      if (puzzle.solutionV[r]?.[c] === 1) solutionEdgeCount += 1;
      if (state.edgesV[r]?.[c] === 1) {
        totalDrawnEdges += 1;
        vertexDegrees[r][c] += 1;
        vertexDegrees[r + 1][c] += 1;
        addAdj(`${r},${c}`, `${r + 1},${c}`, makeFiligreeEdgeKey('v', r, c));
      }
    }
  }

  const branchVertices: Array<readonly [number, number]> = [];
  const openEndVertices: Array<readonly [number, number]> = [];
  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c <= cols; c++) {
      const deg = vertexDegrees[r][c];
      if (deg > 2) branchVertices.push([r, c]);
      else if (deg === 1) openEndVertices.push([r, c]);
    }
  }

  // 3. Connected components & loop classification
  const visited = new Set<string>();
  const components: FiligreeLoopComponent[] = [];

  for (const startKey of adj.keys()) {
    if (visited.has(startKey)) continue;
    const queue = [startKey];
    visited.add(startKey);
    const compVertices: Array<readonly [number, number]> = [];
    const compEdgeSet = new Set<string>();
    let allDegTwo = true;

    while (queue.length > 0) {
      const cur = queue.shift()!;
      const [vrStr, vcStr] = cur.split(',');
      const vr = Number(vrStr);
      const vc = Number(vcStr);
      compVertices.push([vr, vc]);
      if (vertexDegrees[vr][vc] !== 2) {
        allDegTwo = false;
      }
      for (const { to, edgeKey } of adj.get(cur) ?? []) {
        compEdgeSet.add(edgeKey);
        if (!visited.has(to)) {
          visited.add(to);
          queue.push(to);
        }
      }
    }

    components.push({
      vertices: compVertices,
      edges: Array.from(compEdgeSet),
      isClosedLoop: allDegTwo && compEdgeSet.size >= 4,
    });
  }

  const allCluesSatisfied = satisfiedClueCount === totalClueCount && overClueCells.length === 0;
  const isSingleClosedLoop =
    totalDrawnEdges >= 4 &&
    branchVertices.length === 0 &&
    openEndVertices.length === 0 &&
    components.length === 1 &&
    components[0].isClosedLoop;

  const isSolved = allCluesSatisfied && isSingleClosedLoop;

  // 4. Premature mini-loop flagging: any closed component when the board is NOT solved
  const prematureLoopEdges = new Set<string>();
  if (!isSolved) {
    for (const comp of components) {
      if (comp.isClosedLoop) {
        for (const ek of comp.edges) {
          prematureLoopEdges.add(ek);
        }
      }
    }
  }

  return {
    clueCounts,
    clueStatus,
    satisfiedClueCount,
    totalClueCount,
    overClueCells,
    vertexDegrees,
    branchVertices,
    openEndVertices,
    components,
    prematureLoopEdges,
    totalDrawnEdges,
    solutionEdgeCount,
    allCluesSatisfied,
    isSingleClosedLoop,
    isSolved,
  };
}

export function computeFiligreeProgressPercent(
  state: Pick<BrassFiligreeState, 'edgesH' | 'edgesV'>,
  puzzle: BrassFiligreeBoard,
): number {
  const ev = evaluateBrassFiligree(state, puzzle);
  if (ev.isSolved) return 100;
  let correctSolutionWires = 0;
  let wrongWires = 0;
  for (let r = 0; r <= puzzle.rows; r++) {
    for (let c = 0; c < puzzle.cols; c++) {
      const drawn = state.edgesH[r]?.[c] === 1;
      const sol = puzzle.solutionH[r]?.[c] === 1;
      if (drawn && sol) correctSolutionWires += 1;
      else if (drawn && !sol) wrongWires += 1;
    }
  }
  for (let r = 0; r < puzzle.rows; r++) {
    for (let c = 0; c <= puzzle.cols; c++) {
      const drawn = state.edgesV[r]?.[c] === 1;
      const sol = puzzle.solutionV[r]?.[c] === 1;
      if (drawn && sol) correctSolutionWires += 1;
      else if (drawn && !sol) wrongWires += 1;
    }
  }
  if (ev.solutionEdgeCount <= 0) return 0;
  const net = Math.max(0, correctSolutionWires - wrongWires * 0.5);
  return Math.min(99, Math.round((net / ev.solutionEdgeCount) * 100));
}

/**
 * Smart non-spoiler 1-edge Hint:
 *  1. First removes 1 erroneously placed brass wire (prioritizing branches, premature loops, or over-filled clues).
 *  2. Otherwise places 1 missing solution wire (prioritizing unsatisfied 3-clues, then loose degree-1 tips, then remaining edges).
 */
export function applyFiligreeHint(
  state: BrassFiligreeState,
  puzzle: BrassFiligreeBoard,
): FiligreeHintResult {
  const ev = evaluateBrassFiligree(state, puzzle);
  if (ev.isSolved) {
    return { state, edgeKey: null, edgeRef: null, action: 'already-solved' };
  }

  const branchSet = new Set(ev.branchVertices.map(([r, c]) => `${r},${c}`));
  const openSet = new Set(ev.openEndVertices.map(([r, c]) => `${r},${c}`));

  // Pass 1: Look for wrongly placed brass wires
  interface ScoredEdge {
    ref: FiligreeEdgeRef;
    score: number;
  }
  const wrongCandidates: ScoredEdge[] = [];
  const missingCandidates: ScoredEdge[] = [];

  const scoreEdge = (orientation: FiligreeOrientation, r: number, c: number, isWrong: boolean) => {
    const v1 = `${r},${c}`;
    const v2 = orientation === 'h' ? `${r},${c + 1}` : `${r + 1},${c}`;
    const ek = makeFiligreeEdgeKey(orientation, r, c);
    let score = 0;

    // Adjacent clue cells
    const adjCells: Array<[number, number]> =
      orientation === 'h'
        ? [
            [r - 1, c],
            [r, c],
          ]
        : [
            [r, c - 1],
            [r, c],
          ];

    if (isWrong) {
      if (ev.prematureLoopEdges.has(ek)) score += 100;
      if (branchSet.has(v1) || branchSet.has(v2)) score += 80;
      for (const [cr, cc] of adjCells) {
        if (cr >= 0 && cr < puzzle.rows && cc >= 0 && cc < puzzle.cols) {
          if (ev.clueStatus[cr][cc] === 'over') score += 60;
          if (puzzle.clues[cr][cc] === 0) score += 50;
        }
      }
      wrongCandidates.push({ ref: { orientation, r, c }, score });
    } else {
      // Missing solution edge
      if (openSet.has(v1) || openSet.has(v2)) score += 45;
      for (const [cr, cc] of adjCells) {
        if (cr >= 0 && cr < puzzle.rows && cc >= 0 && cc < puzzle.cols) {
          const cl = puzzle.clues[cr][cc];
          if (cl === 3 && ev.clueStatus[cr][cc] === 'under') score += 70;
          else if (cl === 2 && ev.clueStatus[cr][cc] === 'under') score += 35;
          else if (cl === 1 && ev.clueStatus[cr][cc] === 'under') score += 20;
        }
      }
      // Slight preference if user erroneously marked × on a solution edge
      if (getFiligreeEdgeValue(state, orientation, r, c) === 2) score += 25;
      missingCandidates.push({ ref: { orientation, r, c }, score });
    }
  };

  for (let r = 0; r <= puzzle.rows; r++) {
    for (let c = 0; c < puzzle.cols; c++) {
      const drawn = state.edgesH[r]?.[c] === 1;
      const sol = puzzle.solutionH[r]?.[c] === 1;
      if (drawn && !sol) scoreEdge('h', r, c, true);
      else if (!drawn && sol) scoreEdge('h', r, c, false);
    }
  }
  for (let r = 0; r < puzzle.rows; r++) {
    for (let c = 0; c <= puzzle.cols; c++) {
      const drawn = state.edgesV[r]?.[c] === 1;
      const sol = puzzle.solutionV[r]?.[c] === 1;
      if (drawn && !sol) scoreEdge('v', r, c, true);
      else if (!drawn && sol) scoreEdge('v', r, c, false);
    }
  }

  if (wrongCandidates.length > 0) {
    wrongCandidates.sort((a, b) => b.score - a.score);
    const pick = wrongCandidates[0].ref;
    const nextState = setFiligreeEdge(state, puzzle, pick.orientation, pick.r, pick.c, 2, true);
    return {
      state: { ...nextState, hintsUsed: state.hintsUsed + 1 },
      edgeKey: makeFiligreeEdgeKey(pick.orientation, pick.r, pick.c),
      edgeRef: pick,
      action: 'removed-wrong',
    };
  }

  if (missingCandidates.length > 0) {
    missingCandidates.sort((a, b) => b.score - a.score);
    const pick = missingCandidates[0].ref;
    const nextState = setFiligreeEdge(state, puzzle, pick.orientation, pick.r, pick.c, 1, true);
    return {
      state: { ...nextState, hintsUsed: state.hintsUsed + 1 },
      edgeKey: makeFiligreeEdgeKey(pick.orientation, pick.r, pick.c),
      edgeRef: pick,
      action: 'placed-wire',
    };
  }

  return { state, edgeKey: null, edgeRef: null, action: 'already-solved' };
}
