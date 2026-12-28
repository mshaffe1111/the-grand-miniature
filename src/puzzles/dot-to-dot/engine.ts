import {
  VIEWPORT_BUDGETS,
  type CubicBezierSegment,
  type DotPoint,
  type DotToDotData,
} from '../../contracts';
import {
  computeColoringProgressPercent,
  createInitialColoringState,
  hydrateColoringState,
  type ColoringState,
} from '../coloring/engine';

export type DotToDotPhase = 'dots' | 'coloring';

export interface DotToDotState {
  /** Number of segments connected so far (0 .. totalSegments) */
  connectedCount: number;
  dotsCompleted: boolean;
  /** Supports immediate "Color Now" alternate mode (GX-17) & seamless post-dot handoff */
  phase: DotToDotPhase;
  coloringState: ColoringState | null;
  streak: number;
  hintsUsed: number;
  undoStack: number[];
  redoStack: number[];
}

export interface DotSegment {
  from: DotPoint;
  to: DotPoint;
  curve?: CubicBezierSegment;
}

const MAX_UNDO_HISTORY = 120;

export function getTotalDotSegments(puzzle: DotToDotData): number {
  if (puzzle.dots.length <= 1) return 0;
  return puzzle.closedLoop ? puzzle.dots.length : puzzle.dots.length - 1;
}

export function getDotSegment(puzzle: DotToDotData, segmentIndex: number): DotSegment | null {
  const total = getTotalDotSegments(puzzle);
  if (segmentIndex < 0 || segmentIndex >= total) return null;
  const from = puzzle.dots[segmentIndex];
  const to = puzzle.dots[(segmentIndex + 1) % puzzle.dots.length];
  if (!from || !to) return null;
  return {
    from,
    to,
    curve: from.curveToNext,
  };
}

export function getActiveAnchorDot(state: DotToDotState, puzzle: DotToDotData): DotPoint | null {
  if (puzzle.dots.length === 0) return null;
  const total = getTotalDotSegments(puzzle);
  if (state.connectedCount >= total) {
    return puzzle.closedLoop ? puzzle.dots[0] : puzzle.dots[puzzle.dots.length - 1];
  }
  return puzzle.dots[state.connectedCount % puzzle.dots.length] ?? null;
}

export function getNextTargetDot(state: DotToDotState, puzzle: DotToDotData): DotPoint | null {
  const total = getTotalDotSegments(puzzle);
  if (state.connectedCount >= total || puzzle.dots.length < 2) return null;
  return puzzle.dots[(state.connectedCount + 1) % puzzle.dots.length] ?? null;
}

export function createInitialDotToDotState(): DotToDotState {
  return {
    connectedCount: 0,
    dotsCompleted: false,
    phase: 'dots',
    coloringState: null,
    streak: 0,
    hintsUsed: 0,
    undoStack: [],
    redoStack: [],
  };
}

export function hydrateDotToDotState(
  puzzle: DotToDotData,
  saved: DotToDotState | null | undefined,
): DotToDotState {
  const base = createInitialDotToDotState();
  if (!saved || typeof saved.connectedCount !== 'number') return base;
  const total = getTotalDotSegments(puzzle);
  const connectedCount = Math.max(0, Math.min(total, Math.floor(saved.connectedCount)));
  const dotsCompleted = Boolean(saved.dotsCompleted) || (total > 0 && connectedCount >= total);
  return {
    connectedCount,
    dotsCompleted,
    phase: saved.phase === 'coloring' ? 'coloring' : 'dots',
    coloringState: saved.coloringState
      ? hydrateColoringState(puzzle.coloringPlate, saved.coloringState)
      : null,
    streak: typeof saved.streak === 'number' ? saved.streak : 0,
    hintsUsed: typeof saved.hintsUsed === 'number' ? saved.hintsUsed : 0,
    undoStack: Array.isArray(saved.undoStack) ? saved.undoStack.slice(-MAX_UNDO_HISTORY) : [],
    redoStack: Array.isArray(saved.redoStack) ? saved.redoStack.slice(-MAX_UNDO_HISTORY) : [],
  };
}

export function isDotToDotCompleted(state: DotToDotState, puzzle: DotToDotData): boolean {
  const total = getTotalDotSegments(puzzle);
  return total > 0 && state.connectedCount >= total;
}

/**
 * Rising dot_snap audio pitch scaling cleanly across 1.0 -> 1.5 across streaks.
 */
export function computeDotSnapPitchRate(streak: number): number {
  const step = Math.max(0, streak) % 10;
  return Number(Math.min(1.5, 1.0 + step * (0.5 / 9)).toFixed(3));
}

export function connectNextDot(
  state: DotToDotState,
  puzzle: DotToDotData,
): { state: DotToDotState; connected: boolean; pitchRate: number; justCompleted: boolean } {
  const total = getTotalDotSegments(puzzle);
  if (state.connectedCount >= total) {
    return { state, connected: false, pitchRate: 1.0, justCompleted: false };
  }

  const nextCount = state.connectedCount + 1;
  const nextStreak = state.streak + 1;
  const justCompleted = nextCount >= total && !state.dotsCompleted;
  const pitchRate = computeDotSnapPitchRate(state.streak);

  const nextState: DotToDotState = {
    ...state,
    connectedCount: nextCount,
    dotsCompleted: state.dotsCompleted || nextCount >= total,
    streak: nextStreak,
    undoStack: [...state.undoStack, state.connectedCount].slice(-MAX_UNDO_HISTORY),
    redoStack: [],
  };

  return { state: nextState, connected: true, pitchRate, justCompleted };
}

