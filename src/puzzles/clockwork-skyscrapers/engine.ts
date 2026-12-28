/**
 * Game #31: Clockwork Skyscrapers (Tower Sightlines) — Pure Deterministic Engine
 *
 * Implements classic Nikoli Towers / Skyscrapers rules:
 *  - Place heights 1..N once per row and column (Latin square)
 *  - Margin brass spyglass clues on top, bottom, left, and right indicate how many
 *    towers are visible along that line (taller towers hide shorter ones behind them)
 *  - Ink ('fill') + Graphite Pencil notes ('pencil') with automatic row/col note pruning
 *  - Smart non-spoiler 1-cell Hint + full multi-step Undo/Redo (including post-solve)
 */

import {
  CLOCKWORK_SKYSCRAPERS_SEED_BOARDS,
  type ClockworkSkyscrapersBoard,
  type ClockworkSkyscrapersData,
  type SpyglassClue,
} from './seeds';

export { CLOCKWORK_SKYSCRAPERS_SEED_BOARDS };
export type { ClockworkSkyscrapersBoard, ClockworkSkyscrapersData, SpyglassClue };

export type SkyscrapersTool = 'fill' | 'pencil' | 'erase';
export type SpyglassStatus = 'none' | 'under' | 'satisfied' | 'mismatch';

export interface SkyscrapersSnapshot {
  values: number[][];
  notes: number[][][];
}

export interface ClockworkSkyscrapersState {
  /** size x size: 0 = empty, 1..size = tower height */
  values: number[][];
  /** size x size: sorted unique pencil height candidates */
  notes: number[][][];
  selected: { r: number; c: number };
  tool: SkyscrapersTool;
  undoStack: SkyscrapersSnapshot[];
  redoStack: SkyscrapersSnapshot[];
  hintsUsed: number;
  replayIndex: number;
  boardId?: string;
}

export interface ClockworkSkyscrapersEvaluation {
  duplicateCells: Set<string>;
  topStatus: SpyglassStatus[];
  bottomStatus: SpyglassStatus[];
  leftStatus: SpyglassStatus[];
  rightStatus: SpyglassStatus[];
  satisfiedClueCount: number;
  totalClueCount: number;
  mismatchCount: number;
  filledCells: number;
  totalCells: number;
  isSolved: boolean;
}

export interface SkyscrapersHintResult {
  state: ClockworkSkyscrapersState;
  cell: { r: number; c: number } | null;
  height: number | null;
  action: 'already-solved' | 'fixed-wrong' | 'placed-tower';
}

export const CLOCKWORK_SKYSCRAPERS_WIT = {
  duplicateQuip: 'Each avenue holds heights 1–N strictly once—spot the duplicate spire.',
  sightlineQuip: 'One spyglass sightline sees the wrong count of visible towers.',
  halfwayQuip: 'Half the skyline raised—use tall spires to lock opposing sightlines.',
  winQuip: 'Every brass clocktower aligned—all horizon sightlines verified!',
} as const;

const MAX_UNDO_STEPS = 120;

export function skyKey(r: number, c: number): string {
  return `${r},${c}`;
}

/** Counts how many towers are visible looking along `seq` from index 0 onward */
export function countVisibleTowers(seq: readonly number[]): number {
  let tallest = 0;
  let visible = 0;
  for (const h of seq) {
    if (h > tallest) {
      tallest = h;
      visible += 1;
    }
  }
  return visible;
}

export function getClockworkSkyscrapersSeedPool(
  primary?: ClockworkSkyscrapersData,
): ClockworkSkyscrapersBoard[] {
  const pool: ClockworkSkyscrapersBoard[] = [];
  const seen = new Set<string>();
  const add = (board: ClockworkSkyscrapersBoard | undefined) => {
    if (!board || seen.has(board.id)) return;
    seen.add(board.id);
    pool.push({
      id: board.id,
      difficulty: board.difficulty,
      title: board.title,
      subtitle: board.subtitle,
      size: board.size,
      top: [...board.top],
      bottom: [...board.bottom],
      left: [...board.left],
      right: [...board.right],
      solution: board.solution.map((r) => [...r]),
      revealToast: board.revealToast,
    });
  };
  if (primary) {
    if (Array.isArray(primary.boards) && primary.boards.length > 0) {
      for (const extra of primary.boards) {
        add(extra);
      }
    } else {
      add(primary);
    }
  }
  for (const seed of CLOCKWORK_SKYSCRAPERS_SEED_BOARDS) {
    add(seed);
  }
  return pool;
}

function createEmptyGrid(size: number): number[][] {
  return Array.from({ length: size }, () => Array.from({ length: size }, () => 0));
}

