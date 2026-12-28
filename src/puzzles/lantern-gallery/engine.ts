/**
 * Game #23: Lantern Gallery (Brass Akari / Light Up) Engine
 *
 * Pure deterministic optical line-of-sight illumination, crimson glare-pair
 * raycasting, numbered pillar verification, smart-assist lit-cell tap cycling,
 * non-spoiler single-step hints, and full multi-step Undo/Redo (including post-solve).
 */

import type { LanternGalleryData } from '../../contracts';
import bonusGamesSeed from '../../../content/shared/bonus-games-seed.json';

export type { LanternGalleryData };

export type LanternCellMark = 'empty' | 'lantern' | 'mark-dark';
export type LanternToolMode = 'lantern' | 'mark-dark';

export interface LanternGalleryState {
  cells: LanternCellMark[][];
  tool: LanternToolMode;
  undoStack: LanternCellMark[][][];
  redoStack: LanternCellMark[][][];
  hintsUsed: number;
  replayIndex: number;
  boardId?: string;
  solvedBoardIds?: string[];
}

export interface LanternGlarePair {
  key: string;
  a: { r: number; c: number };
  b: { r: number; c: number };
}

export interface PillarEvaluation {
  r: number;
  c: number;
  target: number;
  adjacentLanterns: number;
  status: 'under' | 'satisfied' | 'over';
}

export interface LanternGalleryEvaluation {
  /** Number of lanterns illuminating each cell (open cells with > 0 are lit) */
  litCounts: number[][];
  totalOpenCells: number;
  litOpenCells: number;
  darkLeftCount: number;
  lanternCount: number;
  glarePairs: LanternGlarePair[];
  glareLanternKeys: Set<string>;
  pillarByKey: Record<string, PillarEvaluation>;
  overlitPillars: PillarEvaluation[];
  allPillarsSatisfied: boolean;
  isSolved: boolean;
}

export interface LanternTapOutcome {
  state: LanternGalleryState;
  changed: boolean;
  nextValue: LanternCellMark | null;
  smartAssistedDarkMark: boolean;
}

export interface LanternHintOutcome {
  state: LanternGalleryState;
  cell: { r: number; c: number } | null;
  action: 'placed-lantern' | 'removed-wrong' | 'already-solved';
}

const MAX_UNDO_DEPTH = 120;

export interface LanternWitCopy {
  completionStamp: string;
  startQuip: string;
  halfwayQuip: string;
  glareWarnQuip: string;
  pillarWarnQuip: string;
  winQuip: string;
}

const DEFAULT_LANTERN_WIT: LanternWitCopy = {
  completionStamp: 'LIT',
  startQuip: 'Dark corridors ahead—strike the first Tiffany brass lantern.',
  halfwayQuip: 'Golden skylight spreading fast—mind the zero-pillar shadows.',
  glareWarnQuip: 'Two lanterns are staring straight at each other—dim one.',
  pillarWarnQuip: 'Check the pillar count—one gallery corner is overlit.',
  winQuip: 'Every corridor bathed in amber—zero glare across the hall.',
};

export const LANTERN_GALLERY_WIT: LanternWitCopy = (() => {
  const game = bonusGamesSeed.bonusGames.find((g) => g.type === 'lantern-gallery');
  const wit = game?.livingWorldWit as Partial<LanternWitCopy> | undefined;
  return {
    completionStamp: wit?.completionStamp ?? DEFAULT_LANTERN_WIT.completionStamp,
    startQuip: wit?.startQuip ?? DEFAULT_LANTERN_WIT.startQuip,
    halfwayQuip: wit?.halfwayQuip ?? DEFAULT_LANTERN_WIT.halfwayQuip,
    glareWarnQuip: wit?.glareWarnQuip ?? DEFAULT_LANTERN_WIT.glareWarnQuip,
    pillarWarnQuip: wit?.pillarWarnQuip ?? DEFAULT_LANTERN_WIT.pillarWarnQuip,
    winQuip: wit?.winQuip ?? DEFAULT_LANTERN_WIT.winQuip,
  };
})();

export function getLanternGallerySeedPool(primary?: LanternGalleryData): LanternGalleryData[] {
  const game = bonusGamesSeed.bonusGames.find((g) => g.type === 'lantern-gallery');
  const seeded: LanternGalleryData[] = ((game?.starterPuzzles ?? []) as unknown as LanternGalleryData[]).map(
    (raw) => ({
      ...raw,
      kind: 'lantern-gallery',
    }),
  );
  if (!primary) return seeded;
  const combined: LanternGalleryData[] = [];
  const seen = new Set<string>();
  const pushUnique = (board: LanternGalleryData) => {
    if (!board || !board.id || !Array.isArray(board.grid) || board.grid.length === 0) return;
    if (seen.has(board.id)) return;
    seen.add(board.id);
    const { boards: _ignored, ...rest } = board;
    combined.push({ ...rest, kind: 'lantern-gallery' });
  };
  if (Array.isArray(primary.boards) && primary.boards.length > 0) {
    for (const b of primary.boards) pushUnique({ ...b, kind: 'lantern-gallery' });
  } else {
    pushUnique(primary);
  }
  for (const b of seeded) pushUnique(b);
  return combined;
}

