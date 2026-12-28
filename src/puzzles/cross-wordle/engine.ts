/**
 * Game #24: Brass Cross-Wordle (Crossword × Wordle Swap Hybrid) Engine
 *
 * Pure deterministic 2-pass Wordle evaluation across all 6 crossing 5-letter
 * words (Rows 0/2/4 & Cols 0/2/4), locked Emerald tiles, swap counter,
 * non-spoiler optimal-swap Hint, strict ZERO-SPOILER-ON-LOSS enforcement,
 * and full multi-step Undo/Redo (including post-solve).
 */

import type { CrossWordleClueEntry, CrossWordleData } from '../../contracts';
import bonusGamesSeed from '../../../content/shared/bonus-games-seed.json';
import { getArcadeBonusCrossWordleBoards } from '../shared/arcadeExtraBank';

export type { CrossWordleClueEntry, CrossWordleData };

export type CrossWordleTileFeedback = '#' | 'G' | 'Y' | 'X';
export type CrossWordleStatus = 'playing' | 'won' | 'lost';

export interface CrossWordleSnapshot {
  grid: string[][];
  swapsUsed: number;
}

export interface CrossWordleState {
  grid: string[][];
  swapsUsed: number;
  status: CrossWordleStatus;
  undoStack: CrossWordleSnapshot[];
  redoStack: CrossWordleSnapshot[];
  hintsUsed: number;
  replayIndex: number;
  boardId?: string;
  solvedBoardIds?: string[];
}

export interface CrossWordleEvaluation {
  feedback: CrossWordleTileFeedback[][];
  greenCount: number;
  yellowCount: number;
  totalLetterTiles: number;
  swapsRemaining: number;
  isSolved: boolean;
  isLost: boolean;
  status: CrossWordleStatus;
}

export type CrossWordleSwapOutcome =
  | { kind: 'swapped'; from: [number, number]; to: [number, number]; newlyLocked: number }
  | { kind: 'locked-tile' }
  | { kind: 'same-tile' }
  | { kind: 'ignored' };

export interface CrossWordleWitCopy {
  completionStamp: string;
  startQuip: string;
  halfwayQuip: string;
  lowSwapsQuip: string;
  outOfSwapsQuip: string;
  winPerfectQuip: string;
  winQuip: string;
}

const MAX_UNDO_DEPTH = 60;

const DEFAULT_CROSS_WORDLE_WIT: CrossWordleWitCopy = {
  completionStamp: 'ALIGNED',
  startQuip: 'Six crossing words, twenty-one tiles, fifteen brass swaps.',
  halfwayQuip: 'Half the type tray locked emerald—watch those gold pairs.',
  lowSwapsQuip: 'Three swaps left—every move counts on the brass galley.',
  outOfSwapsQuip: 'Out of swaps! Reset the tray and crack the six words fresh.',
  winPerfectQuip: 'Solved at minimum swaps—the Royal Typesetter tips his cap.',
  winQuip: 'All six crossing words locked in emerald ink—clean finish.',
};

export const CROSS_WORDLE_WIT: CrossWordleWitCopy = (() => {
  const game = bonusGamesSeed.bonusGames.find((g) => g.type === 'cross-wordle');
  const wit = game?.livingWorldWit as Partial<CrossWordleWitCopy> | undefined;
  return {
    completionStamp: wit?.completionStamp ?? DEFAULT_CROSS_WORDLE_WIT.completionStamp,
    startQuip: wit?.startQuip ?? DEFAULT_CROSS_WORDLE_WIT.startQuip,
    halfwayQuip: wit?.halfwayQuip ?? DEFAULT_CROSS_WORDLE_WIT.halfwayQuip,
    lowSwapsQuip: wit?.lowSwapsQuip ?? DEFAULT_CROSS_WORDLE_WIT.lowSwapsQuip,
    outOfSwapsQuip: wit?.outOfSwapsQuip ?? DEFAULT_CROSS_WORDLE_WIT.outOfSwapsQuip,
    winPerfectQuip: wit?.winPerfectQuip ?? DEFAULT_CROSS_WORDLE_WIT.winPerfectQuip,
    winQuip: wit?.winQuip ?? DEFAULT_CROSS_WORDLE_WIT.winQuip,
  };
})();

