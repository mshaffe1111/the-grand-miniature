/**
 * Game #25: Clockwork Jumble (Brass Gear Anagrams + Pun Riddle) Engine
 *
 * Pure deterministic 4-word anagram unscrambler + circled-gear final pun
 * riddle strip, supports BOTH Shell QWERTY typing AND direct brass-tile taps,
 * circled-bank Shuffle, non-spoiler 1-letter Hint, strict ZERO-SPOILER-ON-LOSS,
 * and full multi-step Undo/Redo (including post-solve).
 */

import bonusGamesSeed from '../../../content/shared/bonus-games-seed.json';

export interface JumbleWordItem {
  word: string;
  scrambled: string;
  circledIndices: number[];
}

export interface ClockworkJumbleData {
  id: string;
  kind?: 'clockwork-jumble';
  order?: number;
  difficulty?: string;
  title: string;
  riddleSetup: string;
  punchlinePrompt: string;
  punchlineAnswer: string;
  punchlinePattern: number[];
  words: JumbleWordItem[];
  circledLetterBank: string;
  revealToast?: string;
}

export type JumbleFocusTarget = { kind: 'word'; wordIndex: number } | { kind: 'punchline' };

export interface JumbleSnapshot {
  wordInputs: string[];
  solvedWordIndices: number[];
  punchlineInput: string;
  solved: boolean;
  focus: JumbleFocusTarget;
}

export interface ClockworkJumbleState {
  wordInputs: string[];
  solvedWordIndices: number[];
  punchlineInput: string;
  /** Permuted display order of circled bank indices for Shuffle */
  bankOrder: number[];
  focus: JumbleFocusTarget;
  solved: boolean;
  status: 'playing' | 'won' | 'lost';
  undoStack: JumbleSnapshot[];
  redoStack: JumbleSnapshot[];
  hintsUsed: number;
  replayIndex: number;
}

export type JumbleSubmitOutcome =
  | { kind: 'word-solved'; wordIndex: number; allWordsSolved: boolean }
  | { kind: 'word-wrong'; wordIndex: number }
  | { kind: 'punchline-solved' }
  | { kind: 'punchline-wrong' }
  | { kind: 'incomplete' }
  | { kind: 'ignored' };

export interface JumbleWitCopy {
  completionStamp: string;
  startQuip: string;
  halfwayQuip: string;
  wrongPunchQuip: string;
  winQuip: string;
}

const MAX_UNDO_DEPTH = 120;

const DEFAULT_JUMBLE_WIT: JumbleWitCopy = {
  completionStamp: 'PUNNED',
  startQuip: 'Four scrambled gears hide one groan-worthy pocket-press pun.',
  halfwayQuip: 'All four words unscrambled—now spin the final brass tray.',
  wrongPunchQuip: 'Not quite that pun—shuffle the circled gears and try again.',
  winQuip: 'Punchline stamped clean—our cartoonist tips his ink-stained hat.',
};

export const CLOCKWORK_JUMBLE_WIT: JumbleWitCopy = (() => {
  const game = bonusGamesSeed.bonusGames.find((g) => g.type === 'clockwork-jumble');
  const wit = game?.livingWorldWit as Partial<JumbleWitCopy> | undefined;
  return {
    completionStamp: wit?.completionStamp ?? DEFAULT_JUMBLE_WIT.completionStamp,
    startQuip: wit?.startQuip ?? DEFAULT_JUMBLE_WIT.startQuip,
    halfwayQuip: wit?.halfwayQuip ?? DEFAULT_JUMBLE_WIT.halfwayQuip,
    wrongPunchQuip: wit?.wrongPunchQuip ?? DEFAULT_JUMBLE_WIT.wrongPunchQuip,
    winQuip: wit?.winQuip ?? DEFAULT_JUMBLE_WIT.winQuip,
  };
})();

export function getClockworkJumbleSeedPool(primary?: ClockworkJumbleData): ClockworkJumbleData[] {
  const game = bonusGamesSeed.bonusGames.find((g) => g.type === 'clockwork-jumble');
  const seeded: ClockworkJumbleData[] = (
    (game?.starterPuzzles ?? []) as unknown as ClockworkJumbleData[]
  ).map((raw) => ({
    ...raw,
    kind: 'clockwork-jumble',
  }));
  if (!primary) return seeded;
  const idx = seeded.findIndex((p) => p.id === primary.id);
  if (idx === 0) return seeded;
  if (idx > 0) return [primary, ...seeded.filter((p) => p.id !== primary.id)];
  return [primary, ...seeded];
}

