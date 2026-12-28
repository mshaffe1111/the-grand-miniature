/**
 * Game #33: Clockwork Tectonic (Classic Suguru / Tectonic) — Pure Deterministic Engine
 *
 * Implements authentic Suguru / Tectonic rules:
 *  - Each bold-bordered chamber of K cells (1 <= K <= 5) holds digits 1..K strictly once
 *  - Zero 8-way contact between equal digits (no horizontal, vertical, or diagonal twin digits!)
 *  - Proper graph-coloring assigns distinct tints to every pair of adjacent chambers
 *  - Ink ('fill') + Graphite Pencil notes ('pencil') with automatic same-chamber AND 8-way neighbor pruning
 *  - Smart non-spoiler 1-cell Hint + full multi-step Undo/Redo (including post-solve)
 */

import {
  CLOCKWORK_TECTONIC_SEED_BOARDS,
  type ClockworkTectonicBoard,
  type ClockworkTectonicData,
} from './seeds';

export { CLOCKWORK_TECTONIC_SEED_BOARDS };
export type { ClockworkTectonicBoard, ClockworkTectonicData };

export type TectonicTool = 'fill' | 'pencil' | 'erase';
export type ChamberStatus = 'under' | 'satisfied' | 'error';

export interface TectonicIndex {
  chamberCount: number;
  chamberCells: Array<Array<readonly [number, number]>>;
  chamberSizes: number[];
  /** Proper graph-coloring palette index (0..6) guaranteeing adjacent chambers never share a tint */
  chamberColorIndex: number[];
}

export interface TectonicSnapshot {
  values: number[][];
  notes: number[][][];
}

export interface ClockworkTectonicState {
  /** rows x cols: 0 = empty, 1..K = digit (given cells always hold givens[r][c]) */
  values: number[][];
  /** rows x cols: sorted unique pencil candidates */
  notes: number[][][];
  selected: { r: number; c: number };
  tool: TectonicTool;
  undoStack: TectonicSnapshot[];
  redoStack: TectonicSnapshot[];
  hintsUsed: number;
  replayIndex: number;
  boardId?: string;
}

export interface ClockworkTectonicEvaluation {
  chamberStatus: ChamberStatus[];
  satisfiedChamberCount: number;
  totalChamberCount: number;
  /** Cells violating same-chamber uniqueness or digit > chamberSize */
  chamberConflictCells: Set<string>;
  /** Cells touching an identical digit horizontally, vertically, or diagonally */
  neighborConflictCells: Set<string>;
  /** Union of all conflicted cells */
  conflictCells: Set<string>;
  filledCells: number;
  totalCells: number;
  isSolved: boolean;
}

export interface TectonicHintResult {
  state: ClockworkTectonicState;
  cell: { r: number; c: number } | null;
  digit: number | null;
  action: 'already-solved' | 'fixed-wrong' | 'placed-digit';
}

export const CLOCKWORK_TECTONIC_WIT = {
  chamberDupQuip: 'Each brass chamber holds 1..K strictly once—spot the repeat.',
  neighborClashQuip: 'Equal digits cannot touch—not even at diagonal corners!',
  halfwayQuip: 'Half the plates set—use 8-way halos to pinpoint the rest.',
  winQuip: 'Every tectonic plate seated clean—zero touching twin digits!',
} as const;

const MAX_UNDO_STEPS = 120;
const DIRS4: ReadonlyArray<readonly [number, number]> = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
];
const DIRS8: ReadonlyArray<readonly [number, number]> = [
  [-1, -1],
  [-1, 0],
  [-1, 1],
  [0, -1],
  [0, 1],
  [1, -1],
  [1, 0],
  [1, 1],
];

export function tectonicKey(r: number, c: number): string {
  return `${r},${c}`;
}

