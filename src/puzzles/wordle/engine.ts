import type { LetterKeyState, WordleData, WordleEntry } from '../../contracts';

export type WordleTileEval = 'correct' | 'present' | 'absent';

export interface WordleState {
  entryIndex: number;
  guesses: string[];
  evaluations: WordleTileEval[][];
  currentInput: string;
  /** Position -> revealed green letter from Hints (0-indexed) */
  hintedLetters: Record<number, string>;
  hintsUsed: number;
  status: 'playing' | 'won' | 'lost';
}

export type WordleSubmitOutcome =
  | { kind: 'too-short' }
  | { kind: 'invalid-word' }
  | { kind: 'accepted'; rowIndex: number; evaluation: WordleTileEval[]; status: 'playing' | 'won' | 'lost' };

export function getActiveWordleEntry(puzzle: WordleData, entryIndex: number): WordleEntry {
  const safeIdx =
    puzzle.entries.length > 0
      ? ((entryIndex % puzzle.entries.length) + puzzle.entries.length) % puzzle.entries.length
      : 0;
  return puzzle.entries[safeIdx] ?? { word: 'PRINT', definition: 'Ink pressed crisply onto paper.' };
}

export function createInitialWordleState(entryIndex = 0): WordleState {
  return {
    entryIndex,
    guesses: [],
    evaluations: [],
    currentInput: '',
    hintedLetters: {},
    hintsUsed: 0,
    status: 'playing',
  };
}

export function hydrateWordleState(
  puzzle: WordleData,
  saved: WordleState | null | undefined,
): WordleState {
  const base = createInitialWordleState(0);
  if (!saved || !Array.isArray(saved.guesses)) return base;
  const entryIndex =
    typeof saved.entryIndex === 'number' && saved.entryIndex >= 0
      ? saved.entryIndex % Math.max(1, puzzle.entries.length)
      : 0;
  const entry = getActiveWordleEntry(puzzle, entryIndex);
  const target = entry.word.toUpperCase();

  const guesses = saved.guesses
    .filter((g) => typeof g === 'string' && g.length === puzzle.wordLength)
    .slice(0, puzzle.maxGuesses)
    .map((g) => g.toUpperCase());

  const evaluations = guesses.map((g) => evaluateWordleGuess(g, target));
  const won = guesses.some((g) => g === target);
  const lost = !won && guesses.length >= puzzle.maxGuesses;

  return {
    entryIndex,
    guesses,
    evaluations,
    currentInput:
      !won && !lost && typeof saved.currentInput === 'string'
        ? saved.currentInput.toUpperCase().replace(/[^A-Z]/g, '').slice(0, puzzle.wordLength)
        : '',
    hintedLetters:
      saved.hintedLetters && typeof saved.hintedLetters === 'object'
        ? { ...saved.hintedLetters }
        : {},
    hintsUsed: typeof saved.hintsUsed === 'number' ? saved.hintsUsed : 0,
    status: won ? 'won' : lost ? 'lost' : 'playing',
  };
}

/**
 * Exact 2-pass Wordle duplicate-letter evaluation:
 * - Pass 1 allocates exact positional greens ('correct') and decrements remaining target counts.
 * - Pass 2 allocates yellows ('present') left-to-right ONLY while remaining target count > 0.
 * - Any surplus duplicate letters resolve strictly as 'absent'.
 */
export function evaluateWordleGuess(rawGuess: string, rawTarget: string): WordleTileEval[] {
  const guess = rawGuess.toUpperCase();
  const target = rawTarget.toUpperCase();
  const len = target.length;
  const result: WordleTileEval[] = Array<WordleTileEval>(len).fill('absent');
  const remaining: Record<string, number> = {};

  // Pass 1: Exact matches
  for (let i = 0; i < len; i++) {
    if (guess[i] === target[i]) {
      result[i] = 'correct';
    } else {
      const ch = target[i];
      remaining[ch] = (remaining[ch] ?? 0) + 1;
    }
  }

  // Pass 2: Misplaced letters bounded by remaining counts
  for (let i = 0; i < len; i++) {
    if (result[i] === 'correct') continue;
    const ch = guess[i];
    if ((remaining[ch] ?? 0) > 0) {
      result[i] = 'present';
      remaining[ch] -= 1;
    }
  }

  return result;
}

export function isWordleGuessAllowed(rawGuess: string, puzzle: WordleData): boolean {
  const guess = rawGuess.trim().toUpperCase();
  if (guess.length !== puzzle.wordLength) return false;
  if (puzzle.entries.some((e) => e.word.toUpperCase() === guess)) return true;
  return puzzle.allowedGuesses.some((w) => w.toUpperCase() === guess);
}

export function appendWordleChar(
  state: WordleState,
  puzzle: WordleData,
  rawChar: string,
): WordleState {
  if (state.status !== 'playing') return state;
  const ch = rawChar.trim().toUpperCase();
  if (!/^[A-Z]$/.test(ch)) return state;
  if (state.currentInput.length >= puzzle.wordLength) return state;
  return { ...state, currentInput: state.currentInput + ch };
}

export function backspaceWordle(state: WordleState, clearWord = false): WordleState {
  if (state.status !== 'playing') return state;
  if (state.currentInput.length === 0) return state;
  return {
    ...state,
    currentInput: clearWord ? '' : state.currentInput.slice(0, -1),
  };
}

