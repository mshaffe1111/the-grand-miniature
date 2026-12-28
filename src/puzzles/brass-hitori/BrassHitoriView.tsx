import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PUZZLE_CSS_TOKENS } from '../shared/puzzleThemeVars';
import { useStaleSolvedSelfHeal } from '../shared/useStaleSolvedSelfHeal';
import { resolveSavedBoardIndex, sanitizeBoardTitle, withBoardSaveStamp } from '../shared/saveHygiene';
import {
  notifyBoardSolved,
  publishBoardPoolSummary,
  useBoardSessionBridge,
} from '../shared/boardSessionBridge';
import {
  getCachedLazyBrassHitori,
  isCampaignPuzzleId,
  loadLazyBrassHitori,
  useLazyReplayExtras,
} from '../content/lazyReplayLoader';
import {
  PRINT_PALETTE,
  PRINT_TYPOGRAPHY,
  type PuzzlePageProps,
} from '../../contracts';
import {
  applyHitoriHint,
  BRASS_HITORI_WIT,
  computeHitoriProgressPercent,
  createInitialHitoriState,
  cycleHitoriCell,
  evaluateBrassHitori,
  getBrassHitoriSeedPool,
  hitoriKey,
  hydrateHitoriState,
  redoHitori,
  setHitoriCell,
  setHitoriTool,
  undoHitori,
  type BrassHitoriBoard,
  type BrassHitoriData,
  type BrassHitoriState,
  type HitoriCellMark,
  type HitoriTool,
} from './engine';

export const BrassHitoriView: React.FC<
  PuzzlePageProps<BrassHitoriData, BrassHitoriState>
