import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PUZZLE_CSS_TOKENS } from '../shared/puzzleThemeVars';
import { useStaleSolvedSelfHeal } from '../shared/useStaleSolvedSelfHeal';
import {
  PRINT_PALETTE,
  PRINT_TYPOGRAPHY,
  type MurdleData,
  type PuzzlePageProps,
} from '../../contracts';
import {
  getMurdleCaseClosedVerdict,
  getMurdleSuspectVoice,
  getMurdleWrongAccusationWit,
} from '../shared/livingWorldWit';
import { getMurdleReplayPool } from '../shared/vol1ReplayBank';
import {
  guardSavedStateForBoard,
  isSavedBoardPendingLazy,
  resolveSavedBoardIndex,
  sanitizeBoardTitle,
  withBoardSaveStamp,
} from '../shared/saveHygiene';
import {
  notifyBoardSolved,
  publishBoardPoolSummary,
  useBoardSessionBridge,
} from '../shared/boardSessionBridge';
import {
  getCachedLazyMurdles,
  isCampaignPuzzleId,
  loadLazyMurdles,
  useLazyReplayExtras,
} from '../content/lazyReplayLoader';
import {
  applyMurdleDragMarkToBlocks,
  applyMurdleHint,
  cloneMurdleBlocks,
  commitMurdleBlocks,
  computeMurdleProgressPercent,
  createInitialMurdleState,
  cycleMurdleCell,
  getEntityShortLabel,
  getMurdleHeaderLabel,
  hydrateMurdleState,
  redoMurdle,
  setMurdleAccusationField,
  submitMurdleAccusation,
  toggleMurdleAutoCross,
  toggleMurdleClueCrossed,
  undoMurdle,
  type MurdleBlockKey,
  type MurdleBlocks,
  type MurdleCell,
  type MurdleState,
} from './engine';

function getCleanMurdleCaseName(rawTitle: string | undefined): string {
  return sanitizeBoardTitle(rawTitle ?? '')
    .replace(/^case\s*#?\s*\d+\s*[:—–-]\s*/i, '')
    .replace(/\s*\(\s*\d+\s*[x×]\s*\d+[^)]*\)\s*$/i, '')
    .replace(/\s*\(\s*(?:easy|breezy|medium|sharp|spicy|master)\s*\)\s*$/i, '')
    .trim();
}

function formatSequentialMurdleTitle(rawTitle: string | undefined, slotIndex: number): string {
  const num = String(slotIndex + 1).padStart(2, '0');
  const cleaned = getCleanMurdleCaseName(rawTitle);
  return cleaned.length > 0 ? `Case #${num}: ${cleaned}` : `Case #${num}`;
}