export function getCrossWordleSeedPool(primary?: CrossWordleData): CrossWordleData[] {
  const game = bonusGamesSeed.bonusGames.find((g) => g.type === 'cross-wordle');
  const seeded: CrossWordleData[] = (
    (game?.starterPuzzles ?? []) as unknown as CrossWordleData[]
  ).map((raw) => ({
    ...raw,
    kind: 'cross-wordle',
  }));
  const extras = getArcadeBonusCrossWordleBoards();
  const combined: CrossWordleData[] = [];
  const seen = new Set<string>();
  const pushUnique = (board: CrossWordleData) => {
    if (!board || !board.id || !Array.isArray(board.startGrid) || board.startGrid.length === 0) return;
    if (seen.has(board.id)) return;
    seen.add(board.id);
    const { boards: _ignored, ...rest } = board;
    combined.push({ ...rest, kind: 'cross-wordle' });
  };
  if (primary) {
    if (Array.isArray(primary.boards) && primary.boards.length > 0) {
      for (const b of primary.boards) pushUnique({ ...b, kind: 'cross-wordle' });
    } else {
      pushUnique(primary);
    }
  }
  for (const b of seeded) pushUnique(b);
  for (const b of extras) pushUnique(b);
  return combined;
}

function parseGrid(lines: string[]): string[][] {
  return lines.map((row) => row.toUpperCase().split(''));
}

function cloneGrid(grid: string[][]): string[][] {
  return grid.map((row) => [...row]);
}

export function isScrewCell(puzzle: CrossWordleData, r: number, c: number): boolean {
  return puzzle.solutionGrid[r]?.[c] === '#';
}

/**
 * Dynamic 2-pass Wordle feedback recalculated across all 6 crossing words
 * (Across rows 0, 2, 4 and Down cols 0, 2, 4).
 * - 'G': Exact spot match (Emerald ✓, locked!)
 * - 'Y': Present in an unmatched spot of that Across OR Down word (Sunburst Gold ◆)
 * - 'X': Not needed in either crossing word (Press Slate ×)
 * - '#': Watch-screw corner plate
 */
export function computeCrossWordleFeedback(
  grid: string[][],
  solutionLines: string[],
): CrossWordleTileFeedback[][] {
  const rows = solutionLines.length;
  const cols = solutionLines[0]?.length ?? 5;
  const feedback: CrossWordleTileFeedback[][] = Array.from({ length: rows }, (_, r) =>
    Array.from({ length: cols }, (_, c) => (solutionLines[r][c] === '#' ? '#' : 'X')),
  );

  const wordLines: Array<Array<[number, number]>> = [];
  for (let r = 0; r < rows; r += 2) {
    wordLines.push(Array.from({ length: cols }, (_, c) => [r, c] as [number, number]));
  }
  for (let c = 0; c < cols; c += 2) {
    wordLines.push(Array.from({ length: rows }, (_, r) => [r, c] as [number, number]));
  }

  for (const coords of wordLines) {
    const remainingCounts: Record<string, number> = {};
    for (const [r, c] of coords) {
      const target = solutionLines[r][c];
      if (target === '#') continue;
      if (grid[r]?.[c] === target) {
        feedback[r][c] = 'G';
      } else {
        remainingCounts[target] = (remainingCounts[target] ?? 0) + 1;
      }
    }
    for (const [r, c] of coords) {
      const target = solutionLines[r][c];
      if (target === '#') continue;
      const cur = grid[r]?.[c] ?? '';
      if (cur === target) continue;
      if ((remainingCounts[cur] ?? 0) > 0) {
        remainingCounts[cur] -= 1;
        if (feedback[r][c] !== 'G') {
          feedback[r][c] = 'Y';
        }
      }
    }
  }

  return feedback;
}

