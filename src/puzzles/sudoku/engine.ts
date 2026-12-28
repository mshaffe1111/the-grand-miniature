import type { SudokuData } from '../../contracts';

export type SudokuTool = 'fill' | 'pencil';

export interface SudokuSnapshot {
  values: number[][];
  notes: number[][][];
}

export interface SudokuState {
  values: number[][];
  notes: number[][][];
  selectedRow: number;
  selectedCol: number;
  tool: SudokuTool;
  /** Optional Digit-First pinned number (1..size) for fast 1-tap stamping */
  lockedDigit: number | null;
  hintsUsed: number;
  undoStack: SudokuSnapshot[];
  redoStack: SudokuSnapshot[];
}

export interface SudokuHintOutcome {
  state: SudokuState;
  cell: { row: number; col: number; digit: number } | null;
  explanation: string | null;
}

const MAX_UNDO_HISTORY = 80;

function cloneValues(grid: number[][]): number[][] {
  return grid.map((r) => [...r]);
}

function cloneNotes(notes: number[][][]): number[][][] {
  return notes.map((r) => r.map((c) => [...c]));
}

export function isGivenCell(puzzle: SudokuData, row: number, col: number): boolean {
  return (puzzle.givens[row]?.[col] ?? 0) > 0;
}

function findFirstEditableCell(puzzle: SudokuData): { row: number; col: number } {
  for (let r = 0; r < puzzle.size; r++) {
    for (let c = 0; c < puzzle.size; c++) {
      if (!isGivenCell(puzzle, r, c)) return { row: r, col: c };
    }
  }
  return { row: 0, col: 0 };
}

export function createInitialSudokuState(puzzle: SudokuData): SudokuState {
  const first = findFirstEditableCell(puzzle);
  return {
    values: cloneValues(puzzle.givens),
    notes: Array.from({ length: puzzle.size }, () =>
      Array.from({ length: puzzle.size }, () => [] as number[]),
    ),
    selectedRow: first.row,
    selectedCol: first.col,
    tool: 'fill',
    lockedDigit: null,
    hintsUsed: 0,
    undoStack: [],
    redoStack: [],
  };
}

export function hydrateSudokuState(
  puzzle: SudokuData,
  saved: SudokuState | null | undefined,
): SudokuState {
  const base = createInitialSudokuState(puzzle);
  if (!saved || !Array.isArray(saved.values) || saved.values.length !== puzzle.size) {
    return base;
  }
  const values = Array.from({ length: puzzle.size }, (_, r) =>
    Array.from({ length: puzzle.size }, (_, c) => {
      if (isGivenCell(puzzle, r, c)) return puzzle.givens[r][c];
      const v = saved.values[r]?.[c];
      return typeof v === 'number' && v >= 1 && v <= puzzle.size ? Math.floor(v) : 0;
    }),
  );
  const notes = Array.from({ length: puzzle.size }, (_, r) =>
    Array.from({ length: puzzle.size }, (_, c) => {
      if (values[r][c] !== 0) return [];
      const raw = saved.notes?.[r]?.[c];
      if (!Array.isArray(raw)) return [];
      return Array.from(
        new Set(raw.filter((d) => typeof d === 'number' && d >= 1 && d <= puzzle.size)),
      ).sort((a, b) => a - b);
    }),
  );
  return {
    values,
    notes,
    selectedRow:
      typeof saved.selectedRow === 'number' && saved.selectedRow >= 0 && saved.selectedRow < puzzle.size
        ? saved.selectedRow
        : base.selectedRow,
    selectedCol:
      typeof saved.selectedCol === 'number' && saved.selectedCol >= 0 && saved.selectedCol < puzzle.size
        ? saved.selectedCol
        : base.selectedCol,
    tool: saved.tool === 'pencil' ? 'pencil' : 'fill',
    lockedDigit:
      typeof saved.lockedDigit === 'number' &&
      saved.lockedDigit >= 1 &&
      saved.lockedDigit <= puzzle.size
        ? saved.lockedDigit
        : null,
    hintsUsed: typeof saved.hintsUsed === 'number' ? saved.hintsUsed : 0,
    undoStack: Array.isArray(saved.undoStack) ? saved.undoStack.slice(-MAX_UNDO_HISTORY) : [],
    redoStack: Array.isArray(saved.redoStack) ? saved.redoStack.slice(-MAX_UNDO_HISTORY) : [],
  };
}

function pushSnapshot(state: SudokuState): SudokuSnapshot[] {
  return [
    ...state.undoStack,
    { values: cloneValues(state.values), notes: cloneNotes(state.notes) },
  ].slice(-MAX_UNDO_HISTORY);
}

