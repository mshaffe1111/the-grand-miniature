import type { SumTwinBoard } from '../shared/types';

export interface SumTwinUndoEntry {
  topLetters: string[];
  editedCol: number;
}

export interface SumTwinState {
  boardId: string;
  topLetters: string[];
  undoStack: SumTwinUndoEntry[];
  /** Exact column index reverted by the most recent Undo so UI snaps cursor & ruler straight back! */
  lastUndoneCol?: number | null;
}

export interface SumTwinEvaluation {
  topLetters: string[];
  bottomLetters: string[];
  topWord: string;
  bottomWord: string;
  filledCount: number;
  allFilled: boolean;
  isDuplicate: boolean;
  topValid: boolean;
  bottomValid: boolean;
  isSolved: boolean;
  isInvalidOrDuplicate: boolean;
}

export function letterToAlphabetValue(ch: string): number {
  if (!ch || ch.length !== 1) return 0;
  const code = ch.toUpperCase().charCodeAt(0) - 64;
  return code >= 1 && code <= 26 ? code : 0;
}

export function alphabetValueToLetter(val: number): string {
  if (!Number.isInteger(val) || val < 1 || val > 26) return '';
  return String.fromCharCode(64 + val);
}

export function getSumTwinValidTopRange(columnSum: number): { min: number; max: number } {
  return {
    min: Math.max(1, columnSum - 26),
    max: Math.min(26, columnSum - 1),
  };
}

export function isTopLetterLegalForColumn(letter: string, columnSum: number): boolean {
  const val = letterToAlphabetValue(letter);
  if (val === 0) return false;
  const comp = columnSum - val;
  return comp >= 1 && comp <= 26;
}

export function computeComplementLetter(topLetter: string, columnSum: number): string {
  const val = letterToAlphabetValue(topLetter);
  if (val === 0) return '';
  return alphabetValueToLetter(columnSum - val);
}

export function createInitialSumTwinState(board: SumTwinBoard): SumTwinState {
  return {
    boardId: board.id,
    topLetters: Array.from({ length: board.wordLength }, () => ''),
    undoStack: [],
    lastUndoneCol: null,
  };
}

export function setSumTwinTopLetter(
  state: SumTwinState,
  board: SumTwinBoard,
  colIndex: number,
  letter: string,
): { accepted: boolean; state: SumTwinState; reason?: 'out-of-bounds' | 'impossible-letter' } {
  if (colIndex < 0 || colIndex >= board.wordLength) {
    return { accepted: false, state, reason: 'out-of-bounds' };
  }
  const normalized = letter.trim().toUpperCase().slice(0, 1);
  if (normalized !== '' && !isTopLetterLegalForColumn(normalized, board.columnSums[colIndex])) {
    return { accepted: false, state, reason: 'impossible-letter' };
  }
  if (state.topLetters[colIndex] === normalized) {
    return { accepted: true, state };
  }
  const next = state.topLetters.slice();
  next[colIndex] = normalized;
  return {
    accepted: true,
    state: {
      boardId: state.boardId,
      topLetters: next,
      undoStack: [...state.undoStack, { topLetters: state.topLetters.slice(), editedCol: colIndex }],
      lastUndoneCol: null,
    },
  };
}

/**
 * Reverts the last column edit AND sets `lastUndoneCol` to the exact column `i` reverted
 * so `SumTwinBookView` snaps `activeCol = i`, immediately updating the A1..Z26 brass ruler
 * and auto-dimmed paper keyboard for Column `i` with zero extra taps!
 */
export function undoSumTwin(state: SumTwinState): SumTwinState {
  if (state.undoStack.length === 0) return state;
  const entry = state.undoStack[state.undoStack.length - 1];
  return {
    boardId: state.boardId,
    topLetters: entry.topLetters.slice(),
    undoStack: state.undoStack.slice(0, -1),
    lastUndoneCol: entry.editedCol,
  };
}

export function resetSumTwin(board: SumTwinBoard): SumTwinState {
  return createInitialSumTwinState(board);
}

export function evaluateSumTwin(
  state: SumTwinState,
  board: SumTwinBoard,
  lexicon: ReadonlySet<string>,
): SumTwinEvaluation {
  const topLetters = state.topLetters.slice(0, board.wordLength);
  while (topLetters.length < board.wordLength) topLetters.push('');
  const bottomLetters = topLetters.map((ch, idx) =>
    ch ? computeComplementLetter(ch, board.columnSums[idx]) : '',
  );
  const filledCount = topLetters.filter((ch) => ch.length === 1).length;
  const allFilled =
    filledCount === board.wordLength && bottomLetters.every((ch) => ch.length === 1);
  const topWord = topLetters.join('');
  const bottomWord = bottomLetters.join('');
  const isDuplicate = allFilled && topWord === bottomWord;
  const topValid = allFilled && lexicon.has(topWord);
  const bottomValid = allFilled && lexicon.has(bottomWord);
  const isSolved = allFilled && !isDuplicate && topValid && bottomValid;
  const isInvalidOrDuplicate = allFilled && !isSolved;
  return {
    topLetters,
    bottomLetters,
    topWord,
    bottomWord,
    filledCount,
    allFilled,
    isDuplicate,
    topValid,
    bottomValid,
    isSolved,
    isInvalidOrDuplicate,
  };
}
