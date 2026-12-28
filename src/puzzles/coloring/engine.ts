import type { ColoringPlateData, ColoringRegion, ColoringSwatch } from '../../contracts';
import { buildStudioArtistPalette } from './brushEngine';

export type ColoringMode = 'by-number' | 'free';

export interface ColoringState {
  /** regionId -> palette swatch.index (used in Color-by-Number mode) */
  filledRegions: Record<number, number>;
  mode: ColoringMode;
  activeColorIndex: number;
  hintsUsed: number;
  undoStack: Record<number, number>[];
  redoStack: Record<number, number>[];
  /** Persisted transparent hand-painted stroke layer (WebP/PNG dataURL) for Free Color Studio */
  freePaintDataUrl?: string | null;
  /** Persisted composited framed print (WebP 0.82) for Studio Keepsake gallery */
  artworkDataUrl?: string | null;
  /** Hand-colored region coverage percent (0..100) in Free Color Studio */
  freeCoveragePercent?: number;
  /** True once player explicitly frames or completes their Free Color masterpiece */
  freeFramed?: boolean;
  /** Canonical plate geometry signature so rebuilt artwork plates never smear stale localStorage paint */
  plateSignature?: string;
}

export function computeColoringPlateSignature(puzzle: ColoringPlateData): string {
  return `${puzzle.id}::${puzzle.regions.length}::${puzzle.inkOverlayUrl}::${puzzle.width}x${puzzle.height}`;
}

export function hasStaleColoringPlateSignature(
  puzzle: ColoringPlateData,
  saved: ColoringState | null | undefined,
): boolean {
  if (!saved || typeof saved !== 'object') return false;
  const expected = computeColoringPlateSignature(puzzle);
  if (typeof saved.plateSignature === 'string' && saved.plateSignature === expected) {
    return false;
  }
  const hasSavedFreePaint =
    (typeof saved.freePaintDataUrl === 'string' && saved.freePaintDataUrl.startsWith('data:image/')) ||
    (typeof saved.artworkDataUrl === 'string' && saved.artworkDataUrl.startsWith('data:image/')) ||
    Boolean(saved.freeFramed) ||
    (typeof saved.freeCoveragePercent === 'number' && saved.freeCoveragePercent > 0);
  const hasMismatchedSignature =
    typeof saved.plateSignature === 'string' && saved.plateSignature.length > 0 && saved.plateSignature !== expected;
  return hasSavedFreePaint || hasMismatchedSignature;
}

export type ColoringFillOutcome =
  | { kind: 'invalid' }
  | { kind: 'already-filled'; region: ColoringRegion }
  | { kind: 'wrong-number'; expectedColorIndex: number; region: ColoringRegion }
  | { kind: 'filled'; region: ColoringRegion; colorIndex: number; isNowSolved: boolean };

const MAX_UNDO_HISTORY = 80;

export function decodeRegionIdFromRgb(r: number, g: number, b: number): number {
  return ((r & 0xff) << 16) | ((g & 0xff) << 8) | (b & 0xff);
}

export function getSwatchByIndex(
  puzzle: ColoringPlateData,
  colorIndex: number,
): ColoringSwatch | undefined {
  return (
    puzzle.palette.find((s) => s.index === colorIndex) ??
    buildStudioArtistPalette(puzzle.palette).find((s) => s.index === colorIndex)
  );
}

export function createInitialColoringState(
  puzzle: ColoringPlateData,
  initialMode: ColoringMode = 'by-number',
): ColoringState {
  const firstColorIndex = puzzle.palette[0]?.index ?? 1;
  return {
    filledRegions: {},
    mode: initialMode,
    activeColorIndex: firstColorIndex,
    hintsUsed: 0,
    undoStack: [],
    redoStack: [],
    freePaintDataUrl: null,
    artworkDataUrl: null,
    freeCoveragePercent: 0,
    freeFramed: false,
    plateSignature: computeColoringPlateSignature(puzzle),
  };
}

