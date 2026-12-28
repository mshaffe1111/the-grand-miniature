import type { MurdleData, MurdleEntity } from '../../contracts';

const MURDLE_SUSPECT_TITLES_RE =
  /^(chef|dr\.?|mr\.?|ms\.?|mrs\.?|sir|lady|countess|duchess|baron|baroness|captain|porter|madame|maestro|inspector|professor)$/i;

/**
 * Defense-in-depth display helper for Murdle entities:
 * returns `shortLabel` when present, falling back to `name` and then `fallback`
 * so omitted `shortLabel` fields in anthology JSONs never render blank or `"undefined"`.
 */
export function getEntityShortLabel(
  entity: { shortLabel?: string | null; name?: string | null } | null | undefined,
  fallback = '',
): string {
  const short = typeof entity?.shortLabel === 'string' ? entity.shortLabel.trim() : '';
  if (short) return short;
  const full = typeof entity?.name === 'string' ? entity.name.trim() : '';
  if (full) return full;
  return fallback;
}

function deriveCompactToken(fullName: string, kind: 'suspect' | 'item' | 'location'): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '';
  if (kind === 'suspect') {
    const first = parts[0];
    if (MURDLE_SUSPECT_TITLES_RE.test(first) && parts[1]) {
      return parts[1];
    }
    return first;
  }
  return parts[parts.length - 1];
}

/**
 * Compact header label for Murdle logic-grid column/row headers:
 * prefers explicit `shortLabel`; when omitted, uses a crisp single-word token
 * (given name for suspects, noun for items/locations) ONLY if unique across `siblings`,
 * otherwise falls back cleanly to `getEntityShortLabel(entity, fallback)`.
 */
export function getMurdleHeaderLabel(
  entity: MurdleEntity | null | undefined,
  siblings: readonly MurdleEntity[],
  kind: 'suspect' | 'item' | 'location',
  fallback = '',
): string {
  const explicit = typeof entity?.shortLabel === 'string' ? entity.shortLabel.trim() : '';
  if (explicit) return explicit;

  const full = getEntityShortLabel(entity, fallback);
  if (!full) return fallback;

  const token = deriveCompactToken(full, kind);
  if (!token) return full;

  const tokenLower = token.toLowerCase();
  const collisionCount = siblings.reduce((count, other) => {
    const otherExplicit = typeof other?.shortLabel === 'string' ? other.shortLabel.trim() : '';
    const otherLabel = otherExplicit || deriveCompactToken(getEntityShortLabel(other), kind);
    return count + (otherLabel.toLowerCase() === tokenLower ? 1 : 0);
  }, 0);

  return collisionCount <= 1 ? token : full;
}

/** 0 = empty, 1 = manual × (vermilion), 2 = confirmed ✓ (press green), 3 = auto-× from a row/col ✓ */
export type MurdleCell = 0 | 1 | 2 | 3;

export type MurdleBlockKey = 'suspect-item' | 'suspect-location' | 'location-item';

export type MurdleBlocks = Record<MurdleBlockKey, MurdleCell[][]>;

export interface MurdleState {
  blocks: MurdleBlocks;
  autoCrossEnabled: boolean;
  crossedClueIndices: number[];
  accusedSuspectId: string;
  accusedItemId: string;
  accusedLocationId: string;
  accusationAttempts: number;
  solved: boolean;
  hintsUsed: number;
  undoStack: MurdleBlocks[];
  redoStack: MurdleBlocks[];
  /** Optional Issue Replay Bank index (0 = primary case, 1..N = bonus cases) */
  replayIndex?: number;
}

export interface MurdleAccusationResult {
  correct: boolean;
  matchedFields: number;
}

const MAX_UNDO_HISTORY = 60;

function createEmptyGrid(rows: number, cols: number): MurdleCell[][] {
  return Array.from({ length: rows }, () => Array<MurdleCell>(cols).fill(0));
}

export function cloneMurdleBlocks(blocks: MurdleBlocks): MurdleBlocks {
  return {
    'suspect-item': blocks['suspect-item'].map((r) => [...r]),
    'suspect-location': blocks['suspect-location'].map((r) => [...r]),
    'location-item': blocks['location-item'].map((r) => [...r]),
  };
}

