/**
 * Game #28: The Golden Thread (Winding 8-Way Theme Words + Golden Spangram)
 *
 * Pure deterministic Strands-inspired loom engine:
 *  - Exact 6x8 = 48-tile disjoint partition verification (zero overlaps, zero leftover tiles)
 *  - Edge-to-edge Golden Thread (Spangram) proof + 8-way adjacency path validator
 *  - Anti-tile-stealing canonical footprint matching (prevents stealing tiles from other theme words)
 *  - Verified English non-theme bonus word checker filling the 0/3 Brass Hint Spool
 *  - Two-tier non-spoiler Hint (Tier 1: dashed brass halo around word tiles; Tier 2: pulse first tile)
 *  - Full multi-step Undo/Redo (including post-solve)
 */

import {
  GOLDEN_THREAD_BONUS_WORDS_TEXT,
  GOLDEN_THREAD_SEED_BOARDS,
  type GoldenThreadBoard,
  type GoldenThreadData,
  type GoldenThreadWord,
  type ThreadCoord,
} from './seeds';

export { GOLDEN_THREAD_BONUS_WORDS_TEXT, GOLDEN_THREAD_SEED_BOARDS };
export type { GoldenThreadBoard, GoldenThreadData, GoldenThreadWord, ThreadCoord };

export const GOLDEN_THREAD_HINT_CHARGE_COST = 3;
export const GOLDEN_THREAD_MIN_WORD_LEN = 4;

export const DEFAULT_GOLDEN_THREAD_BONUS_SET: ReadonlySet<string> = new Set(
  GOLDEN_THREAD_BONUS_WORDS_TEXT.split(/\s+/).filter((w) => w.length >= GOLDEN_THREAD_MIN_WORD_LEN),
);

export const GOLDEN_THREAD_WIT = {
  tooShortQuip: 'Weave at least 4 connected letters.',
  alreadyFoundQuip: 'Already braided into the loom.',
  wrongPathQuip: 'Right word—trace its own untangled thread!',
  notInListQuip: 'Not in the loom ledger—try another weave.',
  bonusUsedQuip: 'Bonus word already spooled.',
  bonusReadyQuip: 'Brass Hint Spool full (3/3)—tap Hint Spool to spotlight a word!',
  spangramQuip: 'Golden Thread spun edge to edge!',
  winQuip: 'Every letter braided home—not a loose thread left.',
} as const;

export interface GoldenThreadSnapshot {
  foundWords: string[];
  spangramFound: boolean;
  /** True when the Golden Thread spangram was woven before any non-spangram theme word (`award-20-golden-weaver`). */
  spangramFoundFirst?: boolean;
  bonusWords: string[];
  hintCharge: number;
  hintWord: string | null;
  hintRevealFirst: boolean;
}

export interface GoldenThreadState {
  /** Found non-spangram theme words (uppercase) in discovery order */
  foundWords: string[];
  spangramFound: boolean;
  /** True when the Golden Thread spangram was woven before any non-spangram theme word (`award-20-golden-weaver`). */
  spangramFoundFirst?: boolean;
  /** Valid non-theme 4+ letter bonus words discovered on this board */
  bonusWords: string[];
  /** Current Brass Hint Spool charge (0..3) */
  hintCharge: number;
  /** Currently spotlighted unfound word (dashed brass halo, non-spoiler) */
  hintWord: string | null;
  /** Tier-2 hint: pulse the starting letter of hintWord */
  hintRevealFirst: boolean;
  undoStack: GoldenThreadSnapshot[];
  redoStack: GoldenThreadSnapshot[];
  hintsUsed: number;
  replayIndex: number;
  boardId?: string;
}

export interface LockedTileInfo {
  kind: 'spangram' | 'theme';
  word: string;
  /** Canonical path order index inside its word */
  stepIndex: number;
  /** Theme discovery index (0..N) */
  colorIndex: number;
}

export type GoldenThreadSubmitKind =
  | 'spangram'
  | 'theme-word'
  | 'bonus-word'
  | 'already-found'
  | 'bonus-already-used'
  | 'wrong-path'
  | 'locked-tile'
  | 'too-short'
  | 'invalid-path'
  | 'not-a-word';