export function evaluateCrossWordle(
  state: CrossWordleState,
  puzzle: CrossWordleData,
): CrossWordleEvaluation {
  const feedback = computeCrossWordleFeedback(state.grid, puzzle.solutionGrid);
  let greenCount = 0;
  let yellowCount = 0;
  let totalLetterTiles = 0;

  for (let r = 0; r < puzzle.rows; r++) {
    for (let c = 0; c < puzzle.cols; c++) {
      const f = feedback[r][c];
      if (f === '#') continue;
      totalLetterTiles++;
      if (f === 'G') greenCount++;
      else if (f === 'Y') yellowCount++;
    }
  }

  const swapsRemaining = Math.max(0, puzzle.parSwaps - state.swapsUsed);
  const isSolved = totalLetterTiles > 0 && greenCount === totalLetterTiles;
  const isLost = !isSolved && swapsRemaining === 0;
  const status: CrossWordleStatus = isSolved ? 'won' : isLost ? 'lost' : 'playing';

  return {
    feedback,
    greenCount,
    yellowCount,
    totalLetterTiles,
    swapsRemaining,
    isSolved,
    isLost,
    status,
  };
}

export function createInitialCrossWordleState(
  puzzle: CrossWordleData,
  replayIndex = 0,
): CrossWordleState {
  return {
    grid: parseGrid(puzzle.startGrid),
    swapsUsed: 0,
    status: 'playing',
    undoStack: [],
    redoStack: [],
    hintsUsed: 0,
    replayIndex,
  };
}

export function hydrateCrossWordleState(
  puzzle: CrossWordleData,
  saved: CrossWordleState | null | undefined,
  fallbackReplayIndex = 0,
): CrossWordleState {
  const preservedSolvedIds = Array.isArray(saved?.solvedBoardIds)
    ? saved.solvedBoardIds.filter((id): id is string => typeof id === 'string')
    : undefined;
  if (
    !saved ||
    typeof saved !== 'object' ||
    !Array.isArray(saved.grid) ||
    (saved.boardId && saved.boardId !== puzzle.id)
  ) {
    return {
      ...createInitialCrossWordleState(puzzle, fallbackReplayIndex),
      boardId: puzzle.id,
      ...(preservedSolvedIds?.length ? { solvedBoardIds: preservedSolvedIds } : {}),
    };
  }
  const cleanGrid = parseGrid(puzzle.startGrid);
  for (let r = 0; r < puzzle.rows; r++) {
    for (let c = 0; c < puzzle.cols; c++) {
      if (isScrewCell(puzzle, r, c)) {
        cleanGrid[r][c] = '#';
      } else {
        const ch = saved.grid[r]?.[c];
        if (typeof ch === 'string' && /^[A-Z]$/i.test(ch)) {
          cleanGrid[r][c] = ch.toUpperCase();
        }
      }
    }
  }
  const swapsUsed =
    typeof saved.swapsUsed === 'number' && saved.swapsUsed >= 0 ? Math.floor(saved.swapsUsed) : 0;

  const base: CrossWordleState = {
    grid: cleanGrid,
    swapsUsed,
    status: 'playing',
    undoStack: Array.isArray(saved.undoStack)
      ? saved.undoStack.slice(-MAX_UNDO_DEPTH).map((snap) => ({
          grid: cloneGrid(snap.grid),
          swapsUsed: snap.swapsUsed,
        }))
      : [],
    redoStack: Array.isArray(saved.redoStack)
      ? saved.redoStack.slice(-MAX_UNDO_DEPTH).map((snap) => ({
          grid: cloneGrid(snap.grid),
          swapsUsed: snap.swapsUsed,
        }))
      : [],
    hintsUsed: typeof saved.hintsUsed === 'number' && saved.hintsUsed >= 0 ? saved.hintsUsed : 0,
    replayIndex:
      typeof saved.replayIndex === 'number' && saved.replayIndex >= 0
        ? saved.replayIndex
        : fallbackReplayIndex,
    boardId: puzzle.id,
    ...(preservedSolvedIds?.length ? { solvedBoardIds: preservedSolvedIds } : {}),
  };
  const ev = evaluateCrossWordle(base, puzzle);
  return { ...base, status: ev.status };
}

