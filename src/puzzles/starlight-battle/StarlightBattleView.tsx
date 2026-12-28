import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PUZZLE_CSS_TOKENS } from '../shared/puzzleThemeVars';
import { useStaleSolvedSelfHeal } from '../shared/useStaleSolvedSelfHeal';
import { resolveSavedBoardIndex, sanitizeBoardTitle, withBoardSaveStamp } from '../shared/saveHygiene';
import { notifyBoardSolved, useBoardSessionBridge } from '../shared/boardSessionBridge';
import {
  getCachedLazyStarlightBattle,
  isCampaignPuzzleId,
  loadLazyStarlightBattle,
  useLazyReplayExtras,
} from '../content/lazyReplayLoader';
import {
  PRINT_PALETTE,
  PRINT_TYPOGRAPHY,
  type PuzzlePageProps,
} from '../../contracts';
import {
  applyStarlightHint,
  cloneStarSnapshot,
  commitStarStroke,
  computeStarlightProgressPercent,
  createInitialStarlightState,
  cycleStarCell,
  evaluateStarlightBattle,
  getStarlightBattleSeedPool,
  hydrateStarlightState,
  redoStarlight,
  setStarCell,
  setStarTool,
  starKey,
  STARLIGHT_BATTLE_WIT,
  toggleStarAutoCross,
  undoStarlight,
  type StarCellMark,
  type StarlightBattleBoard,
  type StarlightBattleData,
  type StarlightBattleState,
  type StarSnapshot,
  type StarTool,
} from './engine';

/**
 * 9 high-contrast, colorblind-friendly editorial watercolor-print chamber swatches +
 * distinct subtle micro-hatch patterns (zero indistinguishable pink/peach!).
 */
const REGION_STYLES: ReadonlyArray<{
  name: string;
  bg: string;
  pattern: string;
}> = [
  {
    name: 'Ivory Linen',
    bg: '#F7F1E1',
    pattern: 'none',
  },
  {
    name: 'Sage Meadow',
    bg: '#DCECE0',
    pattern:
      'repeating-linear-gradient(45deg, transparent 0px, transparent 7px, rgba(38,101,65,0.08) 7px, rgba(38,101,65,0.08) 8px)',
  },
  {
    name: 'Cobalt Mist',
    bg: '#DCE7F4',
    pattern:
      'repeating-linear-gradient(-45deg, transparent 0px, transparent 7px, rgba(29,78,137,0.08) 7px, rgba(29,78,137,0.08) 8px)',
  },
  {
    name: 'Amber Honey',
    bg: '#F5E5BD',
    pattern:
      'radial-gradient(circle at 4px 4px, rgba(143,94,30,0.12) 1px, transparent 1.5px)',
  },
  {
    name: 'Wisteria Lilac',
    bg: '#E8DFF2',
    pattern:
      'repeating-linear-gradient(90deg, transparent 0px, transparent 8px, rgba(101,60,120,0.08) 8px, rgba(101,60,120,0.08) 9px)',
  },
  {
    name: 'Teal Glass',
    bg: '#D4ECEB',
    pattern:
      'repeating-linear-gradient(0deg, transparent 0px, transparent 8px, rgba(24,107,107,0.08) 8px, rgba(24,107,107,0.08) 9px)',
  },
  {
    name: 'Terracotta Clay',
    bg: '#F3DDD2',
    pattern:
      'repeating-linear-gradient(135deg, transparent 0px, transparent 6px, rgba(164,66,42,0.09) 6px, rgba(164,66,42,0.09) 7px)',
  },
  {
    name: 'Slate Dove',
    bg: '#E2E6EA',
    pattern:
      'repeating-linear-gradient(60deg, transparent 0px, transparent 8px, rgba(74,78,84,0.09) 8px, rgba(74,78,84,0.09) 9px)',
  },
  {
    name: 'Olive Brass',
    bg: '#E8EBD1',
    pattern:
      'repeating-linear-gradient(-60deg, transparent 0px, transparent 8px, rgba(96,108,38,0.09) 8px, rgba(96,108,38,0.09) 9px)',
  },
];

