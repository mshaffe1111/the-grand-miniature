/**
 * Milestone Game #35: Brass Nurikabe (Classic Nikoli Islands in the Stream)
 * Pure Deterministic Logic & Live 4-Rule Evaluator
 *
 * Cell Marks (non-clue tiles):
 *  - 0 = open (unpainted linen ledger)
 *  - 1 = water (deep sea-glass ink stream)
 *  - 2 = dot (confirmed brass island rivet)
 *
 * Fixed clue tiles always remain non-water islands and cannot be overwritten.
 */

import {
  BRASS_NURIKABE_SEED_BOARDS,
  type BrassNurikabeBoard,
  type BrassNurikabeData,
  type NurikabeClue,
  type NurikabeCoord,
} from './seeds';

export {
  BRASS_NURIKABE_SEED_BOARDS,
  type BrassNurikabeBoard,
  type BrassNurikabeData,
  type NurikabeClue,
  type NurikabeCoord,
};

export type NurikabeCellMark = 0 | 1 | 2;
export type NurikabeTool = 'water' | 'dot' | 'clear';

export interface BrassNurikabeState {
  marks: NurikabeCellMark[][];
  tool: NurikabeTool;
  hintsUsed: number;
  replayIndex: number;
  boardId?: string;
  undoStack: NurikabeCellMark[][][];
  redoStack: NurikabeCellMark[][][];
}

export interface NurikabeEvaluation {
  /** Clue keys whose carved-out non-water island has exact area N & only 1 clue */
  satisfiedClueKeys: Set<string>;
  /** All cell keys belonging to satisfied islands (emerald-gold glow) */
  satisfiedIslandCells: Set<string>;
  /** Cells belonging to an island merging >= 2 clues */
  mergedIslandCells: Set<string>;
  /** Cells belonging to a single-clue island exceeding its target area N */
  oversizedIslandCells: Set<string>;
  /** Cells belonging to a water-trapped single-clue island with area < N */
  undersizedIslandCells: Set<string>;
  /** Cells belonging to a water-enclosed non-water pocket containing 0 clues */
  orphanIslandCells: Set<string>;
  /** Water cells inside any 2x2 water pool */
  poolWaterCells: Set<string>;
  /** Water cells isolated into a disconnected stream pocket */
  disconnectedWaterCells: Set<string>;
  /** Connected orthogonal components of currently painted water tiles */
  waterComponents: Array<Array<{ r: number; c: number }>>;
  waterCount: number;
  targetWaterCount: number;
  dotCount: number;
  satisfiedClueCount: number;
  totalClueCount: number;
  isSolved: boolean;
}

export const BRASS_NURIKABE_WIT = {
  poolQuip: '2×2 pool! Never let sea-glass stream form a solid 2×2 block.',
  mergedQuip: 'Two clues merged! Separate every numbered island with stream.',
  oversizedQuip: 'Island too large! Trim extra land back with sea-glass stream.',
  undersizedQuip: 'Island pinched short! Open water so that clue can reach its area.',
  orphanQuip: 'Unnumbered orphan island! Every enclosed land pocket needs a clue.',
  disconnectedQuip: 'Split stream! All sea-glass water must flow as one connected sea.',
  halfwayQuip: 'Half the tide charted—watch corners for sneaky 2×2 pools!',
  winQuip: 'Every island exact and one unbroken sea-glass stream—master chart!',
} as const;

const ORTHO_DIRS: readonly (readonly [number, number])[] = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
];

const MAX_UNDO = 120;

export function nurikabeKey(r: number, c: number): string {
  return `${r},${c}`;
}

export function buildClueMap(board: BrassNurikabeBoard): Map<string, number> {
  const map = new Map<string, number>();
  for (const [r, c, val] of board.clues) {
    map.set(nurikabeKey(r, c), val);
  }
  return map;
}

