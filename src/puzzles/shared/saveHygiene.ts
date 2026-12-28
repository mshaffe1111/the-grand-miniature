/**
 * Sprint 5 Performance & Storage Hygiene (`SPRINT5_PERFORMANCE_AUDIT.md`):
 *
 * Stateful puzzle engines maintain rich 40–120 step `undoStack` / `redoStack`
 * histories in RAM so players get instant multi-step Undo/Redo during play
 * (even post-solve!). Serializing those full grid snapshot histories into
 * `localStorage` on every move inflates 100+ saved pages to ~4.5 MB, risking
 * mobile `QuotaExceededError`.
 *
 * `stripTransientUndoForSave` produces a shallow persisted envelope with empty
 * `undoStack: []` and `redoStack: []` strictly for `onStateChange(...)` while
 * leaving live React state (`stateRef.current` / `setState`) completely untouched!
 */

export function stripTransientUndoForSave<T extends object>(state: T): T {
  const rec = state as Record<string, unknown>;
  const hasUndo = Array.isArray(rec.undoStack) && rec.undoStack.length > 0;
  const hasRedo = Array.isArray(rec.redoStack) && rec.redoStack.length > 0;
  if (!hasUndo && !hasRedo) {
    return state;
  }
  return {
    ...state,
    ...(Array.isArray(rec.undoStack) ? { undoStack: [] } : {}),
    ...(Array.isArray(rec.redoStack) ? { redoStack: [] } : {}),
  };
}

/**
 * Belt-and-suspenders save-bleed guard (`[P1-MAJOR-SPRINT5-SAVE-REINDEX-BLEED]`):
 * Stamps `boardId` onto persisted multi-board envelopes alongside stripping transient
 * undo/redo stacks so saved grid coordinates can NEVER bleed onto another board.
 */
export function withBoardSaveStamp<T extends object>(state: T, boardId: string): T {
  const stripped = stripTransientUndoForSave(state);
  const rec = stripped as Record<string, unknown>;
  if (rec.boardId === boardId) {
    return stripped;
  }
  return {
    ...stripped,
    boardId,
  };
}

/**
 * Resolves a saved multi-board index by `saved.boardId` first (immune to pack expansions
 * or index shifts), falling back to clamped `saved.replayIndex ?? 0`.
 */
export function resolveSavedBoardIndex<T extends { id: string }>(
  pool: readonly T[],
  saved: { replayIndex?: number; boardId?: string } | null | undefined,
): number {
  if (pool.length === 0) return 0;
  if (saved?.boardId) {
    const byId = pool.findIndex((b) => b.id === saved.boardId);
    if (byId >= 0) return byId;
  }
  return Math.min(Math.max(0, saved?.replayIndex ?? 0), pool.length - 1);
}

/**
 * Resolves a saved entry/hive index for multi-entry engines (`wordle`, `hangman`,
 * `cryptogram`, `letter-wheel`) by matching `saved.boardId` against `getId(entry)` first,
 * falling back to clamped `fallbackIdx`.
 */
export function resolveSavedEntryIndex<T>(
  entries: readonly T[],
  getId: (entry: T) => string,
  saved: { boardId?: string } | null | undefined,
  fallbackIdx: number,
): number {
  if (entries.length === 0) return 0;
  if (saved?.boardId) {
    const byId = entries.findIndex((entry) => getId(entry) === saved.boardId);
    if (byId >= 0) return byId;
  }
  return Math.min(Math.max(0, fallbackIdx), entries.length - 1);
}

/**
 * Universal zero-bleed save guard (`[P1][CAMPAIGN-LAZY-ENGINES-MISSING-BOARDID-GUARD]`):
 * If `saved` carries a non-empty `boardId` that does NOT match `targetBoardId`,
 * discards `saved` (`null`) so stale grid/letter progress can NEVER bleed onto another board.
 * Legacy pre-Sprint-6 saves without `boardId` still hydrate cleanly and get stamped on next save.
 */
export function guardSavedStateForBoard<T extends object>(
  saved: T | null | undefined,
  targetBoardId: string,
): T | null | undefined {
  if (!saved) return saved;
  const bid = (saved as { boardId?: unknown }).boardId;
  if (typeof bid === 'string' && bid.length > 0 && bid !== targetBoardId) {
    return null;
  }
  return saved;
}