> = ({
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
  const baseSeedPool = useMemo(() => getBrassHitoriSeedPool(puzzle), [puzzle]);
  const { extras: lazyBoards, loading: lazyLoading } = useLazyReplayExtras(
    isCampaignPuzzleId(puzzle.id),
    () => getCachedLazyBrassHitori(),
    () => loadLazyBrassHitori(),
    `bh-lazy:${puzzle.id}`,
  );
  const seedPool = useMemo(() => {
    if (lazyBoards.length === 0) return baseSeedPool;
    const seen = new Set(baseSeedPool.map((b) => b.id));
    return [...baseSeedPool, ...lazyBoards.filter((b) => !seen.has(b.id))];
  }, [baseSeedPool, lazyBoards]);
  const [state, setState] = useState<BrassHitoriState>(() => {
    const idx = resolveSavedBoardIndex(seedPool, savedState);
    return hydrateHitoriState(seedPool[idx] ?? puzzle, savedState, idx);
  });

  const replayIndex = Math.min(
    Math.max(0, state.replayIndex ?? 0),
    Math.max(0, seedPool.length - 1),
  );
  const activePuzzle = seedPool[replayIndex] ?? puzzle;
  const evaluation = useMemo(
    () => evaluateBrassHitori(state, activePuzzle),
    [activePuzzle, state],
  );
  const isSolvedNow = evaluation.isSolved;

  const [focusedCell, setFocusedCell] = useState<{ r: number; c: number } | null>(null);
  const [hintPulseKey, setHintPulseKey] = useState<string | null>(null);
  const [noticeText, setNoticeText] = useState<string>('');
  const [stageBox, setStageBox] = useState<{ width: number; height: number }>({
    width: 374,
    height: 540,
  });

  const containerRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;
  const activePuzzleRef = useRef(activePuzzle);

  useStaleSolvedSelfHeal({
    externalSolved,
    isSolvedNow,
    healKey: `${puzzle.id}:${replayIndex}`,
    getEnvelope: () => withBoardSaveStamp({ ...stateRef.current, replayIndex }, activePuzzleRef.current.id),
    getProgressPercent: () => computeHitoriProgressPercent(stateRef.current, activePuzzleRef.current),
    onStateChange,
    paused: lazyLoading && (savedState?.replayIndex ?? 0) >= baseSeedPool.length,
  });
  activePuzzleRef.current = activePuzzle;
  const solvedFiredRef = useRef(isSolvedNow);
  const deepHydratedForRef = useRef<string | null>(null);
  useEffect(() => {
    if (lazyLoading || deepHydratedForRef.current === puzzle.id) return;
    deepHydratedForRef.current = puzzle.id;
    if (lazyBoards.length === 0 || !savedState) return;
    const savedIdx = resolveSavedBoardIndex(seedPool, savedState);
    if (savedIdx < baseSeedPool.length) return;
    const nextBoard = seedPool[savedIdx];
    if (!nextBoard || stateRef.current.boardId === nextBoard.id) return;
    const hydrated = hydrateHitoriState(nextBoard, savedState, savedIdx);
    stateRef.current = hydrated;
    activePuzzleRef.current = nextBoard;
    solvedFiredRef.current = evaluateBrassHitori(hydrated, nextBoard).isSolved;
    setState(hydrated);
  }, [baseSeedPool.length, lazyBoards.length, lazyLoading, puzzle.id, savedState, seedPool]);
  const halfwayFiredRef = useRef(false);
  const startedAtRef = useRef(Date.now());
  const prevSavedStateRef = useRef<BrassHitoriState | null | undefined>(savedState);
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

  // Measure untransformed stage size cleanly via ResizeObserver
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
    const t = window.setTimeout(measure, 340);
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (entry && entry.contentRect.width > 0 && entry.contentRect.height > 0) {
          const w = Math.round(entry.contentRect.width);
          const h = Math.round(entry.contentRect.height);
          setStageBox((prev) =>
            prev.width === w && prev.height === h ? prev : { width: w, height: h },
          );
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

  // Re-hydrate on puzzle.id change
  const hydratedPuzzleIdRef = useRef<string>(puzzle.id);
  useEffect(() => {
    if (hydratedPuzzleIdRef.current === puzzle.id) return;
    hydratedPuzzleIdRef.current = puzzle.id;
    clearTimers();
    const idx = resolveSavedBoardIndex(seedPool, savedState);
    const targetBoard = seedPool[idx] ?? puzzle;
    const next = hydrateHitoriState(targetBoard, savedState, idx);
    setState(next);
    stateRef.current = next;
    activePuzzleRef.current = targetBoard;
    setFocusedCell(null);
    setHintPulseKey(null);
    setNoticeText('');
    solvedFiredRef.current = evaluateBrassHitori(next, targetBoard).isSolved;
    halfwayFiredRef.current = false;
    startedAtRef.current = Date.now();
    prevSavedStateRef.current = savedState;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [puzzle.id]);

  // Guard against external Shell Clear Page / Play Again deleting savedState in place
  useEffect(() => {
    const prevSaved = prevSavedStateRef.current;
    prevSavedStateRef.current = savedState;
    const hasProgress =
      stateRef.current.undoStack.length > 0 ||
      stateRef.current.marks.some((row) => row.some((c) => c !== 0)) ||
      stateRef.current.replayIndex > 0 ||
      stateRef.current.hintsUsed > 0 ||
      solvedFiredRef.current ||
      evaluateBrassHitori(stateRef.current, activePuzzleRef.current).shadedCount > 0;
    if (prevSaved != null && savedState == null && hasProgress) {
      clearTimers();
      solvedFiredRef.current = false;
      halfwayFiredRef.current = false;
      setFocusedCell(null);
      setHintPulseKey(null);
      setNoticeText('');
      startedAtRef.current = Date.now();
      const curIdx = Math.min(Math.max(0, stateRef.current.replayIndex ?? 0), Math.max(0, seedPool.length - 1));
      const curBoard = seedPool[curIdx] ?? activePuzzleRef.current ?? puzzle;
      const fresh = createInitialHitoriState(curBoard, curIdx);
      stateRef.current = fresh;
      activePuzzleRef.current = curBoard;
      setState(fresh);
    }
  }, [clearTimers, puzzle, savedState, seedPool]);

  // Direct ledger-tile interaction — zero OS keyboard popup
  useEffect(() => {
    onKeyboardSpecChange({ kind: 'none' });
  }, [onKeyboardSpecChange]);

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
    (next: BrassHitoriState, boardOverride?: BrassHitoriBoard) => {
      const targetBoard = boardOverride ?? activePuzzleRef.current;
      const liveState: BrassHitoriState = { ...next, boardId: targetBoard.id };
      stateRef.current = liveState;
      activePuzzleRef.current = targetBoard;
      setState(liveState);
      onStateChange(
        withBoardSaveStamp(liveState, targetBoard.id),
        computeHitoriProgressPercent(liveState, targetBoard),
      );

      const ev = evaluateBrassHitori(next, targetBoard);
      if (ev.isSolved) {
        setFocusedCell(null);
        setNoticeText('');
        if (!solvedFiredRef.current) {
          solvedFiredRef.current = true;
          onPlayFoley('success_chime');
          notifyBoardSolved(onSolved, {
            puzzleId: puzzle.id,
            boardId: targetBoard.id,
            difficulty: targetBoard.difficulty,
            elapsedMs: Date.now() - startedAtRef.current,
            hintsUsed: next.hintsUsed,
            summaryLine: targetBoard.revealToast ?? BRASS_HITORI_WIT.winQuip,
          });
        }
      } else {
        solvedFiredRef.current = false;
        if (ev.adjacentShadedCells.size > 0) {
          showNotice(BRASS_HITORI_WIT.adjacentShadeQuip, 2400);
        } else if (ev.disconnectedWhiteCells.size > 0) {
          showNotice(BRASS_HITORI_WIT.disconnectedQuip, 2400);
        } else if (
          !halfwayFiredRef.current &&
          ev.shadedCount >= Math.ceil(targetBoard.solutionShaded.length / 2)
        ) {
          halfwayFiredRef.current = true;
          showNotice(BRASS_HITORI_WIT.halfwayQuip, 2000);
        }
      }
    },
    [onPlayFoley, onSolved, onStateChange, puzzle.id, showNotice],
  );

  // Full multi-step Undo/Redo (even post-solve!)
  useEffect(() => {
    onCapabilitiesChange({
      canUndo: state.undoStack.length > 0,
      canRedo: state.redoStack.length > 0,
      canHint: !isSolvedNow,
      isZoomed: false,
    });
  }, [isSolvedNow, onCapabilitiesChange, state.redoStack.length, state.undoStack.length]);

  useEffect(() => {
    const boardTag = '';
    if (isSolvedNow) {
      onContextStripChange({
        label: `BRASS HITORI${boardTag}`,
        text: activePuzzle.revealToast ?? BRASS_HITORI_WIT.winQuip,
        counter: 'CLEAR',
      });
    } else if (evaluation.adjacentShadedCells.size > 0) {
      onContextStripChange({
        label: `TOUCHING STAMPS${boardTag}`,
        text: BRASS_HITORI_WIT.adjacentShadeQuip,
        counter: `${evaluation.duplicateCells.size} DUPS`,
      });
    } else if (evaluation.disconnectedWhiteCells.size > 0) {
      onContextStripChange({
        label: `SPLIT FIELD${boardTag}`,
        text: BRASS_HITORI_WIT.disconnectedQuip,
        counter: `${evaluation.whiteComponents.length} ZONES`,
      });
    } else {
      onContextStripChange({
        label: `HITORI ${activePuzzle.size}×${activePuzzle.size}${boardTag}`,
        text: 'Shade duplicate numbers—no touching stamps, keep white cells connected.',
        counter: `${evaluation.duplicateCells.size} DUPS`,
      });
    }
  }, [
    activePuzzle.revealToast,
    activePuzzle.size,
    evaluation.adjacentShadedCells.size,
    evaluation.disconnectedWhiteCells.size,
    evaluation.duplicateCells.size,
    evaluation.whiteComponents.length,
    isSolvedNow,
    onContextStripChange,
    replayIndex,
    seedPool.length,
  ]);

  const handleJumpToBoard = useCallback(
    (targetIdx: number) => {
      if (seedPool.length === 0) return;
      const clampedIdx = Math.min(Math.max(0, targetIdx), seedPool.length - 1);
      const nextBoard = seedPool[clampedIdx] ?? puzzle;
      clearTimers();
      solvedFiredRef.current = false;
      halfwayFiredRef.current = false;
      setFocusedCell(null);
      setHintPulseKey(null);
      setNoticeText('');
      startedAtRef.current = Date.now();
      onPlayFoley('page_flip');
      persistState(createInitialHitoriState(nextBoard, clampedIdx), nextBoard);
      publishBoardPoolSummary(puzzle.id, {
        currentIndex: clampedIdx,
        total: seedPool.length,
        items: seedPool.map((b, idx) => ({
          index: idx,
          id: b.id,
          title: sanitizeBoardTitle(b.title) || `Hitori #${idx + 1}`,
          difficulty: b.difficulty,
          solved: false,
        })),
      });
    },
    [clearTimers, onPlayFoley, persistState, puzzle, seedPool],
  );

  const handlePlayNextBoard = useCallback(() => {
    if (seedPool.length <= 1) return;
    const curIdx = Math.min(Math.max(0, stateRef.current.replayIndex ?? 0), seedPool.length - 1);
    handleJumpToBoard((curIdx + 1) % seedPool.length);
  }, [handleJumpToBoard, seedPool.length]);

  const hitoriSummaryItems = useMemo(
    () =>
      seedPool.map((b, idx) => ({
        index: idx,
        id: b.id,
        title: sanitizeBoardTitle(b.title) || `Hitori #${idx + 1}`,
        difficulty: b.difficulty,
        solved: idx === replayIndex && isSolvedNow,
      })),
    [isSolvedNow, replayIndex, seedPool],
  );

  useBoardSessionBridge({
    puzzleId: puzzle.id,
    currentIndex: replayIndex,
    items: hitoriSummaryItems,
    isCurrentSolved: isSolvedNow,
    lazyLoading,
    onJumpToBoard: handleJumpToBoard,
  });

  const handleSelectTool = useCallback(
    (tool: HitoriTool) => {
      if (stateRef.current.tool === tool) return;
      onPlayFoley('ui_click');
      const liveNext: BrassHitoriState = {
        ...setHitoriTool(stateRef.current, tool),
        boardId: activePuzzleRef.current.id,
      };
      stateRef.current = liveNext;
      setState(liveNext);
      onStateChange(
        withBoardSaveStamp(liveNext, activePuzzleRef.current.id),
        computeHitoriProgressPercent(liveNext, activePuzzleRef.current),
      );
    },
    [onPlayFoley, onStateChange],
  );

  const playCellFoley = useCallback(
    (nextVal: HitoriCellMark, evAfter: ReturnType<typeof evaluateBrassHitori>) => {
      if (evAfter.adjacentShadedCells.size > 0 || evAfter.disconnectedWhiteCells.size > 0) {
        onPlayFoley('error_thud', { volume: 0.65 });
      } else if (nextVal === 1) {
        onPlayFoley('stamp_slam', { volume: 0.55 });
      } else if (nextVal === 2) {
        onPlayFoley('dot_snap', { pitchRate: 1.05 });
      } else {
        onPlayFoley('ui_click');
      }
    },
    [onPlayFoley],
  );

  const handleCellAction = useCallback(
    (r: number, c: number, toolOverride?: HitoriTool) => {
      const board = activePuzzleRef.current;
      const next = cycleHitoriCell(stateRef.current, board, r, c, toolOverride);
      if (next === stateRef.current) return;
      const evAfter = evaluateBrassHitori(next, board);
      if (!evAfter.isSolved) playCellFoley(next.marks[r][c], evAfter);
      persistState(next);
    },
    [persistState, playCellFoley],
  );

  // Register PuzzleEngineHandle
  useEffect(() => {
    registerHandle({
      requestHint() {
        const res = applyHitoriHint(stateRef.current, activePuzzleRef.current);
        if (res.action === 'already-solved' || !res.cell) return;
        onPlayFoley('hint_rustle');
        setHintPulseKey(hitoriKey(res.cell.r, res.cell.c));
        schedule(() => setHintPulseKey(null), 1200);
        showNotice(
          res.action === 'unshaded-wrong'
            ? 'Hint: Unshaded & circled one square that must stay white.'
            : 'Hint: Shaded one forced duplicate brass tile.',
          1800,
        );
        persistState(res.state);
      },
      undo() {
        if (stateRef.current.undoStack.length === 0) return;
        onPlayFoley('ui_click');
        persistState(undoHitori(stateRef.current));
      },
      redo() {
        if (stateRef.current.redoStack.length === 0) return;
        onPlayFoley('ui_click');
        persistState(redoHitori(stateRef.current));
      },
      reset() {
        clearTimers();
        solvedFiredRef.current = false;
        halfwayFiredRef.current = false;
        setFocusedCell(null);
        setHintPulseKey(null);
        setNoticeText('');
        startedAtRef.current = Date.now();
        onPlayFoley('page_flip');
        persistState(
          createInitialHitoriState(activePuzzleRef.current, replayIndex),
          activePuzzleRef.current,
        );
      },
      zoomReset() {
        // Fits natively without zoom
      },
    });
    return () => registerHandle(null);
  }, [clearTimers, onPlayFoley, persistState, registerHandle, replayIndex, schedule, showNotice]);

  // Desktop PC Keyboard: Arrow*, Space/Enter cycle, C circle/keep, Backspace/Delete clear (defaultPrevented safe!)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'TEXTAREA' || target.isContentEditable)) return;

      const board = activePuzzleRef.current;
      const cur = focusedCell ?? { r: 0, c: 0 };

      if (
        e.key === 'ArrowUp' ||
        e.key === 'ArrowDown' ||
        e.key === 'ArrowLeft' ||
        e.key === 'ArrowRight'
      ) {
        e.preventDefault();
        let nr = cur.r;
        let nc = cur.c;
        if (e.key === 'ArrowUp') nr = (nr + board.size - 1) % board.size;
        if (e.key === 'ArrowDown') nr = (nr + 1) % board.size;
        if (e.key === 'ArrowLeft') nc = (nc + board.size - 1) % board.size;
        if (e.key === 'ArrowRight') nc = (nc + 1) % board.size;
        setFocusedCell({ r: nr, c: nc });
        return;
      }

      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        setFocusedCell(cur);
        handleCellAction(cur.r, cur.c);
        return;
      }

      if (e.key === 'c' || e.key === 'C') {
        e.preventDefault();
        setFocusedCell(cur);
        handleCellAction(cur.r, cur.c, 'keep');
        return;
      }

      if (e.key === 'Backspace' || e.key === 'Delete') {
        e.preventDefault();
        setFocusedCell(cur);
        const cleared = setHitoriCell(stateRef.current, board, cur.r, cur.c, 0, true);
        if (cleared !== stateRef.current) {
          onPlayFoley('ui_click');
          persistState(cleared);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [focusedCell, handleCellAction, onPlayFoley, persistState]);

  // Responsive layout math across 360x660, 390x844, 844x390 Landscape, 1280x800 Desktop
  const isLandscape = viewportMode === 'landscape';
  const isTight = viewportMode === 'portrait-tight';
  const n = activePuzzle.size;
  const bezelPadPx = isLandscape ? 6 : isTight ? 7 : 10;
  const landscapeRailW = Math.min(248, Math.max(200, Math.floor(stageBox.width * 0.35)));

  const availW = isLandscape
    ? Math.max(220, stageBox.width - landscapeRailW - bezelPadPx * 2 - 22)
    : Math.max(280, stageBox.width - bezelPadPx * 2 - 12);
  const availH = isLandscape
    ? Math.max(230, stageBox.height - bezelPadPx * 2 - 10)
    : Math.max(250, stageBox.height - (isTight ? 116 : 134) - bezelPadPx * 2);

  const minCell = n >= 7 ? (isLandscape ? 32 : 38) : isLandscape ? 36 : 42;
  const cellPx = Math.max(minCell, Math.min(64, Math.floor(Math.min(availW, availH) / n)));
  const gridPx = cellPx * n;

  const hasHardError =
    evaluation.adjacentShadedCells.size > 0 || evaluation.disconnectedWhiteCells.size > 0;
  const statusColor = hasHardError
    ? PRINT_PALETTE.vermilion
    : isSolvedNow
      ? PRINT_PALETTE.pressGreen
      : '#5A3E10';

  const footerText =
    noticeText ||
    (isSolvedNow
      ? activePuzzle.revealToast ?? BRASS_HITORI_WIT.winQuip
      : evaluation.duplicateCells.size > 0
        ? `${evaluation.duplicateCells.size} duplicate tiles left · ${evaluation.shadedCount} shaded`
        : `${evaluation.shadedCount} shaded · verify white connectivity`);

  return (
    <div
      ref={containerRef}
      data-puzzle-view="brass-hitori"
      data-board-id={activePuzzle.id}
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: isLandscape ? 'row' : 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: isLandscape ? '14px' : isTight ? '6px' : '8px',
        padding: isLandscape ? '4px 8px' : '4px 6px',
        boxSizing: 'border-box',
        overflow: 'hidden',
        userSelect: 'none',
        WebkitUserSelect: 'none',
      }}
    >
      {/* Walnut-and-Brass Collector Bezel */}
      <div
        data-bezel="walnut-brass"
        style={{
          padding: `${bezelPadPx}px`,
          background: 'linear-gradient(145deg, #3A2A1D 0%, #241A12 100%)',
          border: '2px solid #A87E34',
          boxShadow:
            'inset 0 0 0 1px rgba(235, 200, 114, 0.35), 0 8px 22px rgba(28, 22, 16, 0.24)',
          borderRadius: '4px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
        }}
      >
        <div
          role="grid"
          aria-label={`${activePuzzle.title} ${n} by ${n} Brass Hitori ledger`}
          style={{
            width: `${gridPx}px`,
            height: `${gridPx}px`,
            display: 'grid',
            gridTemplateColumns: `repeat(${n}, ${cellPx}px)`,
            gridTemplateRows: `repeat(${n}, ${cellPx}px)`,
            border: '1.5px solid #9E7428',
            backgroundColor: '#2B1F14',
          }}
        >
          {activePuzzle.numbers.map((numRow, r) =>
            numRow.map((num, c) => {
              const key = hitoriKey(r, c);
              const mark = state.marks[r]?.[c] ?? 0;
              const isDup = evaluation.duplicateCells.has(key);
              const isAdjShade = evaluation.adjacentShadedCells.has(key);
              const isDisconnected = evaluation.disconnectedWhiteCells.has(key);
              const isFocused = focusedCell?.r === r && focusedCell?.c === c;
              const isHinted = hintPulseKey === key;

              const bg =
                mark === 1
                  ? isAdjShade
                    ? 'linear-gradient(145deg, #6B2118 0%, #48140E 100%)'
                    : 'linear-gradient(145deg, #3D2B1C 0%, #23180F 100%)'
                  : isHinted
                    ? '#D8F1E1'
                    : isDisconnected
                      ? '#FDE2DD'
                      : isDup
                        ? '#FBEEC8'
                        : mark === 2
                          ? '#EBF6EE'
                          : '#FAF5E8';

              const textColor =
                mark === 1
                  ? isAdjShade
                    ? '#FFD4CC'
                    : 'rgba(229, 198, 134, 0.42)'
                  : isDisconnected
                    ? PRINT_PALETTE.vermilion
                    : mark === 2 && !isDup
                      ? PRINT_PALETTE.pressGreen
                      : isDup
                        ? '#8C331A'
                        : PUZZLE_CSS_TOKENS.ink;

              const stateWord =
                mark === 1 ? 'shaded walnut stamp' : mark === 2 ? 'circled keep' : 'open';
              const ringSize = Math.max(28, Math.round(cellPx * 0.72));

              return (
                <button
                  key={key}
                  type="button"
                  role="gridcell"
                  data-hitori-cell={key}
                  data-cell-mark={mark === 1 ? 'shaded' : mark === 2 ? 'circled' : 'open'}
                  data-duplicate={isDup ? 'true' : 'false'}
                  data-adj-shade={isAdjShade ? 'true' : 'false'}
                  data-disconnected={isDisconnected ? 'true' : 'false'}
                  aria-label={`Row ${r + 1} column ${c + 1}, number ${num}, ${stateWord}`}
                  onClick={() => {
                    setFocusedCell({ r, c });
                    handleCellAction(r, c);
                  }}
                  style={{
                    position: 'relative',
                    width: `${cellPx}px`,
                    height: `${cellPx}px`,
                    padding: 0,
                    margin: 0,
                    boxSizing: 'border-box',
                    border: isAdjShade || isDisconnected
                      ? `2px solid ${PRINT_PALETTE.vermilion}`
                      : isFocused
                        ? `2.5px solid ${PRINT_PALETTE.cobalt}`
                        : '0.5px solid #C6B490',
                    background: bg,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    outline: 'none',
                    transition: 'background 110ms ease',
                  }}
                >
                  {/* Circled Keep Emerald-Gold Ring */}
                  {mark === 2 && (
                    <span
                      aria-hidden="true"
                      style={{
                        position: 'absolute',
                        width: `${ringSize}px`,
                        height: `${ringSize}px`,
                        borderRadius: '50%',
                        border: `2.2px solid ${
                          isDisconnected || isDup
                            ? PRINT_PALETTE.vermilion
                            : PRINT_PALETTE.pressGreen
                        }`,
                        boxShadow:
                          !isDisconnected && !isDup
                            ? '0 0 0 1px rgba(201, 160, 69, 0.5)'
                            : undefined,
                        pointerEvents: 'none',
                      }}
                    />
                  )}

                  {/* Shaded Walnut Stamp Recessed Brass Cross-Hatch Frame */}
                  {mark === 1 && (
                    <span
                      aria-hidden="true"
                      style={{
                        position: 'absolute',
                        inset: '3px',
                        border: `1px solid ${
                          isAdjShade ? '#FF9D8E' : 'rgba(201, 160, 69, 0.38)'
                        }`,
                        borderRadius: '2px',
                        pointerEvents: 'none',
                      }}
                    />
                  )}

                  <span
                    style={{
                      position: 'relative',
                      fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                      fontSize: `${Math.max(18, Math.min(26, Math.round(cellPx * 0.46)))}px`,
                      fontWeight: mark === 1 ? 700 : 800,
                      fontVariantNumeric: 'tabular-nums',
                      color: textColor,
                      lineHeight: 1,
                      textDecoration: isDup && mark !== 1 ? 'underline' : 'none',
                      textDecorationColor: isDup && mark !== 1 ? PRINT_PALETTE.vermilion : undefined,
                      textUnderlineOffset: '3px',
                    }}
                  >
                    {num}
                  </span>
                </button>
              );
            }),
          )}
        </div>
      </div>

      {/* Editorial Tool Rail / Landscape Right Rail */}
      <div
        style={{
          width: isLandscape ? `${landscapeRailW}px` : `${gridPx + bezelPadPx * 2 + 4}px`,
          maxWidth: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: isTight ? '5px' : '8px',
          flexShrink: 0,
        }}
      >
        {isLandscape && (
          <div
            style={{
              width: '100%',
              borderBottom: `1px solid ${PUZZLE_CSS_TOKENS.paperRule}`,
              paddingBottom: '4px',
              textAlign: 'center',
            }}
          >
            <div
              style={{
                fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                fontSize: '15px',
                fontWeight: 700,
                color: PUZZLE_CSS_TOKENS.ink,
                lineHeight: 1.2,
              }}
            >
              {activePuzzle.title}
            </div>
            <div
              style={{
                fontFamily: PRINT_TYPOGRAPHY.uiFamily,
                fontSize: '12px',
                color: PUZZLE_CSS_TOKENS.graphite,
                marginTop: '2px',
              }}
            >
              {n}×{n} · {activePuzzle.difficulty.toUpperCase()}
            </div>
          </div>
        )}

        {/* ■ Shade | ○ Keep | ⌫ Clear Segmented Tool Rule (>= 44px tap targets) */}
        <div
          role="group"
          aria-label="Brass Hitori drafting tools"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: '100%',
            borderTop: `1px solid ${PUZZLE_CSS_TOKENS.paperRule}`,
            borderBottom: `1px solid ${PUZZLE_CSS_TOKENS.paperRule}`,
          }}
        >
          <button
            type="button"
            data-hitori-tool="shade"
            aria-pressed={state.tool === 'shade'}
            onClick={() => handleSelectTool('shade')}
            style={{
              flex: '1 1 0',
              minHeight: '44px',
              padding: '0 8px',
              border: 'none',
              borderBottom:
                state.tool === 'shade' ? '3px solid #3D2B1C' : '3px solid transparent',
              backgroundColor: state.tool === 'shade' ? '#EFE4CE' : 'transparent',
              color: state.tool === 'shade' ? PUZZLE_CSS_TOKENS.ink : PUZZLE_CSS_TOKENS.graphite,
              fontFamily: PRINT_TYPOGRAPHY.uiFamily,
              fontSize: '13px',
              fontWeight: state.tool === 'shade' ? 700 : 600,
              cursor: 'pointer',
              whiteSpace: 'nowrap',
            }}
          >
            ■ Shade
          </button>
          <button
            type="button"
            data-hitori-tool="keep"
            aria-pressed={state.tool === 'keep'}
            onClick={() => handleSelectTool('keep')}
            style={{
              flex: '1 1 0',
              minHeight: '44px',
              padding: '0 8px',
              border: 'none',
              borderLeft: `1px solid ${PUZZLE_CSS_TOKENS.paperRule}`,
              borderBottom:
                state.tool === 'keep'
                  ? `3px solid ${PRINT_PALETTE.pressGreen}`
                  : '3px solid transparent',
              backgroundColor: state.tool === 'keep' ? '#E5F2EA' : 'transparent',
              color: state.tool === 'keep' ? PUZZLE_CSS_TOKENS.ink : PUZZLE_CSS_TOKENS.graphite,
              fontFamily: PRINT_TYPOGRAPHY.uiFamily,
              fontSize: '13px',
              fontWeight: state.tool === 'keep' ? 700 : 600,
              cursor: 'pointer',
              whiteSpace: 'nowrap',
            }}
          >
            ○ Keep
          </button>
          <button
            type="button"
            data-hitori-tool="clear"
            aria-pressed={state.tool === 'clear'}
            onClick={() => handleSelectTool('clear')}
            style={{
              flex: '1 1 0',
              minHeight: '44px',
              padding: '0 8px',
              border: 'none',
              borderLeft: `1px solid ${PUZZLE_CSS_TOKENS.paperRule}`,
              borderBottom:
                state.tool === 'clear'
                  ? `3px solid ${PRINT_PALETTE.vermilion}`
                  : '3px solid transparent',
              backgroundColor: state.tool === 'clear' ? '#F6E6E1' : 'transparent',
              color: state.tool === 'clear' ? PUZZLE_CSS_TOKENS.ink : PUZZLE_CSS_TOKENS.graphite,
              fontFamily: PRINT_TYPOGRAPHY.uiFamily,
              fontSize: '13px',
              fontWeight: state.tool === 'clear' ? 700 : 600,
              cursor: 'pointer',
              whiteSpace: 'nowrap',
            }}
          >
            ⌫ Clear
          </button>
        </div>

        {/* Stationary Status Line */}
        <div
          aria-live="polite"
          data-hitori-notice="true"
          style={{
            minHeight: '22px',
            width: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            textAlign: 'center',
            fontFamily: PRINT_TYPOGRAPHY.uiFamily,
            fontSize: '12px',
            fontWeight: 700,
            lineHeight: 1.2,
            color: statusColor,
          }}
        >
          {footerText}
        </div>

        {/* Post-Solve Next Board (X/8) -> Switcher */}
        {isSolvedNow && seedPool.length > 1 && (
          <button
            type="button"
            data-hitori-next="true"
            data-next-puzzle-btn="true"
            onClick={handlePlayNextBoard}
            style={{
              minHeight: '44px',
              padding: '0 18px',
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
            {replayIndex + 1 < seedPool.length
              ? `Next Board (${replayIndex + 2}/${seedPool.length}) →`
              : `Replay Board (1/${seedPool.length}) →`}
          </button>
        )}
      </div>
    </div>
  );
};