function createEmptyNotes(size: number): number[][][] {
  return Array.from({ length: size }, () => Array.from({ length: size }, () => []));
}

function cloneSnapshot(snap: SkyscrapersSnapshot): SkyscrapersSnapshot {
  return {
    values: snap.values.map((r) => [...r]),
    notes: snap.notes.map((r) => r.map((c) => [...c])),
  };
}

export function createInitialSkyscrapersState(
  board: ClockworkSkyscrapersBoard,
  replayIndex = 0,
): ClockworkSkyscrapersState {
  return {
    values: createEmptyGrid(board.size),
    notes: createEmptyNotes(board.size),
    selected: { r: 0, c: 0 },
    tool: 'fill',
    undoStack: [],
    redoStack: [],
    hintsUsed: 0,
    replayIndex,
  };
}

function sanitizeValues(raw: unknown, size: number): number[][] {
  const out = createEmptyGrid(size);
  if (!Array.isArray(raw)) return out;
  for (let r = 0; r < Math.min(size, raw.length); r++) {
    const row = raw[r];
    if (!Array.isArray(row)) continue;
    for (let c = 0; c < Math.min(size, row.length); c++) {
      const v = Number(row[c]);
      if (Number.isInteger(v) && v >= 1 && v <= size) {
        out[r][c] = v;
      }
    }
  }
  return out;
}

function sanitizeNotes(raw: unknown, size: number): number[][][] {
  const out = createEmptyNotes(size);
  if (!Array.isArray(raw)) return out;
  for (let r = 0; r < Math.min(size, raw.length); r++) {
    const row = raw[r];
    if (!Array.isArray(row)) continue;
    for (let c = 0; c < Math.min(size, row.length); c++) {
      const cell = row[c];
      if (!Array.isArray(cell)) continue;
      out[r][c] = Array.from(
        new Set(
          cell
            .map((d) => Number(d))
            .filter((d) => Number.isInteger(d) && d >= 1 && d <= size),
        ),
      ).sort((a, b) => a - b);
    }
  }
  return out;
}

