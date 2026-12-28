import type { WordSearchData, WordSearchWord } from '../../contracts';

export interface GridCoord {
  row: number;
  col: number;
}

export interface WordSearchState {
  foundWords: string[];
  lastFoundWord: string | null;
  hintedWord: string | null;
  hintsUsed: number;
  replayIndex?: number;
}

export interface RayDirection {
  index: number;
  dr: number;
  dc: number;
  ux: number;
  uy: number;
  angleRad: number;
  isDiagonal: boolean;
}

/** 8 compass directions in screen coordinates (+x right, +y down) */
export const WORD_SEARCH_RAYS: readonly RayDirection[] = [
  { index: 0, dr: 0, dc: 1, ux: 1, uy: 0, angleRad: 0, isDiagonal: false },
  {
    index: 1,
    dr: 1,
    dc: 1,
    ux: Math.SQRT1_2,
    uy: Math.SQRT1_2,
    angleRad: Math.PI / 4,
    isDiagonal: true,
  },
  { index: 2, dr: 1, dc: 0, ux: 0, uy: 1, angleRad: Math.PI / 2, isDiagonal: false },
  {
    index: 3,
    dr: 1,
    dc: -1,
    ux: -Math.SQRT1_2,
    uy: Math.SQRT1_2,
    angleRad: (3 * Math.PI) / 4,
    isDiagonal: true,
  },
  { index: 4, dr: 0, dc: -1, ux: -1, uy: 0, angleRad: Math.PI, isDiagonal: false },
  {
    index: 5,
    dr: -1,
    dc: -1,
    ux: -Math.SQRT1_2,
    uy: -Math.SQRT1_2,
    angleRad: (-3 * Math.PI) / 4,
    isDiagonal: true,
  },
  { index: 6, dr: -1, dc: 0, ux: 0, uy: -1, angleRad: -Math.PI / 2, isDiagonal: false },
  {
    index: 7,
    dr: -1,
    dc: 1,
    ux: Math.SQRT1_2,
    uy: -Math.SQRT1_2,
    angleRad: -Math.PI / 4,
    isDiagonal: true,
  },
] as const;

export const WORD_SEARCH_SNAP_CONFIG = {
  deadzoneRatio: 0.35,
  sectorHalfDeg: 22.5,
  /** ±6° sticky angular hysteresis on diagonals so human thumbs never slip off 45° rays */
  diagonalHysteresisDeg: 6.0,
  cardinalHysteresisDeg: 3.0,
} as const;

export interface SnappedRaySelection {
  rayIndex: number | null;
  startRow: number;
  startCol: number;
  endRow: number;
  endCol: number;
  cells: GridCoord[];
}

export type WordSearchSelectOutcome =
  | { kind: 'miss'; spelled: string }
  | { kind: 'already-found'; word: WordSearchWord }
  | { kind: 'found'; word: WordSearchWord; isNowSolved: boolean };

export function createInitialWordSearchState(replayIndex = 0): WordSearchState {
  return {
    foundWords: [],
    lastFoundWord: null,
    hintedWord: null,
    hintsUsed: 0,
    ...(replayIndex > 0 ? { replayIndex } : {}),
  };
}

export function hydrateWordSearchState(
  puzzle: WordSearchData,
  saved: WordSearchState | null | undefined,
): WordSearchState {
  const savedReplayIndex =
    typeof saved?.replayIndex === 'number' && saved.replayIndex > 0
      ? Math.floor(saved.replayIndex)
      : 0;
  const base = createInitialWordSearchState(savedReplayIndex);
  if (!saved || !Array.isArray(saved.foundWords)) return base;
  const validSet = new Set(puzzle.words.map((w) => w.word.toUpperCase()));
  const foundWords = Array.from(
    new Set(
      saved.foundWords
        .filter((w) => typeof w === 'string')
        .map((w) => w.toUpperCase())
        .filter((w) => validSet.has(w)),
    ),
  );
  const lastFoundWord =
    saved.lastFoundWord && foundWords.includes(saved.lastFoundWord.toUpperCase())
      ? saved.lastFoundWord.toUpperCase()
      : foundWords[foundWords.length - 1] ?? null;
  const hintedWord =
    saved.hintedWord &&
    validSet.has(saved.hintedWord.toUpperCase()) &&
    !foundWords.includes(saved.hintedWord.toUpperCase())
      ? saved.hintedWord.toUpperCase()
      : null;

  return {
    foundWords,
    lastFoundWord,
    hintedWord,
    hintsUsed: typeof saved.hintsUsed === 'number' ? saved.hintsUsed : 0,
    ...(savedReplayIndex > 0 ? { replayIndex: savedReplayIndex } : {}),
  };
}

