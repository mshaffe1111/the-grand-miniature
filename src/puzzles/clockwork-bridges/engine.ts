/**
 * Game #21: Clockwork Bridges (Brass Hashiwokakero) Engine
 *
 * Pure deterministic graph-network logic, exact crossing detection,
 * connected-component analysis, ±25° cardinal drag snapping, non-spoiler hints,
 * and full multi-step Undo/Redo (including post-solve).
 */

import type {
  ClockworkBridgesData,
  ClockworkIsland,
  ClockworkSolutionBridge,
} from '../../contracts';
import bonusGamesSeed from '../../../content/shared/bonus-games-seed.json';

export type { ClockworkBridgesData, ClockworkIsland, ClockworkSolutionBridge };

export type CardinalDirection = 'N' | 'E' | 'S' | 'W';

export interface ClockworkCorridor {
  key: string;
  from: number;
  to: number;
  orientation: 'horizontal' | 'vertical';
  r1: number;
  c1: number;
  r2: number;
  c2: number;
  /** Intermediate empty grid coordinates strictly between endpoints */
  spanCells: Array<{ r: number; c: number }>;
}

export interface ClockworkGraph {
  islandById: Map<number, ClockworkIsland>;
  corridors: ClockworkCorridor[];
  corridorByKey: Map<string, ClockworkCorridor>;
  neighborsByIsland: Map<number, Partial<Record<CardinalDirection, ClockworkCorridor>>>;
  crossingKeysByCorridor: Map<string, string[]>;
}

export interface ClockworkBridgesState {
  /** Active bridge counts (1 or 2) keyed by canonical "minId-maxId" corridor key */
  bridges: Record<string, 1 | 2>;
  undoStack: Array<Record<string, 1 | 2>>;
  redoStack: Array<Record<string, 1 | 2>>;
  hintsUsed: number;
  /** Optional replay index when stepping across the 4 seeded Sprint 3 boards */
  replayIndex: number;
  boardId?: string;
  solvedBoardIds?: string[];
}

export interface ClockworkEvaluation {
  degreeByIsland: Record<number, number>;
  islandStatus: Record<number, 'under' | 'satisfied' | 'over'>;
  satisfiedCount: number;
  totalIslands: number;
  overfilledIds: number[];
  /** Connected components sorted largest-first */
  components: number[][];
  /** Islands belonging to smaller disconnected sub-clusters when all spokes match */
  isolatedSubclusterIds: Set<number>;
  crossingKeys: Set<string>;
  allDegreesMatch: boolean;
  isSingleComponent: boolean;
  isDisconnectedWarning: boolean;
  isSolved: boolean;
}

export type BridgeCycleOutcome =
  | { kind: 'updated'; corridorKey: string; nextCount: 0 | 1 | 2 }
  | { kind: 'blocked-crossing'; corridorKey: string; blockingKeys: string[] }
  | { kind: 'invalid-corridor' };

export interface ClockworkHintOutcome {
  state: ClockworkBridgesState;
  corridorKey: string | null;
  action: 'added' | 'fixed-wrong' | 'already-solved';
}

const MAX_UNDO_DEPTH = 120;

export interface ClockworkWitCopy {
  completionStamp: string;
  startQuip: string;
  halfwayQuip: string;
  crossingWarnQuip: string;
  islandSplitQuip: string;
  winQuip: string;
}

const DEFAULT_CLOCKWORK_WIT: ClockworkWitCopy = {
  completionStamp: 'LINKED',
  startQuip: 'Twelve silent gears wait—time to span the brass struts.',
  halfwayQuip: 'Half the escapement is humming; mind those crossing lanes.',
  crossingWarnQuip: 'Brass struts cannot cross—reroute around the main shaft.',
  islandSplitQuip: 'Every spoke matches, yet two gear clusters drift apart.',
  winQuip: 'One unified brass web—the pocket watch ticks on schedule.',
};

