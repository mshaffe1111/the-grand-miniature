import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PUZZLE_CSS_TOKENS } from '../shared/puzzleThemeVars';
import { useStaleSolvedSelfHeal } from '../shared/useStaleSolvedSelfHeal';
import {
  PRINT_PALETTE,
  PRINT_TYPOGRAPHY,
  type MazeZipData,
  type PuzzlePageProps,
} from '../../contracts';
import { getMazeZipSolvedLine, getMazeZipWitLine } from '../shared/livingWorldWit';
import { getVol2MazeZipReplayPool } from '../shared/vol2ReplayBank';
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
  getCachedLazyMazeZip,
  isCampaignPuzzleId,
  loadLazyMazeZip,
  useLazyReplayExtras,
} from '../content/lazyReplayLoader';
import {
  advanceMazeZipToCell,
  applyMazeZipHint,
  commitMazeZipStroke,
  computeMazeZipProgressPercent,
  countReachedWaypoints,
  createInitialMazeZipState,
  getSortedWaypoints,
  hydrateMazeZipState,
  isMazeZipSolved,
  redoMazeZip,
  undoMazeZip,
  type MazeZipState,
  type PathCell,
} from './engine';

const WALL_N = 1;
const WALL_E = 2;
const WALL_S = 4;
const WALL_W = 8;