function angularDiffDeg(aRad: number, bRad: number): number {
  let diff = Math.abs(aRad - bRad);
  if (diff > Math.PI) diff = Math.PI * 2 - diff;
  return (diff * 180) / Math.PI;
}

export function buildCellsAlongRay(
  startRow: number,
  startCol: number,
  dr: number,
  dc: number,
  steps: number,
): GridCoord[] {
  const cells: GridCoord[] = [];
  for (let i = 0; i <= steps; i++) {
    cells.push({ row: startRow + dr * i, col: startCol + dc * i });
  }
  return cells;
}

/**
 * 8-way magnetic ray snapping with ±6° diagonal angular hysteresis:
 * - Deadzone (< 0.35 * cellSize) keeps single anchor cell selected.
 * - Once locked onto a diagonal ray, pointer must drift > 28.5° (22.5° + 6°) before switching.
 * - Projects distance onto the locked ray and clamps cleanly inside board bounds.
 */
export function snapWordSearchRay(
  anchorRow: number,
  anchorCol: number,
  dxPx: number,
  dyPx: number,
  cellSizePx: number,
  rows: number,
  cols: number,
  prevRayIndex: number | null = null,
): SnappedRaySelection {
  const safeCell = Math.max(1, cellSizePx);
  const distPx = Math.hypot(dxPx, dyPx);

  if (distPx < safeCell * WORD_SEARCH_SNAP_CONFIG.deadzoneRatio) {
    return {
      rayIndex: prevRayIndex,
      startRow: anchorRow,
      startCol: anchorCol,
      endRow: anchorRow,
      endCol: anchorCol,
      cells: [{ row: anchorRow, col: anchorCol }],
    };
  }

  const theta = Math.atan2(dyPx, dxPx);
  let chosenIndex: number | null = null;

  if (prevRayIndex !== null && prevRayIndex >= 0 && prevRayIndex < WORD_SEARCH_RAYS.length) {
    const prevRay = WORD_SEARCH_RAYS[prevRayIndex];
    const thresholdDeg =
      WORD_SEARCH_SNAP_CONFIG.sectorHalfDeg +
      (prevRay.isDiagonal
        ? WORD_SEARCH_SNAP_CONFIG.diagonalHysteresisDeg
        : WORD_SEARCH_SNAP_CONFIG.cardinalHysteresisDeg);
    if (angularDiffDeg(theta, prevRay.angleRad) <= thresholdDeg) {
      chosenIndex = prevRayIndex;
    }
  }

  if (chosenIndex === null) {
    let bestDiff = Infinity;
    let bestIdx = 0;
    for (const ray of WORD_SEARCH_RAYS) {
      const diff = angularDiffDeg(theta, ray.angleRad);
      if (diff < bestDiff) {
        bestDiff = diff;
        bestIdx = ray.index;
      }
    }
    chosenIndex = bestIdx;
  }

  const ray = WORD_SEARCH_RAYS[chosenIndex];
  const projPx = Math.max(0, dxPx * ray.ux + dyPx * ray.uy);
  const stepPitch = ray.isDiagonal ? safeCell * Math.SQRT2 : safeCell;
  let steps = Math.max(0, Math.round(projPx / stepPitch));

  // Clamp strictly inside grid bounds along (ray.dr, ray.dc)
  if (ray.dr > 0) steps = Math.min(steps, rows - 1 - anchorRow);
  if (ray.dr < 0) steps = Math.min(steps, anchorRow);
  if (ray.dc > 0) steps = Math.min(steps, cols - 1 - anchorCol);
  if (ray.dc < 0) steps = Math.min(steps, anchorCol);
  steps = Math.max(0, steps);

  const cells = buildCellsAlongRay(anchorRow, anchorCol, ray.dr, ray.dc, steps);
  const last = cells[cells.length - 1];

  return {
    rayIndex: chosenIndex,
    startRow: anchorRow,
    startCol: anchorCol,
    endRow: last.row,
    endCol: last.col,
    cells,
  };
}

/**
 * Tap-Start / Tap-End accessibility resolver:
 * Returns exact straight 8-way cell list if anchor->target lies on a horizontal, vertical, or 45° line.
 */