export const CLOCKWORK_BRIDGES_WIT: ClockworkWitCopy = (() => {
  const game = bonusGamesSeed.bonusGames.find((g) => g.type === 'clockwork-bridges');
  const wit = game?.livingWorldWit as Partial<ClockworkWitCopy> | undefined;
  return {
    completionStamp: wit?.completionStamp ?? DEFAULT_CLOCKWORK_WIT.completionStamp,
    startQuip: wit?.startQuip ?? DEFAULT_CLOCKWORK_WIT.startQuip,
    halfwayQuip: wit?.halfwayQuip ?? DEFAULT_CLOCKWORK_WIT.halfwayQuip,
    crossingWarnQuip: wit?.crossingWarnQuip ?? DEFAULT_CLOCKWORK_WIT.crossingWarnQuip,
    islandSplitQuip: wit?.islandSplitQuip ?? DEFAULT_CLOCKWORK_WIT.islandSplitQuip,
    winQuip: wit?.winQuip ?? DEFAULT_CLOCKWORK_WIT.winQuip,
  };
})();

export function getBridgeCount(bridges: Record<string, 1 | 2>, corridorKey: string): 0 | 1 | 2 {
  const v = (bridges as Record<string, 1 | 2 | undefined>)[corridorKey];
  return v === 1 || v === 2 ? v : 0;
}

export function getClockworkBridgesSeedPool(primary?: ClockworkBridgesData): ClockworkBridgesData[] {
  const game = bonusGamesSeed.bonusGames.find((g) => g.type === 'clockwork-bridges');
  const seeded: ClockworkBridgesData[] = ((game?.starterPuzzles ?? []) as unknown as ClockworkBridgesData[]).map(
    (raw) => ({
      ...raw,
      kind: 'clockwork-bridges',
    }),
  );
  if (!primary) return seeded;
  const combined: ClockworkBridgesData[] = [];
  const seen = new Set<string>();
  const pushUnique = (board: ClockworkBridgesData) => {
    if (!board || !board.id || !Array.isArray(board.islands) || board.islands.length === 0) return;
    if (seen.has(board.id)) return;
    seen.add(board.id);
    const { boards: _ignored, ...rest } = board;
    combined.push({ ...rest, kind: 'clockwork-bridges' });
  };
  if (Array.isArray(primary.boards) && primary.boards.length > 0) {
    for (const b of primary.boards) pushUnique({ ...b, kind: 'clockwork-bridges' });
  } else {
    pushUnique(primary);
  }
  for (const b of seeded) pushUnique(b);
  return combined;
}

export function makeCorridorKey(aId: number, bId: number): string {
  return aId < bId ? `${aId}-${bId}` : `${bId}-${aId}`;
}

export function cloneBridges(bridges: Record<string, 1 | 2>): Record<string, 1 | 2> {
  const out: Record<string, 1 | 2> = {};
  for (const [k, v] of Object.entries(bridges)) {
    if (v === 1 || v === 2) out[k] = v;
  }
  return out;
}

/**
 * Precompute all valid orthogonal nearest-neighbor corridors and crossing pairs.
 */