export function getBrassNurikabeSeedPool(primary?: BrassNurikabeData): BrassNurikabeBoard[] {
  const pool: BrassNurikabeBoard[] = [];
  const seen = new Set<string>();
  const pushUnique = (b: BrassNurikabeBoard | undefined) => {
    if (!b || seen.has(b.id)) return;
    seen.add(b.id);
    pool.push(b);
  };
  if (primary?.boards && primary.boards.length > 0) {
    for (const b of primary.boards) pushUnique(b);
  } else if (primary) {
    pushUnique(primary);
  }
  for (const b of BRASS_NURIKABE_SEED_BOARDS) pushUnique(b);
  return pool;
}

export function cloneNurikabeMarks(marks: NurikabeCellMark[][]): NurikabeCellMark[][] {
  return marks.map((row) => [...row]);
}

function makeEmptyMarks(size: number): NurikabeCellMark[][] {
  return Array.from({ length: size }, () => Array<NurikabeCellMark>(size).fill(0));
}

export function createInitialNurikabeState(
  board: BrassNurikabeBoard,
  replayIndex = 0,
): BrassNurikabeState {
  return {
    marks: makeEmptyMarks(board.size),
    tool: 'water',
    hintsUsed: 0,
    replayIndex,
    boardId: board.id,
    undoStack: [],
    redoStack: [],
  };
}

export function hydrateNurikabeState(
  board: BrassNurikabeBoard,
  saved: BrassNurikabeState | null | undefined,
  replayIndex = 0,
): BrassNurikabeState {
  const base: BrassNurikabeState = { ...createInitialNurikabeState(board, replayIndex), boardId: board.id };
  if (
    !saved ||
    (saved.boardId && saved.boardId !== board.id) ||
    !Array.isArray(saved.marks) ||
    saved.marks.length !== board.size
  ) {
    return base;
  }
  const clueMap = buildClueMap(board);
  const marks = makeEmptyMarks(board.size);
  for (let r = 0; r < board.size; r++) {
    const row = saved.marks[r];
    if (!Array.isArray(row) || row.length !== board.size) continue;
    for (let c = 0; c < board.size; c++) {
      if (clueMap.has(nurikabeKey(r, c))) {
        marks[r][c] = 0;
      } else {
        const v = row[c];
        marks[r][c] = v === 1 || v === 2 ? v : 0;
      }
    }
  }
  const validTool: NurikabeTool =
    saved.tool === 'dot' || saved.tool === 'clear' ? saved.tool : 'water';
  return {
    marks,
    tool: validTool,
    hintsUsed: typeof saved.hintsUsed === 'number' && saved.hintsUsed >= 0 ? saved.hintsUsed : 0,
    replayIndex,
    undoStack: Array.isArray(saved.undoStack)
      ? saved.undoStack
          .filter((snap) => Array.isArray(snap) && snap.length === board.size)
          .slice(-MAX_UNDO)
          .map(cloneNurikabeMarks)
      : [],
    redoStack: Array.isArray(saved.redoStack)
      ? saved.redoStack
          .filter((snap) => Array.isArray(snap) && snap.length === board.size)
          .slice(-MAX_UNDO)
          .map(cloneNurikabeMarks)
      : [],
  };
}

export function setNurikabeTool(
  state: BrassNurikabeState,
  tool: NurikabeTool,
): BrassNurikabeState {
  if (state.tool === tool) return state;
  return { ...state, tool };
}

export function setNurikabeCell(
  state: BrassNurikabeState,
  board: BrassNurikabeBoard,
  r: number,
  c: number,
  mark: NurikabeCellMark,
  pushUndo = true,
): BrassNurikabeState {
  if (r < 0 || r >= board.size || c < 0 || c >= board.size) return state;
  const clueMap = buildClueMap(board);
  if (clueMap.has(nurikabeKey(r, c))) return state;
  if (state.marks[r][c] === mark) return state;

  const nextMarks = cloneNurikabeMarks(state.marks);
  nextMarks[r][c] = mark;
  return {
    ...state,
    marks: nextMarks,
    undoStack: pushUndo
      ? [...state.undoStack.slice(-(MAX_UNDO - 1)), cloneNurikabeMarks(state.marks)]
      : state.undoStack,
    redoStack: pushUndo ? [] : state.redoStack,
  };
}

