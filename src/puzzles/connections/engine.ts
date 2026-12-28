import type { ConnectionsData, ConnectionsGroup } from '../../contracts';

export interface ConnectionsState {
  boardOrder: string[];
  selectedWords: string[];
  solvedGroupIds: string[];
  mistakesMade: number;
  guessedFingerprints: string[];
  hintedWords: string[];
  hintsUsed: number;
  status: 'playing' | 'won' | 'lost';
  /** Optional Issue Replay Bank index (0 = primary board, 1..N = bonus boards) */
  replayIndex?: number;
}

export type ConnectionsToggleOutcome = 'selected' | 'deselected' | 'max-selected' | 'ignored';

export type ConnectionsSubmitOutcome =
  | { kind: 'incomplete' }
  | { kind: 'duplicate' }
  | { kind: 'correct'; group: ConnectionsGroup; isNowSolved: boolean }
  | { kind: 'wrong'; oneAway: boolean; mistakesRemaining: number; isNowLost: boolean };

export function canonicalizeSelection(words: string[]): string {
  return [...words]
    .map((w) => w.trim().toUpperCase())
    .sort()
    .join('|');
}

export function createInitialConnectionsState(
  puzzle: ConnectionsData,
  replayIndex = 0,
): ConnectionsState {
  const allWords = puzzle.groups.flatMap((g) => g.words);
  const initialOrder =
    puzzle.initialOrder.length === allWords.length ? [...puzzle.initialOrder] : [...allWords];
  return {
    boardOrder: initialOrder,
    selectedWords: [],
    solvedGroupIds: [],
    mistakesMade: 0,
    guessedFingerprints: [],
    hintedWords: [],
    hintsUsed: 0,
    status: 'playing',
    replayIndex,
  };
}

export function hydrateConnectionsState(
  puzzle: ConnectionsData,
  saved: ConnectionsState | null | undefined,
): ConnectionsState {
  const savedReplayIndex =
    typeof saved?.replayIndex === 'number' && saved.replayIndex >= 0
      ? Math.floor(saved.replayIndex)
      : 0;
  const base = createInitialConnectionsState(puzzle, savedReplayIndex);
  if (!saved || !Array.isArray(saved.solvedGroupIds)) return base;

  const groupMap = new Map(puzzle.groups.map((g) => [g.id, g]));
  const solvedGroupIds = Array.from(
    new Set(saved.solvedGroupIds.filter((id) => groupMap.has(id))),
  );
  const solvedWords = new Set<string>();
  for (const id of solvedGroupIds) {
    const g = groupMap.get(id);
    if (g) g.words.forEach((w) => solvedWords.add(w.toUpperCase()));
  }

  const remainingExpected = base.boardOrder.filter((w) => !solvedWords.has(w.toUpperCase()));
  const expectedSet = new Set(remainingExpected.map((w) => w.toUpperCase()));

  let boardOrder = remainingExpected;
  if (
    Array.isArray(saved.boardOrder) &&
    saved.boardOrder.length === remainingExpected.length &&
    saved.boardOrder.every((w) => typeof w === 'string' && expectedSet.has(w.toUpperCase()))
  ) {
    boardOrder = [...saved.boardOrder];
  }

  const mistakesMade =
    typeof saved.mistakesMade === 'number'
      ? Math.max(0, Math.min(puzzle.maxMistakes, Math.floor(saved.mistakesMade)))
      : 0;
  const won = solvedGroupIds.length >= puzzle.groups.length;
  const lost = !won && mistakesMade >= puzzle.maxMistakes;

  const selectedWords =
    !won && !lost && Array.isArray(saved.selectedWords)
      ? saved.selectedWords.filter((w) => boardOrder.includes(w)).slice(0, 4)
      : [];

  return {
    boardOrder,
    selectedWords,
    solvedGroupIds,
    mistakesMade,
    guessedFingerprints: Array.isArray(saved.guessedFingerprints)
      ? saved.guessedFingerprints.filter((f) => typeof f === 'string')
      : [],
    hintedWords:
      !won && !lost && Array.isArray(saved.hintedWords)
        ? saved.hintedWords.filter((w) => boardOrder.includes(w))
        : [],
    hintsUsed: typeof saved.hintsUsed === 'number' ? saved.hintsUsed : 0,
    status: won ? 'won' : lost ? 'lost' : 'playing',
    replayIndex: savedReplayIndex,
  };
}

export function toggleConnectionsWord(
  state: ConnectionsState,
  word: string,
): { state: ConnectionsState; outcome: ConnectionsToggleOutcome } {
  if (state.status !== 'playing') return { state, outcome: 'ignored' };
  if (!state.boardOrder.includes(word)) return { state, outcome: 'ignored' };

  if (state.selectedWords.includes(word)) {
    return {
      state: {
        ...state,
        selectedWords: state.selectedWords.filter((w) => w !== word),
      },
      outcome: 'deselected',
    };
  }

  if (state.selectedWords.length >= 4) {
    return { state, outcome: 'max-selected' };
  }

  return {
    state: {
      ...state,
      selectedWords: [...state.selectedWords, word],
    },
    outcome: 'selected',
  };
}

export function deselectConnectionsWords(state: ConnectionsState): ConnectionsState {
  if (state.selectedWords.length === 0) return state;
  return { ...state, selectedWords: [] };
}