export function buildClockworkGraph(puzzle: ClockworkBridgesData): ClockworkGraph {
  const islandById = new Map<number, ClockworkIsland>();
  const coordToIsland = new Map<string, ClockworkIsland>();
  for (const isl of puzzle.islands) {
    islandById.set(isl.id, isl);
    coordToIsland.set(`${isl.r},${isl.c}`, isl);
  }

  const corridors: ClockworkCorridor[] = [];
  const corridorByKey = new Map<string, ClockworkCorridor>();
  const neighborsByIsland = new Map<number, Partial<Record<CardinalDirection, ClockworkCorridor>>>();
  for (const isl of puzzle.islands) {
    neighborsByIsland.set(isl.id, {});
  }

  const registerCorridor = (a: ClockworkIsland, b: ClockworkIsland, dirFromA: CardinalDirection) => {
    const key = makeCorridorKey(a.id, b.id);
    let corridor = corridorByKey.get(key);
    if (!corridor) {
      const from = a.id < b.id ? a.id : b.id;
      const to = a.id < b.id ? b.id : a.id;
      const orientation: 'horizontal' | 'vertical' = a.r === b.r ? 'horizontal' : 'vertical';
      const r1 = Math.min(a.r, b.r);
      const r2 = Math.max(a.r, b.r);
      const c1 = Math.min(a.c, b.c);
      const c2 = Math.max(a.c, b.c);
      const spanCells: Array<{ r: number; c: number }> = [];
      if (orientation === 'horizontal') {
        for (let c = c1 + 1; c < c2; c++) spanCells.push({ r: r1, c });
      } else {
        for (let r = r1 + 1; r < r2; r++) spanCells.push({ r, c: c1 });
      }
      corridor = { key, from, to, orientation, r1, c1, r2, c2, spanCells };
      corridors.push(corridor);
      corridorByKey.set(key, corridor);
    }
    const opposite: Record<CardinalDirection, CardinalDirection> = {
      N: 'S',
      S: 'N',
      E: 'W',
      W: 'E',
    };
    neighborsByIsland.get(a.id)![dirFromA] = corridor;
    neighborsByIsland.get(b.id)![opposite[dirFromA]] = corridor;
  };

  for (const isl of puzzle.islands) {
    // Scan East
    for (let c = isl.c + 1; c < puzzle.cols; c++) {
      const hit = coordToIsland.get(`${isl.r},${c}`);
      if (hit) {
        registerCorridor(isl, hit, 'E');
        break;
      }
    }
    // Scan South
    for (let r = isl.r + 1; r < puzzle.rows; r++) {
      const hit = coordToIsland.get(`${r},${isl.c}`);
      if (hit) {
        registerCorridor(isl, hit, 'S');
        break;
      }
    }
  }

  // Precompute all perpendicular strictly-crossing corridor pairs
  const crossingKeysByCorridor = new Map<string, string[]>();
  for (const cor of corridors) crossingKeysByCorridor.set(cor.key, []);

  for (let i = 0; i < corridors.length; i++) {
    const a = corridors[i];
    for (let j = i + 1; j < corridors.length; j++) {
      const b = corridors[j];
      if (a.orientation === b.orientation) continue;
      const horiz = a.orientation === 'horizontal' ? a : b;
      const vert = a.orientation === 'vertical' ? a : b;
      if (horiz.c1 < vert.c1 && vert.c1 < horiz.c2 && vert.r1 < horiz.r1 && horiz.r1 < vert.r2) {
        crossingKeysByCorridor.get(a.key)!.push(b.key);
        crossingKeysByCorridor.get(b.key)!.push(a.key);
      }
    }
  }

  return {
    islandById,
    corridors,
    corridorByKey,
    neighborsByIsland,
    crossingKeysByCorridor,
  };
}

export function createInitialClockworkState(replayIndex = 0): ClockworkBridgesState {
  return {
    bridges: {},
    undoStack: [],
    redoStack: [],
    hintsUsed: 0,
    replayIndex,
  };
}

export function hydrateClockworkState(
  puzzle: ClockworkBridgesData,
  saved: ClockworkBridgesState | null | undefined,
  fallbackReplayIndex = 0,
): ClockworkBridgesState {
  const preservedSolvedIds = Array.isArray(saved?.solvedBoardIds)
    ? saved.solvedBoardIds.filter((id): id is string => typeof id === 'string')
    : undefined;
  if (
    !saved ||
    typeof saved !== 'object' ||
    !saved.bridges ||
    (saved.boardId && saved.boardId !== puzzle.id)
  ) {
    return {
      ...createInitialClockworkState(fallbackReplayIndex),
      boardId: puzzle.id,
      ...(preservedSolvedIds?.length ? { solvedBoardIds: preservedSolvedIds } : {}),
    };
  }
  const graph = buildClockworkGraph(puzzle);
  const cleanBridges: Record<string, 1 | 2> = {};
  for (const [key, val] of Object.entries(saved.bridges)) {
    if (graph.corridorByKey.has(key) && (val === 1 || val === 2)) {
      cleanBridges[key] = val;
    }
  }
  return {
    bridges: cleanBridges,
    undoStack: Array.isArray(saved.undoStack) ? saved.undoStack.slice(-MAX_UNDO_DEPTH).map(cloneBridges) : [],
    redoStack: Array.isArray(saved.redoStack) ? saved.redoStack.slice(-MAX_UNDO_DEPTH).map(cloneBridges) : [],
    hintsUsed: typeof saved.hintsUsed === 'number' && saved.hintsUsed >= 0 ? saved.hintsUsed : 0,
    replayIndex: typeof saved.replayIndex === 'number' && saved.replayIndex >= 0 ? saved.replayIndex : fallbackReplayIndex,
    boardId: puzzle.id,
    ...(preservedSolvedIds?.length ? { solvedBoardIds: preservedSolvedIds } : {}),
  };
}