export function createInitialMurdleState(puzzle: MurdleData, replayIndex = 0): MurdleState {
  const sLen = puzzle.suspects.length;
  const iLen = puzzle.items.length;
  const lLen = puzzle.locations.length;
  return {
    blocks: {
      'suspect-item': createEmptyGrid(sLen, iLen),
      'suspect-location': createEmptyGrid(sLen, lLen),
      'location-item': createEmptyGrid(lLen, iLen),
    },
    autoCrossEnabled: true,
    crossedClueIndices: [],
    accusedSuspectId: puzzle.suspects[0]?.id ?? '',
    accusedItemId: puzzle.items[0]?.id ?? '',
    accusedLocationId: puzzle.locations[0]?.id ?? '',
    accusationAttempts: 0,
    solved: false,
    hintsUsed: 0,
    undoStack: [],
    redoStack: [],
    replayIndex,
  };
}

export function recomputeBlockAutoCrosses(
  grid: MurdleCell[][],
  autoCrossEnabled: boolean,
): MurdleCell[][] {
  const rows = grid.length;
  const cols = grid[0]?.length ?? 0;
  // Clear prior auto-crosses (3 -> 0) while preserving manual × (1) and confirmed ✓ (2)
  const next: MurdleCell[][] = grid.map((row) =>
    row.map((val): MurdleCell => (val === 3 ? 0 : val)),
  );
  if (!autoCrossEnabled) return next;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (next[r][c] === 2) {
        for (let cc = 0; cc < cols; cc++) {
          if (cc !== c && next[r][cc] === 0) next[r][cc] = 3;
        }
        for (let rr = 0; rr < rows; rr++) {
          if (rr !== r && next[rr][c] === 0) next[rr][c] = 3;
        }
      }
    }
  }
  return next;
}

export function recomputeAllAutoCrosses(
  blocks: MurdleBlocks,
  autoCrossEnabled: boolean,
): MurdleBlocks {
  return {
    'suspect-item': recomputeBlockAutoCrosses(blocks['suspect-item'], autoCrossEnabled),
    'suspect-location': recomputeBlockAutoCrosses(blocks['suspect-location'], autoCrossEnabled),
    'location-item': recomputeBlockAutoCrosses(blocks['location-item'], autoCrossEnabled),
  };
}

export function hydrateMurdleState(
  puzzle: MurdleData,
  saved: MurdleState | null | undefined,
): MurdleState {
  const savedReplayIndex =
    typeof saved?.replayIndex === 'number' && saved.replayIndex >= 0
      ? Math.floor(saved.replayIndex)
      : 0;
  const base = createInitialMurdleState(puzzle, savedReplayIndex);
  if (!saved || !saved.blocks) return base;

  const sanitizeGrid = (raw: unknown, rows: number, cols: number): MurdleCell[][] => {
    if (!Array.isArray(raw) || raw.length !== rows) return createEmptyGrid(rows, cols);
    return Array.from({ length: rows }, (_, r) =>
      Array.from({ length: cols }, (_, c): MurdleCell => {
        const v = (raw[r] as unknown[])?.[c];
        return v === 1 || v === 2 || v === 3 ? v : 0;
      }),
    );
  };

  const autoCrossEnabled =
    typeof saved.autoCrossEnabled === 'boolean' ? saved.autoCrossEnabled : true;
  const rawBlocks: MurdleBlocks = {
    'suspect-item': sanitizeGrid(
      saved.blocks['suspect-item'],
      puzzle.suspects.length,
      puzzle.items.length,
    ),
    'suspect-location': sanitizeGrid(
      saved.blocks['suspect-location'],
      puzzle.suspects.length,
      puzzle.locations.length,
    ),
    'location-item': sanitizeGrid(
      saved.blocks['location-item'],
      puzzle.locations.length,
      puzzle.items.length,
    ),
  };

  const validSuspects = new Set(puzzle.suspects.map((s) => s.id));
  const validItems = new Set(puzzle.items.map((i) => i.id));
  const validLocations = new Set(puzzle.locations.map((l) => l.id));

  return {
    blocks: recomputeAllAutoCrosses(rawBlocks, autoCrossEnabled),
    autoCrossEnabled,
    crossedClueIndices: Array.isArray(saved.crossedClueIndices)
      ? Array.from(
          new Set(
            saved.crossedClueIndices.filter(
              (idx) => typeof idx === 'number' && idx >= 0 && idx < puzzle.clues.length,
            ),
          ),
        )
      : [],
    accusedSuspectId: validSuspects.has(saved.accusedSuspectId)
      ? saved.accusedSuspectId
      : base.accusedSuspectId,
    accusedItemId: validItems.has(saved.accusedItemId)
      ? saved.accusedItemId
      : base.accusedItemId,
    accusedLocationId: validLocations.has(saved.accusedLocationId)
      ? saved.accusedLocationId
      : base.accusedLocationId,
    accusationAttempts:
      typeof saved.accusationAttempts === 'number' ? saved.accusationAttempts : 0,
    solved: Boolean(saved.solved),
    hintsUsed: typeof saved.hintsUsed === 'number' ? saved.hintsUsed : 0,
    undoStack: Array.isArray(saved.undoStack) ? saved.undoStack.slice(-MAX_UNDO_HISTORY) : [],
    redoStack: Array.isArray(saved.redoStack) ? saved.redoStack.slice(-MAX_UNDO_HISTORY) : [],
    replayIndex: savedReplayIndex,
  };
}