/** Hand-crafted 8-Point Golden Brass Astrolabe Star SVG (ZERO OS emojis!) */
const BrassAstrolabeStarSvg: React.FC<{
  size: number;
  error: boolean;
  solved: boolean;
}> = ({ size, error, solved }) => (
  <svg width={size} height={size} viewBox="0 0 36 36" aria-hidden="true" style={{ display: 'block' }}>
    {/* Subtle astrolabe compass halo */}
    <circle
      cx="18"
      cy="18"
      r="13.5"
      fill={
        error
          ? 'rgba(194, 59, 43, 0.18)'
          : solved
            ? 'rgba(229, 182, 71, 0.34)'
            : 'rgba(201, 146, 36, 0.16)'
      }
      stroke={error ? PRINT_PALETTE.vermilion : '#B58425'}
      strokeWidth="1"
      strokeDasharray={error ? '3 2' : undefined}
    />
    {/* Minor diagonal 4-point compass rays */}
    <polygon
      points="18,8.2 20.6,15.4 27.8,18 20.6,20.6 18,27.8 15.4,20.6 8.2,18 15.4,15.4"
      transform="rotate(45 18 18)"
      fill={error ? '#E88E82' : '#C9962B'}
      stroke={error ? PRINT_PALETTE.vermilion : '#4A3110'}
      strokeWidth="1.1"
      strokeLinejoin="round"
    />
    {/* Primary cardinal 4-point golden spire star */}
    <polygon
      points="18,4.2 21.4,14.6 31.8,18 21.4,21.4 18,31.8 14.6,21.4 4.2,18 14.6,14.6"
      fill={error ? '#FCD5CE' : solved ? '#FCE07C' : '#F0C554'}
      stroke={error ? PRINT_PALETTE.vermilion : '#2E1F10'}
      strokeWidth="1.4"
      strokeLinejoin="round"
    />
    {/* Engraved center brass jewel */}
    <circle
      cx="18"
      cy="18"
      r="2.8"
      fill={error ? PRINT_PALETTE.vermilion : '#FFF6D4'}
      stroke={error ? '#6E180F' : '#735012'}
      strokeWidth="1"
    />
  </svg>
);