/** Auto-prunes placed digit from peer row, column, and box pencil notes (fully Undo-safe!) */
function prunePeerNotes(
  notes: number[][][],
  puzzle: SudokuData,
  row: number,
  col: number,
  digit: number,
): void {
  const { size, boxRows, boxCols } = puzzle;
  const br = Math.floor(row / boxRows) * boxRows;
  const bc = Math.floor(col / boxCols) * boxCols;

  for (let c = 0; c < size; c++) {
    notes[row][c] = notes[row][c].filter((d) => d !== digit);
  }
  for (let r = 0; r < size; r++) {
    notes[r][col] = notes[r][col].filter((d) => d !== digit);
  }
  for (let r = br; r < br + boxRows; r++) {
    for (let c = bc; c < bc + boxCols; c++) {
      notes[r][c] = notes[r][c].filter((d) => d !== digit);
    }
  }
}

export function setSudokuTool(state: SudokuState, tool: SudokuTool): SudokuState {
  return state.tool === tool ? state : { ...state, tool };
}

export function toggleSudokuLockedDigit(
  state: SudokuState,
  puzzle: SudokuData,
  digit: number | null,
): SudokuState {
  if (digit === null) return { ...state, lockedDigit: null };
  if (digit < 1 || digit > puzzle.size) return state;
  return {
    ...state,
    lockedDigit: state.lockedDigit === digit ? null : digit,
  };
}

export function applySudokuDigitAtCell(
  state: SudokuState,
  puzzle: SudokuData,
  row: number,
  col: number,
  digit: number,
): SudokuState {
  if (digit < 1 || digit > puzzle.size) return state;
  if (isGivenCell(puzzle, row, col)) return state;

  const nextValues = cloneValues(state.values);
  const nextNotes = cloneNotes(state.notes);

  if (state.tool === 'pencil') {
    // Only edit pencil marks on empty cells (clear existing entry if any? Keep ink safe — ignore if filled)
    if (nextValues[row][col] !== 0) return state;
    const existing = nextNotes[row][col];
    nextNotes[row][col] = existing.includes(digit)
      ? existing.filter((d) => d !== digit)
      : [...existing, digit].sort((a, b) => a - b);
    return {
      ...state,
      selectedRow: row,
      selectedCol: col,
      notes: nextNotes,
      undoStack: pushSnapshot(state),
      redoStack: [],
    };
  }

  // Ink entry: tapping same digit again toggles it off cleanly
  if (nextValues[row][col] === digit) {
    nextValues[row][col] = 0;
    return {
      ...state,
      selectedRow: row,
      selectedCol: col,
      values: nextValues,
      undoStack: pushSnapshot(state),
      redoStack: [],
    };
  }

  nextValues[row][col] = digit;
  nextNotes[row][col] = [];
  prunePeerNotes(nextNotes, puzzle, row, col, digit);

  return {
    ...state,
    selectedRow: row,
    selectedCol: col,
    values: nextValues,
    notes: nextNotes,
    undoStack: pushSnapshot(state),
    redoStack: [],
  };
}

/**
 * Dual Cell-First & Digit-First tap handler:
 * - If a digit is pinned (`lockedDigit !== null`), tapping an editable cell immediately stamps it!
 * - Otherwise selects the cell cleanly.
 */
export function selectSudokuCell(
  state: SudokuState,
  puzzle: SudokuData,
  row: number,
  col: number,
): SudokuState {
  if (row < 0 || row >= puzzle.size || col < 0 || col >= puzzle.size) return state;
  if (state.lockedDigit !== null && !isGivenCell(puzzle, row, col)) {
    return applySudokuDigitAtCell(state, puzzle, row, col, state.lockedDigit);
  }
  return { ...state, selectedRow: row, selectedCol: col };
}

export function inputSudokuDigit(
  state: SudokuState,
  puzzle: SudokuData,
  digit: number,
): SudokuState {
  return applySudokuDigitAtCell(state, puzzle, state.selectedRow, state.selectedCol, digit);
}

export function eraseSudokuCell(state: SudokuState, puzzle: SudokuData): SudokuState {
  const { selectedRow: r, selectedCol: c } = state;
  if (isGivenCell(puzzle, r, c)) return state;
  if (state.values[r][c] === 0 && state.notes[r][c].length === 0) return state;

  const nextValues = cloneValues(state.values);
  const nextNotes = cloneNotes(state.notes);
  nextValues[r][c] = 0;
  nextNotes[r][c] = [];
  return {
    ...state,
    values: nextValues,
    notes: nextNotes,
    undoStack: pushSnapshot(state),
    redoStack: [],
  };
}