/**
 * Swept-segment magnetic distance in CSS screen pixels so fast drags never tunnel past dot N+1.
 */
export function pointToSegmentDistancePx(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
): number {
  const abx = bx - ax;
  const aby = by - ay;
  const lenSq = abx * abx + aby * aby;
  if (lenSq <= 1e-6) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / lenSq));
  return Math.hypot(px - (ax + t * abx), py - (ay + t * aby));
}

export function isSnappingToTargetDot(
  state: DotToDotState,
  puzzle: DotToDotData,
  prevNx: number,
  prevNy: number,
  curNx: number,
  curNy: number,
  contentCssWidth: number,
  contentCssHeight: number,
  snapRadiusPx: number = VIEWPORT_BUDGETS.touch.dotSnapRadiusPx, // 22px
): boolean {
  const target = getNextTargetDot(state, puzzle);
  if (!target) return false;
  const dist = pointToSegmentDistancePx(
    target.x * contentCssWidth,
    target.y * contentCssHeight,
    prevNx * contentCssWidth,
    prevNy * contentCssHeight,
    curNx * contentCssWidth,
    curNy * contentCssHeight,
  );
  return dist <= snapRadiusPx;
}

export function isNearDot(
  dot: DotPoint | null,
  nx: number,
  ny: number,
  contentCssWidth: number,
  contentCssHeight: number,
  radiusPx: number,
): boolean {
  if (!dot) return false;
  const dx = (nx - dot.x) * contentCssWidth;
  const dy = (ny - dot.y) * contentCssHeight;
  return Math.hypot(dx, dy) <= radiusPx;
}

export function findWrongTouchedDot(
  state: DotToDotState,
  puzzle: DotToDotData,
  nx: number,
  ny: number,
  contentCssWidth: number,
  contentCssHeight: number,
  radiusPx = 18,
): DotPoint | null {
  const active = getActiveAnchorDot(state, puzzle);
  const target = getNextTargetDot(state, puzzle);
  for (const dot of puzzle.dots) {
    if (dot.number === active?.number || dot.number === target?.number) continue;
    if (isNearDot(dot, nx, ny, contentCssWidth, contentCssHeight, radiusPx)) {
      return dot;
    }
  }
  return null;
}

/**
 * Transitions cleanly into in-place Coloring / Color-by-Number (zero gating per GX-17!).
 */
export function enterColoringPhase(
  state: DotToDotState,
  puzzle: DotToDotData,
): DotToDotState {
  return {
    ...state,
    phase: 'coloring',
    coloringState:
      state.coloringState ?? createInitialColoringState(puzzle.coloringPlate, 'by-number'),
  };
}

export function enterDotsPhase(state: DotToDotState): DotToDotState {
  return {
    ...state,
    phase: 'dots',
  };
}

export function updateEmbeddedColoringState(
  state: DotToDotState,
  nextColoring: ColoringState,
): DotToDotState {
  return {
    ...state,
    coloringState: nextColoring,
  };
}

export function undoDotToDot(state: DotToDotState): DotToDotState {
  if (state.undoStack.length === 0) return state;
  const prevCount = state.undoStack[state.undoStack.length - 1];
  return {
    ...state,
    connectedCount: prevCount,
    dotsCompleted: false,
    streak: 0,
    undoStack: state.undoStack.slice(0, -1),
    redoStack: [...state.redoStack, state.connectedCount].slice(-MAX_UNDO_HISTORY),
  };
}

export function redoDotToDot(state: DotToDotState, puzzle: DotToDotData): DotToDotState {
  if (state.redoStack.length === 0) return state;
  const nextCount = state.redoStack[state.redoStack.length - 1];
  const total = getTotalDotSegments(puzzle);
  return {
    ...state,
    connectedCount: nextCount,
    dotsCompleted: total > 0 && nextCount >= total,
    undoStack: [...state.undoStack, state.connectedCount].slice(-MAX_UNDO_HISTORY),
    redoStack: state.redoStack.slice(0, -1),
  };
}

/**
 * Page 3 Two-Option Reset #1: Wipes Stage 2 Coloring (fills + Free Color strokes) back to crisp
 * uncolored ink while preserving ALL Stage 1 connected dots at 50%!
 */
export function resetDotToDotColoringOnly(
  state: DotToDotState,
  puzzle: DotToDotData,
): DotToDotState {
  const keepMode = state.coloringState?.mode ?? 'by-number';
  return {
    ...state,
    phase: 'coloring',
    coloringState: createInitialColoringState(puzzle.coloringPlate, keepMode),
  };
}

export function resetDotToDot(): DotToDotState {
  return createInitialDotToDotState();
}

export function computeDotToDotProgressPercent(
  state: DotToDotState,
  puzzle: DotToDotData,
): number {
  const totalSegs = getTotalDotSegments(puzzle);
  const dotRatio = totalSegs > 0 ? Math.min(1, state.connectedCount / totalSegs) : 0;
  const colorPct = state.coloringState
    ? computeColoringProgressPercent(state.coloringState, puzzle.coloringPlate)
    : 0;
  const colorRatio = Math.min(1, colorPct / 100);
  // P1-PASS4: True 2-stage progress — Stage 1 Dots = 0..50%, Stage 2 Coloring = 50..100%!
  // Reaching 100% coloring solves the complete plate cleanly; finishing ONLY dots caps strictly at 50%.
  if (colorRatio >= 1 && (state.dotsCompleted || dotRatio >= 1)) {
    return 100;
  }
  return Math.min(99, Math.round((dotRatio * 0.5 + colorRatio * 0.5) * 100));
}
