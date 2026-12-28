/**
 * Game #25: Clockwork Jumble (Brass Gear Anagrams + Pun Riddle) Engine
 *
 * Pure deterministic 4-word anagram unscrambler + circled-gear final pun
 * riddle strip, supports BOTH Shell QWERTY typing AND direct brass-tile taps,
 * circled-bank Shuffle, non-spoiler 1-letter Hint, strict ZERO-SPOILER-ON-LOSS,
 * and full multi-step Undo/Redo (including post-solve).
 */

import type { ClockworkJumbleData, JumbleWordItem, LetterKeyState } from '../../contracts';
import bonusGamesSeed from '../../../content/shared/bonus-games-seed.json';
import { getArcadeBonusClockworkJumbleBoards } from '../shared/arcadeExtraBank';

export type { ClockworkJumbleData, JumbleWordItem };

export type JumbleFocusTarget = { kind: 'word'; wordIndex: number } | { kind: 'punchline' };

export interface JumbleSnapshot {
  wordInputs: string[];
  lockedWordSlots: number[][];
  solvedWordIndices: number[];
  punchlineInput: string;
  lockedPunchlineSlots: number[];
  solved: boolean;
  focus: JumbleFocusTarget;
}

export interface ClockworkJumbleState {
  wordInputs: string[];
  /** Per-word sorted slot indices locked by Hint (cannot be erased by Backspace or overwritten) */
  lockedWordSlots: number[][];
  /** Per-word cursor tracking how many contiguous hint-locked prefix chars were already skipped on keyboard re-type */
  wordHintSkipPos?: number[];
  solvedWordIndices: number[];
  punchlineInput: string;
  /** Punchline slot indices locked by Hint */
  lockedPunchlineSlots: number[];
  /** Cursor tracking contiguous hint-locked punchline prefix chars already skipped on keyboard re-type */
  punchlineHintSkipPos?: number;
  /** Permuted display order of circled bank indices for Shuffle */
  bankOrder: number[];
  focus: JumbleFocusTarget;
  solved: boolean;
  status: 'playing' | 'won' | 'lost';
  undoStack: JumbleSnapshot[];
  redoStack: JumbleSnapshot[];
  hintsUsed: number;
  replayIndex: number;
  boardId?: string;
  solvedBoardIds?: string[];
}

export type JumbleSubmitOutcome =
  | { kind: 'word-solved'; wordIndex: number; allWordsSolved: boolean }
  | { kind: 'word-wrong'; wordIndex: number }
  | { kind: 'punchline-solved' }
  | { kind: 'punchline-wrong' }
  | { kind: 'invalid-letter'; char: string; target: 'punchline' | number }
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
  const extras = getArcadeBonusClockworkJumbleBoards();
  const combined: ClockworkJumbleData[] = [];
  const seen = new Set<string>();
  const pushUnique = (board: ClockworkJumbleData) => {
    if (!board || !board.id || !Array.isArray(board.words) || board.words.length === 0) return;
    if (seen.has(board.id)) return;
    seen.add(board.id);
    const { boards: _ignored, ...rest } = board;
    combined.push({ ...rest, kind: 'clockwork-jumble' });
  };
  if (primary) {
    if (Array.isArray(primary.boards) && primary.boards.length > 0) {
      for (const b of primary.boards) pushUnique({ ...b, kind: 'clockwork-jumble' });
    } else {
      pushUnique(primary);
    }
  }
  const isVol4Issue = Boolean(primary?.id.startsWith('v4-'));
  const VOL1_WATCHMAKER_JUMBLE_IDS = new Set([
    'cj-01-seconds',
    'cj-02-unwind',
    'cj-05-overtime',
  ]);
  for (const b of seeded) {
    // [P1-MAJOR-VOL04-P13-COPY-BLEED]: Never bleed Vol. 1 "pocket-watch baker" / horologist riddles into Vol. 4!
    if (isVol4Issue && VOL1_WATCHMAKER_JUMBLE_IDS.has(b.id)) continue;
    pushUnique(b);
  }
  for (const b of extras) {
    if (isVol4Issue && /pocket-watch|watchmaker|horologist/i.test(b.riddleSetup ?? '')) continue;
    pushUnique(b);
  }
  return combined;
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

