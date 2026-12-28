import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PUZZLE_CSS_TOKENS } from '../shared/puzzleThemeVars';
import { useStaleSolvedSelfHeal } from '../shared/useStaleSolvedSelfHeal';
import {
  appendSolvedBoardId,
  formatNextSequentialBoardCta,
  getDifficultyBadgeMeta,
  pickNextSequentialBoardIndex,
  resolveSavedBoardIndex,
  sanitizeBoardTitle,
  withBoardSaveStamp,
} from '../shared/saveHygiene';
import {
  getSolvedBoardIdsForPuzzle,
  notifyBoardSolved,
  publishBoardPoolSummary,
  useBoardSessionBridge,
} from '../shared/boardSessionBridge';
import {
  getCachedLazyGildedCalcudoku,
  isCampaignPuzzleId,
  loadLazyGildedCalcudoku,
  useLazyReplayExtras,
} from '../content/lazyReplayLoader';
import {
  PRINT_PALETTE,
  PRINT_TYPOGRAPHY,
  type PuzzlePageProps,
} from '../../contracts';
import {
  applyCalcudokuHint,
  buildCageIndex,
  computeCalcudokuProgressPercent,
  createInitialCalcudokuState,
  eraseCalcudokuCell,
  evaluateCalcudoku,
  formatCageLabel,
  getGildedCalcudokuSeedPool,
  GILDED_CALCUDOKU_WIT,
  hydrateCalcudokuState,
  inputCalcudokuDigit,
  moveCalcudokuSelection,
  redoCalcudoku,
  selectCalcudokuCell,
  setCalcudokuTool,
  undoCalcudoku,
  type GildedCalcudokuData,
  type GildedCalcudokuState,
} from './engine';

export const GildedCalcudokuView: React.FC<
  PuzzlePageProps<GildedCalcudokuData, GildedCalcudokuState>