export function isPillarChar(ch: string | undefined): boolean {
  return ch === '#' || (ch !== undefined && ch >= '0' && ch <= '4');
}

export function getPillarTarget(ch: string | undefined): number | null {
  if (ch !== undefined && ch >= '0' && ch <= '4') return Number(ch);
  return null;
}

export function cloneLanternCells(cells: LanternCellMark[][]): LanternCellMark[][] {
  return cells.map((row) => [...row]);
}

export function createEmptyLanternCells(rows: number, cols: number): LanternCellMark[][] {
  return Array.from({ length: rows }, () => Array.from({ length: cols }, () => 'empty' as LanternCellMark));
}

export function createInitialLanternState(
  puzzle: LanternGalleryData,
  replayIndex = 0,
): LanternGalleryState {
  return {
    cells: createEmptyLanternCells(puzzle.rows, puzzle.cols),
    tool: 'lantern',
    undoStack: [],
    redoStack: [],
    hintsUsed: 0,
    replayIndex,
  };
}

export function hydrateLanternState(
  puzzle: LanternGalleryData,
  saved: LanternGalleryState | null | undefined,
  fallbackReplayIndex = 0,
): LanternGalleryState {
  const preservedSolvedIds = Array.isArray(saved?.solvedBoardIds)
    ? saved.solvedBoardIds.filter((id): id is string => typeof id === 'string')
    : undefined;
  if (
    !saved ||
    typeof saved !== 'object' ||
    !Array.isArray(saved.cells) ||
    (saved.boardId && saved.boardId !== puzzle.id)
  ) {
    return {
      ...createInitialLanternState(puzzle, fallbackReplayIndex),
      boardId: puzzle.id,
      ...(preservedSolvedIds?.length ? { solvedBoardIds: preservedSolvedIds } : {}),
    };
  }
  const cleanCells = createEmptyLanternCells(puzzle.rows, puzzle.cols);
  for (let r = 0; r < puzzle.rows; r++) {
    for (let c = 0; c < puzzle.cols; c++) {
      if (isPillarChar(puzzle.grid[r]?.[c])) continue;
      const val = saved.cells[r]?.[c];
      if (val === 'lantern' || val === 'mark-dark') {
        cleanCells[r][c] = val;
      }
    }
  }
  return {
    cells: cleanCells,
    tool: saved.tool === 'mark-dark' ? 'mark-dark' : 'lantern',
    undoStack: Array.isArray(saved.undoStack)
      ? saved.undoStack.slice(-MAX_UNDO_DEPTH).map(cloneLanternCells)
      : [],
    redoStack: Array.isArray(saved.redoStack)
      ? saved.redoStack.slice(-MAX_UNDO_DEPTH).map(cloneLanternCells)
      : [],
    hintsUsed: typeof saved.hintsUsed === 'number' && saved.hintsUsed >= 0 ? saved.hintsUsed : 0,
    replayIndex:
      typeof saved.replayIndex === 'number' && saved.replayIndex >= 0
        ? saved.replayIndex
        : fallbackReplayIndex,
    boardId: puzzle.id,
    ...(preservedSolvedIds?.length ? { solvedBoardIds: preservedSolvedIds } : {}),
  };
}

export function setLanternTool(state: LanternGalleryState, tool: LanternToolMode): LanternGalleryState {
  if (state.tool === tool) return state;
  return { ...state, tool };
}

/**
 * Full optical line-of-sight evaluation:
 * - Floods Sunburst Gold light in all 4 cardinal directions from each lantern until blocked by a pillar.
 * - Detects every unobstructed lantern-to-lantern glare pair.
 * - Counts orthogonally adjacent lanterns around every numbered pillar (0..4).
 */
