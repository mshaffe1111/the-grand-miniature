import type { MazeZipData } from '../../contracts';

export interface PathCell {
  row: number;
  col: number;
}

export interface MazeZipState {
  path: PathCell[];
  hintsUsed: number;
  undoStack: PathCell[][];
  redoStack: PathCell[][];
}

export interface MazeZipAdvanceOutcome {
  state: MazeZipState;
  changed: boolean;
  backtracked: boolean;
  waypointReached: number | null;
  pitchRate: number;
  isNowSolved: boolean;
}

const MAX_UNDO_HISTORY = 80;

/** Wall bitmasks from contract: 1=N, 2=E, 4=S, 8=W */
const WALL_N = 1;
const WALL_E = 2;
const WALL_S = 4;
const WALL_W = 8;

function clonePath(path: PathCell[]): PathCell[] {
  return path.map((p) => ({ row: p.row, col: p.col }));
}

export function getSortedWaypoints(puzzle: MazeZipData) {
  return [...puzzle.waypoints].sort((a, b) => a.number - b.number);
}

export function getWaypointAt(
  puzzle: MazeZipData,
  row: number,
  col: number,
): { number: number; row: number; col: number } | null {
  return puzzle.waypoints.find((w) => w.row === row && w.col === col) ?? null;
}

export function createInitialMazeZipState(puzzle: MazeZipData): MazeZipState {
  const sorted = getSortedWaypoints(puzzle);
  const start = sorted[0] ?? { row: 0, col: 0 };
  return {
    path: [{ row: start.row, col: start.col }],
    hintsUsed: 0,
    undoStack: [],
    redoStack: [],
  };
}

export function hydrateMazeZipState(
  puzzle: MazeZipData,
  saved: MazeZipState | null | undefined,
): MazeZipState {
  const base = createInitialMazeZipState(puzzle);
  if (!saved || !Array.isArray(saved.path) || saved.path.length === 0) return base;
  const start = base.path[0];
  if (saved.path[0]?.row !== start.row || saved.path[0]?.col !== start.col) return base;

  const valid: PathCell[] = [start];
  const seen = new Set<string>([`${start.row},${start.col}`]);
  for (let i = 1; i < saved.path.length; i++) {
    const prev = valid[valid.length - 1];
    const cur = saved.path[i];
    if (!cur || typeof cur.row !== 'number' || typeof cur.col !== 'number') break;
    const key = `${cur.row},${cur.col}`;
    if (seen.has(key) || !canStepBetween(puzzle, prev.row, prev.col, cur.row, cur.col)) break;
    const nextCandidate = [...valid, { row: cur.row, col: cur.col }];
    if (!isWaypointOrderValid(nextCandidate, puzzle)) break;
    valid.push({ row: cur.row, col: cur.col });
    seen.add(key);
  }

  return {
    path: valid,
    hintsUsed: typeof saved.hintsUsed === 'number' ? saved.hintsUsed : 0,
    undoStack: Array.isArray(saved.undoStack) ? saved.undoStack.slice(-MAX_UNDO_HISTORY) : [],
    redoStack: Array.isArray(saved.redoStack) ? saved.redoStack.slice(-MAX_UNDO_HISTORY) : [],
  };
}

export function canStepBetween(
  puzzle: MazeZipData,
  r1: number,
  c1: number,
  r2: number,
  c2: number,
): boolean {
  if (
    r1 < 0 ||
    r1 >= puzzle.rows ||
    c1 < 0 ||
    c1 >= puzzle.cols ||
    r2 < 0 ||
    r2 >= puzzle.rows ||
    c2 < 0 ||
    c2 >= puzzle.cols
  ) {
    return false;
  }
  const dr = r2 - r1;
  const dc = c2 - c1;
  if (Math.abs(dr) + Math.abs(dc) !== 1) return false;

  if (!puzzle.walls) return true;
  const w1 = puzzle.walls[r1]?.[c1] ?? 0;
  const w2 = puzzle.walls[r2]?.[c2] ?? 0;

  if (dr === -1) return (w1 & WALL_N) === 0 && (w2 & WALL_S) === 0;
  if (dr === 1) return (w1 & WALL_S) === 0 && (w2 & WALL_N) === 0;
  if (dc === 1) return (w1 & WALL_E) === 0 && (w2 & WALL_W) === 0;
  if (dc === -1) return (w1 & WALL_W) === 0 && (w2 & WALL_E) === 0;
  return false;
}

/**
 * Verifies numbered waypoints visited along path occur in strict ascending order (1, 2, 3...).
 */
export function isWaypointOrderValid(path: PathCell[], puzzle: MazeZipData): boolean {
  const sorted = getSortedWaypoints(puzzle);
  if (sorted.length === 0) return true;
  let expectedIdx = 0;

  for (const cell of path) {
    const wp = getWaypointAt(puzzle, cell.row, cell.col);
    if (!wp) continue;
    if (expectedIdx >= sorted.length || wp.number !== sorted[expectedIdx].number) {
      return false;
    }
    expectedIdx++;
  }
  return true;
}

