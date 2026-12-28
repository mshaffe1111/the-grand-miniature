import type { RebusData, RebusItem } from '../../contracts';

export interface RebusState {
  activeIndex: number;
  currentInput: string;
  solvedIds: string[];
  hintShownIds: string[];
  hintsUsed: number;
  replayIndex?: number;
}

export type RebusSubmitOutcome =
  | { kind: 'empty' }
  | { kind: 'already-solved' }
  | { kind: 'wrong' }
  | { kind: 'correct'; item: RebusItem; isAllSolved: boolean; nextUnsolvedIndex: number | null };

/**
 * Normalizes a Rebus answer case-, punctuation-, and space-insensitively so BOTH
 * mobile PaperKeyboard (which has no spacebar) AND desktop spacebar typing match cleanly!
 */
export function normalizeRebusAnswer(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
}

export function isRebusAnswerMatch(guess: string, item: RebusItem): boolean {
  const normGuess = normalizeRebusAnswer(guess);
  if (normGuess.length === 0) return false;
  return item.acceptedAnswers.some((ans) => normalizeRebusAnswer(ans) === normGuess);
}

/**
 * Extracts the true alphabetic phrase for 'crossed' / scissors Rebus cards regardless
 * of whether the JSON puts the dashed cut-line in primaryText or secondaryText
 * (e.g. p09-rebus.json puts primaryText="THE CHASE", secondaryText="— — —").
 */
export function resolveRebusCrossedPhrase(
  item: Pick<RebusItem, 'primaryText' | 'secondaryText'>,
): string {
  const SCISSORS_CP = 0x2702;
  const stripCue = (raw?: string): string =>
    Array.from(raw ?? '')
      .filter((ch) => ch.codePointAt(0) !== SCISSORS_CP)
      .join('')
      .replace(/[\u2014\u2013-]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

  const sec = stripCue(item.secondaryText);
  const pri = stripCue(item.primaryText);
  if (/[A-Za-z0-9]/.test(sec)) return sec;
  if (/[A-Za-z0-9]/.test(pri)) return pri;
  return pri || sec || item.primaryText || '';
}

export function createInitialRebusState(replayIndex = 0): RebusState {
  return {
    activeIndex: 0,
    currentInput: '',
    solvedIds: [],
    hintShownIds: [],
    hintsUsed: 0,
    ...(replayIndex > 0 ? { replayIndex } : {}),
  };
}

export function hydrateRebusState(
  puzzle: RebusData,
  saved: RebusState | null | undefined,
): RebusState {
  const savedReplayIndex =
    typeof saved?.replayIndex === 'number' && saved.replayIndex > 0
      ? Math.floor(saved.replayIndex)
      : 0;
  const base = createInitialRebusState(savedReplayIndex);
  if (!saved || !Array.isArray(saved.solvedIds)) return base;
  const validIds = new Set(puzzle.items.map((it) => it.id));
  const solvedIds = Array.from(new Set(saved.solvedIds.filter((id) => validIds.has(id))));
  const hintShownIds = Array.isArray(saved.hintShownIds)
    ? Array.from(new Set(saved.hintShownIds.filter((id) => validIds.has(id))))
    : [];
  const activeIndex =
    typeof saved.activeIndex === 'number' && saved.activeIndex >= 0
      ? Math.min(Math.max(0, puzzle.items.length - 1), Math.floor(saved.activeIndex))
      : 0;
  return {
    activeIndex,
    currentInput:
      typeof saved.currentInput === 'string'
        ? saved.currentInput.toUpperCase().replace(/[^A-Z0-9 ]/g, '').slice(0, 32)
        : '',
    solvedIds,
    hintShownIds,
    hintsUsed: typeof saved.hintsUsed === 'number' ? saved.hintsUsed : 0,
    ...(savedReplayIndex > 0 ? { replayIndex: savedReplayIndex } : {}),
  };
}

export function isRebusGallerySolved(state: RebusState, puzzle: RebusData): boolean {
  return puzzle.items.length > 0 && state.solvedIds.length >= puzzle.items.length;
}

export function computeRebusProgressPercent(state: RebusState, puzzle: RebusData): number {
  if (puzzle.items.length === 0) return 0;
  return Math.round((state.solvedIds.length / puzzle.items.length) * 100);
}

export function selectRebusCard(state: RebusState, puzzle: RebusData, index: number): RebusState {
  if (index < 0 || index >= puzzle.items.length || index === state.activeIndex) return state;
  return {
    ...state,
    activeIndex: index,
    currentInput: '',
  };
}

export function appendRebusChar(state: RebusState, puzzle: RebusData, rawChar: string): RebusState {
  const item = puzzle.items[state.activeIndex];
  if (!item || state.solvedIds.includes(item.id)) return state;
  const ch = rawChar.toUpperCase();
  if (!/^[A-Z0-9 ]$/.test(ch)) return state;
  if (state.currentInput.length >= 32) return state;
  return { ...state, currentInput: state.currentInput + ch };
}

export function backspaceRebus(state: RebusState, clearWord = false): RebusState {
  if (state.currentInput.length === 0) return state;
  return {
    ...state,
    currentInput: clearWord ? '' : state.currentInput.slice(0, -1),
  };
}

export function submitRebusGuess(
  state: RebusState,
  puzzle: RebusData,
): { state: RebusState; outcome: RebusSubmitOutcome } {
  const item = puzzle.items[state.activeIndex];
  if (!item) return { state, outcome: { kind: 'empty' } };
  if (state.solvedIds.includes(item.id)) {
    return { state, outcome: { kind: 'already-solved' } };
  }
  if (normalizeRebusAnswer(state.currentInput).length === 0) {
    return { state, outcome: { kind: 'empty' } };
  }

  if (!isRebusAnswerMatch(state.currentInput, item)) {
    return { state, outcome: { kind: 'wrong' } };
  }

  const nextSolvedIds = [...state.solvedIds, item.id];
  const isAllSolved = nextSolvedIds.length >= puzzle.items.length;

  let nextUnsolvedIndex: number | null = null;
  for (let offset = 1; offset <= puzzle.items.length; offset++) {
    const idx = (state.activeIndex + offset) % puzzle.items.length;
    if (!nextSolvedIds.includes(puzzle.items[idx].id)) {
      nextUnsolvedIndex = idx;
      break;
    }
  }

  return {
    state: {
      ...state,
      solvedIds: nextSolvedIds,
      currentInput: '',
    },
    outcome: {
      kind: 'correct',
      item,
      isAllSolved,
      nextUnsolvedIndex,
    },
  };
}

export function applyRebusHint(
  state: RebusState,
  puzzle: RebusData,
): { state: RebusState; hintText: string | null } {
  const item = puzzle.items[state.activeIndex];
  if (!item || state.solvedIds.includes(item.id)) {
    return { state, hintText: null };
  }
  const alreadyShown = state.hintShownIds.includes(item.id);
  const nextHintIds = alreadyShown ? state.hintShownIds : [...state.hintShownIds, item.id];

  // If hint text was already shown, reveal the first word / first 3 letters as a second-step nudge
  let nextInput = state.currentInput;
  if (alreadyShown && item.acceptedAnswers[0]) {
    const canonical = normalizeRebusAnswer(item.acceptedAnswers[0]);
    const revealLen = Math.min(canonical.length, Math.max(2, Math.ceil(canonical.length * 0.35)));
    nextInput = canonical.slice(0, revealLen);
  }

  return {
    state: {
      ...state,
      hintShownIds: nextHintIds,
      currentInput: nextInput,
      hintsUsed: state.hintsUsed + 1,
    },
    hintText: item.hint,
  };
}
