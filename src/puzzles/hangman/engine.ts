import type { HangmanData, HangmanEntry, LetterKeyState } from '../../contracts';

export interface HangmanState {
  entryIndex: number;
  guessedLetters: string[];
  wrongGuesses: number;
  status: 'playing' | 'won' | 'lost';
  hintRevealed: boolean;
  hintsUsed: number;
  completedEntryIds: string[];
}

export type HangmanGuessOutcome =
  | { kind: 'ignored' }
  | { kind: 'duplicate'; letter: string }
  | { kind: 'hit'; letter: string; occurrences: number; status: 'playing' | 'won' }
  | { kind: 'miss'; letter: string; wrongGuesses: number; status: 'playing' | 'lost' };

export function normalizeHangmanLetter(raw: string): string | null {
  const ch = raw.trim().toUpperCase();
  return /^[A-Z]$/.test(ch) ? ch : null;
}

export function getActiveHangmanEntry(puzzle: HangmanData, entryIndex: number): HangmanEntry {
  const count = puzzle.entries.length;
  if (count === 0) {
    return {
      id: 'fallback',
      phrase: 'THE GRAND MINIATURE',
      category: 'PUZZLE',
      hint: 'Classic pocket book',
      flavorNote: 'Ready for ink and pencil.',
    };
  }
  const safe = ((entryIndex % count) + count) % count;
  return puzzle.entries[safe];
}

export function extractPhraseLetters(phrase: string): Set<string> {
  const letters = new Set<string>();
  for (const ch of phrase.toUpperCase()) {
    if (/^[A-Z]$/.test(ch)) letters.add(ch);
  }
  return letters;
}

/**
 * Splits a phrase into unbreakable words so mobile 360px layouts NEVER break a single word across two lines.
 */
export function tokenizePhraseWords(phrase: string): string[] {
  return phrase
    .trim()
    .toUpperCase()
    .split(/\s+/)
    .filter((w) => w.length > 0);
}

export function createInitialHangmanState(
  entryIndex = 0,
  completedEntryIds: string[] = [],
  hintsUsed = 0,
): HangmanState {
  return {
    entryIndex,
    guessedLetters: [],
    wrongGuesses: 0,
    status: 'playing',
    hintRevealed: false,
    hintsUsed,
    completedEntryIds: [...completedEntryIds],
  };
}

export function hydrateHangmanState(
  puzzle: HangmanData,
  saved: HangmanState | null | undefined,
): HangmanState {
  const base = createInitialHangmanState(0);
  if (!saved || !Array.isArray(saved.guessedLetters)) return base;

  const entryIndex =
    typeof saved.entryIndex === 'number' && saved.entryIndex >= 0
      ? saved.entryIndex % Math.max(1, puzzle.entries.length)
      : 0;
  const entry = getActiveHangmanEntry(puzzle, entryIndex);
  const targetLetters = extractPhraseLetters(entry.phrase);

  const guessedLetters: string[] = [];
  const seen = new Set<string>();
  let wrongGuesses = 0;
  for (const raw of saved.guessedLetters) {
    if (typeof raw !== 'string') continue;
    const ch = normalizeHangmanLetter(raw);
    if (!ch || seen.has(ch)) continue;
    seen.add(ch);
    guessedLetters.push(ch);
    if (!targetLetters.has(ch)) wrongGuesses++;
  }

  const savedWrong =
    typeof saved.wrongGuesses === 'number' && saved.wrongGuesses > 0 ? saved.wrongGuesses : 0;
  const clampedWrong = Math.min(puzzle.maxWrongGuesses, Math.max(wrongGuesses, savedWrong));
  const won = Array.from(targetLetters).every((ch) => seen.has(ch));
  const lost = !won && clampedWrong >= puzzle.maxWrongGuesses;

  const validEntryIds = new Set(puzzle.entries.map((e) => e.id));
  const completedEntryIds = Array.isArray(saved.completedEntryIds)
    ? Array.from(new Set(saved.completedEntryIds.filter((id) => validEntryIds.has(id))))
    : [];
  if (won && !completedEntryIds.includes(entry.id)) {
    completedEntryIds.push(entry.id);
  }

  return {
    entryIndex,
    guessedLetters,
    wrongGuesses: clampedWrong,
    status: won ? 'won' : lost ? 'lost' : 'playing',
    hintRevealed: Boolean(saved.hintRevealed),
    hintsUsed: typeof saved.hintsUsed === 'number' ? saved.hintsUsed : 0,
    completedEntryIds,
  };
}

