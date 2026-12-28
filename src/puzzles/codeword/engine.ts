import type { CodewordData, LetterKeyState } from '../../contracts';

export interface CodewordState {
  /** codeNumber (1..26) -> player assigned uppercase letter ('A'..'Z') */
  assignments: Record<number, string>;
  /** Code numbers revealed via starterLetters or Hints (protected from overwrite/clear) */
  lockedCodes: number[];
  activeCode: number | null;
  activeCell: { row: number; col: number } | null;
  hintsUsed: number;
  undoStack: Record<number, string>[];
  redoStack: Record<number, string>[];
}

const MAX_UNDO_HISTORY = 80;

export function isCodewordBlack(puzzle: CodewordData, row: number, col: number): boolean {
  if (row < 0 || row >= puzzle.rows || col < 0 || col >= puzzle.cols) return true;
  return puzzle.solutionGrid[row]?.[col] === '#';
}

export function getCodeGrid(puzzle: CodewordData): (number | null)[][] {
  return Array.from({ length: puzzle.rows }, (_, r) =>
    Array.from({ length: puzzle.cols }, (_, c) => {
      if (isCodewordBlack(puzzle, r, c)) return null;
      const letter = puzzle.solutionGrid[r][c].toUpperCase();
      return puzzle.letterToCode[letter] ?? null;
    }),
  );
}

export function buildCodeToLetterTruth(puzzle: CodewordData): Record<number, string> {
  const inverse: Record<number, string> = {};
  for (const [letter, code] of Object.entries(puzzle.letterToCode)) {
    if (/^[A-Z]$/i.test(letter) && typeof code === 'number') {
      inverse[code] = letter.toUpperCase();
    }
  }
  return inverse;
}

export function getPresentCodesSorted(puzzle: CodewordData): number[] {
  const present = new Set<number>();
  const codeGrid = getCodeGrid(puzzle);
  for (const row of codeGrid) {
    for (const code of row) {
      if (code !== null) present.add(code);
    }
  }
  return Array.from(present).sort((a, b) => a - b);
}

export function findFirstCellForCode(
  puzzle: CodewordData,
  targetCode: number,
): { row: number; col: number } | null {
  const codeGrid = getCodeGrid(puzzle);
  for (let r = 0; r < puzzle.rows; r++) {
    for (let c = 0; c < puzzle.cols; c++) {
      if (codeGrid[r][c] === targetCode) return { row: r, col: c };
    }
  }
  return null;
}

export function createInitialCodewordState(puzzle: CodewordData): CodewordState {
  const presentCodes = getPresentCodesSorted(puzzle);
  const presentSet = new Set(presentCodes);
  const assignments: Record<number, string> = {};
  const lockedCodes: number[] = [];

  for (const raw of puzzle.starterLetters) {
    const letter = raw.trim().toUpperCase();
    const code = puzzle.letterToCode[letter];
    if (typeof code === 'number' && presentSet.has(code)) {
      assignments[code] = letter;
      if (!lockedCodes.includes(code)) lockedCodes.push(code);
    }
  }

  const firstOpenCode = presentCodes.find((c) => !lockedCodes.includes(c)) ?? presentCodes[0] ?? null;
  const activeCell = firstOpenCode !== null ? findFirstCellForCode(puzzle, firstOpenCode) : null;

  return {
    assignments,
    lockedCodes,
    activeCode: firstOpenCode,
    activeCell,
    hintsUsed: 0,
    undoStack: [],
    redoStack: [],
  };
}

export function hydrateCodewordState(
  puzzle: CodewordData,
  saved: CodewordState | null | undefined,
): CodewordState {
  const base = createInitialCodewordState(puzzle);
  if (!saved || typeof saved.assignments !== 'object' || saved.assignments === null) return base;

  const presentCodes = getPresentCodesSorted(puzzle);
  const presentSet = new Set(presentCodes);

  const assignments: Record<number, string> = { ...base.assignments };
  for (const [k, v] of Object.entries(saved.assignments)) {
    const code = Number(k);
    const letter = typeof v === 'string' ? v.trim().toUpperCase() : '';
    if (presentSet.has(code) && /^[A-Z]$/.test(letter) && !base.lockedCodes.includes(code)) {
      assignments[code] = letter;
    }
  }

  const lockedCodes = Array.from(
    new Set([
      ...base.lockedCodes,
      ...(Array.isArray(saved.lockedCodes)
        ? saved.lockedCodes.filter((c) => typeof c === 'number' && presentSet.has(c))
        : []),
    ]),
  );

  const activeCode =
    typeof saved.activeCode === 'number' && presentSet.has(saved.activeCode)
      ? saved.activeCode
      : presentCodes.find((c) => !assignments[c]) ?? base.activeCode;

  const activeCell =
    saved.activeCell &&
    !isCodewordBlack(puzzle, saved.activeCell.row, saved.activeCell.col)
      ? saved.activeCell
      : activeCode !== null
        ? findFirstCellForCode(puzzle, activeCode)
        : null;

  return {
    assignments,
    lockedCodes,
    activeCode,
    activeCell,
    hintsUsed: typeof saved.hintsUsed === 'number' ? saved.hintsUsed : 0,
    undoStack: Array.isArray(saved.undoStack) ? saved.undoStack.slice(-MAX_UNDO_HISTORY) : [],
    redoStack: Array.isArray(saved.redoStack) ? saved.redoStack.slice(-MAX_UNDO_HISTORY) : [],
  };
}