export function normalizeJumbleLetters(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z]/g, '');
}

export function getCanonicalPunchlineLetters(puzzle: ClockworkJumbleData): string {
  return normalizeJumbleLetters(puzzle.punchlineAnswer);
}

/**
 * Computes the list of circled gear letters unlocked so far (each tied to its source word).
 */
export function getUnlockedCircledGears(
  state: ClockworkJumbleState,
  puzzle: ClockworkJumbleData,
): Array<{ bankIdx: number; letter: string; unlocked: boolean; wordIndex: number }> {
  const items: Array<{ bankIdx: number; letter: string; unlocked: boolean; wordIndex: number }> = [];
  let bankIdx = 0;
  puzzle.words.forEach((w, wordIndex) => {
    const unlocked = state.solvedWordIndices.includes(wordIndex);
    const upper = w.word.toUpperCase();
    for (const ci of w.circledIndices) {
      items.push({
        bankIdx,
        letter: upper[ci] ?? '',
        unlocked,
        wordIndex,
      });
      bankIdx++;
    }
  });
  return items;
}

function makeSnapshot(state: ClockworkJumbleState): JumbleSnapshot {
  return {
    wordInputs: [...state.wordInputs],
    solvedWordIndices: [...state.solvedWordIndices],
    punchlineInput: state.punchlineInput,
    solved: state.solved,
    focus: { ...state.focus },
  };
}

export function createInitialJumbleState(
  puzzle: ClockworkJumbleData,
  replayIndex = 0,
): ClockworkJumbleState {
  const totalCircled = puzzle.words.reduce((acc, w) => acc + w.circledIndices.length, 0);
  return {
    wordInputs: puzzle.words.map(() => ''),
    solvedWordIndices: [],
    punchlineInput: '',
    bankOrder: Array.from({ length: totalCircled }, (_, i) => i),
    focus: { kind: 'word', wordIndex: 0 },
    solved: false,
    status: 'playing',
    undoStack: [],
    redoStack: [],
    hintsUsed: 0,
    replayIndex,
  };
}

export function hydrateJumbleState(
  puzzle: ClockworkJumbleData,
  saved: ClockworkJumbleState | null | undefined,
  fallbackReplayIndex = 0,
): ClockworkJumbleState {
  if (!saved || typeof saved !== 'object' || !Array.isArray(saved.wordInputs)) {
    return createInitialJumbleState(puzzle, fallbackReplayIndex);
  }
  const totalCircled = puzzle.words.reduce((acc, w) => acc + w.circledIndices.length, 0);
  const wordInputs = puzzle.words.map((w, i) =>
    normalizeJumbleLetters(saved.wordInputs[i] ?? '').slice(0, w.word.length),
  );
  const solvedWordIndices = Array.isArray(saved.solvedWordIndices)
    ? Array.from(
        new Set(
          saved.solvedWordIndices.filter(
            (idx) => typeof idx === 'number' && idx >= 0 && idx < puzzle.words.length,
          ),
        ),
      ).sort((a, b) => a - b)
    : [];
  for (const idx of solvedWordIndices) {
    wordInputs[idx] = puzzle.words[idx].word.toUpperCase();
  }
  const punchLen = getCanonicalPunchlineLetters(puzzle).length;
  const punchlineInput = normalizeJumbleLetters(saved.punchlineInput ?? '').slice(0, punchLen);
  const solved =
    Boolean(saved.solved) ||
    (solvedWordIndices.length === puzzle.words.length &&
      punchlineInput === getCanonicalPunchlineLetters(puzzle));

  const validBankOrder =
    Array.isArray(saved.bankOrder) && saved.bankOrder.length === totalCircled
      ? [...saved.bankOrder]
      : Array.from({ length: totalCircled }, (_, i) => i);

  const focus: JumbleFocusTarget =
    saved.focus?.kind === 'punchline'
      ? { kind: 'punchline' }
      : typeof saved.focus?.wordIndex === 'number' &&
          saved.focus.wordIndex >= 0 &&
          saved.focus.wordIndex < puzzle.words.length
        ? { kind: 'word', wordIndex: saved.focus.wordIndex }
        : { kind: 'word', wordIndex: 0 };

  return {
    wordInputs,
    solvedWordIndices,
    punchlineInput,
    bankOrder: validBankOrder,
    focus,
    solved,
    status: solved ? 'won' : saved.status === 'lost' ? 'lost' : 'playing',
    undoStack: Array.isArray(saved.undoStack) ? saved.undoStack.slice(-MAX_UNDO_DEPTH) : [],
    redoStack: Array.isArray(saved.redoStack) ? saved.redoStack.slice(-MAX_UNDO_DEPTH) : [],
    hintsUsed: typeof saved.hintsUsed === 'number' && saved.hintsUsed >= 0 ? saved.hintsUsed : 0,
    replayIndex:
      typeof saved.replayIndex === 'number' && saved.replayIndex >= 0
        ? saved.replayIndex
        : fallbackReplayIndex,
  };
}