const ALL_LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

/**
 * Computes remaining available scrambled letter counts for a given word row
 * after subtracting characters currently placed in state.wordInputs[wordIndex].
 */
export function getRemainingWordLetterCounts(
  state: ClockworkJumbleState,
  puzzle: ClockworkJumbleData,
  wordIndex: number,
): Record<string, number> {
  const counts: Record<string, number> = {};
  const item = puzzle.words[wordIndex];
  if (!item || state.solvedWordIndices.includes(wordIndex)) return counts;
  for (const ch of normalizeJumbleLetters(item.scrambled)) {
    counts[ch] = (counts[ch] ?? 0) + 1;
  }
  const typed = normalizeJumbleLetters(state.wordInputs[wordIndex] ?? '');
  for (const ch of typed) {
    if ((counts[ch] ?? 0) > 0) {
      counts[ch] -= 1;
    }
  }
  return counts;
}

/**
 * Computes remaining available circled-gear letter counts for the final punchline
 * once all 4 clue words are solved.
 */
export function getRemainingPunchlineLetterCounts(
  state: ClockworkJumbleState,
  puzzle: ClockworkJumbleData,
): Record<string, number> {
  const counts: Record<string, number> = {};
  const gears = getUnlockedCircledGears(state, puzzle);
  for (const g of gears) {
    if (g.unlocked && g.letter) {
      counts[g.letter] = (counts[g.letter] ?? 0) + 1;
    }
  }
  const typed = normalizeJumbleLetters(state.punchlineInput);
  for (const ch of typed) {
    if ((counts[ch] ?? 0) > 0) {
      counts[ch] -= 1;
    }
  }
  return counts;
}

/**
 * Computes Shell QWERTY keyStates for the active word or unlocked final punchline:
 * marks every letter NOT available in the remaining scrambled pool as 'absent' (dimmed).
 */
export function computeJumbleKeyboardStates(
  state: ClockworkJumbleState,
  puzzle: ClockworkJumbleData,
): Record<string, LetterKeyState> {
  if (state.status !== 'playing') return {};
  const keyStates: Record<string, LetterKeyState> = {};

  if (state.focus.kind === 'word') {
    const remaining = getRemainingWordLetterCounts(state, puzzle, state.focus.wordIndex);
    for (const ch of ALL_LETTERS) {
      if ((remaining[ch] ?? 0) <= 0) {
        keyStates[ch] = 'absent';
      }
    }
    return keyStates;
  }

  // Final punchline: only dim unavailable keys once all 4 words are solved (zero spoilers while gears are locked!)
  if (state.solvedWordIndices.length >= puzzle.words.length) {
    const remaining = getRemainingPunchlineLetterCounts(state, puzzle);
    for (const ch of ALL_LETTERS) {
      if ((remaining[ch] ?? 0) <= 0) {
        keyStates[ch] = 'absent';
      }
    }
  }
  return keyStates;
}

function makeSnapshot(state: ClockworkJumbleState): JumbleSnapshot {
  return {
    wordInputs: [...state.wordInputs],
    lockedWordSlots: state.lockedWordSlots.map((arr) => [...arr]),
    solvedWordIndices: [...state.solvedWordIndices],
    punchlineInput: state.punchlineInput,
    lockedPunchlineSlots: [...state.lockedPunchlineSlots],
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
    lockedWordSlots: puzzle.words.map(() => []),
    wordHintSkipPos: puzzle.words.map(() => 0),
    solvedWordIndices: [],
    punchlineInput: '',
    lockedPunchlineSlots: [],
    punchlineHintSkipPos: 0,
    bankOrder: Array.from({ length: totalCircled }, (_, i) => i),
    focus: { kind: 'word', wordIndex: 0 },
    solved: false,
    status: 'playing',
    undoStack: [],
    redoStack: [],
    hintsUsed: 0,
    replayIndex,
    boardId: puzzle.id,
  };
}