export const MazeZipView: React.FC<PuzzlePageProps<MazeZipData, MazeZipState>> = ({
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
  const baseReplayPool = useMemo(() => getVol2MazeZipReplayPool(puzzle), [puzzle]);
  const { extras: wave5Mazes, loading: lazyLoading } = useLazyReplayExtras(
    isCampaignPuzzleId(puzzle.id),
    () => getCachedLazyMazeZip(puzzle.mode),
    () => loadLazyMazeZip(puzzle.mode),
    `maze-lazy:${puzzle.id}:${puzzle.mode}`,
  );
  const replayPool = useMemo(() => {
    if (wave5Mazes.length === 0) return baseReplayPool;
    const seen = new Set(baseReplayPool.map((b) => b.id));
    return [...baseReplayPool, ...wave5Mazes.filter((b) => !seen.has(b.id))];
  }, [baseReplayPool, wave5Mazes]);
  const [replayIndex, setReplayIndex] = useState<number>(() =>
    resolveSavedBoardIndex(
      replayPool,
      savedState as (MazeZipState & { replayIndex?: number; boardId?: string }) | null,
    ),
  );
  const activePuzzle = replayPool[replayIndex] ?? puzzle;

  const [state, setState] = useState<MazeZipState>(() =>
    hydrateMazeZipState(activePuzzle, guardSavedStateForBoard(savedState, activePuzzle.id)),
  );
  const deepMazeHydratedForRef = useRef<string | null>(null);
  useEffect(() => {
    if (lazyLoading || deepMazeHydratedForRef.current === puzzle.id) return;
    deepMazeHydratedForRef.current = puzzle.id;
    const savedIdx = resolveSavedBoardIndex(
      replayPool,
      savedState as (MazeZipState & { replayIndex?: number; boardId?: string }) | null,
    );
    if (savedIdx >= baseReplayPool.length && savedIdx < replayPool.length) {
      const targetBoard = replayPool[savedIdx] ?? puzzle;
      setReplayIndex(savedIdx);
      replayIndexRef.current = savedIdx;
      activePuzzleRef.current = targetBoard;
      const next = hydrateMazeZipState(
        targetBoard,
        guardSavedStateForBoard(savedState, targetBoard.id),
      );
      setState(next);
      stateRef.current = next;
      solvedFiredRef.current = isMazeZipSolved(next, targetBoard);
    }
  }, [baseReplayPool.length, lazyLoading, puzzle, replayPool, savedState]);
  const [livePath, setLivePath] = useState<PathCell[] | null>(null);
  const [celebrating, setCelebrating] = useState(false);

  const stateRef = useRef(state);
  stateRef.current = state;
  const activePuzzleRef = useRef(activePuzzle);
  activePuzzleRef.current = activePuzzle;
  const replayIndexRef = useRef(replayIndex);
  replayIndexRef.current = replayIndex;
  const livePathRef = useRef<PathCell[] | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const boardRef = useRef<HTMLDivElement | null>(null);
  const [containerSize, setContainerSize] = useState<{ width: number; height: number }>({
    width: 0,
    height: 0,
  });
  const solvedFiredRef = useRef(isMazeZipSolved(state, activePuzzle));
  const startedAtRef = useRef(Date.now());
  const prevSavedStateRef = useRef<MazeZipState | null | undefined>(savedState);
  const dragRef = useRef<{
    active: boolean;
    pointerId: number | null;
    startSnapshot: PathCell[];
  }>({
    active: false,
    pointerId: null,
    startSnapshot: [],
  });

  const hydratedPuzzleIdRef = useRef<string>(puzzle.id);
  useEffect(() => {
    if (hydratedPuzzleIdRef.current === puzzle.id) return;
    hydratedPuzzleIdRef.current = puzzle.id;
    const clampedIdx = resolveSavedBoardIndex(
      replayPool,
      savedState as (MazeZipState & { replayIndex?: number; boardId?: string }) | null,
    );
    const targetBoard = replayPool[clampedIdx] ?? puzzle;
    setReplayIndex(clampedIdx);
    replayIndexRef.current = clampedIdx;
    activePuzzleRef.current = targetBoard;
    const next = hydrateMazeZipState(
      targetBoard,
      guardSavedStateForBoard(savedState, targetBoard.id),
    );
    setState(next);
    stateRef.current = next;
    setLivePath(null);
    livePathRef.current = null;
    setCelebrating(false);
    solvedFiredRef.current = isMazeZipSolved(next, targetBoard);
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
      stateRef.current.path.length > 1 ||
      stateRef.current.undoStack.length > 0 ||
      isMazeZipSolved(stateRef.current, puz) ||
      solvedFiredRef.current ||
      replayIndexRef.current > 0;
    if (prevSaved != null && savedState == null && hasProgress) {
      solvedFiredRef.current = false;
      setCelebrating(false);
      setLivePath(null);
      livePathRef.current = null;
      startedAtRef.current = Date.now();
      const curIdx = Math.min(Math.max(0, replayIndexRef.current), Math.max(0, replayPool.length - 1));
      const curBoard = replayPool[curIdx] ?? activePuzzleRef.current ?? puzzle;
      setReplayIndex(curIdx);
      replayIndexRef.current = curIdx;
      activePuzzleRef.current = curBoard;
      const fresh = createInitialMazeZipState(curBoard);
      stateRef.current = fresh;
      setState(fresh);
    }
  }, [puzzle, replayPool, savedState]);

  const activePath = livePath ?? state.path;
  const isSolvedNow = isMazeZipSolved(state, activePuzzle);

  useStaleSolvedSelfHeal({
    externalSolved,
    isSolvedNow,
    healKey: `${puzzle.id}:${replayIndex}`,
    getEnvelope: () =>
      withBoardSaveStamp(
        { ...stateRef.current, replayIndex },
        activePuzzleRef.current.id,
      ),
    getProgressPercent: () => computeMazeZipProgressPercent(stateRef.current, activePuzzleRef.current),
    onStateChange,
    paused: isSavedBoardPendingLazy(
      baseReplayPool,
      savedState as (MazeZipState & { replayIndex?: number; boardId?: string }) | null,
      lazyLoading,
    ),
  });
  const sortedWaypoints = useMemo(() => getSortedWaypoints(activePuzzle), [activePuzzle]);
  const reachedWaypoints = useMemo(
    () => countReachedWaypoints(activePath, activePuzzle),
    [activePath, activePuzzle],
  );

  const persistState = useCallback(
    (next: MazeZipState, boardOverride?: MazeZipData, idxOverride?: number) => {
      const targetBoard = boardOverride ?? activePuzzleRef.current;
      const targetIdx = idxOverride ?? replayIndexRef.current;
      const envelope = { ...next, replayIndex: targetIdx } as MazeZipState;
      stateRef.current = next;
      setState(next);
      onStateChange(
        withBoardSaveStamp(envelope, targetBoard.id),
        computeMazeZipProgressPercent(next, targetBoard),
      );

      if (isMazeZipSolved(next, targetBoard)) {
        if (!solvedFiredRef.current) {
          solvedFiredRef.current = true;
          setCelebrating(true);
          onPlayFoley('success_chime');
          notifyBoardSolved(onSolved, {
            puzzleId: puzzle.id,
            boardId: targetBoard.id,
            difficulty: targetBoard.rows >= 6 ? 'medium' : 'easy',
            elapsedMs: Date.now() - startedAtRef.current,
            hintsUsed: next.hintsUsed,
            summaryLine: getMazeZipSolvedLine(targetBoard.id) ?? targetBoard.flavorNote,
          });
        }
      } else {
        solvedFiredRef.current = false;
        setCelebrating(false);
      }
    },
    [onPlayFoley, onSolved, onStateChange, puzzle.id],
  );

  const handleJumpToBoard = useCallback(
    (targetIdx: number) => {
      if (replayPool.length === 0) return;
      const clampedIdx = Math.min(Math.max(0, targetIdx), replayPool.length - 1);
      const nextBoard = replayPool[clampedIdx] ?? puzzle;
      solvedFiredRef.current = false;
      setCelebrating(false);
      setLivePath(null);
      livePathRef.current = null;
      startedAtRef.current = Date.now();
      setReplayIndex(clampedIdx);
      replayIndexRef.current = clampedIdx;
      activePuzzleRef.current = nextBoard;
      onPlayFoley('page_flip');
      persistState(createInitialMazeZipState(nextBoard), nextBoard, clampedIdx);
      publishBoardPoolSummary(puzzle.id, {
        currentIndex: clampedIdx,
        total: replayPool.length,
        items: replayPool.map((b, idx) => ({
          index: idx,
          id: b.id,
          title:
            sanitizeBoardTitle(b.title) ||
            `${b.mode === 'zip' ? 'Zip' : 'Maze'} #${idx + 1}`,
          difficulty: b.rows >= 6 ? 'medium' : 'easy',
          mode: b.mode,
          solved: false,
        })),
      });
    },
    [onPlayFoley, persistState, puzzle, replayPool],
  );

  const handlePlayBonusBoard = useCallback(() => {
    if (replayPool.length <= 1) return;
    const nextIdx = (replayIndexRef.current + 1) % replayPool.length;
    handleJumpToBoard(nextIdx);
  }, [handleJumpToBoard, replayPool.length]);

  const mazeSummaryItems = useMemo(
    () =>
      replayPool.map((b, idx) => ({
        index: idx,
        id: b.id,
        title:
          sanitizeBoardTitle(b.title) ||
          `${b.mode === 'zip' ? 'Zip' : 'Maze'} #${idx + 1}`,
        difficulty: b.rows >= 6 ? 'medium' : 'easy',
        mode: b.mode,
        solved: idx === replayIndex && isSolvedNow,
      })),
    [isSolvedNow, replayIndex, replayPool],
  );

  useBoardSessionBridge({
    puzzleId: puzzle.id,
    currentIndex: replayIndex,
    items: mazeSummaryItems,
    isCurrentSolved: isSolvedNow,
    lazyLoading,
    onJumpToBoard: handleJumpToBoard,
  });

  // Direct finger-drag canvas — no Shell keyboard dock needed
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

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const sync = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const w = Math.floor(rect.width);
        const h = Math.floor(rect.height);
        setContainerSize((prev) => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
      }
    };
    sync();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const isMazeMode = activePuzzle.mode === 'maze';
  const isTight = viewportMode === 'portrait-tight';
  const isLandscape = viewportMode === 'landscape';
  const isDesktop = viewportMode === 'desktop';
  const isNarrowLandscape = isLandscape && containerSize.width > 0 && containerSize.width < 640;

  // Crisp <= 65 char Context Strip (wired with Vol. 2 Bottle-Archipelago wit!)
  const maxWaypointNumber =
    sortedWaypoints[sortedWaypoints.length - 1]?.number ?? sortedWaypoints.length;
  const totalBoardCells = activePuzzle.rows * activePuzzle.cols;
  const isZipFullNotEnded =
    activePuzzle.mode === 'zip' && !isSolvedNow && activePath.length >= totalBoardCells;

  // In Landscape, the status header is integrated directly into the right-hand cartographer workbench panel
  // so there is zero awkward detached floating column and maximum height for the chart!
  const contextLabel = useMemo(() => {
    if (isSolvedNow) {
      return activePuzzle.mode === 'zip' ? 'ZIP COMPLETE' : 'MAZE SOLVED';
    }
    if (
      activePuzzle.mode === 'zip' &&
      ((reachedWaypoints === sortedWaypoints.length && activePath.length < totalBoardCells) ||
        isZipFullNotEnded)
    ) {
      return 'ALMOST!';
    }
    return activePuzzle.mode === 'zip' ? 'ZIP PATH' : 'BOTTLE CHART';
  }, [
    activePath.length,
    activePuzzle.mode,
    isSolvedNow,
    isZipFullNotEnded,
    reachedWaypoints,
    sortedWaypoints.length,
    totalBoardCells,
  ]);

  const contextText = useMemo(() => {
    if (isSolvedNow) {
      return (
        getMazeZipSolvedLine(activePuzzle.id) ??
        activePuzzle.flavorNote ??
        'Path connected cleanly from start to finish!'
      );
    }
    if (isZipFullNotEnded) {
      return `All squares filled — finish your path on ${maxWaypointNumber}!`;
    }
    if (
      activePuzzle.mode === 'zip' &&
      reachedWaypoints === sortedWaypoints.length &&
      activePath.length < totalBoardCells
    ) {
      return (
        getMazeZipWitLine(activePuzzle.id, 'missedCellsZip') ??
        'Zip routes must cover every single open tile!'
      );
    }
    return activePuzzle.mode === 'zip'
      ? `Start on 1, end on ${maxWaypointNumber}, cover every square.`
      : 'Sail from the Anchor Harbor to the Lighthouse Lantern.';
  }, [
    activePath.length,
    activePuzzle.flavorNote,
    activePuzzle.id,
    activePuzzle.mode,
    isSolvedNow,
    isZipFullNotEnded,
    maxWaypointNumber,
    reachedWaypoints,
    sortedWaypoints.length,
    totalBoardCells,
  ]);

  const contextCounter = useMemo(() => {
    const totalCells = activePuzzle.rows * activePuzzle.cols;
    if (activePuzzle.mode === 'zip') {
      return isSolvedNow
        ? `${totalCells}/${totalCells}`
        : `${activePath.length}/${totalCells}`;
    }
    if (isSolvedNow) return '100%';
    const pct = computeMazeZipProgressPercent({ ...state, path: activePath }, activePuzzle);
    return `${pct}%`;
  }, [
    activePath,
    activePuzzle,
    isSolvedNow,
    state,
  ]);

  useEffect(() => {
    if (isLandscape) {
      onContextStripChange(null);
      return;
    }
    onContextStripChange({
      label: contextLabel,
      text: contextText,
      counter: contextCounter,
    });
  }, [contextCounter, contextLabel, contextText, isLandscape, onContextStripChange]);

  // PC Arrow / WASD stepping parity
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || solvedFiredRef.current || dragRef.current.active) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const head = stateRef.current.path[stateRef.current.path.length - 1];
      if (!head) return;

      let dr = 0;
      let dc = 0;
      if (e.key === 'ArrowUp' || e.key.toLowerCase() === 'w') dr = -1;
      else if (e.key === 'ArrowDown' || e.key.toLowerCase() === 's') dr = 1;
      else if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') dc = -1;
      else if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') dc = 1;
      else return;

      e.preventDefault();
      const res = advanceMazeZipToCell(
        stateRef.current,
        activePuzzleRef.current,
        head.row + dr,
        head.col + dc,
        true,
      );
      if (res.changed) {
        if (res.waypointReached !== null) {
          onPlayFoley('brass_wire_snap', { volume: 0.78, pitchRate: Math.min(1.28, res.pitchRate) });
        } else {
          onPlayFoley('pencil_stroke', { volume: 0.45 });
        }
        persistState(res.state);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onPlayFoley, persistState]);

  useEffect(() => {
    registerHandle({
      requestHint() {
        const puz = activePuzzleRef.current;
        if (isMazeZipSolved(stateRef.current, puz)) return;
        const { state: next, extended } = applyMazeZipHint(stateRef.current, puz);
        if (extended) {
          onPlayFoley('hint_rustle');
          persistState(next);
        }
      },
      undo() {
        const next = undoMazeZip(stateRef.current);
        if (next !== stateRef.current) {
          onPlayFoley('pencil_tap');
          persistState(next);
        }
      },
      redo() {
        const next = redoMazeZip(stateRef.current);
        if (next !== stateRef.current) {
          onPlayFoley('pencil_tap');
          persistState(next);
        }
      },
      reset() {
        const puz = activePuzzleRef.current;
        solvedFiredRef.current = false;
        setCelebrating(false);
        setLivePath(null);
        livePathRef.current = null;
        startedAtRef.current = Date.now();
        onPlayFoley('page_flip');
        persistState(createInitialMazeZipState(puz), puz, replayIndexRef.current);
      },
      zoomReset() {
        // Fits natively without zoom
      },
    });
    return () => registerHandle(null);
  }, [onPlayFoley, persistState, registerHandle]);

  const clientToCell = useCallback(
    (clientX: number, clientY: number): PathCell | null => {
      const el = boardRef.current;
      if (!el) return null;
      const puz = activePuzzleRef.current;
      const rect = el.getBoundingClientRect();
      const col = Math.floor(((clientX - rect.left) / rect.width) * puz.cols);
      const row = Math.floor(((clientY - rect.top) / rect.height) * puz.rows);
      if (row < 0 || row >= puz.rows || col < 0 || col >= puz.cols) return null;
      return { row, col };
    },
    [],
  );

  const applyPointerCell = useCallback(
    (cell: PathCell) => {
      const workingState: MazeZipState = {
        ...stateRef.current,
        path: livePathRef.current ?? stateRef.current.path,
      };
      const res = advanceMazeZipToCell(workingState, activePuzzleRef.current, cell.row, cell.col, false);
      if (res.changed) {
        livePathRef.current = res.state.path;
        setLivePath(res.state.path);
        if (res.waypointReached !== null) {
          onPlayFoley('brass_wire_snap', { volume: 0.78, pitchRate: Math.min(1.28, res.pitchRate) });
        } else if (res.backtracked) {
          onPlayFoley('pencil_tap', { volume: 0.4, pitchRate: 0.88 });
        } else {
          onPlayFoley('pencil_stroke', {
            volume: 0.42,
            pitchRate: Math.min(1.35, 0.96 + (res.state.path.length % 12) * 0.03),
          });
        }
      }
    },
    [onPlayFoley, puzzle],
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isSolvedNow) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const cell = clientToCell(e.clientX, e.clientY);
    if (!cell) return;

    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);

    const startSnap = stateRef.current.path.map((p) => ({ ...p }));
    dragRef.current = {
      active: true,
      pointerId: e.pointerId,
      startSnapshot: startSnap,
    };
    livePathRef.current = startSnap;
    applyPointerCell(cell);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active || dragRef.current.pointerId !== e.pointerId) return;
    const cell = clientToCell(e.clientX, e.clientY);
    if (cell) applyPointerCell(cell);
  };

  const handlePointerUpOrCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active || dragRef.current.pointerId !== e.pointerId) return;
    dragRef.current.active = false;
    dragRef.current.pointerId = null;
    const finalPath = livePathRef.current;
    const startSnap = dragRef.current.startSnapshot;
    livePathRef.current = null;
    setLivePath(null);

    if (finalPath) {
      const committed = commitMazeZipStroke(stateRef.current, finalPath, startSnap);
      persistState(committed);
    }
  };

  const bezelPadPx = isDesktop ? 7 : isTight || isLandscape ? 4 : 5;
  const bezelBorderPx = isDesktop ? 2 : 1.5;
  const frameExtraPx = Math.ceil((bezelPadPx + bezelBorderPx + 2) * 2);
  const padX = isTight ? 6 : isLandscape ? 14 : 12;
  const padY = isTight ? 6 : isLandscape ? 8 : 12;

  const fallbackAvailW = isDesktop
    ? isMazeMode
      ? 456
      : 380
    : isLandscape
      ? isMazeMode
        ? 430
        : 344
      : isTight
        ? isMazeMode
          ? 328
          : 310
        : isMazeMode
          ? 356
          : 348;
  const fallbackAvailH = isDesktop
    ? isMazeMode
      ? 456
      : 380
    : isLandscape
      ? isMazeMode
        ? 344
        : 340
      : isTight
        ? isMazeMode
          ? 378
          : 310
        : isMazeMode
          ? 448
          : 348;

  const hasMeasuredContainer = containerSize.width > 0 && containerSize.height > 0;
  const landscapeGapPx = isNarrowLandscape ? 10 : 14;
  const landscapePanelReservePx = isNarrowLandscape ? 194 : 220;
  const verticalFooterReservePx = isSolvedNow
    ? replayPool.length > 1
      ? 68
      : 28
    : 56;

  const availW = hasMeasuredContainer
    ? Math.max(
        160,
        isLandscape
          ? containerSize.width - padX - landscapeGapPx - landscapePanelReservePx - frameExtraPx
          : containerSize.width - padX - frameExtraPx,
      )
    : fallbackAvailW;
  const availH = hasMeasuredContainer
    ? Math.max(
        160,
        isLandscape
          ? containerSize.height - padY - frameExtraPx
          : containerSize.height - padY - verticalFooterReservePx - frameExtraPx,
      )
    : fallbackAvailH;

  const maxCellPx = isDesktop
    ? isMazeMode
      ? 52
      : 76
    : isLandscape
      ? isMazeMode
        ? 44
        : 68
      : isTight
        ? isMazeMode
          ? 42
          : 62
        : isMazeMode
          ? 44
          : 70;
  const cellPx = Math.max(
    16,
    Math.min(
      maxCellPx,
      Math.floor(availW / Math.max(1, activePuzzle.cols)),
      Math.floor(availH / Math.max(1, activePuzzle.rows)),
    ),
  );
  const distinctSolvedSubnote =
    activePuzzle.flavorNote && activePuzzle.flavorNote.trim() !== contextText.trim()
      ? activePuzzle.flavorNote
      : null;
  const boardW = cellPx * activePuzzle.cols;
  const boardH = cellPx * activePuzzle.rows;
  const svgIdSafe = useMemo(
    () => activePuzzle.id.replace(/[^a-zA-Z0-9_-]/g, ''),
    [activePuzzle.id],
  );

  // Deduplicated SVG wall segments & brass corner junction joints for Maze Reef-Chart mode
  const mazeWallGeometry = useMemo(() => {
    if (!isMazeMode) return { pathD: '', joints: [] as Array<{ x: number; y: number }> };
    const rows = activePuzzle.rows;
    const cols = activePuzzle.cols;
    const walls = activePuzzle.walls;
    const segments: string[] = [];
    const vertexDeg = new Map<string, { x: number; y: number; deg: number }>();

    const bumpVertex = (vr: number, vc: number) => {
      const key = `${vr},${vc}`;
      const existing = vertexDeg.get(key);
      if (existing) {
        existing.deg += 1;
      } else {
        vertexDeg.set(key, { x: vc * cellPx, y: vr * cellPx, deg: 1 });
      }
    };

    // Horizontal walls (r = 0..rows, c = 0..cols-1)
    for (let r = 0; r <= rows; r++) {
      for (let c = 0; c < cols; c++) {
        const hasWall =
          r === 0 ||
          r === rows ||
          (((walls?.[r]?.[c] ?? 0) & WALL_N) !== 0) ||
          (((walls?.[r - 1]?.[c] ?? 0) & WALL_S) !== 0);
        if (hasWall) {
          const y = r * cellPx;
          segments.push(`M ${c * cellPx} ${y} L ${(c + 1) * cellPx} ${y}`);
          bumpVertex(r, c);
          bumpVertex(r, c + 1);
        }
      }
    }

    // Vertical walls (r = 0..rows-1, c = 0..cols)
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c <= cols; c++) {
        const hasWall =
          c === 0 ||
          c === cols ||
          (((walls?.[r]?.[c] ?? 0) & WALL_W) !== 0) ||
          (((walls?.[r]?.[c - 1] ?? 0) & WALL_E) !== 0);
        if (hasWall) {
          const x = c * cellPx;
          segments.push(`M ${x} ${r * cellPx} L ${x} ${(r + 1) * cellPx}`);
          bumpVertex(r, c);
          bumpVertex(r + 1, c);
        }
      }
    }

    const joints: Array<{ x: number; y: number }> = [];
    for (const v of vertexDeg.values()) {
      if (v.deg >= 2) {
        joints.push({ x: v.x, y: v.y });
      }
    }

    return { pathD: segments.join(' '), joints };
  }, [activePuzzle.cols, activePuzzle.rows, activePuzzle.walls, cellPx, isMazeMode]);

  const polylinePoints = useMemo(
    () =>
      activePath
        .map((p) => `${(p.col + 0.5) * cellPx},${(p.row + 0.5) * cellPx}`)
        .join(' '),
    [activePath, cellPx],
  );

  const visitedSet = useMemo(
    () => new Set(activePath.map((p) => `${p.row},${p.col}`)),
    [activePath],
  );
  const head = activePath[activePath.length - 1];
  const prevHead = activePath.length >= 2 ? activePath[activePath.length - 2] : null;
  const headingAngleDeg =
    head && prevHead
      ? (Math.atan2(head.row - prevHead.row, head.col - prevHead.col) * 180) / Math.PI
      : 0;

  const canStepOrClear = activePath.length > 1;
  const wallStrokePx = Math.max(3.6, Math.min(5.6, cellPx * 0.135));

  const handleStepBack = () => {
    if (stateRef.current.path.length <= 1) return;
    const prev = stateRef.current.path[stateRef.current.path.length - 2];
    const res = advanceMazeZipToCell(
      stateRef.current,
      activePuzzleRef.current,
      prev.row,
      prev.col,
      true,
    );
    if (res.changed) {
      onPlayFoley('pencil_tap');
      persistState(res.state);
    }
  };

  const handleClearPath = () => {
    if (stateRef.current.path.length <= 1) return;
    onPlayFoley('page_flip');
    persistState(
      createInitialMazeZipState(activePuzzleRef.current),
      activePuzzleRef.current,
      replayIndexRef.current,
    );
  };

  const stepBackBtnStyle: React.CSSProperties = {
    minHeight: '44px',
    padding: isLandscape ? '0 12px' : '0 14px',
    borderWidth: '1.5px',
    borderStyle: 'solid',
    borderColor: canStepOrClear ? '#7E653D' : '#B8AA92',
    borderRadius: '3px',
    backgroundColor: canStepOrClear ? '#F3EAD7' : '#EFE8D8',
    color: canStepOrClear ? '#1F1B16' : '#6E6354',
    fontFamily: PRINT_TYPOGRAPHY.uiFamily,
    fontSize: '13px',
    fontWeight: 700,
    cursor: canStepOrClear ? 'pointer' : 'default',
    boxShadow: canStepOrClear ? 'inset 0 1px 0 rgba(255, 250, 238, 0.7)' : 'none',
    whiteSpace: 'nowrap',
  };

  const clearBtnStyle: React.CSSProperties = {
    minHeight: '44px',
    padding: isLandscape ? '0 12px' : '0 14px',
    borderWidth: '1.5px',
    borderStyle: 'solid',
    borderColor: canStepOrClear ? '#B86658' : '#B8AA92',
    borderRadius: '3px',
    backgroundColor: canStepOrClear ? '#F7EAE3' : '#EFE8D8',
    color: canStepOrClear ? '#A12A1D' : '#6E6354',
    fontFamily: PRINT_TYPOGRAPHY.uiFamily,
    fontSize: '13px',
    fontWeight: 700,
    cursor: canStepOrClear ? 'pointer' : 'default',
    boxShadow: canStepOrClear ? 'inset 0 1px 0 rgba(255, 250, 244, 0.7)' : 'none',
    whiteSpace: 'nowrap',
  };

  return (
    <div
      ref={rootRef}
      style={{
        display: 'flex',
        flexDirection: isLandscape ? 'row' : 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: isLandscape ? `${landscapeGapPx}px` : isTight ? '6px' : '8px',
        width: '100%',
        height: '100%',
        padding: isTight ? '3px' : isLandscape ? '4px 7px' : '6px',
        boxSizing: 'border-box',
        backgroundColor: PUZZLE_CSS_TOKENS.paper,
        color: PUZZLE_CSS_TOKENS.ink,
        fontFamily: PRINT_TYPOGRAPHY.uiFamily,
        userSelect: 'none',
        overflow: 'hidden',
      }}
    >
      {/* Sculpted Collector's Dark-Walnut & Burnished-Brass Maze/Zip Tray */}
      <div
        data-bezel="walnut-brass"
        data-maze-theme={isMazeMode ? 'maritime-reef-chart' : 'dock-tramway-zip'}
        style={{
          flexShrink: 0,
          padding: `${bezelPadPx}px`,
          background: isMazeMode
            ? 'linear-gradient(155deg, #3A2A1E 0%, #243336 52%, #352519 100%)'
            : 'linear-gradient(155deg, #3D2B1F 0%, #2A1D15 55%, #37261A 100%)',
          borderWidth: isDesktop ? '2px' : '1.5px',
          borderStyle: 'solid',
          borderColor: '#C9A045',
          boxShadow:
            'inset 0 1px 0 rgba(255, 240, 198, 0.3), 0 0 0 1.5px #735318, 0 8px 20px rgba(28, 27, 25, 0.22)',
        }}
      >
        <div
          ref={boardRef}
          role="application"
          aria-label={activePuzzle.title}
          data-cell-px={cellPx}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUpOrCancel}
          onPointerCancel={handlePointerUpOrCancel}
          style={{
            position: 'relative',
            boxSizing: 'content-box',
            width: `${boardW}px`,
            height: `${boardH}px`,
            display: 'grid',
            gridTemplateColumns: `repeat(${activePuzzle.cols}, ${cellPx}px)`,
            gridTemplateRows: `repeat(${activePuzzle.rows}, ${cellPx}px)`,
            borderWidth: '2px',
            borderStyle: 'solid',
            borderColor: isMazeMode ? '#3B4F54' : PUZZLE_CSS_TOKENS.ink,
            background: isMazeMode
              ? 'radial-gradient(circle at 32% 24%, #EDF6F2 0%, #E2F0EB 55%, #D3E6DF 100%)'
              : PUZZLE_CSS_TOKENS.paper,
            touchAction: 'none',
            overscrollBehavior: 'contain',
            cursor: isSolvedNow ? 'default' : 'crosshair',
          }}
        >
          {/* Grid Cells: Sea-Glass Lagoon Tiles (Maze) or Paper Dock Squares (Zip) */}
          {Array.from({ length: activePuzzle.rows }, (_, r) =>
            Array.from({ length: activePuzzle.cols }, (_, c) => {
              const mask = activePuzzle.walls?.[r]?.[c] ?? 0;
              const visited = visitedSet.has(`${r},${c}`);
              const wallN = (mask & WALL_N) !== 0;
              const wallE = (mask & WALL_E) !== 0;
              const wallS = (mask & WALL_S) !== 0;
              const wallW = (mask & WALL_W) !== 0;

              if (isMazeMode) {
                return (
                  <div
                    key={`${r}-${c}`}
                    style={{
                      width: `${cellPx}px`,
                      height: `${cellPx}px`,
                      boxSizing: 'border-box',
                      borderTopWidth: r === 0 ? '0px' : '0.5px',
                      borderRightWidth: c === activePuzzle.cols - 1 ? '0px' : '0.5px',
                      borderBottomWidth: r === activePuzzle.rows - 1 ? '0px' : '0.5px',
                      borderLeftWidth: c === 0 ? '0px' : '0.5px',
                      borderStyle: 'solid',
                      borderColor: 'rgba(63, 114, 108, 0.14)',
                      backgroundColor: celebrating
                        ? 'rgba(43, 138, 92, 0.18)'
                        : visited
                          ? 'rgba(30, 122, 116, 0.14)'
                          : 'transparent',
                      pointerEvents: 'none',
                    }}
                  />
                );
              }

              return (
                <div
                  key={`${r}-${c}`}
                  style={{
                    width: `${cellPx}px`,
                    height: `${cellPx}px`,
                    boxSizing: 'border-box',
                    borderTopWidth: r === 0 ? '0px' : wallN ? '2.5px' : '0.5px',
                    borderRightWidth: c === activePuzzle.cols - 1 ? '0px' : wallE ? '2.5px' : '0.5px',
                    borderBottomWidth: r === activePuzzle.rows - 1 ? '0px' : wallS ? '2.5px' : '0.5px',
                    borderLeftWidth: c === 0 ? '0px' : wallW ? '2.5px' : '0.5px',
                    borderStyle: 'solid',
                    borderTopColor: wallN ? PUZZLE_CSS_TOKENS.ink : PUZZLE_CSS_TOKENS.paperRule,
                    borderRightColor: wallE ? PUZZLE_CSS_TOKENS.ink : PUZZLE_CSS_TOKENS.paperRule,
                    borderBottomColor: wallS ? PUZZLE_CSS_TOKENS.ink : PUZZLE_CSS_TOKENS.paperRule,
                    borderLeftColor: wallW ? PUZZLE_CSS_TOKENS.ink : PUZZLE_CSS_TOKENS.paperRule,
                    backgroundColor: celebrating
                      ? '#D6ECDF'
                      : visited
                        ? '#E4EDF5'
                        : PUZZLE_CSS_TOKENS.paper,
                    pointerEvents: 'none',
                  }}
                />
              );
            }),
          )}

          {/* Layered Cartographic Chart SVG: Compass Rose, Beveled Reef Walls, Watercolor Wake & Engraved Landmarks */}
          <svg
            data-maze-board="true"
            width={boardW}
            height={boardH}
            viewBox={`0 0 ${boardW} ${boardH}`}
            style={{
              position: 'absolute',
              inset: 0,
              pointerEvents: 'none',
              overflow: 'visible',
            }}
          >
            <defs>
              <linearGradient id={`mz-grad-${svgIdSafe}`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#1D4E89" />
                <stop offset="52%" stopColor="#1A6B6A" />
                <stop offset="100%" stopColor="#DF8234" />
              </linearGradient>
              <linearGradient id={`mz-wake-${svgIdSafe}`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#166963" />
                <stop offset="50%" stopColor="#1E7A74" />
                <stop offset="100%" stopColor="#2A8C78" />
              </linearGradient>
              <linearGradient id={`mz-wake-solved-${svgIdSafe}`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#1B6E52" />
                <stop offset="55%" stopColor="#268762" />
                <stop offset="100%" stopColor="#C99935" />
              </linearGradient>
              <radialGradient id={`mz-beacon-glow-${svgIdSafe}`} cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#F5C754" stopOpacity="0.62" />
                <stop offset="55%" stopColor="#F0B841" stopOpacity="0.24" />
                <stop offset="100%" stopColor="#F0B841" stopOpacity="0" />
              </radialGradient>
            </defs>

            {/* Layer 1 (Maze Only): Subtle Cartographic Compass-Rose Watermark & Rhumb Lines */}
            {isMazeMode && (
              <g aria-hidden="true" opacity="0.16">
                <line
                  x1={0}
                  y1={boardH * 0.5}
                  x2={boardW}
                  y2={boardH * 0.5}
                  stroke="#4C7D78"
                  strokeWidth="0.9"
                  strokeDasharray="4 6"
                />
                <line
                  x1={boardW * 0.5}
                  y1={0}
                  x2={boardW * 0.5}
                  y2={boardH}
                  stroke="#4C7D78"
                  strokeWidth="0.9"
                  strokeDasharray="4 6"
                />
                <line
                  x1={0}
                  y1={0}
                  x2={boardW}
                  y2={boardH}
                  stroke="#638E88"
                  strokeWidth="0.7"
                  strokeDasharray="2 7"
                />
                <line
                  x1={boardW}
                  y1={0}
                  x2={0}
                  y2={boardH}
                  stroke="#638E88"
                  strokeWidth="0.7"
                  strokeDasharray="2 7"
                />
                <circle
                  cx={boardW * 0.5}
                  cy={boardH * 0.5}
                  r={Math.min(boardW, boardH) * 0.24}
                  fill="none"
                  stroke="#4C7D78"
                  strokeWidth="1"
                />
                <circle
                  cx={boardW * 0.5}
                  cy={boardH * 0.5}
                  r={Math.min(boardW, boardH) * 0.205}
                  fill="none"
                  stroke="#4C7D78"
                  strokeWidth="0.6"
                  strokeDasharray="2 3"
                />
                {/* Delicate 4-point nautical compass star */}
                {(() => {
                  const cx = boardW * 0.5;
                  const cy = boardH * 0.5;
                  const outerR = Math.min(boardW, boardH) * 0.21;
                  const innerR = outerR * 0.24;
                  const pts = [
                    `${cx},${cy - outerR}`,
                    `${cx + innerR},${cy - innerR}`,
                    `${cx + outerR},${cy}`,
                    `${cx + innerR},${cy + innerR}`,
                    `${cx},${cy + outerR}`,
                    `${cx - innerR},${cy + innerR}`,
                    `${cx - outerR},${cy}`,
                    `${cx - innerR},${cy - innerR}`,
                  ].join(' ');
                  return (
                    <polygon
                      points={pts}
                      fill="#5A8B84"
                      fillOpacity="0.35"
                      stroke="#3E6E68"
                      strokeWidth="0.8"
                    />
                  );
                })()}
              </g>
            )}

            {/* Layer 2: Continuous Ink Path / Sea-Glass Watercolor Wake */}
            {activePath.length >= 2 && isMazeMode && (
              <g>
                {/* Sea-foam lagoon halo */}
                <polyline
                  points={polylinePoints}
                  fill="none"
                  stroke="#7DC4BC"
                  strokeWidth={Math.max(12, cellPx * 0.43)}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeOpacity={0.32}
                />
                {/* Rich teal-emerald watercolor ink wake */}
                <polyline
                  points={polylinePoints}
                  fill="none"
                  stroke={
                    isSolvedNow
                      ? `url(#mz-wake-solved-${svgIdSafe})`
                      : `url(#mz-wake-${svgIdSafe})`
                  }
                  strokeWidth={Math.max(7.5, cellPx * 0.27)}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeOpacity={0.92}
                />
                {/* Gilded nautical chart shimmer thread */}
                <polyline
                  points={polylinePoints}
                  fill="none"
                  stroke="#F2D17C"
                  strokeWidth={Math.max(1.6, cellPx * 0.055)}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeDasharray="3.5 5.5"
                  strokeOpacity={0.88}
                />
              </g>
            )}

            {activePath.length >= 2 && !isMazeMode && (
              <polyline
                points={polylinePoints}
                fill="none"
                stroke={isSolvedNow ? PRINT_PALETTE.pressGreen : `url(#mz-grad-${svgIdSafe})`}
                strokeWidth={Math.max(8, cellPx * 0.36)}
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeOpacity={0.86}
              />
            )}

            {/* Layer 3 (Maze Only): Engraved Mahogany-Brass & Coral-Reef Beveled Channel Walls */}
            {isMazeMode && mazeWallGeometry.pathD && (
              <g data-maze-walls="beveled-reef">
                {/* Submerged lagoon shadow */}
                <path
                  d={mazeWallGeometry.pathD}
                  fill="none"
                  stroke="rgba(34, 62, 64, 0.24)"
                  strokeWidth={wallStrokePx + 1.4}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  transform="translate(1.2, 1.5)"
                />
                {/* Deep slate-mahogany reef channel walls */}
                <path
                  d={mazeWallGeometry.pathD}
                  fill="none"
                  stroke="#3B4F54"
                  strokeWidth={wallStrokePx}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {/* Warm burnished bronze/coral beveled top ridge */}
                <path
                  d={mazeWallGeometry.pathD}
                  fill="none"
                  stroke="#9C6B30"
                  strokeWidth={Math.max(1.7, wallStrokePx * 0.46)}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  transform="translate(-0.35, -0.45)"
                />
                {/* Delicate brass crest glint */}
                <path
                  d={mazeWallGeometry.pathD}
                  fill="none"
                  stroke="#D6B05A"
                  strokeWidth={0.8}
                  strokeOpacity={0.55}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  transform="translate(-0.55, -0.65)"
                />
                {/* Warm bronze corner rivet joints */}
                {mazeWallGeometry.joints.map((pt, idx) => (
                  <g key={idx}>
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={Math.max(2.1, wallStrokePx * 0.54)}
                      fill="#7D5424"
                      stroke="#34464A"
                      strokeWidth="0.7"
                    />
                    <circle
                      cx={pt.x - 0.4}
                      cy={pt.y - 0.4}
                      r={Math.max(0.9, wallStrokePx * 0.22)}
                      fill="#E4C16B"
                    />
                  </g>
                ))}
              </g>
            )}

            {/* Layer 4: Waypoints — Custom Engraved Maritime Landmarks (Maze) or Numbered Medallions (Zip) */}
            {sortedWaypoints.map((wp, idx) => {
              const cx = (wp.col + 0.5) * cellPx;
              const cy = (wp.row + 0.5) * cellPx;
              const isStart = idx === 0;
              const isEnd = idx === sortedWaypoints.length - 1;
              const isReached = idx < reachedWaypoints;

              if (isMazeMode && isStart) {
                const r = Math.max(11, Math.min(18, cellPx * 0.39));
                const s = r * 0.64;
                return (
                  <g key={wp.number} data-maze-landmark="start-harbor">
                    <title>Start Harbor — Anchor Pier</title>
                    {/* Subtle dashed brass guide ring when player hasn't left harbor yet */}
                    {activePath.length === 1 && !isSolvedNow && (
                      <circle
                        cx={cx}
                        cy={cy}
                        r={r + 3.2}
                        fill="none"
                        stroke="#C99834"
                        strokeWidth="1.5"
                        strokeDasharray="3 2.5"
                        strokeOpacity="0.88"
                      />
                    )}
                    <circle cx={cx + 0.6} cy={cy + 1.2} r={r} fill="rgba(22, 46, 44, 0.28)" />
                    <circle
                      cx={cx}
                      cy={cy}
                      r={r}
                      fill="#1F5E5B"
                      stroke="#D4AA4E"
                      strokeWidth="1.8"
                    />
                    <circle
                      cx={cx}
                      cy={cy}
                      r={r * 0.8}
                      fill="none"
                      stroke="#F5E1A4"
                      strokeWidth="0.7"
                      strokeOpacity="0.6"
                    />
                    {/* Custom Engraved Brass Anchor */}
                    <circle
                      cx={cx}
                      cy={cy - s * 0.64}
                      r={s * 0.2}
                      fill="none"
                      stroke="#F7E7B7"
                      strokeWidth="1.4"
                    />
                    <line
                      x1={cx}
                      y1={cy - s * 0.44}
                      x2={cx}
                      y2={cy + s * 0.66}
                      stroke="#F7E7B7"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                    />
                    <line
                      x1={cx - s * 0.46}
                      y1={cy - s * 0.22}
                      x2={cx + s * 0.46}
                      y2={cy - s * 0.22}
                      stroke="#F7E7B7"
                      strokeWidth="1.45"
                      strokeLinecap="round"
                    />
                    <path
                      d={`M ${cx - s * 0.64} ${cy + s * 0.16} Q ${cx - s * 0.54} ${cy + s * 0.72} ${cx} ${cy + s * 0.72} Q ${cx + s * 0.54} ${cy + s * 0.72} ${cx + s * 0.64} ${cy + s * 0.16}`}
                      fill="none"
                      stroke="#F7E7B7"
                      strokeWidth="1.65"
                      strokeLinecap="round"
                    />
                    {/* Anchor fluke barbs */}
                    <polygon
                      points={`${cx - s * 0.68},${cy + s * 0.06} ${cx - s * 0.78},${cy + s * 0.3} ${cx - s * 0.48},${cy + s * 0.24}`}
                      fill="#F7E7B7"
                    />
                    <polygon
                      points={`${cx + s * 0.68},${cy + s * 0.06} ${cx + s * 0.78},${cy + s * 0.3} ${cx + s * 0.48},${cy + s * 0.24}`}
                      fill="#F7E7B7"
                    />
                  </g>
                );
              }

              if (isMazeMode && isEnd) {
                const r = Math.max(11, Math.min(18, cellPx * 0.39));
                const s = r * 0.68;
                return (
                  <g key={wp.number} data-maze-landmark="goal-beacon">
                    <title>Goal Cove — Brass Lighthouse Lantern</title>
                    {/* Warm golden lighthouse aureole glow */}
                    <circle
                      cx={cx}
                      cy={cy}
                      r={r * 1.52}
                      fill={`url(#mz-beacon-glow-${svgIdSafe})`}
                    />
                    <circle cx={cx + 0.6} cy={cy + 1.2} r={r} fill="rgba(46, 26, 18, 0.28)" />
                    <circle
                      cx={cx}
                      cy={cy}
                      r={r}
                      fill={isReached ? '#1F6E50' : '#B83628'}
                      stroke="#F0B841"
                      strokeWidth="1.9"
                    />
                    {/* Twin golden lantern beacon beams */}
                    <polygon
                      points={`${cx - s * 0.16},${cy - s * 0.32} ${cx - s * 0.88},${cy - s * 0.56} ${cx - s * 0.88},${cy - s * 0.1}`}
                      fill="#FFF0A8"
                      fillOpacity="0.62"
                    />
                    <polygon
                      points={`${cx + s * 0.16},${cy - s * 0.32} ${cx + s * 0.88},${cy - s * 0.56} ${cx + s * 0.88},${cy - s * 0.1}`}
                      fill="#FFF0A8"
                      fillOpacity="0.62"
                    />
                    {/* Tapered lighthouse stone tower */}
                    <polygon
                      points={`${cx - s * 0.34},${cy + s * 0.72} ${cx - s * 0.22},${cy - s * 0.14} ${cx + s * 0.22},${cy - s * 0.14} ${cx + s * 0.34},${cy + s * 0.72}`}
                      fill="#FBF1D8"
                      stroke="#4A2C1A"
                      strokeWidth="0.7"
                    />
                    {/* Vermilion maritime tower band */}
                    <polygon
                      points={`${cx - s * 0.29},${cy + s * 0.34} ${cx - s * 0.25},${cy + s * 0.08} ${cx + s * 0.25},${cy + s * 0.08} ${cx + s * 0.29},${cy + s * 0.34}`}
                      fill="#C23B2B"
                    />
                    {/* Gallery rail */}
                    <line
                      x1={cx - s * 0.32}
                      y1={cy - s * 0.14}
                      x2={cx + s * 0.32}
                      y2={cy - s * 0.14}
                      stroke="#F0B841"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                    />
                    {/* Glowing lantern glass room */}
                    <rect
                      x={cx - s * 0.18}
                      y={cy - s * 0.44}
                      width={s * 0.36}
                      height={s * 0.28}
                      fill="#FFF7C2"
                      stroke="#8C5E2A"
                      strokeWidth="0.7"
                    />
                    {/* Conical brass dome roof */}
                    <polygon
                      points={`${cx - s * 0.25},${cy - s * 0.44} ${cx},${cy - s * 0.78} ${cx + s * 0.25},${cy - s * 0.44}`}
                      fill="#F0B841"
                      stroke="#5C3A14"
                      strokeWidth="0.65"
                    />
                  </g>
                );
              }

              // Zip waypoints (or intermediate maze buoys)
              const r = Math.max(11, Math.min(18, cellPx * 0.34));
              const fill = isStart
                ? PRINT_PALETTE.pressGreen
                : isEnd
                  ? isReached
                    ? PRINT_PALETTE.pressGreen
                    : PRINT_PALETTE.vermilion
                  : isReached
                    ? PRINT_PALETTE.cobalt
                    : PUZZLE_CSS_TOKENS.paper;
              const fg =
                isStart || isEnd || isReached ? PRINT_PALETTE.inkOnAccent : PUZZLE_CSS_TOKENS.ink;

              return (
                <g key={wp.number}>
                  <circle
                    cx={cx}
                    cy={cy}
                    r={r}
                    fill={fill}
                    stroke={PUZZLE_CSS_TOKENS.ink}
                    strokeWidth="1.8"
                  />
                  <text
                    x={cx}
                    y={cy + 0.5}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill={fg}
                    fontSize={Math.max(12, Math.round(r * 0.92))}
                    fontWeight={800}
                    fontFamily={PRINT_TYPOGRAPHY.uiFamily}
                  >
                    {wp.number}
                  </text>
                </g>
              );
            })}

            {/* Layer 5: Active Sailing Tip — Miniature Brass Clipper / Compass Arrow (Maze) or Nib Ring (Zip) */}
            {head && !isSolvedNow && isMazeMode && activePath.length >= 2 && (() => {
              const hx = (head.col + 0.5) * cellPx;
              const hy = (head.row + 0.5) * cellPx;
              const s = Math.max(8.5, Math.min(13.5, cellPx * 0.3));
              return (
                <g
                  data-maze-ship="true"
                  transform={`translate(${hx}, ${hy}) rotate(${headingAngleDeg})`}
                >
                  <title>Navigator Brass Clipper</title>
                  <circle cx={0} cy={0} r={s * 1.1} fill="rgba(240, 207, 122, 0.32)" />
                  <polygon
                    points={`${s * 1.05},0 ${-s * 0.62},${-s * 0.66} ${-s * 0.28},0 ${-s * 0.62},${s * 0.66}`}
                    fill="#DFAD44"
                    stroke="#243538"
                    strokeWidth="1.35"
                    strokeLinejoin="round"
                  />
                  <polygon
                    points={`${s * 1.05},0 ${-s * 0.62},${-s * 0.66} ${-s * 0.28},0`}
                    fill="#FBF0C4"
                    fillOpacity="0.72"
                  />
                  <circle
                    cx={s * 0.06}
                    cy={0}
                    r={s * 0.22}
                    fill="#1F5E5B"
                    stroke="#FFF4D0"
                    strokeWidth="0.9"
                  />
                </g>
              );
            })()}

            {head && !isSolvedNow && !isMazeMode && (
              <circle
                cx={(head.col + 0.5) * cellPx}
                cy={(head.row + 0.5) * cellPx}
                r={Math.max(8, cellPx * 0.24)}
                fill="none"
                stroke={PRINT_PALETTE.cobalt}
                strokeWidth="2.2"
              />
            )}
          </svg>
        </div>
      </div>

      {/* Landscape Integrated Cartographer Workbench Panel OR Portrait Hairline Utility Strip */}
      {isLandscape ? (
        <div
          data-maze-landscape-panel="true"
          style={{
            flex: isNarrowLandscape ? '1 1 176px' : '0 1 224px',
            minWidth: isNarrowLandscape ? '152px' : '176px',
            maxWidth: '236px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            gap: '10px',
            borderLeftWidth: '1.5px',
            borderLeftStyle: 'solid',
            borderLeftColor: '#C9A045',
            paddingLeft: isNarrowLandscape ? '10px' : '14px',
            boxSizing: 'border-box',
          }}
        >
          {/* Integrated Status Header (eliminates detached floating box in landscape) */}
          <div
            style={{
              borderLeftWidth: '2.5px',
              borderLeftStyle: 'solid',
              borderLeftColor: isMazeMode ? '#1F5E5B' : '#9B7426',
              backgroundColor: isMazeMode ? '#E8F1EE' : '#F2EBDC',
              padding: '7px 9px',
              display: 'flex',
              flexDirection: 'column',
              gap: '3px',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'baseline',
                justifyContent: 'space-between',
                gap: '6px',
              }}
            >
              <span
                style={{
                  fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                  fontSize: '12px',
                  fontWeight: 800,
                  letterSpacing: '0.06em',
                  color: isMazeMode ? '#1B4E4B' : '#5A3E10',
                }}
              >
                {contextLabel}
              </span>
              <span
                style={{
                  fontSize: '12px',
                  fontWeight: 800,
                  color: PUZZLE_CSS_TOKENS.ink,
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {contextCounter}
              </span>
            </div>
            <span
              data-maze-zip-almost={isZipFullNotEnded ? 'true' : undefined}
              style={{
                fontSize: '12px',
                lineHeight: 1.32,
                color: isZipFullNotEnded ? PRINT_PALETTE.vermilion : '#3A3630',
                fontWeight: isZipFullNotEnded ? 700 : 500,
              }}
            >
              {contextText}
            </span>
          </div>

          {!isSolvedNow ? (
            <>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <button
                  type="button"
                  data-maze-step-back="true"
                  disabled={!canStepOrClear}
                  onClick={handleStepBack}
                  style={{ ...stepBackBtnStyle, width: '100%' }}
                >
                  ← Step Back
                </button>
                <button
                  type="button"
                  data-maze-clear="true"
                  disabled={!canStepOrClear}
                  onClick={handleClearPath}
                  style={{ ...clearBtnStyle, width: '100%' }}
                >
                  Clear
                </button>
              </div>
              <span
                style={{
                  fontSize: '12px',
                  fontWeight: 600,
                  color: '#524C43',
                  textAlign: 'center',
                }}
              >
                Drag backward to erase
              </span>
            </>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {distinctSolvedSubnote && (
                <div
                  style={{
                    fontSize: '12.5px',
                    fontWeight: 600,
                    color: PRINT_PALETTE.pressGreen,
                    lineHeight: 1.35,
                  }}
                >
                  {distinctSolvedSubnote}
                </div>
              )}
              {replayPool.length > 1 && (
                <button
                  type="button"
                  data-maze-zip-next="true"
                  data-next-puzzle-btn="true"
                  onClick={handlePlayBonusBoard}
                  style={{
                    minHeight: '44px',
                    width: '100%',
                    padding: '6px 10px',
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
                    fontSize: isNarrowLandscape ? '12.5px' : '13px',
                    fontWeight: 700,
                    lineHeight: 1.25,
                    whiteSpace: 'normal',
                    textAlign: 'center',
                    cursor: 'pointer',
                  }}
                >
                  {replayIndex + 1 < replayPool.length
                    ? `Next ${activePuzzle.mode === 'zip' ? 'Zip' : 'Maze'} (#${replayIndex + 2}/${replayPool.length}) →`
                    : `Replay #1/${replayPool.length} →`}
                </button>
              )}
            </div>
          )}
        </div>
      ) : !isSolvedNow ? (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px',
            width: `${Math.max(boardW, 300)}px`,
            maxWidth: '100%',
            paddingTop: '2px',
          }}
        >
          <button
            type="button"
            data-maze-step-back="true"
            disabled={!canStepOrClear}
            onClick={handleStepBack}
            style={stepBackBtnStyle}
          >
            ← Step Back
          </button>

          <span
            data-maze-zip-almost={isZipFullNotEnded ? 'true' : undefined}
            style={{
              fontSize: '12px',
              fontWeight: isZipFullNotEnded ? 700 : 600,
              color: isZipFullNotEnded ? PRINT_PALETTE.vermilion : '#524C43',
              textAlign: 'center',
              lineHeight: 1.25,
            }}
          >
            {isZipFullNotEnded
              ? `All squares filled — finish your path on ${maxWaypointNumber}!`
              : 'Drag backward to erase'}
          </span>

          <button
            type="button"
            data-maze-clear="true"
            disabled={!canStepOrClear}
            onClick={handleClearPath}
            style={clearBtnStyle}
          >
            Clear
          </button>
        </div>
      ) : (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '6px',
            maxWidth: '340px',
          }}
        >
          {distinctSolvedSubnote && (
            <div
              style={{
                fontSize: '13px',
                fontWeight: 600,
                color: PRINT_PALETTE.pressGreen,
                textAlign: 'center',
              }}
            >
              {distinctSolvedSubnote}
            </div>
          )}
          {replayPool.length > 1 && (
            <button
              type="button"
              data-maze-zip-next="true"
              data-next-puzzle-btn="true"
              onClick={handlePlayBonusBoard}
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
              {replayIndex + 1 < replayPool.length
                ? `Next ${activePuzzle.mode === 'zip' ? 'Zip' : 'Maze'} (#${replayIndex + 2}/${replayPool.length}) →`
                : `Replay #1/${replayPool.length} →`}
            </button>
          )}
        </div>
      )}
    </div>
  );
};