export interface GoldenThreadSubmitResult {
  kind: GoldenThreadSubmitKind;
  word: string;
  state: GoldenThreadState;
  message: string;
}

export interface GoldenThreadHintResult {
  state: GoldenThreadState;
  action: 'already-solved' | 'need-charge' | 'halo-word' | 'pulse-first';
  targetWord: string | null;
  firstCoord: ThreadCoord | null;
}

export interface GoldenThreadEvaluation {
  foundThemeCount: number;
  totalThemeCount: number;
  foundTotalCount: number;
  totalWordsCount: number;
  spangramFound: boolean;
  lockedTileCount: number;
  totalTileCount: number;
  isSolved: boolean;
}

export interface PartitionAuditResult {
  valid: boolean;
  errors: string[];
  coveredCount: number;
  spangramSpansEdges: boolean;
}

const MAX_UNDO_STEPS = 80;

export function coordKey(r: number, c: number): string {
  return `${r},${c}`;
}

export function areCoordsAdjacent8(a: ThreadCoord, b: ThreadCoord): boolean {
  const dr = Math.abs(a[0] - b[0]);
  const dc = Math.abs(a[1] - b[1]);
  return (dr > 0 || dc > 0) && dr <= 1 && dc <= 1;
}

export function isValidSimplePath(path: readonly ThreadCoord[], rows: number, cols: number): boolean {
  if (path.length === 0) return false;
  const seen = new Set<string>();
  for (let i = 0; i < path.length; i++) {
    const [r, c] = path[i];
    if (!Number.isInteger(r) || !Number.isInteger(c)) return false;
    if (r < 0 || r >= rows || c < 0 || c >= cols) return false;
    const key = coordKey(r, c);
    if (seen.has(key)) return false;
    seen.add(key);
    if (i > 0 && !areCoordsAdjacent8(path[i - 1], path[i])) return false;
  }
  return true;
}

export function isSpangramEdgeToEdge(
  path: readonly ThreadCoord[],
  rows: number,
  cols: number,
): boolean {
  if (path.length < 2) return false;
  const touchesLeft = path.some(([, c]) => c === 0);
  const touchesRight = path.some(([, c]) => c === cols - 1);
  const touchesTop = path.some(([r]) => r === 0);
  const touchesBottom = path.some(([r]) => r === rows - 1);
  return (touchesLeft && touchesRight) || (touchesTop && touchesBottom);
}

export function spellThreadPath(
  board: Pick<GoldenThreadBoard, 'grid' | 'rows' | 'cols'>,
  path: readonly ThreadCoord[],
): string {
  let out = '';
  for (const [r, c] of path) {
    if (r >= 0 && r < board.rows && c >= 0 && c < board.cols) {
      out += board.grid[r]?.[c] ?? '';
    }
  }
  return out.toUpperCase();
}

export function validateExact48Partition(board: GoldenThreadBoard): PartitionAuditResult {
  const errors: string[] = [];
  const totalExpected = board.rows * board.cols;
  if (board.grid.length !== board.rows) {
    errors.push(`Grid row count ${board.grid.length} !== ${board.rows}`);
  }
  for (let r = 0; r < board.grid.length; r++) {
    if (board.grid[r].length !== board.cols) {
      errors.push(`Row ${r} length ${board.grid[r].length} !== ${board.cols}`);
    }
  }

  const covered = new Set<string>();
  const seenWords = new Set<string>();
  const allEntries: Array<{ label: string; entry: GoldenThreadWord }> = [
    { label: 'spangram', entry: board.spangram },
    ...board.themeWords.map((tw, idx) => ({ label: `theme[${idx}]`, entry: tw })),
  ];

  for (const { label, entry } of allEntries) {
    const word = entry.word.toUpperCase();
    if (seenWords.has(word)) {
      errors.push(`Duplicate word ${word}`);
    }
    seenWords.add(word);

    if (entry.path.length !== word.length) {
      errors.push(`${label} (${word}) path length ${entry.path.length} !== word length ${word.length}`);
    }
    if (!isValidSimplePath(entry.path, board.rows, board.cols)) {
      errors.push(`${label} (${word}) has non-adjacent, repeated, or out-of-bounds steps`);
    }
    const spelled = spellThreadPath(board, entry.path);
    if (spelled !== word) {
      errors.push(`${label} (${word}) path spells "${spelled}"`);
    }
    for (const [r, c] of entry.path) {
      const k = coordKey(r, c);
      if (covered.has(k)) {
        errors.push(`Tile overlap at (${r},${c}) in ${word}`);
      }
      covered.add(k);
    }
  }

  if (covered.size !== totalExpected) {
    errors.push(`Covered ${covered.size} tiles !== expected ${totalExpected}`);
  }

  const spangramSpansEdges = isSpangramEdgeToEdge(board.spangram.path, board.rows, board.cols);
  if (!spangramSpansEdges) {
    errors.push(`Spangram "${board.spangram.word}" does not touch opposite edges`);
  }

  return {
    valid: errors.length === 0,
    errors,
    coveredCount: covered.size,
    spangramSpansEdges,
  };
}