export function setJumbleFocus(
  state: ClockworkJumbleState,
  puzzle: ClockworkJumbleData,
  focus: JumbleFocusTarget,
): ClockworkJumbleState {
  if (focus.kind === 'word') {
    if (focus.wordIndex < 0 || focus.wordIndex >= puzzle.words.length) return state;
    if (state.solvedWordIndices.includes(focus.wordIndex)) return state;
  }
  return { ...state, focus };
}

function findNextUnsolvedWordIndex(solvedIndices: number[], total: number, afterIdx: number): number | null {
  for (let offset = 1; offset <= total; offset++) {
    const idx = (afterIdx + offset) % total;
    if (!solvedIndices.includes(idx)) return idx;
  }
  return null;
}

export function appendJumbleChar(
  state: ClockworkJumbleState,
  puzzle: ClockworkJumbleData,
  rawChar: string,
): { state: ClockworkJumbleState; outcome: JumbleSubmitOutcome | null } {
  if (state.status !== 'playing') return { state, outcome: null };
  const ch = normalizeJumbleLetters(rawChar).slice(0, 1);
  if (!ch) return { state, outcome: null };

  if (state.focus.kind === 'word') {
    const wIdx = state.focus.wordIndex;
    const targetItem = puzzle.words[wIdx];
    if (!targetItem || state.solvedWordIndices.includes(wIdx)) {
      return { state, outcome: null };
    }
    const curInput = state.wordInputs[wIdx] ?? '';
    if (curInput.length >= targetItem.word.length) return { state, outcome: null };

    const nextInput = curInput + ch;
    const nextWordInputs = [...state.wordInputs];
    nextWordInputs[wIdx] = nextInput;

    const prevSnap = makeSnapshot(state);
    const updated: ClockworkJumbleState = {
      ...state,
      wordInputs: nextWordInputs,
      undoStack: [...state.undoStack, prevSnap].slice(-MAX_UNDO_DEPTH),
      redoStack: [],
    };

    // Auto-check as soon as the word length is reached!
    if (nextInput.length === targetItem.word.length) {
      return evaluateFocusedJumbleEntry(updated, puzzle);
    }
    return { state: updated, outcome: null };
  }

  // Final punchline input
  const targetLen = getCanonicalPunchlineLetters(puzzle).length;
  if (state.punchlineInput.length >= targetLen) return { state, outcome: null };

  const prevSnap = makeSnapshot(state);
  const nextPunch = state.punchlineInput + ch;
  const updated: ClockworkJumbleState = {
    ...state,
    punchlineInput: nextPunch,
    undoStack: [...state.undoStack, prevSnap].slice(-MAX_UNDO_DEPTH),
    redoStack: [],
  };

  if (nextPunch.length === targetLen) {
    return evaluateFocusedJumbleEntry(updated, puzzle);
  }
  return { state: updated, outcome: null };
}