> = ({
  puzzle,
  savedState,
  solved: externalSolved,
  viewportMode,
  keyboardChannel,
  onStateChange,
  onKeyboardSpecChange,
  onCapabilitiesChange,
  onContextStripChange,
  onPlayFoley,
  onSolved,
  registerHandle,
}) => {
  const baseSeedPool = useMemo(() => getGildedCalcudokuSeedPool(puzzle), [puzzle]);
  const { extras: pack11Boards, loading: lazyLoading } = useLazyReplayExtras(
    isCampaignPuzzleId(puzzle.id),
    () => getCachedLazyGildedCalcudoku(),
    () => loadLazyGildedCalcudoku(),
    `gc-lazy:${puzzle.id}`,
  );
  const seedPool = useMemo(() => {
    if (pack11Boards.length === 0) return baseSeedPool;
    const seen = new Set(baseSeedPool.map((b) => b.id));
    return [...baseSeedPool, ...pack11Boards.filter((b) => !seen.has(b.id))];
  }, [baseSeedPool, pack11Boards]);
  const [state, setState] = useState<GildedCalcudokuState>(() => {
    const idx = resolveSavedBoardIndex(seedPool, savedState);
    return hydrateCalcudokuState(seedPool[idx] ?? puzzle, savedState, idx);
  });
  const deepGcHydratedForRef = useRef<string | null>(null);
  useEffect(() => {
    if (lazyLoading || deepGcHydratedForRef.current === puzzle.id) return;
    deepGcHydratedForRef.current = puzzle.id;
    const savedIdx = resolveSavedBoardIndex(seedPool, savedState);
    if (savedIdx >= baseSeedPool.length && savedIdx < seedPool.length) {
      const targetBoard = seedPool[savedIdx] ?? puzzle;
      const next = hydrateCalcudokuState(targetBoard, savedState, savedIdx);
      setState(next);
      stateRef.current = next;
      activePuzzleRef.current = targetBoard;
      solvedFiredRef.current = evaluateCalcudoku(next, targetBoard).isSolved;
    }
  }, [baseSeedPool.length, lazyLoading, puzzle, savedState, seedPool]);

  const replayIndex = Math.min(Math.max(0, state.replayIndex ?? 0), Math.max(0, seedPool.length - 1));
  const activePuzzle = seedPool[replayIndex] ?? puzzle;

  const cageIndex = useMemo(() => buildCageIndex(activePuzzle), [activePuzzle]);
  const evaluation = useMemo(() => evaluateCalcudoku(state, activePuzzle), [activePuzzle, state]);

  const [noticeText, setNoticeText] = useState<string>('');
  const [stageBox, setStageBox] = useState<{ width: number; height: number }>(() =>
    viewportMode === 'landscape' ? { width: 520, height: 268 } : { width: 374, height: 460 },
  );

  const containerRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;
  const activePuzzleRef = useRef(activePuzzle);

  useStaleSolvedSelfHeal({
    externalSolved,
    isSolvedNow: evaluation.isSolved,
    healKey: `${puzzle.id}:${replayIndex}`,
    getEnvelope: () => withBoardSaveStamp({ ...stateRef.current, replayIndex }, activePuzzleRef.current.id),
    getProgressPercent: () =>
      computeCalcudokuProgressPercent(stateRef.current, activePuzzleRef.current),
    onStateChange,
    paused: lazyLoading && (savedState?.replayIndex ?? 0) >= baseSeedPool.length,
  });
  activePuzzleRef.current = activePuzzle;
  const solvedFiredRef = useRef(evaluation.isSolved);
  const halfwayFiredRef = useRef(false);
  const startedAtRef = useRef(Date.now());
  const prevSavedStateRef = useRef<GildedCalcudokuState | null | undefined>(savedState);
  const timersRef = useRef<number[]>([]);

  const clearTimers = useCallback(() => {
    for (const id of timersRef.current) window.clearTimeout(id);
    timersRef.current = [];
  }, []);

  const schedule = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  useEffect(() => () => clearTimers(), [clearTimers]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const measure = () => {
      if (el.clientWidth > 0 && el.clientHeight > 0) {
        setStageBox((prev) =>
          prev.width === el.clientWidth && prev.height === el.clientHeight
            ? prev
            : { width: el.clientWidth, height: el.clientHeight },
        );
      }
    };
    measure();
    const t = window.setTimeout(measure, 360);
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (entry && entry.contentRect.width > 0 && entry.contentRect.height > 0) {
          const w = Math.round(entry.contentRect.width);
          const h = Math.round(entry.contentRect.height);
          setStageBox((prev) => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
        } else {
          measure();
        }
      });
      ro.observe(el);
      return () => {
        window.clearTimeout(t);
        ro.disconnect();
      };
    }
    return () => window.clearTimeout(t);
  }, []);

  const hydratedPuzzleIdRef = useRef<string>(puzzle.id);
  useEffect(() => {
    if (hydratedPuzzleIdRef.current === puzzle.id) return;
    hydratedPuzzleIdRef.current = puzzle.id;
    clearTimers();
    const idx = resolveSavedBoardIndex(seedPool, savedState);
    const targetBoard = seedPool[idx] ?? puzzle;
    const next = hydrateCalcudokuState(targetBoard, savedState, idx);
    setState(next);
    stateRef.current = next;
    activePuzzleRef.current = targetBoard;
    setNoticeText('');
    solvedFiredRef.current = evaluateCalcudoku(next, targetBoard).isSolved;
    halfwayFiredRef.current = false;
    startedAtRef.current = Date.now();
    prevSavedStateRef.current = savedState;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [puzzle.id]);

  // Guard against external Shell Clear Page / Play Again deleting savedState directly
  useEffect(() => {
    const prevSaved = prevSavedStateRef.current;
    prevSavedStateRef.current = savedState;
    const puz = activePuzzleRef.current;
    const hasProgress =
      stateRef.current.undoStack.length > 0 ||
      evaluateCalcudoku(stateRef.current, puz).filledCells > 0 ||
      stateRef.current.replayIndex > 0 ||
      solvedFiredRef.current;
    if (prevSaved != null && savedState == null && hasProgress) {
      clearTimers();
      solvedFiredRef.current = false;
      halfwayFiredRef.current = false;
      setNoticeText('');
      startedAtRef.current = Date.now();
      const curIdx = Math.min(Math.max(0, stateRef.current.replayIndex ?? 0), Math.max(0, seedPool.length - 1));
      const curBoard = seedPool[curIdx] ?? activePuzzleRef.current ?? puzzle;
      const fresh = createInitialCalcudokuState(curBoard, curIdx);
      stateRef.current = fresh;
      activePuzzleRef.current = curBoard;
      setState(fresh);
    }
  }, [clearTimers, puzzle, savedState, seedPool]);

  const showNotice = useCallback(
    (msg: string, ms = 2200) => {
      setNoticeText(msg);
      schedule(() => {
        setNoticeText((cur) => (cur === msg ? '' : cur));
      }, ms);
    },
    [schedule],
  );

  const persistState = useCallback(
    (next: GildedCalcudokuState, boardOverride?: GildedCalcudokuData) => {
      const targetBoard = boardOverride ?? activePuzzleRef.current;
      const ev = evaluateCalcudoku(next, targetBoard);
      const finalState: GildedCalcudokuState = ev.isSolved
        ? { ...next, solvedBoardIds: appendSolvedBoardId(next.solvedBoardIds, targetBoard.id) }
        : next;
      stateRef.current = finalState;
      activePuzzleRef.current = targetBoard;
      setState(finalState);
      const pct = computeCalcudokuProgressPercent(finalState, targetBoard);
      onStateChange(withBoardSaveStamp(finalState, targetBoard.id), pct);

      if (ev.isSolved) {
        setNoticeText('');
        if (!solvedFiredRef.current) {
          solvedFiredRef.current = true;
          onPlayFoley('success_chime');
          notifyBoardSolved(onSolved, {
            puzzleId: puzzle.id,
            boardId: targetBoard.id,
            difficulty: targetBoard.difficulty,
            elapsedMs: Date.now() - startedAtRef.current,
            hintsUsed: finalState.hintsUsed,
            summaryLine: targetBoard.revealToast ?? GILDED_CALCUDOKU_WIT.winQuip,
          });
        }
      } else {
        solvedFiredRef.current = false;
        if (ev.duplicateCells.size > 0) {
          showNotice(GILDED_CALCUDOKU_WIT.rowClashQuip, 2400);
        } else if (ev.mismatchedCageIds.length > 0) {
          showNotice(GILDED_CALCUDOKU_WIT.cageMismatchQuip, 2400);
        } else if (!halfwayFiredRef.current && pct >= 50) {
          halfwayFiredRef.current = true;
          showNotice(GILDED_CALCUDOKU_WIT.halfwayQuip, 2200);
        }
      }
    },
    [onPlayFoley, onSolved, onStateChange, puzzle.id, showNotice],
  );

  // Publish Shell PaperLogicPad spec (exact maxDigit so 5×5 renders ONLY 1–5 + ⌫, zero dead '6'!)
  useEffect(() => {
    onKeyboardSpecChange({
      kind: evaluation.isSolved ? 'none' : 'logic-pad',
      logicMode: activePuzzle.size <= 6 ? 'sudoku-6' : 'sudoku-9',
      maxDigit: activePuzzle.size,
      activeLogicTool: state.tool,
    });
  }, [activePuzzle.id, activePuzzle.size, evaluation.isSolved, onKeyboardSpecChange, replayIndex, state.tool]);

  // Full multi-step Undo & Redo (even post-solve!)
  useEffect(() => {
    onCapabilitiesChange({
      canUndo: state.undoStack.length > 0,
      canRedo: state.redoStack.length > 0,
      canHint: !evaluation.isSolved,
      isZoomed: false,
    });
  }, [evaluation.isSolved, onCapabilitiesChange, state.redoStack.length, state.undoStack.length]);

  useEffect(() => {
    const boardTag = '';
    if (evaluation.isSolved) {
      onContextStripChange({
        label: `CALCUDOKU${boardTag}`,
        text: activePuzzle.revealToast ?? GILDED_CALCUDOKU_WIT.winQuip,
        counter: `${evaluation.satisfiedCageCount}/${evaluation.totalCageCount}`,
      });
    } else if (evaluation.duplicateCells.size > 0) {
      onContextStripChange({
        label: `DUPLICATE${boardTag}`,
        text: GILDED_CALCUDOKU_WIT.rowClashQuip,
        counter: `1–${activePuzzle.size}`,
      });
    } else if (evaluation.mismatchedCageIds.length > 0) {
      onContextStripChange({
        label: `CAGE MATH${boardTag}`,
        text: GILDED_CALCUDOKU_WIT.cageMismatchQuip,
        counter: `${evaluation.satisfiedCageCount}/${evaluation.totalCageCount}`,
      });
    } else {
      onContextStripChange({
        label: `${activePuzzle.size}×${activePuzzle.size} LEDGER${boardTag}`,
        text: `Fill 1–${activePuzzle.size} once per lane to hit each brass cage target.`,
        counter: `${evaluation.satisfiedCageCount}/${evaluation.totalCageCount}`,
      });
    }
  }, [
    activePuzzle.revealToast,
    activePuzzle.size,
    evaluation.duplicateCells.size,
    evaluation.isSolved,
    evaluation.mismatchedCageIds.length,
    evaluation.satisfiedCageCount,
    evaluation.totalCageCount,
    onContextStripChange,
    replayIndex,
    seedPool.length,
  ]);

  const handleDigitEntry = useCallback(
    (digit: number) => {
      const puz = activePuzzleRef.current;
      if (digit > puz.size) {
        onPlayFoley('pencil_tap', { volume: 0.4, pitchRate: 0.85 });
        showNotice(`This ${puz.size}×${puz.size} ledger uses digits 1–${puz.size}.`, 1400);
        return;
      }
      const next = inputCalcudokuDigit(stateRef.current, puz, digit);
      if (next !== stateRef.current) {
        const nextEv = evaluateCalcudoku(next, puz);
        if (nextEv.duplicateCells.size > 0 || nextEv.mismatchedCageIds.length > 0) {
          onPlayFoley('error_thud', { volume: 0.65 });
        } else {
          onPlayFoley(stateRef.current.tool === 'pencil' ? 'pencil_tap' : 'key_tap');
        }
        persistState(next);
      }
    },
    [onPlayFoley, persistState, showNotice],
  );

  // Subscribe cleanly to BookShell logic-pad KeyboardInputChannel
  useEffect(() => {
    return keyboardChannel.subscribe((ev) => {
      if (ev.type === 'logic-digit') {
        handleDigitEntry(ev.value);
      } else if (ev.type === 'logic-tool') {
        if (ev.tool === 'erase') {
          const erased = eraseCalcudokuCell(stateRef.current);
          if (erased !== stateRef.current) {
            onPlayFoley('key_backspace');
            persistState(erased);
          } else {
            onPlayFoley('ui_click');
            persistState(setCalcudokuTool(stateRef.current, 'erase'));
          }
        } else if (ev.tool === 'fill' || ev.tool === 'pencil') {
          onPlayFoley('ui_click');
          persistState(setCalcudokuTool(stateRef.current, ev.tool));
        }
      } else if (ev.type === 'backspace') {
        const erased = eraseCalcudokuCell(stateRef.current);
        if (erased !== stateRef.current) {
          onPlayFoley('key_backspace');
          persistState(erased);
        }
      }
    });
  }, [handleDigitEntry, keyboardChannel, onPlayFoley, persistState]);

  // Desktop physical keyboard arrows & 1-N + Backspace + 'p'/'n' (Graphite Pencil toggle; zero double-fire with BookShell)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
      const puz = activePuzzleRef.current;
      if (e.key >= '1' && e.key <= String(puz.size)) {
        e.preventDefault();
        handleDigitEntry(Number(e.key));
      } else if (e.key === 'Backspace' || e.key === 'Delete') {
        e.preventDefault();
        const erased = eraseCalcudokuCell(stateRef.current);
        if (erased !== stateRef.current) {
          onPlayFoley('key_backspace');
          persistState(erased);
        }
      } else if (e.key === 'p' || e.key === 'P' || e.key === 'n' || e.key === 'N') {
        e.preventDefault();
        onPlayFoley('ui_click');
        const nextTool = stateRef.current.tool === 'pencil' ? 'fill' : 'pencil';
        persistState(setCalcudokuTool(stateRef.current, nextTool));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        persistState(moveCalcudokuSelection(stateRef.current, puz, 'up'));
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        persistState(moveCalcudokuSelection(stateRef.current, puz, 'down'));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        persistState(moveCalcudokuSelection(stateRef.current, puz, 'left'));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        persistState(moveCalcudokuSelection(stateRef.current, puz, 'right'));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleDigitEntry, onPlayFoley, persistState]);

  const handleJumpToLedger = useCallback(
    (targetIdx: number) => {
      if (seedPool.length === 0) return;
      const clampedIdx = Math.min(Math.max(0, targetIdx), seedPool.length - 1);
      const curBoard = activePuzzleRef.current;
      const curSolved = evaluateCalcudoku(stateRef.current, curBoard).isSolved;
      const solvedIds = curSolved
        ? appendSolvedBoardId(stateRef.current.solvedBoardIds, curBoard.id)
        : stateRef.current.solvedBoardIds ?? [];
      const nextBoard = seedPool[clampedIdx] ?? puzzle;
      clearTimers();
      solvedFiredRef.current = false;
      halfwayFiredRef.current = false;
      setNoticeText('');
      startedAtRef.current = Date.now();
      onPlayFoley('page_flip');
      persistState(
        { ...createInitialCalcudokuState(nextBoard, clampedIdx), solvedBoardIds: solvedIds },
        nextBoard,
      );
      publishBoardPoolSummary(puzzle.id, {
        currentIndex: clampedIdx,
        total: seedPool.length,
        items: seedPool.map((b, idx) => ({
          index: idx,
          id: b.id,
          title: sanitizeBoardTitle(b.title) || `Calcudoku #${idx + 1}`,
          difficulty: b.difficulty,
          solved: solvedIds.includes(b.id),
        })),
      });
    },
    [clearTimers, onPlayFoley, persistState, puzzle, seedPool],
  );

  const handlePlayNextLedger = useCallback(() => {
    if (seedPool.length <= 1) return;
    const curIdx = Math.min(Math.max(0, stateRef.current.replayIndex ?? 0), seedPool.length - 1);
    const curBoard = activePuzzleRef.current;
    const curSolved = evaluateCalcudoku(stateRef.current, curBoard).isSolved;
    const mergedSolved = new Set<string>([
      ...(stateRef.current.solvedBoardIds ?? []),
      ...getSolvedBoardIdsForPuzzle(puzzle.id),
    ]);
    if (curSolved) mergedSolved.add(curBoard.id);
    const nextIdx = pickNextSequentialBoardIndex(seedPool, curIdx, Array.from(mergedSolved));
    handleJumpToLedger(nextIdx);
  }, [handleJumpToLedger, puzzle.id, seedPool]);

  const mergedSolvedIds = useMemo(() => {
    const solvedSet = new Set<string>([
      ...(state.solvedBoardIds ?? []),
      ...getSolvedBoardIdsForPuzzle(puzzle.id),
    ]);
    if (evaluation.isSolved) solvedSet.add(activePuzzle.id);
    return Array.from(solvedSet);
  }, [activePuzzle.id, evaluation.isSolved, puzzle.id, state.solvedBoardIds]);

  const nextSequentialIdx = useMemo(
    () => pickNextSequentialBoardIndex(seedPool, replayIndex, mergedSolvedIds),
    [mergedSolvedIds, replayIndex, seedPool],
  );

  const gcSummaryItems = useMemo(() => {
    const solvedSet = new Set(mergedSolvedIds);
    return seedPool.map((b, idx) => ({
      index: idx,
      id: b.id,
      title: sanitizeBoardTitle(b.title) || `Calcudoku #${idx + 1}`,
      difficulty: b.difficulty,
      solved: solvedSet.has(b.id),
    }));
  }, [mergedSolvedIds, seedPool]);

  useBoardSessionBridge({
    puzzleId: puzzle.id,
    currentIndex: replayIndex,
    nextIndex: nextSequentialIdx,
    items: gcSummaryItems,
    isCurrentSolved: evaluation.isSolved,
    lazyLoading,
    onJumpToBoard: handleJumpToLedger,
  });

  useEffect(() => {
    registerHandle({
      requestHint() {
        const res = applyCalcudokuHint(stateRef.current, activePuzzleRef.current);
        if (!res.cell) return;
        onPlayFoley('hint_rustle');
        showNotice(
          res.fixedWrong
            ? 'Hint: Corrected one misplaced digit.'
            : 'Hint: Stamped one verified brass digit.',
          1800,
        );
        persistState(res.state);
      },
      undo() {
        if (stateRef.current.undoStack.length === 0) return;
        onPlayFoley('ui_click');
        persistState(undoCalcudoku(stateRef.current));
      },
      redo() {
        if (stateRef.current.redoStack.length === 0) return;
        onPlayFoley('ui_click');
        persistState(redoCalcudoku(stateRef.current));
      },
      reset() {
        clearTimers();
        solvedFiredRef.current = false;
        halfwayFiredRef.current = false;
        setNoticeText('');
        startedAtRef.current = Date.now();
        onPlayFoley('page_flip');
        persistState(createInitialCalcudokuState(activePuzzleRef.current, replayIndex), activePuzzleRef.current);
      },
      zoomReset() {
        // Fits natively
      },
    });
    return () => registerHandle(null);
  }, [clearTimers, onPlayFoley, persistState, registerHandle, replayIndex, showNotice]);

  // Responsive board sizing (5x5 -> ~62px cells, 6x6 -> ~52px cells on 390x844; landscape side-by-side!)
  const isTight = viewportMode === 'portrait-tight';
  const isLandscape = viewportMode === 'landscape';
  const isDesktop = viewportMode === 'desktop';
  const sideDockLandscape = isLandscape && stageBox.width >= 380;

  const n = activePuzzle.size;
  const bezelPadPx = isTight || isLandscape ? 4 : 6;
  const bezelChromePx = bezelPadPx * 2 + 10;
  const sideColReserve = sideDockLandscape ? 168 : 0;
  const availW = Math.max(150, stageBox.width - 12 - sideColReserve - bezelChromePx);
  const availH = Math.max(
    132,
    stageBox.height - (sideDockLandscape ? 8 : isLandscape ? 54 : isTight ? 54 : 64) - bezelChromePx,
  );

  const computedCell = Math.floor(Math.min(availW / n, availH / n));
  const fallbackCell = isDesktop ? (n === 5 ? 64 : 56) : isLandscape ? (n === 5 ? 46 : 38) : n === 5 ? 60 : 52;
  const minCell = isLandscape ? 26 : 42;
  const cellPx = Math.max(minCell, Math.min(isDesktop ? 68 : 64, computedCell > 22 ? computedCell : fallbackCell));
  const boardPx = cellPx * n;

  const selectedCageId = cageIndex.cageIdGrid[state.selectedRow]?.[state.selectedCol] ?? '';

  return (
    <div
      ref={containerRef}
      style={{
        display: 'flex',
        flexDirection: sideDockLandscape ? 'row' : 'column',
        alignItems: 'center',
        justifyContent: isLandscape ? 'center' : 'flex-start',
        gap: sideDockLandscape ? '12px' : isTight || isLandscape ? '5px' : '8px',
        width: '100%',
        height: '100%',
        paddingTop: isTight || isLandscape ? '2px' : '6px',
        paddingBottom: isLandscape ? '2px' : '4px',
        paddingLeft: '6px',
        paddingRight: '6px',
        boxSizing: 'border-box',
        backgroundColor: PUZZLE_CSS_TOKENS.paper,
        color: PUZZLE_CSS_TOKENS.ink,
        fontFamily: PRINT_TYPOGRAPHY.uiFamily,
        userSelect: 'none',
        overflow: 'hidden',
      }}
    >
      {/* Sculpted Walnut & Burnished-Brass Ledger Bezel */}
      <div
        data-bezel="walnut-brass"
        style={{
          position: 'relative',
          padding: `${bezelPadPx}px`,
          background: 'linear-gradient(155deg, #3D2B1F 0%, #2A1D15 55%, #37261A 100%)',
          borderWidth: '2px',
          borderStyle: 'solid',
          borderColor: '#C9A045',
          boxShadow:
            'inset 0 1px 0 rgba(255, 240, 198, 0.28), 0 0 0 1.5px #735318, 0 8px 20px rgba(28, 27, 25, 0.22)',
          flexShrink: 0,
        }}
      >
        {/* Four brass corner rivets */}
        {(
          [
            { top: '2px', left: '2px' },
            { top: '2px', right: '2px' },
            { bottom: '2px', left: '2px' },
            { bottom: '2px', right: '2px' },
          ] as const
        ).map((pos, idx) => (
          <span
            key={idx}
            aria-hidden="true"
            style={{
              position: 'absolute',
              ...pos,
              width: '4px',
              height: '4px',
              borderRadius: '50%',
              backgroundColor: '#EAD07E',
              boxShadow: '0 0 0 0.8px #5A3E10',
              pointerEvents: 'none',
            }}
          />
        ))}

        <div
          role="grid"
          aria-label={`${activePuzzle.title} calcudoku grid`}
          style={{
            display: 'grid',
            gridTemplateColumns: `repeat(${n}, ${cellPx}px)`,
            gridTemplateRows: `repeat(${n}, ${cellPx}px)`,
            width: `${boardPx}px`,
            height: `${boardPx}px`,
            borderWidth: '2.5px',
            borderStyle: 'solid',
            borderColor: PUZZLE_CSS_TOKENS.ink,
            backgroundColor: PUZZLE_CSS_TOKENS.paper,
            boxSizing: 'content-box',
          }}
        >
          {Array.from({ length: n }, (_, r) =>
            Array.from({ length: n }, (_, c) => {
              const key = `${r},${c}`;
              const cageId = cageIndex.cageIdGrid[r][c];
              const anchorCage = cageIndex.anchorCageByKey.get(key) ?? null;
              const cageStatus = evaluation.cageStatusById[cageId] ?? 'incomplete';

              const topWall = r === 0 || cageIndex.cageIdGrid[r - 1][c] !== cageId;
              const bottomWall = r === n - 1 || cageIndex.cageIdGrid[r + 1][c] !== cageId;
              const leftWall = c === 0 || cageIndex.cageIdGrid[r][c - 1] !== cageId;
              const rightWall = c === n - 1 || cageIndex.cageIdGrid[r][c + 1] !== cageId;

              const val = state.values[r]?.[c] ?? 0;
              const cellNotes = state.notes[r]?.[c] ?? [];
              const isSelected = !evaluation.isSolved && r === state.selectedRow && c === state.selectedCol;
              const inSelectedCage = !evaluation.isSolved && cageId === selectedCageId;
              const isDuplicate = evaluation.duplicateCells.has(key);
              const isCageMismatch = cageStatus === 'mismatch';
              const isHinted = Boolean(state.revealed[r]?.[c]);

              const bg = evaluation.isSolved
                ? '#E3F2E8'
                : isDuplicate || isCageMismatch
                  ? '#FDEBE8'
                  : isSelected
                    ? '#F8E3A3'
                    : inSelectedCage
                      ? '#FAF0D4'
                      : PUZZLE_CSS_TOKENS.paper;

              const labelColor =
                cageStatus === 'mismatch'
                  ? PRINT_PALETTE.vermilion
                  : cageStatus === 'satisfied'
                    ? PRINT_PALETTE.pressGreen
                    : '#5A3E10';

              return (
                <button
                  key={key}
                  type="button"
                  role="gridcell"
                  data-calc-cell={key}
                  data-cage-id={cageId}
                  data-cage-status={cageStatus}
                  aria-selected={isSelected}
                  aria-label={`Row ${r + 1} Col ${c + 1}${anchorCage ? `, cage ${formatCageLabel(anchorCage)}` : ''}${val ? `, value ${val}` : ', empty'}`}
                  onClick={() => {
                    onPlayFoley('ui_click');
                    const selected = selectCalcudokuCell(stateRef.current, activePuzzle, r, c);
                    if (stateRef.current.tool === 'erase') {
                      persistState(eraseCalcudokuCell(selected));
                    } else {
                      persistState(selected);
                    }
                  }}
                  style={{
                    position: 'relative',
                    width: `${cellPx}px`,
                    height: `${cellPx}px`,
                    padding: 0,
                    margin: 0,
                    boxSizing: 'border-box',
                    borderTopWidth: topWall ? '2.5px' : '1px',
                    borderBottomWidth: bottomWall ? '2.5px' : '1px',
                    borderLeftWidth: leftWall ? '2.5px' : '1px',
                    borderRightWidth: rightWall ? '2.5px' : '1px',
                    borderTopStyle: topWall ? 'solid' : 'dashed',
                    borderBottomStyle: bottomWall ? 'solid' : 'dashed',
                    borderLeftStyle: leftWall ? 'solid' : 'dashed',
                    borderRightStyle: rightWall ? 'solid' : 'dashed',
                    borderTopColor: topWall ? '#1C1B19' : '#C7BAA2',
                    borderBottomColor: bottomWall ? '#1C1B19' : '#C7BAA2',
                    borderLeftColor: leftWall ? '#1C1B19' : '#C7BAA2',
                    borderRightColor: rightWall ? '#1C1B19' : '#C7BAA2',
                    backgroundColor: bg,
                    boxShadow: isSelected
                      ? `inset 0 0 0 2.5px ${isDuplicate || isCageMismatch ? PRINT_PALETTE.vermilion : PRINT_PALETTE.cobalt}`
                      : 'none',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    transition: 'background-color 140ms ease',
                  }}
                >
                  {/* Crisp Top-Left Engraved Brass Cage Operation Stamp (strictly >= 12px!) */}
                  {anchorCage && (
                    <span
                      data-cage-label={anchorCage.id}
                      style={{
                        position: 'absolute',
                        top: '2px',
                        left: '3px',
                        fontFamily: PRINT_TYPOGRAPHY.uiFamily,
                        fontSize: '12px',
                        fontWeight: 800,
                        lineHeight: 1,
                        letterSpacing: '-0.02em',
                        fontVariantNumeric: 'tabular-nums',
                        color: labelColor,
                        pointerEvents: 'none',
                      }}
                    >
                      {formatCageLabel(anchorCage)}
                    </span>
                  )}

                  {/* Centered Fraunces Digit OR Graphite Pencil Candidates */}
                  {val > 0 ? (
                    <span
                      style={{
                        fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                        fontSize: `${Math.max(15, Math.min(26, Math.round(cellPx * 0.44)))}px`,
                        fontWeight: 800,
                        lineHeight: 1,
                        paddingTop: anchorCage ? (cellPx < 42 ? '7px' : '9px') : '2px',
                        color: isDuplicate || isCageMismatch
                          ? PRINT_PALETTE.vermilion
                          : isHinted
                            ? PRINT_PALETTE.cobalt
                            : PUZZLE_CSS_TOKENS.ink,
                        pointerEvents: 'none',
                      }}
                    >
                      {val}
                    </span>
                  ) : cellNotes.length > 0 ? (
                    <span
                      data-pencil-notes={cellNotes.join(',')}
                      style={{
                        position: 'absolute',
                        bottom: '2px',
                        left: '3px',
                        right: '3px',
                        fontFamily: PRINT_TYPOGRAPHY.uiFamily,
                        fontSize: '12px',
                        fontWeight: 700,
                        lineHeight: 1.05,
                        letterSpacing: '0.04em',
                        color: PUZZLE_CSS_TOKENS.graphite,
                        textAlign: 'center',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        pointerEvents: 'none',
                      }}
                    >
                      {cellNotes.join(' ')}
                    </span>
                  ) : null}
                </button>
              );
            }),
          )}
        </div>
      </div>

      {/* Editorial Status & Post-Solve Ledger Switcher */}
      <div
        style={{
          width: sideDockLandscape ? 'clamp(136px, 28%, 196px)' : `${boardPx + bezelPadPx * 2 + 4}px`,
          maxWidth: '100%',
          minWidth: 0,
          display: 'flex',
          flexDirection: 'column',
          alignItems: sideDockLandscape ? 'flex-start' : 'center',
          gap: '6px',
          flexShrink: sideDockLandscape ? 1 : 0,
        }}
      >
        <div
          aria-live="polite"
          style={{
            minHeight: '20px',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: sideDockLandscape ? 'flex-start' : 'center',
            gap: '6px',
            fontSize: '12px',
            fontWeight: 700,
            textAlign: sideDockLandscape ? 'left' : 'center',
            color:
              evaluation.duplicateCells.size > 0 || evaluation.mismatchedCageIds.length > 0
                ? PRINT_PALETTE.vermilion
                : '#5A3E10',
          }}
        >
          {(() => {
            const tierMeta = getDifficultyBadgeMeta(activePuzzle.difficulty);
            return (
              <span
                data-difficulty-tier={tierMeta.label.toLowerCase()}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  padding: '1px 5px',
                  borderTop: `1px solid ${tierMeta.borderColor}`,
                  borderBottom: `1.5px solid ${tierMeta.borderColor}`,
                  backgroundColor: tierMeta.bgColor,
                  color: tierMeta.inkColor,
                  fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                  fontSize: '12px',
                  fontWeight: 800,
                  letterSpacing: '0.06em',
                  lineHeight: 1.1,
                  flexShrink: 0,
                }}
              >
                {tierMeta.label}
              </span>
            );
          })()}
          <span data-calc-notice="true">
            {noticeText ||
              (evaluation.isSolved
                ? activePuzzle.revealToast ?? GILDED_CALCUDOKU_WIT.winQuip
                : `${evaluation.satisfiedCageCount}/${evaluation.totalCageCount} cages balanced · ${
                    state.tool === 'pencil' ? 'Graphite Mode ON' : 'Ink Mode'
                  }`)}
          </span>
        </div>

        {evaluation.isSolved && seedPool.length > 1 && (() => {
          const nextBoard = seedPool[nextSequentialIdx];
          const allSolved = seedPool.every((b) => mergedSolvedIds.includes(b.id));
          return (
            <button
              type="button"
              data-calc-next="true"
              data-next-puzzle-btn="true"
              data-next-board-id={nextBoard?.id}
              data-next-board-index={nextSequentialIdx}
              data-next-difficulty={nextBoard?.difficulty ?? 'medium'}
              onClick={handlePlayNextLedger}
              style={{
                minHeight: '44px',
                padding: '0 16px',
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
                whiteSpace: 'nowrap',
                cursor: 'pointer',
              }}
            >
              {formatNextSequentialBoardCta(seedPool.length, nextSequentialIdx, allSolved)}
            </button>
          );
        })()}
      </div>
    </div>
  );
};
