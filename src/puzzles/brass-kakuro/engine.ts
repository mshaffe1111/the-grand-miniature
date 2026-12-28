/**
 * Game #29: Brass Kakuro (Cross-Sums) — Pure Deterministic Cross-Sum Engine
 *
 * Implements authentic Nikoli / Penny Dell Cross-Sums rules:
 *  - Every open cell belongs to an Across run and a Down run of length >= 2
 *  - Digits 1..9 strictly unique within each run; sum equals the bronze clue total
 *  - Live run-sum accounting (under / satisfied / mismatch / duplicate / over)
 *  - Ink ('fill') + Graphite Pencil notes ('pencil') + Erase ('erase')
 *  - Auto-prunes placed ink digits from peer pencil notes in the same Across & Down runs
 *  - Smart non-spoiler 1-cell Hint + full multi-step Undo/Redo (including post-solve)
 */

import {
  BRASS_KAKURO_SEED_BOARDS,
  type BrassKakuroBoard,
  type BrassKakuroData,
  type KakuroCellSpec,
} from './seeds';

export { BRASS_KAKURO_SEED_BOARDS };
export type { BrassKakuroBoard, BrassKakuroData, KakuroCellSpec };

export type KakuroTool = 'fill' | 'pencil' | 'erase';
export type KakuroRunStatus = 'under' | 'satisfied' | 'mismatch' | 'duplicate' | 'over';

export interface KakuroRun {
  id: string;
  direction: 'across' | 'down';
  clueRow: number;
  clueCol: number;
  target: number;
  cells: Array<readonly [number, number]>;
}

export interface KakuroIndex {
  openCells: Array<readonly [number, number]>;
  runs: KakuroRun[];
  acrossByCell: Map<string, KakuroRun>;
  downByCell: Map<string, KakuroRun>;
  acrossByClueCell: Map<string, KakuroRun>;
  downByClueCell: Map<string, KakuroRun>;
}

export interface KakuroSnapshot {
  values: number[][];
  notes: number[][][];
}

export interface BrassKakuroState {
  /** rows x cols: 0 = empty, 1..9 = placed ink digit */
  values: number[][];
  /** rows x cols: sorted unique pencil candidates (1..9) */
  notes: number[][][];
  selected: { r: number; c: number } | null;
  tool: KakuroTool;
  undoStack: KakuroSnapshot[];
  redoStack: KakuroSnapshot[];
  hintsUsed: number;
  replayIndex: number;
  boardId?: string;
  /** Sticky flag set permanently once ANY Brass Kakuro board is solved with 0 hints */
  spotlessBoardSolved?: boolean;
}

export interface KakuroRunEval {
  run: KakuroRun;
  sum: number;
  filledCount: number;
  status: KakuroRunStatus;
  duplicateCells: string[];
}

export interface BrassKakuroEvaluation {
  runEvals: Map<string, KakuroRunEval>;
  satisfiedRunCount: number;
  totalRunCount: number;
  duplicateCells: Set<string>;
  mismatchedRunIds: string[];
  filledCells: number;
  totalOpenCells: number;
  isSolved: boolean;
}

export interface KakuroHintResult {
  state: BrassKakuroState;
  cell: { r: number; c: number } | null;
  digit: number | null;
  action: 'already-solved' | 'fixed-wrong' | 'filled-cell';
}

export const BRASS_KAKURO_WIT = {
  duplicateQuip: 'Each brass lane allows digits 1–9 strictly once—spot the repeat.',
  sumMismatchQuip: 'One cross-sum tally disagrees—recheck that bronze header.',
  overSumQuip: 'That lane already overshoots its bronze total—trim a digit.',
  halfwayQuip: 'Half the vault tallied—those intersecting sums narrow fast.',
  winQuip: 'Every brass cross-sum balances to the last digit!',
} as const;

const MAX_UNDO_STEPS = 120;

export function kakuroKey(r: number, c: number): string {
  return `${r},${c}`;
}

