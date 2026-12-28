import type { WordLadderData, WordLadderRung } from '../../contracts';

export interface WordLadderState {
  solvedRungs: string[];
  currentInput: string;
  /** Position -> hinted letter on the currently active rung */
  hintedPositions: Record<number, string>;
  hintsUsed: number;
  undoStack: string[][];
  redoStack: string[][];
}

export type WordLadderSubmitOutcome =
  | { kind: 'too-short' }
  | { kind: 'not-one-letter-change'; prevWord: string }
  | { kind: 'invalid-word' }
  | { kind: 'wrong-clue-word' }
  | { kind: 'accepted'; rungIndex: number; changedIndex: number; isNowSolved: boolean };

const MAX_UNDO_HISTORY = 40;

/**
 * Returns the editable intermediate rungs between locked startWord (top) and locked endWord (bottom).
 * Supports both schemas where puzzle.rungs includes endWord at the tail OR omits it.
 */
export function getEditableRungs(puzzle: WordLadderData): WordLadderRung[] {
  const endUpper = puzzle.endWord.trim().toUpperCase();
  if (
    puzzle.rungs.length > 0 &&
    puzzle.rungs[puzzle.rungs.length - 1].word.trim().toUpperCase() === endUpper
  ) {
    return puzzle.rungs.slice(0, -1);
  }
  return puzzle.rungs;
}

export function getWordLength(puzzle: WordLadderData): number {
  return puzzle.startWord.trim().length;
}

export function hammingDistance(a: string, b: string): number {
  const ua = a.toUpperCase();
  const ub = b.toUpperCase();
  if (ua.length !== ub.length) return Math.max(ua.length, ub.length);
  let diff = 0;
  for (let i = 0; i < ua.length; i++) {
    if (ua[i] !== ub[i]) diff++;
  }
  return diff;
}

/** Returns exact index (0..len-1) of the single changed letter between two adjacent ladder words */
export function findChangedLetterIndex(prevWord: string, nextWord: string): number | null {
  const a = prevWord.toUpperCase();
  const b = nextWord.toUpperCase();
  if (a.length !== b.length) return null;
  let changedIdx: number | null = null;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) {
      if (changedIdx !== null) return null;
      changedIdx = i;
    }
  }
  return changedIdx;
}

export function createInitialWordLadderState(): WordLadderState {
  return {
    solvedRungs: [],
    currentInput: '',
    hintedPositions: {},
    hintsUsed: 0,
    undoStack: [],
    redoStack: [],
  };
}

export function hydrateWordLadderState(
  puzzle: WordLadderData,
  saved: WordLadderState | null | undefined,
): WordLadderState {
  const base = createInitialWordLadderState();
  if (!saved || !Array.isArray(saved.solvedRungs)) return base;
  const editable = getEditableRungs(puzzle);
  const wordLen = getWordLength(puzzle);
  const solvedRungs = saved.solvedRungs
    .filter((w) => typeof w === 'string' && w.trim().length === wordLen)
    .slice(0, editable.length)
    .map((w) => w.trim().toUpperCase());

  return {
    solvedRungs,
    currentInput:
      typeof saved.currentInput === 'string'
        ? saved.currentInput.toUpperCase().replace(/[^A-Z]/g, '').slice(0, wordLen)
        : '',
    hintedPositions:
      saved.hintedPositions && typeof saved.hintedPositions === 'object'
        ? { ...saved.hintedPositions }
        : {},
    hintsUsed: typeof saved.hintsUsed === 'number' ? saved.hintsUsed : 0,
    undoStack: Array.isArray(saved.undoStack) ? saved.undoStack.slice(-MAX_UNDO_HISTORY) : [],
    redoStack: Array.isArray(saved.redoStack) ? saved.redoStack.slice(-MAX_UNDO_HISTORY) : [],
  };
}

export function isWordLadderSolved(state: WordLadderState, puzzle: WordLadderData): boolean {
  const editable = getEditableRungs(puzzle);
  if (editable.length === 0) return hammingDistance(puzzle.startWord, puzzle.endWord) === 1;
  if (state.solvedRungs.length < editable.length) return false;
  const lastSolved = state.solvedRungs[editable.length - 1];
  return hammingDistance(lastSolved, puzzle.endWord) === 1;
}

export function getPreviousRungWord(state: WordLadderState, puzzle: WordLadderData): string {
  if (state.solvedRungs.length === 0) return puzzle.startWord.toUpperCase();
  return state.solvedRungs[state.solvedRungs.length - 1].toUpperCase();
}

export function appendWordLadderChar(
  state: WordLadderState,
  puzzle: WordLadderData,
  rawChar: string,
): WordLadderState {
  if (isWordLadderSolved(state, puzzle)) return state;
  const ch = rawChar.trim().toUpperCase();
  if (!/^[A-Z]$/.test(ch)) return state;
  const wordLen = getWordLength(puzzle);
  if (state.currentInput.length >= wordLen) return state;
  return { ...state, currentInput: state.currentInput + ch };
}

export function backspaceWordLadder(state: WordLadderState, clearWord = false): WordLadderState {
  if (state.currentInput.length === 0) return state;
  return {
    ...state,
    currentInput: clearWord ? '' : state.currentInput.slice(0, -1),
  };
}

