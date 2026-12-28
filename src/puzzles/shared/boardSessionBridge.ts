/**
 * Lightweight, zero-content-import session bridge connecting the 29 multi-puzzle
 * engines with BookShell's Game Pack Shelf & in-game `#N/Total` board picker.
 *
 * Supports:
 * - Cross-mount board jumps (`requestJumpToBoard` from Home Shelf before a view mounts,
 *   including lazy-loaded indices beyond `basePool.length`).
 * - Live in-mount board jumps (`subscribeBoardJump` from the in-game `#5/65` picker).
 * - Live pool summary publication (`publishBoardPoolSummary` / `getBoardPoolSummary` /
 *   `subscribeBoardPoolSummary`) with per-board solved memory across reloads.
 */

import { useEffect, useRef } from 'react';
import type { PuzzleSolvedPayload } from '../../contracts';

export interface BoardPoolSummaryItem {
  index: number;
  id: string;
  title: string;
  difficulty?: string;
  mode?: 'maze' | 'zip';
  solved: boolean;
}

export interface BoardPoolSummaryInput {
  currentIndex: number;
  total: number;
  nextIndex?: number;
  items: BoardPoolSummaryItem[];
}

export interface BoardPoolSummary extends BoardPoolSummaryInput {
  puzzleId: string;
  nextIndex: number;
}

export const BOARD_JUMP_WINDOW_EVENT = 'grand-miniature:board-jump';
const SOLVED_BOARDS_STORAGE_KEY = 'gm_board_session_solved_v1';

const pendingJumps = new Map<string, number>();
const jumpSubscribers = new Map<string, Set<(boardIndex: number) => void>>();
const poolSummaries = new Map<string, BoardPoolSummary>();
const summarySubscribers = new Map<string, Set<() => void>>();
const solvedBoardsMemory = new Map<string, Set<string>>();
const boardDraftsMemory = new Map<string, unknown>();
let solvedBoardsHydrated = false;

export function saveBoardDraft<T>(puzzleId: string, boardId: string, state: T): void {
  if (!puzzleId || !boardId) return;
  boardDraftsMemory.set(`${puzzleId}::${boardId}`, state);
}

export function loadBoardDraft<T>(puzzleId: string, boardId: string): T | null {
  if (!puzzleId || !boardId) return null;
  const val = boardDraftsMemory.get(`${puzzleId}::${boardId}`);
  return (val as T | undefined) ?? null;
}

export function clearBoardDraft(puzzleId: string, boardId: string): void {
  if (!puzzleId || !boardId) return;
  boardDraftsMemory.delete(`${puzzleId}::${boardId}`);
}

function hydrateSolvedBoardsFromStorage(): void {
  if (solvedBoardsHydrated) return;
  solvedBoardsHydrated = true;
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const raw = window.localStorage.getItem(SOLVED_BOARDS_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return;
    for (const [puzzleId, list] of Object.entries(parsed)) {
      if (Array.isArray(list)) {
        const clean = new Set(list.filter((v): v is string => typeof v === 'string' && v.length > 0));
        if (clean.size > 0) solvedBoardsMemory.set(puzzleId, clean);
      }
    }
  } catch {
    // Ignore storage read errors in restricted contexts
  }
}

function persistSolvedBoardsToStorage(): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const out: Record<string, string[]> = {};
    for (const [puzzleId, set] of solvedBoardsMemory.entries()) {
      if (set.size > 0) out[puzzleId] = Array.from(set);
    }
    window.localStorage.setItem(SOLVED_BOARDS_STORAGE_KEY, JSON.stringify(out));
  } catch {
    // Ignore storage write quota errors
  }
}

export function getSolvedBoardIdsForPuzzle(puzzleId: string): ReadonlySet<string> {
  hydrateSolvedBoardsFromStorage();
  return solvedBoardsMemory.get(puzzleId) ?? new Set<string>();
}

function computeSequentialNextIndex(
  items: readonly BoardPoolSummaryItem[],
  currentIndex: number,
): number {
  const n = items.length;
  if (n <= 1) return 0;
  const safeCur = Math.min(Math.max(0, Math.floor(currentIndex)), n - 1);
  for (let step = 1; step < n; step++) {
    const cand = (safeCur + step) % n;
    if (!items[cand]?.solved) return cand;
  }
  return (safeCur + 1) % n;
}

export function markBoardIdSolved(puzzleId: string, boardId: string): void {
  if (!puzzleId || !boardId) return;
  hydrateSolvedBoardsFromStorage();
  let set = solvedBoardsMemory.get(puzzleId);
  if (!set) {
    set = new Set<string>();
    solvedBoardsMemory.set(puzzleId, set);
  }
  const newlyAdded = !set.has(boardId);
  if (newlyAdded) {
    set.add(boardId);
    persistSolvedBoardsToStorage();
  }

  // Keep cached pool summary in sync immediately and notify BookShell subscribers!
  const existing = poolSummaries.get(puzzleId);
  if (existing) {
    let changed = false;
    const nextItems = existing.items.map((item) => {
      if (item.id === boardId && !item.solved) {
        changed = true;
        return { ...item, solved: true };
      }
      return item;
    });
    if (changed) {
      poolSummaries.set(puzzleId, {
        ...existing,
        nextIndex: computeSequentialNextIndex(nextItems, existing.currentIndex),
        items: nextItems,
      });
      notifySummarySubscribers(puzzleId);
      return;
    }
  }
  if (newlyAdded) {
    notifySummarySubscribers(puzzleId);
  }
}