export function hydrateColoringState(
  puzzle: ColoringPlateData,
  saved: ColoringState | null | undefined,
): ColoringState {
  const base = createInitialColoringState(puzzle);
  if (!saved || typeof saved.filledRegions !== 'object' || saved.filledRegions === null) {
    return base;
  }
  const expectedSignature = computeColoringPlateSignature(puzzle);
  const hasMatchingSignature =
    typeof saved.plateSignature === 'string' && saved.plateSignature === expectedSignature;
  const hasExplicitMismatch =
    typeof saved.plateSignature === 'string' &&
    saved.plateSignature.length > 0 &&
    saved.plateSignature !== expectedSignature;

  const validRegionIds = new Set(puzzle.regions.map((r) => r.id));
  const studioPalette = buildStudioArtistPalette(puzzle.palette);
  const validColorIndices = new Set(studioPalette.map((s) => s.index));
  const filledRegions: Record<number, number> = {};

  if (!hasExplicitMismatch) {
    for (const [key, val] of Object.entries(saved.filledRegions)) {
      const rid = Number(key);
      if (validRegionIds.has(rid) && typeof val === 'number' && validColorIndices.has(val)) {
        filledRegions[rid] = val;
      }
    }
  }

  const activeColorIndex = validColorIndices.has(saved.activeColorIndex)
    ? saved.activeColorIndex
    : base.activeColorIndex;

  return {
    filledRegions,
    mode: saved.mode === 'free' ? 'free' : 'by-number',
    activeColorIndex,
    hintsUsed: hasExplicitMismatch ? 0 : typeof saved.hintsUsed === 'number' ? saved.hintsUsed : 0,
    undoStack:
      !hasExplicitMismatch && Array.isArray(saved.undoStack)
        ? saved.undoStack.slice(-MAX_UNDO_HISTORY)
        : [],
    redoStack:
      !hasExplicitMismatch && Array.isArray(saved.redoStack)
        ? saved.redoStack.slice(-MAX_UNDO_HISTORY)
        : [],
    // [P0-BLOCKER-P12-STALESAVE]: Never smear old Free Color paint from a rebuilt/older plate!
    freePaintDataUrl:
      hasMatchingSignature &&
      typeof saved.freePaintDataUrl === 'string' &&
      saved.freePaintDataUrl.startsWith('data:image/')
        ? saved.freePaintDataUrl
        : null,
    artworkDataUrl:
      hasMatchingSignature &&
      typeof saved.artworkDataUrl === 'string' &&
      saved.artworkDataUrl.startsWith('data:image/')
        ? saved.artworkDataUrl
        : null,
    freeCoveragePercent:
      hasMatchingSignature && typeof saved.freeCoveragePercent === 'number'
        ? Math.max(0, Math.min(100, Math.round(saved.freeCoveragePercent)))
        : 0,
    freeFramed: hasMatchingSignature ? Boolean(saved.freeFramed) : false,
    plateSignature: expectedSignature,
  };
}

export function isRegionCompleteForMode(
  state: ColoringState,
  region: ColoringRegion,
): boolean {
  const filled = state.filledRegions[region.id];
  if (filled === undefined) return false;
  if (state.mode === 'by-number') {
    return filled === region.targetColorIndex;
  }
  return true;
}

export function isColoringSolved(state: ColoringState, puzzle: ColoringPlateData): boolean {
  if (state.mode === 'free') {
    if (state.freeFramed) return true;
    if ((state.freeCoveragePercent ?? 0) >= 65) return true;
  }
  if (puzzle.regions.length === 0) return false;
  return puzzle.regions.every((r) => isRegionCompleteForMode(state, r));
}

export function computeColoringProgressPercent(
  state: ColoringState,
  puzzle: ColoringPlateData,
): number {
  if (state.mode === 'free') {
    if (state.freeFramed) return 100;
    const brushPct = state.freeCoveragePercent ?? 0;
    if (brushPct >= 65) return 100;
    if (brushPct > 0) {
      // Scale 0..65% painted coverage smoothly across 0..99% studio completion
      return Math.min(99, Math.round((brushPct / 65) * 99));
    }
  }
  if (puzzle.regions.length === 0) return 0;
  let done = 0;
  for (const r of puzzle.regions) {
    if (isRegionCompleteForMode(state, r)) done++;
  }
  return Math.round((done / puzzle.regions.length) * 100);
}