/**
 * Flags decoded letters assigned to >= 2 distinct code numbers (soft Vermilion duplicate conflict cue).
 */
export function findDuplicateCodewordLetters(assignments: Record<number, string>): Set<string> {
  const counts: Record<string, number> = {};
  for (const letter of Object.values(assignments)) {
    if (/^[A-Z]$/.test(letter)) counts[letter] = (counts[letter] ?? 0) + 1;
  }
  const dupes = new Set<string>();
  for (const [letter, count] of Object.entries(counts)) {
    if (count > 1) dupes.add(letter);
  }
  return dupes;
}

export function selectCodewordCell(
  state: CodewordState,
  puzzle: CodewordData,
  row: number,
  col: number,
): CodewordState {
  if (isCodewordBlack(puzzle, row, col)) return state;
  const code = getCodeGrid(puzzle)[row][col];
  if (code === null) return state;
  return {
    ...state,
    activeCode: code,
    activeCell: { row, col },
  };
}

export function selectCodewordCode(
  state: CodewordState,
  puzzle: CodewordData,
  code: number,
): CodewordState {
  const present = getPresentCodesSorted(puzzle);
  if (!present.includes(code)) return state;
  return {
    ...state,
    activeCode: code,
    activeCell: findFirstCellForCode(puzzle, code),
  };
}

function findNextOpenCode(
  presentCodes: number[],
  assignments: Record<number, string>,
  lockedCodes: number[],
  currentCode: number | null,
): number | null {
  if (presentCodes.length === 0) return null;
  const idx = currentCode !== null ? presentCodes.indexOf(currentCode) : -1;
  for (let offset = 1; offset <= presentCodes.length; offset++) {
    const candidate = presentCodes[(idx + offset) % presentCodes.length];
    if (!assignments[candidate] && !lockedCodes.includes(candidate)) return candidate;
  }
  for (let offset = 1; offset <= presentCodes.length; offset++) {
    const candidate = presentCodes[(idx + offset) % presentCodes.length];
    if (!lockedCodes.includes(candidate)) return candidate;
  }
  return currentCode;
}

/**
 * Typing a letter assigns it to activeCode — filling EVERY cell sharing that code number simultaneously!
 */
export function assignCodewordLetter(
  state: CodewordState,
  puzzle: CodewordData,
  rawChar: string,
): CodewordState {
  const code = state.activeCode;
  if (code === null || state.lockedCodes.includes(code)) return state;
  const letter = rawChar.trim().toUpperCase();
  if (!/^[A-Z]$/.test(letter)) return state;

  const presentCodes = getPresentCodesSorted(puzzle);
  const nextAssignments = { ...state.assignments, [code]: letter };
  const nextCode = findNextOpenCode(presentCodes, nextAssignments, state.lockedCodes, code);
  const nextCell = nextCode !== null ? findFirstCellForCode(puzzle, nextCode) : state.activeCell;

  return {
    ...state,
    assignments: nextAssignments,
    activeCode: nextCode,
    activeCell: nextCell,
    undoStack: [...state.undoStack, { ...state.assignments }].slice(-MAX_UNDO_HISTORY),
    redoStack: [],
  };
}