/**
 * Strict ±25° cardinal cone snap with magnetic threshold (Pre-Mortem Guard #1).
 * Prevents diagonal thumb drags from snapping to the wrong neighbor gear.
 */
export function resolveCardinalDragDirection(
  dx: number,
  dy: number,
  minDistancePx: number,
): CardinalDirection | null {
  const dist = Math.hypot(dx, dy);
  if (dist < minDistancePx) return null;
  const deg = (Math.atan2(dy, dx) * 180) / Math.PI;
  if (Math.abs(deg) <= 25) return 'E';
  if (Math.abs(deg - 90) <= 25) return 'S';
  if (Math.abs(deg + 90) <= 25) return 'N';
  if (Math.abs(deg) >= 155) return 'W';
  return null;
}

export function findBlockingCrossings(
  corridorKey: string,
  bridges: Record<string, 1 | 2>,
  graph: ClockworkGraph,
): string[] {
  const crossList = graph.crossingKeysByCorridor.get(corridorKey) ?? [];
  return crossList.filter((k) => (bridges[k] ?? 0) > 0);
}

/**
 * Cycle a corridor 0 -> 1 -> 2 -> 0 struts while rejecting any crossing placement.
 */
export function cycleClockworkBridge(
  state: ClockworkBridgesState,
  puzzle: ClockworkBridgesData,
  corridorKey: string,
  graphOverride?: ClockworkGraph,
): { state: ClockworkBridgesState; outcome: BridgeCycleOutcome } {
  const graph = graphOverride ?? buildClockworkGraph(puzzle);
  if (!graph.corridorByKey.has(corridorKey)) {
    return { state, outcome: { kind: 'invalid-corridor' } };
  }

  const currentCount = getBridgeCount(state.bridges, corridorKey);
  const nextCount: 0 | 1 | 2 = currentCount === 0 ? 1 : currentCount === 1 ? 2 : 0;

  if (nextCount > 0) {
    const blockingKeys = findBlockingCrossings(corridorKey, state.bridges, graph);
    if (blockingKeys.length > 0) {
      return {
        state,
        outcome: { kind: 'blocked-crossing', corridorKey, blockingKeys },
      };
    }
  }

  const prevSnapshot = cloneBridges(state.bridges);
  const nextBridges = cloneBridges(state.bridges);
  if (nextCount === 0) {
    delete nextBridges[corridorKey];
  } else {
    nextBridges[corridorKey] = nextCount;
  }

  const nextUndo = [...state.undoStack, prevSnapshot].slice(-MAX_UNDO_DEPTH);
  return {
    state: {
      ...state,
      bridges: nextBridges,
      undoStack: nextUndo,
      redoStack: [],
    },
    outcome: { kind: 'updated', corridorKey, nextCount },
  };
}

export function applyClockworkDrag(
  state: ClockworkBridgesState,
  puzzle: ClockworkBridgesData,
  fromIslandId: number,
  direction: CardinalDirection,
  graphOverride?: ClockworkGraph,
): { state: ClockworkBridgesState; outcome: BridgeCycleOutcome } {
  const graph = graphOverride ?? buildClockworkGraph(puzzle);
  const corridor = graph.neighborsByIsland.get(fromIslandId)?.[direction];
  if (!corridor) {
    return { state, outcome: { kind: 'invalid-corridor' } };
  }
  return cycleClockworkBridge(state, puzzle, corridor.key, graph);
}