/**
 * Returns true while a lazy replay chunk is still loading AND the persisted save
 * appears to reference a lazy board (by index >= basePool.length OR by a boardId not in basePool).
 */
export function isSavedBoardPendingLazy<T extends { id: string }>(
  basePool: readonly T[],
  saved: { replayIndex?: number; boardId?: string } | null | undefined,
  lazyLoading: boolean,
): boolean {
  if (!lazyLoading || !saved) return false;
  if ((saved.replayIndex ?? 0) >= basePool.length) return true;
  if (saved.boardId && !basePool.some((b) => b.id === saved.boardId)) return true;
  return false;
}

export interface SmoothOrderedBoard {
  id: string;
  difficulty?: string;
}

/**
 * Canonical Casual-Smart Adult tier rank (`SPRINT6_DIFFICULTY_RAMP_AUDIT.md` §5.1):
 *   0: breezy / easy
 *   1: medium (also default fallback for missing/unrecognized labels)
 *   2: sharp
 *   3: spicy
 *   4: master
 */
export function getDifficultyTierRank(difficulty?: string): number {
  const norm = (difficulty ?? '').trim().toLowerCase();
  if (norm === 'breezy' || norm === 'easy') return 0;
  if (norm === 'medium') return 1;
  if (norm === 'sharp') return 2;
  if (norm === 'spicy') return 3;
  if (norm === 'master') return 4;
  return 1;
}

/**
 * Stable canonical index order: ascending tier rank (`breezy/easy -> master`),
 * strictly tie-broken by original frozen array index (`a - b`).
 */
export function buildSmoothDifficultyOrder<T extends SmoothOrderedBoard>(
  pool: readonly T[],
): number[] {
  return pool
    .map((_, idx) => idx)
    .sort((a, b) => {
      const rankDiff =
        getDifficultyTierRank(pool[a]?.difficulty) -
        getDifficultyTierRank(pool[b]?.difficulty);
      return rankDiff !== 0 ? rankDiff : a - b;
    });
}

/**
 * Picks the next board index in smooth `breezy/easy -> medium -> sharp -> spicy -> master`
 * order WITHOUT mutating `pool` indices (preserving Pass 38 `0..N-1` save stability!):
 *
 * 1. Post-solve flow (`currentBoard.id` in `solvedSet`): scans `smoothOrder` from rank-0 start
 *    and returns the FIRST unsolved index `idx !== safeCurrent`.
 * 2. Manual skip flow (`currentBoard.id` not in `solvedSet`): scans strictly forward from
 *    `pos = smoothOrder.indexOf(safeCurrent)` so repeatedly skipping unsolved boards never ping-pongs.
 * 3. All-boards-solved wrap: advances strictly forward `smoothOrder[(pos + 1) % n]`.
 */