export function evaluateLanternGallery(
  state: LanternGalleryState,
  puzzle: LanternGalleryData,
): LanternGalleryEvaluation {
  const { rows, cols, grid } = puzzle;
  const litCounts = Array.from({ length: rows }, () => Array.from({ length: cols }, () => 0));
  const glarePairs: LanternGlarePair[] = [];
  const glarePairSet = new Set<string>();
  const glareLanternKeys = new Set<string>();
  let lanternCount = 0;

  const dirs: Array<[number, number]> = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (isPillarChar(grid[r]?.[c])) continue;
      if (state.cells[r]?.[c] !== 'lantern') continue;

      lanternCount++;
      litCounts[r][c] += 1;

      for (const [dr, dc] of dirs) {
        let nr = r + dr;
        let nc = c + dc;
        while (nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
          if (isPillarChar(grid[nr]?.[nc])) break;
          litCounts[nr][nc] += 1;
          if (state.cells[nr]?.[nc] === 'lantern') {
            const k1 = `${r},${c}`;
            const k2 = `${nr},${nc}`;
            const pairKey = k1 < k2 ? `${k1}|${k2}` : `${k2}|${k1}`;
            if (!glarePairSet.has(pairKey)) {
              glarePairSet.add(pairKey);
              glarePairs.push({
                key: pairKey,
                a: { r, c },
                b: { r: nr, c: nc },
              });
            }
            glareLanternKeys.add(k1);
            glareLanternKeys.add(k2);
          }
          nr += dr;
          nc += dc;
        }
      }
    }
  }

  let totalOpenCells = 0;
  let litOpenCells = 0;
  const pillarByKey: Record<string, PillarEvaluation> = {};
  const overlitPillars: PillarEvaluation[] = [];
  let allPillarsSatisfied = true;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const ch = grid[r]?.[c];
      if (!isPillarChar(ch)) {
        totalOpenCells++;
        if (litCounts[r][c] > 0) litOpenCells++;
        continue;
      }

      const target = getPillarTarget(ch);
      if (target !== null) {
        let adj = 0;
        for (const [dr, dc] of dirs) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && state.cells[nr]?.[nc] === 'lantern') {
            adj++;
          }
        }
        const status: 'under' | 'satisfied' | 'over' =
          adj === target ? 'satisfied' : adj > target ? 'over' : 'under';
        const pEval: PillarEvaluation = { r, c, target, adjacentLanterns: adj, status };
        pillarByKey[`${r},${c}`] = pEval;
        if (status !== 'satisfied') allPillarsSatisfied = false;
        if (status === 'over') overlitPillars.push(pEval);
      }
    }
  }

  const darkLeftCount = Math.max(0, totalOpenCells - litOpenCells);
  const isSolved =
    totalOpenCells > 0 && darkLeftCount === 0 && glarePairs.length === 0 && allPillarsSatisfied;

  return {
    litCounts,
    totalOpenCells,
    litOpenCells,
    darkLeftCount,
    lanternCount,
    glarePairs,
    glareLanternKeys,
    pillarByKey,
    overlitPillars,
    allPillarsSatisfied,
    isSolved,
  };
}

function commitCellChange(
  state: LanternGalleryState,
  r: number,
  c: number,
  nextValue: LanternCellMark,
): LanternGalleryState {
  const prev = cloneLanternCells(state.cells);
  const nextCells = cloneLanternCells(state.cells);
  nextCells[r][c] = nextValue;
  return {
    ...state,
    cells: nextCells,
    undoStack: [...state.undoStack, prev].slice(-MAX_UNDO_DEPTH),
    redoStack: [],
  };
}

/**
 * 1-Tap cell interaction honoring BOTH:
 * - Unlit tile in Lamp mode: Empty -> Tiffany Lantern -> Graphite × -> Empty
 * - Pre-Mortem Smart-Assist on already-lit tiles: Empty -> Graphite × -> Tiffany Lantern -> Empty
 *   (prevents accidental glare taps while still letting players test glare explicitly!)
 * - Dark × tool (or long-press forceDark): toggles Graphite × <-> Empty cleanly.
 */
export function tapLanternCell(
  state: LanternGalleryState,
  puzzle: LanternGalleryData,
  r: number,
  c: number,
  options?: { forceDarkToggle?: boolean },
): LanternTapOutcome {
  if (r < 0 || r >= puzzle.rows || c < 0 || c >= puzzle.cols) {
    return { state, changed: false, nextValue: null, smartAssistedDarkMark: false };
  }
  if (isPillarChar(puzzle.grid[r]?.[c])) {
    return { state, changed: false, nextValue: null, smartAssistedDarkMark: false };
  }

  const current = state.cells[r][c];

  if (options?.forceDarkToggle || state.tool === 'mark-dark') {
    const nextValue: LanternCellMark = current === 'mark-dark' ? 'empty' : 'mark-dark';
    return {
      state: commitCellChange(state, r, c, nextValue),
      changed: true,
      nextValue,
      smartAssistedDarkMark: false,
    };
  }

  // Lamp mode: check whether this cell is currently illuminated by ANOTHER lantern
  const evalNow = evaluateLanternGallery(state, puzzle);
  const litByOther = evalNow.litCounts[r][c] > (current === 'lantern' ? 1 : 0);

  let nextValue: LanternCellMark;
  let smartAssistedDarkMark = false;

  if (litByOther) {
    // Smart-assist order: empty -> mark-dark -> lantern -> empty
    if (current === 'empty') {
      nextValue = 'mark-dark';
      smartAssistedDarkMark = true;
    } else if (current === 'mark-dark') {
      nextValue = 'lantern';
    } else {
      nextValue = 'empty';
    }
  } else {
    // Standard Akari cycle: empty -> lantern -> mark-dark -> empty
    if (current === 'empty') {
      nextValue = 'lantern';
    } else if (current === 'lantern') {
      nextValue = 'mark-dark';
    } else {
      nextValue = 'empty';
    }
  }

  return {
    state: commitCellChange(state, r, c, nextValue),
    changed: true,
    nextValue,
    smartAssistedDarkMark,
  };
}