export function isAllowedLadderWord(word: string, puzzle: WordLadderData): boolean {
  const upper = word.toUpperCase();
  if (upper === puzzle.startWord.toUpperCase() || upper === puzzle.endWord.toUpperCase()) {
    return true;
  }
  if (puzzle.rungs.some((r) => r.word.toUpperCase() === upper)) return true;
  return puzzle.allowedWords.some((w) => w.toUpperCase() === upper);
}

export function submitWordLadderRung(
  state: WordLadderState,
  puzzle: WordLadderData,
): { state: WordLadderState; outcome: WordLadderSubmitOutcome } {
  const editable = getEditableRungs(puzzle);
  const activeIdx = state.solvedRungs.length;
  if (activeIdx >= editable.length) {
    return { state, outcome: { kind: 'too-short' } };
  }

  const wordLen = getWordLength(puzzle);
  const guess = state.currentInput.trim().toUpperCase();
  if (guess.length < wordLen) {
    return { state, outcome: { kind: 'too-short' } };
  }

  const prevWord = getPreviousRungWord(state, puzzle);
  const changedIdx = findChangedLetterIndex(prevWord, guess);
  if (changedIdx === null) {
    return { state, outcome: { kind: 'not-one-letter-change', prevWord } };
  }

  if (!isAllowedLadderWord(guess, puzzle)) {
    return { state, outcome: { kind: 'invalid-word' } };
  }

  const activeRung = editable[activeIdx];
  const expectedWord = activeRung.word.toUpperCase();
  const isFinalEditable = activeIdx === editable.length - 1;

  // Match canonical rung clue answer (or allow valid alternate bridge on final rung if 1 letter from endWord and no clue mismatch)
  const matchesTarget =
    guess === expectedWord ||
    (!activeRung.clue && (!isFinalEditable || hammingDistance(guess, puzzle.endWord) === 1));

  if (!matchesTarget) {
    return { state, outcome: { kind: 'wrong-clue-word' } };
  }

  const nextSolved = [...state.solvedRungs, guess];
  const nextState: WordLadderState = {
    ...state,
    solvedRungs: nextSolved,
    currentInput: '',
    hintedPositions: {},
    undoStack: [...state.undoStack, [...state.solvedRungs]].slice(-MAX_UNDO_HISTORY),
    redoStack: [],
  };

  return {
    state: nextState,
    outcome: {
      kind: 'accepted',
      rungIndex: activeIdx,
      changedIndex: changedIdx,
      isNowSolved: isWordLadderSolved(nextState, puzzle),
    },
  };
}

/**
 * Hint: 1st tap reveals the exact single changed letter on the active rung;
 * 2nd tap completes the active rung cleanly!
 */
export function applyWordLadderHint(
  state: WordLadderState,
  puzzle: WordLadderData,
): { state: WordLadderState; message: string | null } {
  const editable = getEditableRungs(puzzle);
  const activeIdx = state.solvedRungs.length;
  if (activeIdx >= editable.length) return { state, message: null };

  const prevWord = getPreviousRungWord(state, puzzle);
  const targetWord = editable[activeIdx].word.toUpperCase();
  const changedIdx = findChangedLetterIndex(prevWord, targetWord);

  if (changedIdx !== null && !state.hintedPositions[changedIdx]) {
    return {
      state: {
        ...state,
        hintedPositions: { ...state.hintedPositions, [changedIdx]: targetWord[changedIdx] },
        hintsUsed: state.hintsUsed + 1,
      },
      message: `Swap letter #${changedIdx + 1} to "${targetWord[changedIdx]}".`,
    };
  }

  // Second hint completes the rung directly
  const nextSolved = [...state.solvedRungs, targetWord];
  return {
    state: {
      ...state,
      solvedRungs: nextSolved,
      currentInput: '',
      hintedPositions: {},
      hintsUsed: state.hintsUsed + 1,
      undoStack: [...state.undoStack, [...state.solvedRungs]].slice(-MAX_UNDO_HISTORY),
      redoStack: [],
    },
    message: `Revealed rung "${targetWord}".`,
  };
}

export function undoWordLadder(state: WordLadderState): WordLadderState {
  if (state.undoStack.length === 0) return state;
  const prev = state.undoStack[state.undoStack.length - 1];
  return {
    ...state,
    solvedRungs: [...prev],
    currentInput: '',
    hintedPositions: {},
    undoStack: state.undoStack.slice(0, -1),
    redoStack: [...state.redoStack, [...state.solvedRungs]].slice(-MAX_UNDO_HISTORY),
  };
}

export function redoWordLadder(state: WordLadderState): WordLadderState {
  if (state.redoStack.length === 0) return state;
  const next = state.redoStack[state.redoStack.length - 1];
  return {
    ...state,
    solvedRungs: [...next],
    currentInput: '',
    hintedPositions: {},
    undoStack: [...state.undoStack, [...state.solvedRungs]].slice(-MAX_UNDO_HISTORY),
    redoStack: state.redoStack.slice(0, -1),
  };
}

export function computeWordLadderProgressPercent(
  state: WordLadderState,
  puzzle: WordLadderData,
): number {
  const editable = getEditableRungs(puzzle);
  if (editable.length === 0) return 100;
  return Math.min(100, Math.round((state.solvedRungs.length / editable.length) * 100));
}