export const StarlightBattleView: React.FC<
  PuzzlePageProps<StarlightBattleData, StarlightBattleState>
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
  const baseSeedPool = useMemo(() => getStarlightBattleSeedPool(puzzle), [puzzle]);
  const { extras: lazyBoards, loading: lazyLoading } = useLazyReplayExtras(
    isCampaignPuzzleId(puzzle.id),
    () => getCachedLazyStarlightBattle(),
    () => loadLazyStarlightBattle(),
    `sb-lazy:${puzzle.id}`,
  );
  const seedPool = useMemo(() => {
    if (lazyBoards.length === 0) return baseSeedPool;
    const seen = new Set(baseSeedPool.map((b) => b.id));
    return [...baseSeedPool, ...lazyBoards.filter((b) => !seen.has(b.id))];
  }, [baseSeedPool, lazyBoards]);
  const [state, setState] = useState<StarlightBattleState>(() => {
    const idx = resolveSavedBoardIndex(seedPool, savedState);
    return hydrateStarlightState(seedPool[idx] ?? puzzle, savedState, idx);
  });

  const replayIndex = Math.min(
    Math.max(0, state.replayIndex ?? 0),
    Math.max(0, seedPool.length - 1),
  );
  const activePuzzle = seedPool[replayIndex] ?? puzzle;
  const evaluation = useMemo(
    () => evaluateStarlightBattle(state, activePuzzle),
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
      computeStarlightProgressPercent(stateRef.current, activePuzzleRef.current),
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
    const hydrated = hydrateStarlightState(nextBoard, savedState, savedIdx);
    stateRef.current = hydrated;
    activePuzzleRef.current = nextBoard;
    solvedFiredRef.current = evaluateStarlightBattle(hydrated, nextBoard).isSolved;
    setState(hydrated);
  }, [baseSeedPool.length, lazyBoards.length, lazyLoading, puzzle.id, savedState, seedPool]);
  const halfwayFiredRef = useRef(false);
  const startedAtRef = useRef(Date.now());
  const prevSavedStateRef = useRef<StarlightBattleState | null | undefined>(savedState);
  const timersRef = useRef<number[]>([]);
  const lastPointerUpAtRef = useRef<number>(0);

  const dragRef = useRef<{
    active: boolean;
    pointerId: number | null;
    startKey: string;
    paintValue: StarCellMark;
    beforeSnapshot: StarSnapshot | null;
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
    const next = hydrateStarlightState(targetBoard, savedState, idx);
    setState(next);
    stateRef.current = next;
    activePuzzleRef.current = targetBoard;
    setFocusedCell(null);
    setHintPulseKey(null);
    setNoticeText('');
    solvedFiredRef.current = evaluateStarlightBattle(next, targetBoard).isSolved;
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
      evaluateStarlightBattle(stateRef.current, activePuzzleRef.current).placedStars.length > 0;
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
      const fresh = createInitialStarlightState(curBoard, curIdx);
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
    (next: StarlightBattleState, boardOverride?: StarlightBattleBoard) => {
      const targetBoard = boardOverride ?? activePuzzleRef.current;
      stateRef.current = next;
      activePuzzleRef.current = targetBoard;
      setState(next);
      onStateChange(
        withBoardSaveStamp(next, targetBoard.id),
        computeStarlightProgressPercent(next, targetBoard),
      );

      const ev = evaluateStarlightBattle(next, targetBoard);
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
            summaryLine: targetBoard.revealToast ?? STARLIGHT_BATTLE_WIT.winQuip,
          });
        }
      } else {
        solvedFiredRef.current = false;
        if (ev.collidingStarKeys.size > 0) {
          showNotice(STARLIGHT_BATTLE_WIT.touchQuip, 2400);
        } else if (ev.overUnitStarKeys.size > 0) {
          showNotice(STARLIGHT_BATTLE_WIT.overUnitQuip, 2200);
        } else if (
          !halfwayFiredRef.current &&
          ev.placedStars.length >= Math.ceil(targetBoard.solutionStars.length / 2)
        ) {
          halfwayFiredRef.current = true;
          showNotice(STARLIGHT_BATTLE_WIT.halfwayQuip, 2000);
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
    const goalTotal = activePuzzle.size * activePuzzle.starsPerUnit;
    if (isSolvedNow) {
      onContextStripChange({
        label: `STARLIGHT BATTLE${boardTag}`,
        text: activePuzzle.revealToast ?? STARLIGHT_BATTLE_WIT.winQuip,
        counter: `${evaluation.placedStars.length}/${goalTotal}`,
      });
    } else if (evaluation.collidingStarKeys.size > 0) {
      onContextStripChange({
        label: `TOUCHING STARS${boardTag}`,
        text: STARLIGHT_BATTLE_WIT.touchQuip,
        counter: `${evaluation.placedStars.length}/${goalTotal}`,
      });
    } else if (evaluation.overUnitStarKeys.size > 0) {
      onContextStripChange({
        label: `TOO MANY STARS${boardTag}`,
        text: STARLIGHT_BATTLE_WIT.overUnitQuip,
        counter: `${evaluation.placedStars.length}/${goalTotal}`,
      });
    } else {
      onContextStripChange({
        label: `${activePuzzle.starsPerUnit}-STAR BATTLE${boardTag}`,
        text: `Place ${activePuzzle.starsPerUnit} star${
          activePuzzle.starsPerUnit > 1 ? 's' : ''
        } per row, col & region—never touching, even diagonally.`,
        counter: `${evaluation.placedStars.length}/${goalTotal}`,
      });
    }
  }, [
    activePuzzle.revealToast,
    activePuzzle.size,
    activePuzzle.starsPerUnit,
    evaluation.collidingStarKeys.size,
    evaluation.overUnitStarKeys.size,
    evaluation.placedStars.length,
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
      persistState(createInitialStarlightState(nextBoard, clampedIdx), nextBoard);
    },
    [clearTimers, onPlayFoley, persistState, puzzle, seedPool],
  );

  const handlePlayNextBoard = useCallback(() => {
    if (seedPool.length <= 1) return;
    const curIdx = Math.min(Math.max(0, stateRef.current.replayIndex ?? 0), seedPool.length - 1);
    handleJumpToBoard((curIdx + 1) % seedPool.length);
  }, [handleJumpToBoard, seedPool.length]);

  const starSummaryItems = useMemo(
    () =>
      seedPool.map((b, idx) => ({
        index: idx,
        id: b.id,
        title: sanitizeBoardTitle(b.title) || `Starlight #${idx + 1}`,
        difficulty: b.difficulty,
        solved: idx === replayIndex && isSolvedNow,
      })),
    [isSolvedNow, replayIndex, seedPool],
  );

  useBoardSessionBridge({
    puzzleId: puzzle.id,
    currentIndex: replayIndex,
    items: starSummaryItems,
    isCurrentSolved: isSolvedNow,
    lazyLoading,
    onJumpToBoard: handleJumpToBoard,
  });

  const handleSelectTool = useCallback(
    (tool: StarTool) => {
      if (stateRef.current.tool === tool) return;
      onPlayFoley('ui_click');
      const next = setStarTool(stateRef.current, tool);
      stateRef.current = next;
      setState(next);
      onStateChange(next, computeStarlightProgressPercent(next, activePuzzleRef.current));
    },
    [onPlayFoley, onStateChange],
  );

  // Register PuzzleEngineHandle
  useEffect(() => {
    registerHandle({
      requestHint() {
        const res = applyStarlightHint(stateRef.current, activePuzzleRef.current);
        if (res.action === 'already-solved' || !res.cell) return;
        onPlayFoley('hint_rustle');
        setHintPulseKey(starKey(res.cell.r, res.cell.c));
        schedule(() => setHintPulseKey(null), 1200);
        showNotice(
          res.action === 'removed-wrong'
            ? 'Hint: Ruled out one misplaced star.'
            : 'Hint: Placed one forced astrolabe star.',
          1800,
        );
        persistState(res.state);
      },
      undo() {
        if (stateRef.current.undoStack.length === 0) return;
        onPlayFoley('ui_click');
        persistState(undoStarlight(stateRef.current));
      },
      redo() {
        if (stateRef.current.redoStack.length === 0) return;
        onPlayFoley('ui_click');
        persistState(redoStarlight(stateRef.current));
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
          createInitialStarlightState(activePuzzleRef.current, replayIndex),
          activePuzzleRef.current,
        );
      },
      zoomReset() {
        // Fits natively without zoom
      },
    });
    return () => registerHandle(null);
  }, [clearTimers, onPlayFoley, persistState, registerHandle, replayIndex, schedule, showNotice]);

  // Responsive layout math across 360x660, 390x844, 844x390 Landscape, 1280x800 Desktop
  const isLandscape = viewportMode === 'landscape';
  const isTight = viewportMode === 'portrait-tight';
  const n = activePuzzle.size;
  const bezelPadPx = isLandscape ? 5 : isTight ? 5 : 8;
  const landscapeRailW = Math.min(254, Math.max(206, Math.floor(stageBox.width * 0.35)));

  const availW = isLandscape
    ? Math.max(230, stageBox.width - landscapeRailW - bezelPadPx * 2 - 22)
    : Math.max(280, stageBox.width - bezelPadPx * 2 - 10);
  const availH = isLandscape
    ? Math.max(240, stageBox.height - bezelPadPx * 2 - 10)
    : Math.max(250, stageBox.height - (isTight ? 128 : 146) - bezelPadPx * 2);

  const minCell = n >= 8 ? (isLandscape ? 30 : 32) : 34;
  const cellPx = Math.max(minCell, Math.min(62, Math.floor(Math.min(availW, availH) / n)));
  const gridPx = cellPx * n;

  const playCellFoley = useCallback(
    (nextVal: StarCellMark, evAfter: ReturnType<typeof evaluateStarlightBattle>) => {
      if (evAfter.collidingStarKeys.size > 0 || evAfter.overUnitStarKeys.size > 0) {
        onPlayFoley('error_thud', { volume: 0.65 });
      } else if (nextVal === 1) {
        const unitSatisfied =
          evAfter.rowStatus.includes('satisfied') ||
          evAfter.colStatus.includes('satisfied') ||
          evAfter.regionStatus.includes('satisfied');
        onPlayFoley(
          'glass_lantern_chime',
          unitSatisfied ? { volume: 0.88, pitchRate: 1.08 } : { volume: 0.8, pitchRate: 1.04 },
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
    (r: number, c: number, toolOverride?: StarTool) => {
      const board = activePuzzleRef.current;
      const next = cycleStarCell(stateRef.current, board, r, c, toolOverride);
      if (next === stateRef.current) return;
      const val = next.marks[r][c];
      const evAfter = evaluateStarlightBattle(next, board);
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
      const sx = ((clientX - rect.left) / rect.width) * gridPx;
      const sy = ((clientY - rect.top) / rect.height) * gridPx;
      const c = Math.floor(sx / cellPx);
      const r = Math.floor(sy / cellPx);
      const board = activePuzzleRef.current;
      if (r < 0 || r >= board.size || c < 0 || c >= board.size) return null;
      return { r, c };
    },
    [cellPx, gridPx],
  );

  const handleCellPointerDown = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>, r: number, c: number) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      e.preventDefault();

      const cur = stateRef.current;
      const startVal = cur.marks[r][c];
      const paintValue: StarCellMark =
        cur.tool === 'erase' ? 0 : startVal === 2 ? 0 : 2;

      dragRef.current = {
        active: true,
        pointerId: e.pointerId,
        startKey: starKey(r, c),
        paintValue,
        beforeSnapshot: cloneStarSnapshot(cur.marks),
        visitedKeys: new Set([starKey(r, c)]),
        draggedMultiple: false,
      };
      setFocusedCell({ r, c });

      try {
        gridRef.current?.setPointerCapture(e.pointerId);
      } catch {
        // Synthetic JSDOM pointer events
      }
    },
    [],
  );

  const handleGridPointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const drag = dragRef.current;
      if (!drag.active || (drag.pointerId !== null && e.pointerId !== drag.pointerId)) return;

      const hit = resolveCellAtClientPoint(e.clientX, e.clientY);
      if (!hit) return;
      const k = starKey(hit.r, hit.c);
      if (drag.visitedKeys.has(k)) return;

      const board = activePuzzleRef.current;
      let working = stateRef.current;

      if (!drag.draggedMultiple) {
        drag.draggedMultiple = true;
        const [sr, sc] = drag.startKey.split(',').map(Number);
        if (working.marks[sr]?.[sc] !== 1 || working.tool === 'erase') {
          working = setStarCell(working, board, sr, sc, drag.paintValue, false, false);
        }
      }

      drag.visitedKeys.add(k);
      if (working.marks[hit.r]?.[hit.c] !== 1 || working.tool === 'erase') {
        working = setStarCell(working, board, hit.r, hit.c, drag.paintValue, false, false);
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
          const restored: StarlightBattleState = { ...stateRef.current, marks: beforeSnap.marks };
          stateRef.current = restored;
          setState(restored);
        }
        return;
      }

      if (wasMultiple && beforeSnap) {
        const committed = commitStarStroke(beforeSnap, stateRef.current);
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

  // Desktop keyboard ergonomics (Arrow*, Space/Enter, X mark, Backspace/Delete erase; defaultPrevented safe!)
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
        handleSingleCellCycle(cur.r, cur.c);
        return;
      }

      if (e.key === 'x' || e.key === 'X') {
        e.preventDefault();
        setFocusedCell(cur);
        handleSingleCellCycle(cur.r, cur.c, 'mark');
        return;
      }

      if (e.key === 'Backspace' || e.key === 'Delete') {
        e.preventDefault();
        setFocusedCell(cur);
        const cleared = setStarCell(stateRef.current, board, cur.r, cur.c, 0, true, false);
        if (cleared !== stateRef.current) {
          onPlayFoley('ui_click');
          persistState(cleared);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [focusedCell, handleSingleCellCycle, onPlayFoley, persistState]);

  const statusColor =
    evaluation.collidingStarKeys.size > 0 || evaluation.overUnitStarKeys.size > 0
      ? PRINT_PALETTE.vermilion
      : isSolvedNow
        ? PRINT_PALETTE.pressGreen
        : '#5A3E10';

  const goalTotal = activePuzzle.size * activePuzzle.starsPerUnit;
  const footerText =
    noticeText ||
    (isSolvedNow
      ? activePuzzle.revealToast ?? STARLIGHT_BATTLE_WIT.winQuip
      : `${evaluation.placedStars.length}/${goalTotal} stars · ${activePuzzle.starsPerUnit} per row, col & chamber`);

  return (
    <div
      ref={containerRef}
      data-puzzle-view="starlight-battle"
      data-board-id={activePuzzle.id}
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: isLandscape ? 'row' : 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: isLandscape ? '14px' : isTight ? '5px' : '7px',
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
          aria-label={`${activePuzzle.title} ${n} by ${n} Starlight Battle board`}
          onPointerMove={handleGridPointerMove}
          onPointerUp={(e) => finishGridPointer(e, false)}
          onPointerCancel={(e) => finishGridPointer(e, true)}
          style={{
            width: `${gridPx}px`,
            height: `${gridPx}px`,
            display: 'grid',
            gridTemplateColumns: `repeat(${n}, ${cellPx}px)`,
            gridTemplateRows: `repeat(${n}, ${cellPx}px)`,
            border: '2px solid #2A1E13',
            backgroundColor: '#2A1E13',
            touchAction: 'none',
          }}
        >
          {activePuzzle.regions.map((regRow, r) =>
            regRow.map((regId, c) => {
              const key = starKey(r, c);
              const mark = state.marks[r]?.[c] ?? 0;
              const styleDef = REGION_STYLES[regId % REGION_STYLES.length];
              const isColliding = evaluation.collidingStarKeys.has(key);
              const isOver = evaluation.overUnitStarKeys.has(key);
              const hasError = isColliding || isOver;
              const isFocused = focusedCell?.r === r && focusedCell?.c === c;
              const isHinted = hintPulseKey === key;

              // Bold walnut-ink boundaries strictly between distinct chambers!
              const topWall = r === 0 || activePuzzle.regions[r - 1][c] !== regId;
              const bottomWall = r === n - 1 || activePuzzle.regions[r + 1][c] !== regId;
              const leftWall = c === 0 || activePuzzle.regions[r][c - 1] !== regId;
              const rightWall = c === n - 1 || activePuzzle.regions[r][c + 1] !== regId;

              const bg = isHinted
                ? '#D6F0DF'
                : hasError
                  ? '#FDE1DC'
                  : styleDef.bg;

              const stateWord =
                mark === 1 ? 'golden star placed' : mark === 2 ? 'crossed out' : 'empty';

              return (
                <button
                  key={key}
                  type="button"
                  role="gridcell"
                  data-star-cell={key}
                  data-region-id={regId}
                  data-cell-mark={mark === 1 ? 'star' : mark === 2 ? 'mark' : 'empty'}
                  data-star-error={hasError ? 'true' : 'false'}
                  aria-label={`Row ${r + 1} column ${c + 1}, ${styleDef.name} region, ${stateWord}`}
                  onPointerDown={(e) => handleCellPointerDown(e, r, c)}
                  onClick={() => handleCellClickFallback(r, c)}
                  style={{
                    position: 'relative',
                    width: `${cellPx}px`,
                    height: `${cellPx}px`,
                    padding: 0,
                    margin: 0,
                    boxSizing: 'border-box',
                    borderTop: topWall
                      ? '2.5px solid #2B1F14'
                      : '0.5px solid rgba(43, 31, 20, 0.25)',
                    borderBottom: bottomWall
                      ? '2.5px solid #2B1F14'
                      : '0.5px solid rgba(43, 31, 20, 0.25)',
                    borderLeft: leftWall
                      ? '2.5px solid #2B1F14'
                      : '0.5px solid rgba(43, 31, 20, 0.25)',
                    borderRight: rightWall
                      ? '2.5px solid #2B1F14'
                      : '0.5px solid rgba(43, 31, 20, 0.25)',
                    backgroundColor: bg,
                    backgroundImage: isHinted || hasError ? 'none' : styleDef.pattern,
                    backgroundSize: regId === 3 ? '8px 8px' : undefined,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    outline: isFocused ? `2.5px solid ${PRINT_PALETTE.cobalt}` : 'none',
                    outlineOffset: '-3px',
                    touchAction: 'none',
                  }}
                >
                  {mark === 1 ? (
                    <BrassAstrolabeStarSvg
                      size={Math.max(24, Math.round(cellPx * 0.78))}
                      error={hasError}
                      solved={isSolvedNow}
                    />
                  ) : mark === 2 ? (
                    <svg
                      width={Math.max(12, Math.round(cellPx * 0.34))}
                      height={Math.max(12, Math.round(cellPx * 0.34))}
                      viewBox="0 0 16 16"
                      aria-hidden="true"
                      style={{ display: 'block' }}
                    >
                      <line
                        x1="3"
                        y1="3"
                        x2="13"
                        y2="13"
                        stroke="#5B4D3E"
                        strokeWidth="2"
                        strokeLinecap="round"
                      />
                      <line
                        x1="13"
                        y1="3"
                        x2="3"
                        y2="13"
                        stroke="#5B4D3E"
                        strokeWidth="2"
                        strokeLinecap="round"
                      />
                    </svg>
                  ) : null}
                </button>
              );
            }),
          )}
        </div>
      </div>

      {/* Editorial Controls / Right Workbench Rail (Zero Box Soup, Zero OS Emoji!) */}
      <div
        style={{
          width: isLandscape ? `${landscapeRailW}px` : `${gridPx + bezelPadPx * 2 + 4}px`,
          maxWidth: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: isTight ? '5px' : '7px',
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
              {n}×{n} · {activePuzzle.starsPerUnit}-STAR · {activePuzzle.difficulty.toUpperCase()}
            </div>
          </div>
        )}

        {/* Star | × Mark | ⌫ Erase + Auto-× Segmented Rule (>= 44px tap targets) */}
        <div
          role="group"
          aria-label="Starlight Battle drafting tools"
          style={
            isLandscape
              ? {
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  width: '100%',
                  borderTop: `1px solid ${PUZZLE_CSS_TOKENS.paperRule}`,
                  borderBottom: `1px solid ${PUZZLE_CSS_TOKENS.paperRule}`,
                }
              : {
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: '100%',
                  borderTop: `1px solid ${PUZZLE_CSS_TOKENS.paperRule}`,
                  borderBottom: `1px solid ${PUZZLE_CSS_TOKENS.paperRule}`,
                }
          }
        >
          <button
            type="button"
            data-star-tool="star"
            aria-pressed={state.tool === 'star'}
            onClick={() => handleSelectTool('star')}
            style={{
              flex: '1.05 1 0',
              minWidth: 0,
              minHeight: '44px',
              padding: '0 4px',
              border: 'none',
              borderBottom:
                state.tool === 'star'
                  ? '3px solid #9D6E1C'
                  : isLandscape
                    ? `1px solid ${PUZZLE_CSS_TOKENS.paperRule}`
                    : '3px solid transparent',
              backgroundColor: state.tool === 'star' ? '#EFE4CE' : 'transparent',
              color: state.tool === 'star' ? PUZZLE_CSS_TOKENS.ink : PUZZLE_CSS_TOKENS.graphite,
              fontFamily: PRINT_TYPOGRAPHY.uiFamily,
              fontSize: isTight ? '12px' : '13px',
              fontWeight: state.tool === 'star' ? 700 : 600,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '4px',
              cursor: 'pointer',
              whiteSpace: 'nowrap',
            }}
          >
            <BrassAstrolabeStarSvg size={16} error={false} solved={false} />
            <span>Star</span>
          </button>

          <button
            type="button"
            data-star-tool="mark"
            aria-pressed={state.tool === 'mark'}
            onClick={() => handleSelectTool('mark')}
            style={{
              flex: '1 1 0',
              minWidth: 0,
              minHeight: '44px',
              padding: '0 4px',
              border: 'none',
              borderLeft: `1px solid ${PUZZLE_CSS_TOKENS.paperRule}`,
              borderBottom:
                state.tool === 'mark'
                  ? `3px solid ${PRINT_PALETTE.cobalt}`
                  : isLandscape
                    ? `1px solid ${PUZZLE_CSS_TOKENS.paperRule}`
                    : '3px solid transparent',
              backgroundColor: state.tool === 'mark' ? '#E4ECF6' : 'transparent',
              color: state.tool === 'mark' ? PUZZLE_CSS_TOKENS.ink : PUZZLE_CSS_TOKENS.graphite,
              fontFamily: PRINT_TYPOGRAPHY.uiFamily,
              fontSize: isTight ? '12px' : '13px',
              fontWeight: state.tool === 'mark' ? 700 : 600,
              cursor: 'pointer',
              whiteSpace: 'nowrap',
            }}
          >
            × Mark
          </button>

          <button
            type="button"
            data-star-tool="erase"
            aria-pressed={state.tool === 'erase'}
            onClick={() => handleSelectTool('erase')}
            style={{
              flex: '0.95 1 0',
              minWidth: 0,
              minHeight: '44px',
              padding: '0 4px',
              border: 'none',
              borderLeft: isLandscape ? 'none' : `1px solid ${PUZZLE_CSS_TOKENS.paperRule}`,
              borderBottom:
                state.tool === 'erase' ? `3px solid ${PRINT_PALETTE.vermilion}` : '3px solid transparent',
              backgroundColor: state.tool === 'erase' ? '#F6E6E1' : 'transparent',
              color: state.tool === 'erase' ? PUZZLE_CSS_TOKENS.ink : PUZZLE_CSS_TOKENS.graphite,
              fontFamily: PRINT_TYPOGRAPHY.uiFamily,
              fontSize: isTight ? '12px' : '13px',
              fontWeight: state.tool === 'erase' ? 700 : 600,
              cursor: 'pointer',
              whiteSpace: 'nowrap',
            }}
          >
            ⌫ Erase
          </button>

          <button
            type="button"
            data-star-autocross="true"
            aria-pressed={state.autoCross}
            onClick={() => {
              onPlayFoley('ui_click');
              const next = toggleStarAutoCross(stateRef.current);
              stateRef.current = next;
              setState(next);
              onStateChange(next, computeStarlightProgressPercent(next, activePuzzleRef.current));
            }}
            style={{
              flex: '1 1 0',
              minWidth: 0,
              minHeight: '44px',
              padding: '0 4px',
              border: 'none',
              borderLeft: `1px solid ${PUZZLE_CSS_TOKENS.paperRule}`,
              backgroundColor: state.autoCross ? '#E4EFE6' : 'transparent',
              color: state.autoCross ? PRINT_PALETTE.pressGreen : PUZZLE_CSS_TOKENS.graphite,
              fontFamily: PRINT_TYPOGRAPHY.uiFamily,
              fontSize: '12px',
              fontWeight: 700,
              cursor: 'pointer',
              whiteSpace: 'nowrap',
            }}
          >
            {state.autoCross ? 'Auto-× On' : 'Auto-× Off'}
          </button>
        </div>

        {/* Stationary Status Line */}
        <div
          aria-live="polite"
          data-starlight-notice="true"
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
            data-starlight-next="true"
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