export function moveSudokuSelection(
  state: SudokuState,
  puzzle: SudokuData,
  dir: 'up' | 'down' | 'left' | 'right',
): SudokuState {
  const dr = dir === 'up' ? -1 : dir === 'down' ? 1 : 0;
  const dc = dir === 'left' ? -1 : dir === 'right' ? 1 : 0;
  const nr = Math.max(0, Math.min(puzzle.size - 1, state.selectedRow + dr));
  const nc = Math.max(0, Math.min(puzzle.size - 1, state.selectedCol + dc));
  return { ...state, selectedRow: nr, selectedCol: nc };
}

/**
 * Purely rule-based conflict detection (non-spoiler: NEVER inspects hidden solution!).
 * Flags duplicate nonzero digits in the same row, column, or box.
 */
export function findSudokuConflicts(values: number[][], puzzle: SudokuData): Set<string> {
  const conflicts = new Set<string>();
  const { size, boxRows, boxCols } = puzzle;

  // Rows
  for (let r = 0; r < size; r++) {
    const seen = new Map<number, number[]>();
    for (let c = 0; c < size; c++) {
      const v = values[r][c];
      if (v === 0) continue;
      const list = seen.get(v) ?? [];
      list.push(c);
      seen.set(v, list);
    }
    for (const cols of seen.values()) {
      if (cols.length > 1) cols.forEach((c) => conflicts.add(`${r},${c}`));
    }
  }

  // Columns
  for (let c = 0; c < size; c++) {
    const seen = new Map<number, number[]>();
    for (let r = 0; r < size; r++) {
      const v = values[r][c];
      if (v === 0) continue;
      const list = seen.get(v) ?? [];
      list.push(r);
      seen.set(v, list);
    }
    for (const rows of seen.values()) {
      if (rows.length > 1) rows.forEach((r) => conflicts.add(`${r},${c}`));
    }
  }

  // Boxes
  for (let br = 0; br < size; br += boxRows) {
    for (let bc = 0; bc < size; bc += boxCols) {
      const seen = new Map<number, Array<[number, number]>>();
      for (let r = br; r < br + boxRows; r++) {
        for (let c = bc; c < bc + boxCols; c++) {
          const v = values[r][c];
          if (v === 0) continue;
          const list = seen.get(v) ?? [];
          list.push([r, c]);
          seen.set(v, list);
        }
      }
      for (const coords of seen.values()) {
        if (coords.length > 1) coords.forEach(([r, c]) => conflicts.add(`${r},${c}`));
      }
    }
  }

  return conflicts;
}

export function getLegalCandidatesForCell(
  values: number[][],
  puzzle: SudokuData,
  row: number,
  col: number,
): number[] {
  if (values[row][col] !== 0) return [];
  const used = new Set<number>();
  const { size, boxRows, boxCols } = puzzle;
  for (let c = 0; c < size; c++) if (values[row][c] > 0) used.add(values[row][c]);
  for (let r = 0; r < size; r++) if (values[r][col] > 0) used.add(values[r][col]);
  const br = Math.floor(row / boxRows) * boxRows;
  const bc = Math.floor(col / boxCols) * boxCols;
  for (let r = br; r < br + boxRows; r++) {
    for (let c = bc; c < bc + boxCols; c++) {
      if (values[r][c] > 0) used.add(values[r][c]);
    }
  }
  const cands: number[] = [];
  for (let d = 1; d <= size; d++) {
    if (!used.has(d)) cands.push(d);
  }
  return cands;
}

/**
 * Teaching-style logical hint:
 * 1. Fixes any incorrect entry first with explanation.
 * 2. Finds a genuine Naked Single (only 1 legal digit fits in cell).
 * 3. Finds a Hidden Single in a box (only 1 cell in a box can hold digit d).
 * 4. Falls back cleanly to a logical deduction on the selected/first empty square.
 */