export function getGoldenThreadSeedPool(primary?: GoldenThreadData): GoldenThreadBoard[] {
  const pool: GoldenThreadBoard[] = [];
  const seen = new Set<string>();
  const add = (board: GoldenThreadBoard | undefined) => {
    if (!board || seen.has(board.id)) return;
    seen.add(board.id);
    pool.push({
      id: board.id,
      difficulty: board.difficulty,
      title: board.title,
      themeClue: board.themeClue,
      rows: board.rows,
      cols: board.cols,
      grid: board.grid,
      spangram: board.spangram,
      themeWords: board.themeWords,
      revealToast: board.revealToast,
    });
  };

  if (primary) {
    if (Array.isArray(primary.boards) && primary.boards.length > 0) {
      for (const extra of primary.boards) {
        add(extra);
      }
    } else {
      add(primary);
    }
  }
  for (const seed of GOLDEN_THREAD_SEED_BOARDS) {
    add(seed);
  }
  return pool;
}

function makeSnapshot(state: GoldenThreadState): GoldenThreadSnapshot {
  return {
    foundWords: [...state.foundWords],
    spangramFound: state.spangramFound,
    bonusWords: [...state.bonusWords],
    hintCharge: state.hintCharge,
    hintWord: state.hintWord,
    hintRevealFirst: state.hintRevealFirst,
  };
}

export function createInitialGoldenThreadState(replayIndex = 0): GoldenThreadState {
  return {
    foundWords: [],
    spangramFound: false,
    bonusWords: [],
    hintCharge: 0,
    hintWord: null,
    hintRevealFirst: false,
    undoStack: [],
    redoStack: [],
    hintsUsed: 0,
    replayIndex,
  };
}