export function nextMarkForTool(
  current: NurikabeCellMark,
  tool: NurikabeTool,
): NurikabeCellMark {
  if (tool === 'clear') return 0;
  if (tool === 'dot') return current === 2 ? 0 : 2;
  // Primary 'water' tool cycles open(0) -> water(1) -> dot(2) -> open(0) on tap
  return current === 0 ? 1 : current === 1 ? 2 : 0;
}

export function cycleNurikabeCell(
  state: BrassNurikabeState,
  board: BrassNurikabeBoard,
  r: number,
  c: number,
  toolOverride?: NurikabeTool,
  pushUndo = true,
): BrassNurikabeState {
  if (r < 0 || r >= board.size || c < 0 || c >= board.size) return state;
  const clueMap = buildClueMap(board);
  if (clueMap.has(nurikabeKey(r, c))) return state;
  const activeTool = toolOverride ?? state.tool;
  const nextVal = nextMarkForTool(state.marks[r][c], activeTool);
  return setNurikabeCell(state, board, r, c, nextVal, pushUndo);
}

export function undoNurikabe(state: BrassNurikabeState): BrassNurikabeState {
  if (state.undoStack.length === 0) return state;
  const prev = state.undoStack[state.undoStack.length - 1];
  return {
    ...state,
    marks: cloneNurikabeMarks(prev),
    undoStack: state.undoStack.slice(0, -1),
    redoStack: [...state.redoStack.slice(-(MAX_UNDO - 1)), cloneNurikabeMarks(state.marks)],
  };
}

export function redoNurikabe(state: BrassNurikabeState): BrassNurikabeState {
  if (state.redoStack.length === 0) return state;
  const next = state.redoStack[state.redoStack.length - 1];
  return {
    ...state,
    marks: cloneNurikabeMarks(next),
    undoStack: [...state.undoStack.slice(-(MAX_UNDO - 1)), cloneNurikabeMarks(state.marks)],
    redoStack: state.redoStack.slice(0, -1),
  };
}

