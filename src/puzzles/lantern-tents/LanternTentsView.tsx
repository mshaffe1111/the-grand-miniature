import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PUZZLE_CSS_TOKENS } from '../shared/puzzleThemeVars';
import { useStaleSolvedSelfHeal } from '../shared/useStaleSolvedSelfHeal';
import { resolveSavedBoardIndex, sanitizeBoardTitle, withBoardSaveStamp } from '../shared/saveHygiene';
import { notifyBoardSolved, useBoardSessionBridge } from '../shared/boardSessionBridge';
import {
  getCachedLazyLanternTents,
  isCampaignPuzzleId,
  loadLazyLanternTents,
  useLazyReplayExtras,
} from '../content/lazyReplayLoader';
import {
  PRINT_PALETTE,
  PRINT_TYPOGRAPHY,
  type PuzzlePageProps,
} from '../../contracts';
import {
  applyLanternTentsHint,
  autoGrassCol,
  autoGrassRow,
  cloneTentSnapshot,
  commitTentStroke,
  computeLanternTentsProgressPercent,
  createInitialLanternTentsState,
  cycleTentCell,
  evaluateLanternTents,
  getLanternTentsSeedPool,
  hydrateLanternTentsState,
  LANTERN_TENTS_WIT,
  redoLanternTents,
  setLanternTentsTool,
  setTentCell,
  tentKey,
  undoLanternTents,
  type LanternTentsBoard,
  type LanternTentsData,
  type LanternTentsState,
  type TentsCellMark,
  type TentsSnapshot,
  type TentsTool,
} from './engine';

/** Custom hand-crafted Miniature Clockwork Pine Tree SVG (ZERO OS emojis!) */
const ClockworkPineSvg: React.FC<{ size: number; unmatched: boolean }> = ({ size, unmatched }) => (
  <svg width={size} height={size} viewBox="0 0 36 36" aria-hidden="true" style={{ display: 'block' }}>
    {/* Subtle meadow shadow */}
    <ellipse cx="18" cy="31.5" rx="8.5" ry="2.2" fill="rgba(45, 34, 20, 0.18)" />
    {/* Dark walnut trunk */}
    <rect x="15.8" y="24.5" width="4.4" height="6.8" rx="1" fill="#5A391E" stroke="#2D1D0F" strokeWidth="1" />
    {/* Lower pine tier */}
    <polygon
      points="18,12 7.5,25.5 28.5,25.5"
      fill={unmatched ? '#8B4A3B' : '#255B3D'}
      stroke="#1A3C29"
      strokeWidth="1.3"
      strokeLinejoin="round"
    />
    {/* Upper pine tier */}
    <polygon
      points="18,6 10.5,18.2 25.5,18.2"
      fill={unmatched ? '#A85745' : '#357852'}
      stroke="#1A3C29"
      strokeWidth="1.3"
      strokeLinejoin="round"
    />
    {/* Antique-brass crown finial */}
    <circle cx="18" cy="5.5" r="2.1" fill="#E3B94E" stroke="#6E4B11" strokeWidth="1" />
  </svg>
);

/** Custom hand-crafted Glowing Brass-Lantern Canvas Tent SVG (ZERO OS emojis!) */
const BrassLanternTentSvg: React.FC<{
  size: number;
  error: boolean;
  solved: boolean;
}> = ({ size, error, solved }) => (
  <svg width={size} height={size} viewBox="0 0 36 36" aria-hidden="true" style={{ display: 'block' }}>
    {/* Soft lantern ground glow */}
    <ellipse
      cx="18"
      cy="29.5"
      rx="11.5"
      ry="3"
      fill={
        error
          ? 'rgba(194, 59, 43, 0.28)'
          : solved
            ? 'rgba(229, 182, 71, 0.45)'
            : 'rgba(212, 154, 42, 0.28)'
      }
    />
    {/* Brass pole finial */}
    <line x1="18" y1="5.2" x2="18" y2="9" stroke="#7A5216" strokeWidth="1.8" strokeLinecap="round" />
    <circle cx="18" cy="5" r="1.8" fill="#E9C25B" stroke="#69450E" strokeWidth="0.9" />
    {/* Guy-rope lines */}
    <line x1="9" y1="28" x2="5.5" y2="29.5" stroke="#6E5434" strokeWidth="1.1" strokeLinecap="round" />
    <line x1="27" y1="28" x2="30.5" y2="29.5" stroke="#6E5434" strokeWidth="1.1" strokeLinecap="round" />
    {/* Left & right pitched canvas walls */}
    <polygon
      points="18,8.5 6.8,28.5 29.2,28.5"
      fill={error ? '#F9CEC7' : solved ? '#F7DF92' : '#EED18B'}
      stroke={error ? PRINT_PALETTE.vermilion : '#3D2A14'}
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
    {/* Shaded right canvas flank for 2.5D print depth */}
    <polygon
      points="18,8.5 29.2,28.5 21.5,28.5"
      fill={error ? 'rgba(194, 59, 43, 0.22)' : 'rgba(128, 86, 24, 0.24)'}
    />
    {/* Open glowing lantern doorway */}
    <polygon
      points="18,16.5 13.8,28.5 22.2,28.5"
      fill={error ? '#C23B2B' : '#3C2711'}
    />
    {/* Warm glowing miniature lantern flame inside doorway */}
    <ellipse
      cx="18"
      cy="24.2"
      rx="2.3"
      ry="3.1"
      fill={error ? '#FFD4CC' : '#FFD966'}
    />
  </svg>
);