export function getClockworkTectonicSeedPool(
  primary?: ClockworkTectonicData,
): ClockworkTectonicBoard[] {
  const pool: ClockworkTectonicBoard[] = [];
  const seen = new Set<string>();
  const add = (board: ClockworkTectonicBoard | undefined) => {
    if (!board || seen.has(board.id)) return;
    seen.add(board.id);
    pool.push({
      id: board.id,
      difficulty: board.difficulty,
      title: board.title,
      subtitle: board.subtitle,
      rows: board.rows,
      cols: board.cols,
      maxRegionSize: board.maxRegionSize,
      regions: board.regions.map((r) => [...r]),
      givens: board.givens.map((r) => [...r]),
      solution: board.solution.map((r) => [...r]),
      revealToast: board.revealToast,
    });
  };
  if (primary) {
    if (Array.isArray(primary.boards) && primary.boards.length > 0) {
      for (const extra of primary.boards) add(extra);
    } else {
      add(primary);
    }
  }
  for (const seed of CLOCKWORK_TECTONIC_SEED_BOARDS) {
    add(seed);
  }
  return pool;
}

export function buildTectonicIndex(board: ClockworkTectonicBoard): TectonicIndex {
  let maxId = -1;
  for (let r = 0; r < board.rows; r++) {
    for (let c = 0; c < board.cols; c++) {
      const id = board.regions[r]?.[c] ?? 0;
      if (id > maxId) maxId = id;
    }
  }
  const chamberCount = Math.max(0, maxId + 1);
  const chamberCells: Array<Array<readonly [number, number]>> = Array.from(
    { length: chamberCount },
    () => [],
  );
  const adj: Array<Set<number>> = Array.from({ length: chamberCount }, () => new Set<number>());

  for (let r = 0; r < board.rows; r++) {
    for (let c = 0; c < board.cols; c++) {
      const gid = board.regions[r][c];
      chamberCells[gid].push([r, c]);
      for (const [dr, dc] of DIRS4) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr >= 0 && nr < board.rows && nc >= 0 && nc < board.cols) {
          const ng = board.regions[nr][nc];
          if (ng !== gid) adj[gid].add(ng);
        }
      }
    }
  }

  // Proper Welsh-Powell greedy graph coloring across 7 editorial chamber swatches
  // (every planar graph is 4-colorable, so 7 swatches always succeeds with ample separation!)
  const order = Array.from({ length: chamberCount }, (_, i) => i).sort(
    (a, b) => adj[b].size - adj[a].size,
  );
  const chamberColorIndex = new Array<number>(chamberCount).fill(-1);
  for (const gid of order) {
    const used = new Set<number>();
    for (const nb of adj[gid]) {
      if (chamberColorIndex[nb] >= 0) used.add(chamberColorIndex[nb]);
    }
    let pick = 0;
    while (used.has(pick)) pick += 1;
    chamberColorIndex[gid] = pick % 7;
  }

  return {
    chamberCount,
    chamberCells,
    chamberSizes: chamberCells.map((cells) => cells.length),
    chamberColorIndex,
  };
}

function cloneSnapshot(snap: TectonicSnapshot): TectonicSnapshot {
  return {
    values: snap.values.map((r) => [...r]),
    notes: snap.notes.map((r) => r.map((c) => [...c])),
  };
}

function createEmptyNotes(rows: number, cols: number): number[][][] {
  return Array.from({ length: rows }, () => Array.from({ length: cols }, () => []));
}

function findFirstOpenCell(board: ClockworkTectonicBoard): { r: number; c: number } {
  for (let r = 0; r < board.rows; r++) {
    for (let c = 0; c < board.cols; c++) {
      if ((board.givens[r]?.[c] ?? 0) === 0) return { r, c };
    }
  }
  return { r: 0, c: 0 };
}

export function createInitialTectonicState(
  board: ClockworkTectonicBoard,
  replayIndex = 0,
): ClockworkTectonicState {
  return {
    values: board.givens.map((row) => [...row]),
    notes: createEmptyNotes(board.rows, board.cols),
    selected: findFirstOpenCell(board),
    tool: 'fill',
    undoStack: [],
    redoStack: [],
    hintsUsed: 0,
    replayIndex,
  };
}

