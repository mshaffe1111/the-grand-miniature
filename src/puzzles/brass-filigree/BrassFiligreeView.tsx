import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PUZZLE_CSS_TOKENS } from '../shared/puzzleThemeVars';
import { useStaleSolvedSelfHeal } from '../shared/useStaleSolvedSelfHeal';
import { resolveSavedBoardIndex, sanitizeBoardTitle, withBoardSaveStamp } from '../shared/saveHygiene';
import { notifyBoardSolved, useBoardSessionBridge } from '../shared/boardSessionBridge';
import {
  getCachedLazyBrassFiligree,
  isCampaignPuzzleId,
  loadLazyBrassFiligree,
  useLazyReplayExtras,
} from '../content/lazyReplayLoader';
import {
  PRINT_PALETTE,
  PRINT_TYPOGRAPHY,
  type PuzzlePageProps,
} from '../../contracts';
import {
  applyFiligreeHint,
  BRASS_FILIGREE_WIT,
  cloneFiligreeSnapshot,
  commitFiligreeStroke,
  computeFiligreeProgressPercent,
  createInitialFiligreeState,
  cycleFiligreeEdge,
  evaluateBrassFiligree,
  getBrassFiligreeSeedPool,
  getFiligreeEdgeValue,
  hydrateFiligreeState,
  makeFiligreeEdgeKey,
  parseFiligreeEdgeKey,
  redoFiligree,
  setFiligreeEdge,
  setFiligreeTool,
  undoFiligree,
  type BrassFiligreeBoard,
  type BrassFiligreeData,
  type BrassFiligreeState,
  type FiligreeEdgeMark,
  type FiligreeEdgeRef,
  type FiligreeOrientation,
  type FiligreeSnapshot,
  type FiligreeTool,
} from './engine';