export function submitWordleGuess(
  state: WordleState,
  puzzle: WordleData,
): { state: WordleState; outcome: WordleSubmitOutcome } {
  if (state.status !== 'playing') {
    return { state, outcome: { kind: 'too-short' } };
  }
  if (state.currentInput.length < puzzle.wordLength) {
    return { state, outcome: { kind: 'too-short' } };
  }
  const guess = state.currentInput.toUpperCase();
  if (!isWordleGuessAllowed(guess, puzzle)) {
    return { state, outcome: { kind: 'invalid-word' } };
  }

  const target = getActiveWordleEntry(puzzle, state.entryIndex).word.toUpperCase();
  const evaluation = evaluateWordleGuess(guess, target);
  const nextGuesses = [...state.guesses, guess];
  const nextEvaluations = [...state.evaluations, evaluation];
  const rowIndex = nextGuesses.length - 1;

  const won = evaluation.every((e) => e === 'correct');
  const lost = !won && nextGuesses.length >= puzzle.maxGuesses;
  const nextStatus: WordleState['status'] = won ? 'won' : lost ? 'lost' : 'playing';

  return {
    state: {
      ...state,
      guesses: nextGuesses,
      evaluations: nextEvaluations,
      currentInput: '',
      status: nextStatus,
    },
    outcome: {
      kind: 'accepted',
      rowIndex,
      evaluation,
      status: nextStatus,
    },
  };
}

/**
 * Reveals one unfound green letter position (never repeating already-green or already-hinted indices).
 */
export function applyWordleHint(
  state: WordleState,
  puzzle: WordleData,
): { state: WordleState; revealedPosition: number | null; revealedLetter: string | null } {
  if (state.status !== 'playing') {
    return { state, revealedPosition: null, revealedLetter: null };
  }
  const target = getActiveWordleEntry(puzzle, state.entryIndex).word.toUpperCase();

  const alreadyGreen = new Set<number>();
  for (const ev of state.evaluations) {
    ev.forEach((cell, idx) => {
      if (cell === 'correct') alreadyGreen.add(idx);
    });
  }
  for (const key of Object.keys(state.hintedLetters)) {
    alreadyGreen.add(Number(key));
  }

  let chosenIdx: number | null = null;
  for (let i = 0; i < target.length; i++) {
    if (!alreadyGreen.has(i)) {
      chosenIdx = i;
      break;
    }
  }
  if (chosenIdx === null) {
    return { state, revealedPosition: null, revealedLetter: null };
  }

  const letter = target[chosenIdx];
  return {
    state: {
      ...state,
      hintedLetters: { ...state.hintedLetters, [chosenIdx]: letter },
      hintsUsed: state.hintsUsed + 1,
    },
    revealedPosition: chosenIdx,
    revealedLetter: letter,
  };
}

const KEY_PRIORITY: Record<LetterKeyState, number> = {
  default: 0,
  used: 0,
  absent: 1,
  present: 2,
  correct: 3,
};

/**
 * Computes monotonic PaperKeyboard keyStates strictly from revealed rows (correct > present > absent).
 * Passing `revealedRowCount` guarantees keyboard keys never spoil tile #5 before its flip finishes.
 */
export function computeWordleKeyboardStates(
  state: WordleState,
  revealedRowCount: number = state.guesses.length,
): Record<string, LetterKeyState> {
  const keyStates: Record<string, LetterKeyState> = {};
  const count = Math.min(revealedRowCount, state.guesses.length, state.evaluations.length);

  for (let r = 0; r < count; r++) {
    const guess = state.guesses[r];
    const evalRow = state.evaluations[r];
    for (let i = 0; i < guess.length; i++) {
      const ch = guess[i];
      const nextState: LetterKeyState = evalRow[i];
      const prev = keyStates[ch] ?? 'default';
      if (KEY_PRIORITY[nextState] > KEY_PRIORITY[prev]) {
        keyStates[ch] = nextState;
      }
    }
  }

  // Also reflect hinted green letters on keyboard cleanly
  for (const letter of Object.values(state.hintedLetters)) {
    keyStates[letter] = 'correct';
  }

  return keyStates;
}

export interface WordleTileA11y {
  glyph: '✓' | '◆' | '×';
  ariaLabel: string;
}

/**
 * Colorblind-safe engraved corner indicator & screen-reader description for evaluated tiles (EXT-04).
 */
export function getWordleTileAccessibility(letter: string, evalState: WordleTileEval): WordleTileA11y {
  const ch = letter.toUpperCase();
  if (evalState === 'correct') {
    return { glyph: '✓', ariaLabel: `${ch}, correct spot` };
  }
  if (evalState === 'present') {
    return { glyph: '◆', ariaLabel: `${ch}, in word wrong spot` };
  }
  return { glyph: '×', ariaLabel: `${ch}, not in word` };
}

export function computeWordleProgress(state: WordleState, puzzle: WordleData): number {
  if (state.status === 'won') return 100;
  // EXT-03: Losing in 6 guesses must NEVER report 100% progress!
  if (state.status === 'lost') return 0;
  return Math.min(85, Math.round((state.guesses.length / Math.max(1, puzzle.maxGuesses)) * 85));
}