/**
 * Swap two unlocked letter tiles, decrement remaining swaps, and recalculate live status.
 */
export function swapCrossWordleTiles(
  state: CrossWordleState,
  puzzle: CrossWordleData,
  a: [number, number],
  b: [number, number],
): { state: CrossWordleState; outcome: CrossWordleSwapOutcome } {
  const evBefore = evaluateCrossWordle(state, puzzle);
  if (evBefore.status !== 'playing') {
    return { state, outcome: { kind: 'ignored' } };
  }

  const [r1, c1] = a;
  const [r2, c2] = b;
  if (r1 === r2 && c1 === c2) {
    return { state, outcome: { kind: 'same-tile' } };
  }
  if (
    r1 < 0 ||
    r1 >= puzzle.rows ||
    c1 < 0 ||
    c1 >= puzzle.cols ||
    r2 < 0 ||
    r2 >= puzzle.rows ||
    c2 < 0 ||
    c2 >= puzzle.cols ||
    isScrewCell(puzzle, r1, c1) ||
    isScrewCell(puzzle, r2, c2)
  ) {
    return { state, outcome: { kind: 'ignored' } };
  }

  // Locked emerald ('G') tiles cannot be moved
  if (evBefore.feedback[r1][c1] === 'G' || evBefore.feedback[r2][c2] === 'G') {
    return { state, outcome: { kind: 'locked-tile' } };
  }

  const nextGrid = cloneGrid(state.grid);
  const tmp = nextGrid[r1][c1];
  nextGrid[r1][c1] = nextGrid[r2][c2];
  nextGrid[r2][c2] = tmp;

  const nextCandidate: CrossWordleState = {
    ...state,
    grid: nextGrid,
    swapsUsed: state.swapsUsed + 1,
    undoStack: [
      ...state.undoStack,
      { grid: cloneGrid(state.grid), swapsUsed: state.swapsUsed },
    ].slice(-MAX_UNDO_DEPTH),
    redoStack: [],
  };

  const evAfter = evaluateCrossWordle(nextCandidate, puzzle);
  const newlyLocked = Math.max(0, evAfter.greenCount - evBefore.greenCount);

  return {
    state: { ...nextCandidate, status: evAfter.status },
    outcome: { kind: 'swapped', from: a, to: b, newlyLocked },
  };
}

export function undoCrossWordle(
  state: CrossWordleState,
  puzzle: CrossWordleData,
): CrossWordleState {
  if (state.undoStack.length === 0) return state;
  const prev = state.undoStack[state.undoStack.length - 1];
  const candidate: CrossWordleState = {
    ...state,
    grid: cloneGrid(prev.grid),
    swapsUsed: prev.swapsUsed,
    undoStack: state.undoStack.slice(0, -1),
    redoStack: [
      ...state.redoStack,
      { grid: cloneGrid(state.grid), swapsUsed: state.swapsUsed },
    ].slice(-MAX_UNDO_DEPTH),
  };
  return { ...candidate, status: evaluateCrossWordle(candidate, puzzle).status };
}

export function redoCrossWordle(
  state: CrossWordleState,
  puzzle: CrossWordleData,
): CrossWordleState {
  if (state.redoStack.length === 0) return state;
  const next = state.redoStack[state.redoStack.length - 1];
  const candidate: CrossWordleState = {
    ...state,
    grid: cloneGrid(next.grid),
    swapsUsed: next.swapsUsed,
    undoStack: [
      ...state.undoStack,
      { grid: cloneGrid(state.grid), swapsUsed: state.swapsUsed },
    ].slice(-MAX_UNDO_DEPTH),
    redoStack: state.redoStack.slice(0, -1),
  };
  return { ...candidate, status: evaluateCrossWordle(candidate, puzzle).status };
}