export function resolveTwoTapSelection(
  startRow: number,
  startCol: number,
  endRow: number,
  endCol: number,
  rows: number,
  cols: number,
): GridCoord[] | null {
  if (
    startRow < 0 ||
    startRow >= rows ||
    startCol < 0 ||
    startCol >= cols ||
    endRow < 0 ||
    endRow >= rows ||
    endCol < 0 ||
    endCol >= cols
  ) {
    return null;
  }
  const dRow = endRow - startRow;
  const dCol = endCol - startCol;
  if (dRow === 0 && dCol === 0) return [{ row: startRow, col: startCol }];
  if (dRow !== 0 && dCol !== 0 && Math.abs(dRow) !== Math.abs(dCol)) {
    return null;
  }
  const steps = Math.max(Math.abs(dRow), Math.abs(dCol));
  const dr = Math.sign(dRow);
  const dc = Math.sign(dCol);
  return buildCellsAlongRay(startRow, startCol, dr, dc, steps);
}

export function getSpelledLetters(puzzle: WordSearchData, cells: GridCoord[]): string {
  return cells.map((c) => (puzzle.grid[c.row]?.[c.col] ?? '').toUpperCase()).join('');
}

export function isWordSearchSolved(state: WordSearchState, puzzle: WordSearchData): boolean {
  return puzzle.words.length > 0 && state.foundWords.length >= puzzle.words.length;
}

export function computeWordSearchProgress(
  state: WordSearchState,
  puzzle: WordSearchData,
): { found: number; total: number; percent: number } {
  const total = puzzle.words.length;
  const found = Math.min(total, state.foundWords.length);
  const percent = total > 0 ? Math.round((found / total) * 100) : 0;
  return { found, total, percent };
}

/**
 * Evaluates a straight 8-way selection (both forward and reverse directions supported) with duplicate-find guard.
 */
export function evaluateWordSearchSelection(
  state: WordSearchState,
  puzzle: WordSearchData,
  startRow: number,
  startCol: number,
  endRow: number,
  endCol: number,
): { state: WordSearchState; outcome: WordSearchSelectOutcome } {
  const cells = resolveTwoTapSelection(startRow, startCol, endRow, endCol, puzzle.rows, puzzle.cols);
  if (!cells || cells.length < 2) {
    return {
      state,
      outcome: { kind: 'miss', spelled: cells ? getSpelledLetters(puzzle, cells) : '' },
    };
  }

  const spelled = getSpelledLetters(puzzle, cells);
  const reversed = spelled.split('').reverse().join('');

  // 1. Prefer exact endpoint match (forward OR reverse)
  let matched = puzzle.words.find(
    (w) =>
      (w.startRow === startRow &&
        w.startCol === startCol &&
        w.endRow === endRow &&
        w.endCol === endCol) ||
      (w.startRow === endRow &&
        w.startCol === endCol &&
        w.endRow === startRow &&
        w.endCol === startCol),
  );

  // 2. Fallback: exact spelled/reversed match for any word (handles coincidental grid echoes gracefully)
  if (!matched) {
    matched = puzzle.words.find((w) => {
      const target = w.word.toUpperCase();
      return target === spelled || target === reversed;
    });
  }

  if (!matched) {
    return { state, outcome: { kind: 'miss', spelled } };
  }

  const canonical = matched.word.toUpperCase();
  if (state.foundWords.includes(canonical)) {
    return { state, outcome: { kind: 'already-found', word: matched } };
  }

  const nextFound = [...state.foundWords, canonical];
  const nextState: WordSearchState = {
    ...state,
    foundWords: nextFound,
    lastFoundWord: canonical,
    hintedWord: state.hintedWord === canonical ? null : state.hintedWord,
  };

  return {
    state: nextState,
    outcome: {
      kind: 'found',
      word: matched,
      isNowSolved: isWordSearchSolved(nextState, puzzle),
    },
  };
}

export function requestWordSearchHint(
  state: WordSearchState,
  puzzle: WordSearchData,
): { state: WordSearchState; word: WordSearchWord | null } {
  const foundSet = new Set(state.foundWords);
  const nextTarget = puzzle.words.find((w) => !foundSet.has(w.word.toUpperCase())) ?? null;
  if (!nextTarget) return { state, word: null };
  return {
    state: {
      ...state,
      hintedWord: nextTarget.word.toUpperCase(),
      hintsUsed: state.hintsUsed + 1,
    },
    word: nextTarget,
  };
}

export function resetWordSearch(replayIndex = 0): WordSearchState {
  return createInitialWordSearchState(replayIndex);
}