function sanitizeValues(raw: unknown, board: ClockworkTectonicBoard, idx: TectonicIndex): number[][] {
  const out = board.givens.map((row) => [...row]);
  if (!Array.isArray(raw)) return out;
  for (let r = 0; r < Math.min(board.rows, raw.length); r++) {
    const row = raw[r];
    if (!Array.isArray(row)) continue;
    for (let c = 0; c < Math.min(board.cols, row.length); c++) {
      if ((board.givens[r]?.[c] ?? 0) > 0) {
        out[r][c] = board.givens[r][c];
        continue;
      }
      const v = Number(row[c]);
      const k = idx.chamberSizes[board.regions[r][c]] ?? board.maxRegionSize;
      if (Number.isInteger(v) && v >= 1 && v <= k) {
        out[r][c] = v;
      } else {
        out[r][c] = 0;
      }
    }
  }
  return out;
}

function sanitizeNotes(raw: unknown, board: ClockworkTectonicBoard, idx: TectonicIndex): number[][][] {
  const out = createEmptyNotes(board.rows, board.cols);
  if (!Array.isArray(raw)) return out;
  for (let r = 0; r < Math.min(board.rows, raw.length); r++) {
    const row = raw[r];
    if (!Array.isArray(row)) continue;
    for (let c = 0; c < Math.min(board.cols, row.length); c++) {
      if ((board.givens[r]?.[c] ?? 0) > 0) continue;
      const cell = row[c];
      if (!Array.isArray(cell)) continue;
      const k = idx.chamberSizes[board.regions[r][c]] ?? board.maxRegionSize;
      out[r][c] = Array.from(
        new Set(
          cell
            .map((d) => Number(d))
            .filter((d) => Number.isInteger(d) && d >= 1 && d <= k),
        ),
      ).sort((a, b) => a - b);
    }
  }
  return out;
}