export function applySudokuHint(state: SudokuState, puzzle: SudokuData): SudokuHintOutcome {
  const { size, boxRows, boxCols } = puzzle;

  const commitHint = (
    row: number,
    col: number,
    digit: number,
    explanation: string,
  ): SudokuHintOutcome => {
    const nextValues = cloneValues(state.values);
    const nextNotes = cloneNotes(state.notes);
    nextValues[row][col] = digit;
    nextNotes[row][col] = [];
    prunePeerNotes(nextNotes, puzzle, row, col, digit);
    return {
      state: {
        ...state,
        values: nextValues,
        notes: nextNotes,
        selectedRow: row,
        selectedCol: col,
        hintsUsed: state.hintsUsed + 1,
        undoStack: pushSnapshot(state),
        redoStack: [],
      },
      cell: { row, col, digit },
      explanation,
    };
  };

  // 1. Correct any mistaken player entry
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (state.values[r][c] !== 0 && state.values[r][c] !== puzzle.solution[r][c]) {
        const trueVal = puzzle.solution[r][c];
        return commitHint(
          r,
          c,
          trueVal,
          `Corrected Row ${r + 1}, Col ${c + 1} to ${trueVal}.`,
        );
      }
    }
  }

  // 2. Naked Single
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (state.values[r][c] !== 0) continue;
      const cands = getLegalCandidatesForCell(state.values, puzzle, r, c);
      if (cands.length === 1) {
        return commitHint(
          r,
          c,
          cands[0],
          `Only ${cands[0]} fits Row ${r + 1}, Col ${c + 1}.`,
        );
      }
    }
  }

  // 3. Hidden Single in a Box
  const boxesPerRow = Math.floor(size / boxCols);
  for (let br = 0; br < size; br += boxRows) {
    for (let bc = 0; bc < size; bc += boxCols) {
      const boxIndex = Math.floor(br / boxRows) * boxesPerRow + Math.floor(bc / boxCols) + 1;
      for (let d = 1; d <= size; d++) {
        let alreadyInBox = false;
        const spots: Array<[number, number]> = [];
        for (let r = br; r < br + boxRows; r++) {
          for (let c = bc; c < bc + boxCols; c++) {
            if (state.values[r][c] === d) alreadyInBox = true;
            else if (
              state.values[r][c] === 0 &&
              getLegalCandidatesForCell(state.values, puzzle, r, c).includes(d)
            ) {
              spots.push([r, c]);
            }
          }
        }
        if (!alreadyInBox && spots.length === 1) {
          const [rr, cc] = spots[0];
          return commitHint(
            rr,
            cc,
            d,
            `In Box ${boxIndex}, only Row ${rr + 1}, Col ${cc + 1} holds ${d}.`,
          );
        }
      }
    }
  }

  // 4. Fallback to selected empty cell or first empty cell
  if (state.values[state.selectedRow][state.selectedCol] === 0) {
    const d = puzzle.solution[state.selectedRow][state.selectedCol];
    return commitHint(
      state.selectedRow,
      state.selectedCol,
      d,
      `Deduction: Row ${state.selectedRow + 1}, Col ${state.selectedCol + 1} is ${d}.`,
    );
  }
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (state.values[r][c] === 0) {
        const d = puzzle.solution[r][c];
        return commitHint(r, c, d, `Deduction: Row ${r + 1}, Col ${c + 1} is ${d}.`);
      }
    }
  }

  return { state, cell: null, explanation: null };
}

export function undoSudoku(state: SudokuState): SudokuState {
  if (state.undoStack.length === 0) return state;
  const prev = state.undoStack[state.undoStack.length - 1];
  return {
    ...state,
    values: cloneValues(prev.values),
    notes: cloneNotes(prev.notes),
    undoStack: state.undoStack.slice(0, -1),
    redoStack: [
      ...state.redoStack,
      { values: cloneValues(state.values), notes: cloneNotes(state.notes) },
    ].slice(-MAX_UNDO_HISTORY),
  };
}

export function redoSudoku(state: SudokuState): SudokuState {
  if (state.redoStack.length === 0) return state;
  const next = state.redoStack[state.redoStack.length - 1];
  return {
    ...state,
    values: cloneValues(next.values),
    notes: cloneNotes(next.notes),
    undoStack: [
      ...state.undoStack,
      { values: cloneValues(state.values), notes: cloneNotes(state.notes) },
    ].slice(-MAX_UNDO_HISTORY),
    redoStack: state.redoStack.slice(0, -1),
  };
}

export function isSudokuSolved(state: SudokuState, puzzle: SudokuData): boolean {
  for (let r = 0; r < puzzle.size; r++) {
    for (let c = 0; c < puzzle.size; c++) {
      if (state.values[r][c] === 0) return false;
    }
  }
  return findSudokuConflicts(state.values, puzzle).size === 0;
}

export function computeSudokuProgressPercent(state: SudokuState, puzzle: SudokuData): number {
  let editableTotal = 0;
  let editableFilled = 0;
  for (let r = 0; r < puzzle.size; r++) {
    for (let c = 0; c < puzzle.size; c++) {
      if (!isGivenCell(puzzle, r, c)) {
        editableTotal++;
        if (state.values[r][c] > 0) editableFilled++;
      }
    }
  }
  if (editableTotal === 0) return 100;
  return Math.round((editableFilled / editableTotal) * 100);
}

export function computeRemainingDigitCounts(
  values: number[][],
  puzzle: SudokuData,
): Record<number, number> {
  const counts: Record<number, number> = {};
  for (let d = 1; d <= puzzle.size; d++) counts[d] = puzzle.size;
  for (let r = 0; r < puzzle.size; r++) {
    for (let c = 0; c < puzzle.size; c++) {
      const v = values[r][c];
      if (v >= 1 && v <= puzzle.size) counts[v] = Math.max(0, counts[v] - 1);
    }
  }
  return counts;
}