export function undoClockworkBridges(state: ClockworkBridgesState): ClockworkBridgesState {
  if (state.undoStack.length === 0) return state;
  const prev = state.undoStack[state.undoStack.length - 1];
  return {
    ...state,
    bridges: cloneBridges(prev),
    undoStack: state.undoStack.slice(0, -1),
    redoStack: [...state.redoStack, cloneBridges(state.bridges)].slice(-MAX_UNDO_DEPTH),
  };
}

export function redoClockworkBridges(state: ClockworkBridgesState): ClockworkBridgesState {
  if (state.redoStack.length === 0) return state;
  const next = state.redoStack[state.redoStack.length - 1];
  return {
    ...state,
    bridges: cloneBridges(next),
    undoStack: [...state.undoStack, cloneBridges(state.bridges)].slice(-MAX_UNDO_DEPTH),
    redoStack: state.redoStack.slice(0, -1),
  };
}

export function evaluateClockworkBridges(
  state: ClockworkBridgesState,
  puzzle: ClockworkBridgesData,
  graphOverride?: ClockworkGraph,
): ClockworkEvaluation {
  const graph = graphOverride ?? buildClockworkGraph(puzzle);
  const degreeByIsland: Record<number, number> = {};
  const adj = new Map<number, number[]>();

  for (const isl of puzzle.islands) {
    degreeByIsland[isl.id] = 0;
    adj.set(isl.id, []);
  }

  const crossingKeys = new Set<string>();

  for (const [key, count] of Object.entries(state.bridges)) {
    if (count !== 1 && count !== 2) continue;
    const cor = graph.corridorByKey.get(key);
    if (!cor) continue;
    degreeByIsland[cor.from] = (degreeByIsland[cor.from] ?? 0) + count;
    degreeByIsland[cor.to] = (degreeByIsland[cor.to] ?? 0) + count;
    adj.get(cor.from)!.push(cor.to);
    adj.get(cor.to)!.push(cor.from);

    const blockers = findBlockingCrossings(key, state.bridges, graph);
    if (blockers.length > 0) {
      crossingKeys.add(key);
      for (const b of blockers) crossingKeys.add(b);
    }
  }

  const islandStatus: Record<number, 'under' | 'satisfied' | 'over'> = {};
  const overfilledIds: number[] = [];
  let satisfiedCount = 0;
  for (const isl of puzzle.islands) {
    const deg = degreeByIsland[isl.id] ?? 0;
    if (deg === isl.target) {
      islandStatus[isl.id] = 'satisfied';
      satisfiedCount++;
    } else if (deg > isl.target) {
      islandStatus[isl.id] = 'over';
      overfilledIds.push(isl.id);
    } else {
      islandStatus[isl.id] = 'under';
    }
  }

  // BFS connected components across all islands
  const visited = new Set<number>();
  const components: number[][] = [];
  for (const isl of puzzle.islands) {
    if (visited.has(isl.id)) continue;
    const comp: number[] = [];
    const queue = [isl.id];
    visited.add(isl.id);
    while (queue.length > 0) {
      const cur = queue.shift()!;
      comp.push(cur);
      for (const nxt of adj.get(cur) ?? []) {
        if (!visited.has(nxt)) {
          visited.add(nxt);
          queue.push(nxt);
        }
      }
    }
    components.push(comp);
  }
  components.sort((a, b) => b.length - a.length);

  const totalIslands = puzzle.islands.length;
  const allDegreesMatch = satisfiedCount === totalIslands && totalIslands > 0;
  const isSingleComponent = components.length === 1 && components[0].length === totalIslands;
  const isDisconnectedWarning = allDegreesMatch && !isSingleComponent;

  const isolatedSubclusterIds = new Set<number>();
  if (isDisconnectedWarning) {
    for (let i = 1; i < components.length; i++) {
      for (const id of components[i]) isolatedSubclusterIds.add(id);
    }
  }

  const isSolved = allDegreesMatch && isSingleComponent && crossingKeys.size === 0;

  return {
    degreeByIsland,
    islandStatus,
    satisfiedCount,
    totalIslands,
    overfilledIds,
    components,
    isolatedSubclusterIds,
    crossingKeys,
    allDegreesMatch,
    isSingleComponent,
    isDisconnectedWarning,
    isSolved,
  };
}