export function guessHangmanLetter(
  state: HangmanState,
  puzzle: HangmanData,
  rawChar: string,
): { state: HangmanState; outcome: HangmanGuessOutcome } {
  if (state.status !== 'playing') {
    return { state, outcome: { kind: 'ignored' } };
  }
  const letter = normalizeHangmanLetter(rawChar);
  if (!letter) {
    return { state, outcome: { kind: 'ignored' } };
  }
  // Duplicate guess immunity — never adds a wrong guess!
  if (state.guessedLetters.includes(letter)) {
    return { state, outcome: { kind: 'duplicate', letter } };
  }

  const entry = getActiveHangmanEntry(puzzle, state.entryIndex);
  const upperPhrase = entry.phrase.toUpperCase();
  const targetLetters = extractPhraseLetters(upperPhrase);
  const nextGuessed = [...state.guessedLetters, letter];
  const guessedSet = new Set(nextGuessed);

  if (targetLetters.has(letter)) {
    let occurrences = 0;
    for (const ch of upperPhrase) {
      if (ch === letter) occurrences++;
    }
    const won = Array.from(targetLetters).every((ch) => guessedSet.has(ch));
    const nextCompleted =
      won && !state.completedEntryIds.includes(entry.id)
        ? [...state.completedEntryIds, entry.id]
        : state.completedEntryIds;

    return {
      state: {
        ...state,
        guessedLetters: nextGuessed,
        status: won ? 'won' : 'playing',
        completedEntryIds: nextCompleted,
      },
      outcome: {
        kind: 'hit',
        letter,
        occurrences,
        status: won ? 'won' : 'playing',
      },
    };
  }

  const nextWrong = Math.min(puzzle.maxWrongGuesses, state.wrongGuesses + 1);
  const lost = nextWrong >= puzzle.maxWrongGuesses;
  return {
    state: {
      ...state,
      guessedLetters: nextGuessed,
      wrongGuesses: nextWrong,
      status: lost ? 'lost' : 'playing',
    },
    outcome: {
      kind: 'miss',
      letter,
      wrongGuesses: nextWrong,
      status: lost ? 'lost' : 'playing',
    },
  };
}

/**
 * Non-spoiler hint: reveals one unguessed letter in the active phrase and surfaces entry.hint.
 */
export function applyHangmanHint(
  state: HangmanState,
  puzzle: HangmanData,
): { state: HangmanState; revealedLetter: string | null } {
  if (state.status !== 'playing') return { state, revealedLetter: null };
  const entry = getActiveHangmanEntry(puzzle, state.entryIndex);
  const guessedSet = new Set(state.guessedLetters);

  let chosen: string | null = null;
  for (const ch of entry.phrase.toUpperCase()) {
    if (/^[A-Z]$/.test(ch) && !guessedSet.has(ch)) {
      chosen = ch;
      break;
    }
  }
  if (!chosen) return { state, revealedLetter: null };

  const res = guessHangmanLetter(state, puzzle, chosen);
  return {
    state: {
      ...res.state,
      hintRevealed: true,
      hintsUsed: state.hintsUsed + 1,
    },
    revealedLetter: chosen,
  };
}

export function advanceHangmanEntry(state: HangmanState, puzzle: HangmanData): HangmanState {
  const count = Math.max(1, puzzle.entries.length);
  const nextIndex = (state.entryIndex + 1) % count;
  return createInitialHangmanState(nextIndex, state.completedEntryIds, state.hintsUsed);
}

export function retryHangmanEntry(state: HangmanState): HangmanState {
  return createInitialHangmanState(state.entryIndex, state.completedEntryIds, state.hintsUsed);
}

export function computeHangmanKeyboardStates(
  state: HangmanState,
  puzzle: HangmanData,
): Record<string, LetterKeyState> {
  const entry = getActiveHangmanEntry(puzzle, state.entryIndex);
  const targetLetters = extractPhraseLetters(entry.phrase);
  const keyStates: Record<string, LetterKeyState> = {};

  for (const ch of state.guessedLetters) {
    keyStates[ch] = targetLetters.has(ch) ? 'correct' : 'absent';
  }
  return keyStates;
}

export function getMissedHangmanLetters(state: HangmanState, puzzle: HangmanData): string[] {
  const entry = getActiveHangmanEntry(puzzle, state.entryIndex);
  const targetLetters = extractPhraseLetters(entry.phrase);
  return state.guessedLetters.filter((ch) => !targetLetters.has(ch));
}

export function getHangmanStageImageIndex(wrongGuesses: number, stageCount: number): number {
  if (stageCount <= 0) return 0;
  return Math.max(0, Math.min(stageCount - 1, wrongGuesses));
}

export function computeHangmanProgressPercent(
  state: HangmanState,
  puzzle: HangmanData,
): number {
  const entry = getActiveHangmanEntry(puzzle, state.entryIndex);
  const targetLetters = extractPhraseLetters(entry.phrase);
  if (targetLetters.size === 0) return 0;
  if (state.status === 'won' || state.completedEntryIds.length > 0) return 100;
  const guessedSet = new Set(state.guessedLetters);
  let matched = 0;
  for (const ch of targetLetters) {
    if (guessedSet.has(ch)) matched++;
  }
  return Math.round((matched / targetLetters.size) * 100);
}