export function hydrateJumbleState(
  puzzle: ClockworkJumbleData,
  saved: ClockworkJumbleState | null | undefined,
  fallbackReplayIndex = 0,
): ClockworkJumbleState {
  const preservedSolvedIds = Array.isArray(saved?.solvedBoardIds)
    ? saved.solvedBoardIds.filter((id): id is string => typeof id === 'string')
    : undefined;
  if (
    !saved ||
    typeof saved !== 'object' ||
    !Array.isArray(saved.wordInputs) ||
    (saved.boardId && saved.boardId !== puzzle.id)
  ) {
    return {
      ...createInitialJumbleState(puzzle, fallbackReplayIndex),
      boardId: puzzle.id,
      ...(preservedSolvedIds?.length ? { solvedBoardIds: preservedSolvedIds } : {}),
    };
  }
  const totalCircled = puzzle.words.reduce((acc, w) => acc + w.circledIndices.length, 0);
  const wordInputs = puzzle.words.map((w, i) =>
    normalizeJumbleLetters(saved.wordInputs[i] ?? '').slice(0, w.word.length),
  );
  const lockedWordSlots = puzzle.words.map((w, i) => {
    const raw = Array.isArray(saved.lockedWordSlots?.[i]) ? saved.lockedWordSlots[i] : [];
    const maxLen = wordInputs[i].length;
    return Array.from(
      new Set(raw.filter((idx) => typeof idx === 'number' && idx >= 0 && idx < maxLen && idx < w.word.length)),
    ).sort((a, b) => a - b);
  });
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
  const lockedPunchlineSlots = Array.isArray(saved.lockedPunchlineSlots)
    ? Array.from(
        new Set(
          saved.lockedPunchlineSlots.filter(
            (idx) => typeof idx === 'number' && idx >= 0 && idx < punchlineInput.length && idx < punchLen,
          ),
        ),
      ).sort((a, b) => a - b)
    : [];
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

  const normalizeSnapshot = (snap: JumbleSnapshot): JumbleSnapshot => ({
    wordInputs: Array.isArray(snap.wordInputs) ? [...snap.wordInputs] : puzzle.words.map(() => ''),
    lockedWordSlots: Array.isArray(snap.lockedWordSlots)
      ? snap.lockedWordSlots.map((arr) => (Array.isArray(arr) ? [...arr] : []))
      : puzzle.words.map(() => []),
    solvedWordIndices: Array.isArray(snap.solvedWordIndices) ? [...snap.solvedWordIndices] : [],
    punchlineInput: typeof snap.punchlineInput === 'string' ? snap.punchlineInput : '',
    lockedPunchlineSlots: Array.isArray(snap.lockedPunchlineSlots) ? [...snap.lockedPunchlineSlots] : [],
    solved: Boolean(snap.solved),
    focus: snap.focus ? { ...snap.focus } : { kind: 'word', wordIndex: 0 },
  });

  return {
    wordInputs,
    lockedWordSlots,
    wordHintSkipPos: puzzle.words.map(() => 0),
    solvedWordIndices,
    punchlineInput,
    lockedPunchlineSlots,
    punchlineHintSkipPos: 0,
    bankOrder: validBankOrder,
    focus,
    solved,
    status: solved ? 'won' : saved.status === 'lost' ? 'lost' : 'playing',
    undoStack: Array.isArray(saved.undoStack)
      ? saved.undoStack.slice(-MAX_UNDO_DEPTH).map(normalizeSnapshot)
      : [],
    redoStack: Array.isArray(saved.redoStack)
      ? saved.redoStack.slice(-MAX_UNDO_DEPTH).map(normalizeSnapshot)
      : [],
    hintsUsed: typeof saved.hintsUsed === 'number' && saved.hintsUsed >= 0 ? saved.hintsUsed : 0,
    replayIndex:
      typeof saved.replayIndex === 'number' && saved.replayIndex >= 0
        ? saved.replayIndex
        : fallbackReplayIndex,
    boardId: puzzle.id,
    ...(preservedSolvedIds?.length ? { solvedBoardIds: preservedSolvedIds } : {}),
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

function getContiguousLockedPrefixLen(lockedSlots: number[]): number {
  let len = 0;
  while (lockedSlots.includes(len)) len++;
  return len;
}

export function appendJumbleChar(
  state: ClockworkJumbleState,
  puzzle: ClockworkJumbleData,
  rawChar: string,
  fromTileTap = false,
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

    // Smart Hint-locked prefix skip (works even for duplicate-letter words like PAPER, MEMORY, SCENE!):
    // When the player types the full word from letter 1 on keyboard after Hint revealed prefix slots 0..k-1,
    // skip each redundant locked prefix char in sequence; if they start at slot k directly, append immediately.
    const locked = state.lockedWordSlots[wIdx] ?? [];
    const lockedPrefixLen = getContiguousLockedPrefixLen(locked);
    const curSkipArr =
      state.wordHintSkipPos && state.wordHintSkipPos.length === puzzle.words.length
        ? state.wordHintSkipPos
        : puzzle.words.map(() => 0);
    const skipPos = curSkipArr[wIdx] ?? 0;

    if (!fromTileTap && lockedPrefixLen > 0 && curInput.length === lockedPrefixLen && skipPos < lockedPrefixLen) {
      if (curInput[skipPos] === ch) {
        const nextSkipArr = [...curSkipArr];
        nextSkipArr[wIdx] = skipPos + 1;
        return {
          state: { ...state, wordHintSkipPos: nextSkipArr },
          outcome: { kind: 'ignored' },
        };
      }
    }

    // Enforce remaining scrambled letter pool!
    const remaining = getRemainingWordLetterCounts(state, puzzle, wIdx);
    if ((remaining[ch] ?? 0) <= 0) {
      return { state, outcome: { kind: 'invalid-letter', char: ch, target: wIdx } };
    }

    const nextInput = curInput + ch;
    const nextWordInputs = [...state.wordInputs];
    nextWordInputs[wIdx] = nextInput;
    const nextSkipArr = [...curSkipArr];
    nextSkipArr[wIdx] = lockedPrefixLen;

    const prevSnap = makeSnapshot(state);
    const updated: ClockworkJumbleState = {
      ...state,
      wordInputs: nextWordInputs,
      wordHintSkipPos: nextSkipArr,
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

  const punchLockedPrefixLen = getContiguousLockedPrefixLen(state.lockedPunchlineSlots);
  const punchSkipPos = state.punchlineHintSkipPos ?? 0;
  if (
    !fromTileTap &&
    punchLockedPrefixLen > 0 &&
    state.punchlineInput.length === punchLockedPrefixLen &&
    punchSkipPos < punchLockedPrefixLen &&
    state.punchlineInput[punchSkipPos] === ch
  ) {
    return {
      state: { ...state, punchlineHintSkipPos: punchSkipPos + 1 },
      outcome: { kind: 'ignored' },
    };
  }

  // Enforce remaining circled-gear letter pool once all 4 words are unlocked
  if (state.solvedWordIndices.length >= puzzle.words.length) {
    const remaining = getRemainingPunchlineLetterCounts(state, puzzle);
    if ((remaining[ch] ?? 0) <= 0) {
      return { state, outcome: { kind: 'invalid-letter', char: ch, target: 'punchline' } };
    }
  }

  const prevSnap = makeSnapshot(state);
  const nextPunch = state.punchlineInput + ch;
  const updated: ClockworkJumbleState = {
    ...state,
    punchlineInput: nextPunch,
    punchlineHintSkipPos: punchLockedPrefixLen,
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
    const locked = state.lockedWordSlots[wIdx] ?? [];
    const lockedFloor = locked.length > 0 ? Math.max(...locked) + 1 : 0;
    if (cur.length <= lockedFloor) return state;
    const nextInputs = [...state.wordInputs];
    const trimmed = clearWord ? cur.slice(0, lockedFloor) : cur.slice(0, -1);
    nextInputs[wIdx] = trimmed;
    const nextSkipPos = state.wordInputs.map((_, idx) =>
      idx === wIdx && trimmed.length <= lockedFloor ? 0 : state.wordHintSkipPos?.[idx] ?? 0,
    );
    return {
      ...state,
      wordInputs: nextInputs,
      wordHintSkipPos: nextSkipPos,
      undoStack: [...state.undoStack, makeSnapshot(state)].slice(-MAX_UNDO_DEPTH),
      redoStack: [],
    };
  }
  if (state.punchlineInput.length === 0) return state;
  const punchFloor =
    state.lockedPunchlineSlots.length > 0 ? Math.max(...state.lockedPunchlineSlots) + 1 : 0;
  if (state.punchlineInput.length <= punchFloor) return state;
  const trimmedPunch = clearWord
    ? state.punchlineInput.slice(0, punchFloor)
    : state.punchlineInput.slice(0, -1);
  return {
    ...state,
    punchlineInput: trimmedPunch,
    punchlineHintSkipPos: trimmedPunch.length <= punchFloor ? 0 : state.punchlineHintSkipPos ?? 0,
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
    lockedWordSlots: prev.lockedWordSlots.map((arr) => [...arr]),
    solvedWordIndices: [...prev.solvedWordIndices],
    punchlineInput: prev.punchlineInput,
    lockedPunchlineSlots: [...prev.lockedPunchlineSlots],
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
    lockedWordSlots: next.lockedWordSlots.map((arr) => [...arr]),
    solvedWordIndices: [...next.solvedWordIndices],
    punchlineInput: next.punchlineInput,
    lockedPunchlineSlots: [...next.lockedPunchlineSlots],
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
    const nextLockedWordSlots = state.lockedWordSlots.map((arr) => [...arr]);
    const lockedSet = new Set(nextLockedWordSlots[wIdx] ?? []);
    for (let i = 0; i < nextInput.length; i++) lockedSet.add(i);
    nextLockedWordSlots[wIdx] = Array.from(lockedSet).sort((a, b) => a - b);

    const nextWordSkipPos = puzzle.words.map((_, idx) =>
      idx === wIdx ? 0 : state.wordHintSkipPos?.[idx] ?? 0,
    );

    const candidate: ClockworkJumbleState = {
      ...state,
      focus: targetFocus,
      wordInputs: nextWordInputs,
      lockedWordSlots: nextLockedWordSlots,
      wordHintSkipPos: nextWordSkipPos,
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
  const punchLockedSet = new Set(state.lockedPunchlineSlots);
  for (let i = 0; i < nextPunch.length; i++) punchLockedSet.add(i);

  const candidate: ClockworkJumbleState = {
    ...state,
    focus: { kind: 'punchline' },
    punchlineInput: nextPunch,
    lockedPunchlineSlots: Array.from(punchLockedSet).sort((a, b) => a - b),
    punchlineHintSkipPos: 0,
    undoStack: [...state.undoStack, makeSnapshot(state)].slice(-MAX_UNDO_DEPTH),
    redoStack: [],
    hintsUsed: state.hintsUsed + 1,
  };
  if (nextPunch.length === targetPunch.length) {
    return { state: evaluateFocusedJumbleEntry(candidate, puzzle).state, revealedChar };
  }
  return { state: candidate, revealedChar };
}