export function hydrateTectonicState(
  board: ClockworkTectonicBoard,
  saved: ClockworkTectonicState | null | undefined,
  replayIndex = 0,
): ClockworkTectonicState {
  if (!saved || (saved.boardId && saved.boardId !== board.id)) {
    return { ...createInitialTectonicState(board, replayIndex), boardId: board.id };
  }
  const idx = buildTectonicIndex(board);
  const values = sanitizeValues(saved.values, board, idx);
  const notes = sanitizeNotes(saved.notes, board, idx);
  const fallbackSel = findFirstOpenCell(board);
  const selR =
    saved.selected && Number.isInteger(saved.selected.r) && saved.selected.r >= 0 && saved.selected.r < board.rows
      ? saved.selected.r
      : fallbackSel.r;
  const selC =
    saved.selected && Number.isInteger(saved.selected.c) && saved.selected.c >= 0 && saved.selected.c < board.cols
      ? saved.selected.c
      : fallbackSel.c;
  const tool: TectonicTool =
    saved.tool === 'pencil' || saved.tool === 'erase' ? saved.tool : 'fill';
  const sanitizeStack = (rawStack: unknown): TectonicSnapshot[] => {
    if (!Array.isArray(rawStack)) return [];
    return rawStack.slice(-MAX_UNDO_STEPS).map((entry) => {
      const rec = entry as Partial<TectonicSnapshot> | null;
      return {
        values: sanitizeValues(rec?.values, board, idx),
        notes: sanitizeNotes(rec?.notes, board, idx),
      };
    });
  };
  return {
    values,
    notes,
    selected: { r: selR, c: selC },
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

export function selectTectonicCell(
  state: ClockworkTectonicState,
  board: ClockworkTectonicBoard,
  r: number,
  c: number,
): ClockworkTectonicState {
  if (r < 0 || r >= board.rows || c < 0 || c >= board.cols) return state;
  if (state.selected.r === r && state.selected.c === c) return state;
  return { ...state, selected: { r, c } };
}

export function moveTectonicSelection(
  state: ClockworkTectonicState,
  board: ClockworkTectonicBoard,
  direction: 'up' | 'down' | 'left' | 'right',
): ClockworkTectonicState {
  let { r, c } = state.selected;
  if (direction === 'up') r = (r + board.rows - 1) % board.rows;
  if (direction === 'down') r = (r + 1) % board.rows;
  if (direction === 'left') c = (c + board.cols - 1) % board.cols;
  if (direction === 'right') c = (c + 1) % board.cols;
  return { ...state, selected: { r, c } };
}

export function setTectonicTool(
  state: ClockworkTectonicState,
  tool: TectonicTool,
): ClockworkTectonicState {
  if (state.tool === tool) return state;
  return { ...state, tool };
}

export function getSelectedChamberSize(
  state: Pick<ClockworkTectonicState, 'selected'>,
  board: ClockworkTectonicBoard,
  idxOverride?: TectonicIndex,
): number {
  const idx = idxOverride ?? buildTectonicIndex(board);
  const gid = board.regions[state.selected.r]?.[state.selected.c] ?? 0;
  return idx.chamberSizes[gid] ?? board.maxRegionSize;
}

export function inputTectonicDigit(
  state: ClockworkTectonicState,
  board: ClockworkTectonicBoard,
  digit: number,
  idxOverride?: TectonicIndex,
): ClockworkTectonicState {
  const { r, c } = state.selected;
  if (r < 0 || r >= board.rows || c < 0 || c >= board.cols) return state;
  // Locked given cell is strictly immutable
  if ((board.givens[r]?.[c] ?? 0) > 0) return state;

  const idx = idxOverride ?? buildTectonicIndex(board);
  const gid = board.regions[r][c];
  const chamberK = idx.chamberSizes[gid] ?? board.maxRegionSize;
  if (!Number.isInteger(digit) || digit < 1 || digit > chamberK) return state;

  const prevSnap = cloneSnapshot({ values: state.values, notes: state.notes });
  const nextSnap = cloneSnapshot({ values: state.values, notes: state.notes });

  if (state.tool === 'pencil') {
    if (nextSnap.values[r][c] !== 0) {
      nextSnap.values[r][c] = 0;
    }
    const existing = nextSnap.notes[r][c];
    nextSnap.notes[r][c] = existing.includes(digit)
      ? existing.filter((d) => d !== digit)
      : [...existing, digit].sort((a, b) => a - b);
    return {
      ...state,
      values: nextSnap.values,
      notes: nextSnap.notes,
      undoStack: [...state.undoStack.slice(-(MAX_UNDO_STEPS - 1)), prevSnap],
      redoStack: [],
    };
  }

  const nextVal = nextSnap.values[r][c] === digit ? 0 : digit;
  nextSnap.values[r][c] = nextVal;
  nextSnap.notes[r][c] = [];

  // Auto-prune placed ink digit from pencil notes in BOTH same chamber AND 8-way neighbors!
  if (nextVal !== 0) {
    for (const [pr, pc] of idx.chamberCells[gid]) {
      if (pr === r && pc === c) continue;
      if (nextSnap.notes[pr][pc].includes(nextVal)) {
        nextSnap.notes[pr][pc] = nextSnap.notes[pr][pc].filter((d) => d !== nextVal);
      }
    }
    for (const [dr, dc] of DIRS8) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < board.rows && nc >= 0 && nc < board.cols) {
        if (nextSnap.notes[nr][nc].includes(nextVal)) {
          nextSnap.notes[nr][nc] = nextSnap.notes[nr][nc].filter((d) => d !== nextVal);
        }
      }
    }
  }

  return {
    ...state,
    values: nextSnap.values,
    notes: nextSnap.notes,
    tool: state.tool === 'erase' ? 'fill' : state.tool,
    undoStack: [...state.undoStack.slice(-(MAX_UNDO_STEPS - 1)), prevSnap],
    redoStack: [],
  };
}

export function eraseTectonicCell(
  state: ClockworkTectonicState,
  board: ClockworkTectonicBoard,
): ClockworkTectonicState {
  const { r, c } = state.selected;
  if ((board.givens[r]?.[c] ?? 0) > 0) return state;
  const curVal = state.values[r]?.[c] ?? 0;
  const curNotes = state.notes[r]?.[c] ?? [];
  if (curVal === 0 && curNotes.length === 0) return state;

  const prevSnap = cloneSnapshot({ values: state.values, notes: state.notes });
  const nextSnap = cloneSnapshot({ values: state.values, notes: state.notes });
  nextSnap.values[r][c] = 0;
  nextSnap.notes[r][c] = [];
  return {
    ...state,
    values: nextSnap.values,
    notes: nextSnap.notes,
    undoStack: [...state.undoStack.slice(-(MAX_UNDO_STEPS - 1)), prevSnap],
    redoStack: [],
  };
}