export function countReachedWaypoints(path: PathCell[], puzzle: MazeZipData): number {
  const sorted = getSortedWaypoints(puzzle);
  let idx = 0;
  for (const cell of path) {
    const wp = getWaypointAt(puzzle, cell.row, cell.col);
    if (wp && idx < sorted.length && wp.number === sorted[idx].number) {
      idx++;
    }
  }
  return idx;
}

export function computeWaypointPitchRate(reachedCount: number, totalWaypoints: number): number {
  const denom = Math.max(1, totalWaypoints - 1);
  const ratio = Math.max(0, Math.min(1, (reachedCount - 1) / denom));
  return Number((1.0 + ratio * 0.5).toFixed(3));
}

export function isMazeZipSolved(state: MazeZipState, puzzle: MazeZipData): boolean {
  const sorted = getSortedWaypoints(puzzle);
  if (sorted.length < 2 || state.path.length < 2) return false;
  if (!isWaypointOrderValid(state.path, puzzle)) return false;

  const reached = countReachedWaypoints(state.path, puzzle);
  if (reached < sorted.length) return false;

  const head = state.path[state.path.length - 1];
  const lastWp = sorted[sorted.length - 1];
  if (head.row !== lastWp.row || head.col !== lastWp.col) return false;

  if (puzzle.mode === 'zip') {
    return state.path.length === puzzle.rows * puzzle.cols;
  }
  return true;
}

function tryAppendStep(
  path: PathCell[],
  puzzle: MazeZipData,
  nextRow: number,
  nextCol: number,
): PathCell[] | null {
  const head = path[path.length - 1];
  if (!head) return null;
  if (!canStepBetween(puzzle, head.row, head.col, nextRow, nextCol)) return null;
  if (path.some((p) => p.row === nextRow && p.col === nextCol)) return null;
  const candidate = [...path, { row: nextRow, col: nextCol }];
  if (!isWaypointOrderValid(candidate, puzzle)) return null;
  return candidate;
}

/**
 * Silky 1-finger continuous pencil-path movement:
 * 1. Backward drag-to-erase: touching ANY earlier cell in `path` smoothly rewinds to it!
 * 2. Direct orthogonal step: validates walls, self-overlap, and strict waypoint order.
 * 3. Diagonal L-elbow auto-routing: cutting a 90° corner diagonally routes smoothly through the valid open elbow!
 * 4. Straight fast-drag interpolation: slides smoothly down straight corridors without skipping cells.
 */
export function advanceMazeZipToCell(
  state: MazeZipState,
  puzzle: MazeZipData,
  targetRow: number,
  targetCol: number,
  recordUndo = false,
): MazeZipAdvanceOutcome {
  const unchanged: MazeZipAdvanceOutcome = {
    state,
    changed: false,
    backtracked: false,
    waypointReached: null,
    pitchRate: 1.0,
    isNowSolved: isMazeZipSolved(state, puzzle),
  };

  if (
    targetRow < 0 ||
    targetRow >= puzzle.rows ||
    targetCol < 0 ||
    targetCol >= puzzle.cols
  ) {
    return unchanged;
  }

  const head = state.path[state.path.length - 1];
  if (!head || (head.row === targetRow && head.col === targetCol)) return unchanged;

  const prevReached = countReachedWaypoints(state.path, puzzle);
  let nextPath: PathCell[] | null = null;
  let backtracked = false;

  // 1. Backward drag-to-erase / tap-earlier-junction backtrack
  const existingIdx = state.path.findIndex((p) => p.row === targetRow && p.col === targetCol);
  if (existingIdx >= 0 && existingIdx < state.path.length - 1) {
    nextPath = state.path.slice(0, existingIdx + 1);
    backtracked = true;
  } else {
    const dr = targetRow - head.row;
    const dc = targetCol - head.col;

    // 2. Direct orthogonal step
    if (Math.abs(dr) + Math.abs(dc) === 1) {
      nextPath = tryAppendStep(state.path, puzzle, targetRow, targetCol);
    }
    // 3. Diagonal L-elbow auto-routing (Zip & Maze corner-cut smoothness!)
    else if (Math.abs(dr) === 1 && Math.abs(dc) === 1) {
      const elbowA = tryAppendStep(state.path, puzzle, head.row, targetCol);
      const routeA = elbowA ? tryAppendStep(elbowA, puzzle, targetRow, targetCol) : null;
      const elbowB = tryAppendStep(state.path, puzzle, targetRow, head.col);
      const routeB = elbowB ? tryAppendStep(elbowB, puzzle, targetRow, targetCol) : null;

      if (routeA && !routeB) nextPath = routeA;
      else if (routeB && !routeA) nextPath = routeB;
      else if (routeA) nextPath = routeA;
    }
    // 4. Straight multi-cell corridor slide (fast thumb swipe)
    else if ((dr === 0 && Math.abs(dc) > 1) || (dc === 0 && Math.abs(dr) > 1)) {
      const stepR = Math.sign(dr);
      const stepC = Math.sign(dc);
      const steps = Math.max(Math.abs(dr), Math.abs(dc));
      let working = clonePath(state.path);
      for (let i = 1; i <= steps; i++) {
        const stepped = tryAppendStep(
          working,
          puzzle,
          head.row + stepR * i,
          head.col + stepC * i,
        );
        if (!stepped) break;
        working = stepped;
      }
      if (working.length > state.path.length) nextPath = working;
    }
  }

  if (!nextPath) return unchanged;

  const newReached = countReachedWaypoints(nextPath, puzzle);
  const lastCell = nextPath[nextPath.length - 1];
  const wpAtEnd =
    newReached > prevReached ? getWaypointAt(puzzle, lastCell.row, lastCell.col)?.number ?? null : null;

  const nextState: MazeZipState = {
    ...state,
    path: nextPath,
    undoStack: recordUndo
      ? [...state.undoStack, clonePath(state.path)].slice(-MAX_UNDO_HISTORY)
      : state.undoStack,
    redoStack: recordUndo ? [] : state.redoStack,
  };

  return {
    state: nextState,
    changed: true,
    backtracked,
    waypointReached: wpAtEnd,
    pitchRate: computeWaypointPitchRate(newReached, puzzle.waypoints.length),
    isNowSolved: isMazeZipSolved(nextState, puzzle),
  };
}

