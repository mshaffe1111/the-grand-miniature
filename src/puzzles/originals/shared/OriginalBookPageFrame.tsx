import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  PRINT_PALETTE,
  PRINT_TYPOGRAPHY,
  type FoleyCueId,
  type OriginalBookStubData,
  type PuzzlePageProps,
} from '../../../contracts';
import {
  getSolvedBoardIdsForPuzzle,
  loadBoardDraft,
  notifyBoardSolved,
  publishBoardPoolSummary,
  saveBoardDraft,
  useBoardSessionBridge,
  type BoardPoolSummaryItem,
} from '../../shared/boardSessionBridge';
import {
  resolveSavedBoardIndex,
  withBoardSaveStamp,
} from '../../shared/saveHygiene';
import { useStaleSolvedSelfHeal } from '../../shared/useStaleSolvedSelfHeal';
import { PUZZLE_CSS_TOKENS } from '../../shared/puzzleThemeVars';
import {
  formatOriginalDifficulty,
  type OriginalBoardBase,
  type OriginalKind,
  type OriginalSavedEnvelope,
} from './types';

export const GRAND_MINIATURE_SHARE_URL = 'https://mshaffe1111.github.io/the-grand-miniature/';

function computeNextUnsolvedBoardIndex(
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

export interface OriginalSolveMetrics {
  summaryLine: string;
  shareLine: string;
  parMet?: boolean;
}

export interface OriginalBookChildRenderProps<TBoard extends OriginalBoardBase, TState> {
  board: TBoard;
  boardIndex: number;
  totalBoards: number;
  state: TState;
  isStateAligned: boolean;
  /** True immediately when board reaches solved state (locks further board edits). */
  isSolved: boolean;
  /** True once any celebratory animation delay (e.g. Bit-Cascade 280ms post-wave glow) has settled. */
  isSolveSettled: boolean;
  canUndo: boolean;
  onUndo: () => void;
  setState: React.Dispatch<React.SetStateAction<TState>>;
  commitState: (next: TState, progressPercent?: number) => void;
  onResetBoard: () => void;
  onNextBoard: () => void;
  hasNextBoard: boolean;
}

export interface OriginalBookPageFrameProps<TBoard extends OriginalBoardBase, TState extends { boardId: string }> {
  kind: OriginalKind;
  singularName: string;
  boards: readonly TBoard[];
  pageProps: PuzzlePageProps<OriginalBookStubData, OriginalSavedEnvelope<TState>>;
  createInitialState: (board: TBoard) => TState;
  hydrateState?: (board: TBoard, raw: TState | undefined) => TState;
  isSolved: (state: TState, board: TBoard) => boolean;
  canUndo: (state: TState) => boolean;
  applyUndo: (state: TState, board: TBoard) => TState;
  computeProgressPercent: (state: TState, board: TBoard) => number;
  buildSolveMetrics: (state: TState, board: TBoard, boardNumber: number) => OriginalSolveMetrics;
  /** Optional delay before firing `onSolved` / Victory ribbon (e.g. Bit-Cascade 280ms post-wave target glow!) */
  getSolveDelayMs?: (state: TState, board: TBoard) => number;
  /** Optional foley cues fired right when `onSolved` settles (defaults to `['success_chime']`) */
  solveFoleyCues?: readonly FoleyCueId[];
  /** Optional hook called right after an engine Undo (e.g. Sum-Twin cursor snap / Self-Count focus snap!) */
  onAfterUndo?: (prevState: TState, nextState: TState, board: TBoard) => void;
  /** Optional hook called right after Reset or Board switch */
  onBoardResetOrSwitch?: (board: TBoard, boardIndex: number) => void;
  /** Optional extra suffix in Context Strip label (e.g. `Par 5`) */
  getContextExtra?: (board: TBoard, state: TState) => string | null;
  renderStage: (ctx: OriginalBookChildRenderProps<TBoard, TState>) => React.ReactNode;
}

/**
 * Shared Flagship BookShell Adapter for all 8 promoted 64-board Original Puzzles:
 *  - Full `useBoardSessionBridge` (`#1..#64` GamePackShelf jump + StrictMode pass-2 safety)
 *  - `DEF-S7-05` `boardId` alignment guard + per-board keyed `solvedBoardKeyRef` (zero false-solve!)
 *  - `useStaleSolvedSelfHeal` + `Clear Page` / `savedState -> null` zero-softlock reset
 *  - Pure skill `0 Hints` (`canHint: false`, `hintsUsed: 0`), `onKeyboardSpecChange({ kind: 'none' })`
 *  - Opaque `CompletionRibbon` `Next <Game> (#N+1) ->` + Admire fallback `[data-next-puzzle-btn="true"]`
 *  - Spoiler-free `shareText` payload & TrophyEngine Bronze/Silver/Gold auto-credit
 */
export function OriginalBookPageFrame<
  TBoard extends OriginalBoardBase,
  TState extends { boardId: string },
>({
  kind,
  singularName,
  boards,
  pageProps,
  createInitialState,
  hydrateState,
  isSolved: evaluateIsSolved,
  canUndo: evaluateCanUndo,
  applyUndo,
  computeProgressPercent,
  buildSolveMetrics,
  getSolveDelayMs,
  solveFoleyCues,
  onAfterUndo,
  onBoardResetOrSwitch,
  getContextExtra,
  renderStage,
}: OriginalBookPageFrameProps<TBoard, TState>): React.ReactElement {
  const {
    puzzle,
    savedState,
    solved: externalSolved,
    viewportMode,
    onStateChange,
    onKeyboardSpecChange,
    onCapabilitiesChange,
    onContextStripChange,
    onPlayFoley,
    onSolved,
    registerHandle,
  } = pageProps;

  const hydrateForIndex = useCallback(
    (idx: number, env: OriginalSavedEnvelope<TState> | null | undefined): TState => {
      const b = boards[idx] ?? boards[0];
      const fromSaved =
        env && env.inner && env.inner.boardId === b.id ? env.inner : undefined;
      if (fromSaved) {
        return hydrateState ? hydrateState(b, fromSaved) : fromSaved;
      }
      const draft = loadBoardDraft<TState>(puzzle.id, b.id);
      if (draft && draft.boardId === b.id) {
        return hydrateState ? hydrateState(b, draft) : draft;
      }
      return createInitialState(b);
    },
    [boards, createInitialState, hydrateState, puzzle.id],
  );

  const [replayIndex, setReplayIndex] = useState<number>(() =>
    resolveSavedBoardIndex(boards, savedState),
  );
  const [innerState, setInnerState] = useState<TState>(() =>
    hydrateForIndex(resolveSavedBoardIndex(boards, savedState), savedState),
  );
  const [solvedIdsLocal, setSolvedIdsLocal] = useState<string[]>(() => {
    const merged = new Set<string>(getSolvedBoardIdsForPuzzle(puzzle.id));
    if (Array.isArray(savedState?.solvedBoardIds)) {
      for (const id of savedState.solvedBoardIds) {
        if (typeof id === 'string' && id.length > 0) merged.add(id);
      }
    }
    return Array.from(merged);
  });
  const [parGoldIds, setParGoldIds] = useState<string[]>(() =>
    Array.isArray(savedState?.parGoldBoardIds) ? savedState.parGoldBoardIds.slice() : [],
  );

  const safeIndex = Math.min(Math.max(0, replayIndex), Math.max(0, boards.length - 1));
  const activeBoard = boards[safeIndex] ?? boards[0];
  const isStateAligned = innerState.boardId === activeBoard.id;
  const effectiveState = useMemo(
    () => (isStateAligned ? innerState : createInitialState(activeBoard)),
    [activeBoard, createInitialState, innerState, isStateAligned],
  );
  const isSolvedNow = useMemo(
    () => isStateAligned && evaluateIsSolved(effectiveState, activeBoard),
    [activeBoard, effectiveState, evaluateIsSolved, isStateAligned],
  );

  const callbacksRef = useRef({
    createInitialState,
    hydrateState,
    evaluateIsSolved,
    evaluateCanUndo,
    applyUndo,
    computeProgressPercent,
    buildSolveMetrics,
    getSolveDelayMs,
    solveFoleyCues,
    onAfterUndo,
    onBoardResetOrSwitch,
    onStateChange,
    onPlayFoley,
    onSolved,
  });
  callbacksRef.current = {
    createInitialState,
    hydrateState,
    evaluateIsSolved,
    evaluateCanUndo,
    applyUndo,
    computeProgressPercent,
    buildSolveMetrics,
    getSolveDelayMs,
    solveFoleyCues,
    onAfterUndo,
    onBoardResetOrSwitch,
    onStateChange,
    onPlayFoley,
    onSolved,
  };

  const [solveCeremonyReady, setSolveCeremonyReady] = useState<boolean>(() => isSolvedNow);
  const [redoCount, setRedoCount] = useState<number>(0);

  const stateRef = useRef(effectiveState);
  stateRef.current = effectiveState;
  const redoStackRef = useRef<TState[]>([]);
  const boardRef = useRef(activeBoard);
  boardRef.current = activeBoard;
  const replayIndexRef = useRef(safeIndex);
  replayIndexRef.current = safeIndex;
  const solvedIdsRef = useRef(solvedIdsLocal);
  solvedIdsRef.current = solvedIdsLocal;
  const parGoldIdsRef = useRef(parGoldIds);
  parGoldIdsRef.current = parGoldIds;
  const startedAtRef = useRef<number>(Date.now());
  const solvedBoardKeyRef = useRef<string | null>(
    isSolvedNow ? `${puzzle.id}:${activeBoard.id}` : null,
  );
  const solveTimerRef = useRef<number | null>(null);
  const prevSavedStateRef = useRef<OriginalSavedEnvelope<TState> | null | undefined>(savedState);

  const clearSolveTimer = useCallback(() => {
    if (solveTimerRef.current !== null) {
      window.clearTimeout(solveTimerRef.current);
      solveTimerRef.current = null;
    }
  }, []);

  useEffect(() => () => clearSolveTimer(), [clearSolveTimer]);

  const buildEnvelope = useCallback(
    (
      nextInner: TState,
      idx: number,
      board: TBoard,
      extraSolvedId?: string,
      extraParGoldId?: string,
    ): OriginalSavedEnvelope<TState> => {
      const nextSolved = extraSolvedId
        ? Array.from(new Set([...solvedIdsRef.current, extraSolvedId]))
        : solvedIdsRef.current;
      const nextPar = extraParGoldId
        ? Array.from(new Set([...parGoldIdsRef.current, extraParGoldId]))
        : parGoldIdsRef.current;
      return withBoardSaveStamp(
        {
          boardId: board.id,
          replayIndex: idx,
          solvedBoardIds: nextSolved,
          parGoldBoardIds: nextPar,
          inner: nextInner,
        },
        board.id,
      );
    },
    [],
  );

  const buildPoolItems = useCallback(
    (solvedList: readonly string[]): BoardPoolSummaryItem[] => {
      const solvedSet = new Set<string>(solvedList);
      for (const id of getSolvedBoardIdsForPuzzle(puzzle.id)) solvedSet.add(id);
      return boards.map((b, idx) => ({
        index: idx,
        id: b.id,
        title: b.title,
        difficulty: b.difficulty,
        solved: solvedSet.has(b.id),
      }));
    },
    [boards, puzzle.id],
  );

  const poolItems = useMemo(
    () => buildPoolItems(solvedIdsLocal),
    [buildPoolItems, solvedIdsLocal],
  );

  const jumpToBoard = useCallback(
    (targetIdx: number) => {
      clearSolveTimer();
      const clamped = Math.min(Math.max(0, targetIdx), Math.max(0, boards.length - 1));
      const targetBoard = boards[clamped] ?? boards[0];
      // Persist draft of outgoing board before switching
      saveBoardDraft(puzzle.id, boardRef.current.id, stateRef.current);

      const draft = loadBoardDraft<TState>(puzzle.id, targetBoard.id);
      const nextInner =
        draft && draft.boardId === targetBoard.id
          ? hydrateState
            ? hydrateState(targetBoard, draft)
            : draft
          : createInitialState(targetBoard);

      const alreadySolved = callbacksRef.current.evaluateIsSolved(nextInner, targetBoard);
      solvedBoardKeyRef.current = alreadySolved ? `${puzzle.id}:${targetBoard.id}` : null;
      startedAtRef.current = Date.now();
      replayIndexRef.current = clamped;
      boardRef.current = targetBoard;
      stateRef.current = nextInner;
      redoStackRef.current = [];
      setRedoCount(0);
      setSolveCeremonyReady(alreadySolved);
      setReplayIndex(clamped);
      setInnerState(nextInner);
      callbacksRef.current.onBoardResetOrSwitch?.(targetBoard, clamped);

      const prog = alreadySolved
        ? 100
        : callbacksRef.current.computeProgressPercent(nextInner, targetBoard);
      callbacksRef.current.onStateChange(buildEnvelope(nextInner, clamped, targetBoard), prog);
      const nextItems = buildPoolItems(solvedIdsRef.current);
      publishBoardPoolSummary(puzzle.id, {
        currentIndex: clamped,
        total: boards.length,
        nextIndex: computeNextUnsolvedBoardIndex(nextItems, clamped),
        items: nextItems,
      });
    },
    [boards, buildEnvelope, buildPoolItems, clearSolveTimer, hydrateState, createInitialState, puzzle.id],
  );

  const handleResetBoard = useCallback(() => {
    clearSolveTimer();
    const curBoard = boardRef.current;
    const curIdx = replayIndexRef.current;
    const fresh = callbacksRef.current.createInitialState(curBoard);
    saveBoardDraft(puzzle.id, curBoard.id, fresh);
    solvedBoardKeyRef.current = null;
    startedAtRef.current = Date.now();
    stateRef.current = fresh;
    redoStackRef.current = [];
    setRedoCount(0);
    setSolveCeremonyReady(false);
    setInnerState(fresh);
    callbacksRef.current.onBoardResetOrSwitch?.(curBoard, curIdx);
    callbacksRef.current.onPlayFoley('page_flip');
    callbacksRef.current.onStateChange(buildEnvelope(fresh, curIdx, curBoard), 0);
  }, [buildEnvelope, clearSolveTimer, puzzle.id]);

  const handleUndo = useCallback(() => {
    const curState = stateRef.current;
    const curBoard = boardRef.current;
    if (curState.boardId !== curBoard.id || !callbacksRef.current.evaluateCanUndo(curState)) return;
    clearSolveTimer();
    const nextInner = callbacksRef.current.applyUndo(curState, curBoard);
    redoStackRef.current = [...redoStackRef.current, curState];
    setRedoCount(redoStackRef.current.length);
    saveBoardDraft(puzzle.id, curBoard.id, nextInner);
    stateRef.current = nextInner;
    if (!callbacksRef.current.evaluateIsSolved(nextInner, curBoard)) {
      solvedBoardKeyRef.current = null;
      setSolveCeremonyReady(false);
    }
    setInnerState(nextInner);
    callbacksRef.current.onAfterUndo?.(curState, nextInner, curBoard);
    callbacksRef.current.onPlayFoley('pencil_tap', { pitchRate: 0.9 });
    callbacksRef.current.onStateChange(
      buildEnvelope(nextInner, replayIndexRef.current, curBoard),
      callbacksRef.current.computeProgressPercent(nextInner, curBoard),
    );
  }, [buildEnvelope, clearSolveTimer, puzzle.id]);

  const handleRedo = useCallback(() => {
    const stack = redoStackRef.current;
    const curBoard = boardRef.current;
    if (stack.length === 0) return;
    const nextInner = stack[stack.length - 1];
    if (!nextInner || nextInner.boardId !== curBoard.id) {
      redoStackRef.current = [];
      setRedoCount(0);
      return;
    }
    clearSolveTimer();
    redoStackRef.current = stack.slice(0, -1);
    setRedoCount(redoStackRef.current.length);
    saveBoardDraft(puzzle.id, curBoard.id, nextInner);
    stateRef.current = nextInner;
    setInnerState(nextInner);
    callbacksRef.current.onPlayFoley('pencil_tap', { pitchRate: 1.06 });
    callbacksRef.current.onStateChange(
      buildEnvelope(nextInner, replayIndexRef.current, curBoard),
      callbacksRef.current.computeProgressPercent(nextInner, curBoard),
    );
  }, [buildEnvelope, clearSolveTimer, puzzle.id]);

  const commitState = useCallback(
    (nextInner: TState, overrideProgress?: number) => {
      const curBoard = boardRef.current;
      const curIdx = replayIndexRef.current;
      if (redoStackRef.current.length > 0) {
        redoStackRef.current = [];
        setRedoCount(0);
      }
      saveBoardDraft(puzzle.id, curBoard.id, nextInner);
      stateRef.current = nextInner;
      setInnerState(nextInner);
      const pct =
        typeof overrideProgress === 'number'
          ? overrideProgress
          : callbacksRef.current.computeProgressPercent(nextInner, curBoard);
      callbacksRef.current.onStateChange(buildEnvelope(nextInner, curIdx, curBoard), pct);
    },
    [buildEnvelope, puzzle.id],
  );

  // Sync external Clear Page / savedState -> null reset cleanly (zero softlock!)
  useEffect(() => {
    const prev = prevSavedStateRef.current;
    prevSavedStateRef.current = savedState;
    if (prev && savedState === null) {
      clearSolveTimer();
      const curBoard = boardRef.current;
      const fresh = callbacksRef.current.createInitialState(curBoard);
      saveBoardDraft(puzzle.id, curBoard.id, fresh);
      solvedBoardKeyRef.current = null;
      startedAtRef.current = Date.now();
      stateRef.current = fresh;
      redoStackRef.current = [];
      setRedoCount(0);
      setSolveCeremonyReady(false);
      setInnerState(fresh);
      callbacksRef.current.onBoardResetOrSwitch?.(curBoard, replayIndexRef.current);
    }
  }, [clearSolveTimer, puzzle.id, savedState]);

  // Self-heal stale externalSolved flag when viewing an unsolved board
  useStaleSolvedSelfHeal({
    externalSolved,
    isSolvedNow,
    healKey: `${puzzle.id}:${safeIndex}`,
    getEnvelope: () => buildEnvelope(stateRef.current, replayIndexRef.current, boardRef.current),
    getProgressPercent: () => computeProgressPercent(stateRef.current, boardRef.current),
    onStateChange,
  });

  const nextTargetIndex = useMemo(
    () => computeNextUnsolvedBoardIndex(poolItems, safeIndex),
    [poolItems, safeIndex],
  );
  const allBoardsSolved = useMemo(
    () => poolItems.length > 0 && poolItems.every((item) => item.solved),
    [poolItems],
  );

  // Bridge with GamePackShelf (#1..#64) and BookShell board picker
  useBoardSessionBridge({
    puzzleId: puzzle.id,
    currentIndex: safeIndex,
    nextIndex: nextTargetIndex,
    items: poolItems,
    isCurrentSolved: isSolvedNow,
    onJumpToBoard: jumpToBoard,
  });

  // Tell BookShell to suppress generic shell keyboard (each original owns its tactile input!)
  useEffect(() => {
    onKeyboardSpecChange({ kind: 'none' });
  }, [onKeyboardSpecChange]);

  // Publish live Undo, Redo & 0-Hint capabilities to BookShell's bottom action bar
  const canUndoNow = isStateAligned && evaluateCanUndo(effectiveState);
  const canRedoNow = isStateAligned && redoCount > 0;
  useEffect(() => {
    onCapabilitiesChange({
      canUndo: canUndoNow,
      canRedo: canRedoNow,
      canHint: false,
      isZoomed: false,
    });
  }, [canRedoNow, canUndoNow, onCapabilitiesChange]);

  // Publish concise 1-line Folio context strip (always full "Spicy", never "Spcy"!)
  const extraContext = getContextExtra?.(activeBoard, effectiveState) ?? null;
  useEffect(() => {
    const diffLabel = formatOriginalDifficulty(activeBoard.difficulty);
    onContextStripChange({
      label: extraContext ? `#${safeIndex + 1} · ${diffLabel} · ${extraContext}` : `#${safeIndex + 1} · ${diffLabel}`,
      text: activeBoard.title,
      counter: `${safeIndex + 1}/${boards.length}`,
    });
  }, [activeBoard, boards.length, extraContext, onContextStripChange, safeIndex]);

  useEffect(() => () => onContextStripChange(null), [onContextStripChange]);

  // Register BookShell bottom bar Undo / Redo / Clear Page handle (originals are pure-skill 0-hint, 0-zoom)
  useEffect(() => {
    const unsupportedCapability = (): void => undefined;
    registerHandle({
      undo: handleUndo,
      redo: handleRedo,
      reset: handleResetBoard,
      requestHint: unsupportedCapability,
      zoomReset: unsupportedCapability,
    });
    return () => registerHandle(null);
  }, [handleRedo, handleResetBoard, handleUndo, registerHandle]);

  // Fire solve ceremony cleanly on every unsolved -> solved transition!
  // DEF-S7-11: Whenever `isSolvedNow` returns to `false` (via Undo, Backspace, Reset, or edit),
  // clear `solvedBoardKeyRef` + any pending timer immediately so re-solving ALWAYS fires `onSolved` fresh!
  useEffect(() => {
    const key = `${puzzle.id}:${activeBoard.id}`;
    if (!isStateAligned) return;
    if (!isSolvedNow) {
      clearSolveTimer();
      if (solvedBoardKeyRef.current === key) {
        solvedBoardKeyRef.current = null;
      }
      setSolveCeremonyReady(false);
      return;
    }
    if (solvedBoardKeyRef.current === key) return;
    solvedBoardKeyRef.current = key;

    const finalizeSolve = () => {
      solveTimerRef.current = null;
      const curState = stateRef.current;
      const curBoard = boardRef.current;
      const curIdx = replayIndexRef.current;
      if (curState.boardId !== curBoard.id || !callbacksRef.current.evaluateIsSolved(curState, curBoard)) {
        return;
      }

      const cues = callbacksRef.current.solveFoleyCues ?? ['success_chime'];
      for (const cue of cues) {
        callbacksRef.current.onPlayFoley(cue);
      }
      setSolveCeremonyReady(true);

      const metrics = callbacksRef.current.buildSolveMetrics(curState, curBoard, curIdx + 1);
      const nextSolved = Array.from(new Set([...solvedIdsRef.current, curBoard.id]));
      const nextPar = metrics.parMet
        ? Array.from(new Set([...parGoldIdsRef.current, curBoard.id]))
        : parGoldIdsRef.current;
      solvedIdsRef.current = nextSolved;
      parGoldIdsRef.current = nextPar;
      setSolvedIdsLocal(nextSolved);
      if (metrics.parMet) setParGoldIds(nextPar);

      callbacksRef.current.onStateChange(
        buildEnvelope(curState, curIdx, curBoard, curBoard.id, metrics.parMet ? curBoard.id : undefined),
        100,
      );
      const nextItems = buildPoolItems(nextSolved);
      publishBoardPoolSummary(puzzle.id, {
        currentIndex: curIdx,
        total: boards.length,
        nextIndex: computeNextUnsolvedBoardIndex(nextItems, curIdx),
        items: nextItems,
      });

      const shareText = `${metrics.shareLine}\n${GRAND_MINIATURE_SHARE_URL}`;
      notifyBoardSolved(callbacksRef.current.onSolved, {
        puzzleId: puzzle.id,
        elapsedMs: Math.max(500, Date.now() - startedAtRef.current),
        hintsUsed: 0,
        summaryLine: metrics.summaryLine,
        boardId: curBoard.id,
        difficulty: curBoard.difficulty,
        parMet: metrics.parMet,
        shareText,
      });
    };

    const delayMs = callbacksRef.current.getSolveDelayMs
      ? Math.max(0, callbacksRef.current.getSolveDelayMs(effectiveState, activeBoard))
      : 0;
    if (delayMs > 0) {
      clearSolveTimer();
      solveTimerRef.current = window.setTimeout(finalizeSolve, delayMs);
    } else {
      finalizeSolve();
    }
  }, [
    activeBoard,
    boards.length,
    buildEnvelope,
    buildPoolItems,
    clearSolveTimer,
    effectiveState,
    isSolvedNow,
    isStateAligned,
    puzzle.id,
  ]);

  const hasNextBoard = !allBoardsSolved && boards.length > 1;
  const handleNextBoard = useCallback(() => {
    const nextIdx = computeNextUnsolvedBoardIndex(
      buildPoolItems(solvedIdsRef.current),
      replayIndexRef.current,
    );
    callbacksRef.current.onPlayFoley('page_flip');
    jumpToBoard(nextIdx);
  }, [buildPoolItems, jumpToBoard]);

  const isLandscape = viewportMode === 'landscape';

  return (
    <div
      data-original-book-page={kind}
      data-board-id={activeBoard.id}
      data-board-number={safeIndex + 1}
      data-board-difficulty={formatOriginalDifficulty(activeBoard.difficulty)}
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'flex-start',
        width: '100%',
        height: '100%',
        minHeight: 0,
        minWidth: 0,
        overflowX: 'hidden',
        overflowY: 'auto',
        boxSizing: 'border-box',
        padding: isLandscape ? '2px 4px' : '4px 6px',
        color: PUZZLE_CSS_TOKENS.ink,
        fontFamily: PRINT_TYPOGRAPHY.uiFamily,
      }}
    >
      <div
        style={{
          margin: 'auto 0',
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: isLandscape ? '4px' : '6px',
          boxSizing: 'border-box',
        }}
      >
        {/* Clean 1-line subtitle cue on Portrait & Desktop (omitted in tight 844x390 Landscape to protect board height) */}
        {!isLandscape && activeBoard.subtitle && (
          <div
            style={{
              fontSize: '12.5px',
              lineHeight: 1.28,
              color: PUZZLE_CSS_TOKENS.graphite,
              textAlign: 'center',
              maxWidth: '460px',
              padding: '0 6px',
            }}
          >
            {activeBoard.subtitle}
          </div>
        )}

        {renderStage({
          board: activeBoard,
          boardIndex: safeIndex,
          totalBoards: boards.length,
          state: effectiveState,
          isStateAligned,
          isSolved: isSolvedNow,
          isSolveSettled: isSolvedNow && solveCeremonyReady,
          canUndo: canUndoNow,
          onUndo: handleUndo,
          setState: setInnerState,
          commitState,
          onResetBoard: handleResetBoard,
          onNextBoard: handleNextBoard,
          hasNextBoard,
        })}

        {/* Standalone Next progression button (auto-suppressed while CompletionRibbon or BookShell Admire bar is open via book.css!) */}
        {isSolvedNow && solveCeremonyReady && (
          <button
            type="button"
            data-next-puzzle-btn="true"
            onClick={handleNextBoard}
            style={{
              minHeight: '44px',
              padding: '0 16px',
              marginTop: '4px',
              borderWidth: '1.5px',
              borderStyle: 'solid',
              borderColor: PRINT_PALETTE.pressGreen,
              backgroundColor: PRINT_PALETTE.pressGreen,
              color: PRINT_PALETTE.inkOnAccent,
              fontSize: '13px',
              fontWeight: 800,
              cursor: 'pointer',
            }}
          >
            {hasNextBoard
              ? `Next ${singularName} (#${nextTargetIndex + 1}) →`
              : `Replay ${singularName} (#1) →`}
          </button>
        )}
      </div>
    </div>
  );
}
