import type { CryptogramData, LetterKeyState } from '../../contracts';

export type CryptogramEntry = CryptogramData['entries'][number];

export interface CryptogramState {
  entryIndex: number;
  /** cipherLetter (A-Z) -> player decoded plaintext letter (A-Z) */
  mappings: Record<string, string>;
  /** Cipher letters pre-revealed by starterLetters or Hint (locked against accidental overwrite) */
  lockedCipherLetters: string[];
  activeCipherLetter: string | null;
  solvedEntryIds: string[];
  hintsUsed: number;
  undoStack: Record<string, string>[];
  redoStack: Record<string, string>[];
}

const MAX_UNDO_HISTORY = 80;

export function getActiveCryptogramEntry(
  puzzle: CryptogramData,
  entryIndex: number,
): CryptogramEntry {
  const count = puzzle.entries.length;
  if (count === 0) {
    return {
      id: 'fallback',
      author: 'Anonymous',
      plaintext: 'INK ON PAPER',
      ciphertext: 'JOL PO QBQFS',
      starterLetters: ['I'],
      hint: 'Classic book craft.',
    };
  }
  const safe = ((entryIndex % count) + count) % count;
  return puzzle.entries[safe];
}

export function buildTruthCipherMaps(entry: CryptogramEntry): {
  cipherToPlain: Record<string, string>;
  plainToCipher: Record<string, string>;
  orderedCipherLetters: string[];
} {
  const cipherToPlain: Record<string, string> = {};
  const plainToCipher: Record<string, string> = {};
  const orderedCipherLetters: string[] = [];
  const seen = new Set<string>();

  const plain = entry.plaintext.toUpperCase();
  const cipher = entry.ciphertext.toUpperCase();
  const len = Math.min(plain.length, cipher.length);

  for (let i = 0; i < len; i++) {
    const p = plain[i];
    const c = cipher[i];
    if (/^[A-Z]$/.test(c) && /^[A-Z]$/.test(p)) {
      cipherToPlain[c] = p;
      plainToCipher[p] = c;
      if (!seen.has(c)) {
        seen.add(c);
        orderedCipherLetters.push(c);
      }
    }
  }
  return { cipherToPlain, plainToCipher, orderedCipherLetters };
}

export function createInitialCryptogramState(
  puzzle: CryptogramData,
  entryIndex = 0,
  solvedEntryIds: string[] = [],
  hintsUsed = 0,
): CryptogramState {
  const entry = getActiveCryptogramEntry(puzzle, entryIndex);
  const { cipherToPlain, plainToCipher, orderedCipherLetters } = buildTruthCipherMaps(entry);

  const mappings: Record<string, string> = {};
  const lockedCipherLetters: string[] = [];

  for (const raw of entry.starterLetters) {
    const ch = raw.trim().toUpperCase();
    if (!/^[A-Z]$/.test(ch)) continue;
    // Support starterLetters naming either plaintext letter OR cipher letter gracefully!
    const cipherChar = plainToCipher[ch] ?? (cipherToPlain[ch] ? ch : null);
    if (cipherChar && cipherToPlain[cipherChar]) {
      mappings[cipherChar] = cipherToPlain[cipherChar];
      if (!lockedCipherLetters.includes(cipherChar)) {
        lockedCipherLetters.push(cipherChar);
      }
    }
  }

  const firstOpen = orderedCipherLetters.find((c) => !lockedCipherLetters.includes(c)) ?? null;

  return {
    entryIndex,
    mappings,
    lockedCipherLetters,
    activeCipherLetter: firstOpen,
    solvedEntryIds: [...solvedEntryIds],
    hintsUsed,
    undoStack: [],
    redoStack: [],
  };
}