export function commitMazeZipStroke(
  state: MazeZipState,
  finalPath: PathCell[],
  startPathSnapshot: PathCell[],
): MazeZipState {
  const same =
    finalPath.length === startPathSnapshot.length &&
    finalPath.every(
      (p, i) => p.row === startPathSnapshot[i].row && p.col === startPathSnapshot[i].col,
    );
  if (same) return state;

  return {
    ...state,
    path: clonePath(finalPath),
    undoStack: [...state.undoStack, clonePath(startPathSnapshot)].slice(-MAX_UNDO_HISTORY),
    redoStack: [],
  };
}

/**
 * Hint: aligns to the longest matching prefix of `solutionPath` and extends 2 steps cleanly forward.
 */
export function applyMazeZipHint(
  state: MazeZipState,
  puzzle: MazeZipData,
): { state: MazeZipState; extended: boolean } {
  if (puzzle.solutionPath.length === 0 || isMazeZipSolved(state, puzzle)) {
    return { state, extended: false };
  }
  let matchLen = 0;
  while (
    matchLen < state.path.length &&
    matchLen < puzzle.solutionPath.length &&
    state.path[matchLen].row === puzzle.solutionPath[matchLen][0] &&
    state.path[matchLen].col === puzzle.solutionPath[matchLen][1]
  ) {
    matchLen++;
  }

  const nextLen = Math.min(puzzle.solutionPath.length, Math.max(1, matchLen) + 2);
  const nextPath: PathCell[] = puzzle.solutionPath
    .slice(0, nextLen)
    .map(([row, col]) => ({ row, col }));

  return {
    state: {
      ...state,
      path: nextPath,
      hintsUsed: state.hintsUsed + 1,
      undoStack: [...state.undoStack, clonePath(state.path)].slice(-MAX_UNDO_HISTORY),
      redoStack: [],
    },
    extended: true,
  };
}

export function undoMazeZip(state: MazeZipState): MazeZipState {
  if (state.undoStack.length === 0) return state;
  const prev = state.undoStack[state.undoStack.length - 1];
  return {
    ...state,
    path: clonePath(prev),
    undoStack: state.undoStack.slice(0, -1),
    redoStack: [...state.redoStack, clonePath(state.path)].slice(-MAX_UNDO_HISTORY),
  };
}

export function redoMazeZip(state: MazeZipState): MazeZipState {
  if (state.redoStack.length === 0) return state;
  const next = state.redoStack[state.redoStack.length - 1];
  return {
    ...state,
    path: clonePath(next),
    undoStack: [...state.undoStack, clonePath(state.path)].slice(-MAX_UNDO_HISTORY),
    redoStack: state.redoStack.slice(0, -1),
  };
}

export function computeMazeZipProgressPercent(state: MazeZipState, puzzle: MazeZipData): number {
  if (isMazeZipSolved(state, puzzle)) return 100;
  if (puzzle.mode === 'zip') {
    const totalCells = Math.max(1, puzzle.rows * puzzle.cols);
    return Math.min(95, Math.round((state.path.length / totalCells) * 100));
  }
  const denom = Math.max(1, puzzle.solutionPath.length);
  return Math.min(95, Math.round((state.path.length / denom) * 100));
}
