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
