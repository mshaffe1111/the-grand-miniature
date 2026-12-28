import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PUZZLE_CSS_TOKENS } from '../shared/puzzleThemeVars';
import { useStaleSolvedSelfHeal } from '../shared/useStaleSolvedSelfHeal';
import {
  CELEBRATION_TIMING,
  PRINT_PALETTE,
  PRINT_TYPOGRAPHY,
  type NonogramData,
  type PuzzlePageProps,
} from '../../contracts';
import { getNonogramMilestoneLine } from '../shared/livingWorldWit';
import { getNonogramReplayPool } from '../shared/vol1ReplayBank';
import {
  guardSavedStateForBoard,
  isSavedBoardPendingLazy,
  resolveSavedBoardIndex,
  sanitizeBoardTitle,
  withBoardSaveStamp,
} from '../shared/saveHygiene';
import { notifyBoardSolved, useBoardSessionBridge } from '../shared/boardSessionBridge';
import {
  getCachedLazyNonograms,
  isCampaignPuzzleId,
  loadLazyNonograms,
  useLazyReplayExtras,
} from '../content/lazyReplayLoader';
import {
  applyNonogramHint,
  beginNonogramStroke,
  commitNonogramStroke,
  computeNonogramProgress,
  createInitialNonogramState,
  evaluateLineClues,
  extendNonogramStroke,
  hydrateNonogramState,
  isNonogramSolved,
  redoNonogram,
  resetNonogram,
  setNonogramTool,
  undoNonogram,
  type NonogramCell,
  type NonogramState,
  type NonogramStrokeContext,
} from './engine';