export function pickNextSmoothBoardIndex<T extends SmoothOrderedBoard>(
  pool: readonly T[],
  currentIdx: number,
  solvedBoardIds?: readonly string[] | ReadonlySet<string>,
): number {
  const n = pool.length;
  if (n <= 1) return 0;

  const safeCurrent = Math.min(Math.max(0, Math.floor(currentIdx)), n - 1);
  const solvedSet =
    solvedBoardIds instanceof Set
      ? solvedBoardIds
      : new Set<string>(solvedBoardIds ?? []);
  const smoothOrder = buildSmoothDifficultyOrder(pool);
  const pos = Math.max(0, smoothOrder.indexOf(safeCurrent));
  const currentSolved = solvedSet.has(pool[safeCurrent].id);

  if (currentSolved) {
    let minUnsolvedRank = Number.POSITIVE_INFINITY;
    for (let i = 0; i < n; i++) {
      const cand = smoothOrder[i];
      if (cand !== safeCurrent && !solvedSet.has(pool[cand].id)) {
        const rank = getDifficultyTierRank(pool[cand]?.difficulty);
        if (rank < minUnsolvedRank) minUnsolvedRank = rank;
      }
    }
    const currentRank = getDifficultyTierRank(pool[safeCurrent]?.difficulty);
    // [P2-LOGIC-A1-P05-NEXT-INDEX]: When a player jumped past lower-tier warm-ups onto board #2+
    // (e.g. Jumble #3/74 sharp), advance forward to #4/74 instead of kicking backward to #1!
    const nextSeq = safeCurrent + 1;
    if (
      safeCurrent > 0 &&
      minUnsolvedRank < currentRank &&
      nextSeq < n &&
      !solvedSet.has(pool[nextSeq].id) &&
      getDifficultyTierRank(pool[nextSeq]?.difficulty) <= currentRank + 1
    ) {
      return nextSeq;
    }
    if (Number.isFinite(minUnsolvedRank)) {
      // Scan strictly forward from `pos` in smoothOrder so solving #3 advances to same-tier #4
      // instead of jumping backward to #2, while still prioritizing lower-tier warm-ups first.
      for (let step = 1; step < n; step++) {
        const cand = smoothOrder[(pos + step) % n];
        if (
          cand !== safeCurrent &&
          !solvedSet.has(pool[cand].id) &&
          getDifficultyTierRank(pool[cand]?.difficulty) === minUnsolvedRank
        ) {
          return cand;
        }
      }
    }
  } else {
    for (let step = 1; step < n; step++) {
      const cand = smoothOrder[(pos + step) % n];
      if (cand !== safeCurrent && !solvedSet.has(pool[cand].id)) {
        return cand;
      }
    }
  }

  return smoothOrder[(pos + 1) % n];
}

/**
 * Formats the post-solve Arcade CTA button cleanly so non-sequential smooth-ramp
 * jumps (e.g., jumping from #3/74 to unsolved warm-up #1/74) announce their tier
 * explicitly (`Next Breezy (#1/74) →`) instead of looking like an off-by-one counter!
 */
export function formatNextSmoothBoardCta<T extends SmoothOrderedBoard>(
  pool: readonly T[],
  currentIdx: number,
  nextIdx: number,
  solvedCount: number,
  allSolved: boolean,
): string {
  const n = pool.length;
  if (allSolved || n <= 1) {
    return `Replay Board (1/${Math.max(1, n)}) →`;
  }
  const safeCur = Math.min(Math.max(0, Math.floor(currentIdx)), n - 1);
  const safeNext = Math.min(Math.max(0, Math.floor(nextIdx)), n - 1);
  if (safeCur === 0 && solvedCount <= 1) {
    return `Next Board (${Math.min(solvedCount + 1, n)}/${n}) →`;
  }
  if (safeNext === (safeCur + 1) % n) {
    return `Next Board (${safeNext + 1}/${n}) →`;
  }
  const meta = getDifficultyBadgeMeta(pool[safeNext]?.difficulty);
  const tierTitle = meta.label.charAt(0) + meta.label.slice(1).toLowerCase();
  return `Next ${tierTitle} (#${safeNext + 1}/${n}) →`;
}

/**
 * Pass 51 strict linear sequential next-board selector:
 * Scans strictly forward `(currentIdx + 1) % n` returning the next unsolved index
 * in exact `#1 -> #2 -> #3 -> ... -> #N` book order (wrapping cleanly if all are solved),
 * guaranteeing zero out-of-order jumps (`#7 -> #9`, `#10 -> #12`).
 */
export function pickNextSequentialBoardIndex<T extends { id: string }>(
  pool: readonly T[],
  currentIdx: number,
  solvedBoardIds?: readonly string[] | ReadonlySet<string>,
): number {
  const n = pool.length;
  if (n <= 1) return 0;
  const safeCur = Math.min(Math.max(0, Math.floor(currentIdx)), n - 1);
  const solvedSet =
    solvedBoardIds instanceof Set
      ? solvedBoardIds
      : new Set<string>(solvedBoardIds ?? []);
  for (let step = 1; step < n; step++) {
    const cand = (safeCur + step) % n;
    if (!solvedSet.has(pool[cand].id)) {
      return cand;
    }
  }
  return (safeCur + 1) % n;
}

/**
 * Formats an exact sequential post-solve CTA (`Next Board (#8/74) →` or `Replay #1/74 →`)
 * that always agrees 100% with `pickNextSequentialBoardIndex` and `boardSessionBridge.nextIndex`.
 */