export function hydrateGoldenThreadState(
  board: GoldenThreadBoard,
  saved: GoldenThreadState | null | undefined,
  replayIndex = 0,
): GoldenThreadState {
  if (!saved || (saved.boardId && saved.boardId !== board.id)) {
    return { ...createInitialGoldenThreadState(replayIndex), boardId: board.id };
  }
  const validThemeSet = new Set(board.themeWords.map((w) => w.word.toUpperCase()));
  const spangramWord = board.spangram.word.toUpperCase();

  const foundWords = Array.isArray(saved.foundWords)
    ? Array.from(
        new Set(
          saved.foundWords
            .filter((w): w is string => typeof w === 'string')
            .map((w) => w.toUpperCase())
            .filter((w) => validThemeSet.has(w)),
        ),
      )
    : [];

  const spangramFound = Boolean(saved.spangramFound);
  const bonusWords = Array.isArray(saved.bonusWords)
    ? Array.from(
        new Set(
          saved.bonusWords
            .filter((w): w is string => typeof w === 'string' && w.length >= GOLDEN_THREAD_MIN_WORD_LEN)
            .map((w) => w.toUpperCase()),
        ),
      )
    : [];

  const hintWordRaw = typeof saved.hintWord === 'string' ? saved.hintWord.toUpperCase() : null;
  const hintWordStillActive =
    hintWordRaw !== null &&
    ((validThemeSet.has(hintWordRaw) && !foundWords.includes(hintWordRaw)) ||
      (hintWordRaw === spangramWord && !spangramFound));

  const sanitizeSnapshot = (raw: unknown): GoldenThreadSnapshot | null => {
    if (!raw || typeof raw !== 'object') return null;
    const rec = raw as Partial<GoldenThreadSnapshot>;
    const fw = Array.isArray(rec.foundWords)
      ? rec.foundWords
          .filter((w): w is string => typeof w === 'string')
          .map((w) => w.toUpperCase())
          .filter((w) => validThemeSet.has(w))
      : [];
    const bw = Array.isArray(rec.bonusWords)
      ? rec.bonusWords
          .filter((w): w is string => typeof w === 'string')
          .map((w) => w.toUpperCase())
      : [];
    const hw = typeof rec.hintWord === 'string' ? rec.hintWord.toUpperCase() : null;
    return {
      foundWords: fw,
      spangramFound: Boolean(rec.spangramFound),
      bonusWords: bw,
      hintCharge:
        typeof rec.hintCharge === 'number'
          ? Math.max(0, Math.min(GOLDEN_THREAD_HINT_CHARGE_COST, Math.floor(rec.hintCharge)))
          : 0,
      hintWord: hw,
      hintRevealFirst: Boolean(rec.hintRevealFirst),
    };
  };

  const undoStack = Array.isArray(saved.undoStack)
    ? saved.undoStack
        .slice(-MAX_UNDO_STEPS)
        .map(sanitizeSnapshot)
        .filter((s): s is GoldenThreadSnapshot => s !== null)
    : [];
  const redoStack = Array.isArray(saved.redoStack)
    ? saved.redoStack
        .slice(-MAX_UNDO_STEPS)
        .map(sanitizeSnapshot)
        .filter((s): s is GoldenThreadSnapshot => s !== null)
    : [];

  return {
    foundWords,
    spangramFound,
    spangramFoundFirst: Boolean(saved.spangramFoundFirst),
    bonusWords,
    hintCharge:
      typeof saved.hintCharge === 'number'
        ? Math.max(0, Math.min(GOLDEN_THREAD_HINT_CHARGE_COST, Math.floor(saved.hintCharge)))
        : 0,
    hintWord: hintWordStillActive ? hintWordRaw : null,
    hintRevealFirst: hintWordStillActive ? Boolean(saved.hintRevealFirst) : false,
    undoStack,
    redoStack,
    hintsUsed: typeof saved.hintsUsed === 'number' && saved.hintsUsed >= 0 ? saved.hintsUsed : 0,
    replayIndex:
      typeof saved.replayIndex === 'number' && saved.replayIndex >= 0
        ? saved.replayIndex
        : replayIndex,
  };
}

export function getLockedTileMap(
  state: Pick<GoldenThreadState, 'foundWords' | 'spangramFound'>,
  board: GoldenThreadBoard,
): Map<string, LockedTileInfo> {
  const locked = new Map<string, LockedTileInfo>();
  if (state.spangramFound) {
    board.spangram.path.forEach(([r, c], idx) => {
      locked.set(coordKey(r, c), {
        kind: 'spangram',
        word: board.spangram.word.toUpperCase(),
        stepIndex: idx,
        colorIndex: -1,
      });
    });
  }
  const foundSet = new Set(state.foundWords.map((w) => w.toUpperCase()));
  board.themeWords.forEach((tw, themeIdx) => {
    const up = tw.word.toUpperCase();
    if (!foundSet.has(up)) return;
    tw.path.forEach(([r, c], stepIdx) => {
      locked.set(coordKey(r, c), {
        kind: 'theme',
        word: up,
        stepIndex: stepIdx,
        colorIndex: themeIdx,
      });
    });
  });
  return locked;
}

export function evaluateGoldenThread(
  state: Pick<GoldenThreadState, 'foundWords' | 'spangramFound'>,
  board: GoldenThreadBoard,
): GoldenThreadEvaluation {
  const totalThemeCount = board.themeWords.length;
  const foundThemeCount = state.foundWords.length;
  const foundTotalCount = foundThemeCount + (state.spangramFound ? 1 : 0);
  const totalWordsCount = totalThemeCount + 1;
  const locked = getLockedTileMap(state, board);
  const totalTileCount = board.rows * board.cols;
  const isSolved = state.spangramFound && foundThemeCount === totalThemeCount;
  return {
    foundThemeCount,
    totalThemeCount,
    foundTotalCount,
    totalWordsCount,
    spangramFound: state.spangramFound,
    lockedTileCount: locked.size,
    totalTileCount,
    isSolved,
  };
}