export const LanternTentsView: React.FC<
  PuzzlePageProps<LanternTentsData, LanternTentsState>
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
  const baseSeedPool = useMemo(() => getLanternTentsSeedPool(puzzle), [puzzle]);
  const { extras: lazyBoards, loading: lazyLoading } = useLazyReplayExtras(
    isCampaignPuzzleId(puzzle.id),
    () => getCachedLazyLanternTents(),
    () => loadLazyLanternTents(),
    `lt-lazy:${puzzle.id}`,
  );
  const seedPool = useMemo(() => {
    if (lazyBoards.length === 0) return baseSeedPool;
    const seen = new Set(baseSeedPool.map((b) => b.id));
    return [...baseSeedPool, ...lazyBoards.filter((b) => !seen.has(b.id))];
  }, [baseSeedPool, lazyBoards]);
  const [state, setState] = useState<LanternTentsState>(() => {
    const idx = resolveSavedBoardIndex(seedPool, savedState);
    return hydrateLanternTentsState(seedPool[idx] ?? puzzle, savedState, idx);
  });

  const replayIndex = Math.min(
    Math.max(0, state.replayIndex ?? 0),
    Math.max(0, seedPool.length - 1),
  );
  const activePuzzle = seedPool[replayIndex] ?? puzzle;
  const evaluation = useMemo(
    () => evaluateLanternTents(state, activePuzzle),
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
  const gridRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;
  const activePuzzleRef = useRef(activePuzzle);

  useStaleSolvedSelfHeal({
    externalSolved,
    isSolvedNow,
    healKey: `${puzzle.id}:${replayIndex}`,
    getEnvelope: () => withBoardSaveStamp({ ...stateRef.current, replayIndex }, activePuzzleRef.current.id),
    getProgressPercent: () =>
      computeLanternTentsProgressPercent(stateRef.current, activePuzzleRef.current),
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
    const hydrated = hydrateLanternTentsState(nextBoard, savedState, savedIdx);
    stateRef.current = hydrated;
    activePuzzleRef.current = nextBoard;
    solvedFiredRef.current = evaluateLanternTents(hydrated, nextBoard).isSolved;
    setState(hydrated);
  }, [baseSeedPool.length, lazyBoards.length, lazyLoading, puzzle.id, savedState, seedPool]);
  const halfwayFiredRef = useRef(false);
  const startedAtRef = useRef(Date.now());
  const prevSavedStateRef = useRef<LanternTentsState | null | undefined>(savedState);
  const timersRef = useRef<number[]>([]);
  const lastPointerUpAtRef = useRef<number>(0);

  const dragRef = useRef<{
    active: boolean;
    pointerId: number | null;
    startKey: string;
    paintValue: TentsCellMark;
    beforeSnapshot: TentsSnapshot | null;
    visitedKeys: Set<string>;
    draggedMultiple: boolean;
  }>({
    active: false,
    pointerId: null,
    startKey: '',
    paintValue: 2,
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

  // Measure untransformed stage size via ResizeObserver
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
    const next = hydrateLanternTentsState(targetBoard, savedState, idx);
    setState(next);
    stateRef.current = next;
    activePuzzleRef.current = targetBoard;
    setFocusedCell(null);
    setHintPulseKey(null);
    setNoticeText('');
    solvedFiredRef.current = evaluateLanternTents(next, targetBoard).isSolved;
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
      evaluateLanternTents(stateRef.current, activePuzzleRef.current).placedTents.length > 0;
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
      const fresh = createInitialLanternTentsState(curBoard, curIdx);
      stateRef.current = fresh;
      activePuzzleRef.current = curBoard;
      setState(fresh);
    }
  }, [clearTimers, puzzle, savedState, seedPool]);

  // Direct grid manipulation — zero OS keyboard popup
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
    (next: LanternTentsState, boardOverride?: LanternTentsBoard) => {
      const targetBoard = boardOverride ?? activePuzzleRef.current;
      stateRef.current = next;
      activePuzzleRef.current = targetBoard;
      setState(next);
      onStateChange(
        withBoardSaveStamp(next, targetBoard.id),
        computeLanternTentsProgressPercent(next, targetBoard),
      );

      const ev = evaluateLanternTents(next, targetBoard);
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
            summaryLine: targetBoard.revealToast ?? LANTERN_TENTS_WIT.winQuip,
          });
        }
      } else {
        solvedFiredRef.current = false;
        const hasOvershoot =
          ev.rowStatus.includes('over') || ev.colStatus.includes('over');
        if (ev.collidingTentKeys.size > 0) {
          showNotice(LANTERN_TENTS_WIT.collisionQuip, 2400);
        } else if (hasOvershoot) {
          showNotice(LANTERN_TENTS_WIT.overshootQuip, 2200);
        } else if (ev.orphanTentKeys.size > 0) {
          showNotice(LANTERN_TENTS_WIT.orphanQuip, 2200);
        } else if (ev.allLanesSatisfied && !ev.matching.isPerfectBijection) {
          showNotice(LANTERN_TENTS_WIT.bijectionQuip, 2400);
        } else if (
          !halfwayFiredRef.current &&
          ev.placedTents.length >= Math.ceil(targetBoard.trees.length / 2)
        ) {
          halfwayFiredRef.current = true;
          showNotice(LANTERN_TENTS_WIT.halfwayQuip, 2200);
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
    const hasOvershoot =
      evaluation.rowStatus.includes('over') || evaluation.colStatus.includes('over');
    if (isSolvedNow) {
      onContextStripChange({
        label: `LANTERN TENTS${boardTag}`,
        text: activePuzzle.revealToast ?? LANTERN_TENTS_WIT.winQuip,
        counter: `${evaluation.placedTents.length}/${activePuzzle.trees.length}`,
      });
    } else if (evaluation.collidingTentKeys.size > 0) {
      onContextStripChange({
        label: `CROWDED CAMP${boardTag}`,
        text: LANTERN_TENTS_WIT.collisionQuip,
        counter: `${evaluation.placedTents.length}/${activePuzzle.trees.length}`,
      });
    } else if (hasOvershoot) {
      onContextStripChange({
        label: `OVER TALLY${boardTag}`,
        text: LANTERN_TENTS_WIT.overshootQuip,
        counter: `${evaluation.placedTents.length}/${activePuzzle.trees.length}`,
      });
    } else {
      onContextStripChange({
        label: `LANTERN TENTS${boardTag}`,
        text: 'Pitch 1 brass tent beside each tree—no tents touching, even diagonally.',
        counter: `${evaluation.placedTents.length}/${activePuzzle.trees.length}`,
      });
    }
  }, [
    activePuzzle.revealToast,
    activePuzzle.trees.length,
    evaluation.collidingTentKeys.size,
    evaluation.colStatus,
    evaluation.placedTents.length,
    evaluation.rowStatus,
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
      persistState(createInitialLanternTentsState(nextBoard, clampedIdx), nextBoard);
    },
    [clearTimers, onPlayFoley, persistState, puzzle, seedPool],
  );

  const handlePlayNextBoard = useCallback(() => {
    if (seedPool.length <= 1) return;
    const curIdx = Math.min(Math.max(0, stateRef.current.replayIndex ?? 0), seedPool.length - 1);
    handleJumpToBoard((curIdx + 1) % seedPool.length);
  }, [handleJumpToBoard, seedPool.length]);

  const tentsSummaryItems = useMemo(
    () =>
      seedPool.map((b, idx) => ({
        index: idx,
        id: b.id,
        title: sanitizeBoardTitle(b.title) || `Tents #${idx + 1}`,
        difficulty: b.difficulty,
        solved: idx === replayIndex && isSolvedNow,
      })),
    [isSolvedNow, replayIndex, seedPool],
  );

  useBoardSessionBridge({
    puzzleId: puzzle.id,
    currentIndex: replayIndex,
    items: tentsSummaryItems,
    isCurrentSolved: isSolvedNow,
    lazyLoading,
    onJumpToBoard: handleJumpToBoard,
  });

  const handleSelectTool = useCallback(
    (tool: TentsTool) => {
      if (stateRef.current.tool === tool) return;
      onPlayFoley('ui_click');
      const next = setLanternTentsTool(stateRef.current, tool);
      stateRef.current = next;
      setState(next);
      onStateChange(next, computeLanternTentsProgressPercent(next, activePuzzleRef.current));
    },
    [onPlayFoley, onStateChange],
  );

  // Register PuzzleEngineHandle
  useEffect(() => {
    registerHandle({
      requestHint() {
        const res = applyLanternTentsHint(stateRef.current, activePuzzleRef.current);
        if (res.action === 'already-solved' || !res.cell) return;
        onPlayFoley('hint_rustle');
        setHintPulseKey(tentKey(res.cell.r, res.cell.c));
        schedule(() => setHintPulseKey(null), 1200);
        showNotice(
          res.action === 'removed-wrong'
            ? 'Hint: Cleared one misplaced tent to grass.'
            : 'Hint: Pitched one forced brass lantern tent.',
          1800,
        );
        persistState(res.state);
      },
      undo() {
        if (stateRef.current.undoStack.length === 0) return;
        onPlayFoley('ui_click');
        persistState(undoLanternTents(stateRef.current));
      },
      redo() {
        if (stateRef.current.redoStack.length === 0) return;
        onPlayFoley('ui_click');
        persistState(redoLanternTents(stateRef.current));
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
          createInitialLanternTentsState(activePuzzleRef.current, replayIndex),
          activePuzzleRef.current,
        );
      },
      zoomReset() {
        // Fits natively without zoom
      },
    });
    return () => registerHandle(null);
  }, [clearTimers, onPlayFoley, persistState, registerHandle, replayIndex, schedule, showNotice]);

  // Responsive layout math (Portrait Tight 360x660 -> Portrait 390x844 -> Landscape 844x390 -> Desktop)
  const isLandscape = viewportMode === 'landscape';
  const isTight = viewportMode === 'portrait-tight';
  const bezelPadPx = isLandscape ? 6 : isTight ? 7 : 10;
  const headerPx = isLandscape ? 26 : 28;
  const landscapeRailW = Math.min(248, Math.max(200, Math.floor(stageBox.width * 0.35)));

  const availW = isLandscape
    ? Math.max(220, stageBox.width - landscapeRailW - bezelPadPx * 2 - 22)
    : Math.max(260, stageBox.width - bezelPadPx * 2 - 12);
  const availH = isLandscape
    ? Math.max(220, stageBox.height - bezelPadPx * 2 - 10)
    : Math.max(240, stageBox.height - (isTight ? 116 : 132) - bezelPadPx * 2);

  const cellByW = Math.floor((availW - headerPx) / activePuzzle.cols);
  const cellByH = Math.floor((availH - headerPx) / activePuzzle.rows);
  const minCell =
    activePuzzle.rows >= 7 || activePuzzle.cols >= 7
      ? isLandscape
        ? 32
        : 38
      : isLandscape
        ? 36
        : 44;
  const cellPx = Math.max(minCell, Math.min(64, Math.min(cellByW, cellByH)));

  const gridPxW = headerPx + cellPx * activePuzzle.cols;
  const gridPxH = headerPx + cellPx * activePuzzle.rows;

  const playCellFoley = useCallback(
    (nextVal: TentsCellMark, evAfter: ReturnType<typeof evaluateLanternTents>) => {
      if (
        evAfter.collidingTentKeys.size > 0 ||
        evAfter.orphanTentKeys.size > 0 ||
        evAfter.rowStatus.includes('over') ||
        evAfter.colStatus.includes('over')
      ) {
        onPlayFoley('error_thud', { volume: 0.65 });
      } else if (nextVal === 1) {
        const lineSatisfied =
          evAfter.rowStatus.includes('satisfied') || evAfter.colStatus.includes('satisfied');
        onPlayFoley(
          'glass_lantern_chime',
          lineSatisfied ? { volume: 0.88, pitchRate: 1.08 } : { volume: 0.8, pitchRate: 1.04 },
        );
      } else if (nextVal === 2) {
        onPlayFoley('pencil_tap');
      } else {
        onPlayFoley('ui_click');
      }
    },
    [onPlayFoley],
  );

  const handleSingleCellCycle = useCallback(
    (r: number, c: number, toolOverride?: TentsTool) => {
      const board = activePuzzleRef.current;
      const next = cycleTentCell(stateRef.current, board, r, c, toolOverride);
      if (next === stateRef.current) return;
      const val = next.marks[r][c];
      const evAfter = evaluateLanternTents(next, board);
      if (!evAfter.isSolved) playCellFoley(val, evAfter);
      persistState(next);
    },
    [persistState, playCellFoley],
  );

  const resolveCellAtClientPoint = useCallback(
    (clientX: number, clientY: number): { r: number; c: number } | null => {
      const el = gridRef.current;
      if (!el) return null;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      const sx = ((clientX - rect.left) / rect.width) * gridPxW - headerPx;
      const sy = ((clientY - rect.top) / rect.height) * gridPxH - headerPx;
      const c = Math.floor(sx / cellPx);
      const r = Math.floor(sy / cellPx);
      const board = activePuzzleRef.current;
      if (r < 0 || r >= board.rows || c < 0 || c >= board.cols) return null;
      return { r, c };
    },
    [cellPx, gridPxH, gridPxW, headerPx],
  );

  const handleCellPointerDown = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>, r: number, c: number) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      if (evaluation.treeSet.has(tentKey(r, c))) return;
      e.preventDefault();

      const cur = stateRef.current;
      const startVal = cur.marks[r][c];
      // Dragging always sweeps grass (×) — or clears grass when starting on grass!
      const paintValue: TentsCellMark = startVal === 2 ? 0 : 2;

      dragRef.current = {
        active: true,
        pointerId: e.pointerId,
        startKey: tentKey(r, c),
        paintValue,
        beforeSnapshot: cloneTentSnapshot(cur.marks),
        visitedKeys: new Set([tentKey(r, c)]),
        draggedMultiple: false,
      };
      setFocusedCell({ r, c });

      try {
        gridRef.current?.setPointerCapture(e.pointerId);
      } catch {
        // Synthetic JSDOM pointer events
      }
    },
    [evaluation.treeSet],
  );

  const handleGridPointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const drag = dragRef.current;
      if (!drag.active || (drag.pointerId !== null && e.pointerId !== drag.pointerId)) return;

      const hit = resolveCellAtClientPoint(e.clientX, e.clientY);
      if (!hit) return;
      const k = tentKey(hit.r, hit.c);
      if (drag.visitedKeys.has(k)) return;

      const board = activePuzzleRef.current;
      let working = stateRef.current;

      // Apply drag-paint to starting cell once drag crosses into a 2nd cell
      if (!drag.draggedMultiple) {
        drag.draggedMultiple = true;
        const [sr, sc] = drag.startKey.split(',').map(Number);
        if (working.marks[sr]?.[sc] !== 1) {
          working = setTentCell(working, board, sr, sc, drag.paintValue, false);
        }
      }

      drag.visitedKeys.add(k);
      // Do not overwrite already pitched tents while sweeping grass across a row
      if (working.marks[hit.r]?.[hit.c] !== 1) {
        working = setTentCell(working, board, hit.r, hit.c, drag.paintValue, false);
      }
      if (working !== stateRef.current) {
        stateRef.current = working;
        setState(working);
        onPlayFoley('pencil_tap', {
          pitchRate: Math.min(1.28, 0.96 + drag.visitedKeys.size * 0.03),
        });
      }
    },
    [onPlayFoley, resolveCellAtClientPoint],
  );

  const finishGridPointer = useCallback(
    (e: React.PointerEvent<HTMLDivElement>, cancelled: boolean) => {
      const drag = dragRef.current;
      if (!drag.active || (drag.pointerId !== null && e.pointerId !== drag.pointerId)) return;

      try {
        gridRef.current?.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore if uncaptured
      }

      const wasMultiple = drag.draggedMultiple;
      const startKey = drag.startKey;
      const beforeSnap = drag.beforeSnapshot;

      dragRef.current = {
        active: false,
        pointerId: null,
        startKey: '',
        paintValue: 2,
        beforeSnapshot: null,
        visitedKeys: new Set(),
        draggedMultiple: false,
      };
      lastPointerUpAtRef.current = Date.now();

      if (cancelled) {
        if (beforeSnap) {
          const restored: LanternTentsState = { ...stateRef.current, marks: beforeSnap.marks };
          stateRef.current = restored;
          setState(restored);
        }
        return;
      }

      if (wasMultiple && beforeSnap) {
        const committed = commitTentStroke(beforeSnap, stateRef.current);
        persistState(committed);
        return;
      }

      const [sr, sc] = startKey.split(',').map(Number);
      if (Number.isInteger(sr) && Number.isInteger(sc)) {
        handleSingleCellCycle(sr, sc);
      }
    },
    [handleSingleCellCycle, persistState],
  );

  const handleCellClickFallback = useCallback(
    (r: number, c: number) => {
      if (Date.now() - lastPointerUpAtRef.current < 320) return;
      setFocusedCell({ r, c });
      handleSingleCellCycle(r, c);
    },
    [handleSingleCellCycle],
  );

  // Desktop keyboard ergonomics (Arrow*, Space/Enter, X grass, G tool toggle, Backspace; defaultPrevented safe!)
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
        if (e.key === 'ArrowUp') nr = (nr + board.rows - 1) % board.rows;
        if (e.key === 'ArrowDown') nr = (nr + 1) % board.rows;
        if (e.key === 'ArrowLeft') nc = (nc + board.cols - 1) % board.cols;
        if (e.key === 'ArrowRight') nc = (nc + 1) % board.cols;
        setFocusedCell({ r: nr, c: nc });
        return;
      }

      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        setFocusedCell(cur);
        handleSingleCellCycle(cur.r, cur.c);
        return;
      }

      if (e.key === 'x' || e.key === 'X') {
        e.preventDefault();
        setFocusedCell(cur);
        handleSingleCellCycle(cur.r, cur.c, 'grass');
        return;
      }

      if (e.key === 'g' || e.key === 'G') {
        e.preventDefault();
        handleSelectTool(stateRef.current.tool === 'grass' ? 'tent' : 'grass');
        return;
      }

      if (e.key === 'Backspace' || e.key === 'Delete') {
        e.preventDefault();
        setFocusedCell(cur);
        const cleared = setTentCell(stateRef.current, board, cur.r, cur.c, 0, true);
        if (cleared !== stateRef.current) {
          onPlayFoley('ui_click');
          persistState(cleared);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [focusedCell, handleSelectTool, handleSingleCellCycle, onPlayFoley, persistState]);

  const hasOvershoot =
    evaluation.rowStatus.includes('over') || evaluation.colStatus.includes('over');
  const statusColor =
    evaluation.collidingTentKeys.size > 0 ||
    hasOvershoot ||
    evaluation.orphanTentKeys.size > 0 ||
    (evaluation.allLanesSatisfied && !evaluation.matching.isPerfectBijection)
      ? PRINT_PALETTE.vermilion
      : isSolvedNow
        ? PRINT_PALETTE.pressGreen
        : '#5A3E10';

  const footerText =
    noticeText ||
    (isSolvedNow
      ? activePuzzle.revealToast ?? LANTERN_TENTS_WIT.winQuip
      : `${evaluation.placedTents.length}/${activePuzzle.trees.length} tents · tap a green tally to Auto-Grass`);

  const tallyBg = (st: 'under' | 'satisfied' | 'over') =>
    st === 'over' ? '#FBE3DF' : st === 'satisfied' ? '#E3F2E8' : '#322417';
  const tallyColor = (st: 'under' | 'satisfied' | 'over') =>
    st === 'over'
      ? PRINT_PALETTE.vermilion
      : st === 'satisfied'
        ? PRINT_PALETTE.pressGreen
        : '#FAF3E2';

  return (
    <div
      ref={containerRef}
      data-puzzle-view="lantern-tents"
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
          ref={gridRef}
          role="grid"
          aria-label={`${activePuzzle.title} ${activePuzzle.rows} by ${activePuzzle.cols} Lantern Tents meadow`}
          onPointerMove={handleGridPointerMove}
          onPointerUp={(e) => finishGridPointer(e, false)}
          onPointerCancel={(e) => finishGridPointer(e, true)}
          style={{
            width: `${gridPxW}px`,
            height: `${gridPxH}px`,
            display: 'grid',
            gridTemplateColumns: `${headerPx}px repeat(${activePuzzle.cols}, ${cellPx}px)`,
            gridTemplateRows: `${headerPx}px repeat(${activePuzzle.rows}, ${cellPx}px)`,
            border: '1px solid #B58E43',
            backgroundColor: '#2B1F14',
            touchAction: 'none',
          }}
        >
          {/* Top-Left Etched Brass Corner Emblem */}
          <div
            aria-hidden="true"
            style={{
              width: `${headerPx}px`,
              height: `${headerPx}px`,
              backgroundColor: '#2A1E13',
              borderRight: '1px solid #7C5C27',
              borderBottom: '1px solid #7C5C27',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxSizing: 'border-box',
            }}
          >
            <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
              <polygon points="8,2 14,8 8,14 2,8" fill="#C9A045" />
              <circle cx="8" cy="8" r="2.2" fill="#2A1E13" />
            </svg>
          </div>

          {/* Column Tally Headers (clickable Auto-Grass when satisfied!) */}
          {activePuzzle.colClues.map((clue, c) => {
            const st = evaluation.colStatus[c];
            return (
              <button
                key={`col-clue-${c}`}
                type="button"
                data-col-tally={c}
                data-tally-status={st}
                title={st === 'satisfied' ? 'Tap to Auto-Grass remaining cells in column' : undefined}
                aria-label={`Column ${c + 1} tally ${clue}, ${st}`}
                onClick={() => {
                  if (st === 'satisfied') {
                    const next = autoGrassCol(stateRef.current, activePuzzleRef.current, c);
                    if (next !== stateRef.current) {
                      onPlayFoley('pencil_tap');
                      persistState(next);
                    }
                  }
                }}
                style={{
                  width: `${cellPx}px`,
                  height: `${headerPx}px`,
                  padding: 0,
                  margin: 0,
                  border: 'none',
                  borderBottom: '1px solid #7C5C27',
                  borderLeft: '0.5px solid #5D4420',
                  backgroundColor: tallyBg(st),
                  color: tallyColor(st),
                  fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                  fontSize: '14px',
                  fontWeight: 800,
                  fontVariantNumeric: 'tabular-nums',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: st === 'satisfied' ? 'pointer' : 'default',
                  boxSizing: 'border-box',
                }}
              >
                {clue}
              </button>
            );
          })}

          {/* Rows: Row Tally Header + Meadow Cells */}
          {Array.from({ length: activePuzzle.rows }, (_, r) => {
            const rowSt = evaluation.rowStatus[r];
            return (
              <React.Fragment key={`row-${r}`}>
                <button
                  type="button"
                  data-row-tally={r}
                  data-tally-status={rowSt}
                  title={
                    rowSt === 'satisfied' ? 'Tap to Auto-Grass remaining cells in row' : undefined
                  }
                  aria-label={`Row ${r + 1} tally ${activePuzzle.rowClues[r]}, ${rowSt}`}
                  onClick={() => {
                    if (rowSt === 'satisfied') {
                      const next = autoGrassRow(stateRef.current, activePuzzleRef.current, r);
                      if (next !== stateRef.current) {
                        onPlayFoley('pencil_tap');
                        persistState(next);
                      }
                    }
                  }}
                  style={{
                    width: `${headerPx}px`,
                    height: `${cellPx}px`,
                    padding: 0,
                    margin: 0,
                    border: 'none',
                    borderRight: '1px solid #7C5C27',
                    borderTop: '0.5px solid #5D4420',
                    backgroundColor: tallyBg(rowSt),
                    color: tallyColor(rowSt),
                    fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                    fontSize: '14px',
                    fontWeight: 800,
                    fontVariantNumeric: 'tabular-nums',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: rowSt === 'satisfied' ? 'pointer' : 'default',
                    boxSizing: 'border-box',
                  }}
                >
                  {activePuzzle.rowClues[r]}
                </button>

                {Array.from({ length: activePuzzle.cols }, (_, c) => {
                  const key = tentKey(r, c);
                  const isTree = evaluation.treeSet.has(key);
                  const mark = state.marks[r]?.[c] ?? 0;
                  const isColliding = evaluation.collidingTentKeys.has(key);
                  const isOrphan = evaluation.orphanTentKeys.has(key);
                  const isUnmatchedTree =
                    evaluation.allLanesSatisfied &&
                    !evaluation.matching.isPerfectBijection &&
                    evaluation.matching.unmatchedTreeKeys.has(key);
                  const isUnmatchedTent =
                    evaluation.allLanesSatisfied &&
                    !evaluation.matching.isPerfectBijection &&
                    evaluation.matching.unmatchedTentKeys.has(key);
                  const hasTentError = isColliding || isOrphan || isUnmatchedTent;
                  const isFocused = focusedCell?.r === r && focusedCell?.c === c;
                  const isHinted = hintPulseKey === key;

                  const bg = isHinted
                    ? '#DCF0E3'
                    : hasTentError
                      ? '#FDE5E1'
                      : isTree
                        ? '#EDE6D4'
                        : mark === 2
                          ? '#E5EFE3'
                          : mark === 1 && isSolvedNow
                            ? '#FAF0CE'
                            : '#F7F2E4';

                  const artSize = Math.max(26, Math.round(cellPx * 0.78));

                  return (
                    <button
                      key={key}
                      type="button"
                      data-tent-cell={key}
                      data-cell-kind={isTree ? 'tree' : 'meadow'}
                      data-cell-mark={isTree ? 'tree' : mark === 1 ? 'tent' : mark === 2 ? 'grass' : 'empty'}
                      data-tent-error={hasTentError ? 'true' : 'false'}
                      aria-label={`Row ${r + 1} column ${c + 1}, ${
                        isTree
                          ? 'clockwork pine tree'
                          : mark === 1
                            ? 'brass lantern tent'
                            : mark === 2
                              ? 'grass mark'
                              : 'open meadow'
                      }`}
                      onPointerDown={(e) => handleCellPointerDown(e, r, c)}
                      onClick={() => !isTree && handleCellClickFallback(r, c)}
                      style={{
                        width: `${cellPx}px`,
                        height: `${cellPx}px`,
                        padding: 0,
                        margin: 0,
                        boxSizing: 'border-box',
                        border: isFocused
                          ? `2px solid ${PRINT_PALETTE.cobalt}`
                          : '0.5px solid #C9BCA0',
                        backgroundColor: bg,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: isTree ? 'default' : 'pointer',
                        outline: 'none',
                        touchAction: 'none',
                      }}
                    >
                      {isTree ? (
                        <ClockworkPineSvg size={artSize} unmatched={isUnmatchedTree} />
                      ) : mark === 1 ? (
                        <BrassLanternTentSvg
                          size={artSize}
                          error={hasTentError}
                          solved={isSolvedNow}
                        />
                      ) : mark === 2 ? (
                        <svg
                          width={Math.round(cellPx * 0.42)}
                          height={Math.round(cellPx * 0.42)}
                          viewBox="0 0 20 20"
                          aria-hidden="true"
                          style={{ display: 'block' }}
                        >
                          <path
                            d="M 5 14 C 5 10, 4 7, 3 5 M 10 14 L 10 4 M 15 14 C 15 10, 16 7, 17 5"
                            fill="none"
                            stroke="#567C5E"
                            strokeWidth="2"
                            strokeLinecap="round"
                          />
                          <line
                            x1="4"
                            y1="15"
                            x2="16"
                            y2="15"
                            stroke="#7E9F84"
                            strokeWidth="1.5"
                            strokeLinecap="round"
                          />
                        </svg>
                      ) : null}
                    </button>
                  );
                })}
              </React.Fragment>
            );
          })}
        </div>
      </div>

      {/* Editorial Controls / Right Workbench Rail (Zero Box Soup, Zero OS Emoji!) */}
      <div
        style={{
          width: isLandscape ? `${landscapeRailW}px` : `${gridPxW + bezelPadPx * 2 + 4}px`,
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
              {activePuzzle.rows}×{activePuzzle.cols} · {activePuzzle.difficulty.toUpperCase()}
            </div>
          </div>
        )}

        {/* Tent | Grass × Hairline Tool Switch (>= 44px tap targets, Custom SVG Tent Icon!) */}
        <div
          role="group"
          aria-label="Lantern Tents drafting tool"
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
            data-tents-tool="tent"
            aria-pressed={state.tool === 'tent'}
            onClick={() => handleSelectTool('tent')}
            style={{
              flex: '1 1 0',
              minHeight: '44px',
              padding: '0 10px',
              border: 'none',
              borderBottom:
                state.tool === 'tent' ? '3px solid #9D6E1C' : '3px solid transparent',
              backgroundColor: state.tool === 'tent' ? '#EFE4CE' : 'transparent',
              color: state.tool === 'tent' ? PUZZLE_CSS_TOKENS.ink : PUZZLE_CSS_TOKENS.graphite,
              fontFamily: PRINT_TYPOGRAPHY.uiFamily,
              fontSize: '13px',
              fontWeight: state.tool === 'tent' ? 700 : 600,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px',
              cursor: 'pointer',
              whiteSpace: 'nowrap',
            }}
          >
            <BrassLanternTentSvg size={18} error={false} solved={false} />
            <span>Pitch Tent</span>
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
            data-tents-tool="grass"
            aria-pressed={state.tool === 'grass'}
            onClick={() => handleSelectTool('grass')}
            style={{
              flex: '1 1 0',
              minHeight: '44px',
              padding: '0 10px',
              border: 'none',
              borderBottom:
                state.tool === 'grass'
                  ? `3px solid ${PRINT_PALETTE.pressGreen}`
                  : '3px solid transparent',
              backgroundColor: state.tool === 'grass' ? '#E4EFE6' : 'transparent',
              color: state.tool === 'grass' ? PUZZLE_CSS_TOKENS.ink : PUZZLE_CSS_TOKENS.graphite,
              fontFamily: PRINT_TYPOGRAPHY.uiFamily,
              fontSize: '13px',
              fontWeight: state.tool === 'grass' ? 700 : 600,
              cursor: 'pointer',
              whiteSpace: 'nowrap',
            }}
          >
            × Grass
          </button>
        </div>

        {/* Stationary Notice / Status Line */}
        <div
          aria-live="polite"
          data-tents-notice="true"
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
            color: statusColor,
          }}
        >
          {footerText}
        </div>

        {/* Post-Solve Next Board (X/8) -> Switcher */}
        {isSolvedNow && seedPool.length > 1 && (
          <button
            type="button"
            data-tents-next="true"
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