export function hydrateCryptogramState(
  puzzle: CryptogramData,
  saved: CryptogramState | null | undefined,
): CryptogramState {
  const base = createInitialCryptogramState(puzzle, 0);
  if (!saved || typeof saved.mappings !== 'object' || saved.mappings === null) return base;

  const entryIndex =
    typeof saved.entryIndex === 'number' && saved.entryIndex >= 0
      ? saved.entryIndex % Math.max(1, puzzle.entries.length)
      : 0;
  const fresh = createInitialCryptogramState(puzzle, entryIndex);
  const entry = getActiveCryptogramEntry(puzzle, entryIndex);
  const { cipherToPlain, orderedCipherLetters } = buildTruthCipherMaps(entry);

  const mappings: Record<string, string> = { ...fresh.mappings };
  for (const [k, v] of Object.entries(saved.mappings)) {
    const ck = k.toUpperCase();
    const pv = typeof v === 'string' ? v.toUpperCase() : '';
    if (cipherToPlain[ck] && /^[A-Z]$/.test(pv) && !fresh.lockedCipherLetters.includes(ck)) {
      mappings[ck] = pv;
    }
  }

  const locked = Array.from(
    new Set([
      ...fresh.lockedCipherLetters,
      ...(Array.isArray(saved.lockedCipherLetters)
        ? saved.lockedCipherLetters.filter((c) => Boolean(cipherToPlain[c]))
        : []),
    ]),
  );

  const validEntryIds = new Set(puzzle.entries.map((e) => e.id));
  const solvedEntryIds = Array.isArray(saved.solvedEntryIds)
    ? Array.from(new Set(saved.solvedEntryIds.filter((id) => validEntryIds.has(id))))
    : [];

  const activeCipherLetter =
    saved.activeCipherLetter && cipherToPlain[saved.activeCipherLetter]
      ? saved.activeCipherLetter
      : orderedCipherLetters.find((c) => !mappings[c]) ?? orderedCipherLetters[0] ?? null;

  return {
    entryIndex,
    mappings,
    lockedCipherLetters: locked,
    activeCipherLetter,
    solvedEntryIds,
    hintsUsed: typeof saved.hintsUsed === 'number' ? saved.hintsUsed : 0,
    undoStack: Array.isArray(saved.undoStack) ? saved.undoStack.slice(-MAX_UNDO_HISTORY) : [],
    redoStack: Array.isArray(saved.redoStack) ? saved.redoStack.slice(-MAX_UNDO_HISTORY) : [],
  };
}

/**
 * Returns the set of decoded plaintext letters assigned to >= 2 distinct cipher letters (soft Vermilion conflict cue).
 */
export function findDuplicatePlainMappings(mappings: Record<string, string>): Set<string> {
  const counts: Record<string, number> = {};
  for (const plain of Object.values(mappings)) {
    if (/^[A-Z]$/.test(plain)) {
      counts[plain] = (counts[plain] ?? 0) + 1;
    }
  }
  const dupes = new Set<string>();
  for (const [plain, count] of Object.entries(counts)) {
    if (count > 1) dupes.add(plain);
  }
  return dupes;
}

export function isCryptogramEntrySolved(state: CryptogramState, puzzle: CryptogramData): boolean {
  const entry = getActiveCryptogramEntry(puzzle, state.entryIndex);
  const { cipherToPlain, orderedCipherLetters } = buildTruthCipherMaps(entry);
  if (orderedCipherLetters.length === 0) return false;
  return orderedCipherLetters.every((c) => state.mappings[c] === cipherToPlain[c]);
}

export function selectCipherLetter(
  state: CryptogramState,
  puzzle: CryptogramData,
  cipherChar: string,
): CryptogramState {
  const ch = cipherChar.toUpperCase();
  const entry = getActiveCryptogramEntry(puzzle, state.entryIndex);
  const { cipherToPlain } = buildTruthCipherMaps(entry);
  if (!cipherToPlain[ch]) return state;
  return { ...state, activeCipherLetter: ch };
}

function findNextOpenCipherLetter(
  ordered: string[],
  mappings: Record<string, string>,
  locked: string[],
  current: string | null,
): string | null {
  if (ordered.length === 0) return null;
  const startIdx = current ? ordered.indexOf(current) : -1;
  for (let offset = 1; offset <= ordered.length; offset++) {
    const candidate = ordered[(startIdx + offset) % ordered.length];
    if (!mappings[candidate] && !locked.includes(candidate)) return candidate;
  }
  for (let offset = 1; offset <= ordered.length; offset++) {
    const candidate = ordered[(startIdx + offset) % ordered.length];
    if (!locked.includes(candidate)) return candidate;
  }
  return current;
}