function notifySummarySubscribers(puzzleId: string): void {
  const subs = summarySubscribers.get(puzzleId);
  if (subs) {
    for (const cb of Array.from(subs)) cb();
  }
  const wildcardSubs = summarySubscribers.get('*');
  if (wildcardSubs) {
    for (const cb of Array.from(wildcardSubs)) cb();
  }
}

/**
 * Request an immediate or deferred jump to a specific 0-based `boardIndex` for `puzzleId`.
 * Stores the pending index AND notifies any mounted subscriber + dispatches a window CustomEvent.
 */
export function requestJumpToBoard(puzzleId: string, boardIndex: number): void {
  if (!puzzleId || !Number.isFinite(boardIndex)) return;
  const clamped = Math.max(0, Math.floor(boardIndex));
  pendingJumps.set(puzzleId, clamped);

  const subs = jumpSubscribers.get(puzzleId);
  if (subs && subs.size > 0) {
    for (const cb of Array.from(subs)) {
      cb(clamped);
    }
  }

  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    try {
      window.dispatchEvent(
        new CustomEvent(BOARD_JUMP_WINDOW_EVENT, {
          detail: { puzzleId, boardIndex: clamped },
        }),
      );
    } catch {
      // Ignore environments without CustomEvent constructor
    }
  }
}

/**
 * Peek at a pending jump index without consuming it.
 */
export function peekPendingBoardJump(puzzleId: string): number | null {
  const val = pendingJumps.get(puzzleId);
  return typeof val === 'number' ? val : null;
}

/**
 * Consume a pending board jump for `puzzleId`.
 * When `maxAvailableLength` is provided and the pending index is beyond currently loaded
 * boards (`pending >= maxAvailableLength`), it returns `null` WITHOUT deleting the pending
 * request so the view can consume it once lazy boards finish loading.
 */
export function consumePendingBoardJump(
  puzzleId: string,
  maxAvailableLength?: number,
): number | null {
  const val = pendingJumps.get(puzzleId);
  if (typeof val !== 'number') return null;
  if (typeof maxAvailableLength === 'number' && val >= maxAvailableLength) {
    return null;
  }
  pendingJumps.delete(puzzleId);
  return val;
}

/**
 * Subscribe a mounted puzzle view to live `requestJumpToBoard(puzzleId, idx)` events.
 */
export function subscribeBoardJump(
  puzzleId: string,
  cb: (boardIndex: number) => void,
): () => void {
  let set = jumpSubscribers.get(puzzleId);
  if (!set) {
    set = new Set();
    jumpSubscribers.set(puzzleId, set);
  }
  set.add(cb);
  return () => {
    const cur = jumpSubscribers.get(puzzleId);
    if (!cur) return;
    cur.delete(cb);
    if (cur.size === 0) jumpSubscribers.delete(puzzleId);
  };
}

/**
 * Publish the active puzzle view's current board pool summary for BookShell's
 * `#N/Total` board picker and Home Game Pack Shelf.
 */
export function publishBoardPoolSummary(
  puzzleId: string,
  summary: BoardPoolSummaryInput,
): void {
  if (!puzzleId) return;
  hydrateSolvedBoardsFromStorage();
  const knownSolved = solvedBoardsMemory.get(puzzleId);
  const mergedItems: BoardPoolSummaryItem[] = summary.items.map((item) => ({
    ...item,
    solved: Boolean(item.solved || (knownSolved && knownSolved.has(item.id))),
  }));

  const computedNextIndex =
    typeof summary.nextIndex === 'number' && mergedItems.length > 0
      ? Math.min(Math.max(0, Math.floor(summary.nextIndex)), mergedItems.length - 1)
      : computeSequentialNextIndex(mergedItems, summary.currentIndex);

  const prev = poolSummaries.get(puzzleId);
  if (
    prev &&
    prev.currentIndex === summary.currentIndex &&
    prev.total === summary.total &&
    prev.nextIndex === computedNextIndex &&
    prev.items.length === mergedItems.length &&
    prev.items.every(
      (p, i) =>
        p.index === mergedItems[i].index &&
        p.id === mergedItems[i].id &&
        p.title === mergedItems[i].title &&
        p.difficulty === mergedItems[i].difficulty &&
        p.mode === mergedItems[i].mode &&
        p.solved === mergedItems[i].solved,
    )
  ) {
    return;
  }

  poolSummaries.set(puzzleId, {
    puzzleId,
    currentIndex: summary.currentIndex,
    total: summary.total,
    nextIndex: computedNextIndex,
    items: mergedItems,
  });
  notifySummarySubscribers(puzzleId);
}

/**
 * Read the latest published board pool summary for `puzzleId` (or `null` if not yet published).
 */