export function evaluateBrassNurikabe(
  state: BrassNurikabeState,
  board: BrassNurikabeBoard,
): NurikabeEvaluation {
  const n = board.size;
  const clueMap = buildClueMap(board);
  const totalClueArea = board.clues.reduce((acc, [, , v]) => acc + v, 0);
  const targetWaterCount = n * n - totalClueArea;

  const satisfiedClueKeys = new Set<string>();
  const satisfiedIslandCells = new Set<string>();
  const mergedIslandCells = new Set<string>();
  const oversizedIslandCells = new Set<string>();
  const undersizedIslandCells = new Set<string>();
  const orphanIslandCells = new Set<string>();
  const poolWaterCells = new Set<string>();
  const disconnectedWaterCells = new Set<string>();

  const isWater = (r: number, c: number): boolean =>
    !clueMap.has(nurikabeKey(r, c)) && state.marks[r][c] === 1;
  const isConfirmedIsland = (r: number, c: number): boolean =>
    clueMap.has(nurikabeKey(r, c)) || state.marks[r][c] === 2;

  let waterCount = 0;
  let dotCount = 0;
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (isWater(r, c)) waterCount++;
      else if (!clueMap.has(nurikabeKey(r, c)) && state.marks[r][c] === 2) dotCount++;
    }
  }

  // Rule 2: Instant 2x2 water pool scan
  for (let r = 0; r < n - 1; r++) {
    for (let c = 0; c < n - 1; c++) {
      if (
        isWater(r, c) &&
        isWater(r + 1, c) &&
        isWater(r, c + 1) &&
        isWater(r + 1, c + 1)
      ) {
        poolWaterCells.add(nurikabeKey(r, c));
        poolWaterCells.add(nurikabeKey(r + 1, c));
        poolWaterCells.add(nurikabeKey(r, c + 1));
        poolWaterCells.add(nurikabeKey(r + 1, c + 1));
      }
    }
  }

  // Rule 1A: Confirmed-island components (clue + dot) — instant merge & oversize feedback!
  const confVis = new Set<string>();
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const k = nurikabeKey(r, c);
      if (!isConfirmedIsland(r, c) || confVis.has(k)) continue;
      const comp: Array<{ r: number; c: number; key: string }> = [];
      const cluesInComp: Array<{ key: string; val: number }> = [];
      const queue: Array<[number, number]> = [[r, c]];
      confVis.add(k);
      while (queue.length > 0) {
        const [cr, cc] = queue.shift()!;
        const ck = nurikabeKey(cr, cc);
        comp.push({ r: cr, c: cc, key: ck });
        const cv = clueMap.get(ck);
        if (cv !== undefined) cluesInComp.push({ key: ck, val: cv });
        for (const [dr, dc] of ORTHO_DIRS) {
          const nr = cr + dr;
          const nc = cc + dc;
          if (nr < 0 || nr >= n || nc < 0 || nc >= n) continue;
          const nk = nurikabeKey(nr, nc);
          if (isConfirmedIsland(nr, nc) && !confVis.has(nk)) {
            confVis.add(nk);
            queue.push([nr, nc]);
          }
        }
      }
      if (cluesInComp.length >= 2) {
        for (const cell of comp) mergedIslandCells.add(cell.key);
      } else if (cluesInComp.length === 1 && comp.length > cluesInComp[0].val) {
        for (const cell of comp) oversizedIslandCells.add(cell.key);
      }
    }
  }

  // Rule 1B & Rule 4: Non-water partition (all cells not marked water)
  const nwVis = new Set<string>();
  let allNonWaterValid = true;
  let nonWaterComponentCount = 0;
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const k = nurikabeKey(r, c);
      if (isWater(r, c) || nwVis.has(k)) continue;
      nonWaterComponentCount++;
      const comp: Array<{ r: number; c: number; key: string }> = [];
      const cluesInComp: Array<{ key: string; val: number }> = [];
      const queue: Array<[number, number]> = [[r, c]];
      nwVis.add(k);
      while (queue.length > 0) {
        const [cr, cc] = queue.shift()!;
        const ck = nurikabeKey(cr, cc);
        comp.push({ r: cr, c: cc, key: ck });
        const cv = clueMap.get(ck);
        if (cv !== undefined) cluesInComp.push({ key: ck, val: cv });
        for (const [dr, dc] of ORTHO_DIRS) {
          const nr = cr + dr;
          const nc = cc + dc;
          if (nr < 0 || nr >= n || nc < 0 || nc >= n) continue;
          const nk = nurikabeKey(nr, nc);
          if (!isWater(nr, nc) && !nwVis.has(nk)) {
            nwVis.add(nk);
            queue.push([nr, nc]);
          }
        }
      }

      if (cluesInComp.length === 0) {
        // Enclosed 0-clue land pocket surrounded completely by water/edges -> orphan island!
        allNonWaterValid = false;
        for (const cell of comp) orphanIslandCells.add(cell.key);
      } else if (cluesInComp.length === 1) {
        const { key: clueKey, val } = cluesInComp[0];
        if (comp.length === val) {
          satisfiedClueKeys.add(clueKey);
          for (const cell of comp) satisfiedIslandCells.add(cell.key);
        } else if (comp.length < val) {
          // Completely enclosed by water yet smaller than N -> trapped undersized island!
          allNonWaterValid = false;
          for (const cell of comp) undersizedIslandCells.add(cell.key);
        } else {
          // comp.length > val
          allNonWaterValid = false;
          if (waterCount >= targetWaterCount) {
            for (const cell of comp) oversizedIslandCells.add(cell.key);
          }
        }
      } else {
        // >= 2 clues in one non-water component
        allNonWaterValid = false;
        if (waterCount >= targetWaterCount) {
          for (const cell of comp) mergedIslandCells.add(cell.key);
        }
      }
    }
  }

  // Rule 3: Water connectivity BFS
  const wVis = new Set<string>();
  const waterComponents: Array<Array<{ r: number; c: number }>> = [];
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const k = nurikabeKey(r, c);
      if (!isWater(r, c) || wVis.has(k)) continue;
      const comp: Array<{ r: number; c: number }> = [];
      const queue: Array<[number, number]> = [[r, c]];
      wVis.add(k);
      while (queue.length > 0) {
        const [cr, cc] = queue.shift()!;
        comp.push({ r: cr, c: cc });
        for (const [dr, dc] of ORTHO_DIRS) {
          const nr = cr + dr;
          const nc = cc + dc;
          if (nr < 0 || nr >= n || nc < 0 || nc >= n) continue;
          const nk = nurikabeKey(nr, nc);
          if (isWater(nr, nc) && !wVis.has(nk)) {
            wVis.add(nk);
            queue.push([nr, nc]);
          }
        }
      }
      waterComponents.push(comp);
    }
  }

  // Flag disconnected water if:
  // (a) waterCount >= targetWaterCount (or all islands satisfied) and waterComponents.length > 1, OR
  // (b) confirmed island barriers (clue/dot) physically separate water into unreachable pockets!
  if (waterComponents.length > 1) {
    const sortedComps = [...waterComponents].sort((a, b) => b.length - a.length);
    const shouldFlagAllSplits =
      waterCount >= targetWaterCount ||
      satisfiedClueKeys.size === board.clues.length;

    if (shouldFlagAllSplits) {
      for (let i = 1; i < sortedComps.length; i++) {
        for (const cell of sortedComps[i]) {
          disconnectedWaterCells.add(nurikabeKey(cell.r, cell.c));
        }
      }
    } else {
      // Check reachability across (water | open) — i.e., cells not locked as clue/dot!
      const anchor = sortedComps[0][0];
      const reachVis = new Set<string>([nurikabeKey(anchor.r, anchor.c)]);
      const rq: Array<[number, number]> = [[anchor.r, anchor.c]];
      while (rq.length > 0) {
        const [cr, cc] = rq.shift()!;
        for (const [dr, dc] of ORTHO_DIRS) {
          const nr = cr + dr;
          const nc = cc + dc;
          if (nr < 0 || nr >= n || nc < 0 || nc >= n) continue;
          const nk = nurikabeKey(nr, nc);
          if (!isConfirmedIsland(nr, nc) && !reachVis.has(nk)) {
            reachVis.add(nk);
            rq.push([nr, nc]);
          }
        }
      }
      for (let i = 1; i < sortedComps.length; i++) {
        const comp = sortedComps[i];
        const first = comp[0];
        if (!reachVis.has(nurikabeKey(first.r, first.c))) {
          for (const cell of comp) {
            disconnectedWaterCells.add(nurikabeKey(cell.r, cell.c));
          }
        }
      }
    }
  }

  const isSolved =
    waterCount > 0 &&
    waterComponents.length === 1 &&
    poolWaterCells.size === 0 &&
    allNonWaterValid &&
    nonWaterComponentCount === board.clues.length &&
    satisfiedClueKeys.size === board.clues.length;

  return {
    satisfiedClueKeys,
    satisfiedIslandCells,
    mergedIslandCells,
    oversizedIslandCells,
    undersizedIslandCells,
    orphanIslandCells,
    poolWaterCells,
    disconnectedWaterCells,
    waterComponents,
    waterCount,
    targetWaterCount,
    dotCount,
    satisfiedClueCount: satisfiedClueKeys.size,
    totalClueCount: board.clues.length,
    isSolved,
  };
}