/**
 * Assigning a decoded letter fills EVERY matching cipher letter simultaneously across the quote!
 */
export function assignCryptogramLetter(
  state: CryptogramState,
  puzzle: CryptogramData,
  rawPlainChar: string,
): CryptogramState {
  const active = state.activeCipherLetter;
  if (!active || state.lockedCipherLetters.includes(active)) return state;
  const plain = rawPlainChar.trim().toUpperCase();
  if (!/^[A-Z]$/.test(plain)) return state;

  const entry = getActiveCryptogramEntry(puzzle, state.entryIndex);
  const { orderedCipherLetters } = buildTruthCipherMaps(entry);

  const nextMappings = { ...state.mappings, [active]: plain };
  const nextActive = findNextOpenCipherLetter(
    orderedCipherLetters,
    nextMappings,
    state.lockedCipherLetters,
    active,
  );

  const tempState: CryptogramState = {
    ...state,
    mappings: nextMappings,
    activeCipherLetter: nextActive,
    undoStack: [...state.undoStack, { ...state.mappings }].slice(-MAX_UNDO_HISTORY),
    redoStack: [],
  };

  if (isCryptogramEntrySolved(tempState, puzzle) && !tempState.solvedEntryIds.includes(entry.id)) {
    return {
      ...tempState,
      solvedEntryIds: [...tempState.solvedEntryIds, entry.id],
    };
  }
  return tempState;
}

export function clearActiveCryptogramLetter(
  state: CryptogramState,
  puzzle: CryptogramData,
): CryptogramState {
  const active = state.activeCipherLetter;
  if (!active) return state;

  // 1. If the currently selected unlocked cipher letter has a mapping, erase it in place
  if (!state.lockedCipherLetters.includes(active) && state.mappings[active]) {
    const nextMappings = { ...state.mappings };
    delete nextMappings[active];
    return {
      ...state,
      mappings: nextMappings,
      undoStack: [...state.undoStack, { ...state.mappings }].slice(-MAX_UNDO_HISTORY),
      redoStack: [],
    };
  }

  // 2. Smart Backspace: when active cell is empty (e.g. after auto-advance), step backward
  // to the previous FILLED unlocked cipher letter and erase its assignment in one press!
  const entry = getActiveCryptogramEntry(puzzle, state.entryIndex);
  const { orderedCipherLetters } = buildTruthCipherMaps(entry);
  if (orderedCipherLetters.length === 0) return state;
  const idx = orderedCipherLetters.indexOf(active);
  const startIdx = idx >= 0 ? idx : 0;

  for (let offset = 1; offset <= orderedCipherLetters.length; offset++) {
    const prev =
      orderedCipherLetters[
        (startIdx - offset + orderedCipherLetters.length) % orderedCipherLetters.length
      ];
    if (!state.lockedCipherLetters.includes(prev) && state.mappings[prev]) {
      const nextMappings = { ...state.mappings };
      delete nextMappings[prev];
      return {
        ...state,
        mappings: nextMappings,
        activeCipherLetter: prev,
        undoStack: [...state.undoStack, { ...state.mappings }].slice(-MAX_UNDO_HISTORY),
        redoStack: [],
      };
    }
  }

  // 3. Fallback when nothing unlocked is filled: move focus back to previous unlocked cipher letter
  for (let offset = 1; offset <= orderedCipherLetters.length; offset++) {
    const prev =
      orderedCipherLetters[
        (startIdx - offset + orderedCipherLetters.length) % orderedCipherLetters.length
      ];
    if (!state.lockedCipherLetters.includes(prev)) {
      return prev === active ? state : { ...state, activeCipherLetter: prev };
    }
  }
  return state;
}