export function undoTectonic(state: ClockworkTectonicState): ClockworkTectonicState {
  if (state.undoStack.length === 0) return state;
  const prev = state.undoStack[state.undoStack.length - 1];
  const cur = cloneSnapshot({ values: state.values, notes: state.notes });
  return {
    ...state,
    values: cloneSnapshot(prev).values,
    notes: cloneSnapshot(prev).notes,
    undoStack: state.undoStack.slice(0, -1),
    redoStack: [...state.redoStack.slice(-(MAX_UNDO_STEPS - 1)), cur],
  };
}

export function redoTectonic(state: ClockworkTectonicState): ClockworkTectonicState {
  if (state.redoStack.length === 0) return state;
  const next = state.redoStack[state.redoStack.length - 1];
  const cur = cloneSnapshot({ values: state.values, notes: state.notes });
  return {
    ...state,
    values: cloneSnapshot(next).values,
    notes: cloneSnapshot(next).notes,
    undoStack: [...state.undoStack.slice(-(MAX_UNDO_STEPS - 1)), cur],
    redoStack: state.redoStack.slice(0, -1),
  };
}

export function evaluateClockworkTectonic(
  state: Pick<ClockworkTectonicState, 'values'>,
  board: ClockworkTectonicBoard,
  idxOverride?: TectonicIndex,
): ClockworkTectonicEvaluation {
  const idx = idxOverride ?? buildTectonicIndex(board);
  const chamberConflictCells = new Set<string>();
  const neighborConflictCells = new Set<string>();
  const chamberStatus: ChamberStatus[] = [];
  let satisfiedChamberCount = 0;
  let filledCells = 0;

  // 1. 8-way neighbor identical-digit collision check
  for (let r = 0; r < board.rows; r++) {
    for (let c = 0; c < board.cols; c++) {
      const v = state.values[r]?.[c] ?? 0;
      if (v <= 0) continue;
      filledCells += 1;
      for (const [dr, dc] of DIRS8) {
        const nr = r + dr;
        const nc = c + dc;
        if (
          nr >= 0 &&
          nr < board.rows &&
          nc >= 0 &&
          nc < board.cols &&
          state.values[nr]?.[nc] === v
        ) {
          neighborConflictCells.add(tectonicKey(r, c));
          neighborConflictCells.add(tectonicKey(nr, nc));
        }
      }
    }
  }

  // 2. Per-chamber 1..K uniqueness & range check
  for (let gid = 0; gid < idx.chamberCount; gid++) {
    const cells = idx.chamberCells[gid];
    const k = cells.length;
    const seen = new Map<number, string[]>();
    let hasError = false;
    let filledInChamber = 0;

    for (const [r, c] of cells) {
      const v = state.values[r]?.[c] ?? 0;
      const key = tectonicKey(r, c);
      if (v > 0) {
        filledInChamber += 1;
        if (v > k) {
          hasError = true;
          chamberConflictCells.add(key);
        }
        const list = seen.get(v) ?? [];
        list.push(key);
        seen.set(v, list);
      }
      if (neighborConflictCells.has(key)) {
        hasError = true;
      }
    }

    for (const keys of seen.values()) {
      if (keys.length > 1) {
        hasError = true;
        for (const kStr of keys) chamberConflictCells.add(kStr);
      }
    }

    if (hasError) {
      chamberStatus.push('error');
    } else if (filledInChamber === k && seen.size === k) {
      chamberStatus.push('satisfied');
      satisfiedChamberCount += 1;
    } else {
      chamberStatus.push('under');
    }
  }

  const conflictCells = new Set<string>([...chamberConflictCells, ...neighborConflictCells]);
  const totalCells = board.rows * board.cols;
  const isSolved =
    filledCells === totalCells &&
    conflictCells.size === 0 &&
    satisfiedChamberCount === idx.chamberCount;

  return {
    chamberStatus,
    satisfiedChamberCount,
    totalChamberCount: idx.chamberCount,
    chamberConflictCells,
    neighborConflictCells,
    conflictCells,
    filledCells,
    totalCells,
    isSolved,
  };
}