export function formatNextSequentialBoardCta(
  total: number,
  nextIdx: number,
  allSolved: boolean,
  noun = 'Board',
): string {
  const n = Math.max(1, total);
  if (allSolved || n <= 1) {
    return `Replay #1/${n} →`;
  }
  const safeNext = Math.min(Math.max(0, Math.floor(nextIdx)), n - 1);
  return `Next ${noun} (${safeNext + 1}/${n}) →`;
}

/**
 * Formats a concise, editorial, >=12px-ready difficulty tier badge label & accent ink
 * for Arcade I & II header ribbons (`14/14` Arcade parity).
 */
export function getDifficultyBadgeMeta(difficulty?: string): {
  label: string;
  inkColor: string;
  borderColor: string;
  bgColor: string;
} {
  const norm = (difficulty ?? '').trim().toLowerCase();
  if (norm === 'breezy') {
    return { label: 'BREEZY', inkColor: '#1E5A3B', borderColor: '#6EA082', bgColor: '#EDF5EF' };
  }
  if (norm === 'easy') {
    return { label: 'EASY', inkColor: '#1E5A3B', borderColor: '#6EA082', bgColor: '#EDF5EF' };
  }
  if (norm === 'sharp') {
    return { label: 'SHARP', inkColor: '#735318', borderColor: '#B89242', bgColor: '#F7EFE0' };
  }
  if (norm === 'spicy') {
    return { label: 'SPICY', inkColor: '#9E2A22', borderColor: '#C4685E', bgColor: '#FBECE9' };
  }
  if (norm === 'master') {
    return { label: 'MASTER', inkColor: '#5B2542', borderColor: '#9A6380', bgColor: '#F4EAF0' };
  }
  return { label: 'MEDIUM', inkColor: '#254A73', borderColor: '#6C8CAF', bgColor: '#EEF3F8' };
}

/**
 * Merges a newly solved board ID into an immutable `solvedBoardIds` array (deduped).
 */
export function appendSolvedBoardId(
  existing: readonly string[] | undefined,
  boardId: string,
): string[] {
  if (!boardId) return existing ? [...existing] : [];
  if (existing && existing.includes(boardId)) return [...existing];
  return [...(existing ?? []), boardId];
}

/**
 * Strips legacy `"Bonus"` wording from board/gallery titles so Board #2..#N
 * read cleanly as first-class numbered puzzles (`"5×5 Mini: Star Prism"` instead of
 * `"Observatory Bonus 5×5: Star Prism"` or `"Bonus Sprint 5×5: Velvet Lapel"`).
 */
export function sanitizeBoardTitle(raw: string): string {
  if (!raw) return '';
  return raw
    .replace(/\bBonus\s+Sprint\s+5[×x]5:\s*/gi, '5×5 Mini: ')
    .replace(/\bBonus\s+Mini\s*#?(\d+)/gi, 'Mini #$1')
    .replace(/\bBonus\s+Sight-Puns\b/gi, 'Sight-Puns')
    .replace(/\bBonus\s+(?=\d+[×x]\d+)/gi, '')
    .replace(/\bBonus\s+/gi, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/**
 * Removes accidental answer-spoiler phrases (e.g. `"crossing PRISM and BRIDE"`,
 * `"anchored by ENCORES"`, `"featuring ... LIGNE"`) from crossword author notes
 * before displaying them alongside an active grid.
 */
export function sanitizeCrosswordAuthorNote(
  raw: string | undefined,
  kind: 'mini-crossword' | 'classic-crossword' = 'mini-crossword',
): string {
  const fallback =
    kind === 'classic-crossword'
      ? 'Symmetrical 7×7 classic crossword with crisp everyday crossings.'
      : 'Crisp 5×5 interlocking mini crossword.';
  if (!raw) return fallback;
  const cleaned = sanitizeBoardTitle(raw);
  if (
    /\b(?:crossing|anchored\s+by|featuring)\b[^.!?]*\b[A-Z]{3,}\b/.test(cleaned) ||
    /\b[A-Z]{4,}\s+and\s+[A-Z]{4,}\b/.test(cleaned)
  ) {
    return fallback;
  }
  return cleaned || fallback;
}