export function computeNurikabeProgressPercent(
  state: BrassNurikabeState,
  board: BrassNurikabeBoard,
): number {
  const ev = evaluateBrassNurikabe(state, board);
  if (ev.isSolved) return 100;
  const solutionWaterSet = new Set(board.solutionWater.map(([r, c]) => nurikabeKey(r, c)));
  let correctWater = 0;
  let wrongWater = 0;
  for (let r = 0; r < board.size; r++) {
    for (let c = 0; c < board.size; c++) {
      if (state.marks[r][c] === 1) {
        if (solutionWaterSet.has(nurikabeKey(r, c))) correctWater++;
        else wrongWater++;
      }
    }
  }
  if (solutionWaterSet.size === 0) return 0;
  const raw = Math.round((Math.max(0, correctWater - wrongWater * 0.5) / solutionWaterSet.size) * 95);
  return Math.max(0, Math.min(95, raw));
}

export interface NurikabeHintResult {
  state: BrassNurikabeState;
  cell: { r: number; c: number } | null;
  action:
    | 'already-solved'
    | 'fixed-wrong-water'
    | 'fixed-wrong-dot'
    | 'painted-water'
    | 'placed-dot';
}

export function applyNurikabeHint(
  state: BrassNurikabeState,
  board: BrassNurikabeBoard,
): NurikabeHintResult {
  const ev = evaluateBrassNurikabe(state, board);
  if (ev.isSolved) {
    return { state, cell: null, action: 'already-solved' };
  }

  const clueMap = buildClueMap(board);
  const solWater = new Set(board.solutionWater.map(([r, c]) => nurikabeKey(r, c)));

  // 1. Fix wrongly painted water on an island square -> mark dot (2)
  for (let r = 0; r < board.size; r++) {
    for (let c = 0; c < board.size; c++) {
      const k = nurikabeKey(r, c);
      if (clueMap.has(k)) continue;
      if (state.marks[r][c] === 1 && !solWater.has(k)) {
        const next = setNurikabeCell(state, board, r, c, 2, true);
        return {
          state: { ...next, hintsUsed: state.hintsUsed + 1 },
          cell: { r, c },
          action: 'fixed-wrong-water',
        };
      }
    }
  }

  // 2. Fix wrongly placed island dot on a water square -> mark water (1)
  for (let r = 0; r < board.size; r++) {
    for (let c = 0; c < board.size; c++) {
      const k = nurikabeKey(r, c);
      if (clueMap.has(k)) continue;
      if (state.marks[r][c] === 2 && solWater.has(k)) {
        const next = setNurikabeCell(state, board, r, c, 1, true);
        return {
          state: { ...next, hintsUsed: state.hintsUsed + 1 },
          cell: { r, c },
          action: 'fixed-wrong-dot',
        };
      }
    }
  }

  // 3. Paint a missing required water cell (prefer cells adjacent to a 1-clue, then any clue)
  let bestWater: { r: number; c: number; score: number } | null = null;
  for (const [r, c] of board.solutionWater) {
    if (state.marks[r][c] === 1) continue;
    let score = 0;
    for (const [dr, dc] of ORTHO_DIRS) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr < 0 || nr >= board.size || nc < 0 || nc >= board.size) continue;
      const cv = clueMap.get(nurikabeKey(nr, nc));
      if (cv === 1) score += 20;
      else if (cv !== undefined) score += 8;
      if (state.marks[nr][nc] === 1) score += 3;
    }
    if (!bestWater || score > bestWater.score) {
      bestWater = { r, c, score };
    }
  }
  if (bestWater) {
    const next = setNurikabeCell(state, board, bestWater.r, bestWater.c, 1, true);
    return {
      state: { ...next, hintsUsed: state.hintsUsed + 1 },
      cell: { r: bestWater.r, c: bestWater.c },
      action: 'painted-water',
    };
  }

  // 4. Fallback: dot a missing non-water island cell
  for (let r = 0; r < board.size; r++) {
    for (let c = 0; c < board.size; c++) {
      const k = nurikabeKey(r, c);
      if (clueMap.has(k) || solWater.has(k)) continue;
      if (state.marks[r][c] !== 2) {
        const next = setNurikabeCell(state, board, r, c, 2, true);
        return {
          state: { ...next, hintsUsed: state.hintsUsed + 1 },
          cell: { r, c },
          action: 'placed-dot',
        };
      }
    }
  }

  return { state, cell: null, action: 'already-solved' };
}