function setConfirmedInBlock(grid: MurdleCell[][], row: number, col: number): MurdleCell[][] {
  const next = grid.map((r) => [...r]);
  // Ensure 1-to-1 bijection in row & col: clear any competing ✓ in same row/col
  for (let c = 0; c < next[row].length; c++) {
    if (next[row][c] === 2) next[row][c] = 0;
  }
  for (let r = 0; r < next.length; r++) {
    if (next[r][col] === 2) next[r][col] = 0;
  }
  next[row][col] = 2;
  return next;
}

/**
 * ×-first tactile tap cycle: Empty (0) -> Manual × (1) -> Confirmed ✓ (2) -> Empty (0).
 * Tapping an Auto-× (3) promotes directly to ✓ (2) and updates row/col auto-crosses cleanly.
 */
export function cycleMurdleCell(
  state: MurdleState,
  blockKey: MurdleBlockKey,
  row: number,
  col: number,
): MurdleState {
  if (state.solved) return state;
  const grid = state.blocks[blockKey];
  if (!grid[row] || grid[row][col] === undefined) return state;

  const cur = grid[row][col];
  const nextBlocks = cloneMurdleBlocks(state.blocks);
  let blockGrid = nextBlocks[blockKey];

  if (cur === 0) {
    blockGrid[row][col] = 1;
  } else if (cur === 1 || cur === 3) {
    blockGrid = setConfirmedInBlock(blockGrid, row, col);
  } else {
    blockGrid[row][col] = 0;
  }

  nextBlocks[blockKey] = recomputeBlockAutoCrosses(blockGrid, state.autoCrossEnabled);

  return {
    ...state,
    blocks: nextBlocks,
    undoStack: [...state.undoStack, cloneMurdleBlocks(state.blocks)].slice(-MAX_UNDO_HISTORY),
    redoStack: [],
  };
}

/**
 * 1-finger drag-to-mark × helper (never overwrites confirmed ✓ cells during a sweep!).
 */
export function applyMurdleDragMarkToBlocks(
  blocks: MurdleBlocks,
  blockKey: MurdleBlockKey,
  row: number,
  col: number,
  paintValue: 0 | 1,
  autoCrossEnabled: boolean,
): { blocks: MurdleBlocks; changed: boolean } {
  const cur = blocks[blockKey]?.[row]?.[col];
  if (cur === undefined) return { blocks, changed: false };
  // Never smash confirmed ✓ (2) or auto-crosses (3) during a × sweep
  if (cur === 2 || cur === 3) return { blocks, changed: false };
  if (cur === paintValue) return { blocks, changed: false };

  const next = cloneMurdleBlocks(blocks);
  next[blockKey][row][col] = paintValue;
  next[blockKey] = recomputeBlockAutoCrosses(next[blockKey], autoCrossEnabled);
  return { blocks: next, changed: true };
}