export function setLanternCellExplicit(
  state: LanternGalleryState,
  puzzle: LanternGalleryData,
  r: number,
  c: number,
  value: LanternCellMark,
): LanternGalleryState {
  if (r < 0 || r >= puzzle.rows || c < 0 || c >= puzzle.cols) return state;
  if (isPillarChar(puzzle.grid[r]?.[c])) return state;
  if (state.cells[r][c] === value) return state;
  return commitCellChange(state, r, c, value);
}

export function undoLanternGallery(state: LanternGalleryState): LanternGalleryState {
  if (state.undoStack.length === 0) return state;
  const prev = state.undoStack[state.undoStack.length - 1];
  return {
    ...state,
    cells: cloneLanternCells(prev),
    undoStack: state.undoStack.slice(0, -1),
    redoStack: [...state.redoStack, cloneLanternCells(state.cells)].slice(-MAX_UNDO_DEPTH),
  };
}

export function redoLanternGallery(state: LanternGalleryState): LanternGalleryState {
  if (state.redoStack.length === 0) return state;
  const next = state.redoStack[state.redoStack.length - 1];
  return {
    ...state,
    cells: cloneLanternCells(next),
    undoStack: [...state.undoStack, cloneLanternCells(state.cells)].slice(-MAX_UNDO_DEPTH),
    redoStack: state.redoStack.slice(0, -1),
  };
}

export function computeLanternProgressPercent(
  state: LanternGalleryState,
  puzzle: LanternGalleryData,
): number {
  const ev = evaluateLanternGallery(state, puzzle);
  if (ev.isSolved) return 100;
  if (ev.totalOpenCells === 0) return 0;
  const litRatio = ev.litOpenCells / ev.totalOpenCells;
  const penalty = ev.glarePairs.length > 0 || ev.overlitPillars.length > 0 ? 10 : 0;
  return Math.max(0, Math.min(95, Math.round(litRatio * 100) - penalty));
}

/**
 * Non-spoiler single-step hint:
 * 1) If any placed lantern is NOT in the unique solution, remove that single misplaced lantern.
 * 2) Otherwise ignite ONE missing solution lantern (preferring an unlit cell or unsatisfied pillar neighbor).
 */
export function applyLanternHint(
  state: LanternGalleryState,
  puzzle: LanternGalleryData,
): LanternHintOutcome {
  const evalNow = evaluateLanternGallery(state, puzzle);
  if (evalNow.isSolved) {
    return { state, cell: null, action: 'already-solved' };
  }

  const solSet = new Set(puzzle.solutionLanterns.map(([r, c]) => `${r},${c}`));

  // Step 1: Clear one misplaced lantern first
  for (let r = 0; r < puzzle.rows; r++) {
    for (let c = 0; c < puzzle.cols; c++) {
      if (state.cells[r][c] === 'lantern' && !solSet.has(`${r},${c}`)) {
        const next = commitCellChange(state, r, c, 'mark-dark');
        return {
          state: { ...next, hintsUsed: next.hintsUsed + 1 },
          cell: { r, c },
          action: 'removed-wrong',
        };
      }
    }
  }

  // Step 2: Place one missing solution lantern (prioritizing unlit squares first)
  const missing = puzzle.solutionLanterns.filter(([r, c]) => state.cells[r]?.[c] !== 'lantern');
  if (missing.length === 0) {
    return { state, cell: null, action: 'already-solved' };
  }
  const preferred = missing.find(([r, c]) => evalNow.litCounts[r][c] === 0) ?? missing[0];
  const [tr, tc] = preferred;
  const next = commitCellChange(state, tr, tc, 'lantern');
  return {
    state: { ...next, hintsUsed: next.hintsUsed + 1 },
    cell: { r: tr, c: tc },
    action: 'placed-lantern',
  };
}