function sameCoordFootprint(a: readonly ThreadCoord[], b: readonly ThreadCoord[]): boolean {
  if (a.length !== b.length) return false;
  const setA = new Set(a.map(([r, c]) => coordKey(r, c)));
  if (setA.size !== b.length) return false;
  for (const [r, c] of b) {
    if (!setA.has(coordKey(r, c))) return false;
  }
  return true;
}

function isKnownBonusWord(word: string, extraLexicon?: readonly string[]): boolean {
  const up = word.toUpperCase();
  if (up.length < GOLDEN_THREAD_MIN_WORD_LEN) return false;
  if (DEFAULT_GOLDEN_THREAD_BONUS_SET.has(up)) return true;
  if (extraLexicon && extraLexicon.some((w) => w.toUpperCase() === up)) return true;
  return false;
}

/**
 * Validates and commits a traced/tapped coordinate path.
 * Enforces anti-tile-stealing exact tile-footprint matching for Spangram & Theme words
 * so a player can never accidentally consume a tile belonging to another unfound theme word.
 */
export function submitGoldenThreadPath(
  state: GoldenThreadState,
  board: GoldenThreadBoard,
  path: readonly ThreadCoord[],
  extraBonusLexicon?: readonly string[],
): GoldenThreadSubmitResult {
  if (!isValidSimplePath(path, board.rows, board.cols)) {
    return {
      kind: 'invalid-path',
      word: '',
      state,
      message: 'Connect neighboring tiles without repeating a letter.',
    };
  }

  const word = spellThreadPath(board, path);
  if (word.length < GOLDEN_THREAD_MIN_WORD_LEN) {
    return {
      kind: 'too-short',
      word,
      state,
      message: GOLDEN_THREAD_WIT.tooShortQuip,
    };
  }

  // Reject if path touches any already-locked tile
  const locked = getLockedTileMap(state, board);
  for (const [r, c] of path) {
    if (locked.has(coordKey(r, c))) {
      return {
        kind: 'locked-tile',
        word,
        state,
        message: GOLDEN_THREAD_WIT.alreadyFoundQuip,
      };
    }
  }

  const spangramWord = board.spangram.word.toUpperCase();
  if (word === spangramWord) {
    if (state.spangramFound) {
      return { kind: 'already-found', word, state, message: GOLDEN_THREAD_WIT.alreadyFoundQuip };
    }
    if (!sameCoordFootprint(path, board.spangram.path)) {
      return { kind: 'wrong-path', word, state, message: GOLDEN_THREAD_WIT.wrongPathQuip };
    }
    const nextState: GoldenThreadState = {
      ...state,
      spangramFound: true,
      spangramFoundFirst: state.spangramFoundFirst || state.foundWords.length === 0,
      hintWord: state.hintWord === spangramWord ? null : state.hintWord,
      hintRevealFirst: state.hintWord === spangramWord ? false : state.hintRevealFirst,
      undoStack: [...state.undoStack.slice(-(MAX_UNDO_STEPS - 1)), makeSnapshot(state)],
      redoStack: [],
    };
    return {
      kind: 'spangram',
      word,
      state: nextState,
      message: `Golden Thread · ${word}!`,
    };
  }

  // Check theme words
  const matchedTheme = board.themeWords.find((tw) => tw.word.toUpperCase() === word);
  if (matchedTheme) {
    const up = matchedTheme.word.toUpperCase();
    if (state.foundWords.includes(up)) {
      return { kind: 'already-found', word, state, message: GOLDEN_THREAD_WIT.alreadyFoundQuip };
    }
    if (!sameCoordFootprint(path, matchedTheme.path)) {
      return { kind: 'wrong-path', word, state, message: GOLDEN_THREAD_WIT.wrongPathQuip };
    }
    const clearingHint = state.hintWord === up;
    const nextState: GoldenThreadState = {
      ...state,
      foundWords: [...state.foundWords, up],
      hintWord: clearingHint ? null : state.hintWord,
      hintRevealFirst: clearingHint ? false : state.hintRevealFirst,
      undoStack: [...state.undoStack.slice(-(MAX_UNDO_STEPS - 1)), makeSnapshot(state)],
      redoStack: [],
    };
    return {
      kind: 'theme-word',
      word: up,
      state: nextState,
      message: `${up} braided into the loom!`,
    };
  }

  // Check verified non-theme English bonus words (charges the Brass Hint Spool 0/3)
  if (isKnownBonusWord(word, extraBonusLexicon)) {
    if (state.bonusWords.includes(word)) {
      return {
        kind: 'bonus-already-used',
        word,
        state,
        message: GOLDEN_THREAD_WIT.bonusUsedQuip,
      };
    }
    const nextCharge = Math.min(GOLDEN_THREAD_HINT_CHARGE_COST, state.hintCharge + 1);
    const nextState: GoldenThreadState = {
      ...state,
      bonusWords: [...state.bonusWords, word],
      hintCharge: nextCharge,
      undoStack: [...state.undoStack.slice(-(MAX_UNDO_STEPS - 1)), makeSnapshot(state)],
      redoStack: [],
    };
    return {
      kind: 'bonus-word',
      word,
      state: nextState,
      message:
        nextCharge >= GOLDEN_THREAD_HINT_CHARGE_COST
          ? GOLDEN_THREAD_WIT.bonusReadyQuip
          : `+1 Hint Spool (${nextCharge}/${GOLDEN_THREAD_HINT_CHARGE_COST}) · ${word}`,
    };
  }

  return {
    kind: 'not-a-word',
    word,
    state,
    message: GOLDEN_THREAD_WIT.notInListQuip,
  };
}