export const MurdleView: React.FC<PuzzlePageProps<MurdleData, MurdleState>> = ({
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
}) => {
  const baseReplayPool = useMemo(() => getMurdleReplayPool(puzzle), [puzzle]);
  const { extras: wave5Murdles, loading: lazyLoading } = useLazyReplayExtras(
    isCampaignPuzzleId(puzzle.id),
    () => getCachedLazyMurdles(),
    () => loadLazyMurdles(),
    `murdle-lazy:${puzzle.id}`,
  );
  const replayPool = useMemo(() => {
    if (wave5Murdles.length === 0) return baseReplayPool;
    const seen = new Set(baseReplayPool.map((c) => c.id));
    return [...baseReplayPool, ...wave5Murdles.filter((c) => !seen.has(c.id))];
  }, [baseReplayPool, wave5Murdles]);
  const [state, setState] = useState<MurdleState>(() => {
    const idx = resolveSavedBoardIndex(
      replayPool,
      savedState as (MurdleState & { boardId?: string }) | null,
    );
    const target = replayPool[idx] ?? puzzle;
    const guarded = guardSavedStateForBoard(savedState, target.id);
    return hydrateMurdleState(target, guarded ? { ...guarded, replayIndex: idx } : null);
  });
  const replayIndex = Math.min(Math.max(0, state.replayIndex ?? 0), replayPool.length - 1);
  const activePuzzle = replayPool[replayIndex] ?? puzzle;

  const deepMurdleHydratedForRef = useRef<string | null>(null);
  useEffect(() => {
    if (lazyLoading || deepMurdleHydratedForRef.current === puzzle.id) return;
    deepMurdleHydratedForRef.current = puzzle.id;
    const savedIdx = resolveSavedBoardIndex(
      replayPool,
      savedState as (MurdleState & { boardId?: string }) | null,
    );
    if (savedIdx >= baseReplayPool.length && savedIdx < replayPool.length) {
      const targetCase = replayPool[savedIdx] ?? puzzle;
      const guarded = guardSavedStateForBoard(savedState, targetCase.id);
      const next = hydrateMurdleState(
        targetCase,
        guarded ? { ...guarded, replayIndex: savedIdx } : null,
      );
      setState(next);
      stateRef.current = next;
      activePuzzleRef.current = targetCase;
      solvedFiredRef.current = next.solved;
    }
  }, [baseReplayPool.length, lazyLoading, puzzle, replayPool, savedState]);

  const [liveBlocks, setLiveBlocks] = useState<MurdleBlocks | null>(null);
  const [activeTab, setActiveTab] = useState<'clues' | 'accuse'>('clues');
  const [kbCell, setKbCell] = useState<{ block: MurdleBlockKey; row: number; col: number } | null>(null);
  const kbCellRef = useRef<{ block: MurdleBlockKey; row: number; col: number } | null>(kbCell);
  kbCellRef.current = kbCell;
  const [feedbackBanner, setFeedbackBanner] = useState<string>('');
  const [stageHeight, setStageHeight] = useState<number>(330);
  const [hoverCell, setHoverCell] = useState<{
    block: MurdleBlockKey;
    row: number;
    col: number;
  } | null>(null);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const measure = () => {
      if (el.clientHeight > 0) {
        setStageHeight((prev) => (prev === el.clientHeight ? prev : el.clientHeight));
      }
    };
    measure();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver((entries) => {
        const h = Math.round(entries[0]?.contentRect.height ?? el.clientHeight);
        if (h > 0) setStageHeight((prev) => (prev === h ? prev : h));
      });
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);
  const activePuzzleRef = useRef(activePuzzle);
  activePuzzleRef.current = activePuzzle;
  const liveBlocksRef = useRef<MurdleBlocks | null>(null);
  const solvedFiredRef = useRef(state.solved);
  const startedAtRef = useRef(Date.now());
  const prevSavedStateRef = useRef<MurdleState | null | undefined>(savedState);

  const dragRef = useRef<{
    active: boolean;
    pointerId: number | null;
    block: MurdleBlockKey;
    startRow: number;
    startCol: number;
    moved: boolean;
    paintValue: 0 | 1;
    startSnapshot: MurdleBlocks;
  } | null>(null);

  const hydratedPuzzleIdRef = useRef<string>(puzzle.id);
  useEffect(() => {
    if (hydratedPuzzleIdRef.current === puzzle.id) return;
    hydratedPuzzleIdRef.current = puzzle.id;
    const idx = resolveSavedBoardIndex(
      replayPool,
      savedState as (MurdleState & { boardId?: string }) | null,
    );
    const targetCase = replayPool[idx] ?? puzzle;
    const guarded = guardSavedStateForBoard(savedState, targetCase.id);
    const next = hydrateMurdleState(
      targetCase,
      guarded ? { ...guarded, replayIndex: idx } : null,
    );
    setState(next);
    stateRef.current = next;
    activePuzzleRef.current = targetCase;
    setLiveBlocks(null);
    liveBlocksRef.current = null;
    setActiveTab('clues');
    setFeedbackBanner('');
    solvedFiredRef.current = next.solved;
    startedAtRef.current = Date.now();
    prevSavedStateRef.current = savedState;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [puzzle.id]);

  // Guard against external Shell Clear Page deleting savedState directly
  useEffect(() => {
    const prevSaved = prevSavedStateRef.current;
    prevSavedStateRef.current = savedState;
    const hasProgress =
      stateRef.current.solved ||
      (stateRef.current.replayIndex ?? 0) > 0 ||
      stateRef.current.undoStack.length > 0 ||
      Object.values(stateRef.current.blocks).some((mat) => mat.some((r) => r.some((v) => v !== 0)));
    if (prevSaved != null && savedState == null && (hasProgress || solvedFiredRef.current)) {
      solvedFiredRef.current = false;
      setLiveBlocks(null);
      liveBlocksRef.current = null;
      setKbCell(null);
      setHoverCell(null);
      setFeedbackBanner('');
      setActiveTab('clues');
      startedAtRef.current = Date.now();
      const curIdx = Math.min(Math.max(0, stateRef.current.replayIndex ?? 0), Math.max(0, replayPool.length - 1));
      const curBoard = replayPool[curIdx] ?? activePuzzleRef.current ?? puzzle;
      const fresh = createInitialMurdleState(curBoard, curIdx);
      stateRef.current = fresh;
      activePuzzleRef.current = curBoard;
      setState(fresh);
    }
  }, [puzzle, replayPool, savedState]);

  const isSolvedNow = state.solved;

  useStaleSolvedSelfHeal({
    externalSolved,
    isSolvedNow,
    healKey: `${puzzle.id}:${replayIndex}`,
    getEnvelope: () =>
      withBoardSaveStamp(
        { ...stateRef.current, replayIndex },
        activePuzzleRef.current.id,
      ),
    getProgressPercent: () => computeMurdleProgressPercent(stateRef.current, activePuzzleRef.current),
    onStateChange,
    paused: isSavedBoardPendingLazy(
      baseReplayPool,
      savedState as (MurdleState & { boardId?: string }) | null,
      lazyLoading,
    ),
  });
  const displayBlocks = liveBlocks ?? state.blocks;

  const persistState = useCallback(
    (next: MurdleState, targetCaseOverride?: MurdleData) => {
      const targetCase = targetCaseOverride ?? activePuzzleRef.current;
      stateRef.current = next;
      activePuzzleRef.current = targetCase;
      setState(next);
      onStateChange(
        withBoardSaveStamp(next, targetCase.id),
        computeMurdleProgressPercent(next, targetCase),
      );
    },
    [onStateChange],
  );

  const handleJumpToCase = useCallback(
    (targetIdx: number) => {
      if (replayPool.length === 0) return;
      const clampedIdx = Math.min(Math.max(0, targetIdx), replayPool.length - 1);
      const nextCase = replayPool[clampedIdx] ?? puzzle;
      solvedFiredRef.current = false;
      setLiveBlocks(null);
      liveBlocksRef.current = null;
      setKbCell(null);
      setHoverCell(null);
      setFeedbackBanner('');
      setActiveTab('clues');
      startedAtRef.current = Date.now();
      onPlayFoley('page_flip');
      persistState(createInitialMurdleState(nextCase, clampedIdx), nextCase);
      publishBoardPoolSummary(puzzle.id, {
        currentIndex: clampedIdx,
        total: replayPool.length,
        items: replayPool.map((c, idx) => ({
          index: idx,
          id: c.id,
          title: formatSequentialMurdleTitle(c.title, idx),
          solved: false,
        })),
      });
    },
    [onPlayFoley, persistState, puzzle, replayPool],
  );

  const handlePlayNextCase = useCallback(() => {
    if (replayPool.length <= 1) return;
    const curIdx = Math.min(Math.max(0, stateRef.current.replayIndex ?? 0), replayPool.length - 1);
    handleJumpToCase((curIdx + 1) % replayPool.length);
  }, [handleJumpToCase, replayPool.length]);

  const murdleSummaryItems = useMemo(
    () =>
      replayPool.map((c, idx) => ({
        index: idx,
        id: c.id,
        title: formatSequentialMurdleTitle(c.title, idx),
        solved: idx === replayIndex && isSolvedNow,
      })),
    [isSolvedNow, replayIndex, replayPool],
  );

  useBoardSessionBridge({
    puzzleId: puzzle.id,
    currentIndex: replayIndex,
    items: murdleSummaryItems,
    isCurrentSolved: isSolvedNow,
    lazyLoading,
    onJumpToBoard: handleJumpToCase,
  });

  // Pure logic grid + detective dossier cards — no bottom Shell keyboard needed
  useEffect(() => {
    onKeyboardSpecChange({ kind: 'none' });
  }, [onKeyboardSpecChange]);

  useEffect(() => {
    onCapabilitiesChange({
      canUndo: state.undoStack.length > 0,
      canRedo: state.redoStack.length > 0,
      canHint: !isSolvedNow,
      isZoomed: false,
    });
  }, [isSolvedNow, onCapabilitiesChange, state.redoStack.length, state.undoStack.length]);

  // Clean volume-agnostic case name (never displays conflicting local "CASE #02" vs unified Book "#55"!)
  const activeCleanTitle = getCleanMurdleCaseName(activePuzzle.title);

  useEffect(() => {
    if (isSolvedNow) {
      onContextStripChange({
        label: 'CASE CLOSED',
        text: 'Verdict recorded below.',
        counter: 'SOLVED',
      });
    } else if (feedbackBanner) {
      onContextStripChange({
        label: 'NOT QUITE',
        text: feedbackBanner,
        counter: 'TRY AGAIN',
      });
    } else {
      const remainingClues = Math.max(0, activePuzzle.clues.length - state.crossedClueIndices.length);
      onContextStripChange({
        label: 'CASE FILE',
        text: 'Tap cells (× then ✓) to deduce who did it.',
        counter: `${remainingClues} clues`,
      });
    }
  }, [
    activePuzzle.clues.length,
    feedbackBanner,
    isSolvedNow,
    onContextStripChange,
    state.crossedClueIndices.length,
  ]);

  useEffect(() => {
    registerHandle({
      requestHint() {
        if (solvedFiredRef.current) return;
        const { state: next, message } = applyMurdleHint(stateRef.current, activePuzzleRef.current);
        if (message) {
          onPlayFoley('hint_rustle');
          persistState(next);
          setFeedbackBanner(message);
          window.setTimeout(() => setFeedbackBanner(''), 3000);
        }
      },
      undo() {
        const next = undoMurdle(stateRef.current);
        if (next !== stateRef.current) {
          if (!next.solved) solvedFiredRef.current = false;
          onPlayFoley('pencil_tap');
          persistState(next);
        }
      },
      redo() {
        const next = redoMurdle(stateRef.current);
        if (next !== stateRef.current) {
          onPlayFoley('pencil_tap');
          persistState(next);
        }
      },
      reset() {
        const curIdx = Math.min(Math.max(0, stateRef.current.replayIndex ?? 0), replayPool.length - 1);
        const curCase = activePuzzleRef.current;
        solvedFiredRef.current = false;
        setLiveBlocks(null);
        liveBlocksRef.current = null;
        setKbCell(null);
        setHoverCell(null);
        setFeedbackBanner('');
        setActiveTab('clues');
        startedAtRef.current = Date.now();
        onPlayFoley('page_flip');
        persistState(createInitialMurdleState(curCase, curIdx), curCase);
      },
      zoomReset() {
        // Fits natively without zoom
      },
    });
    return () => registerHandle(null);
  }, [onPlayFoley, persistState, puzzle, registerHandle]);

  const handleCellPointerDown = (
    block: MurdleBlockKey,
    row: number,
    col: number,
    e: React.PointerEvent<HTMLButtonElement>,
  ) => {
    if (isSolvedNow) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    setHoverCell({ block, row, col });

    const curVal = stateRef.current.blocks[block][row][col];
    const startSnapshot = cloneMurdleBlocks(stateRef.current.blocks);
    dragRef.current = {
      active: true,
      pointerId: e.pointerId,
      block,
      startRow: row,
      startCol: col,
      moved: false,
      paintValue: curVal === 1 ? 0 : 1,
      startSnapshot,
    };
  };

  const handleCellPointerEnter = (block: MurdleBlockKey, row: number, col: number) => {
    const d = dragRef.current;
    if (!d || !d.active || d.block !== block) return;
    setHoverCell({ block, row, col });

    let working = liveBlocksRef.current ?? cloneMurdleBlocks(stateRef.current.blocks);
    if (!d.moved && (row !== d.startRow || col !== d.startCol)) {
      d.moved = true;
      // Apply paint to starting cell as well so the whole swept strip fills cleanly
      const startRes = applyMurdleDragMarkToBlocks(
        working,
        block,
        d.startRow,
        d.startCol,
        d.paintValue,
        stateRef.current.autoCrossEnabled,
      );
      working = startRes.blocks;
    }

    if (d.moved) {
      const res = applyMurdleDragMarkToBlocks(
        working,
        block,
        row,
        col,
        d.paintValue,
        stateRef.current.autoCrossEnabled,
      );
      liveBlocksRef.current = res.blocks;
      setLiveBlocks(res.blocks);
      if (res.changed) {
        onPlayFoley('pencil_stroke', { volume: 0.45 });
      }
    }
  };

  // Global pointerup commits either single-tap cycle OR multi-cell × drag stroke
  useEffect(() => {
    const finishPointer = () => {
      const d = dragRef.current;
      if (!d || !d.active) return;
      dragRef.current = null;
      setHoverCell(null);

      if (d.moved && liveBlocksRef.current) {
        const committed = commitMurdleBlocks(
          stateRef.current,
          liveBlocksRef.current,
          d.startSnapshot,
        );
        liveBlocksRef.current = null;
        setLiveBlocks(null);
        persistState(committed);
      } else {
        liveBlocksRef.current = null;
        setLiveBlocks(null);
        const next = cycleMurdleCell(stateRef.current, d.block, d.startRow, d.startCol);
        const newVal = next.blocks[d.block][d.startRow][d.startCol];
        onPlayFoley(newVal === 2 ? 'reveal_pop' : 'pencil_tap', {
          pitchRate: newVal === 2 ? 1.1 : 0.98,
        });
        persistState(next);
      }
    };
    const handlePointerMove = (e: PointerEvent) => {
      const d = dragRef.current;
      if (!d || !d.active) return;
      if (d.pointerId !== null && e.pointerId !== d.pointerId) return;
      const el = document.elementFromPoint(e.clientX, e.clientY);
      const cellBtn = el?.closest?.('[data-murdle-cell]') as HTMLElement | null;
      if (!cellBtn) return;
      const raw = cellBtn.getAttribute('data-murdle-cell');
      if (!raw) return;
      const [block, rStr, cStr] = raw.split(':');
      const r = Number(rStr);
      const c = Number(cStr);
      if (block !== d.block || Number.isNaN(r) || Number.isNaN(c)) return;
      setHoverCell({ block: d.block, row: r, col: c });

      let working = liveBlocksRef.current ?? cloneMurdleBlocks(stateRef.current.blocks);
      if (!d.moved && (r !== d.startRow || c !== d.startCol)) {
        d.moved = true;
        const startRes = applyMurdleDragMarkToBlocks(
          working,
          d.block,
          d.startRow,
          d.startCol,
          d.paintValue,
          stateRef.current.autoCrossEnabled,
        );
        working = startRes.blocks;
      }

      if (d.moved) {
        const res = applyMurdleDragMarkToBlocks(
          working,
          d.block,
          r,
          c,
          d.paintValue,
          stateRef.current.autoCrossEnabled,
        );
        liveBlocksRef.current = res.blocks;
        setLiveBlocks(res.blocks);
        if (res.changed) {
          onPlayFoley('pencil_stroke', { volume: 0.45 });
        }
      }
    };
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', finishPointer);
    window.addEventListener('pointercancel', finishPointer);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', finishPointer);
      window.removeEventListener('pointercancel', finishPointer);
    };
  }, [onPlayFoley, persistState]);

  useEffect(() => {
    setKbCell(null);
  }, [activePuzzle.id]);

  // Desktop keyboard play: Arrow* across L-shaped logic grid + Space (cycle empty->×->✓) + 1/2 (Clues / Accuse tabs)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || solvedFiredRef.current) return;
      if (e.key === '1') {
        e.preventDefault();
        onPlayFoley('ui_click');
        setActiveTab('clues');
        return;
      }
      if (e.key === '2') {
        e.preventDefault();
        onPlayFoley('ui_click');
        setActiveTab('accuse');
        return;
      }
      const n = activePuzzleRef.current.suspects.length;
      if (n <= 0) return;

      const toUnified = (cell: { block: MurdleBlockKey; row: number; col: number }) => {
        if (cell.block === 'suspect-item') return { gr: cell.row, gc: cell.col };
        if (cell.block === 'suspect-location') return { gr: cell.row, gc: cell.col + n };
        return { gr: cell.row + n, gc: cell.col };
      };
      const fromUnified = (gr: number, gc: number): { block: MurdleBlockKey; row: number; col: number } | null => {
        if (gr < 0 || gc < 0 || gr >= 2 * n || gc >= 2 * n) return null;
        if (gr >= n && gc >= n) return null;
        if (gr < n && gc < n) return { block: 'suspect-item', row: gr, col: gc };
        if (gr < n && gc >= n) return { block: 'suspect-location', row: gr, col: gc - n };
        return { block: 'location-item', row: gr - n, col: gc };
      };

      if (e.key === 'ArrowUp' || e.key === 'ArrowDown' || e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        const cur = kbCellRef.current;
        if (!cur) {
          setKbCell({ block: 'suspect-item', row: 0, col: 0 });
          return;
        }
        const { gr, gc } = toUnified(cur);
        const dr = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0;
        const dc = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
        const cand = fromUnified(gr + dr, gc + dc);
        if (cand) setKbCell(cand);
        return;
      }

      if (e.key === ' ') {
        const cur = kbCellRef.current;
        if (!cur) return;
        e.preventDefault();
        const next = cycleMurdleCell(stateRef.current, cur.block, cur.row, cur.col);
        const newVal = next.blocks[cur.block][cur.row][cur.col];
        onPlayFoley(newVal === 2 ? 'reveal_pop' : 'pencil_tap', {
          pitchRate: newVal === 2 ? 1.1 : 0.98,
        });
        persistState(next);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onPlayFoley, persistState]);

  const handleSubmitAccusation = () => {
    const currentCase = activePuzzleRef.current;
    const { state: next, result } = submitMurdleAccusation(stateRef.current, currentCase);
    persistState(next);
    if (result.correct) {
      setFeedbackBanner('');
      onPlayFoley('success_chime');
      if (!solvedFiredRef.current) {
        solvedFiredRef.current = true;
        const culprit = currentCase.suspects.find((s) => s.id === currentCase.culpritSuspectId);
        const verdictWit = replayIndex === 0 ? getMurdleCaseClosedVerdict(puzzle.id) : null;
        notifyBoardSolved(onSolved, {
          puzzleId: puzzle.id,
          boardId: currentCase.id,
          difficulty: 'medium',
          elapsedMs: Date.now() - startedAtRef.current,
          hintsUsed: next.hintsUsed,
          summaryLine:
            verdictWit ??
            `Case solved — ${culprit?.name ?? 'Culprit'} caught!`,
        });
      }
    } else {
      onPlayFoley('error_thud');
      const wrongWit = replayIndex === 0 ? getMurdleWrongAccusationWit(puzzle.id) : null;
      setFeedbackBanner(
        wrongWit
          ? `${wrongWit} (${result.matchedFields}/3 match)`
          : `That accusation doesn't hold up (${result.matchedFields}/3 match) — keep deducing or Try Again!`,
      );
    }
  };

  const isTight = viewportMode === 'portrait-tight';
  const isLandscape = viewportMode === 'landscape';
  const n = activePuzzle.suspects.length;
  // [P0-VETO4-P10-01/02]: Give 844x390 Landscape >= 38px matrix cells & full Ruby Tower clearance,
  // and tighten Portrait matrix to 40px so ALL 4 clues AND all 3 Accusation rows + Submit fit 100% zero-scroll!
  const colHeaderH = isLandscape ? (n >= 4 ? 66 : 72) : isTight ? 64 : 68;
  const landscapeCellPx =
    n >= 4
      ? Math.max(28, Math.min(34, Math.floor((stageHeight - colHeaderH - 18) / Math.max(1, n * 2))))
      : stageHeight >= 312
        ? Math.max(38, Math.min(40, Math.floor((stageHeight - colHeaderH - 20) / Math.max(1, n * 2))))
        : Math.max(34, Math.min(38, Math.floor((stageHeight - colHeaderH - 18) / Math.max(1, n * 2))));
  const cellPx = isLandscape ? landscapeCellPx : n >= 4 ? (isTight ? 30 : 34) : isTight ? 35 : 40;
  const labelColW = isLandscape ? (n >= 4 ? 72 : 78) : isTight ? 62 : n >= 4 ? 68 : 74;

  const renderSubBlock = (
    blockKey: MurdleBlockKey,
    grid: MurdleCell[][],
    rowsCount: number,
    colsCount: number,
  ) => (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: `repeat(${colsCount}, ${cellPx}px)`,
        gridTemplateRows: `repeat(${rowsCount}, ${cellPx}px)`,
        borderWidth: '1.5px',
        borderStyle: 'solid',
        borderColor: PUZZLE_CSS_TOKENS.ink,
        boxShadow: '0 0 0 1px #9B7426',
        backgroundColor: PUZZLE_CSS_TOKENS.paperRule,
        gap: '1px',
      }}
    >
      {grid.map((rowArr, r) =>
        rowArr.map((val, c) => {
          const isCrosshair =
            hoverCell?.block === blockKey && (hoverCell.row === r || hoverCell.col === c);
          const isKbFocused =
            !isSolvedNow && kbCell?.block === blockKey && kbCell.row === r && kbCell.col === c;
          const bg =
            val === 2
              ? '#DCEEE3' // Cheerful Press Green confirmed tint
              : isCrosshair
                ? '#F8DF9C'
                : PUZZLE_CSS_TOKENS.paper;

          return (
            <button
              key={`${blockKey}-${r}-${c}`}
              type="button"
              data-murdle-cell={`${blockKey}:${r}:${c}`}
              onPointerDown={(e) => handleCellPointerDown(blockKey, r, c, e)}
              onPointerEnter={() => handleCellPointerEnter(blockKey, r, c)}
              aria-label={`${blockKey} row ${r + 1} col ${c + 1}`}
              style={{
                width: `${cellPx}px`,
                height: `${cellPx}px`,
                padding: 0,
                border: 'none',
                borderRadius: 0,
                backgroundColor: bg,
                boxShadow: isKbFocused ? `inset 0 0 0 2.5px ${PRINT_PALETTE.cobalt}` : 'none',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontFamily: PRINT_TYPOGRAPHY.uiFamily,
                fontSize: val === 2 ? '18px' : '16px',
                fontWeight: 800,
                lineHeight: 1,
                color:
                  val === 2
                    ? PRINT_PALETTE.pressGreen
                    : val === 1
                      ? PRINT_PALETTE.vermilion
                      : val === 3
                        ? 'rgba(194, 59, 43, 0.38)'
                        : 'transparent',
                cursor: isSolvedNow ? 'default' : 'pointer',
                touchAction: 'none',
              }}
            >
              {val === 2 ? '✓' : val === 1 || val === 3 ? '×' : ''}
            </button>
          );
        }),
      )}
    </div>
  );

  return (
    <div
      ref={containerRef}
      style={{
        display: 'flex',
        flexDirection: isLandscape ? 'row' : 'column',
        alignItems: isLandscape ? 'stretch' : 'center',
        justifyContent: isLandscape ? 'stretch' : 'flex-start',
        gap: isLandscape ? '10px' : '6px',
        width: '100%',
        height: '100%',
        padding: isTight ? '2px 5px' : isLandscape ? '4px 8px' : '4px 8px',
        boxSizing: 'border-box',
        backgroundColor: PUZZLE_CSS_TOKENS.paper,
        color: PUZZLE_CSS_TOKENS.ink,
        fontFamily: PRINT_TYPOGRAPHY.uiFamily,
        userSelect: 'none',
        overflow: 'hidden',
      }}
    >
      {/* Left / Top: Compact 3x3 L-Shaped Detective Logic Grid in Mahogany & Brass Casebook Bezel */}
      <div
        data-bezel="mahogany-brass"
        role="region"
        aria-label={activeCleanTitle ? `Logic Grid: ${activeCleanTitle}` : 'Detective Logic Grid'}
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
          padding: isTight || isLandscape ? '3px 4px' : '5px 7px',
          background: 'linear-gradient(155deg, #4B241A 0%, #2F150E 55%, #3E1D15 100%)',
          borderWidth: '1.5px',
          borderStyle: 'solid',
          borderColor: '#C9A045',
          boxShadow:
            'inset 0 1px 0 rgba(255, 240, 198, 0.26), 0 0 0 1.5px #735318, 0 7px 18px rgba(28, 27, 25, 0.2)',
        }}
      >
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: `${labelColW}px auto auto`,
            gridTemplateRows: `${colHeaderH}px auto auto`,
            gap: isLandscape ? '2px' : '3px',
            alignItems: 'center',
            padding: isTight || isLandscape ? '3px 4px' : '4px 6px',
            backgroundColor: '#FAF5E8',
            borderWidth: '1px',
            borderStyle: 'solid',
            borderColor: '#9B7426',
          }}
        >
          {/* Top-left Auto-× toggle stamp */}
          <button
            type="button"
            onClick={() => {
              onPlayFoley('ui_click');
              persistState(toggleMurdleAutoCross(stateRef.current));
            }}
            style={{
              minHeight: '44px',
              alignSelf: 'end',
              padding: '2px 4px',
              borderWidth: '1.5px',
              borderStyle: 'solid',
              borderColor: state.autoCrossEnabled ? PRINT_PALETTE.cobalt : PUZZLE_CSS_TOKENS.paperRule,
              backgroundColor: state.autoCrossEnabled ? '#DCE9F7' : PUZZLE_CSS_TOKENS.paperWarm,
              color: state.autoCrossEnabled ? PRINT_PALETTE.cobalt : PUZZLE_CSS_TOKENS.graphite,
              fontFamily: PRINT_TYPOGRAPHY.uiFamily,
              fontSize: '12px',
              fontWeight: 700,
              lineHeight: 1.15,
              cursor: 'pointer',
            }}
          >
            Auto ×<br />
            {state.autoCrossEnabled ? 'ON' : 'OFF'}
          </button>

          {/* Items Vertical Newspaper Logic-Grid Column Headers (UI-MRD-01: zero mid-word breaks!) */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: `repeat(${n}, ${cellPx}px)`,
              gap: '1px',
              padding: '0 1.5px',
              height: `${colHeaderH}px`,
            }}
          >
            {activePuzzle.items.map((item) => (
              <div
                key={item.id}
                style={{
                  display: 'flex',
                  alignItems: 'flex-end',
                  justifyContent: 'center',
                  height: '100%',
                  paddingBottom: '4px',
                  boxSizing: 'border-box',
                }}
              >
                <span
                  style={{
                    writingMode: 'vertical-rl',
                    transform: 'rotate(180deg)',
                    whiteSpace: 'nowrap',
                    fontSize: '12px',
                    fontWeight: 700,
                    color: PRINT_PALETTE.cobalt,
                    lineHeight: 1.05,
                    letterSpacing: '0.01em',
                  }}
                >
                  {getMurdleHeaderLabel(item, activePuzzle.items, 'item', item.id)}
                </span>
              </div>
            ))}
          </div>

          {/* Locations Vertical Newspaper Logic-Grid Column Headers (UI-MRD-01: zero mid-word breaks!) */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: `repeat(${n}, ${cellPx}px)`,
              gap: '1px',
              padding: '0 1.5px',
              height: `${colHeaderH}px`,
            }}
          >
            {activePuzzle.locations.map((loc) => (
              <div
                key={loc.id}
                style={{
                  display: 'flex',
                  alignItems: 'flex-end',
                  justifyContent: 'center',
                  height: '100%',
                  paddingBottom: '4px',
                  boxSizing: 'border-box',
                }}
              >
                <span
                  style={{
                    writingMode: 'vertical-rl',
                    transform: 'rotate(180deg)',
                    whiteSpace: 'nowrap',
                    fontSize: '12px',
                    fontWeight: 700,
                    color: '#7A2E5D',
                    lineHeight: 1.05,
                    letterSpacing: '0.01em',
                  }}
                >
                  {getMurdleHeaderLabel(loc, activePuzzle.locations, 'location', loc.id)}
                </span>
              </div>
            ))}
          </div>

          {/* Row 1: Suspect Row Labels + [Suspects×Items] + [Suspects×Locations] */}
          <div
            style={{
              display: 'grid',
              gridTemplateRows: `repeat(${n}, ${cellPx}px)`,
              gap: '1px',
              paddingRight: '4px',
            }}
          >
            {activePuzzle.suspects.map((s) => (
              <div
                key={s.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'flex-end',
                  fontSize: '12px',
                  fontWeight: 700,
                  color: PUZZLE_CSS_TOKENS.ink,
                  textAlign: 'right',
                  lineHeight: 1.1,
                }}
              >
                {getMurdleHeaderLabel(s, activePuzzle.suspects, 'suspect', s.id)}
              </div>
            ))}
          </div>

          {renderSubBlock('suspect-item', displayBlocks['suspect-item'], n, n)}
          {renderSubBlock('suspect-location', displayBlocks['suspect-location'], n, n)}

          {/* Row 2: Location Row Labels + [Locations×Items] + Empty L-Corner */}
          <div
            style={{
              display: 'grid',
              gridTemplateRows: `repeat(${n}, ${cellPx}px)`,
              gap: '1px',
              paddingRight: '4px',
            }}
          >
            {activePuzzle.locations.map((loc) => (
              <div
                key={loc.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'flex-end',
                  fontSize: '12px',
                  fontWeight: 700,
                  color: '#7A2E5D',
                  textAlign: 'right',
                  lineHeight: 1.1,
                }}
              >
                {getMurdleHeaderLabel(loc, activePuzzle.locations, 'location', loc.id)}
              </div>
            ))}
          </div>

          {renderSubBlock('location-item', displayBlocks['location-item'], n, n)}

          {/* Lower-right corner legend badge */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '4px',
              padding: '6px',
              fontSize: '12px',
              fontWeight: 600,
              color: PUZZLE_CSS_TOKENS.graphite,
              textAlign: 'center',
            }}
          >
            <div>
              <span style={{ color: PRINT_PALETTE.vermilion, fontWeight: 800 }}>×</span> Rule out
            </div>
            <div>
              <span style={{ color: PRINT_PALETTE.pressGreen, fontWeight: 800 }}>✓</span> Confirm
            </div>
          </div>
        </div>
      </div>

      {/* Right / Bottom: Detective Clues & Make Accusation Dossier (Reclaims full 792px Landscape width!) */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          flex: '1 1 0',
          minWidth: 0,
          minHeight: 0,
          width: isLandscape ? 'auto' : '100%',
          maxWidth: isLandscape ? 'none' : '460px',
          borderWidth: '1.5px',
          borderStyle: 'solid',
          borderColor: PUZZLE_CSS_TOKENS.paperRule,
          backgroundColor: PUZZLE_CSS_TOKENS.paperWarm,
          overflow: 'hidden',
        }}
      >
        {isSolvedNow ? (
          <div
            style={{
              padding: '8px 12px',
              overflowY: 'auto',
              display: 'flex',
              flexDirection: 'column',
              gap: '6px',
            }}
          >
            {/* Header row pins Next Case → AT THE TOP beside headline so Win drawer NEVER covers it! */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '8px',
                flexWrap: 'wrap',
              }}
            >
              <div
                style={{
                  fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                  fontSize: '15.5px',
                  fontWeight: 800,
                  color: PRINT_PALETTE.pressGreen,
                  letterSpacing: '0.04em',
                }}
              >
                CASE SOLVED!
              </div>
              {replayPool.length > 1 && (
                <button
                  type="button"
                  data-next-puzzle-btn="true"
                  onClick={handlePlayNextCase}
                  style={{
                    minHeight: '44px',
                    paddingTop: '0px',
                    paddingBottom: '0px',
                    paddingLeft: '14px',
                    paddingRight: '14px',
                    borderTopWidth: '1.5px',
                    borderBottomWidth: '2.5px',
                    borderLeftWidth: '0px',
                    borderRightWidth: '0px',
                    borderStyle: 'solid',
                    borderTopColor: '#C9A045',
                    borderBottomColor: '#735318',
                    borderLeftColor: 'transparent',
                    borderRightColor: 'transparent',
                    backgroundColor: '#EFE4CE',
                    color: PUZZLE_CSS_TOKENS.ink,
                    fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                    fontSize: '13px',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  {replayIndex + 1 < replayPool.length ? 'Next Case →' : 'Replay Cases →'}
                </button>
              )}
            </div>
            <div style={{ fontSize: '13px', lineHeight: 1.38, color: PUZZLE_CSS_TOKENS.ink }}>
              {activePuzzle.epilogue}
            </div>
          </div>
        ) : (
          <>
            {/* >= 44px Dossier Tabs: Clues vs Make Accusation */}
            <div
              role="tablist"
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                borderBottomWidth: '1.5px',
                borderBottomStyle: 'solid',
                borderBottomColor: PUZZLE_CSS_TOKENS.paperRule,
              }}
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'clues'}
                onClick={() => {
                  onPlayFoley('ui_click');
                  setActiveTab('clues');
                }}
                style={{
                  minHeight: '44px',
                  borderTopWidth: '0px',
                  borderLeftWidth: '0px',
                  borderRightWidth: '0px',
                  borderBottomWidth: activeTab === 'clues' ? '2.5px' : '0px',
                  borderStyle: 'solid',
                  borderTopColor: 'transparent',
                  borderLeftColor: 'transparent',
                  borderRightColor: 'transparent',
                  borderBottomColor: PRINT_PALETTE.cobalt,
                  backgroundColor:
                    activeTab === 'clues' ? PUZZLE_CSS_TOKENS.paper : PUZZLE_CSS_TOKENS.paperWarm,
                  color: activeTab === 'clues' ? PRINT_PALETTE.cobalt : PUZZLE_CSS_TOKENS.graphite,
                  fontFamily: PRINT_TYPOGRAPHY.uiFamily,
                  fontSize: '13px',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                Clues ({activePuzzle.clues.length - state.crossedClueIndices.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'accuse'}
                onClick={() => {
                  onPlayFoley('ui_click');
                  setActiveTab('accuse');
                }}
                style={{
                  minHeight: '44px',
                  borderTopWidth: '0px',
                  borderLeftWidth: '0px',
                  borderRightWidth: '0px',
                  borderBottomWidth: activeTab === 'accuse' ? '2.5px' : '0px',
                  borderStyle: 'solid',
                  borderTopColor: 'transparent',
                  borderLeftColor: 'transparent',
                  borderRightColor: 'transparent',
                  borderBottomColor: PRINT_PALETTE.vermilion,
                  backgroundColor:
                    activeTab === 'accuse' ? PUZZLE_CSS_TOKENS.paper : PUZZLE_CSS_TOKENS.paperWarm,
                  color: activeTab === 'accuse' ? PRINT_PALETTE.vermilion : PUZZLE_CSS_TOKENS.graphite,
                  fontFamily: PRINT_TYPOGRAPHY.uiFamily,
                  fontSize: '13px',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                Make Accusation
              </button>
            </div>

            {activeTab === 'clues' ? (
              <div
                data-murdle-clues-panel="true"
                style={{
                  flex: '1 1 0',
                  minHeight: 0,
                  overflowY: 'auto',
                  padding: '4px 8px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '2px',
                }}
              >
                <div
                  data-murdle-intro="true"
                  style={{
                    flexShrink: 0,
                    height: 'auto',
                    fontSize: '12px',
                    fontStyle: 'italic',
                    color: PUZZLE_CSS_TOKENS.graphite,
                    lineHeight: 1.24,
                    padding: '1px 2px 3px',
                  }}
                >
                  {activePuzzle.intro}
                </div>
                {activePuzzle.clues.map((clue, idx) => {
                  const crossed = state.crossedClueIndices.includes(idx);
                  return (
                    <button
                      key={idx}
                      type="button"
                      data-murdle-clue-item="true"
                      onClick={() => {
                        onPlayFoley('pencil_tap', { volume: 0.5 });
                        persistState(toggleMurdleClueCrossed(stateRef.current, idx));
                      }}
                      style={{
                        flexShrink: 0,
                        height: 'auto',
                        minHeight: '44px',
                        padding: '4px 4px',
                        textAlign: 'left',
                        borderTopWidth: '0px',
                        borderLeftWidth: '0px',
                        borderRightWidth: '0px',
                        borderBottomWidth: '1px',
                        borderStyle: 'solid',
                        borderTopColor: 'transparent',
                        borderLeftColor: 'transparent',
                        borderRightColor: 'transparent',
                        borderBottomColor: PUZZLE_CSS_TOKENS.paperRule,
                        backgroundColor: 'transparent',
                        color: crossed ? PUZZLE_CSS_TOKENS.graphite : PUZZLE_CSS_TOKENS.ink,
                        textDecoration: crossed ? 'line-through' : 'none',
                        opacity: crossed ? 0.58 : 1,
                        fontFamily: PRINT_TYPOGRAPHY.uiFamily,
                        fontSize: '12.5px',
                        lineHeight: 1.22,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                      }}
                    >
                      <span
                        style={{
                          fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                          fontWeight: 800,
                          color: crossed ? PUZZLE_CSS_TOKENS.graphite : PRINT_PALETTE.cobalt,
                          flexShrink: 0,
                        }}
                      >
                        {idx + 1}.
                      </span>
                      <span>{clue}</span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div
                data-murdle-accuse-panel="true"
                style={{
                  flex: '1 1 0',
                  minHeight: 0,
                  overflowY: 'auto',
                  padding: '5px 8px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'flex-start',
                  gap: '6px',
                }}
              >
                {[
                  {
                    label: 'WHO?',
                    field: 'suspect' as const,
                    selectedId: state.accusedSuspectId,
                    options: activePuzzle.suspects,
                  },
                  {
                    label: 'WITH WHAT?',
                    field: 'item' as const,
                    selectedId: state.accusedItemId,
                    options: activePuzzle.items,
                  },
                  {
                    label: 'WHERE?',
                    field: 'location' as const,
                    selectedId: state.accusedLocationId,
                    options: activePuzzle.locations,
                  },
                ].map(({ label, field, selectedId, options }) => {
                  const selSuspect =
                    field === 'suspect' && selectedId
                      ? activePuzzle.suspects.find((s) => s.id === selectedId)
                      : null;
                  const voiceNote = selSuspect
                    ? getMurdleSuspectVoice(selSuspect.id, selSuspect.name) ??
                      (replayIndex > 0 ? selSuspect.blurb : null)
                    : null;

                  return (
                    <div key={field} style={{ flexShrink: 0, height: 'auto' }}>
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'baseline',
                          justifyContent: 'space-between',
                          gap: '6px',
                          marginBottom: '2px',
                        }}
                      >
                        <span
                          style={{
                            fontSize: '12px',
                            fontWeight: 800,
                            letterSpacing: '0.06em',
                            color: PUZZLE_CSS_TOKENS.graphite,
                            flexShrink: 0,
                          }}
                        >
                          {label}
                        </span>
                        {voiceNote && (
                          <span
                            data-murdle-voice="true"
                            style={{
                              fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                              fontSize: '12px',
                              fontStyle: 'italic',
                              lineHeight: 1.2,
                              color: '#735318',
                              textAlign: 'right',
                              whiteSpace: 'normal',
                              overflowWrap: 'break-word',
                              minWidth: 0,
                            }}
                          >
                            &ldquo;{voiceNote}&rdquo;
                          </span>
                        )}
                      </div>
                      <div
                        style={{
                          display: 'grid',
                          gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))`,
                          gap: '4px',
                        }}
                      >
                        {options.map((opt) => {
                          const active = selectedId === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => {
                                onPlayFoley('ui_click');
                                setFeedbackBanner('');
                                persistState(setMurdleAccusationField(stateRef.current, field, opt.id));
                              }}
                              style={{
                                minHeight: '44px',
                                padding: '3px 5px',
                                borderWidth: active ? '2px' : '1px',
                                borderStyle: 'solid',
                                borderColor: active ? PRINT_PALETTE.cobalt : PUZZLE_CSS_TOKENS.paperRule,
                                backgroundColor: active ? PRINT_PALETTE.cobalt : PUZZLE_CSS_TOKENS.paper,
                                color: active ? PRINT_PALETTE.inkOnAccent : PUZZLE_CSS_TOKENS.ink,
                                fontFamily: PRINT_TYPOGRAPHY.uiFamily,
                                fontSize: '12px',
                                fontWeight: 700,
                                cursor: 'pointer',
                              }}
                            >
                              {getEntityShortLabel(opt, opt.id)}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}

                <button
                  type="button"
                  onClick={handleSubmitAccusation}
                  style={{
                    minHeight: '44px',
                    width: '100%',
                    flexShrink: 0,
                    borderWidth: '1.5px',
                    borderStyle: 'solid',
                    borderColor: PRINT_PALETTE.vermilion,
                    backgroundColor: PRINT_PALETTE.vermilion,
                    color: PRINT_PALETTE.inkOnAccent,
                    fontFamily: PRINT_TYPOGRAPHY.uiFamily,
                    fontSize: '13.5px',
                    fontWeight: 800,
                    letterSpacing: '0.04em',
                    cursor: 'pointer',
                  }}
                >
                  Accuse Culprit!
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