export function commitMurdleBlocks(
  state: MurdleState,
  finalBlocks: MurdleBlocks,
  startSnapshot: MurdleBlocks,
): MurdleState {
  const same = (['suspect-item', 'suspect-location', 'location-item'] as MurdleBlockKey[]).every(
    (k) =>
      finalBlocks[k].every((row, r) =>
        row.every((val, c) => val === startSnapshot[k][r][c]),
      ),
  );
  if (same) return state;

  return {
    ...state,
    blocks: cloneMurdleBlocks(finalBlocks),
    undoStack: [...state.undoStack, cloneMurdleBlocks(startSnapshot)].slice(-MAX_UNDO_HISTORY),
    redoStack: [],
  };
}

export function toggleMurdleAutoCross(state: MurdleState): MurdleState {
  const nextAuto = !state.autoCrossEnabled;
  return {
    ...state,
    autoCrossEnabled: nextAuto,
    blocks: recomputeAllAutoCrosses(state.blocks, nextAuto),
  };
}

export function toggleMurdleClueCrossed(state: MurdleState, clueIndex: number): MurdleState {
  const exists = state.crossedClueIndices.includes(clueIndex);
  return {
    ...state,
    crossedClueIndices: exists
      ? state.crossedClueIndices.filter((i) => i !== clueIndex)
      : [...state.crossedClueIndices, clueIndex],
  };
}

export function setMurdleAccusationField(
  state: MurdleState,
  field: 'suspect' | 'item' | 'location',
  id: string,
): MurdleState {
  if (state.solved) return state;
  if (field === 'suspect') return { ...state, accusedSuspectId: id };
  if (field === 'item') return { ...state, accusedItemId: id };
  return { ...state, accusedLocationId: id };
}

export function populateSolutionBlocks(puzzle: MurdleData): MurdleBlocks {
  const base = createInitialMurdleState(puzzle).blocks;
  const sIdxMap = new Map(puzzle.suspects.map((s, idx) => [s.id, idx]));
  const iIdxMap = new Map(puzzle.items.map((it, idx) => [it.id, idx]));
  const lIdxMap = new Map(puzzle.locations.map((loc, idx) => [loc.id, idx]));

  for (const [suspectId, pair] of Object.entries(puzzle.solution)) {
    const sr = sIdxMap.get(suspectId);
    const ic = iIdxMap.get(pair.itemId);
    const lc = lIdxMap.get(pair.locationId);
    if (sr !== undefined && ic !== undefined) base['suspect-item'][sr][ic] = 2;
    if (sr !== undefined && lc !== undefined) base['suspect-location'][sr][lc] = 2;
    if (lc !== undefined && ic !== undefined) base['location-item'][lc][ic] = 2;
  }
  return recomputeAllAutoCrosses(base, true);
}

/**
 * Verifies the final detective accusation against `culpritSuspectId` + `solution[culpritSuspectId]`.
 */
export function submitMurdleAccusation(
  state: MurdleState,
  puzzle: MurdleData,
): { state: MurdleState; result: MurdleAccusationResult } {
  const truth = puzzle.solution[puzzle.culpritSuspectId];
  const suspectOk = state.accusedSuspectId === puzzle.culpritSuspectId;
  const itemOk = Boolean(truth && state.accusedItemId === truth.itemId);
  const locOk = Boolean(truth && state.accusedLocationId === truth.locationId);
  const matchedFields = (suspectOk ? 1 : 0) + (itemOk ? 1 : 0) + (locOk ? 1 : 0);
  const correct = suspectOk && itemOk && locOk;

  if (correct) {
    return {
      state: {
        ...state,
        solved: true,
        blocks: populateSolutionBlocks(puzzle),
        accusationAttempts: state.accusationAttempts + 1,
        undoStack: [...state.undoStack, cloneMurdleBlocks(state.blocks)].slice(-MAX_UNDO_HISTORY),
        redoStack: [],
      },
      result: { correct: true, matchedFields: 3 },
    };
  }

  return {
    state: {
      ...state,
      accusationAttempts: state.accusationAttempts + 1,
    },
    result: { correct: false, matchedFields },
  };
}

/**
 * Reveals one confirmed true ✓ pairing on the logic grid (preferring suspect-item then suspect-location).
 */