export function backspaceJumble(
  state: ClockworkJumbleState,
  clearWord = false,
): ClockworkJumbleState {
  if (state.status !== 'playing') return state;
  if (state.focus.kind === 'word') {
    const wIdx = state.focus.wordIndex;
    if (state.solvedWordIndices.includes(wIdx)) return state;
    const cur = state.wordInputs[wIdx] ?? '';
    if (cur.length === 0) return state;
    const nextInputs = [...state.wordInputs];
    nextInputs[wIdx] = clearWord ? '' : cur.slice(0, -1);
    return {
      ...state,
      wordInputs: nextInputs,
      undoStack: [...state.undoStack, makeSnapshot(state)].slice(-MAX_UNDO_DEPTH),
      redoStack: [],
    };
  }
  if (state.punchlineInput.length === 0) return state;
  return {
    ...state,
    punchlineInput: clearWord ? '' : state.punchlineInput.slice(0, -1),
    undoStack: [...state.undoStack, makeSnapshot(state)].slice(-MAX_UNDO_DEPTH),
    redoStack: [],
  };
}

export function evaluateFocusedJumbleEntry(
  state: ClockworkJumbleState,
  puzzle: ClockworkJumbleData,
): { state: ClockworkJumbleState; outcome: JumbleSubmitOutcome } {
  if (state.status !== 'playing') return { state, outcome: { kind: 'ignored' } };

  if (state.focus.kind === 'word') {
    const wIdx = state.focus.wordIndex;
    const item = puzzle.words[wIdx];
    if (!item || state.solvedWordIndices.includes(wIdx)) {
      return { state, outcome: { kind: 'ignored' } };
    }
    const guess = normalizeJumbleLetters(state.wordInputs[wIdx] ?? '');
    if (guess.length < item.word.length) {
      return { state, outcome: { kind: 'incomplete' } };
    }
    if (guess === item.word.toUpperCase()) {
      const nextSolved = [...state.solvedWordIndices, wIdx].sort((a, b) => a - b);
      const nextUnsolved = findNextUnsolvedWordIndex(nextSolved, puzzle.words.length, wIdx);
      const allWordsSolved = nextSolved.length >= puzzle.words.length;
      const nextFocus: JumbleFocusTarget =
        nextUnsolved !== null ? { kind: 'word', wordIndex: nextUnsolved } : { kind: 'punchline' };

      // Check if player had already filled the exact punchline earlier
      const punchSolved =
        allWordsSolved && state.punchlineInput === getCanonicalPunchlineLetters(puzzle);

      return {
        state: {
          ...state,
          solvedWordIndices: nextSolved,
          focus: nextFocus,
          solved: punchSolved,
          status: punchSolved ? 'won' : 'playing',
        },
        outcome: { kind: 'word-solved', wordIndex: wIdx, allWordsSolved },
      };
    }
    return { state, outcome: { kind: 'word-wrong', wordIndex: wIdx } };
  }

  // Final punchline evaluation
  const target = getCanonicalPunchlineLetters(puzzle);
  const guess = normalizeJumbleLetters(state.punchlineInput);
  if (guess.length < target.length) {
    return { state, outcome: { kind: 'incomplete' } };
  }
  if (guess === target) {
    return {
      state: {
        ...state,
        solved: true,
        status: 'won',
      },
      outcome: { kind: 'punchline-solved' },
    };
  }
  return { state, outcome: { kind: 'punchline-wrong' } };
}

export function shuffleJumbleBank(
  state: ClockworkJumbleState,
  rng: () => number = Math.random,
): ClockworkJumbleState {
  if (state.bankOrder.length <= 1) return state;
  const arr = [...state.bankOrder];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  // Guarantee a visible shuffle shift if possible
  if (arr.every((v, idx) => v === state.bankOrder[idx]) && arr.length >= 2) {
    const first = arr.shift()!;
    arr.push(first);
  }
  return { ...state, bankOrder: arr };
}

export function undoJumble(state: ClockworkJumbleState): ClockworkJumbleState {
  if (state.undoStack.length === 0) return state;
  const prev = state.undoStack[state.undoStack.length - 1];
  return {
    ...state,
    wordInputs: [...prev.wordInputs],
    solvedWordIndices: [...prev.solvedWordIndices],
    punchlineInput: prev.punchlineInput,
    solved: prev.solved,
    status: prev.solved ? 'won' : 'playing',
    focus: { ...prev.focus },
    undoStack: state.undoStack.slice(0, -1),
    redoStack: [...state.redoStack, makeSnapshot(state)].slice(-MAX_UNDO_DEPTH),
  };
}

