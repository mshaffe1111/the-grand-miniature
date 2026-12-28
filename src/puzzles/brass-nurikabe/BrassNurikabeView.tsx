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
  getCachedLazyBrassNurikabe,
  isCampaignPuzzleId,
  loadLazyBrassNurikabe,
  useLazyReplayExtras,
} from '../content/lazyReplayLoader';
import {
  PRINT_TYPOGRAPHY,
  type PuzzlePageProps,
} from '../../contracts';
import {
  applyNurikabeHint,
  BRASS_NURIKABE_WIT,
  buildClueMap,
  computeNurikabeProgressPercent,
  createInitialNurikabeState,
  cycleNurikabeCell,
  evaluateBrassNurikabe,
  getBrassNurikabeSeedPool,
  hydrateNurikabeState,
  nextMarkForTool,
  nurikabeKey,
  redoNurikabe,
  setNurikabeCell,
  setNurikabeTool,
  undoNurikabe,
  type BrassNurikabeBoard,
  type BrassNurikabeData,
  type BrassNurikabeState,
  type NurikabeCellMark,
  type NurikabeTool,
} from './engine';

/** Engraved subtle sea-glass wave ripple inside painted Stream tiles (zero OS emoji!) */
const SeaGlassRippleSvg: React.FC<{ isError: boolean; tileSize: number }> = ({
  isError,
  tileSize,
}) => {
  const w = Math.max(20, Math.round(tileSize * 0.62));
  const h = Math.max(12, Math.round(tileSize * 0.34));
  const stroke = isError ? 'rgba(255, 224, 214, 0.56)' : 'rgba(182, 226, 224, 0.34)';
  const accent = isError ? 'rgba(255, 198, 184, 0.44)' : 'rgba(218, 184, 108, 0.32)';
  return (
    <svg
      width={w}
      height={h}
      viewBox="0 0 36 20"
      aria-hidden="true"
      style={{ display: 'block', pointerEvents: 'none' }}
    >
      <path
        d="M 3 7 Q 9 2.5, 15 7 T 27 7 Q 30 9, 33 7"
        fill="none"
        stroke={stroke}
        strokeWidth="1.9"
        strokeLinecap="round"
      />
      <path
        d="M 6 14 Q 12 9.5, 18 14 T 30 14"
        fill="none"
        stroke={accent}
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
};

/** Recessed antique-brass island dot rivet SVG for confirmed Island tiles */
const BrassIslandDotSvg: React.FC<{
  tileSize: number;
  isSatisfied: boolean;
  isError: boolean;
}> = ({ tileSize, isSatisfied, isError }) => {
  const d = Math.max(14, Math.round(tileSize * 0.34));
  const fill = isError ? '#B33529' : isSatisfied ? '#26734D' : '#A67C2E';
  const rim = isError ? '#6E1810' : isSatisfied ? '#184A32' : '#5E4312';
  const gleam = isError ? '#F7C9C3' : isSatisfied ? '#D6F2E2' : '#F3DE9E';
  return (
    <svg
      width={d}
      height={d}
      viewBox="0 0 20 20"
      aria-hidden="true"
      style={{ display: 'block', pointerEvents: 'none' }}
    >
      <circle cx="10" cy="10" r="6.2" fill={fill} stroke={rim} strokeWidth="1.8" />
      <circle cx="8" cy="7.8" r="1.9" fill={gleam} opacity="0.88" />
    </svg>
  );
};

export const BrassNurikabeView: React.FC<
  PuzzlePageProps<BrassNurikabeData, BrassNurikabeState>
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
  const baseSeedPool = useMemo(() => getBrassNurikabeSeedPool(puzzle), [puzzle]);
  const { extras: lazyBoards, loading: lazyLoading } = useLazyReplayExtras(
    isCampaignPuzzleId(puzzle.id),
    () => getCachedLazyBrassNurikabe(),
    () => loadLazyBrassNurikabe(),
    `bn-lazy:${puzzle.id}`,
  );
  const seedPool = useMemo(() => {
    if (lazyBoards.length === 0) return baseSeedPool;
    const seen = new Set(baseSeedPool.map((b) => b.id));
    return [...baseSeedPool, ...lazyBoards.filter((b) => !seen.has(b.id))];
  }, [baseSeedPool, lazyBoards]);
  const [state, setState] = useState<BrassNurikabeState>(() => {
    const idx = resolveSavedBoardIndex(seedPool, savedState);
    return hydrateNurikabeState(seedPool[idx] ?? puzzle, savedState, idx);
  });

  const replayIndex = Math.min(
    Math.max(0, state.replayIndex ?? 0),
    Math.max(0, seedPool.length - 1),
  );
  const activePuzzle = seedPool[replayIndex] ?? puzzle;
  const clueMap = useMemo(() => buildClueMap(activePuzzle), [activePuzzle]);
  const evaluation = useMemo(
    () => evaluateBrassNurikabe(state, activePuzzle),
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
    getProgressPercent: () =>
      computeNurikabeProgressPercent(stateRef.current, activePuzzleRef.current),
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
    const hydrated = hydrateNurikabeState(nextBoard, savedState, savedIdx);
    stateRef.current = hydrated;
    activePuzzleRef.current = nextBoard;
    solvedFiredRef.current = evaluateBrassNurikabe(hydrated, nextBoard).isSolved;
    setState(hydrated);
  }, [baseSeedPool.length, lazyBoards.length, lazyLoading, puzzle.id, savedState, seedPool]);
  const halfwayFiredRef = useRef(false);
  const startedAtRef = useRef(Date.now());
  const prevSavedStateRef = useRef<BrassNurikabeState | null | undefined>(savedState);
  const timersRef = useRef<number[]>([]);

  // Single-snapshot pointer drag state
  const dragRef = useRef<{
    active: boolean;
    pointerId: number | null;
    targetMark: NurikabeCellMark;
    visited: Set<string>;
  }>({
    active: false,
    pointerId: null,
    targetMark: 1,
    visited: new Set(),
  });
  const suppressClickRef = useRef(false);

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

  // Measure live stage for crisp responsive tile sizing
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 120 && rect.height > 120) {
        setStageBox({ width: rect.width, height: rect.height });
      }
    };
    update();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(update) : null;
    ro?.observe(el);
    window.addEventListener('resize', update);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', update);
    };
  }, []);

  // Rehydrate when primary puzzle ID changes
  const hydratedPuzzleIdRef = useRef<string>(puzzle.id);
  useEffect(() => {
    if (hydratedPuzzleIdRef.current === puzzle.id) return;
    hydratedPuzzleIdRef.current = puzzle.id;
    clearTimers();
    const idx = resolveSavedBoardIndex(seedPool, savedState);
    const targetBoard = seedPool[idx] ?? puzzle;
    const next = hydrateNurikabeState(targetBoard, savedState, idx);
    setState(next);
    stateRef.current = next;
    activePuzzleRef.current = targetBoard;
    setFocusedCell(null);
    setHintPulseKey(null);
    setNoticeText('');
    solvedFiredRef.current = evaluateBrassNurikabe(next, targetBoard).isSolved;
    halfwayFiredRef.current = false;
    startedAtRef.current = Date.now();
    prevSavedStateRef.current = savedState;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [puzzle.id]);

  // Zero-Softlock Guard: external Play Again / Clear Page wiping savedState in place
  useEffect(() => {
    const prevSaved = prevSavedStateRef.current;
    prevSavedStateRef.current = savedState;
    const ev = evaluateBrassNurikabe(stateRef.current, activePuzzleRef.current);
    const hasProgress =
      stateRef.current.undoStack.length > 0 ||
      stateRef.current.replayIndex > 0 ||
      stateRef.current.hintsUsed > 0 ||
      solvedFiredRef.current ||
      ev.waterCount > 0 ||
      ev.dotCount > 0;
    if (prevSaved != null && savedState == null && hasProgress) {
      clearTimers();
      dragRef.current.active = false;
      solvedFiredRef.current = false;
      halfwayFiredRef.current = false;
      setFocusedCell(null);
      setHintPulseKey(null);
      setNoticeText('');
      startedAtRef.current = Date.now();
      const curIdx = Math.min(Math.max(0, stateRef.current.replayIndex ?? 0), Math.max(0, seedPool.length - 1));
      const curBoard = seedPool[curIdx] ?? activePuzzleRef.current ?? puzzle;
      const fresh = createInitialNurikabeState(curBoard, curIdx);
      stateRef.current = fresh;
      activePuzzleRef.current = curBoard;
      setState(fresh);
    }
  }, [clearTimers, puzzle, savedState, seedPool]);

  // Direct tactile canvas interaction — zero native OS keyboard popups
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
    (next: BrassNurikabeState, boardOverride?: BrassNurikabeBoard) => {
      const targetBoard = boardOverride ?? activePuzzleRef.current;
      const liveState: BrassNurikabeState = { ...next, boardId: targetBoard.id };
      stateRef.current = liveState;
      activePuzzleRef.current = targetBoard;
      setState(liveState);
      onStateChange(
        withBoardSaveStamp(liveState, targetBoard.id),
        computeNurikabeProgressPercent(liveState, targetBoard),
      );

      const ev = evaluateBrassNurikabe(next, targetBoard);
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
            summaryLine: targetBoard.revealToast ?? BRASS_NURIKABE_WIT.winQuip,
          });
        }
      } else {
        solvedFiredRef.current = false;
        if (ev.poolWaterCells.size > 0) {
          showNotice(BRASS_NURIKABE_WIT.poolQuip, 2400);
        } else if (ev.mergedIslandCells.size > 0) {
          showNotice(BRASS_NURIKABE_WIT.mergedQuip, 2400);
        } else if (ev.oversizedIslandCells.size > 0) {
          showNotice(BRASS_NURIKABE_WIT.oversizedQuip, 2400);
        } else if (ev.undersizedIslandCells.size > 0) {
          showNotice(BRASS_NURIKABE_WIT.undersizedQuip, 2400);
        } else if (ev.orphanIslandCells.size > 0) {
          showNotice(BRASS_NURIKABE_WIT.orphanQuip, 2400);
        } else if (ev.disconnectedWaterCells.size > 0) {
          showNotice(BRASS_NURIKABE_WIT.disconnectedQuip, 2400);
        } else if (
          !halfwayFiredRef.current &&
          ev.waterCount >= Math.ceil(ev.targetWaterCount / 2)
        ) {
          halfwayFiredRef.current = true;
          showNotice(BRASS_NURIKABE_WIT.halfwayQuip, 2000);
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
    const counter = `${evaluation.satisfiedClueCount}/${evaluation.totalClueCount} ISLES`;
    if (isSolvedNow) {
      onContextStripChange({
        label: `BRASS NURIKABE${boardTag}`,
        text: activePuzzle.revealToast ?? BRASS_NURIKABE_WIT.winQuip,
        counter: 'CLEAR',
      });
    } else if (evaluation.poolWaterCells.size > 0) {
      onContextStripChange({
        label: `2×2 POOL${boardTag}`,
        text: BRASS_NURIKABE_WIT.poolQuip,
        counter,
      });
    } else if (evaluation.mergedIslandCells.size > 0) {
      onContextStripChange({
        label: `MERGED ISLES${boardTag}`,
        text: BRASS_NURIKABE_WIT.mergedQuip,
        counter,
      });
    } else if (evaluation.oversizedIslandCells.size > 0) {
      onContextStripChange({
        label: `OVERSIZED ISLE${boardTag}`,
        text: BRASS_NURIKABE_WIT.oversizedQuip,
        counter,
      });
    } else if (evaluation.undersizedIslandCells.size > 0) {
      onContextStripChange({
        label: `PINCHED ISLE${boardTag}`,
        text: BRASS_NURIKABE_WIT.undersizedQuip,
        counter,
      });
    } else if (evaluation.orphanIslandCells.size > 0) {
      onContextStripChange({
        label: `ORPHAN LAND${boardTag}`,
        text: BRASS_NURIKABE_WIT.orphanQuip,
        counter,
      });
    } else if (evaluation.disconnectedWaterCells.size > 0) {
      onContextStripChange({
        label: `SPLIT STREAM${boardTag}`,
        text: BRASS_NURIKABE_WIT.disconnectedQuip,
        counter,
      });
    } else {
      onContextStripChange({
        label: `NURIKABE ${activePuzzle.size}×${activePuzzle.size}${boardTag}`,
        text: 'Paint one connected sea-glass stream—zero 2×2 pools, exact island sizes.',
        counter,
      });
    }
  }, [
    activePuzzle.revealToast,
    activePuzzle.size,
    evaluation.disconnectedWaterCells.size,
    evaluation.mergedIslandCells.size,
    evaluation.orphanIslandCells.size,
    evaluation.oversizedIslandCells.size,
    evaluation.poolWaterCells.size,
    evaluation.satisfiedClueCount,
    evaluation.totalClueCount,
    evaluation.undersizedIslandCells.size,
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
      dragRef.current.active = false;
      solvedFiredRef.current = false;
      halfwayFiredRef.current = false;
      setFocusedCell(null);
      setHintPulseKey(null);
      setNoticeText('');
      startedAtRef.current = Date.now();
      onPlayFoley('page_flip');
      const fresh = createInitialNurikabeState(nextBoard, clampedIdx);
      persistState(fresh, nextBoard);
      publishBoardPoolSummary(puzzle.id, {
        currentIndex: clampedIdx,
        total: seedPool.length,
        items: seedPool.map((b, idx) => ({
          index: idx,
          id: b.id,
          title: sanitizeBoardTitle(b.title) || `Nurikabe #${idx + 1}`,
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

  const nurikabeSummaryItems = useMemo(
    () =>
      seedPool.map((b, idx) => ({
        index: idx,
        id: b.id,
        title: sanitizeBoardTitle(b.title) || `Nurikabe #${idx + 1}`,
        difficulty: b.difficulty,
        solved: idx === replayIndex && isSolvedNow,
      })),
    [isSolvedNow, replayIndex, seedPool],
  );

  useBoardSessionBridge({
    puzzleId: puzzle.id,
    currentIndex: replayIndex,
    items: nurikabeSummaryItems,
    isCurrentSolved: isSolvedNow,
    lazyLoading,
    onJumpToBoard: handleJumpToBoard,
  });

  const handleSelectTool = useCallback(
    (tool: NurikabeTool) => {
      if (stateRef.current.tool === tool) return;
      onPlayFoley('ui_click');
      const liveNext: BrassNurikabeState = {
        ...setNurikabeTool(stateRef.current, tool),
        boardId: activePuzzleRef.current.id,
      };
      stateRef.current = liveNext;
      setState(liveNext);
      onStateChange(
        withBoardSaveStamp(liveNext, activePuzzleRef.current.id),
        computeNurikabeProgressPercent(liveNext, activePuzzleRef.current),
      );
    },
    [onPlayFoley, onStateChange],
  );

  const playCellFoley = useCallback(
    (
      nextVal: NurikabeCellMark,
      evBefore: ReturnType<typeof evaluateBrassNurikabe>,
      evAfter: ReturnType<typeof evaluateBrassNurikabe>,
    ) => {
      const hasHardErr =
        evAfter.poolWaterCells.size > 0 ||
        evAfter.mergedIslandCells.size > 0 ||
        evAfter.oversizedIslandCells.size > 0 ||
        evAfter.undersizedIslandCells.size > 0 ||
        evAfter.orphanIslandCells.size > 0 ||
        evAfter.disconnectedWaterCells.size > 0;
      if (hasHardErr) {
        onPlayFoley('error_thud', { volume: 0.65 });
      } else if (evAfter.satisfiedClueCount > evBefore.satisfiedClueCount) {
        onPlayFoley('dot_snap', { pitchRate: 1.18 });
      } else if (nextVal === 1) {
        onPlayFoley('stamp_slam', { volume: 0.45 });
      } else if (nextVal === 2) {
        onPlayFoley('dot_snap', { pitchRate: 1.02 });
      } else {
        onPlayFoley('ui_click');
      }
    },
    [onPlayFoley],
  );

  const handleCellAction = useCallback(
    (r: number, c: number, toolOverride?: NurikabeTool) => {
      const board = activePuzzleRef.current;
      const evBefore = evaluateBrassNurikabe(stateRef.current, board);
      const next = cycleNurikabeCell(stateRef.current, board, r, c, toolOverride, true);
      if (next === stateRef.current) return;
      const evAfter = evaluateBrassNurikabe(next, board);
      if (!evAfter.isSolved) playCellFoley(next.marks[r][c], evBefore, evAfter);
      persistState(next);
    },
    [persistState, playCellFoley],
  );

  // Single-snapshot pointer drag painting (pointerDown pushes ONE snapshot; dragged cells mutate with pushUndo=false)
  const applyDragCell = useCallback(
    (r: number, c: number) => {
      const drag = dragRef.current;
      if (!drag.active) return;
      const board = activePuzzleRef.current;
      const key = nurikabeKey(r, c);
      if (drag.visited.has(key)) return;
      drag.visited.add(key);

      const evBefore = evaluateBrassNurikabe(stateRef.current, board);
      const next = setNurikabeCell(stateRef.current, board, r, c, drag.targetMark, false);
      if (next === stateRef.current) return;
      const evAfter = evaluateBrassNurikabe(next, board);
      if (!evAfter.isSolved) playCellFoley(next.marks[r][c], evBefore, evAfter);
      persistState(next);
    },
    [persistState, playCellFoley],
  );

  const handleTilePointerDown = useCallback(
    (r: number, c: number, e: React.PointerEvent<HTMLButtonElement>) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      const board = activePuzzleRef.current;
      const cMap = buildClueMap(board);
      const key = nurikabeKey(r, c);
      setFocusedCell({ r, c });
      if (cMap.has(key)) return;

      suppressClickRef.current = true;
      const curMark = stateRef.current.marks[r][c];
      const targetMark = nextMarkForTool(curMark, stateRef.current.tool);
      dragRef.current = {
        active: true,
        pointerId: e.pointerId,
        targetMark,
        visited: new Set([key]),
      };

      const evBefore = evaluateBrassNurikabe(stateRef.current, board);
      const next = setNurikabeCell(stateRef.current, board, r, c, targetMark, true);
      if (next !== stateRef.current) {
        const evAfter = evaluateBrassNurikabe(next, board);
        if (!evAfter.isSolved) playCellFoley(next.marks[r][c], evBefore, evAfter);
        persistState(next);
      }
    },
    [persistState, playCellFoley],
  );

  const handleGridPointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const drag = dragRef.current;
      if (!drag.active) return;
      if (typeof document.elementFromPoint !== 'function') return;
      const el = document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null;
      const cellEl = el?.closest?.('[data-nurikabe-cell]') as HTMLElement | null;
      if (!cellEl) return;
      const raw = cellEl.getAttribute('data-nurikabe-cell');
      if (!raw) return;
      const [rs, cs] = raw.split(',');
      const nr = Number(rs);
      const nc = Number(cs);
      if (Number.isInteger(nr) && Number.isInteger(nc)) {
        applyDragCell(nr, nc);
      }
    },
    [applyDragCell],
  );

  // Release pointer drag cleanly on window pointerup/pointercancel
  useEffect(() => {
    const endDrag = () => {
      if (dragRef.current.active) {
        dragRef.current.active = false;
        dragRef.current.pointerId = null;
      }
      if (suppressClickRef.current) {
        window.setTimeout(() => {
          suppressClickRef.current = false;
        }, 0);
      }
    };
    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);
    return () => {
      window.removeEventListener('pointerup', endDrag);
      window.removeEventListener('pointercancel', endDrag);
    };
  }, []);

  // Register PuzzleEngineHandle
  useEffect(() => {
    registerHandle({
      requestHint() {
        const res = applyNurikabeHint(stateRef.current, activePuzzleRef.current);
        if (res.action === 'already-solved' || !res.cell) return;
        onPlayFoley('hint_rustle');
        setHintPulseKey(nurikabeKey(res.cell.r, res.cell.c));
        schedule(() => setHintPulseKey(null), 1200);
        const hintMsg =
          res.action === 'fixed-wrong-water'
            ? 'Hint: Restored one island square that must stay dry.'
            : res.action === 'fixed-wrong-dot'
              ? 'Hint: Painted stream ink over one mistaken island dot.'
              : res.action === 'painted-water'
                ? 'Hint: Painted one forced sea-glass stream square.'
                : 'Hint: Placed one confirmed brass island dot.';
        showNotice(hintMsg, 1900);
        persistState(res.state);
      },
      undo() {
        if (stateRef.current.undoStack.length === 0) return;
        onPlayFoley('ui_click');
        persistState(undoNurikabe(stateRef.current));
      },
      redo() {
        if (stateRef.current.redoStack.length === 0) return;
        onPlayFoley('ui_click');
        persistState(redoNurikabe(stateRef.current));
      },
      reset() {
        clearTimers();
        dragRef.current.active = false;
        solvedFiredRef.current = false;
        halfwayFiredRef.current = false;
        setFocusedCell(null);
        setHintPulseKey(null);
        setNoticeText('');
        startedAtRef.current = Date.now();
        onPlayFoley('page_flip');
        persistState(
          createInitialNurikabeState(activePuzzleRef.current, replayIndex),
          activePuzzleRef.current,
        );
      },
      zoomReset() {
        // Fits natively without zoom
      },
    });
    return () => registerHandle(null);
  }, [clearTimers, onPlayFoley, persistState, registerHandle, replayIndex, schedule, showNotice]);

  // Desktop PC Keyboard: Arrow*, Space/Enter cycle, D/. island dot, Backspace/Delete clear (defaultPrevented safe!)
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

      if (e.key === 'd' || e.key === 'D' || e.key === '.') {
        e.preventDefault();
        setFocusedCell(cur);
        handleCellAction(cur.r, cur.c, 'dot');
        return;
      }

      if (e.key === 'Backspace' || e.key === 'Delete') {
        e.preventDefault();
        setFocusedCell(cur);
        handleCellAction(cur.r, cur.c, 'clear');
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [focusedCell, handleCellAction]);

  // Responsive walnut-brass board geometry (Mobile Portrait -> Mobile Landscape -> PC)
  const isLandscape = viewportMode === 'landscape';
  const isDesktop = viewportMode === 'desktop';
  const isTight = viewportMode === 'portrait-tight';
  const gridGap = activePuzzle.size >= 7 ? 3 : 4;
  const bezelPad = isTight ? 8 : isLandscape ? 8 : 11;

  const maxGridWidth = isLandscape
    ? Math.max(210, stageBox.width - 210)
    : Math.max(240, stageBox.width - (isTight ? 14 : 24));
  const maxGridHeight = isLandscape
    ? Math.max(210, stageBox.height - 20)
    : Math.max(240, stageBox.height - (isTight ? 108 : 126));

  const maxBoardPx = Math.min(maxGridWidth, maxGridHeight, isDesktop ? 448 : 374);
  const tileSize = Math.max(
    32,
    Math.floor(
      (maxBoardPx - bezelPad * 2 - gridGap * (activePuzzle.size - 1) - 10) /
        activePuzzle.size,
    ),
  );
  const gridInnerPx =
    tileSize * activePuzzle.size + gridGap * (activePuzzle.size - 1);

  const diffLabel =
    activePuzzle.difficulty === 'easy'
      ? 'BREEZY'
      : activePuzzle.difficulty === 'medium'
        ? 'MEDIUM'
        : 'SPICY';

  const toolButtons: Array<{
    id: NurikabeTool;
    glyph: string;
    label: string;
    aria: string;
  }> = [
    { id: 'water', glyph: '≈', label: 'Stream', aria: 'Stream tool: paint sea-glass water or cycle tiles' },
    { id: 'dot', glyph: '•', label: 'Island', aria: 'Island tool: place brass island confirmation dots' },
    { id: 'clear', glyph: '⌫', label: 'Clear', aria: 'Clear tool: erase stream or island dot' },
  ];

  const hasAnyError =
    evaluation.poolWaterCells.size > 0 ||
    evaluation.mergedIslandCells.size > 0 ||
    evaluation.oversizedIslandCells.size > 0 ||
    evaluation.undersizedIslandCells.size > 0 ||
    evaluation.orphanIslandCells.size > 0 ||
    evaluation.disconnectedWaterCells.size > 0;

  return (
    <div
      ref={containerRef}
      data-testid="brass-nurikabe-stage"
      data-board-id={activePuzzle.id}
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: isLandscape ? 'row' : 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: isLandscape ? '18px' : isTight ? '8px' : '12px',
        padding: isTight ? '4px 6px' : '6px 10px',
        boxSizing: 'border-box',
        userSelect: 'none',
        WebkitUserSelect: 'none',
      }}
    >
      {/* Walnut-and-Brass Press Studio Chart Bezel */}
      <div
        style={{
          position: 'relative',
          padding: `${bezelPad}px`,
          borderRadius: '10px',
          background:
            'linear-gradient(155deg, #4B331E 0%, #342111 54%, #26170B 100%)',
          borderWidth: '2px',
          borderStyle: 'solid',
          borderColor: isSolvedNow ? '#D4AC4B' : '#9B7426',
          boxShadow: isSolvedNow
            ? '0 10px 26px rgba(24, 15, 7, 0.38), 0 0 0 2px rgba(212, 172, 75, 0.42), inset 0 1px 0 rgba(244, 224, 172, 0.4)'
            : '0 8px 22px rgba(24, 15, 7, 0.30), inset 0 1px 0 rgba(244, 224, 172, 0.30)',
          transition: 'box-shadow 220ms ease, border-color 220ms ease',
          flexShrink: 0,
        }}
      >
        {/* Corner Antique-Brass Rivets */}
        {(
          [
            { top: '4px', left: '4px' },
            { top: '4px', right: '4px' },
            { bottom: '4px', left: '4px' },
            { bottom: '4px', right: '4px' },
          ] as const
        ).map((pos, idx) => (
          <span
            key={idx}
            aria-hidden="true"
            style={{
              position: 'absolute',
              ...pos,
              width: '5px',
              height: '5px',
              borderRadius: '50%',
              background: 'radial-gradient(circle at 35% 35%, #F2D88A, #8C641C)',
            }}
          />
        ))}

        {/* Recessed Parchment & Sea-Glass Grid Surface */}
        <div
          role="grid"
          aria-label={`Brass Nurikabe ${activePuzzle.size} by ${activePuzzle.size} archipelago`}
          onPointerMove={handleGridPointerMove}
          style={{
            width: `${gridInnerPx}px`,
            height: `${gridInnerPx}px`,
            display: 'grid',
            gridTemplateColumns: `repeat(${activePuzzle.size}, ${tileSize}px)`,
            gridTemplateRows: `repeat(${activePuzzle.size}, ${tileSize}px)`,
            gap: `${gridGap}px`,
            padding: '4px',
            borderRadius: '6px',
            backgroundColor: '#2B1B0F',
            borderWidth: '1px',
            borderStyle: 'solid',
            borderColor: '#C9A045',
            touchAction: 'none',
          }}
        >
          {Array.from({ length: activePuzzle.size }).map((_, r) =>
            Array.from({ length: activePuzzle.size }).map((__, c) => {
              const key = nurikabeKey(r, c);
              const clueVal = clueMap.get(key);
              const isClue = clueVal !== undefined;
              const mark: NurikabeCellMark = isClue ? 0 : (state.marks[r]?.[c] ?? 0);
              const isWater = !isClue && mark === 1;
              const isDot = !isClue && mark === 2;

              const isSatisfied = evaluation.satisfiedIslandCells.has(key);
              const isPoolErr = evaluation.poolWaterCells.has(key);
              const isDiscErr = evaluation.disconnectedWaterCells.has(key);
              const isMergedErr = evaluation.mergedIslandCells.has(key);
              const isOverErr = evaluation.oversizedIslandCells.has(key);
              const isUnderErr = evaluation.undersizedIslandCells.has(key);
              const isOrphanErr = evaluation.orphanIslandCells.has(key);

              const isWaterErr = isPoolErr || isDiscErr;
              const isLandErr = isMergedErr || isOverErr || isUnderErr || isOrphanErr;
              const isFocused = focusedCell?.r === r && focusedCell?.c === c;
              const isHinted = hintPulseKey === key;

              let bg = 'linear-gradient(160deg, #F5EFE0 0%, #EAE0CA 100%)';
              let borderColor = '#C4B392';
              let textColor: string = PUZZLE_CSS_TOKENS.ink;

              if (isWater) {
                if (isWaterErr) {
                  bg = 'linear-gradient(155deg, #A93026 0%, #7C1E17 100%)';
                  borderColor = '#F2B8B0';
                } else {
                  bg = 'linear-gradient(155deg, #1E5459 0%, #143A3F 62%, #0E2B2F 100%)';
                  borderColor = '#3E7A7F';
                }
              } else if (isLandErr) {
                bg = 'linear-gradient(160deg, #FCECE9 0%, #F4D2CC 100%)';
                borderColor = '#B83227';
                textColor = '#8E1D15';
              } else if (isSatisfied) {
                bg = 'linear-gradient(160deg, #EAF6EF 0%, #D5ECDF 100%)';
                borderColor = '#2A7852';
                textColor = '#174E34';
              } else if (isClue) {
                bg = 'linear-gradient(160deg, #FBF7EC 0%, #EFE5CE 100%)';
                borderColor = '#A88234';
                textColor = '#2C2115';
              } else if (isDot) {
                bg = 'linear-gradient(160deg, #FAF6EB 0%, #F1E8D3 100%)';
                borderColor = '#C6A45A';
              }

              const stateWord = isClue
                ? `island clue ${clueVal}${isSatisfied ? ', satisfied' : ''}`
                : isWater
                  ? isPoolErr
                    ? 'stream water, 2 by 2 pool error'
                    : isDiscErr
                      ? 'stream water, disconnected stream'
                      : 'stream water'
                  : isDot
                    ? `island dot${isSatisfied ? ', satisfied' : ''}`
                    : `open${isSatisfied ? ', satisfied island' : ''}`;

              const errNote = isMergedErr
                ? ', merged clues error'
                : isOverErr
                  ? ', oversized island error'
                  : isUnderErr
                    ? ', pinched island error'
                    : isOrphanErr
                      ? ', orphan island error'
                      : '';

              const clueFontPx = Math.max(
                16,
                Math.min(28, Math.round(tileSize * 0.52)),
              );

              return (
                <button
                  key={key}
                  type="button"
                  role="gridcell"
                  data-nurikabe-cell={key}
                  data-mark={isClue ? 'clue' : isWater ? 'water' : isDot ? 'dot' : 'open'}
                  data-error={isWaterErr || isLandErr ? 'true' : 'false'}
                  data-satisfied={isSatisfied ? 'true' : 'false'}
                  aria-label={`Row ${r + 1} Column ${c + 1}, ${stateWord}${errNote}`}
                  aria-pressed={isWater || isDot}
                  onPointerDown={(e) => handleTilePointerDown(r, c, e)}
                  onPointerEnter={() => {
                    if (dragRef.current.active) {
                      applyDragCell(r, c);
                    }
                  }}
                  onPointerOver={() => {
                    if (dragRef.current.active) {
                      applyDragCell(r, c);
                    }
                  }}
                  onClick={() => {
                    if (suppressClickRef.current) {
                      suppressClickRef.current = false;
                      return;
                    }
                    setFocusedCell({ r, c });
                    if (!isClue) handleCellAction(r, c);
                  }}
                  style={{
                    position: 'relative',
                    width: `${tileSize}px`,
                    height: `${tileSize}px`,
                    padding: 0,
                    margin: 0,
                    borderRadius: '4px',
                    borderWidth: isClue || isWaterErr || isLandErr || isSatisfied ? '2px' : '1.5px',
                    borderStyle: 'solid',
                    borderColor: isHinted ? '#D4AC4B' : borderColor,
                    background: bg,
                    color: textColor,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: isClue ? 'default' : 'pointer',
                    outline: isFocused ? '2.5px solid #D9A93B' : 'none',
                    outlineOffset: '-2px',
                    boxShadow: isHinted
                      ? '0 0 0 2.5px rgba(212, 172, 75, 0.72), inset 0 0 10px rgba(212, 172, 75, 0.35)'
                      : isWater
                        ? 'inset 0 2px 4px rgba(5, 18, 21, 0.45)'
                        : isClue
                          ? 'inset 0 0 0 1px rgba(180, 141, 61, 0.35), 0 1px 2px rgba(28, 22, 14, 0.14)'
                          : 'inset 0 1px 0 rgba(255, 255, 255, 0.55)',
                    transition:
                      'background 120ms ease, border-color 120ms ease, box-shadow 140ms ease',
                  }}
                >
                  {isClue ? (
                    <span
                      style={{
                        fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                        fontSize: `${clueFontPx}px`,
                        fontWeight: 800,
                        lineHeight: 1,
                        letterSpacing: '-0.02em',
                        pointerEvents: 'none',
                      }}
                    >
                      {clueVal}
                    </span>
                  ) : isWater ? (
                    <SeaGlassRippleSvg isError={isWaterErr} tileSize={tileSize} />
                  ) : isDot ? (
                    <BrassIslandDotSvg
                      tileSize={tileSize}
                      isSatisfied={isSatisfied}
                      isError={isLandErr}
                    />
                  ) : null}
                </button>
              );
            }),
          )}
        </div>
      </div>

      {/* Sculpted Editorial Dock: Title/Status + >=44px Tool Bar + Post-Solve Board Switcher */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: isLandscape ? 'flex-start' : 'center',
          justifyContent: 'center',
          gap: isTight ? '6px' : '9px',
          width: isLandscape ? '186px' : '100%',
          maxWidth: isLandscape ? '194px' : `${Math.max(300, gridInnerPx + bezelPad * 2)}px`,
        }}
      >
        {/* Board Masthead Line */}
        <div
          style={{
            display: 'flex',
            alignItems: 'baseline',
            justifyContent: isLandscape ? 'flex-start' : 'space-between',
            flexWrap: 'wrap',
            gap: '6px 10px',
            width: '100%',
            padding: '0 2px',
          }}
        >
          <span
            style={{
              fontFamily: PRINT_TYPOGRAPHY.displayFamily,
              fontSize: isTight ? '15px' : '16px',
              fontWeight: 800,
              color: PUZZLE_CSS_TOKENS.ink,
              letterSpacing: '0.01em',
            }}
          >
            {activePuzzle.title}
          </span>
          <span
            style={{
              fontFamily: PRINT_TYPOGRAPHY.uiFamily,
              fontSize: '12px',
              fontWeight: 700,
              letterSpacing: '0.08em',
              color: isSolvedNow ? '#1F6B46' : hasAnyError ? '#A5281F' : '#7D5B1C',
            }}
          >
            {isSolvedNow
              ? 'CHART COMPLETE'
              : `${diffLabel} · ${evaluation.waterCount}/${evaluation.targetWaterCount} SEA`}
          </span>
        </div>

        {/* Live Tactile Notice (Errors / Hints / Milestones) */}
        {noticeText && !isSolvedNow && (
          <div
            role="status"
            aria-live="polite"
            style={{
              width: '100%',
              padding: '5px 10px',
              borderLeftWidth: '3px',
              borderLeftStyle: 'solid',
              borderLeftColor: hasAnyError ? '#B83227' : '#9B7426',
              backgroundColor: hasAnyError
                ? 'rgba(184, 50, 39, 0.08)'
                : 'rgba(155, 116, 38, 0.09)',
              fontFamily: PRINT_TYPOGRAPHY.uiFamily,
              fontSize: '13px',
              fontWeight: 600,
              lineHeight: 1.3,
              color: hasAnyError ? '#8E1D15' : '#4E3812',
              boxSizing: 'border-box',
            }}
          >
            {noticeText}
          </div>
        )}

        {/* Explicit >=44x44px Tool Bar: ≈ Stream | • Island | ⌫ Clear */}
        {!isSolvedNow ? (
          <div
            role="toolbar"
            aria-label="Brass Nurikabe tools"
            style={{
              display: 'flex',
              flexDirection: isLandscape ? 'column' : 'row',
              alignItems: 'stretch',
              justifyContent: 'center',
              gap: '7px',
              width: '100%',
            }}
          >
            {toolButtons.map((tb) => {
              const active = state.tool === tb.id;
              return (
                <button
                  key={tb.id}
                  type="button"
                  data-tool={tb.id}
                  aria-label={tb.aria}
                  aria-pressed={active}
                  onClick={() => handleSelectTool(tb.id)}
                  style={{
                    flex: isLandscape ? '0 0 auto' : '1 1 0',
                    minWidth: '44px',
                    minHeight: '44px',
                    padding: '8px 10px',
                    borderRadius: '6px',
                    borderWidth: active ? '2px' : '1.5px',
                    borderStyle: 'solid',
                    borderColor: active
                      ? tb.id === 'water'
                        ? '#17464B'
                        : '#7B5A1B'
                      : '#C4B18C',
                    backgroundColor: active
                      ? tb.id === 'water'
                        ? '#17464B'
                        : '#3A2513'
                      : '#F7F1E2',
                    color: active ? '#FBF6E8' : PUZZLE_CSS_TOKENS.ink,
                    fontFamily: PRINT_TYPOGRAPHY.uiFamily,
                    fontSize: '13px',
                    fontWeight: 700,
                    letterSpacing: '0.02em',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px',
                    cursor: 'pointer',
                    boxShadow: active
                      ? '0 3px 10px rgba(24, 15, 7, 0.24), inset 0 1px 0 rgba(255, 245, 214, 0.22)'
                      : '0 1px 3px rgba(24, 15, 7, 0.08)',
                    transition: 'all 120ms ease',
                  }}
                >
                  <span aria-hidden="true" style={{ fontSize: '15px', lineHeight: 1 }}>
                    {tb.glyph}
                  </span>
                  <span>{tb.label}</span>
                </button>
              );
            })}
          </div>
        ) : (
          /* Post-Solve Next Board Switcher (Zero Active-Play Clutter) */
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: isLandscape ? 'stretch' : 'center',
              gap: '8px',
              width: '100%',
            }}
          >
            <div
              style={{
                fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                fontSize: '14px',
                fontWeight: 700,
                color: '#1E613E',
                textAlign: isLandscape ? 'left' : 'center',
              }}
            >
              {activePuzzle.revealToast ?? BRASS_NURIKABE_WIT.winQuip}
            </div>
            {seedPool.length > 1 && (
              <button
                type="button"
                data-testid="nurikabe-next-board"
                data-next-puzzle-btn="true"
                onClick={handlePlayNextBoard}
                style={{
                  minWidth: '176px',
                  minHeight: '44px',
                  padding: '9px 18px',
                  borderRadius: '6px',
                  borderWidth: '2px',
                  borderStyle: 'solid',
                  borderColor: '#C9A045',
                  background:
                    'linear-gradient(155deg, #3D2816 0%, #27180C 100%)',
                  color: '#FBF5E4',
                  fontFamily: PRINT_TYPOGRAPHY.uiFamily,
                  fontSize: '14px',
                  fontWeight: 700,
                  letterSpacing: '0.03em',
                  cursor: 'pointer',
                  boxShadow: '0 4px 12px rgba(24, 15, 7, 0.26)',
                }}
              >
                {`Next Board (${((replayIndex + 1) % seedPool.length) + 1}/${seedPool.length}) →`}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