export function hydrateSkyscrapersState(
  board: ClockworkSkyscrapersBoard,
  saved: ClockworkSkyscrapersState | null | undefined,
  replayIndex = 0,
): ClockworkSkyscrapersState {
  if (!saved || (saved.boardId && saved.boardId !== board.id)) {
    return { ...createInitialSkyscrapersState(board, replayIndex), boardId: board.id };
  }
  const values = sanitizeValues(saved.values, board.size);
  const notes = sanitizeNotes(saved.notes, board.size);
  const selR =
    saved.selected && Number.isInteger(saved.selected.r) && saved.selected.r >= 0 && saved.selected.r < board.size
      ? saved.selected.r
      : 0;
  const selC =
    saved.selected && Number.isInteger(saved.selected.c) && saved.selected.c >= 0 && saved.selected.c < board.size
      ? saved.selected.c
      : 0;
  const tool: SkyscrapersTool =
    saved.tool === 'pencil' || saved.tool === 'erase' ? saved.tool : 'fill';
  const sanitizeStack = (rawStack: unknown): SkyscrapersSnapshot[] => {
    if (!Array.isArray(rawStack)) return [];
    return rawStack.slice(-MAX_UNDO_STEPS).map((entry) => {
      const rec = entry as Partial<SkyscrapersSnapshot> | null;
      return {
        values: sanitizeValues(rec?.values, board.size),
        notes: sanitizeNotes(rec?.notes, board.size),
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

export function selectSkyscrapersCell(
  state: ClockworkSkyscrapersState,
  board: ClockworkSkyscrapersBoard,
  r: number,
  c: number,
): ClockworkSkyscrapersState {
  if (r < 0 || r >= board.size || c < 0 || c >= board.size) return state;
  if (state.selected.r === r && state.selected.c === c) return state;
  return { ...state, selected: { r, c } };
}

export function moveSkyscrapersSelection(
  state: ClockworkSkyscrapersState,
  board: ClockworkSkyscrapersBoard,
  direction: 'up' | 'down' | 'left' | 'right',
): ClockworkSkyscrapersState {
  const n = board.size;
  let { r, c } = state.selected;
  if (direction === 'up') r = (r + n - 1) % n;
  if (direction === 'down') r = (r + 1) % n;
  if (direction === 'left') c = (c + n - 1) % n;
  if (direction === 'right') c = (c + 1) % n;
  return { ...state, selected: { r, c } };
}

export function setSkyscrapersTool(
  state: ClockworkSkyscrapersState,
  tool: SkyscrapersTool,
): ClockworkSkyscrapersState {
  if (state.tool === tool) return state;
  return { ...state, tool };
}

export function inputSkyscrapersDigit(
  state: ClockworkSkyscrapersState,
  board: ClockworkSkyscrapersBoard,
  digit: number,
): ClockworkSkyscrapersState {
  if (!Number.isInteger(digit) || digit < 1 || digit > board.size) return state;
  const { r, c } = state.selected;
  if (r < 0 || r >= board.size || c < 0 || c >= board.size) return state;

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

  // Auto-prune placed height from peer pencil notes in the same row & column
  if (nextVal !== 0) {
    for (let i = 0; i < board.size; i++) {
      if (i !== c && nextSnap.notes[r][i].includes(nextVal)) {
        nextSnap.notes[r][i] = nextSnap.notes[r][i].filter((d) => d !== nextVal);
      }
      if (i !== r && nextSnap.notes[i][c].includes(nextVal)) {
        nextSnap.notes[i][c] = nextSnap.notes[i][c].filter((d) => d !== nextVal);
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

export function eraseSkyscrapersCell(
  state: ClockworkSkyscrapersState,
): ClockworkSkyscrapersState {
  const { r, c } = state.selected;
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

export function undoSkyscrapers(state: ClockworkSkyscrapersState): ClockworkSkyscrapersState {
  if (state.undoStack.length === 0) return state;
  const prev = state.undoStack[state.undoStack.length - 1];
  const currentSnap = cloneSnapshot({ values: state.values, notes: state.notes });
  return {
    ...state,
    values: cloneSnapshot(prev).values,
    notes: cloneSnapshot(prev).notes,
    undoStack: state.undoStack.slice(0, -1),
    redoStack: [...state.redoStack.slice(-(MAX_UNDO_STEPS - 1)), currentSnap],
  };
}

export function redoSkyscrapers(state: ClockworkSkyscrapersState): ClockworkSkyscrapersState {
  if (state.redoStack.length === 0) return state;
  const next = state.redoStack[state.redoStack.length - 1];
  const currentSnap = cloneSnapshot({ values: state.values, notes: state.notes });
  return {
    ...state,
    values: cloneSnapshot(next).values,
    notes: cloneSnapshot(next).notes,
    undoStack: [...state.undoStack.slice(-(MAX_UNDO_STEPS - 1)), currentSnap],
    redoStack: state.redoStack.slice(0, -1),
  };
}

function evalLaneClue(seq: readonly number[], clue: SpyglassClue): SpyglassStatus {
  if (clue === null) return 'none';
  if (seq.some((v) => v <= 0)) return 'under';
  // Duplicate check inside this lane -> wait until unique to satisfy, or flag mismatch
  if (new Set(seq).size !== seq.length) return 'mismatch';
  return countVisibleTowers(seq) === clue ? 'satisfied' : 'mismatch';
}

export function evaluateClockworkSkyscrapers(
  state: Pick<ClockworkSkyscrapersState, 'values'>,
  board: ClockworkSkyscrapersBoard,
): ClockworkSkyscrapersEvaluation {
  const n = board.size;
  const duplicateCells = new Set<string>();
  let filledCells = 0;

  // Row duplicates & filled count
  for (let r = 0; r < n; r++) {
    const seen = new Map<number, number[]>();
    for (let c = 0; c < n; c++) {
      const v = state.values[r]?.[c] ?? 0;
      if (v >= 1 && v <= n) {
        filledCells += 1;
        const cols = seen.get(v) ?? [];
        cols.push(c);
        seen.set(v, cols);
      }
    }
    for (const cols of seen.values()) {
      if (cols.length > 1) {
        for (const c of cols) duplicateCells.add(skyKey(r, c));
      }
    }
  }

  // Column duplicates
  for (let c = 0; c < n; c++) {
    const seen = new Map<number, number[]>();
    for (let r = 0; r < n; r++) {
      const v = state.values[r]?.[c] ?? 0;
      if (v >= 1 && v <= n) {
        const rows = seen.get(v) ?? [];
        rows.push(r);
        seen.set(v, rows);
      }
    }
    for (const rows of seen.values()) {
      if (rows.length > 1) {
        for (const r of rows) duplicateCells.add(skyKey(r, c));
      }
    }
  }

  const topStatus: SpyglassStatus[] = [];
  const bottomStatus: SpyglassStatus[] = [];
  const leftStatus: SpyglassStatus[] = [];
  const rightStatus: SpyglassStatus[] = [];

  for (let c = 0; c < n; c++) {
    const colSeq = Array.from({ length: n }, (_, r) => state.values[r]?.[c] ?? 0);
    topStatus.push(evalLaneClue(colSeq, board.top[c] ?? null));
    bottomStatus.push(evalLaneClue([...colSeq].reverse(), board.bottom[c] ?? null));
  }
  for (let r = 0; r < n; r++) {
    const rowSeq = Array.from({ length: n }, (_, c) => state.values[r]?.[c] ?? 0);
    leftStatus.push(evalLaneClue(rowSeq, board.left[r] ?? null));
    rightStatus.push(evalLaneClue([...rowSeq].reverse(), board.right[r] ?? null));
  }

  const allStatuses = [...topStatus, ...bottomStatus, ...leftStatus, ...rightStatus];
  const totalClueCount = allStatuses.filter((s) => s !== 'none').length;
  const satisfiedClueCount = allStatuses.filter((s) => s === 'satisfied').length;
  const mismatchCount = allStatuses.filter((s) => s === 'mismatch').length;
  const totalCells = n * n;

  const isSolved =
    filledCells === totalCells &&
    duplicateCells.size === 0 &&
    mismatchCount === 0 &&
    satisfiedClueCount === totalClueCount;

  return {
    duplicateCells,
    topStatus,
    bottomStatus,
    leftStatus,
    rightStatus,
    satisfiedClueCount,
    totalClueCount,
    mismatchCount,
    filledCells,
    totalCells,
    isSolved,
  };
}

export function computeSkyscrapersProgressPercent(
  state: Pick<ClockworkSkyscrapersState, 'values'>,
  board: ClockworkSkyscrapersBoard,
): number {
  const ev = evaluateClockworkSkyscrapers(state, board);
  if (ev.isSolved) return 100;
  let correct = 0;
  for (let r = 0; r < board.size; r++) {
    for (let c = 0; c < board.size; c++) {
      if (state.values[r]?.[c] === board.solution[r]?.[c]) {
        correct += 1;
      }
    }
  }
  return Math.min(99, Math.round((correct / (board.size * board.size)) * 100));
}

/**
 * Smart non-spoiler 1-cell Hint:
 *  1. First fixes 1 erroneously filled tower (prioritizing duplicate cells).
 *  2. Otherwise places 1 missing tower height (preferring currently selected empty cell, else tallest N spires).
 */
export function applySkyscrapersHint(
  state: ClockworkSkyscrapersState,
  board: ClockworkSkyscrapersBoard,
): SkyscrapersHintResult {
  const ev = evaluateClockworkSkyscrapers(state, board);
  if (ev.isSolved) {
    return { state, cell: null, height: null, action: 'already-solved' };
  }

  let pickWrong: { r: number; c: number; h: number; score: number } | null = null;
  for (let r = 0; r < board.size; r++) {
    for (let c = 0; c < board.size; c++) {
      const v = state.values[r]?.[c] ?? 0;
      const sol = board.solution[r][c];
      if (v !== 0 && v !== sol) {
        let score = 10;
        if (ev.duplicateCells.has(skyKey(r, c))) score += 50;
        if (state.selected.r === r && state.selected.c === c) score += 20;
        if (!pickWrong || score > pickWrong.score) {
          pickWrong = { r, c, h: sol, score };
        }
      }
    }
  }

  if (pickWrong) {
    const selState: ClockworkSkyscrapersState = {
      ...state,
      selected: { r: pickWrong.r, c: pickWrong.c },
      tool: 'fill',
    };
    const nextState = inputSkyscrapersDigit(selState, board, pickWrong.h);
    return {
      state: { ...nextState, tool: state.tool, hintsUsed: state.hintsUsed + 1 },
      cell: { r: pickWrong.r, c: pickWrong.c },
      height: pickWrong.h,
      action: 'fixed-wrong',
    };
  }

  let pickEmpty: { r: number; c: number; h: number; score: number } | null = null;
  for (let r = 0; r < board.size; r++) {
    for (let c = 0; c < board.size; c++) {
      if ((state.values[r]?.[c] ?? 0) !== 0) continue;
      const sol = board.solution[r][c];
      let score = sol === board.size ? 30 : 5;
      if (state.selected.r === r && state.selected.c === c) score += 100;
      if (!pickEmpty || score > pickEmpty.score) {
        pickEmpty = { r, c, h: sol, score };
      }
    }
  }

  if (!pickEmpty) {
    return { state, cell: null, height: null, action: 'already-solved' };
  }

  const selState: ClockworkSkyscrapersState = {
    ...state,
    selected: { r: pickEmpty.r, c: pickEmpty.c },
    tool: 'fill',
  };
  const nextState = inputSkyscrapersDigit(selState, board, pickEmpty.h);
  return {
    state: { ...nextState, tool: state.tool, hintsUsed: state.hintsUsed + 1 },
    cell: { r: pickEmpty.r, c: pickEmpty.c },
    height: pickEmpty.h,
    action: 'placed-tower',
  };
}