/**
 * Non-spoiler 2-tier Hint:
 *  - Tier 1: Encircles all tiles of 1 unfound theme word in a dashed burnished-brass halo (never spells it out!).
 *  - Tier 2 (if a halo hint is already active): Pulses the starting tile of that hinted word!
 *
 * When `useSpoolCharge` is true (player clicked the on-page Brass Hint Spool), requires hintCharge >= 3
 * and spends the 3 charges cleanly. When false (Shell Hint button), activates directly.
 */
export function applyGoldenThreadHint(
  state: GoldenThreadState,
  board: GoldenThreadBoard,
  useSpoolCharge = false,
): GoldenThreadHintResult {
  const ev = evaluateGoldenThread(state, board);
  if (ev.isSolved) {
    return { state, action: 'already-solved', targetWord: null, firstCoord: null };
  }
  if (useSpoolCharge && state.hintCharge < GOLDEN_THREAD_HINT_CHARGE_COST) {
    return { state, action: 'need-charge', targetWord: null, firstCoord: null };
  }

  const nextCharge = useSpoolCharge ? 0 : state.hintCharge;
  const nextHintsUsed = useSpoolCharge ? state.hintsUsed : state.hintsUsed + 1;

  // If a halo hint is already active on an unfound word, upgrade to Tier 2 (pulse start tile!)
  if (state.hintWord) {
    const activeEntry =
      board.spangram.word.toUpperCase() === state.hintWord
        ? board.spangram
        : board.themeWords.find((tw) => tw.word.toUpperCase() === state.hintWord);
    const stillUnfound =
      activeEntry &&
      (activeEntry === board.spangram
        ? !state.spangramFound
        : !state.foundWords.includes(activeEntry.word.toUpperCase()));
    if (activeEntry && stillUnfound) {
      if (!state.hintRevealFirst) {
        const nextState: GoldenThreadState = {
          ...state,
          hintCharge: nextCharge,
          hintRevealFirst: true,
          hintsUsed: nextHintsUsed,
          undoStack: [...state.undoStack.slice(-(MAX_UNDO_STEPS - 1)), makeSnapshot(state)],
          redoStack: [],
        };
        return {
          state: nextState,
          action: 'pulse-first',
          targetWord: activeEntry.word.toUpperCase(),
          firstCoord: activeEntry.path[0] ?? null,
        };
      }
      // Tier 2 already active on this word — advance to another unfound word if one exists,
      // otherwise keep Tier 2 pulsing without regressing back to Tier 1!
      const otherUnfound = board.themeWords
        .filter(
          (tw) =>
            !state.foundWords.includes(tw.word.toUpperCase()) &&
            tw.word.toUpperCase() !== state.hintWord,
        )
        .sort((a, b) => a.word.length - b.word.length);
      const nextPick =
        otherUnfound[0] ??
        (!state.spangramFound && board.spangram.word.toUpperCase() !== state.hintWord
          ? board.spangram
          : null);
      if (!nextPick) {
        return {
          state,
          action: 'pulse-first',
          targetWord: activeEntry.word.toUpperCase(),
          firstCoord: activeEntry.path[0] ?? null,
        };
      }
      const nextTarget = nextPick.word.toUpperCase();
      const nextState: GoldenThreadState = {
        ...state,
        hintCharge: nextCharge,
        hintWord: nextTarget,
        hintRevealFirst: false,
        hintsUsed: nextHintsUsed,
        undoStack: [...state.undoStack.slice(-(MAX_UNDO_STEPS - 1)), makeSnapshot(state)],
        redoStack: [],
      };
      return {
        state: nextState,
        action: 'halo-word',
        targetWord: nextTarget,
        firstCoord: nextPick.path[0] ?? null,
      };
    }
  }

  // Pick next unfound theme word (shortest unfound first for casual-smart delight; spangram last)
  const unfoundThemes = board.themeWords
    .filter((tw) => !state.foundWords.includes(tw.word.toUpperCase()))
    .sort((a, b) => a.word.length - b.word.length);

  const pick = unfoundThemes[0] ?? (!state.spangramFound ? board.spangram : null);
  if (!pick) {
    return { state, action: 'already-solved', targetWord: null, firstCoord: null };
  }

  const targetWord = pick.word.toUpperCase();
  const nextState: GoldenThreadState = {
    ...state,
    hintCharge: nextCharge,
    hintWord: targetWord,
    hintRevealFirst: false,
    hintsUsed: nextHintsUsed,
    undoStack: [...state.undoStack.slice(-(MAX_UNDO_STEPS - 1)), makeSnapshot(state)],
    redoStack: [],
  };
  return {
    state: nextState,
    action: 'halo-word',
    targetWord,
    firstCoord: pick.path[0] ?? null,
  };
}