export function computeCrossWordleProgressPercent(
  state: CrossWordleState,
  puzzle: CrossWordleData,
): number {
  const ev = evaluateCrossWordle(state, puzzle);
  if (ev.isSolved) return 100;
  const startFb = computeCrossWordleFeedback(parseGrid(puzzle.startGrid), puzzle.solutionGrid);
  let startGreens = 0;
  for (const row of startFb) {
    for (const cell of row) {
      if (cell === 'G') startGreens++;
    }
  }
  const initialGreens = Math.max(startGreens, puzzle.lockedAnchorCells?.length ?? 0);
  const denom = Math.max(1, ev.totalLetterTiles - initialGreens);
  const progress = Math.max(0, ev.greenCount - initialGreens) / denom;
  return Math.min(95, Math.round(progress * 100));
}

/**
 * Non-spoiler single-swap hint: finds one optimal unlocked swap (preferring a
 * direct 2-for-1 mutual emerald lock!) and performs it cleanly without costing
 * a player swap. Never dumps the remaining solution!
 */
export function applyCrossWordleHint(
  state: CrossWordleState,
  puzzle: CrossWordleData,
): { state: CrossWordleState; swapped: [[number, number], [number, number]] | null } {
  const ev = evaluateCrossWordle(state, puzzle);
  if (ev.status !== 'playing') return { state, swapped: null };

  const wrongCoords: Array<[number, number]> = [];
  for (let r = 0; r < puzzle.rows; r++) {
    for (let c = 0; c < puzzle.cols; c++) {
      if (ev.feedback[r][c] !== '#' && ev.feedback[r][c] !== 'G') {
        wrongCoords.push([r, c]);
      }
    }
  }

  let bestPair: [[number, number], [number, number]] | null = null;

  // Prefer a 2-for-1 direct mutual swap first!
  for (let i = 0; i < wrongCoords.length && !bestPair; i++) {
    const [r1, c1] = wrongCoords[i];
    const need1 = puzzle.solutionGrid[r1][c1];
    const have1 = state.grid[r1][c1];
    for (let j = i + 1; j < wrongCoords.length; j++) {
      const [r2, c2] = wrongCoords[j];
      if (state.grid[r2][c2] === need1 && puzzle.solutionGrid[r2][c2] === have1) {
        bestPair = [
          [r1, c1],
          [r2, c2],
        ];
        break;
      }
    }
  }

  // Fallback: lock one single misplaced tile into its exact target slot
  if (!bestPair && wrongCoords.length >= 2) {
    const [r1, c1] = wrongCoords[0];
    const need1 = puzzle.solutionGrid[r1][c1];
    const donor = wrongCoords.find(([r2, c2], idx) => idx > 0 && state.grid[r2][c2] === need1);
    if (donor) {
      bestPair = [[r1, c1], donor];
    }
  }

  if (!bestPair) return { state, swapped: null };

  const [[r1, c1], [r2, c2]] = bestPair;
  const nextGrid = cloneGrid(state.grid);
  const tmp = nextGrid[r1][c1];
  nextGrid[r1][c1] = nextGrid[r2][c2];
  nextGrid[r2][c2] = tmp;

  const candidate: CrossWordleState = {
    ...state,
    grid: nextGrid,
    undoStack: [
      ...state.undoStack,
      { grid: cloneGrid(state.grid), swapsUsed: state.swapsUsed },
    ].slice(-MAX_UNDO_DEPTH),
    redoStack: [],
    hintsUsed: state.hintsUsed + 1,
  };
  return {
    state: { ...candidate, status: evaluateCrossWordle(candidate, puzzle).status },
    swapped: bestPair,
  };
}