export function applyCryptogramHint(
  state: CryptogramState,
  puzzle: CryptogramData,
): { state: CryptogramState; revealedCipher: string | null; revealedPlain: string | null } {
  const entry = getActiveCryptogramEntry(puzzle, state.entryIndex);
  const { cipherToPlain, orderedCipherLetters } = buildTruthCipherMaps(entry);

  const isTargetable = (c: string) =>
    !state.lockedCipherLetters.includes(c) && state.mappings[c] !== cipherToPlain[c];

  const chosen =
    (state.activeCipherLetter && isTargetable(state.activeCipherLetter)
      ? state.activeCipherLetter
      : orderedCipherLetters.find(isTargetable)) ?? null;

  if (!chosen) return { state, revealedCipher: null, revealedPlain: null };

  const plain = cipherToPlain[chosen];
  const nextMappings = { ...state.mappings, [chosen]: plain };
  const nextLocked = [...state.lockedCipherLetters, chosen];
  const nextActive = findNextOpenCipherLetter(orderedCipherLetters, nextMappings, nextLocked, chosen);

  const nextState: CryptogramState = {
    ...state,
    mappings: nextMappings,
    lockedCipherLetters: nextLocked,
    activeCipherLetter: nextActive,
    hintsUsed: state.hintsUsed + 1,
    undoStack: [...state.undoStack, { ...state.mappings }].slice(-MAX_UNDO_HISTORY),
    redoStack: [],
  };

  if (isCryptogramEntrySolved(nextState, puzzle) && !nextState.solvedEntryIds.includes(entry.id)) {
    return {
      state: { ...nextState, solvedEntryIds: [...nextState.solvedEntryIds, entry.id] },
      revealedCipher: chosen,
      revealedPlain: plain,
    };
  }
  return { state: nextState, revealedCipher: chosen, revealedPlain: plain };
}

export function undoCryptogram(state: CryptogramState): CryptogramState {
  if (state.undoStack.length === 0) return state;
  const prev = state.undoStack[state.undoStack.length - 1];
  return {
    ...state,
    mappings: { ...prev },
    undoStack: state.undoStack.slice(0, -1),
    redoStack: [...state.redoStack, { ...state.mappings }].slice(-MAX_UNDO_HISTORY),
  };
}

export function redoCryptogram(state: CryptogramState): CryptogramState {
  if (state.redoStack.length === 0) return state;
  const next = state.redoStack[state.redoStack.length - 1];
  return {
    ...state,
    mappings: { ...next },
    undoStack: [...state.undoStack, { ...state.mappings }].slice(-MAX_UNDO_HISTORY),
    redoStack: state.redoStack.slice(0, -1),
  };
}

export function advanceCryptogramEntry(
  state: CryptogramState,
  puzzle: CryptogramData,
): CryptogramState {
  const nextIdx = (state.entryIndex + 1) % Math.max(1, puzzle.entries.length);
  return createInitialCryptogramState(puzzle, nextIdx, state.solvedEntryIds, state.hintsUsed);
}

export function computeCryptogramKeyboardStates(
  state: CryptogramState,
): Record<string, LetterKeyState> {
  const keyStates: Record<string, LetterKeyState> = {};
  const dupes = findDuplicatePlainMappings(state.mappings);

  for (const [cipher, plain] of Object.entries(state.mappings)) {
    if (state.lockedCipherLetters.includes(cipher)) {
      keyStates[plain] = 'correct';
    } else if (dupes.has(plain)) {
      keyStates[plain] = 'present';
    } else if (!keyStates[plain]) {
      keyStates[plain] = 'used';
    }
  }
  return keyStates;
}

export function computeCryptogramProgressPercent(
  state: CryptogramState,
  puzzle: CryptogramData,
): number {
  const entry = getActiveCryptogramEntry(puzzle, state.entryIndex);
  const { orderedCipherLetters } = buildTruthCipherMaps(entry);
  if (orderedCipherLetters.length === 0) return 0;
  if (isCryptogramEntrySolved(state, puzzle)) return 100;
  const filled = orderedCipherLetters.filter((c) => Boolean(state.mappings[c])).length;
  return Math.min(95, Math.round((filled / orderedCipherLetters.length) * 100));
}