export function computeTectonicProgressPercent(
  state: Pick<ClockworkTectonicState, 'values'>,
  board: ClockworkTectonicBoard,
  idxOverride?: TectonicIndex,
): number {
  const idx = idxOverride ?? buildTectonicIndex(board);
  const ev = evaluateClockworkTectonic(state, board, idx);
  if (ev.isSolved) return 100;
  let openTotal = 0;
  let openCorrect = 0;
  for (let r = 0; r < board.rows; r++) {
    for (let c = 0; c < board.cols; c++) {
      if ((board.givens[r]?.[c] ?? 0) > 0) continue;
      openTotal += 1;
      if (state.values[r]?.[c] === board.solution[r]?.[c]) {
        openCorrect += 1;
      }
    }
  }
  if (openTotal === 0) return 0;
  return Math.min(99, Math.round((openCorrect / openTotal) * 100));
}

/**
 * Smart non-spoiler 1-cell Hint:
 *  1. First fixes 1 erroneously filled non-given cell (prioritizing conflicted cells).
 *  2. Otherwise fills 1 empty non-given cell (preferring currently selected empty cell, else smallest unfinished chamber).
 */
export function applyTectonicHint(
  state: ClockworkTectonicState,
  board: ClockworkTectonicBoard,
  idxOverride?: TectonicIndex,
): TectonicHintResult {
  const idx = idxOverride ?? buildTectonicIndex(board);
  const ev = evaluateClockworkTectonic(state, board, idx);
  if (ev.isSolved) {
    return { state, cell: null, digit: null, action: 'already-solved' };
  }

  let pickWrong: { r: number; c: number; sol: number; score: number } | null = null;
  for (let r = 0; r < board.rows; r++) {
    for (let c = 0; c < board.cols; c++) {
      if ((board.givens[r]?.[c] ?? 0) > 0) continue;
      const v = state.values[r]?.[c] ?? 0;
      const sol = board.solution[r][c];
      if (v !== 0 && v !== sol) {
        let score = 10;
        if (ev.conflictCells.has(tectonicKey(r, c))) score += 50;
        if (state.selected.r === r && state.selected.c === c) score += 20;
        if (!pickWrong || score > pickWrong.score) {
          pickWrong = { r, c, sol, score };
        }
      }
    }
  }

  if (pickWrong) {
    const selState: ClockworkTectonicState = {
      ...state,
      selected: { r: pickWrong.r, c: pickWrong.c },
      tool: 'fill',
    };
    const nextState = inputTectonicDigit(selState, board, pickWrong.sol, idx);
    return {
      state: { ...nextState, tool: state.tool, hintsUsed: state.hintsUsed + 1 },
      cell: { r: pickWrong.r, c: pickWrong.c },
      digit: pickWrong.sol,
      action: 'fixed-wrong',
    };
  }

  let pickEmpty: { r: number; c: number; sol: number; score: number } | null = null;
  for (let r = 0; r < board.rows; r++) {
    for (let c = 0; c < board.cols; c++) {
      if ((board.givens[r]?.[c] ?? 0) > 0) continue;
      if ((state.values[r]?.[c] ?? 0) !== 0) continue;
      const sol = board.solution[r][c];
      const chSize = idx.chamberSizes[board.regions[r][c]] ?? 5;
      let score = 10 - chSize;
      if (state.selected.r === r && state.selected.c === c) score += 100;
      if (!pickEmpty || score > pickEmpty.score) {
        pickEmpty = { r, c, sol, score };
      }
    }
  }

  if (!pickEmpty) {
    return { state, cell: null, digit: null, action: 'already-solved' };
  }

  const selState: ClockworkTectonicState = {
    ...state,
    selected: { r: pickEmpty.r, c: pickEmpty.c },
    tool: 'fill',
  };
  const nextState = inputTectonicDigit(selState, board, pickEmpty.sol, idx);
  return {
    state: { ...nextState, tool: state.tool, hintsUsed: state.hintsUsed + 1 },
    cell: { r: pickEmpty.r, c: pickEmpty.c },
    digit: pickEmpty.sol,
    action: 'placed-digit',
  };
}