export function getBoardPoolSummary(puzzleId: string): BoardPoolSummary | null {
  return poolSummaries.get(puzzleId) ?? null;
}

/**
 * Subscribe to updates of `puzzleId`'s board pool summary (pass `'*'` to observe all pages).
 */
export function subscribeBoardPoolSummary(
  puzzleId: string,
  cb: () => void,
): () => void {
  let set = summarySubscribers.get(puzzleId);
  if (!set) {
    set = new Set();
    summarySubscribers.set(puzzleId, set);
  }
  set.add(cb);
  return () => {
    const cur = summarySubscribers.get(puzzleId);
    if (!cur) return;
    cur.delete(cb);
    if (cur.size === 0) summarySubscribers.delete(puzzleId);
  };
}

/**
 * Reusable React hook for multi-puzzle views to:
 *  1. Publish their live `BoardPoolSummary` cleanly on index/pool/solved changes.
 *  2. Mark the active board solved in durable session memory whenever `isCurrentSolved` is true.
 *  3. Consume pending jumps (both immediate and lazy-deferred) and subscribe to live picker jumps.
 */
export interface UseBoardSessionBridgeOptions {
  puzzleId: string;
  currentIndex: number;
  nextIndex?: number;
  items: BoardPoolSummaryItem[];
  isCurrentSolved: boolean;
  lazyLoading?: boolean;
  onJumpToBoard: (boardIndex: number) => void;
}

export function useBoardSessionBridge({
  puzzleId,
  currentIndex,
  nextIndex,
  items,
  isCurrentSolved,
  lazyLoading = false,
  onJumpToBoard,
}: UseBoardSessionBridgeOptions): void {
  const onJumpRef = useRef(onJumpToBoard);
  onJumpRef.current = onJumpToBoard;
  const currentIndexRef = useRef(currentIndex);
  currentIndexRef.current = currentIndex;
  const totalRef = useRef(items.length);
  totalRef.current = items.length;
  const lazyLoadingRef = useRef(lazyLoading);
  lazyLoadingRef.current = lazyLoading;

  // Record solved board ID in durable solved-set memory
  const activeId = items[currentIndex]?.id;
  useEffect(() => {
    if (isCurrentSolved && activeId) {
      markBoardIdSolved(puzzleId, activeId);
    }
  }, [activeId, isCurrentSolved, puzzleId]);

  // Publish live board pool summary for BookShell picker & shelf
  useEffect(() => {
    publishBoardPoolSummary(puzzleId, {
      currentIndex,
      total: items.length,
      ...(typeof nextIndex === 'number' ? { nextIndex } : {}),
      items,
    });
  }, [currentIndex, isCurrentSolved, items, nextIndex, puzzleId]);

  // Consume pending jumps on mount and whenever lazy boards finish arriving
  useEffect(() => {
    const total = items.length;
    if (total <= 0) return;
    const pending = peekPendingBoardJump(puzzleId);
    if (pending === null) return;
    if (lazyLoading && pending >= total) {
      // Wait for lazy pool to finish loading before jumping
      return;
    }
    const consumed = consumePendingBoardJump(puzzleId);
    if (consumed !== null) {
      const clamped = Math.min(Math.max(0, consumed), total - 1);
      // Re-entering the exact board already hydrated from savedState MUST NOT wipe in-progress work!
      if (clamped === currentIndexRef.current) return;
      onJumpRef.current(clamped);
    }
  }, [items.length, lazyLoading, puzzleId]);

  // Subscribe to live jumps while mounted (e.g., from in-game #N/Total picker)
  useEffect(() => {
    return subscribeBoardJump(puzzleId, (targetIndex) => {
      const total = totalRef.current;
      if (total <= 0) return;
      if (lazyLoadingRef.current && targetIndex >= total) {
        // Leave pending in map until lazyLoading completes
        return;
      }
      consumePendingBoardJump(puzzleId);
      const clamped = Math.min(Math.max(0, targetIndex), total - 1);
      if (clamped === currentIndexRef.current) return;
      onJumpRef.current(clamped);
    });
  }, [puzzleId]);
}

/**
 * Atomically marks `boardId` solved in `boardSessionBridge` (synchronously BEFORE
 * `BookShell.handleSolved` executes!) and forwards `boardId` & `difficulty` into
 * `onSolved(...)` for Bronze/Silver/Gold Trophy Cabinet credit.
 */
export function notifyBoardSolved(
  onSolved: (payload: PuzzleSolvedPayload) => void,
  payload: PuzzleSolvedPayload & { boardId?: string; difficulty?: string },
): void {
  if (payload.boardId) {
    markBoardIdSolved(payload.puzzleId, payload.boardId);
  }
  onSolved(payload as PuzzleSolvedPayload);
}

/**
 * Test-only reset helper for deterministic Vitest runs.
 */
export function resetBoardSessionBridgeForTests(): void {
  pendingJumps.clear();
  jumpSubscribers.clear();
  poolSummaries.clear();
  summarySubscribers.clear();
  solvedBoardsMemory.clear();
  boardDraftsMemory.clear();
  solvedBoardsHydrated = false;
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.removeItem(SOLVED_BOARDS_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }
}