export function clearActiveCodewordCode(
  state: CodewordState,
  puzzle: CodewordData,
): CodewordState {
  const code = state.activeCode;
  if (code === null || state.lockedCodes.includes(code)) return state;

  if (state.assignments[code]) {
    const nextAssignments = { ...state.assignments };
    delete nextAssignments[code];
    return {
      ...state,
      assignments: nextAssignments,
      undoStack: [...state.undoStack, { ...state.assignments }].slice(-MAX_UNDO_HISTORY),
      redoStack: [],
    };
  }

  // Step backward to previous unlocked code number if already blank
  const presentCodes = getPresentCodesSorted(puzzle);
  const idx = presentCodes.indexOf(code);
  for (let offset = 1; offset <= presentCodes.length; offset++) {
    const prev = presentCodes[(idx - offset + presentCodes.length) % presentCodes.length];
    if (!state.lockedCodes.includes(prev)) {
      return {
        ...state,
        activeCode: prev,
        activeCell: findFirstCellForCode(puzzle, prev),
      };
    }
  }
  return state;
}

/**
 * Locks one uncracked code number across the entire grid (preferring activeCode if uncracked).
 */
export function applyCodewordHint(
  state: CodewordState,
  puzzle: CodewordData,
): { state: CodewordState; revealedCode: number | null; revealedLetter: string | null } {
  const truth = buildCodeToLetterTruth(puzzle);
  const presentCodes = getPresentCodesSorted(puzzle);

  const isUncracked = (code: number) =>
    !state.lockedCodes.includes(code) && state.assignments[code] !== truth[code];

  const chosen =
    (state.activeCode !== null && isUncracked(state.activeCode)
      ? state.activeCode
      : presentCodes.find(isUncracked)) ?? null;

  if (chosen === null || !truth[chosen]) {
    return { state, revealedCode: null, revealedLetter: null };
  }

  const letter = truth[chosen];
  const nextAssignments = { ...state.assignments, [chosen]: letter };
  const nextLocked = [...state.lockedCodes, chosen];
  const nextCode = findNextOpenCode(presentCodes, nextAssignments, nextLocked, chosen);

  return {
    state: {
      ...state,
      assignments: nextAssignments,
      lockedCodes: nextLocked,
      activeCode: nextCode,
      activeCell: nextCode !== null ? findFirstCellForCode(puzzle, nextCode) : state.activeCell,
      hintsUsed: state.hintsUsed + 1,
      undoStack: [...state.undoStack, { ...state.assignments }].slice(-MAX_UNDO_HISTORY),
      redoStack: [],
    },
    revealedCode: chosen,
    revealedLetter: letter,
  };
}

export function undoCodeword(state: CodewordState): CodewordState {
  if (state.undoStack.length === 0) return state;
  const prev = state.undoStack[state.undoStack.length - 1];
  return {
    ...state,
    assignments: { ...prev },
    undoStack: state.undoStack.slice(0, -1),
    redoStack: [...state.redoStack, { ...state.assignments }].slice(-MAX_UNDO_HISTORY),
  };
}

export function redoCodeword(state: CodewordState): CodewordState {
  if (state.redoStack.length === 0) return state;
  const next = state.redoStack[state.redoStack.length - 1];
  return {
    ...state,
    assignments: { ...next },
    undoStack: [...state.undoStack, { ...state.assignments }].slice(-MAX_UNDO_HISTORY),
    redoStack: state.redoStack.slice(0, -1),
  };
}

export function isCodewordSolved(state: CodewordState, puzzle: CodewordData): boolean {
  const truth = buildCodeToLetterTruth(puzzle);
  const presentCodes = getPresentCodesSorted(puzzle);
  if (presentCodes.length === 0) return false;
  return presentCodes.every((code) => state.assignments[code] === truth[code]);
}

export function computeCodewordProgressPercent(
  state: CodewordState,
  puzzle: CodewordData,
): number {
  const presentCodes = getPresentCodesSorted(puzzle);
  if (presentCodes.length === 0) return 0;
  if (isCodewordSolved(state, puzzle)) return 100;
  // Count distinct assigned letters so duplicate-letter mistakes NEVER credit bogus progress
  const uniqueAssigned = new Set<string>();
  for (const c of presentCodes) {
    const ch = state.assignments[c];
    if (ch) uniqueAssigned.add(ch);
  }
  return Math.min(95, Math.round((uniqueAssigned.size / presentCodes.length) * 100));
}

export function computeCodewordKeyboardStates(
  state: CodewordState,
): Record<string, LetterKeyState> {
  const keyStates: Record<string, LetterKeyState> = {};
  const dupes = findDuplicateCodewordLetters(state.assignments);

  for (const [codeStr, letter] of Object.entries(state.assignments)) {
    const code = Number(codeStr);
    if (state.lockedCodes.includes(code)) {
      keyStates[letter] = 'correct';
    } else if (dupes.has(letter)) {
      keyStates[letter] = 'present';
    } else if (!keyStates[letter]) {
      keyStates[letter] = 'used';
    }
  }
  return keyStates;
}