export function applyMurdleHint(
  state: MurdleState,
  puzzle: MurdleData,
): { state: MurdleState; message: string | null } {
  if (state.solved) return { state, message: null };
  const iIdxMap = new Map(puzzle.items.map((it, idx) => [it.id, idx]));
  const lIdxMap = new Map(puzzle.locations.map((loc, idx) => [loc.id, idx]));

  for (let sr = 0; sr < puzzle.suspects.length; sr++) {
    const suspect = puzzle.suspects[sr];
    const sol = puzzle.solution[suspect.id];
    if (!sol) continue;

    const ic = iIdxMap.get(sol.itemId);
    if (ic !== undefined && state.blocks['suspect-item'][sr][ic] !== 2) {
      const nextBlocks = cloneMurdleBlocks(state.blocks);
      nextBlocks['suspect-item'] = recomputeBlockAutoCrosses(
        setConfirmedInBlock(nextBlocks['suspect-item'], sr, ic),
        state.autoCrossEnabled,
      );
      const item = puzzle.items[ic];
      return {
        state: {
          ...state,
          blocks: nextBlocks,
          hintsUsed: state.hintsUsed + 1,
          undoStack: [...state.undoStack, cloneMurdleBlocks(state.blocks)].slice(-MAX_UNDO_HISTORY),
          redoStack: [],
        },
        message: `Deduction: ${getEntityShortLabel(suspect, suspect.id)} had ${getEntityShortLabel(item, item.id)}.`,
      };
    }

    const lc = lIdxMap.get(sol.locationId);
    if (lc !== undefined && state.blocks['suspect-location'][sr][lc] !== 2) {
      const nextBlocks = cloneMurdleBlocks(state.blocks);
      nextBlocks['suspect-location'] = recomputeBlockAutoCrosses(
        setConfirmedInBlock(nextBlocks['suspect-location'], sr, lc),
        state.autoCrossEnabled,
      );
      const loc = puzzle.locations[lc];
      return {
        state: {
          ...state,
          blocks: nextBlocks,
          hintsUsed: state.hintsUsed + 1,
          undoStack: [...state.undoStack, cloneMurdleBlocks(state.blocks)].slice(-MAX_UNDO_HISTORY),
          redoStack: [],
        },
        message: `Deduction: ${getEntityShortLabel(suspect, suspect.id)} was in ${getEntityShortLabel(loc, loc.id)}.`,
      };
    }
  }

  return { state, message: 'All deductions marked — ready to make your accusation!' };
}

export function undoMurdle(state: MurdleState): MurdleState {
  if (state.undoStack.length === 0) return state;
  const previous = state.undoStack[state.undoStack.length - 1];
  return {
    ...state,
    solved: false,
    blocks: recomputeAllAutoCrosses(cloneMurdleBlocks(previous), state.autoCrossEnabled),
    undoStack: state.undoStack.slice(0, -1),
    redoStack: [...state.redoStack, cloneMurdleBlocks(state.blocks)].slice(-MAX_UNDO_HISTORY),
  };
}

export function redoMurdle(state: MurdleState): MurdleState {
  if (state.redoStack.length === 0) return state;
  const next = state.redoStack[state.redoStack.length - 1];
  return {
    ...state,
    blocks: recomputeAllAutoCrosses(cloneMurdleBlocks(next), state.autoCrossEnabled),
    undoStack: [...state.undoStack, cloneMurdleBlocks(state.blocks)].slice(-MAX_UNDO_HISTORY),
    redoStack: state.redoStack.slice(0, -1),
  };
}

export function computeMurdleProgressPercent(state: MurdleState, puzzle: MurdleData): number {
  if (state.solved) return 100;
  const totalCheckTargets = puzzle.suspects.length * 2;
  if (totalCheckTargets === 0) return 0;
  let placedChecks = 0;
  for (const k of ['suspect-item', 'suspect-location'] as MurdleBlockKey[]) {
    for (const row of state.blocks[k]) {
      for (const v of row) {
        if (v === 2) placedChecks++;
      }
    }
  }
  return Math.min(90, Math.round((placedChecks / totalCheckTargets) * 90));
}