export function shuffleConnectionsBoard(
  state: ConnectionsState,
  rng: () => number = Math.random,
  pinnedWords: string[] = [],
): ConnectionsState {
  if (state.boardOrder.length <= 1) return state;
  const pinnedSet = new Set(pinnedWords);
  const pinnedOnBoard = state.boardOrder.filter((w) => pinnedSet.has(w));
  const unpinnedOnBoard = state.boardOrder.filter((w) => !pinnedSet.has(w));

  if (unpinnedOnBoard.length <= 1) {
    return { ...state, boardOrder: [...pinnedOnBoard, ...unpinnedOnBoard] };
  }

  const shuffledUnpinned = [...unpinnedOnBoard];
  for (let i = shuffledUnpinned.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [shuffledUnpinned[i], shuffledUnpinned[j]] = [shuffledUnpinned[j], shuffledUnpinned[i]];
  }
  // Guarantee visual shuffle if RNG accidentally reproduced identical unpinned order
  if (shuffledUnpinned.every((w, i) => w === unpinnedOnBoard[i]) && shuffledUnpinned.length >= 2) {
    [shuffledUnpinned[0], shuffledUnpinned[1]] = [shuffledUnpinned[1], shuffledUnpinned[0]];
  }
  return { ...state, boardOrder: [...pinnedOnBoard, ...shuffledUnpinned] };
}

export function submitConnectionsSelection(
  state: ConnectionsState,
  puzzle: ConnectionsData,
): { state: ConnectionsState; outcome: ConnectionsSubmitOutcome } {
  if (state.status !== 'playing' || state.selectedWords.length !== 4) {
    return { state, outcome: { kind: 'incomplete' } };
  }

  const fingerprint = canonicalizeSelection(state.selectedWords);

  // Duplicate-guess grace: NEVER deduct a mistake for an already-tried 4-word set!
  if (state.guessedFingerprints.includes(fingerprint)) {
    return { state, outcome: { kind: 'duplicate' } };
  }

  const selectedUpper = new Set(state.selectedWords.map((w) => w.toUpperCase()));
  const unsolvedGroups = puzzle.groups.filter((g) => !state.solvedGroupIds.includes(g.id));

  let matchedGroup: ConnectionsGroup | null = null;
  let maxOverlap = 0;

  for (const group of unsolvedGroups) {
    let overlap = 0;
    for (const gw of group.words) {
      if (selectedUpper.has(gw.toUpperCase())) overlap++;
    }
    if (overlap === 4) {
      matchedGroup = group;
      break;
    }
    if (overlap > maxOverlap) maxOverlap = overlap;
  }

  if (matchedGroup) {
    const groupWordsUpper = new Set(matchedGroup.words.map((w) => w.toUpperCase()));
    const nextSolved = [...state.solvedGroupIds, matchedGroup.id];
    const nextBoard = state.boardOrder.filter((w) => !groupWordsUpper.has(w.toUpperCase()));
    const isNowSolved = nextSolved.length >= puzzle.groups.length;
    return {
      state: {
        ...state,
        boardOrder: nextBoard,
        selectedWords: [],
        solvedGroupIds: nextSolved,
        hintedWords: [],
        status: isNowSolved ? 'won' : 'playing',
      },
      outcome: {
        kind: 'correct',
        group: matchedGroup,
        isNowSolved,
      },
    };
  }

  const nextMistakes = Math.min(puzzle.maxMistakes, state.mistakesMade + 1);
  const mistakesRemaining = Math.max(0, puzzle.maxMistakes - nextMistakes);
  const isNowLost = mistakesRemaining === 0;

  return {
    state: {
      ...state,
      mistakesMade: nextMistakes,
      guessedFingerprints: [...state.guessedFingerprints, fingerprint],
      selectedWords: isNowLost ? [] : state.selectedWords,
      status: isNowLost ? 'lost' : 'playing',
    },
    outcome: {
      kind: 'wrong',
      oneAway: maxOverlap === 3,
      mistakesRemaining,
      isNowLost,
    },
  };
}

/**
 * Non-spoiler hint: highlights and selects 2 matching words from the easiest unsolved category.
 */
export function applyConnectionsHint(
  state: ConnectionsState,
  puzzle: ConnectionsData,
): { state: ConnectionsState; hintedGroup: ConnectionsGroup | null; hintedPair: string[] } {
  if (state.status !== 'playing') return { state, hintedGroup: null, hintedPair: [] };
  const unsolved = puzzle.groups
    .filter((g) => !state.solvedGroupIds.includes(g.id))
    .sort((a, b) => a.difficulty - b.difficulty);
  const target = unsolved[0];
  if (!target) return { state, hintedGroup: null, hintedPair: [] };

  const inBoard = target.words.filter((w) => state.boardOrder.includes(w));
  const alreadyHinted = state.hintedWords.filter((w) => inBoard.includes(w));
  const nextCount = alreadyHinted.length >= 2 ? Math.min(3, inBoard.length) : Math.min(2, inBoard.length);
  const hintedPair = inBoard.slice(0, nextCount);

  return {
    state: {
      ...state,
      selectedWords: [...hintedPair],
      hintedWords: [...hintedPair],
      hintsUsed: state.hintsUsed + 1,
    },
    hintedGroup: target,
    hintedPair,
  };
}

export function computeConnectionsProgressPercent(
  state: ConnectionsState,
  puzzle: ConnectionsData,
): number {
  if (state.status === 'won') return 100;
  return Math.min(
    99,
    Math.round((state.solvedGroupIds.length / Math.max(1, puzzle.groups.length)) * 100),
  );
}