export function undoGoldenThread(state: GoldenThreadState): GoldenThreadState {
  if (state.undoStack.length === 0) return state;
  const prev = state.undoStack[state.undoStack.length - 1];
  return {
    ...state,
    foundWords: [...prev.foundWords],
    spangramFound: prev.spangramFound,
    bonusWords: [...prev.bonusWords],
    hintCharge: prev.hintCharge,
    hintWord: prev.hintWord,
    hintRevealFirst: prev.hintRevealFirst,
    undoStack: state.undoStack.slice(0, -1),
    redoStack: [...state.redoStack.slice(-(MAX_UNDO_STEPS - 1)), makeSnapshot(state)],
  };
}

export function redoGoldenThread(state: GoldenThreadState): GoldenThreadState {
  if (state.redoStack.length === 0) return state;
  const next = state.redoStack[state.redoStack.length - 1];
  return {
    ...state,
    foundWords: [...next.foundWords],
    spangramFound: next.spangramFound,
    bonusWords: [...next.bonusWords],
    hintCharge: next.hintCharge,
    hintWord: next.hintWord,
    hintRevealFirst: next.hintRevealFirst,
    undoStack: [...state.undoStack.slice(-(MAX_UNDO_STEPS - 1)), makeSnapshot(state)],
    redoStack: state.redoStack.slice(0, -1),
  };
}

export function computeGoldenThreadProgressPercent(
  state: Pick<GoldenThreadState, 'foundWords' | 'spangramFound'>,
  board: GoldenThreadBoard,
): number {
  const ev = evaluateGoldenThread(state, board);
  if (ev.isSolved) return 100;
  if (ev.totalTileCount <= 0) return 0;
  return Math.min(99, Math.round((ev.lockedTileCount / ev.totalTileCount) * 100));
}