export const NonogramView: React.FC<PuzzlePageProps<NonogramData, NonogramState>> = ({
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
  const baseReplayPool = useMemo(() => getNonogramReplayPool(puzzle), [puzzle]);
  const { extras: wave5Nonograms, loading: lazyLoading } = useLazyReplayExtras(
    isCampaignPuzzleId(puzzle.id),
    () => getCachedLazyNonograms(),
    () => loadLazyNonograms(),
    `nono-lazy:${puzzle.id}`,
  );
  const replayPool = useMemo(() => {
    if (wave5Nonograms.length === 0) return baseReplayPool;
    const seen = new Set(baseReplayPool.map((b) => b.id));
    return [...baseReplayPool, ...wave5Nonograms.filter((b) => !seen.has(b.id))];
  }, [baseReplayPool, wave5Nonograms]);
  const [state, setState] = useState<NonogramState>(() => {
    const idx = resolveSavedBoardIndex(
      replayPool,
      savedState as (NonogramState & { boardId?: string }) | null,
    );
    const target = replayPool[idx] ?? puzzle;
    const guarded = guardSavedStateForBoard(savedState, target.id);
    return hydrateNonogramState(target, guarded ? { ...guarded, replayIndex: idx } : null);
  });
  const replayIndex = Math.min(Math.max(0, state.replayIndex ?? 0), replayPool.length - 1);
  const activePuzzle = replayPool[replayIndex] ?? puzzle;

  const deepNonoHydratedForRef = useRef<string | null>(null);
  useEffect(() => {
    if (lazyLoading || deepNonoHydratedForRef.current === puzzle.id) return;
    deepNonoHydratedForRef.current = puzzle.id;
    const savedIdx = resolveSavedBoardIndex(
      replayPool,
      savedState as (NonogramState & { boardId?: string }) | null,
    );
    if (savedIdx >= baseReplayPool.length && savedIdx < replayPool.length) {
      const target = replayPool[savedIdx] ?? puzzle;
      const guarded = guardSavedStateForBoard(savedState, target.id);
      const next = hydrateNonogramState(
        target,
        guarded ? { ...guarded, replayIndex: savedIdx } : null,
      );
      setState(next);
      stateRef.current = next;
      activePuzzleRef.current = target;
      solvedFiredRef.current = isNonogramSolved(next, target);
    }
  }, [baseReplayPool.length, lazyLoading, puzzle, replayPool, savedState]);

  const [liveGrid, setLiveGrid] = useState<NonogramCell[][] | null>(null);
  const [dragHud, setDragHud] = useState<{
    row: number;
    col: number;
    runCount: number;
  } | null>(null);
  const [hintPulse, setHintPulse] = useState<{ row: number; col: number } | null>(null);
  const [celebrating, setCelebrating] = useState(false);
  const [kbCursor, setKbCursor] = useState<{ r: number; c: number } | null>(null);
  const kbCursorRef = useRef<{ r: number; c: number } | null>(kbCursor);
  kbCursorRef.current = kbCursor;
  const [milestoneNotice, setMilestoneNotice] = useState<string | null>(null);
  const [shellSyncTick, setShellSyncTick] = useState(0);
  const [stageBox, setStageBox] = useState<{ width: number; height: number }>({
    width: 356,
    height: 420,
  });

  const containerRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;
  const activePuzzleRef = useRef(activePuzzle);
  activePuzzleRef.current = activePuzzle;
  const strokeRef = useRef<NonogramStrokeContext | null>(null);
  const liveGridRef = useRef<NonogramCell[][] | null>(null);
  const gridElRef = useRef<HTMLDivElement | null>(null);
  const solvedFiredRef = useRef(isNonogramSolved(state, activePuzzle));
  const startedAtRef = useRef(Date.now());
  const prevSavedStateRef = useRef<NonogramState | null | undefined>(savedState);
  const highestMilestoneRef = useRef<number>(0);

  useEffect(() => {
    const id = window.setTimeout(() => setShellSyncTick((t) => t + 1), 0);
    return () => window.clearTimeout(id);
  }, [puzzle.id]);

  // Measure untransformed stage dimensions (immune to 3D page flip!) so 8x8 reclaims full comfortable phone width
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const measure = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (w > 0 && h > 0) {
        setStageBox((prev) => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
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
    window.addEventListener('resize', measure);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener('resize', measure);
    };
  }, []);

  const hydratedPuzzleIdRef = useRef<string>(puzzle.id);
  useEffect(() => {
    if (hydratedPuzzleIdRef.current === puzzle.id) return;
    hydratedPuzzleIdRef.current = puzzle.id;
    const idx = resolveSavedBoardIndex(
      replayPool,
      savedState as (NonogramState & { boardId?: string }) | null,
    );
    const targetPuzzle = replayPool[idx] ?? puzzle;
    const guarded = guardSavedStateForBoard(savedState, targetPuzzle.id);
    const next = hydrateNonogramState(
      targetPuzzle,
      guarded ? { ...guarded, replayIndex: idx } : null,
    );
    setState(next);
    stateRef.current = next;
    activePuzzleRef.current = targetPuzzle;
    setLiveGrid(null);
    liveGridRef.current = null;
    strokeRef.current = null;
    setDragHud(null);
    setHintPulse(null);
    solvedFiredRef.current = isNonogramSolved(next, targetPuzzle);
    setCelebrating(false);
    setMilestoneNotice(null);
    highestMilestoneRef.current = 0;
    startedAtRef.current = Date.now();
    prevSavedStateRef.current = savedState;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [puzzle.id]);

  // Guard against external Shell Clear Page deleting savedState directly
  useEffect(() => {
    const prevSaved = prevSavedStateRef.current;
    prevSavedStateRef.current = savedState;
    const hasAnyMark =
      stateRef.current.grid.some((row) => row.some((v) => v !== 0)) ||
      (stateRef.current.replayIndex ?? 0) > 0;
    if (prevSaved != null && savedState == null && (hasAnyMark || solvedFiredRef.current)) {
      solvedFiredRef.current = false;
      setCelebrating(false);
      setLiveGrid(null);
      liveGridRef.current = null;
      strokeRef.current = null;
      setDragHud(null);
      startedAtRef.current = Date.now();
      const curIdx = Math.min(Math.max(0, stateRef.current.replayIndex ?? 0), Math.max(0, replayPool.length - 1));
      const curBoard = replayPool[curIdx] ?? activePuzzleRef.current ?? puzzle;
      const fresh = resetNonogram(curBoard, curIdx);
      stateRef.current = fresh;
      activePuzzleRef.current = curBoard;
      setState(fresh);
      setShellSyncTick((t) => t + 1);
    }
  }, [externalSolved, puzzle, replayPool, savedState]);

  const activeGrid = liveGrid ?? state.grid;
  const isSolvedNow = isNonogramSolved(state, activePuzzle);

  useStaleSolvedSelfHeal({
    externalSolved,
    isSolvedNow,
    healKey: `${puzzle.id}:${replayIndex}`,
    getEnvelope: () =>
      withBoardSaveStamp(
        { ...stateRef.current, replayIndex },
        activePuzzleRef.current.id,
      ),
    getProgressPercent: () => computeNonogramProgress(stateRef.current, activePuzzleRef.current).percent,
    onStateChange,
    paused: isSavedBoardPendingLazy(
      baseReplayPool,
      savedState as (NonogramState & { boardId?: string }) | null,
      lazyLoading,
    ),
  });

  const commitState = useCallback(
    (next: NonogramState, targetPuzzleOverride?: NonogramData) => {
      const targetPuz = targetPuzzleOverride ?? activePuzzleRef.current;
      stateRef.current = next;
      activePuzzleRef.current = targetPuz;
      setState(next);
      const { percent } = computeNonogramProgress(next, targetPuz);
      onStateChange(withBoardSaveStamp(next, targetPuz.id), percent);

      const solvedNow = isNonogramSolved(next, targetPuz);
      if (solvedNow) {
        if (!solvedFiredRef.current) {
          solvedFiredRef.current = true;
          highestMilestoneRef.current = 100;
          setMilestoneNotice(null);
          setCelebrating(true);
          onPlayFoley('success_chime');
          notifyBoardSolved(onSolved, {
            puzzleId: puzzle.id,
            boardId: targetPuz.id,
            difficulty: targetPuz.rows >= 8 ? 'medium' : 'easy',
            elapsedMs: Date.now() - startedAtRef.current,
            hintsUsed: next.hintsUsed,
            summaryLine:
              getNonogramMilestoneLine(targetPuz.id, 100) ??
              targetPuz.flavorNote ??
              `Revealed "${targetPuz.revealTitle}"!`,
          });
        }
      } else {
        solvedFiredRef.current = false;
        setCelebrating(false);
        const crossed: (25 | 50 | 75)[] = [75, 50, 25];
        for (const m of crossed) {
          if (percent >= m && highestMilestoneRef.current < m) {
            highestMilestoneRef.current = m;
            const line = getNonogramMilestoneLine(targetPuz.id, m);
            if (line) {
              setMilestoneNotice(line);
              window.setTimeout(() => {
                setMilestoneNotice((cur) => (cur === line ? null : cur));
              }, 3200);
            }
            break;
          }
        }
      }
    },
    [onPlayFoley, onSolved, onStateChange, puzzle.id],
  );

  const handleJumpToNonogram = useCallback(
    (targetIdx: number) => {
      if (replayPool.length === 0) return;
      const clampedIdx = Math.min(Math.max(0, targetIdx), replayPool.length - 1);
      const nextPuzzle = replayPool[clampedIdx] ?? puzzle;
      solvedFiredRef.current = false;
      highestMilestoneRef.current = 0;
      setCelebrating(false);
      setMilestoneNotice(null);
      setLiveGrid(null);
      liveGridRef.current = null;
      strokeRef.current = null;
      setDragHud(null);
      setHintPulse(null);
      startedAtRef.current = Date.now();
      onPlayFoley('page_flip');
      commitState(createInitialNonogramState(nextPuzzle, clampedIdx), nextPuzzle);
      setShellSyncTick((t) => t + 1);
    },
    [commitState, onPlayFoley, puzzle, replayPool],
  );

  const handlePlayBonusNonogram = useCallback(() => {
    if (replayPool.length <= 1) return;
    const curIdx = Math.min(Math.max(0, stateRef.current.replayIndex ?? 0), replayPool.length - 1);
    handleJumpToNonogram((curIdx + 1) % replayPool.length);
  }, [handleJumpToNonogram, replayPool.length]);

  const nonoPoolSummaryItems = useMemo(
    () =>
      replayPool.map((b, idx) => ({
        index: idx,
        id: b.id,
        title: sanitizeBoardTitle(b.title) || `Nonogram #${idx + 1}`,
        solved: idx === replayIndex && isSolvedNow,
      })),
    [isSolvedNow, replayIndex, replayPool],
  );

  useBoardSessionBridge({
    puzzleId: puzzle.id,
    currentIndex: replayIndex,
    items: nonoPoolSummaryItems,
    isCurrentSolved: isSolvedNow,
    lazyLoading,
    onJumpToBoard: handleJumpToNonogram,
  });

  // Publish Shell logic-pad spec (P0-PASS4: reflects fill | mark | erase cleanly!)
  useEffect(() => {
    onKeyboardSpecChange({
      kind: isSolvedNow ? 'none' : 'logic-pad',
      logicMode: 'nonogram',
      activeLogicTool: state.activeTool,
    });
  }, [isSolvedNow, onKeyboardSpecChange, shellSyncTick, state.activeTool]);

  // Publish capabilities (Undo & Redo ALWAYS stay live even after solving so players can step back!)
  useEffect(() => {
    onCapabilitiesChange({
      canUndo: state.undoStack.length > 0,
      canRedo: state.redoStack.length > 0,
      canHint: !isSolvedNow,
      isZoomed: false,
    });
  }, [
    isSolvedNow,
    onCapabilitiesChange,
    shellSyncTick,
    state.redoStack.length,
    state.undoStack.length,
  ]);

  // Publish contextStrip (P0-2: crisp 1-line copy with zero orphan word wrap on 390x844!)
  useEffect(() => {
    if (isSolvedNow) {
      onContextStripChange({
        label: 'SOLVED',
        text: `Revealed: ${activePuzzle.revealTitle}!`,
        counter: '100%',
      });
    } else {
      const { filledCorrect, totalFilledTarget } = computeNonogramProgress(state, activePuzzle);
      const toolLabel =
        state.activeTool === 'fill'
          ? 'INK FILL ■'
          : state.activeTool === 'mark'
            ? 'MARK ×'
            : 'ERASE ⌫';
      const toolHint =
        milestoneNotice ??
        (state.activeTool === 'erase'
          ? 'Tap or drag across tiles to clear.'
          : 'Drag rows or cols to ink tiles.');
      onContextStripChange({
        label: toolLabel,
        text: toolHint,
        counter: `${Math.min(filledCorrect, totalFilledTarget)}/${totalFilledTarget}`,
      });
    }
  }, [activePuzzle, isSolvedNow, milestoneNotice, onContextStripChange, shellSyncTick, state]);

  // Subscribe to PaperLogicPad tool events (P0-PASS4: wire 'fill', 'mark', AND 'erase'!)
  useEffect(() => {
    return keyboardChannel.subscribe((ev) => {
      if (solvedFiredRef.current) return;
      if (ev.type === 'logic-tool') {
        if (ev.tool === 'fill' || ev.tool === 'mark' || ev.tool === 'erase') {
          onPlayFoley('ui_click');
          commitState(setNonogramTool(stateRef.current, ev.tool));
        }
      }
    });
  }, [commitState, keyboardChannel, onPlayFoley]);

  // Register imperative Shell handle
  useEffect(() => {
    registerHandle({
      requestHint() {
        if (solvedFiredRef.current) return;
        const puz = activePuzzleRef.current;
        const { state: next, hintedCell } = applyNonogramHint(stateRef.current, puz);
        if (hintedCell) {
          onPlayFoley('hint_rustle');
          setHintPulse({ row: hintedCell.row, col: hintedCell.col });
          window.setTimeout(() => setHintPulse(null), 1200);
          commitState(next, puz);
        }
      },
      undo() {
        const next = undoNonogram(stateRef.current);
        if (next !== stateRef.current) {
          onPlayFoley('pencil_tap');
          commitState(next);
        }
      },
      redo() {
        const next = redoNonogram(stateRef.current);
        if (next !== stateRef.current) {
          onPlayFoley('pencil_tap');
          commitState(next);
        }
      },
      reset() {
        const curIdx = Math.min(Math.max(0, stateRef.current.replayIndex ?? 0), replayPool.length - 1);
        const curPuz = activePuzzleRef.current;
        solvedFiredRef.current = false;
        setCelebrating(false);
        setLiveGrid(null);
        liveGridRef.current = null;
        strokeRef.current = null;
        setDragHud(null);
        startedAtRef.current = Date.now();
        onPlayFoley('page_flip');
        commitState(resetNonogram(curPuz, curIdx), curPuz);
      },
      zoomReset() {
        // 8x8 fits natively without zoom
      },
    });
    return () => registerHandle(null);
  }, [commitState, onPlayFoley, puzzle, registerHandle, shellSyncTick]);

  const rowEvals = useMemo(
    () =>
      Array.from({ length: activePuzzle.rows }, (_, r) =>
        evaluateLineClues(activeGrid[r] ?? [], activePuzzle.rowClues[r] ?? [0]),
      ),
    [activeGrid, activePuzzle.rowClues, activePuzzle.rows],
  );

  const colEvals = useMemo(
    () =>
      Array.from({ length: activePuzzle.cols }, (_, c) => {
        const line = Array.from({ length: activePuzzle.rows }, (_, r) => activeGrid[r]?.[c] ?? 0);
        return evaluateLineClues(line, activePuzzle.colClues[c] ?? [0]);
      }),
    [activeGrid, activePuzzle.colClues, activePuzzle.cols, activePuzzle.rows],
  );

  const maxRowClueCount = useMemo(
    () => Math.max(1, ...activePuzzle.rowClues.map((r) => r.length)),
    [activePuzzle.rowClues],
  );
  const maxRowClueDigits = useMemo(
    () =>
      Math.max(
        1,
        ...activePuzzle.rowClues.map((r) => r.reduce((sum, n) => sum + String(n).length, 0)),
      ),
    [activePuzzle.rowClues],
  );
  const maxRowClueGaps = useMemo(
    () => Math.max(0, ...activePuzzle.rowClues.map((r) => Math.max(0, r.length - 1))),
    [activePuzzle.rowClues],
  );
  const maxColClueCount = useMemo(
    () => Math.max(1, ...activePuzzle.colClues.map((c) => c.length)),
    [activePuzzle.colClues],
  );

  // P0-VETO4: Dynamic phone-reclaiming cell sizing (35px on 360x660, 38-39px on 390x844, zero clip!)
  const isTight = viewportMode === 'portrait-tight';
  const isLandscape = viewportMode === 'landscape';
  const isDesktop = viewportMode === 'desktop';

  // [P1-MAJOR-P04-CLUES]: Generous 5px row-clue spacing (never squishes "2 1 2" into "212"!) while keeping >=38px cells on 390x844 & >=34px on 360x660!
  const rowHeaderW = isDesktop
    ? Math.max(44, maxRowClueCount * 16 + 8)
    : Math.max(36, Math.round(maxRowClueDigits * 7.5 + maxRowClueGaps * 5 + 6));
  const colHeaderH = isLandscape
    ? Math.max(32, maxColClueCount * 13 + 4)
    : Math.max(36, maxColClueCount * (isTight ? 13 : 14) + 5);
  const reservedCaptionH = isSolvedNow ? (isLandscape ? 4 : replayPool.length > 1 ? 114 : 60) : 4;
  const bezelPadX = isDesktop ? 8 : 1;
  const bezelPadY = isDesktop ? 8 : 3;
  const chromeOverheadX = isDesktop ? 10 : 6;
  // [P0-VETO4-V3P04-NONO-844-CLIP]: Reserve right caption column width in Landscape solved state
  // and trim 8x8 Landscape cell ceiling slightly so left "8×8" & right title/button breathe with 10px padding!
  const landscapeCaptionReserveW = isLandscape && isSolvedNow ? 216 : 0;
  const stageInlinePadX = isLandscape ? 20 : 0;
  const maxByW = Math.floor(
    (stageBox.width - stageInlinePadX - landscapeCaptionReserveW - rowHeaderW - bezelPadX * 2 - chromeOverheadX) /
      Math.max(1, activePuzzle.cols),
  );
  const maxByH = Math.floor(
    (stageBox.height - colHeaderH - reservedCaptionH - bezelPadY * 2 - 9) /
      Math.max(1, activePuzzle.rows),
  );
  const fallbackSize = isDesktop ? 42 : isLandscape ? (isSolvedNow ? 31 : 34) : isTight ? 35 : 39;
  const computedSize = Math.min(maxByW, maxByH);
  const maxCellCeiling = isDesktop
    ? 44
    : isLandscape && activePuzzle.cols >= 8
      ? isSolvedNow
        ? 34
        : 36
      : 42;
  const cellSize = Math.max(
    24,
    Math.min(maxCellCeiling, computedSize > 20 ? computedSize : fallbackSize),
  );
  const gridTrackW = cellSize * activePuzzle.cols + 4;
  const gridTrackH = cellSize * activePuzzle.rows + 4;

  const clientToCell = useCallback(
    (clientX: number, clientY: number): { row: number; col: number } | null => {
      const el = gridElRef.current;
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

  const handleGridPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isSolvedNow) return;
    if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 2) return;
    const cell = clientToCell(e.clientX, e.clientY);
    if (!cell) return;

    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);

    const toolOverride =
      e.pointerType === 'mouse' && e.button === 2 ? 'mark' : stateRef.current.activeTool;

    const { stroke, nextGrid, changed } = beginNonogramStroke(
      stateRef.current,
      cell.row,
      cell.col,
      toolOverride,
    );
    strokeRef.current = stroke;
    liveGridRef.current = nextGrid;
    setLiveGrid(nextGrid);
    setDragHud({ row: cell.row, col: cell.col, runCount: 1 });
    if (changed) {
      onPlayFoley(stroke.paintValue === 1 ? 'pencil_tap' : 'ui_click');
    }
  };

  const handleGridPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!strokeRef.current || !liveGridRef.current) return;
    const el = gridElRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const puz = activePuzzleRef.current;
    const rawCol = Math.floor(((e.clientX - rect.left) / rect.width) * puz.cols);
    const rawRow = Math.floor(((e.clientY - rect.top) / rect.height) * puz.rows);

    const res = extendNonogramStroke(liveGridRef.current, strokeRef.current, rawRow, rawCol);
    strokeRef.current = res.stroke;
    liveGridRef.current = res.nextGrid;
    setLiveGrid(res.nextGrid);
    setDragHud({
      row: res.projectedRow,
      col: res.projectedCol,
      runCount: res.runCount,
    });
    if (res.changedCells > 0) {
      onPlayFoley('pencil_stroke', {
        pitchRate: Math.min(1.35, 0.96 + res.runCount * 0.04),
      });
    }
  };

  const finishStroke = () => {
    if (!strokeRef.current || !liveGridRef.current) return;
    const committed = commitNonogramStroke(
      stateRef.current,
      liveGridRef.current,
      strokeRef.current.startSnapshot,
    );
    strokeRef.current = null;
    liveGridRef.current = null;
    setLiveGrid(null);
    setDragHud(null);
    commitState(committed);
  };

  useEffect(() => {
    setKbCursor(null);
  }, [activePuzzle.id]);

  // Desktop keyboard play: Arrow grid cursor + Space/F (fill) + X (mark) + Backspace (erase)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || solvedFiredRef.current) return;
      const puz = activePuzzleRef.current;
      if (puz.rows <= 0 || puz.cols <= 0) return;

      if (e.key === 'ArrowUp' || e.key === 'ArrowDown' || e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        const base = kbCursorRef.current ?? { r: 0, c: 0 };
        const dr = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0;
        const dc = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
        setKbCursor({
          r: Math.max(0, Math.min(puz.rows - 1, base.r + dr)),
          c: Math.max(0, Math.min(puz.cols - 1, base.c + dc)),
        });
        return;
      }

      const cur = kbCursorRef.current;
      if (!cur) return;
      const lower = e.key.toLowerCase();
      if (e.key === ' ' || lower === 'f') {
        e.preventDefault();
        const { stroke, nextGrid, changed } = beginNonogramStroke(stateRef.current, cur.r, cur.c, 'fill');
        if (changed) {
          onPlayFoley(stroke.paintValue === 1 ? 'pencil_tap' : 'ui_click');
          commitState(commitNonogramStroke(stateRef.current, nextGrid, stroke.startSnapshot));
        }
      } else if (lower === 'x') {
        e.preventDefault();
        const { stroke, nextGrid, changed } = beginNonogramStroke(stateRef.current, cur.r, cur.c, 'mark');
        if (changed) {
          onPlayFoley('ui_click');
          commitState(commitNonogramStroke(stateRef.current, nextGrid, stroke.startSnapshot));
        }
      } else if (e.key === 'Backspace' || e.key === 'Delete') {
        e.preventDefault();
        const curVal = stateRef.current.grid[cur.r]?.[cur.c] ?? 0;
        if (curVal !== 0) {
          const toolForClear = curVal === 1 ? 'fill' : 'mark';
          const { stroke, nextGrid, changed } = beginNonogramStroke(stateRef.current, cur.r, cur.c, toolForClear);
          if (changed) {
            onPlayFoley('ui_click');
            commitState(commitNonogramStroke(stateRef.current, nextGrid, stroke.startSnapshot));
          }
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [commitState, onPlayFoley]);

  const resolveSolvedCellColor = (r: number, c: number): string => {
    const colorIdx = activePuzzle.revealColorGrid?.[r]?.[c];
    if (typeof colorIdx === 'number' && activePuzzle.revealPalette?.[colorIdx]) {
      return activePuzzle.revealPalette[colorIdx];
    }
    // Collector-edition Grand Pocket Watch fallback palette (Ruby crown -> Burnished Brass case -> Sapphire dial hands)
    if (r === 0) return '#B8293D'; // Ruby jewel crown
    if (r === 1) return '#C9A045'; // Burnished antique brass stem
    const isOuterBezel = r === 2 || r === activePuzzle.rows - 1 || c === 0 || c === activePuzzle.cols - 1;
    if (isOuterBezel) return '#8C6720'; // Deep antique brass case
    const isInnerGoldRim = c === 1 || c === activePuzzle.cols - 2;
    if (isInnerGoldRim) return '#C9A045'; // Gleaming antique gold bezel rim
    if (r === Math.floor(activePuzzle.rows / 2) && c === Math.max(0, Math.floor(activePuzzle.cols / 2) - 1)) {
      return '#B8293D'; // Ruby center pivot jewel
    }
    return '#1D4E89'; // Sapphire watch hands & dial accents
  };

  return (
    <div
      ref={containerRef}
      data-nonogram-stage="true"
      style={{
        display: 'flex',
        flexDirection: isLandscape && isSolvedNow ? 'row' : 'column',
        alignItems: 'center',
        justifyContent: isLandscape && isSolvedNow ? 'flex-start' : 'center',
        gap: isLandscape && isSolvedNow ? '12px' : '0px',
        width: '100%',
        height: '100%',
        paddingTop: isDesktop ? '4px' : '0px',
        paddingBottom: isDesktop ? '4px' : '0px',
        paddingLeft: isDesktop ? '4px' : isLandscape ? '10px' : '0px',
        paddingRight: isDesktop ? '4px' : isLandscape ? '10px' : '0px',
        boxSizing: 'border-box',
        backgroundColor: PUZZLE_CSS_TOKENS.paper,
        color: PUZZLE_CSS_TOKENS.ink,
        fontFamily: PRINT_TYPOGRAPHY.uiFamily,
        userSelect: 'none',
        touchAction: 'none',
        overflow: 'hidden',
      }}
    >
      <style>{`
        @keyframes fb-nono-shimmer {
          0% { transform: translateX(-145%) skewX(-24deg); opacity: 0; }
          20% { opacity: 1; }
          80% { opacity: 1; }
          100% { transform: translateX(255%) skewX(-24deg); opacity: 0; }
        }
        @keyframes fb-nono-tile-set {
          0% { transform: scale(0.76); }
          65% { transform: scale(1.06); }
          100% { transform: scale(1); }
        }
      `}</style>
      {/* P1-VIBE-GAP: Sculpted Dark Walnut & Burnished Antique-Brass Watchmaker's Case Bezel */}
      <div
        data-nonogram-bezel="true"
        style={{
          position: 'relative',
          flexShrink: 0,
          marginLeft: isLandscape && isSolvedNow ? 'auto' : undefined,
          paddingTop: `${bezelPadY}px`,
          paddingBottom: `${bezelPadY}px`,
          paddingLeft: `${bezelPadX}px`,
          paddingRight: `${bezelPadX}px`,
          background: 'linear-gradient(155deg, #3D2B1F 0%, #2A1D15 55%, #37261A 100%)',
          borderWidth: isDesktop ? '2px' : '1px',
          borderStyle: 'solid',
          borderColor: '#C9A045',
          boxShadow:
            'inset 0 1px 0 rgba(255, 240, 198, 0.28), 0 0 0 1.5px #735318, 0 8px 20px rgba(28, 27, 25, 0.22)',
        }}
      >
        <div
          style={{
            position: 'relative',
            display: 'grid',
            gridTemplateColumns: `${rowHeaderW}px ${gridTrackW}px`,
            gridTemplateRows: `${colHeaderH}px ${gridTrackH}px`,
            backgroundColor: '#EFE4CC',
            borderWidth: '1px',
            borderStyle: 'solid',
            borderColor: '#9B7426',
          }}
        >
        {/* Top-left corner stamp / active run counter */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            borderTopWidth: '0px',
            borderLeftWidth: '0px',
            borderRightWidth: '1px',
            borderBottomWidth: '1px',
            borderStyle: 'solid',
            borderTopColor: 'transparent',
            borderLeftColor: 'transparent',
            borderRightColor: '#C9A045',
            borderBottomColor: '#C9A045',
            backgroundColor: '#E8DAC0',
            fontSize: '12px',
            fontWeight: 800,
            color: dragHud
              ? PRINT_PALETTE.cobalt
              : isSolvedNow
                ? '#735318'
                : '#5A3E10',
          }}
        >
          {dragHud ? `${dragHud.runCount}` : `${activePuzzle.rows}×${activePuzzle.cols}`}
        </div>

        {/* Column Clue Headers (Warm antique parchment tracks, aligned cleanly with inner grid!) */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: `repeat(${activePuzzle.cols}, ${cellSize}px)`,
            paddingLeft: '2px',
            paddingRight: '2px',
            boxSizing: 'border-box',
            borderTopWidth: '0px',
            borderLeftWidth: '0px',
            borderRightWidth: '0px',
            borderBottomWidth: '1px',
            borderStyle: 'solid',
            borderTopColor: 'transparent',
            borderLeftColor: 'transparent',
            borderRightColor: 'transparent',
            borderBottomColor: '#9B7426',
          }}
        >
          {activePuzzle.colClues.map((clues, c) => {
            const ev = colEvals[c];
            const isHighlighted = dragHud?.col === c;
            return (
              <div
                key={`col-${c}`}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'flex-end',
                  paddingBottom: '4px',
                  gap: '1px',
                  backgroundColor: ev.lineSatisfied
                    ? '#D7ECDF'
                    : isHighlighted
                      ? '#DCE9F7'
                      : c % 2 === 1
                        ? '#E7D9BC'
                        : '#F3EAD7',
                  borderTopWidth: '0px',
                  borderLeftWidth: '0px',
                  borderBottomWidth: '0px',
                  borderRightWidth: c === activePuzzle.cols - 1 ? '0px' : '1px',
                  borderStyle: 'solid',
                  borderTopColor: 'transparent',
                  borderLeftColor: 'transparent',
                  borderBottomColor: 'transparent',
                  borderRightColor: '#CFC1A2',
                  opacity: isSolvedNow ? 0.42 : 1,
                  transition: 'opacity 400ms ease, background-color 180ms ease',
                }}
              >
                {clues.map((n, idx) => (
                  <span
                    key={idx}
                    style={{
                      fontSize: isTight ? '12px' : '12.5px',
                      lineHeight: 1.12,
                      fontWeight: 700,
                      fontVariantNumeric: 'tabular-nums',
                      color: ev.lineSatisfied
                        ? PRINT_PALETTE.pressGreen
                        : ev.matchedClueIndices[idx]
                          ? '#266541'
                          : PUZZLE_CSS_TOKENS.ink,
                    }}
                  >
                    {n}
                  </span>
                ))}
              </div>
            );
          })}
        </div>

        {/* Row Clue Headers (Warm antique parchment tracks, aligned cleanly with inner grid!) */}
        <div
          style={{
            display: 'grid',
            gridTemplateRows: `repeat(${activePuzzle.rows}, ${cellSize}px)`,
            paddingTop: '2px',
            paddingBottom: '2px',
            boxSizing: 'border-box',
            borderTopWidth: '0px',
            borderLeftWidth: '0px',
            borderBottomWidth: '0px',
            borderRightWidth: '1px',
            borderStyle: 'solid',
            borderTopColor: 'transparent',
            borderLeftColor: 'transparent',
            borderBottomColor: 'transparent',
            borderRightColor: '#9B7426',
          }}
        >
          {activePuzzle.rowClues.map((clues, r) => {
            const ev = rowEvals[r];
            const isHighlighted = dragHud?.row === r;
            return (
              <div
                key={`row-${r}`}
                style={{
                  display: 'flex',
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'flex-end',
                  paddingRight: isDesktop ? '6px' : '4px',
                  gap: '5px',
                  whiteSpace: 'nowrap',
                  letterSpacing: '0em',
                  backgroundColor: ev.lineSatisfied
                    ? '#D7ECDF'
                    : isHighlighted
                      ? '#DCE9F7'
                      : r % 2 === 1
                        ? '#E7D9BC'
                        : '#F3EAD7',
                  borderTopWidth: '0px',
                  borderLeftWidth: '0px',
                  borderRightWidth: '0px',
                  borderBottomWidth: r === activePuzzle.rows - 1 ? '0px' : '1px',
                  borderStyle: 'solid',
                  borderTopColor: 'transparent',
                  borderLeftColor: 'transparent',
                  borderRightColor: 'transparent',
                  borderBottomColor: '#CFC1A2',
                  opacity: isSolvedNow ? 0.42 : 1,
                  transition: 'opacity 400ms ease, background-color 180ms ease',
                }}
              >
                {clues.map((n, idx) => (
                  <span
                    key={idx}
                    data-row-clue-num={n}
                    style={{
                      display: 'inline-block',
                      fontSize: isTight ? '12px' : '12.5px',
                      lineHeight: 1,
                      fontWeight: 700,
                      fontVariantNumeric: 'tabular-nums',
                      color: ev.lineSatisfied
                        ? PRINT_PALETTE.pressGreen
                        : ev.matchedClueIndices[idx]
                          ? '#266541'
                          : PUZZLE_CSS_TOKENS.ink,
                    }}
                  >
                    {n}
                  </span>
                ))}
              </div>
            );
          })}
        </div>

        {/* Interactive Sculpted Collector's Watch-Maker Inlay Grid (Exact +4px border track -> ZERO clipped borders!) */}
        <div
          ref={gridElRef}
          onContextMenu={(e) => e.preventDefault()}
          onPointerDown={handleGridPointerDown}
          onPointerMove={handleGridPointerMove}
          onPointerUp={finishStroke}
          onPointerCancel={finishStroke}
          style={{
            position: 'relative',
            display: 'grid',
            width: `${gridTrackW}px`,
            height: `${gridTrackH}px`,
            boxSizing: 'border-box',
            gridTemplateColumns: `repeat(${activePuzzle.cols}, ${cellSize}px)`,
            gridTemplateRows: `repeat(${activePuzzle.rows}, ${cellSize}px)`,
            borderWidth: '2px',
            borderStyle: 'solid',
            borderColor: PUZZLE_CSS_TOKENS.ink,
            backgroundColor: '#F7F3E9',
            touchAction: 'none',
            cursor: isSolvedNow ? 'default' : 'crosshair',
          }}
        >
          {activeGrid.map((rowArr, r) =>
            rowArr.map((cell, c) => {
              const isHint = hintPulse?.row === r && hintPulse?.col === c;
              const isKbFocused = !isSolvedNow && kbCursor?.r === r && kbCursor?.c === c;
              const isMidRight = (c + 1) % 4 === 0 && c !== activePuzzle.cols - 1;
              const isMidBottom = (r + 1) % 4 === 0 && r !== activePuzzle.rows - 1;
              const delayMs = celebrating ? (r + c) * 32 : 0;

              const solvedHex = cell === 1 && isSolvedNow ? resolveSolvedCellColor(r, c) : null;

              return (
                <div
                  key={`${r}-${c}`}
                  style={{
                    position: 'relative',
                    width: `${cellSize}px`,
                    height: `${cellSize}px`,
                    boxSizing: 'border-box',
                    borderRight: isSolvedNow
                      ? 'none'
                      : isMidRight
                        ? '1.5px solid #735318'
                        : c < activePuzzle.cols - 1
                          ? `1px solid ${PUZZLE_CSS_TOKENS.paperRule}`
                          : 'none',
                    borderBottom: isSolvedNow
                      ? 'none'
                      : isMidBottom
                        ? '1.5px solid #735318'
                        : r < activePuzzle.rows - 1
                          ? `1px solid ${PUZZLE_CSS_TOKENS.paperRule}`
                          : 'none',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: isHint
                      ? 'rgba(212, 154, 42, 0.35)'
                      : dragHud && (dragHud.row === r || dragHud.col === c) && cell === 0
                        ? 'rgba(29, 78, 137, 0.08)'
                        : PUZZLE_CSS_TOKENS.paper,
                    boxShadow: isKbFocused ? `inset 0 0 0 2.5px ${PRINT_PALETTE.cobalt}` : 'none',
                  }}
                >
                  {cell === 1 && (
                    <div
                      style={{
                        width: isSolvedNow ? '100%' : '86%',
                        height: isSolvedNow ? '100%' : '86%',
                        borderRadius: isSolvedNow ? '0px' : '3px',
                        backgroundColor: solvedHex ?? '#1A6B6A',
                        backgroundImage: solvedHex
                          ? 'none'
                          : 'linear-gradient(145deg, #217D7B 0%, #145958 100%)',
                        boxShadow: isSolvedNow
                          ? 'none'
                          : 'inset 0 1px 0 rgba(234, 208, 126, 0.42), inset 0 -1.5px 0 rgba(14, 38, 38, 0.48), 0 1px 2px rgba(28, 27, 25, 0.16)',
                        animation: isSolvedNow ? 'none' : 'fb-nono-tile-set 140ms ease-out',
                        transition: `all ${CELEBRATION_TIMING.rippleMs / 2}ms ease ${delayMs}ms`,
                      }}
                    />
                  )}

                  {cell === 2 && !isSolvedNow && (
                    <span
                      aria-hidden="true"
                      style={{
                        fontSize: `${Math.round(cellSize * 0.6)}px`,
                        lineHeight: 1,
                        fontWeight: 700,
                        color: PRINT_PALETTE.vermilion,
                        opacity: 0.88,
                        pointerEvents: 'none',
                      }}
                    >
                      ×
                    </span>
                  )}
                </div>
              );
            }),
          )}

          {/* Subtle diagonal specular antique-brass shimmer sweep once the finished plate locks in */}
          {isSolvedNow && (
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                inset: 0,
                overflow: 'hidden',
                pointerEvents: 'none',
                zIndex: 6,
              }}
            >
              <div
                style={{
                  position: 'absolute',
                  top: '-10%',
                  bottom: '-10%',
                  left: 0,
                  width: '46%',
                  background:
                    'linear-gradient(90deg, transparent 0%, rgba(255, 249, 230, 0.46) 46%, rgba(201, 160, 69, 0.34) 55%, transparent 100%)',
                  animation: 'fb-nono-shimmer 1350ms cubic-bezier(0.22, 0.61, 0.36, 1) 320ms 1 both',
                }}
              />
            </div>
          )}

          {/* Engraved Letterpress Run-Length Stamp Tag beside active drag stroke (Zero bubble!) */}
          {dragHud && dragHud.runCount >= 2 && (
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                left: `${Math.min(
                  (activePuzzle.cols - 1) * cellSize,
                  Math.max(2, dragHud.col * cellSize + cellSize / 2 - 14),
                )}px`,
                top: `${Math.max(-28, dragHud.row * cellSize - 28)}px`,
                minWidth: '26px',
                height: '22px',
                padding: '0 6px',
                borderRadius: '2px',
                borderWidth: '1.5px',
                borderStyle: 'solid',
                borderColor: PUZZLE_CSS_TOKENS.ink,
                backgroundColor: PRINT_PALETTE.cobalt,
                color: PRINT_PALETTE.inkOnAccent,
                fontSize: '12px',
                fontWeight: 800,
                fontVariantNumeric: 'tabular-nums',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                pointerEvents: 'none',
                zIndex: 10,
              }}
            >
              {dragHud.runCount}
            </div>
          )}
        </div>
        </div>
      </div>

      {/* Post-Solve Printed Reveal Caption + Bonus 8x8 Switcher (Zero clutter during play!) */}
      {isSolvedNow && (
        <div
          data-nonogram-solved-col="true"
          style={{
            marginTop: isLandscape ? '0px' : '10px',
            marginRight: isLandscape ? 'auto' : undefined,
            paddingInline: isLandscape ? '10px' : undefined,
            boxSizing: 'border-box',
            textAlign: 'center',
            minWidth: 0,
            maxWidth: isLandscape ? '204px' : '340px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
          }}
        >
          <div
            aria-hidden="true"
            style={{
              width: '52px',
              height: '2px',
              backgroundColor: '#9B7426',
              marginBottom: '6px',
            }}
          />
          <div
            style={{
              fontFamily: PRINT_TYPOGRAPHY.displayFamily,
              fontSize: '18px',
              fontWeight: 700,
              color: PUZZLE_CSS_TOKENS.ink,
            }}
          >
            {activePuzzle.revealTitle}
          </div>
          <div
            style={{
              fontSize: '13px',
              color: PUZZLE_CSS_TOKENS.graphite,
              marginTop: '2px',
            }}
          >
            {getNonogramMilestoneLine(activePuzzle.id, 100) ?? activePuzzle.flavorNote}
          </div>
          {replayPool.length > 1 && (
            <button
              type="button"
              data-next-puzzle-btn="true"
              onClick={handlePlayBonusNonogram}
              style={{
                marginTop: '8px',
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
                ? `Next Nonogram (#${replayIndex + 2}/${replayPool.length}) →`
                : `Replay #1/${replayPool.length} →`}
            </button>
          )}
        </div>
      )}
    </div>
  );
};