export function computeColorProgress(
  state: ColoringState,
  puzzle: ColoringPlateData,
): Record<number, { filled: number; total: number }> {
  const result: Record<number, { filled: number; total: number }> = {};
  for (const swatch of puzzle.palette) {
    result[swatch.index] = { filled: 0, total: 0 };
  }
  for (const region of puzzle.regions) {
    const bucket = result[region.targetColorIndex];
    if (!bucket) continue;
    bucket.total += 1;
    if (state.filledRegions[region.id] === region.targetColorIndex) {
      bucket.filled += 1;
    }
  }
  return result;
}

export function fillColoringRegion(
  state: ColoringState,
  puzzle: ColoringPlateData,
  regionId: number,
): { state: ColoringState; outcome: ColoringFillOutcome } {
  if (regionId <= 0) {
    return { state, outcome: { kind: 'invalid' } };
  }
  const region = puzzle.regions.find((r) => r.id === regionId);
  if (!region) {
    return { state, outcome: { kind: 'invalid' } };
  }

  if (state.mode === 'by-number' && region.targetColorIndex !== state.activeColorIndex) {
    return {
      state,
      outcome: {
        kind: 'wrong-number',
        expectedColorIndex: region.targetColorIndex,
        region,
      },
    };
  }

  if (state.filledRegions[region.id] === state.activeColorIndex) {
    return { state, outcome: { kind: 'already-filled', region } };
  }

  const nextFilled: Record<number, number> = {
    ...state.filledRegions,
    [region.id]: state.activeColorIndex,
  };
  const nextState: ColoringState = {
    ...state,
    filledRegions: nextFilled,
    undoStack: [...state.undoStack, { ...state.filledRegions }].slice(-MAX_UNDO_HISTORY),
    redoStack: [],
  };

  return {
    state: nextState,
    outcome: {
      kind: 'filled',
      region,
      colorIndex: state.activeColorIndex,
      isNowSolved: isColoringSolved(nextState, puzzle),
    },
  };
}

export function selectColoringSwatch(
  state: ColoringState,
  puzzle: ColoringPlateData,
  colorIndex: number,
): ColoringState {
  if (!getSwatchByIndex(puzzle, colorIndex)) return state;
  return state.activeColorIndex === colorIndex ? state : { ...state, activeColorIndex: colorIndex };
}

export function setColoringMode(state: ColoringState, mode: ColoringMode): ColoringState {
  return state.mode === mode ? state : { ...state, mode };
}

/**
 * Finds the smallest remaining uncolored region (preferring the active swatch in by-number mode,
 * falling back to any uncolored region on the plate so nobody gets stranded at 99%).
 */
export function findRemainingColoringRegion(
  state: ColoringState,
  puzzle: ColoringPlateData,
): { region: ColoringRegion; suggestedColorIndex: number } | null {
  const remaining = puzzle.regions.filter((r) => !isRegionCompleteForMode(state, r));
  if (remaining.length === 0) return null;

  if (state.mode === 'by-number') {
    const forActive = remaining
      .filter((r) => r.targetColorIndex === state.activeColorIndex)
      .sort((a, b) => a.areaPx - b.areaPx);
    if (forActive.length > 0) {
      return { region: forActive[0], suggestedColorIndex: state.activeColorIndex };
    }
  }

  const smallest = [...remaining].sort((a, b) => a.areaPx - b.areaPx)[0];
  return {
    region: smallest,
    suggestedColorIndex:
      state.mode === 'by-number' ? smallest.targetColorIndex : state.activeColorIndex,
  };
}

export function undoColoring(state: ColoringState): ColoringState {
  if (state.undoStack.length === 0) return state;
  const previous = state.undoStack[state.undoStack.length - 1];
  return {
    ...state,
    filledRegions: { ...previous },
    undoStack: state.undoStack.slice(0, -1),
    redoStack: [...state.redoStack, { ...state.filledRegions }].slice(-MAX_UNDO_HISTORY),
  };
}

export function redoColoring(state: ColoringState): ColoringState {
  if (state.redoStack.length === 0) return state;
  const next = state.redoStack[state.redoStack.length - 1];
  return {
    ...state,
    filledRegions: { ...next },
    undoStack: [...state.undoStack, { ...state.filledRegions }].slice(-MAX_UNDO_HISTORY),
    redoStack: state.redoStack.slice(0, -1),
  };
}

export function resetColoring(puzzle: ColoringPlateData, keepMode?: ColoringMode): ColoringState {
  return createInitialColoringState(puzzle, keepMode ?? 'by-number');
}