export const BrassFiligreeView: React.FC<
  PuzzlePageProps<BrassFiligreeData, BrassFiligreeState>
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
  const baseSeedPool = useMemo(() => getBrassFiligreeSeedPool(puzzle), [puzzle]);
  const { extras: lazyBoards, loading: lazyLoading } = useLazyReplayExtras(
    isCampaignPuzzleId(puzzle.id),
    () => getCachedLazyBrassFiligree(),
    () => loadLazyBrassFiligree(),
    `bf-lazy:${puzzle.id}`,
  );
  const seedPool = useMemo(() => {
    if (lazyBoards.length === 0) return baseSeedPool;
    const seen = new Set(baseSeedPool.map((b) => b.id));
    return [...baseSeedPool, ...lazyBoards.filter((b) => !seen.has(b.id))];
  }, [baseSeedPool, lazyBoards]);
  const [state, setState] = useState<BrassFiligreeState>(() => {
    const idx = resolveSavedBoardIndex(seedPool, savedState);
    return hydrateFiligreeState(seedPool[idx] ?? puzzle, savedState, idx);
  });

  const replayIndex = Math.min(
    Math.max(0, state.replayIndex ?? 0),
    Math.max(0, seedPool.length - 1),
  );
  const activePuzzle = seedPool[replayIndex] ?? puzzle;
  const evaluation = useMemo(
    () => evaluateBrassFiligree(state, activePuzzle),
    [activePuzzle, state],
  );
  const isSolvedNow = evaluation.isSolved;

  const [focusedEdge, setFocusedEdge] = useState<FiligreeEdgeRef | null>(null);
  const [hintPulseKey, setHintPulseKey] = useState<string | null>(null);
  const [noticeText, setNoticeText] = useState<string>('');
  const [stageBox, setStageBox] = useState<{ width: number; height: number }>({
    width: 374,
    height: 540,
  });

  const containerRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;
  const activePuzzleRef = useRef(activePuzzle);

  useStaleSolvedSelfHeal({
    externalSolved,
    isSolvedNow,
    healKey: `${puzzle.id}:${replayIndex}`,
    getEnvelope: () => withBoardSaveStamp({ ...stateRef.current, replayIndex }, activePuzzleRef.current.id),
    getProgressPercent: () => computeFiligreeProgressPercent(stateRef.current, activePuzzleRef.current),
    onStateChange,
    paused: lazyLoading && (savedState?.replayIndex ?? 0) >= baseSeedPool.length,
  });
  activePuzzleRef.current = activePuzzle;
  const solvedFiredRef = useRef(isSolvedNow);
  const halfwayFiredRef = useRef(false);
  const startedAtRef = useRef(Date.now());
  const prevSavedStateRef = useRef<BrassFiligreeState | null | undefined>(savedState);
  const timersRef = useRef<number[]>([]);

  const deepHydratedForRef = useRef<string | null>(null);
  useEffect(() => {
    if (lazyLoading || deepHydratedForRef.current === puzzle.id) return;
    deepHydratedForRef.current = puzzle.id;
    if (lazyBoards.length === 0 || !savedState) return;
    const savedIdx = resolveSavedBoardIndex(seedPool, savedState);
    if (savedIdx < baseSeedPool.length) return;
    const nextBoard = seedPool[savedIdx];
    if (!nextBoard || stateRef.current.boardId === nextBoard.id) return;
    const hydrated = hydrateFiligreeState(nextBoard, savedState, savedIdx);
    stateRef.current = hydrated;
    activePuzzleRef.current = nextBoard;
    solvedFiredRef.current = evaluateBrassFiligree(hydrated, nextBoard).isSolved;
    setState(hydrated);
  }, [baseSeedPool.length, lazyBoards.length, lazyLoading, puzzle.id, savedState, seedPool]);
  const lastPointerUpAtRef = useRef<number>(0);

  const dragRef = useRef<{
    active: boolean;
    pointerId: number | null;
    startEdgeKey: string;
    startValue: FiligreeEdgeMark;
    paintValue: FiligreeEdgeMark;
    beforeSnapshot: FiligreeSnapshot | null;
    visitedKeys: Set<string>;
    draggedMultiple: boolean;
  }>({
    active: false,
    pointerId: null,
    startEdgeKey: '',
    startValue: 0,
    paintValue: 1,
    beforeSnapshot: null,
    visitedKeys: new Set(),
    draggedMultiple: false,
  });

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

  // Measure untransformed stage box via ResizeObserver
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const measure = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (w > 0 && h > 0) {
        setStageBox((prev) =>
          prev.width === w && prev.height === h ? prev : { width: w, height: h },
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

  // Re-hydrate when puzzle.id changes
  const hydratedPuzzleIdRef = useRef<string>(puzzle.id);
  useEffect(() => {
    if (hydratedPuzzleIdRef.current === puzzle.id) return;
    hydratedPuzzleIdRef.current = puzzle.id;
    clearTimers();
    const idx = resolveSavedBoardIndex(seedPool, savedState);
    const targetBoard = seedPool[idx] ?? puzzle;
    const next = hydrateFiligreeState(targetBoard, savedState, idx);
    setState(next);
    stateRef.current = next;
    activePuzzleRef.current = targetBoard;
    setFocusedEdge(null);
    setHintPulseKey(null);
    setNoticeText('');
    solvedFiredRef.current = evaluateBrassFiligree(next, targetBoard).isSolved;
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
      stateRef.current.edgesH.some((row) => row.some((v) => v !== 0)) ||
      stateRef.current.edgesV.some((row) => row.some((v) => v !== 0)) ||
      stateRef.current.replayIndex > 0 ||
      stateRef.current.hintsUsed > 0 ||
      solvedFiredRef.current ||
      evaluateBrassFiligree(stateRef.current, activePuzzleRef.current).totalDrawnEdges > 0;
    if (prevSaved != null && savedState == null && hasProgress) {
      clearTimers();
      solvedFiredRef.current = false;
      halfwayFiredRef.current = false;
      setFocusedEdge(null);
      setHintPulseKey(null);
      setNoticeText('');
      startedAtRef.current = Date.now();
      const curIdx = Math.min(Math.max(0, stateRef.current.replayIndex ?? 0), Math.max(0, seedPool.length - 1));
      const curBoard = seedPool[curIdx] ?? activePuzzleRef.current ?? puzzle;
      const fresh = createInitialFiligreeState(curBoard, curIdx);
      stateRef.current = fresh;
      activePuzzleRef.current = curBoard;
      setState(fresh);
    }
  }, [clearTimers, puzzle, savedState, seedPool]);

  // Direct canvas/SVG manipulation — zero OS or bottom keyboard needed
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
    (next: BrassFiligreeState, boardOverride?: BrassFiligreeBoard) => {
      const targetBoard = boardOverride ?? activePuzzleRef.current;
      stateRef.current = next;
      activePuzzleRef.current = targetBoard;
      setState(next);
      onStateChange(
        withBoardSaveStamp(next, targetBoard.id),
        computeFiligreeProgressPercent(next, targetBoard),
      );

      const ev = evaluateBrassFiligree(next, targetBoard);
      if (ev.isSolved) {
        setFocusedEdge(null);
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
            summaryLine: targetBoard.revealToast ?? BRASS_FILIGREE_WIT.winQuip,
          });
        }
      } else {
        solvedFiredRef.current = false;
        if (ev.branchVertices.length > 0) {
          showNotice(BRASS_FILIGREE_WIT.branchQuip, 2400);
        } else if (ev.prematureLoopEdges.size > 0) {
          showNotice(BRASS_FILIGREE_WIT.miniLoopQuip, 2600);
        } else if (ev.overClueCells.length > 0) {
          showNotice(BRASS_FILIGREE_WIT.overClueQuip, 2200);
        } else if (
          !halfwayFiredRef.current &&
          ev.totalClueCount > 0 &&
          ev.satisfiedClueCount >= Math.ceil(ev.totalClueCount / 2)
        ) {
          halfwayFiredRef.current = true;
          showNotice(BRASS_FILIGREE_WIT.halfwayQuip, 2000);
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
        label: `BRASS FILIGREE${boardTag}`,
        text: activePuzzle.revealToast ?? BRASS_FILIGREE_WIT.winQuip,
        counter: `${evaluation.satisfiedClueCount}/${evaluation.totalClueCount}`,
      });
    } else if (evaluation.branchVertices.length > 0) {
      onContextStripChange({
        label: `BRANCH FORK${boardTag}`,
        text: BRASS_FILIGREE_WIT.branchQuip,
        counter: `${evaluation.satisfiedClueCount}/${evaluation.totalClueCount}`,
      });
    } else if (evaluation.prematureLoopEdges.size > 0) {
      onContextStripChange({
        label: `MINI-LOOP${boardTag}`,
        text: BRASS_FILIGREE_WIT.miniLoopQuip,
        counter: `${evaluation.satisfiedClueCount}/${evaluation.totalClueCount}`,
      });
    } else {
      onContextStripChange({
        label: `FILIGREE${boardTag}`,
        text: 'Weave ONE continuous brass loop matching every number (0–3).',
        counter: `${evaluation.satisfiedClueCount}/${evaluation.totalClueCount}`,
      });
    }
  }, [
    activePuzzle.revealToast,
    evaluation.branchVertices.length,
    evaluation.prematureLoopEdges.size,
    evaluation.satisfiedClueCount,
    evaluation.totalClueCount,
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
      setFocusedEdge(null);
      setHintPulseKey(null);
      setNoticeText('');
      startedAtRef.current = Date.now();
      onPlayFoley('page_flip');
      persistState(createInitialFiligreeState(nextBoard, clampedIdx), nextBoard);
    },
    [clearTimers, onPlayFoley, persistState, puzzle, seedPool],
  );

  const handlePlayNextBoard = useCallback(() => {
    if (seedPool.length <= 1) return;
    const curIdx = Math.min(Math.max(0, stateRef.current.replayIndex ?? 0), seedPool.length - 1);
    handleJumpToBoard((curIdx + 1) % seedPool.length);
  }, [handleJumpToBoard, seedPool.length]);

  const filigreeSummaryItems = useMemo(
    () =>
      seedPool.map((b, idx) => ({
        index: idx,
        id: b.id,
        title: sanitizeBoardTitle(b.title) || `Filigree #${idx + 1}`,
        difficulty: b.difficulty,
        solved: idx === replayIndex && isSolvedNow,
      })),
    [isSolvedNow, replayIndex, seedPool],
  );

  useBoardSessionBridge({
    puzzleId: puzzle.id,
    currentIndex: replayIndex,
    items: filigreeSummaryItems,
    isCurrentSolved: isSolvedNow,
    lazyLoading,
    onJumpToBoard: handleJumpToBoard,
  });

  const handleSelectTool = useCallback(
    (tool: FiligreeTool) => {
      if (stateRef.current.tool === tool) return;
      onPlayFoley('ui_click');
      const next = setFiligreeTool(stateRef.current, tool);
      stateRef.current = next;
      setState(next);
      onStateChange(next, computeFiligreeProgressPercent(next, activePuzzleRef.current));
    },
    [onPlayFoley, onStateChange],
  );

  // Register PuzzleEngineHandle
  useEffect(() => {
    registerHandle({
      requestHint() {
        const res = applyFiligreeHint(stateRef.current, activePuzzleRef.current);
        if (res.action === 'already-solved' || !res.edgeKey) return;
        onPlayFoley('hint_rustle');
        setHintPulseKey(res.edgeKey);
        schedule(() => setHintPulseKey(null), 1200);
        showNotice(
          res.action === 'removed-wrong'
            ? 'Hint: Ruled out one misplaced brass wire.'
            : 'Hint: Placed one forced filigree wire.',
          1800,
        );
        persistState(res.state);
      },
      undo() {
        if (stateRef.current.undoStack.length === 0) return;
        onPlayFoley('ui_click');
        persistState(undoFiligree(stateRef.current));
      },
      redo() {
        if (stateRef.current.redoStack.length === 0) return;
        onPlayFoley('ui_click');
        persistState(redoFiligree(stateRef.current));
      },
      reset() {
        clearTimers();
        solvedFiredRef.current = false;
        halfwayFiredRef.current = false;
        setFocusedEdge(null);
        setHintPulseKey(null);
        setNoticeText('');
        startedAtRef.current = Date.now();
        onPlayFoley('page_flip');
        persistState(
          createInitialFiligreeState(activePuzzleRef.current, replayIndex),
          activePuzzleRef.current,
        );
      },
      zoomReset() {
        // Fits natively without zoom
      },
    });
    return () => registerHandle(null);
  }, [clearTimers, onPlayFoley, persistState, registerHandle, replayIndex, schedule, showNotice]);

  // Responsive layout math (Portrait Tight -> Portrait Primary -> Landscape -> PC Desktop)
  const isLandscape = viewportMode === 'landscape';
  const isTight = viewportMode === 'portrait-tight';
  const bezelPadPx = isLandscape ? 8 : isTight ? 10 : 12;
  const svgPadPx = isLandscape ? 16 : 20;
  const landscapeRailW = Math.min(248, Math.max(198, Math.floor(stageBox.width * 0.34)));

  const availBoardW = isLandscape
    ? Math.max(210, stageBox.width - landscapeRailW - bezelPadPx * 2 - 22)
    : Math.max(240, stageBox.width - bezelPadPx * 2 - 12);
  const availBoardH = isLandscape
    ? Math.max(210, stageBox.height - bezelPadPx * 2 - 12)
    : Math.max(230, stageBox.height - (isTight ? 116 : 132) - bezelPadPx * 2);

  const pitchByW = Math.floor((availBoardW - svgPadPx * 2) / activePuzzle.cols);
  const pitchByH = Math.floor((availBoardH - svgPadPx * 2) / activePuzzle.rows);
  const cellPitch = Math.max(36, Math.min(72, Math.min(pitchByW, pitchByH)));

  const svgW = activePuzzle.cols * cellPitch + svgPadPx * 2;
  const svgH = activePuzzle.rows * cellPitch + svgPadPx * 2;

  const pinX = (c: number) => svgPadPx + c * cellPitch;
  const pinY = (r: number) => svgPadPx + r * cellPitch;

  // Map a client point inside the SVG to the nearest edge within Voronoi tolerance
  const resolveEdgeAtClientPoint = useCallback(
    (clientX: number, clientY: number): FiligreeEdgeRef | null => {
      const svg = svgRef.current;
      if (!svg) return null;
      const rect = svg.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      const sx = ((clientX - rect.left) / rect.width) * svgW;
      const sy = ((clientY - rect.top) / rect.height) * svgH;

      const { rows, cols } = activePuzzleRef.current;
      let best: FiligreeEdgeRef | null = null;
      let bestDist = cellPitch * 0.46;

      // Check horizontal edges
      for (let r = 0; r <= rows; r++) {
        const y = svgPadPx + r * cellPitch;
        const dy = Math.abs(sy - y);
        if (dy > bestDist) continue;
        for (let c = 0; c < cols; c++) {
          const mx = svgPadPx + (c + 0.5) * cellPitch;
          const dx = Math.abs(sx - mx);
          if (dx > cellPitch * 0.48) continue;
          const d = Math.hypot(dx * 0.55, dy);
          if (d < bestDist) {
            bestDist = d;
            best = { orientation: 'h', r, c };
          }
        }
      }
      // Check vertical edges
      for (let r = 0; r < rows; r++) {
        const my = svgPadPx + (r + 0.5) * cellPitch;
        const dy = Math.abs(sy - my);
        if (dy > cellPitch * 0.48) continue;
        for (let c = 0; c <= cols; c++) {
          const x = svgPadPx + c * cellPitch;
          const dx = Math.abs(sx - x);
          if (dx > bestDist) continue;
          const d = Math.hypot(dx, dy * 0.55);
          if (d < bestDist) {
            bestDist = d;
            best = { orientation: 'v', r, c };
          }
        }
      }
      return best;
    },
    [cellPitch, svgH, svgPadPx, svgW],
  );

  const playEdgeFoley = useCallback(
    (nextVal: FiligreeEdgeMark, evAfter: ReturnType<typeof evaluateBrassFiligree>) => {
      if (evAfter.branchVertices.length > 0 || evAfter.overClueCells.length > 0) {
        onPlayFoley('error_thud');
      } else if (nextVal === 1) {
        onPlayFoley('brass_wire_snap', { volume: 0.78, pitchRate: 1.04 });
      } else if (nextVal === 2) {
        onPlayFoley('pencil_tap');
      } else {
        onPlayFoley('ui_click');
      }
    },
    [onPlayFoley],
  );

  const handleSingleEdgeCycle = useCallback(
    (orientation: FiligreeOrientation, r: number, c: number, toolOverride?: FiligreeTool) => {
      const board = activePuzzleRef.current;
      const next = cycleFiligreeEdge(stateRef.current, board, orientation, r, c, toolOverride);
      if (next === stateRef.current) return;
      const val = getFiligreeEdgeValue(next, orientation, r, c);
      const evAfter = evaluateBrassFiligree(next, board);
      if (!evAfter.isSolved) playEdgeFoley(val, evAfter);
      persistState(next);
    },
    [persistState, playEdgeFoley],
  );

  const handleEdgePointerDown = useCallback(
    (e: React.PointerEvent<SVGGElement>, orientation: FiligreeOrientation, r: number, c: number) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      e.preventDefault();
      e.stopPropagation();

      const cur = stateRef.current;
      const startVal = getFiligreeEdgeValue(cur, orientation, r, c);
      const paintValue: FiligreeEdgeMark =
        cur.tool === 'cross'
          ? startVal === 2
            ? 0
            : 2
          : startVal === 1
            ? 0
            : 1;

      const key = makeFiligreeEdgeKey(orientation, r, c);
      dragRef.current = {
        active: true,
        pointerId: e.pointerId,
        startEdgeKey: key,
        startValue: startVal,
        paintValue,
        beforeSnapshot: cloneFiligreeSnapshot({ edgesH: cur.edgesH, edgesV: cur.edgesV }),
        visitedKeys: new Set([key]),
        draggedMultiple: false,
      };
      setFocusedEdge({ orientation, r, c });

      try {
        svgRef.current?.setPointerCapture(e.pointerId);
      } catch {
        // Synthetic test pointer without active capture
      }
    },
    [],
  );

  const handleSvgPointerMove = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      const drag = dragRef.current;
      if (!drag.active || (drag.pointerId !== null && e.pointerId !== drag.pointerId)) return;

      const hit = resolveEdgeAtClientPoint(e.clientX, e.clientY);
      if (!hit) return;
      const key = makeFiligreeEdgeKey(hit.orientation, hit.r, hit.c);
      if (drag.visitedKeys.has(key)) return;

      const board = activePuzzleRef.current;
      let working = stateRef.current;

      // On first transition to a 2nd edge, apply paintValue to the starting edge too!
      if (!drag.draggedMultiple) {
        drag.draggedMultiple = true;
        const startRef = parseFiligreeEdgeKey(drag.startEdgeKey);
        if (startRef) {
          working = setFiligreeEdge(
            working,
            board,
            startRef.orientation,
            startRef.r,
            startRef.c,
            drag.paintValue,
            false,
          );
        }
      }

      drag.visitedKeys.add(key);
      working = setFiligreeEdge(working, board, hit.orientation, hit.r, hit.c, drag.paintValue, false);
      if (working !== stateRef.current) {
        stateRef.current = working;
        setState(working);
        onPlayFoley(drag.paintValue === 1 ? 'brass_wire_snap' : 'pencil_tap', {
          volume: 0.78,
          pitchRate: Math.min(1.28, 1.0 + Math.max(0, drag.visitedKeys.size - 1) * 0.04),
        });
      }
    },
    [onPlayFoley, resolveEdgeAtClientPoint],
  );

  const finishPointerDrag = useCallback(
    (e: React.PointerEvent<SVGSVGElement>, cancelled: boolean) => {
      const drag = dragRef.current;
      if (!drag.active || (drag.pointerId !== null && e.pointerId !== drag.pointerId)) return;

      try {
        svgRef.current?.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore if not captured
      }

      const wasMultiple = drag.draggedMultiple;
      const startRef = parseFiligreeEdgeKey(drag.startEdgeKey);
      const beforeSnap = drag.beforeSnapshot;

      dragRef.current = {
        active: false,
        pointerId: null,
        startEdgeKey: '',
        startValue: 0,
        paintValue: 1,
        beforeSnapshot: null,
        visitedKeys: new Set(),
        draggedMultiple: false,
      };
      lastPointerUpAtRef.current = Date.now();

      if (cancelled) {
        if (beforeSnap) {
          const restored: BrassFiligreeState = {
            ...stateRef.current,
            edgesH: beforeSnap.edgesH,
            edgesV: beforeSnap.edgesV,
          };
          stateRef.current = restored;
          setState(restored);
        }
        return;
      }

      if (wasMultiple && beforeSnap) {
        const committed = commitFiligreeStroke(beforeSnap, stateRef.current);
        persistState(committed);
        return;
      }

      if (startRef) {
        handleSingleEdgeCycle(startRef.orientation, startRef.r, startRef.c);
      }
    },
    [handleSingleEdgeCycle, persistState],
  );

  const handleEdgeClickFallback = useCallback(
    (orientation: FiligreeOrientation, r: number, c: number) => {
      // Avoid double-firing immediately after a pointerup gesture on real touch/mouse
      if (Date.now() - lastPointerUpAtRef.current < 320) return;
      setFocusedEdge({ orientation, r, c });
      handleSingleEdgeCycle(orientation, r, c);
    },
    [handleSingleEdgeCycle],
  );

  // Desktop keyboard ergonomics (Arrow + Tab/O orientation toggle + Space/Enter/X/Backspace)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'TEXTAREA' || target.isContentEditable)) return;

      const board = activePuzzleRef.current;
      const cur: FiligreeEdgeRef = focusedEdge ?? { orientation: 'h', r: 0, c: 0 };

      if (
        e.key === 'ArrowUp' ||
        e.key === 'ArrowDown' ||
        e.key === 'ArrowLeft' ||
        e.key === 'ArrowRight'
      ) {
        e.preventDefault();
        const maxR = cur.orientation === 'h' ? board.rows : board.rows - 1;
        const maxC = cur.orientation === 'h' ? board.cols - 1 : board.cols;
        let nr = cur.r;
        let nc = cur.c;
        if (e.key === 'ArrowUp') nr = (nr + maxR) % (maxR + 1);
        if (e.key === 'ArrowDown') nr = (nr + 1) % (maxR + 1);
        if (e.key === 'ArrowLeft') nc = (nc + maxC) % (maxC + 1);
        if (e.key === 'ArrowRight') nc = (nc + 1) % (maxC + 1);
        setFocusedEdge({ orientation: cur.orientation, r: nr, c: nc });
        return;
      }

      if (e.key === 'Tab' || e.key === 'o' || e.key === 'O') {
        e.preventDefault();
        const nextOri: FiligreeOrientation = cur.orientation === 'h' ? 'v' : 'h';
        const nr = Math.min(cur.r, nextOri === 'h' ? board.rows : board.rows - 1);
        const nc = Math.min(cur.c, nextOri === 'h' ? board.cols - 1 : board.cols);
        setFocusedEdge({ orientation: nextOri, r: nr, c: nc });
        return;
      }

      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        setFocusedEdge(cur);
        handleSingleEdgeCycle(cur.orientation, cur.r, cur.c);
        return;
      }

      if (e.key === 'x' || e.key === 'X') {
        e.preventDefault();
        setFocusedEdge(cur);
        handleSingleEdgeCycle(cur.orientation, cur.r, cur.c, 'cross');
        return;
      }

      if (e.key === 'Backspace' || e.key === 'Delete') {
        e.preventDefault();
        setFocusedEdge(cur);
        const cleared = setFiligreeEdge(stateRef.current, board, cur.orientation, cur.r, cur.c, 0, true);
        if (cleared !== stateRef.current) {
          onPlayFoley('ui_click');
          persistState(cleared);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [focusedEdge, handleSingleEdgeCycle, onPlayFoley, persistState]);

  const branchVertexSet = useMemo(
    () => new Set(evaluation.branchVertices.map(([r, c]) => `${r},${c}`)),
    [evaluation.branchVertices],
  );
  const openEndVertexSet = useMemo(
    () => new Set(evaluation.openEndVertices.map(([r, c]) => `${r},${c}`)),
    [evaluation.openEndVertices],
  );

  // Build exact non-overlapping Voronoi diamond polygon for each edge segment
  const buildEdgeDiamondPoints = (orientation: FiligreeOrientation, r: number, c: number): string => {
    const half = cellPitch * 0.5;
    const inset = Math.min(4, cellPitch * 0.08);
    const wing = Math.max(12, half - 3);
    if (orientation === 'h') {
      const x1 = pinX(c) + inset;
      const x2 = pinX(c + 1) - inset;
      const y = pinY(r);
      const mx = (x1 + x2) / 2;
      return `${x1},${y} ${mx},${y - wing} ${x2},${y} ${mx},${y + wing}`;
    }
    const x = pinX(c);
    const y1 = pinY(r) + inset;
    const y2 = pinY(r + 1) - inset;
    const my = (y1 + y2) / 2;
    return `${x},${y1} ${x + wing},${my} ${x},${y2} ${x - wing},${my}`;
  };

  const renderEdge = (orientation: FiligreeOrientation, r: number, c: number) => {
    const key = makeFiligreeEdgeKey(orientation, r, c);
    const val = getFiligreeEdgeValue(state, orientation, r, c);
    const isPremature = evaluation.prematureLoopEdges.has(key);
    const isHinted = hintPulseKey === key;
    const isFocused =
      focusedEdge?.orientation === orientation && focusedEdge.r === r && focusedEdge.c === c;

    const x1 = pinX(c);
    const y1 = pinY(r);
    const x2 = orientation === 'h' ? pinX(c + 1) : x1;
    const y2 = orientation === 'v' ? pinY(r + 1) : y1;
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2;
    const crossHalf = Math.max(4.5, Math.min(7.5, cellPitch * 0.13));

    const wireShadowColor = isPremature
      ? PRINT_PALETTE.vermilion
      : isHinted
        ? PRINT_PALETTE.pressGreen
        : '#2D1E10';
    const wireCoreColor = isPremature
      ? '#F8B9B1'
      : isHinted
        ? '#8CE0B0'
        : isSolvedNow
          ? '#F1C85A'
          : '#D9A73E';

    return (
      <g
        key={key}
        data-filigree-edge={key}
        data-edge-state={val === 1 ? 'wire' : val === 2 ? 'cross' : 'empty'}
        data-premature-loop={isPremature ? 'true' : 'false'}
        role="button"
        tabIndex={0}
        aria-label={`${orientation === 'h' ? 'Horizontal' : 'Vertical'} edge row ${r + 1} col ${c + 1}, ${val === 1 ? 'brass wire' : val === 2 ? 'ruled out' : 'empty'}`}
        style={{ cursor: 'pointer', outline: 'none' }}
        onPointerDown={(e) => handleEdgePointerDown(e, orientation, r, c)}
        onClick={() => handleEdgeClickFallback(orientation, r, c)}
      >
        {/* Non-overlapping Voronoi Diamond Hit Area (maximizes mobile thumb reach with zero corner ambiguity) */}
        <polygon points={buildEdgeDiamondPoints(orientation, r, c)} fill="transparent" />

        {/* Subtle Engraved Groove Track */}
        <line
          x1={x1}
          y1={y1}
          x2={x2}
          y2={y2}
          stroke={isFocused ? PRINT_PALETTE.cobalt : '#D8CCB4'}
          strokeWidth={isFocused ? 3.5 : 1.5}
          strokeDasharray={val === 0 && !isFocused ? '3 4' : undefined}
          strokeLinecap="round"
          pointerEvents="none"
        />

        {/* Drawn Brass Filigree Wire */}
        {val === 1 && (
          <g
            pointerEvents="none"
            style={{
              filter: isSolvedNow
                ? 'drop-shadow(0 0 5px rgba(217, 167, 62, 0.72))'
                : isPremature
                  ? 'drop-shadow(0 0 4px rgba(194, 59, 43, 0.55))'
                  : 'drop-shadow(0 1px 1.5px rgba(45, 30, 16, 0.35))',
            }}
          >
            <line
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke={wireShadowColor}
              strokeWidth={Math.max(5.5, Math.min(7.5, cellPitch * 0.13))}
              strokeLinecap="round"
            />
            <line
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke={wireCoreColor}
              strokeWidth={Math.max(2.6, Math.min(3.8, cellPitch * 0.065))}
              strokeLinecap="round"
            />
            <line
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke={isPremature ? '#FFF0EE' : '#FFF7DA'}
              strokeWidth="1"
              strokeLinecap="round"
              opacity={isSolvedNow ? 0.92 : 0.65}
            />
          </g>
        )}

        {/* Ruled-Out Etched Cross (×) */}
        {val === 2 && (
          <g pointerEvents="none">
            <line
              x1={mx - crossHalf}
              y1={my - crossHalf}
              x2={mx + crossHalf}
              y2={my + crossHalf}
              stroke={isHinted ? PRINT_PALETTE.pressGreen : '#8A5B4B'}
              strokeWidth="2.1"
              strokeLinecap="round"
            />
            <line
              x1={mx + crossHalf}
              y1={my - crossHalf}
              x2={mx - crossHalf}
              y2={my + crossHalf}
              stroke={isHinted ? PRINT_PALETTE.pressGreen : '#8A5B4B'}
              strokeWidth="2.1"
              strokeLinecap="round"
            />
          </g>
        )}

        {/* Keyboard Focus Halo */}
        {isFocused && (
          <circle
            cx={mx}
            cy={my}
            r={Math.max(7, cellPitch * 0.14)}
            fill="none"
            stroke={PRINT_PALETTE.cobalt}
            strokeWidth="2"
            strokeDasharray="3 2"
            pointerEvents="none"
          />
        )}
      </g>
    );
  };

  const statusTone =
    evaluation.branchVertices.length > 0 ||
    evaluation.prematureLoopEdges.size > 0 ||
    evaluation.overClueCells.length > 0
      ? PRINT_PALETTE.vermilion
      : isSolvedNow
        ? PRINT_PALETTE.pressGreen
        : '#5A3E10';

  const footerText =
    noticeText ||
    (isSolvedNow
      ? activePuzzle.revealToast ?? BRASS_FILIGREE_WIT.winQuip
      : `${evaluation.satisfiedClueCount}/${evaluation.totalClueCount} clues matched · ${evaluation.totalDrawnEdges} wires`);

  return (
    <div
      ref={containerRef}
      data-puzzle-view="brass-filigree"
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
        touchAction: 'none',
      }}
    >
      {/* Walnut-and-Brass Collector Bezel & Filigree Lattice */}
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
          style={{
            backgroundColor: '#F6EFE0',
            border: '1px solid #C6A45B',
            boxShadow: 'inset 0 1px 6px rgba(60, 40, 18, 0.14)',
            lineHeight: 0,
          }}
        >
          <svg
            ref={svgRef}
            width={svgW}
            height={svgH}
            viewBox={`0 0 ${svgW} ${svgH}`}
            role="img"
            aria-label={`${activePuzzle.title} ${activePuzzle.rows} by ${activePuzzle.cols} Brass Filigree grid`}
            style={{
              display: 'block',
              touchAction: 'none',
            }}
            onPointerMove={handleSvgPointerMove}
            onPointerUp={(e) => finishPointerDrag(e, false)}
            onPointerCancel={(e) => finishPointerDrag(e, true)}
          >
            {/* Subtle Cotton-Rag Ruled Cell Backgrounds & Clue Numerals */}
            {activePuzzle.clues.map((clueRow, r) =>
              clueRow.map((clue, c) => {
                const status = evaluation.clueStatus[r]?.[c] ?? null;
                const cx = pinX(c) + cellPitch / 2;
                const cy = pinY(r) + cellPitch / 2;
                const cellInset = Math.max(5, cellPitch * 0.12);
                const cellFill =
                  status === 'over'
                    ? 'rgba(194, 59, 43, 0.12)'
                    : status === 'satisfied'
                      ? 'rgba(38, 101, 65, 0.09)'
                      : 'transparent';
                const numColor =
                  status === 'over'
                    ? PRINT_PALETTE.vermilion
                    : status === 'satisfied'
                      ? PRINT_PALETTE.pressGreen
                      : PUZZLE_CSS_TOKENS.ink;

                return (
                  <g
                    key={`cell-${r}-${c}`}
                    data-filigree-cell={`${r},${c}`}
                    data-clue-status={status ?? 'blank'}
                    pointerEvents="none"
                  >
                    {cellFill !== 'transparent' && (
                      <rect
                        x={pinX(c) + cellInset}
                        y={pinY(r) + cellInset}
                        width={cellPitch - cellInset * 2}
                        height={cellPitch - cellInset * 2}
                        rx="3"
                        fill={cellFill}
                      />
                    )}
                    {clue !== null && (
                      <text
                        x={cx}
                        y={cy}
                        textAnchor="middle"
                        dominantBaseline="central"
                        style={{
                          fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                          fontSize: `${Math.max(16, Math.min(26, Math.round(cellPitch * 0.44)))}px`,
                          fontWeight: 800,
                          fill: numColor,
                        }}
                      >
                        {clue}
                      </text>
                    )}
                  </g>
                );
              }),
            )}

            {/* Horizontal Edges */}
            {Array.from({ length: activePuzzle.rows + 1 }, (_, r) =>
              Array.from({ length: activePuzzle.cols }, (_, c) => renderEdge('h', r, c)),
            )}

            {/* Vertical Edges */}
            {Array.from({ length: activePuzzle.rows }, (_, r) =>
              Array.from({ length: activePuzzle.cols + 1 }, (_, c) => renderEdge('v', r, c)),
            )}

            {/* Etched Brass Pin Dots at Every (rows+1) x (cols+1) Lattice Vertex */}
            {Array.from({ length: activePuzzle.rows + 1 }, (_, r) =>
              Array.from({ length: activePuzzle.cols + 1 }, (_, c) => {
                const vx = pinX(c);
                const vy = pinY(r);
                const deg = evaluation.vertexDegrees[r]?.[c] ?? 0;
                const isBranch = branchVertexSet.has(`${r},${c}`);
                const isOpenTip = openEndVertexSet.has(`${r},${c}`);
                const pinR = Math.max(3.6, Math.min(5.2, cellPitch * 0.088));

                const outerFill = isBranch
                  ? PRINT_PALETTE.vermilion
                  : deg === 2
                    ? '#8E6215'
                    : isOpenTip
                      ? PRINT_PALETTE.cobalt
                      : '#4C3620';
                const innerFill = isBranch
                  ? '#FFD9D4'
                  : deg === 2
                    ? '#F7D77E'
                    : isOpenTip
                      ? '#DCEBFA'
                      : '#D9BC7A';

                return (
                  <g
                    key={`pin-${r}-${c}`}
                    data-filigree-pin={`${r},${c}`}
                    data-pin-degree={deg}
                    data-pin-branch={isBranch ? 'true' : 'false'}
                    pointerEvents="none"
                  >
                    {isBranch && (
                      <circle
                        cx={vx}
                        cy={vy}
                        r={pinR + 4.5}
                        fill="rgba(194, 59, 43, 0.22)"
                        stroke={PRINT_PALETTE.vermilion}
                        strokeWidth="1.6"
                      />
                    )}
                    <circle cx={vx} cy={vy} r={pinR} fill={outerFill} />
                    <circle cx={vx - 0.5} cy={vy - 0.5} r={pinR * 0.48} fill={innerFill} />
                  </g>
                );
              }),
            )}
          </svg>
        </div>
      </div>

      {/* Editorial Controls / Right Workbench Rail (Zero Box Soup!) */}
      <div
        style={{
          width: isLandscape ? `${landscapeRailW}px` : `${svgW + bezelPadPx * 2 + 4}px`,
          maxWidth: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: isTight ? '5px' : '8px',
          flexShrink: 0,
        }}
      >
        {/* Board Title Line in Landscape Workbench */}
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
              {activePuzzle.rows}×{activePuzzle.cols} · {activePuzzle.difficulty.toUpperCase()}
            </div>
          </div>
        )}

        {/* Brass Wire | Cross × Segmented Tool Rule (>= 44px tap targets) */}
        <div
          role="group"
          aria-label="Filigree drafting tool"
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
            data-filigree-tool="line"
            aria-pressed={state.tool === 'line'}
            onClick={() => handleSelectTool('line')}
            style={{
              flex: '1 1 0',
              minHeight: '44px',
              padding: '0 10px',
              border: 'none',
              borderBottom:
                state.tool === 'line'
                  ? '3px solid #9D6E1C'
                  : '3px solid transparent',
              backgroundColor: state.tool === 'line' ? '#EFE4CE' : 'transparent',
              color: state.tool === 'line' ? PUZZLE_CSS_TOKENS.ink : PUZZLE_CSS_TOKENS.graphite,
              fontFamily: PRINT_TYPOGRAPHY.uiFamily,
              fontSize: '13px',
              fontWeight: state.tool === 'line' ? 700 : 600,
              cursor: 'pointer',
              whiteSpace: 'nowrap',
            }}
          >
            — Brass Wire
          </button>
          <div
            style={{
              width: '1px',
              height: '24px',
              backgroundColor: PUZZLE_CSS_TOKENS.paperRule,
              flexShrink: 0,
            }}
          />
          <button
            type="button"
            data-filigree-tool="cross"
            aria-pressed={state.tool === 'cross'}
            onClick={() => handleSelectTool('cross')}
            style={{
              flex: '1 1 0',
              minHeight: '44px',
              padding: '0 10px',
              border: 'none',
              borderBottom:
                state.tool === 'cross'
                  ? `3px solid ${PRINT_PALETTE.vermilion}`
                  : '3px solid transparent',
              backgroundColor: state.tool === 'cross' ? '#F6E6E1' : 'transparent',
              color: state.tool === 'cross' ? PUZZLE_CSS_TOKENS.ink : PUZZLE_CSS_TOKENS.graphite,
              fontFamily: PRINT_TYPOGRAPHY.uiFamily,
              fontSize: '13px',
              fontWeight: state.tool === 'cross' ? 700 : 600,
              cursor: 'pointer',
              whiteSpace: 'nowrap',
            }}
          >
            × Cross Out
          </button>
        </div>

        {/* Stationary Notice / Progress Line (Zero Layout Shift) */}
        <div
          aria-live="polite"
          data-filigree-notice="true"
          style={{
            minHeight: '24px',
            width: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            textAlign: 'center',
            fontFamily: PRINT_TYPOGRAPHY.uiFamily,
            fontSize: '12px',
            fontWeight: 700,
            lineHeight: 1.25,
            color: statusTone,
          }}
        >
          {footerText}
        </div>

        {/* Post-Solve Next Board Switcher across all 8 solver-proven boards */}
        {isSolvedNow && seedPool.length > 1 && (
          <button
            type="button"
            data-filigree-next="true"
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