export function computeClockworkProgressPercent(
  state: ClockworkBridgesState,
  puzzle: ClockworkBridgesData,
  graphOverride?: ClockworkGraph,
): number {
  const ev = evaluateClockworkBridges(state, puzzle, graphOverride);
  if (ev.isSolved) return 100;
  if (ev.totalIslands === 0) return 0;
  const ratio = ev.satisfiedCount / ev.totalIslands;
  return Math.min(95, Math.round(ratio * 100));
}

/**
 * Non-spoiler single-step hint:
 * 1) If any current strut exceeds or contradicts the unique solution, remove/fix one wrong strut.
 * 2) Otherwise add one missing brass strut along a valid non-crossing solution corridor.
 */
export function applyClockworkHint(
  state: ClockworkBridgesState,
  puzzle: ClockworkBridgesData,
  graphOverride?: ClockworkGraph,
): ClockworkHintOutcome {
  const graph = graphOverride ?? buildClockworkGraph(puzzle);
  const evalNow = evaluateClockworkBridges(state, puzzle, graph);
  if (evalNow.isSolved) {
    return { state, corridorKey: null, action: 'already-solved' };
  }

  const solutionMap = new Map<string, 1 | 2>();
  for (const sb of puzzle.solutionBridges) {
    solutionMap.set(makeCorridorKey(sb.from, sb.to), sb.count);
  }

  // Step 1: Fix any extra/wrong bridge first so player never gets painted into a crossing corner
  for (const [key, count] of Object.entries(state.bridges)) {
    const targetCount = solutionMap.get(key) ?? 0;
    if (count > targetCount) {
      const nextBridges = cloneBridges(state.bridges);
      if (targetCount === 0) {
        delete nextBridges[key];
      } else {
        nextBridges[key] = targetCount;
      }
      return {
        state: {
          ...state,
          bridges: nextBridges,
          undoStack: [...state.undoStack, cloneBridges(state.bridges)].slice(-MAX_UNDO_DEPTH),
          redoStack: [],
          hintsUsed: state.hintsUsed + 1,
        },
        corridorKey: key,
        action: 'fixed-wrong',
      };
    }
  }

  // Step 2: Add one missing strut on a solution corridor (preferring higher-target gears first)
  const candidates = [...puzzle.solutionBridges]
    .map((sb) => {
      const key = makeCorridorKey(sb.from, sb.to);
      const fromTarget = graph.islandById.get(sb.from)?.target ?? 0;
      const toTarget = graph.islandById.get(sb.to)?.target ?? 0;
      return { key, targetCount: sb.count, priority: Math.max(fromTarget, toTarget) };
    })
    .filter((item) => (state.bridges[item.key] ?? 0) < item.targetCount)
    .sort((a, b) => b.priority - a.priority);

  for (const cand of candidates) {
    const blockers = findBlockingCrossings(cand.key, state.bridges, graph);
    if (blockers.length > 0) continue;
    const nextBridges = cloneBridges(state.bridges);
    const cur = getBridgeCount(nextBridges, cand.key);
    nextBridges[cand.key] = (cur === 0 ? 1 : 2) as 1 | 2;
    return {
      state: {
        ...state,
        bridges: nextBridges,
        undoStack: [...state.undoStack, cloneBridges(state.bridges)].slice(-MAX_UNDO_DEPTH),
        redoStack: [],
        hintsUsed: state.hintsUsed + 1,
      },
      corridorKey: cand.key,
      action: 'added',
    };
  }

  return { state, corridorKey: null, action: 'already-solved' };
}