export function getBrassKakuroSeedPool(primary?: BrassKakuroData): BrassKakuroBoard[] {
  const pool: BrassKakuroBoard[] = [];
  const seen = new Set<string>();
  const add = (board: BrassKakuroBoard | undefined) => {
    if (!board || seen.has(board.id)) return;
    seen.add(board.id);
    pool.push({
      id: board.id,
      difficulty: board.difficulty,
      title: board.title,
      subtitle: board.subtitle,
      rows: board.rows,
      cols: board.cols,
      cells: board.cells,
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
  for (const seed of BRASS_KAKURO_SEED_BOARDS) {
    add(seed);
  }
  return pool;
}

export function buildKakuroIndex(board: BrassKakuroBoard): KakuroIndex {
  const openCells: Array<readonly [number, number]> = [];
  const runs: KakuroRun[] = [];
  const acrossByCell = new Map<string, KakuroRun>();
  const downByCell = new Map<string, KakuroRun>();
  const acrossByClueCell = new Map<string, KakuroRun>();
  const downByClueCell = new Map<string, KakuroRun>();

  for (let r = 0; r < board.rows; r++) {
    for (let c = 0; c < board.cols; c++) {
      const cell = board.cells[r]?.[c];
      if (!cell) continue;
      if (cell.type === 'open') {
        openCells.push([r, c]);
      } else if (cell.type === 'clue') {
        if (typeof cell.across === 'number') {
          const runCells: Array<readonly [number, number]> = [];
          let cc = c + 1;
          while (cc < board.cols && board.cells[r]?.[cc]?.type === 'open') {
            runCells.push([r, cc]);
            cc += 1;
          }
          if (runCells.length > 0) {
            const run: KakuroRun = {
              id: `a:${r}:${c}`,
              direction: 'across',
              clueRow: r,
              clueCol: c,
              target: cell.across,
              cells: runCells,
            };
            runs.push(run);
            acrossByClueCell.set(kakuroKey(r, c), run);
            for (const [cr, clc] of runCells) {
              acrossByCell.set(kakuroKey(cr, clc), run);
            }
          }
        }
        if (typeof cell.down === 'number') {
          const runCells: Array<readonly [number, number]> = [];
          let rr = r + 1;
          while (rr < board.rows && board.cells[rr]?.[c]?.type === 'open') {
            runCells.push([rr, c]);
            rr += 1;
          }
          if (runCells.length > 0) {
            const run: KakuroRun = {
              id: `d:${r}:${c}`,
              direction: 'down',
              clueRow: r,
              clueCol: c,
              target: cell.down,
              cells: runCells,
            };
            runs.push(run);
            downByClueCell.set(kakuroKey(r, c), run);
            for (const [cr, clc] of runCells) {
              downByCell.set(kakuroKey(cr, clc), run);
            }
          }
        }
      }
    }
  }

  return {
    openCells,
    runs,
    acrossByCell,
    downByCell,
    acrossByClueCell,
    downByClueCell,
  };
}

function cloneSnapshot(snap: KakuroSnapshot): KakuroSnapshot {
  return {
    values: snap.values.map((row) => [...row]),
    notes: snap.notes.map((row) => row.map((cell) => [...cell])),
  };
}

function createEmptyValues(rows: number, cols: number): number[][] {
  return Array.from({ length: rows }, () => Array.from({ length: cols }, () => 0));
}

function createEmptyNotes(rows: number, cols: number): number[][][] {
  return Array.from({ length: rows }, () => Array.from({ length: cols }, () => []));
}

export function createInitialKakuroState(
  board: BrassKakuroBoard,
  replayIndex = 0,
  spotlessBoardSolved = false,
): BrassKakuroState {
  const index = buildKakuroIndex(board);
  const first = index.openCells[0];
  return {
    values: createEmptyValues(board.rows, board.cols),
    notes: createEmptyNotes(board.rows, board.cols),
    selected: first ? { r: first[0], c: first[1] } : null,
    tool: 'fill',
    undoStack: [],
    redoStack: [],
    hintsUsed: 0,
    replayIndex,
    ...(spotlessBoardSolved ? { spotlessBoardSolved: true } : {}),
  };
}

function sanitizeValues(raw: unknown, board: BrassKakuroBoard): number[][] {
  const out = createEmptyValues(board.rows, board.cols);
  if (!Array.isArray(raw)) return out;
  for (let r = 0; r < Math.min(board.rows, raw.length); r++) {
    const row = raw[r];
    if (!Array.isArray(row)) continue;
    for (let c = 0; c < Math.min(board.cols, row.length); c++) {
      if (board.cells[r]?.[c]?.type !== 'open') continue;
      const v = Number(row[c]);
      if (Number.isInteger(v) && v >= 1 && v <= 9) {
        out[r][c] = v;
      }
    }
  }
  return out;
}

function sanitizeNotes(raw: unknown, board: BrassKakuroBoard): number[][][] {
  const out = createEmptyNotes(board.rows, board.cols);
  if (!Array.isArray(raw)) return out;
  for (let r = 0; r < Math.min(board.rows, raw.length); r++) {
    const row = raw[r];
    if (!Array.isArray(row)) continue;
    for (let c = 0; c < Math.min(board.cols, row.length); c++) {
      if (board.cells[r]?.[c]?.type !== 'open') continue;
      const cell = row[c];
      if (!Array.isArray(cell)) continue;
      out[r][c] = Array.from(
        new Set(
          cell
            .map((d) => Number(d))
            .filter((d) => Number.isInteger(d) && d >= 1 && d <= 9),
        ),
      ).sort((a, b) => a - b);
    }
  }
  return out;
}

export function hydrateKakuroState(
  board: BrassKakuroBoard,
  saved: BrassKakuroState | null | undefined,
  replayIndex = 0,
): BrassKakuroState {
  if (!saved || (saved.boardId && saved.boardId !== board.id)) {
    return { ...createInitialKakuroState(board, replayIndex), boardId: board.id };
  }
  const index = buildKakuroIndex(board);
  const first = index.openCells[0];
  const values = sanitizeValues(saved.values, board);
  const notes = sanitizeNotes(saved.notes, board);
  const sel =
    saved.selected &&
    board.cells[saved.selected.r]?.[saved.selected.c]?.type === 'open'
      ? { r: saved.selected.r, c: saved.selected.c }
      : first
        ? { r: first[0], c: first[1] }
        : null;
  const tool: KakuroTool =
    saved.tool === 'pencil' || saved.tool === 'erase' ? saved.tool : 'fill';
  const sanitizeStack = (rawStack: unknown): KakuroSnapshot[] => {
    if (!Array.isArray(rawStack)) return [];
    return rawStack.slice(-MAX_UNDO_STEPS).map((entry) => {
      const rec = entry as Partial<KakuroSnapshot> | null;
      return {
        values: sanitizeValues(rec?.values, board),
        notes: sanitizeNotes(rec?.notes, board),
      };
    });
  };
  return {
    values,
    notes,
    selected: sel,
    tool,
    undoStack: sanitizeStack(saved.undoStack),
    redoStack: sanitizeStack(saved.redoStack),
    hintsUsed: typeof saved.hintsUsed === 'number' && saved.hintsUsed >= 0 ? saved.hintsUsed : 0,
    replayIndex:
      typeof saved.replayIndex === 'number' && saved.replayIndex >= 0
        ? saved.replayIndex
        : replayIndex,
    ...(saved.spotlessBoardSolved ? { spotlessBoardSolved: true } : {}),
  };
}

export function selectKakuroCell(
  state: BrassKakuroState,
  board: BrassKakuroBoard,
  r: number,
  c: number,
): BrassKakuroState {
  if (board.cells[r]?.[c]?.type !== 'open') return state;
  if (state.selected?.r === r && state.selected?.c === c) return state;
  return { ...state, selected: { r, c } };
}

export function setKakuroTool(state: BrassKakuroState, tool: KakuroTool): BrassKakuroState {
  if (state.tool === tool) return state;
  return { ...state, tool };
}

export function moveKakuroSelection(
  state: BrassKakuroState,
  board: BrassKakuroBoard,
  direction: 'up' | 'down' | 'left' | 'right',
): BrassKakuroState {
  const index = buildKakuroIndex(board);
  if (index.openCells.length === 0) return state;
  const cur = state.selected ?? { r: index.openCells[0][0], c: index.openCells[0][1] };
  const dr = direction === 'up' ? -1 : direction === 'down' ? 1 : 0;
  const dc = direction === 'left' ? -1 : direction === 'right' ? 1 : 0;

  // Step in the chosen direction, wrapping around the board along that row/col to find next open cell
  for (let step = 1; step <= Math.max(board.rows, board.cols); step++) {
    const nr = (cur.r + dr * step + board.rows) % board.rows;
    const nc = (cur.c + dc * step + board.cols) % board.cols;
    if (board.cells[nr]?.[nc]?.type === 'open') {
      return { ...state, selected: { r: nr, c: nc } };
    }
  }
  return state;
}

export function inputKakuroDigit(
  state: BrassKakuroState,
  board: BrassKakuroBoard,
  digit: number,
  indexOverride?: KakuroIndex,
): BrassKakuroState {
  if (!Number.isInteger(digit) || digit < 1 || digit > 9) return state;
  if (!state.selected) return state;
  const { r, c } = state.selected;
  if (board.cells[r]?.[c]?.type !== 'open') return state;

  const prevSnap = cloneSnapshot({ values: state.values, notes: state.notes });
  const nextSnap = cloneSnapshot({ values: state.values, notes: state.notes });

  if (state.tool === 'pencil') {
    if (nextSnap.values[r][c] !== 0) {
      // Clear ink digit first when toggling pencil notes on an inked cell
      nextSnap.values[r][c] = 0;
    }
    const existing = nextSnap.notes[r][c];
    if (existing.includes(digit)) {
      nextSnap.notes[r][c] = existing.filter((d) => d !== digit);
    } else {
      nextSnap.notes[r][c] = [...existing, digit].sort((a, b) => a - b);
    }
    return {
      ...state,
      values: nextSnap.values,
      notes: nextSnap.notes,
      undoStack: [...state.undoStack.slice(-(MAX_UNDO_STEPS - 1)), prevSnap],
      redoStack: [],
    };
  }

  // Ink ('fill' or 'erase' switched implicitly by digit press)
  const current = nextSnap.values[r][c];
  const nextVal = current === digit ? 0 : digit;
  nextSnap.values[r][c] = nextVal;
  nextSnap.notes[r][c] = [];

  const index = indexOverride ?? buildKakuroIndex(board);
  // Auto-prune placed digit from peer pencil notes in same Across & Down runs
  if (nextVal !== 0) {
    const key = kakuroKey(r, c);
    const runsToPrune = [index.acrossByCell.get(key), index.downByCell.get(key)];
    for (const run of runsToPrune) {
      if (!run) continue;
      for (const [pr, pc] of run.cells) {
        if (pr === r && pc === c) continue;
        if (nextSnap.notes[pr][pc].includes(nextVal)) {
          nextSnap.notes[pr][pc] = nextSnap.notes[pr][pc].filter((d) => d !== nextVal);
        }
      }
    }
  }

  const candidate: BrassKakuroState = {
    ...state,
    values: nextSnap.values,
    notes: nextSnap.notes,
    tool: state.tool === 'erase' ? 'fill' : state.tool,
    undoStack: [...state.undoStack.slice(-(MAX_UNDO_STEPS - 1)), prevSnap],
    redoStack: [],
  };
  if (
    !candidate.spotlessBoardSolved &&
    candidate.hintsUsed === 0 &&
    evaluateBrassKakuro(candidate, board, index).isSolved
  ) {
    return { ...candidate, spotlessBoardSolved: true };
  }
  return candidate;
}

export function eraseKakuroCell(state: BrassKakuroState): BrassKakuroState {
  if (!state.selected) return state;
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

export function undoKakuro(state: BrassKakuroState): BrassKakuroState {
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

export function redoKakuro(state: BrassKakuroState): BrassKakuroState {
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

export function evaluateBrassKakuro(
  state: Pick<BrassKakuroState, 'values'>,
  board: BrassKakuroBoard,
  indexOverride?: KakuroIndex,
): BrassKakuroEvaluation {
  const index = indexOverride ?? buildKakuroIndex(board);
  const runEvals = new Map<string, KakuroRunEval>();
  const duplicateCells = new Set<string>();
  const mismatchedRunIds: string[] = [];
  let satisfiedRunCount = 0;

  let filledCells = 0;
  for (const [r, c] of index.openCells) {
    if ((state.values[r]?.[c] ?? 0) >= 1) {
      filledCells += 1;
    }
  }

  for (const run of index.runs) {
    let sum = 0;
    let filledCount = 0;
    const seenByDigit = new Map<number, string[]>();

    for (const [r, c] of run.cells) {
      const val = state.values[r]?.[c] ?? 0;
      if (val >= 1 && val <= 9) {
        sum += val;
        filledCount += 1;
        const list = seenByDigit.get(val) ?? [];
        list.push(kakuroKey(r, c));
        seenByDigit.set(val, list);
      }
    }

    const dupKeys: string[] = [];
    for (const keys of seenByDigit.values()) {
      if (keys.length > 1) {
        for (const k of keys) {
          dupKeys.push(k);
          duplicateCells.add(k);
        }
      }
    }

    const isComplete = filledCount === run.cells.length;
    let status: KakuroRunStatus = 'under';
    if (dupKeys.length > 0) {
      status = 'duplicate';
      mismatchedRunIds.push(run.id);
    } else if (isComplete) {
      if (sum === run.target) {
        status = 'satisfied';
        satisfiedRunCount += 1;
      } else {
        status = 'mismatch';
        mismatchedRunIds.push(run.id);
      }
    } else if (sum >= run.target) {
      // Partial run already meets or exceeds target with empty cells still left!
      status = 'over';
      mismatchedRunIds.push(run.id);
    }

    runEvals.set(run.id, {
      run,
      sum,
      filledCount,
      status,
      duplicateCells: dupKeys,
    });
  }

  const totalRunCount = index.runs.length;
  const totalOpenCells = index.openCells.length;
  const isSolved =
    totalOpenCells > 0 &&
    filledCells === totalOpenCells &&
    duplicateCells.size === 0 &&
    satisfiedRunCount === totalRunCount;

  return {
    runEvals,
    satisfiedRunCount,
    totalRunCount,
    duplicateCells,
    mismatchedRunIds,
    filledCells,
    totalOpenCells,
    isSolved,
  };
}

export function computeKakuroProgressPercent(
  state: Pick<BrassKakuroState, 'values'>,
  board: BrassKakuroBoard,
  indexOverride?: KakuroIndex,
): number {
  const index = indexOverride ?? buildKakuroIndex(board);
  const ev = evaluateBrassKakuro(state, board, index);
  if (ev.isSolved) return 100;
  if (index.openCells.length === 0) return 0;
  let correct = 0;
  for (const [r, c] of index.openCells) {
    const spec = board.cells[r]?.[c];
    if (spec?.type === 'open' && state.values[r]?.[c] === spec.solution) {
      correct += 1;
    }
  }
  return Math.min(99, Math.round((correct / index.openCells.length) * 100));
}

/**
 * Smart non-spoiler 1-cell Hint:
 *  1. First fixes 1 erroneously filled digit (prioritizing duplicates or mismatched runs).
 *  2. Otherwise fills 1 empty open cell (preferring selected empty cell, else shortest unfinished run).
 */
export function applyKakuroHint(
  state: BrassKakuroState,
  board: BrassKakuroBoard,
  indexOverride?: KakuroIndex,
): KakuroHintResult {
  const index = indexOverride ?? buildKakuroIndex(board);
  const ev = evaluateBrassKakuro(state, board, index);
  if (ev.isSolved) {
    return { state, cell: null, digit: null, action: 'already-solved' };
  }

  // Pass 1: Look for wrongly entered digits
  let pickWrong: { r: number; c: number; sol: number; score: number } | null = null;
  for (const [r, c] of index.openCells) {
    const spec = board.cells[r]?.[c];
    if (spec?.type !== 'open') continue;
    const val = state.values[r]?.[c] ?? 0;
    if (val !== 0 && val !== spec.solution) {
      let score = 10;
      if (ev.duplicateCells.has(kakuroKey(r, c))) score += 50;
      if (state.selected?.r === r && state.selected?.c === c) score += 20;
      if (!pickWrong || score > pickWrong.score) {
        pickWrong = { r, c, sol: spec.solution, score };
      }
    }
  }

  if (pickWrong) {
    const selectedState: BrassKakuroState = {
      ...state,
      selected: { r: pickWrong.r, c: pickWrong.c },
      tool: 'fill',
    };
    const nextState = inputKakuroDigit(selectedState, board, pickWrong.sol, index);
    return {
      state: { ...nextState, tool: state.tool, hintsUsed: state.hintsUsed + 1 },
      cell: { r: pickWrong.r, c: pickWrong.c },
      digit: pickWrong.sol,
      action: 'fixed-wrong',
    };
  }

  // Pass 2: Pick an empty cell (preferring currently selected empty cell, else shortest unfinished run)
  let pickEmpty: { r: number; c: number; sol: number; score: number } | null = null;
  for (const [r, c] of index.openCells) {
    const spec = board.cells[r]?.[c];
    if (spec?.type !== 'open') continue;
    if ((state.values[r]?.[c] ?? 0) !== 0) continue;
    let score = 0;
    if (state.selected?.r === r && state.selected?.c === c) score += 100;
    const aRun = index.acrossByCell.get(kakuroKey(r, c));
    const dRun = index.downByCell.get(kakuroKey(r, c));
    if (aRun) score += 10 - aRun.cells.length;
    if (dRun) score += 10 - dRun.cells.length;
    if (!pickEmpty || score > pickEmpty.score) {
      pickEmpty = { r, c, sol: spec.solution, score };
    }
  }

  if (!pickEmpty) {
    return { state, cell: null, digit: null, action: 'already-solved' };
  }

  const selectedState: BrassKakuroState = {
    ...state,
    selected: { r: pickEmpty.r, c: pickEmpty.c },
    tool: 'fill',
  };
  const nextState = inputKakuroDigit(selectedState, board, pickEmpty.sol, index);
  return {
    state: { ...nextState, tool: state.tool, hintsUsed: state.hintsUsed + 1 },
    cell: { r: pickEmpty.r, c: pickEmpty.c },
    digit: pickEmpty.sol,
    action: 'filled-cell',
  };
}