export function redoJumble(state: ClockworkJumbleState): ClockworkJumbleState {
  if (state.redoStack.length === 0) return state;
  const next = state.redoStack[state.redoStack.length - 1];
  return {
    ...state,
    wordInputs: [...next.wordInputs],
    solvedWordIndices: [...next.solvedWordIndices],
    punchlineInput: next.punchlineInput,
    solved: next.solved,
    status: next.solved ? 'won' : 'playing',
    focus: { ...next.focus },
    undoStack: [...state.undoStack, makeSnapshot(state)].slice(-MAX_UNDO_DEPTH),
    redoStack: state.redoStack.slice(0, -1),
  };
}

export function computeJumbleProgressPercent(
  state: ClockworkJumbleState,
  puzzle: ClockworkJumbleData,
): number {
  if (state.solved) return 100;
  const wordPart = (state.solvedWordIndices.length / Math.max(1, puzzle.words.length)) * 80;
  return Math.round(wordPart);
}

/**
 * Non-spoiler 1-letter Hint: locks the next unrevealed letter of the currently
 * focused unsolved word (or the next letter of the final punchline once all 4
 * clue words are decoded). Never dumps the entire answer!
 */
export function applyJumbleHint(
  state: ClockworkJumbleState,
  puzzle: ClockworkJumbleData,
): { state: ClockworkJumbleState; revealedChar: string | null } {
  if (state.status !== 'playing') return { state, revealedChar: null };

  // Find active unsolved word or punchline
  let targetFocus = state.focus;
  if (targetFocus.kind === 'word' && state.solvedWordIndices.includes(targetFocus.wordIndex)) {
    const nextIdx = findNextUnsolvedWordIndex(state.solvedWordIndices, puzzle.words.length, targetFocus.wordIndex);
    targetFocus = nextIdx !== null ? { kind: 'word', wordIndex: nextIdx } : { kind: 'punchline' };
  }

  if (targetFocus.kind === 'word') {
    const wIdx = targetFocus.wordIndex;
    const targetWord = puzzle.words[wIdx].word.toUpperCase();
    const cur = normalizeJumbleLetters(state.wordInputs[wIdx] ?? '');
    // Preserve matching prefix, reveal next character
    let prefixLen = 0;
    while (prefixLen < cur.length && prefixLen < targetWord.length && cur[prefixLen] === targetWord[prefixLen]) {
      prefixLen++;
    }
    const nextInput = targetWord.slice(0, Math.min(targetWord.length, prefixLen + 1));
    const revealedChar = targetWord[prefixLen] ?? null;

    const prevSnap = makeSnapshot(state);
    const nextWordInputs = [...state.wordInputs];
    nextWordInputs[wIdx] = nextInput;
    const candidate: ClockworkJumbleState = {
      ...state,
      focus: targetFocus,
      wordInputs: nextWordInputs,
      undoStack: [...state.undoStack, prevSnap].slice(-MAX_UNDO_DEPTH),
      redoStack: [],
      hintsUsed: state.hintsUsed + 1,
    };
    if (nextInput.length === targetWord.length) {
      return { state: evaluateFocusedJumbleEntry(candidate, puzzle).state, revealedChar };
    }
    return { state: candidate, revealedChar };
  }

  // Final punchline 1-letter hint
  const targetPunch = getCanonicalPunchlineLetters(puzzle);
  const cur = normalizeJumbleLetters(state.punchlineInput);
  let prefixLen = 0;
  while (prefixLen < cur.length && prefixLen < targetPunch.length && cur[prefixLen] === targetPunch[prefixLen]) {
    prefixLen++;
  }
  const nextPunch = targetPunch.slice(0, Math.min(targetPunch.length, prefixLen + 1));
  const revealedChar = targetPunch[prefixLen] ?? null;
  const candidate: ClockworkJumbleState = {
    ...state,
    focus: { kind: 'punchline' },
    punchlineInput: nextPunch,
    undoStack: [...state.undoStack, makeSnapshot(state)].slice(-MAX_UNDO_DEPTH),
    redoStack: [],
    hintsUsed: state.hintsUsed + 1,
  };
  if (nextPunch.length === targetPunch.length) {
    return { state: evaluateFocusedJumbleEntry(candidate, puzzle).state, revealedChar };
  }
  return { state: candidate, revealedChar };
}
