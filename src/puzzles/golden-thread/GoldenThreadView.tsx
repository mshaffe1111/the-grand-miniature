import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PUZZLE_CSS_TOKENS } from '../shared/puzzleThemeVars';
import { useStaleSolvedSelfHeal } from '../shared/useStaleSolvedSelfHeal';
import { resolveSavedBoardIndex, sanitizeBoardTitle, withBoardSaveStamp } from '../shared/saveHygiene';
import { notifyBoardSolved, useBoardSessionBridge } from '../shared/boardSessionBridge';
import {
  getCachedLazyGoldenThread,
  isCampaignPuzzleId,
  loadLazyGoldenThread,
  useLazyReplayExtras,
} from '../content/lazyReplayLoader';
import {
  PRINT_PALETTE,
  PRINT_TYPOGRAPHY,
  type PuzzlePageProps,
} from '../../contracts';
import {
  applyGoldenThreadHint,
  areCoordsAdjacent8,
  computeGoldenThreadProgressPercent,
  coordKey,
  createInitialGoldenThreadState,
  evaluateGoldenThread,
  getGoldenThreadSeedPool,
  getLockedTileMap,
  GOLDEN_THREAD_HINT_CHARGE_COST,
  GOLDEN_THREAD_MIN_WORD_LEN,
  GOLDEN_THREAD_WIT,
  hydrateGoldenThreadState,
  redoGoldenThread,
  spellThreadPath,
  submitGoldenThreadPath,
  undoGoldenThread,
  type GoldenThreadBoard,
  type GoldenThreadData,
  type GoldenThreadState,
  type ThreadCoord,
} from './engine';

interface RibbonFlash {
  tone: 'gold' | 'teal' | 'brass' | 'error';
  text: string;
}

export const GoldenThreadView: React.FC<
  PuzzlePageProps<GoldenThreadData, GoldenThreadState>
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
  const baseSeedPool = useMemo(() => getGoldenThreadSeedPool(puzzle), [puzzle]);
  const { extras: lazyBoards, loading: lazyLoading } = useLazyReplayExtras(
    isCampaignPuzzleId(puzzle.id),
    () => getCachedLazyGoldenThread(),
    () => loadLazyGoldenThread(),
    `gt-lazy:${puzzle.id}`,
  );
  const seedPool = useMemo(() => {
    if (lazyBoards.length === 0) return baseSeedPool;
    const seen = new Set(baseSeedPool.map((b) => b.id));
    return [...baseSeedPool, ...lazyBoards.filter((b) => !seen.has(b.id))];
  }, [baseSeedPool, lazyBoards]);
  const [state, setState] = useState<GoldenThreadState>(() => {
    const idx = resolveSavedBoardIndex(seedPool, savedState);
    return hydrateGoldenThreadState(seedPool[idx] ?? puzzle, savedState, idx);
  });

  const replayIndex = Math.min(
    Math.max(0, state.replayIndex ?? 0),
    Math.max(0, seedPool.length - 1),
  );
  const activePuzzle = seedPool[replayIndex] ?? puzzle;
  const evaluation = useMemo(
    () => evaluateGoldenThread(state, activePuzzle),
    [activePuzzle, state],
  );
  const isSolvedNow = evaluation.isSolved;
  const lockedTiles = useMemo(
    () => getLockedTileMap(state, activePuzzle),
    [activePuzzle, state],
  );

  const [activePath, setActivePath] = useState<ThreadCoord[]>([]);
  const [focusedCoord, setFocusedCoord] = useState<ThreadCoord | null>(null);
  const [ribbonFlash, setRibbonFlash] = useState<RibbonFlash | null>(null);
  const [stageBox, setStageBox] = useState<{ width: number; height: number }>({
    width: 374,
    height: 580,
  });

  const containerRef = useRef<HTMLDivElement | null>(null);
  const loomRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;
  const activePuzzleRef = useRef(activePuzzle);

  useStaleSolvedSelfHeal({
    externalSolved,
    isSolvedNow,
    healKey: `${puzzle.id}:${replayIndex}`,
    getEnvelope: () => withBoardSaveStamp({ ...stateRef.current, replayIndex }, activePuzzleRef.current.id),
    getProgressPercent: () =>
      computeGoldenThreadProgressPercent(stateRef.current, activePuzzleRef.current),
    onStateChange,
    paused: lazyLoading && (savedState?.replayIndex ?? 0) >= baseSeedPool.length,
  });
  activePuzzleRef.current = activePuzzle;
  const deepHydratedForRef = useRef<string | null>(null);
  useEffect(() => {
    if (lazyLoading || deepHydratedForRef.current === puzzle.id) return;
    deepHydratedForRef.current = puzzle.id;
    if (lazyBoards.length === 0 || !savedState) return;
    const savedIdx = resolveSavedBoardIndex(seedPool, savedState);
    if (savedIdx < baseSeedPool.length) return;
    const nextBoard = seedPool[savedIdx];
    if (!nextBoard || stateRef.current.boardId === nextBoard.id) return;
    const hydrated = hydrateGoldenThreadState(nextBoard, savedState, savedIdx);
    stateRef.current = hydrated;
    activePuzzleRef.current = nextBoard;
    solvedFiredRef.current = evaluateGoldenThread(hydrated, nextBoard).isSolved;
    setState(hydrated);
  }, [baseSeedPool.length, lazyBoards.length, lazyLoading, puzzle.id, savedState, seedPool]);
  const activePathRef = useRef<ThreadCoord[]>(activePath);
  activePathRef.current = activePath;
  const lockedTilesRef = useRef(lockedTiles);
  lockedTilesRef.current = lockedTiles;
  const solvedFiredRef = useRef(isSolvedNow);
  const startedAtRef = useRef(Date.now());
  const prevSavedStateRef = useRef<GoldenThreadState | null | undefined>(savedState);
  const timersRef = useRef<number[]>([]);
  const lastPointerUpAtRef = useRef<number>(0);

  const dragRef = useRef<{
    active: boolean;
    pointerId: number | null;
    startedCoord: ThreadCoord | null;
    draggedAcrossMultiple: boolean;
    primedOnDown: boolean;
  }>({
    active: false,
    pointerId: null,
    startedCoord: null,
    draggedAcrossMultiple: false,
    primedOnDown: false,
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

  // Re-hydrate on puzzle.id change
  const hydratedPuzzleIdRef = useRef<string>(puzzle.id);
  useEffect(() => {
    if (hydratedPuzzleIdRef.current === puzzle.id) return;
    hydratedPuzzleIdRef.current = puzzle.id;
    clearTimers();
    const idx = resolveSavedBoardIndex(seedPool, savedState);
    const targetBoard = seedPool[idx] ?? puzzle;
    const next = hydrateGoldenThreadState(targetBoard, savedState, idx);
    setState(next);
    stateRef.current = next;
    activePuzzleRef.current = targetBoard;
    setActivePath([]);
    activePathRef.current = [];
    setFocusedCoord(null);
    setRibbonFlash(null);
    solvedFiredRef.current = evaluateGoldenThread(next, targetBoard).isSolved;
    startedAtRef.current = Date.now();
    prevSavedStateRef.current = savedState;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [puzzle.id]);

  // Guard against external Shell Clear Page / Play Again deleting savedState in place
  useEffect(() => {
    const prevSaved = prevSavedStateRef.current;
    prevSavedStateRef.current = savedState;
    const hasProgress =
      stateRef.current.foundWords.length > 0 ||
      stateRef.current.spangramFound ||
      stateRef.current.bonusWords.length > 0 ||
      stateRef.current.undoStack.length > 0 ||
      stateRef.current.replayIndex > 0 ||
      stateRef.current.hintWord !== null ||
      solvedFiredRef.current;
    if (prevSaved != null && savedState == null && hasProgress) {
      clearTimers();
      solvedFiredRef.current = false;
      setActivePath([]);
      activePathRef.current = [];
      setFocusedCoord(null);
      setRibbonFlash(null);
      startedAtRef.current = Date.now();
      const curIdx = Math.min(Math.max(0, stateRef.current.replayIndex ?? 0), Math.max(0, seedPool.length - 1));
      const curBoard = seedPool[curIdx] ?? activePuzzleRef.current ?? puzzle;
      const fresh = createInitialGoldenThreadState(curIdx);
      stateRef.current = fresh;
      activePuzzleRef.current = curBoard;
      setState(fresh);
    }
  }, [clearTimers, puzzle, savedState, seedPool]);

  // Direct letter-loom tracing — zero OS keyboard popup
  useEffect(() => {
    onKeyboardSpecChange({ kind: 'none' });
  }, [onKeyboardSpecChange]);

  const triggerFlash = useCallback(
    (tone: RibbonFlash['tone'], text: string, ms = 1850) => {
      const flash = { tone, text };
      setRibbonFlash(flash);
      schedule(() => {
        setRibbonFlash((cur) => (cur?.text === text ? null : cur));
      }, ms);
    },
    [schedule],
  );

  const persistState = useCallback(
    (next: GoldenThreadState, boardOverride?: GoldenThreadBoard) => {
      const targetBoard = boardOverride ?? activePuzzleRef.current;
      stateRef.current = next;
      activePuzzleRef.current = targetBoard;
      setState(next);
      onStateChange(
        withBoardSaveStamp(next, targetBoard.id),
        computeGoldenThreadProgressPercent(next, targetBoard),
      );

      const ev = evaluateGoldenThread(next, targetBoard);
      if (ev.isSolved) {
        setActivePath([]);
        activePathRef.current = [];
        setFocusedCoord(null);
        if (!solvedFiredRef.current) {
          solvedFiredRef.current = true;
          onPlayFoley('success_chime');
          notifyBoardSolved(onSolved, {
            puzzleId: puzzle.id,
            boardId: targetBoard.id,
            difficulty: targetBoard.difficulty,
            elapsedMs: Date.now() - startedAtRef.current,
            hintsUsed: next.hintsUsed,
            summaryLine: targetBoard.revealToast ?? GOLDEN_THREAD_WIT.winQuip,
          });
        }
      } else {
        solvedFiredRef.current = false;
      }
    },
    [onPlayFoley, onSolved, onStateChange, puzzle.id],
  );

  // Full multi-step Undo/Redo during active play (disabled once solved!)
  useEffect(() => {
    onCapabilitiesChange({
      canUndo: !isSolvedNow && state.undoStack.length > 0,
      canRedo: !isSolvedNow && state.redoStack.length > 0,
      canHint: !isSolvedNow,
      isZoomed: false,
    });
  }, [isSolvedNow, onCapabilitiesChange, state.redoStack.length, state.undoStack.length]);

  useEffect(() => {
    const boardTag = '';
    if (isSolvedNow) {
      onContextStripChange({
        label: `WORD STRANDS${boardTag}`,
        text: activePuzzle.revealToast ?? GOLDEN_THREAD_WIT.winQuip,
        counter: `${evaluation.foundTotalCount}/${evaluation.totalWordsCount}`,
      });
    } else {
      onContextStripChange({
        label: `THEME${boardTag}`,
        text: activePuzzle.themeClue,
        counter: `${evaluation.foundTotalCount}/${evaluation.totalWordsCount}`,
      });
    }
  }, [
    activePuzzle.revealToast,
    activePuzzle.themeClue,
    evaluation.foundTotalCount,
    evaluation.totalWordsCount,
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
      setActivePath([]);
      activePathRef.current = [];
      setFocusedCoord(null);
      setRibbonFlash(null);
      startedAtRef.current = Date.now();
      onPlayFoley('page_flip');
      persistState(createInitialGoldenThreadState(clampedIdx), nextBoard);
    },
    [clearTimers, onPlayFoley, persistState, puzzle, seedPool],
  );

  const handlePlayNextBoard = useCallback(() => {
    if (seedPool.length <= 1) return;
    const curIdx = Math.min(Math.max(0, stateRef.current.replayIndex ?? 0), seedPool.length - 1);
    handleJumpToBoard((curIdx + 1) % seedPool.length);
  }, [handleJumpToBoard, seedPool.length]);

  const goldenSummaryItems = useMemo(
    () =>
      seedPool.map((b, idx) => ({
        index: idx,
        id: b.id,
        title: sanitizeBoardTitle(b.title) || `Word Strands #${idx + 1}`,
        difficulty: b.difficulty,
        solved: idx === replayIndex && isSolvedNow,
      })),
    [isSolvedNow, replayIndex, seedPool],
  );

  useBoardSessionBridge({
    puzzleId: puzzle.id,
    currentIndex: replayIndex,
    items: goldenSummaryItems,
    isCurrentSolved: isSolvedNow,
    lazyLoading,
    onJumpToBoard: handleJumpToBoard,
  });

  const triggerHint = useCallback(
    (useSpoolCharge: boolean) => {
      const res = applyGoldenThreadHint(
        stateRef.current,
        activePuzzleRef.current,
        useSpoolCharge,
      );
      if (res.action === 'already-solved') return;
      if (res.action === 'need-charge') {
        onPlayFoley('ui_click');
        const remaining = GOLDEN_THREAD_HINT_CHARGE_COST - stateRef.current.hintCharge;
        triggerFlash(
          'brass',
          `Find ${remaining} more non-theme word${remaining === 1 ? '' : 's'} to fill the Hint Spool.`,
          2000,
        );
        return;
      }
      onPlayFoley('hint_rustle');
      triggerFlash(
        'brass',
        res.action === 'pulse-first'
          ? 'Hint: Starting letter pulsed in brass!'
          : 'Hint: Word tiles encircled in dashed brass!',
        2200,
      );
      persistState(res.state);
    },
    [onPlayFoley, persistState, triggerFlash],
  );

  // Register PuzzleEngineHandle
  useEffect(() => {
    registerHandle({
      requestHint() {
        triggerHint(false);
      },
      undo() {
        if (
          evaluateGoldenThread(stateRef.current, activePuzzleRef.current).isSolved ||
          stateRef.current.undoStack.length === 0
        ) {
          return;
        }
        onPlayFoley('ui_click');
        setActivePath([]);
        activePathRef.current = [];
        persistState(undoGoldenThread(stateRef.current));
      },
      redo() {
        if (
          evaluateGoldenThread(stateRef.current, activePuzzleRef.current).isSolved ||
          stateRef.current.redoStack.length === 0
        ) {
          return;
        }
        onPlayFoley('ui_click');
        setActivePath([]);
        activePathRef.current = [];
        persistState(redoGoldenThread(stateRef.current));
      },
      reset() {
        clearTimers();
        solvedFiredRef.current = false;
        setActivePath([]);
        activePathRef.current = [];
        setFocusedCoord(null);
        setRibbonFlash(null);
        startedAtRef.current = Date.now();
        onPlayFoley('page_flip');
        persistState(createInitialGoldenThreadState(replayIndex), activePuzzleRef.current);
      },
      zoomReset() {
        // Fits natively without zoom
      },
    });
    return () => registerHandle(null);
  }, [clearTimers, onPlayFoley, persistState, registerHandle, replayIndex, triggerHint]);

  const commitPath = useCallback(
    (pathToSubmit: readonly ThreadCoord[]) => {
      if (pathToSubmit.length === 0) return;
      const board = activePuzzleRef.current;
      const res = submitGoldenThreadPath(
        stateRef.current,
        board,
        pathToSubmit,
        puzzle.bonusLexicon,
      );
      setActivePath([]);
      activePathRef.current = [];

      if (res.kind === 'spangram') {
        onPlayFoley('glass_lantern_chime', { volume: 0.88, pitchRate: 1.08 });
        triggerFlash('gold', res.message, 2400);
        persistState(res.state);
      } else if (res.kind === 'theme-word') {
        onPlayFoley('glass_lantern_chime', { volume: 0.8, pitchRate: 1.02 });
        triggerFlash('teal', res.message, 1900);
        persistState(res.state);
      } else if (res.kind === 'bonus-word') {
        onPlayFoley('dot_snap', {
          pitchRate: 0.96 + res.state.hintCharge * 0.08,
        });
        triggerFlash('brass', res.message, 2100);
        persistState(res.state);
      } else if (res.kind === 'wrong-path') {
        onPlayFoley('ui_click');
        triggerFlash('brass', res.message, 2100);
      } else {
        onPlayFoley('error_thud');
        triggerFlash('error', res.message, 1650);
      }
    },
    [onPlayFoley, persistState, puzzle.bonusLexicon, triggerFlash],
  );

  // Responsive layout math: Portrait Tight -> Portrait Primary -> Landscape (844x390) -> Desktop
  const isLandscape = viewportMode === 'landscape';
  const isTight = viewportMode === 'portrait-tight';
  const bezelPadPx = isLandscape ? 6 : isTight ? 7 : 10;
  const gridPadPx = isLandscape ? 5 : 8;
  const landscapeRailW = Math.min(266, Math.max(216, Math.floor(stageBox.width * 0.38)));

  const availGridW = isLandscape
    ? Math.max(210, stageBox.width - landscapeRailW - bezelPadPx * 2 - 22)
    : Math.max(256, stageBox.width - bezelPadPx * 2 - 12);
  const availGridH = isLandscape
    ? Math.max(240, stageBox.height - bezelPadPx * 2 - 10)
    : Math.max(300, stageBox.height - (isTight ? 148 : 168) - bezelPadPx * 2);

  const pitchByW = Math.floor((availGridW - gridPadPx * 2) / activePuzzle.cols);
  const pitchByH = Math.floor((availGridH - gridPadPx * 2) / activePuzzle.rows);
  const minPitch = isLandscape ? 30 : 42;
  const tilePitch = Math.max(minPitch, Math.min(60, Math.min(pitchByW, pitchByH)));

  const gridW = activePuzzle.cols * tilePitch + gridPadPx * 2;
  const gridH = activePuzzle.rows * tilePitch + gridPadPx * 2;

  const tileCenterX = (c: number) => gridPadPx + (c + 0.5) * tilePitch;
  const tileCenterY = (r: number) => gridPadPx + (r + 0.5) * tilePitch;

  // Anti-diagonal-slip inscribed-circle coordinate resolver for drag-tracing
  const resolveTileAtClientPoint = useCallback(
    (clientX: number, clientY: number): ThreadCoord | null => {
      const el = loomRef.current;
      if (!el) return null;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      const sx = ((clientX - rect.left) / rect.width) * gridW - gridPadPx;
      const sy = ((clientY - rect.top) / rect.height) * gridH - gridPadPx;
      const c = Math.floor(sx / tilePitch);
      const r = Math.floor(sy / tilePitch);
      const board = activePuzzleRef.current;
      if (r < 0 || r >= board.rows || c < 0 || c >= board.cols) return null;

      // Require pointer inside inscribed circle (0.42 * pitch) so diagonal drags pass cleanly
      // through corners without accidentally snagging orthogonal neighbors!
      const cx = (c + 0.5) * tilePitch;
      const cy = (r + 0.5) * tilePitch;
      const dist = Math.hypot(sx - cx, sy - cy);
      if (dist > tilePitch * 0.42) return null;
      return [r, c];
    },
    [gridH, gridPadPx, gridW, tilePitch],
  );

  const handleTapTile = useCallback(
    (r: number, c: number) => {
      if (isSolvedNow) return;
      const key = coordKey(r, c);
      if (lockedTilesRef.current.has(key)) return;

      const cur = activePathRef.current;
      if (cur.length === 0) {
        const next: ThreadCoord[] = [[r, c]];
        activePathRef.current = next;
        setActivePath(next);
        onPlayFoley('dot_snap', { pitchRate: 1.0 });
        return;
      }

      const last = cur[cur.length - 1];
      // Tapping the tip of an active chain submits if >= 4 letters, or clears a 1-tile tap
      if (last[0] === r && last[1] === c) {
        if (cur.length >= GOLDEN_THREAD_MIN_WORD_LEN) {
          commitPath(cur);
        } else {
          activePathRef.current = [];
          setActivePath([]);
          onPlayFoley('ui_click');
        }
        return;
      }

      // Tapping the second-to-last tile unwinds 1 step
      if (cur.length >= 2) {
        const prev = cur[cur.length - 2];
        if (prev[0] === r && prev[1] === c) {
          const unwound = cur.slice(0, -1);
          activePathRef.current = unwound;
          setActivePath(unwound);
          onPlayFoley('ui_click');
          return;
        }
      }

      // If already earlier in the chain, truncate back to that tile
      const existingIdx = cur.findIndex(([pr, pc]) => pr === r && pc === c);
      if (existingIdx >= 0) {
        const trimmed = cur.slice(0, existingIdx + 1);
        activePathRef.current = trimmed;
        setActivePath(trimmed);
        onPlayFoley('ui_click');
        return;
      }

      // If 8-adjacent to last tile, append!
      if (areCoordsAdjacent8(last, [r, c])) {
        const next: ThreadCoord[] = [...cur, [r, c]];
        activePathRef.current = next;
        setActivePath(next);
        onPlayFoley('dot_snap', {
          pitchRate: Math.min(1.42, 0.98 + next.length * 0.05),
        });
        return;
      }

      // Otherwise start a fresh chain at this tile
      const fresh: ThreadCoord[] = [[r, c]];
      activePathRef.current = fresh;
      setActivePath(fresh);
      onPlayFoley('dot_snap', { pitchRate: 1.0 });
    },
    [commitPath, isSolvedNow, onPlayFoley],
  );

  const handleTilePointerDown = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>, r: number, c: number) => {
      if (isSolvedNow) return;
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      if (lockedTilesRef.current.has(coordKey(r, c))) return;

      e.preventDefault();
      setFocusedCoord([r, c]);

      const shouldPrime = activePathRef.current.length === 0;
      dragRef.current = {
        active: true,
        pointerId: e.pointerId,
        startedCoord: [r, c],
        draggedAcrossMultiple: false,
        primedOnDown: shouldPrime,
      };

      // If no chain is active, prime a drag chain immediately; if a chain already exists,
      // wait to see if user drags to a 2nd tile vs performs a tap-to-chain click!
      if (shouldPrime) {
        const startPath: ThreadCoord[] = [[r, c]];
        activePathRef.current = startPath;
        setActivePath(startPath);
        onPlayFoley('dot_snap', { pitchRate: 1.0 });
      }

      try {
        loomRef.current?.setPointerCapture(e.pointerId);
      } catch {
        // Synthetic JSDOM pointer events
      }
    },
    [isSolvedNow, onPlayFoley],
  );

  const handleLoomPointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const drag = dragRef.current;
      if (!drag.active || (drag.pointerId !== null && e.pointerId !== drag.pointerId)) return;

      const hit = resolveTileAtClientPoint(e.clientX, e.clientY);
      if (!hit) return;
      const [hr, hc] = hit;
      if (lockedTilesRef.current.has(coordKey(hr, hc))) return;

      let cur = activePathRef.current;

      // Transition from pre-existing tap-chain into a fresh drag if finger leaves startedCoord
      if (
        !drag.draggedAcrossMultiple &&
        drag.startedCoord &&
        (hr !== drag.startedCoord[0] || hc !== drag.startedCoord[1])
      ) {
        if (
          cur.length === 0 ||
          cur[cur.length - 1][0] !== drag.startedCoord[0] ||
          cur[cur.length - 1][1] !== drag.startedCoord[1]
        ) {
          cur = [drag.startedCoord];
        }
      }

      if (cur.length === 0) return;
      const last = cur[cur.length - 1];
      if (last[0] === hr && last[1] === hc) return;

      // Drag-back unwind onto previous tile
      if (cur.length >= 2) {
        const prev = cur[cur.length - 2];
        if (prev[0] === hr && prev[1] === hc) {
          drag.draggedAcrossMultiple = true;
          const unwound = cur.slice(0, -1);
          activePathRef.current = unwound;
          setActivePath(unwound);
          onPlayFoley('ui_click');
          return;
        }
      }

      // Ignore tiles already in path
      if (cur.some(([pr, pc]) => pr === hr && pc === hc)) return;

      // Extend if 8-adjacent
      if (areCoordsAdjacent8(last, [hr, hc])) {
        drag.draggedAcrossMultiple = true;
        const next: ThreadCoord[] = [...cur, [hr, hc]];
        activePathRef.current = next;
        setActivePath(next);
        onPlayFoley('dot_snap', {
          pitchRate: Math.min(1.42, 0.98 + next.length * 0.05),
        });
      }
    },
    [onPlayFoley, resolveTileAtClientPoint],
  );

  const finishLoomPointer = useCallback(
    (e: React.PointerEvent<HTMLDivElement>, cancelled: boolean) => {
      const drag = dragRef.current;
      if (!drag.active || (drag.pointerId !== null && e.pointerId !== drag.pointerId)) return;

      try {
        loomRef.current?.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore if uncaptured
      }

      const draggedMultiple = drag.draggedAcrossMultiple;
      const started = drag.startedCoord;
      const primedOnDown = drag.primedOnDown;

      dragRef.current = {
        active: false,
        pointerId: null,
        startedCoord: null,
        draggedAcrossMultiple: false,
        primedOnDown: false,
      };
      lastPointerUpAtRef.current = Date.now();

      if (cancelled) {
        activePathRef.current = [];
        setActivePath([]);
        return;
      }

      if (draggedMultiple) {
        commitPath(activePathRef.current);
        return;
      }

      // Single tap release: if we just primed a 1-tile chain on pointerdown, keep it open for tap-chaining;
      // otherwise run tap-chain progression on `started` (including clearing a 1-tile chain on 2nd tap)!
      if (started && !primedOnDown) {
        handleTapTile(started[0], started[1]);
      }
    },
    [commitPath, handleTapTile],
  );

  const handleTileClickFallback = useCallback(
    (r: number, c: number) => {
      if (Date.now() - lastPointerUpAtRef.current < 320) return;
      setFocusedCoord([r, c]);
      handleTapTile(r, c);
    },
    [handleTapTile],
  );

  // Desktop keyboard ergonomics (Arrow move + Space add/unwind + Enter submit + Backspace/Escape)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
      if (isSolvedNow) return;

      const board = activePuzzleRef.current;
      const cur: ThreadCoord = focusedCoord ?? [0, 0];

      if (
        e.key === 'ArrowUp' ||
        e.key === 'ArrowDown' ||
        e.key === 'ArrowLeft' ||
        e.key === 'ArrowRight'
      ) {
        e.preventDefault();
        let nr = cur[0];
        let nc = cur[1];
        if (e.key === 'ArrowUp') nr = (nr + board.rows - 1) % board.rows;
        if (e.key === 'ArrowDown') nr = (nr + 1) % board.rows;
        if (e.key === 'ArrowLeft') nc = (nc + board.cols - 1) % board.cols;
        if (e.key === 'ArrowRight') nc = (nc + 1) % board.cols;
        setFocusedCoord([nr, nc]);
        return;
      }

      if (e.key === ' ') {
        e.preventDefault();
        setFocusedCoord(cur);
        handleTapTile(cur[0], cur[1]);
        return;
      }

      if (e.key === 'Enter') {
        if (activePathRef.current.length > 0) {
          e.preventDefault();
          commitPath(activePathRef.current);
        }
        return;
      }

      if (e.key === 'Backspace') {
        if (activePathRef.current.length > 0) {
          e.preventDefault();
          const trimmed = activePathRef.current.slice(0, -1);
          activePathRef.current = trimmed;
          setActivePath(trimmed);
          onPlayFoley('ui_click');
        }
        return;
      }

      if (e.key === 'Escape') {
        if (activePathRef.current.length > 0) {
          e.preventDefault();
          activePathRef.current = [];
          setActivePath([]);
          onPlayFoley('ui_click');
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [commitPath, focusedCoord, handleTapTile, isSolvedNow, onPlayFoley]);

  // Compute hinted tile halo set (Tier 1) and starting tile (Tier 2)
  const hintInfo = useMemo(() => {
    if (!state.hintWord) {
      return { haloKeys: new Set<string>(), startKey: null as string | null };
    }
    const target =
      activePuzzle.spangram.word.toUpperCase() === state.hintWord
        ? activePuzzle.spangram
        : activePuzzle.themeWords.find((tw) => tw.word.toUpperCase() === state.hintWord);
    if (!target) {
      return { haloKeys: new Set<string>(), startKey: null as string | null };
    }
    const haloKeys = new Set(target.path.map(([r, c]) => coordKey(r, c)));
    const startKey =
      state.hintRevealFirst && target.path[0]
        ? coordKey(target.path[0][0], target.path[0][1])
        : null;
    return { haloKeys, startKey };
  }, [activePuzzle.spangram, activePuzzle.themeWords, state.hintRevealFirst, state.hintWord]);

  const activePathKeys = useMemo(
    () => new Set(activePath.map(([r, c]) => coordKey(r, c))),
    [activePath],
  );
  const liveTracedWord = useMemo(
    () => spellThreadPath(activePuzzle, activePath),
    [activePath, activePuzzle],
  );

  // Build SVG polyline string for any coordinate path
  const toSvgPoints = (path: readonly ThreadCoord[]): string =>
    path.map(([r, c]) => `${tileCenterX(c).toFixed(1)},${tileCenterY(r).toFixed(1)}`).join(' ');

  const spoolReady = state.hintCharge >= GOLDEN_THREAD_HINT_CHARGE_COST;

  // Ribbon palette & copy (stationary height, zero speech bubble, zero layout shift)
  const ribbonBg = liveTracedWord
    ? '#2A2018'
    : ribbonFlash?.tone === 'gold'
      ? '#4A340B'
      : ribbonFlash?.tone === 'teal'
        ? '#144444'
        : ribbonFlash?.tone === 'error'
          ? '#6E2219'
          : '#EFE6D5';
  const ribbonBorder = liveTracedWord
    ? '#C9A045'
    : ribbonFlash?.tone === 'gold'
      ? '#E8BD52'
      : ribbonFlash?.tone === 'teal'
        ? '#45A09C'
        : ribbonFlash?.tone === 'error'
          ? PRINT_PALETTE.vermilion
          : '#C8B899';
  const ribbonColor =
    liveTracedWord ||
    ribbonFlash?.tone === 'gold' ||
    ribbonFlash?.tone === 'teal' ||
    ribbonFlash?.tone === 'error'
      ? '#FAF6EC'
      : '#4A3617';

  const ribbonDisplayText = liveTracedWord
    ? liveTracedWord
    : ribbonFlash
      ? ribbonFlash.text
      : isSolvedNow
        ? activePuzzle.revealToast ?? GOLDEN_THREAD_WIT.winQuip
        : isLandscape || isTight
          ? `${evaluation.foundThemeCount}/${evaluation.totalThemeCount} words · ${
              evaluation.spangramFound ? 'Thread found!' : 'Thread hidden'
            }`
          : `${evaluation.foundThemeCount}/${evaluation.totalThemeCount} theme words · ${
              evaluation.spangramFound ? 'Word Strands spun' : 'Word Strands hidden'
            }`;

  const renderThemeHeaderAndRibbon = () => (
    <div
      style={{
        width: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: isTight ? '4px' : '6px',
      }}
    >
      {/* Editorial Engraved Theme Plaque (Zero Box Soup) */}
      <div
        style={{
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          borderTop: '1px solid #C6A45B',
          borderBottom: '1px solid #C6A45B',
          padding: isTight ? '3px 6px' : '5px 8px',
        }}
      >
        <div
          style={{
            fontFamily: PRINT_TYPOGRAPHY.uiFamily,
            fontSize: '12px',
            fontWeight: 700,
            letterSpacing: '0.09em',
            textTransform: 'uppercase',
            color: '#7A5416',
            lineHeight: 1.15,
          }}
        >
          {activePuzzle.title} · {activePuzzle.difficulty.toUpperCase()}
        </div>
        <div
          style={{
            fontFamily: PRINT_TYPOGRAPHY.displayFamily,
            fontStyle: 'italic',
            fontSize: isTight ? '14px' : '16px',
            fontWeight: 700,
            color: PUZZLE_CSS_TOKENS.ink,
            lineHeight: 1.2,
            marginTop: '1px',
          }}
        >
          “{activePuzzle.themeClue}”
        </div>
      </div>

      {/* Stationary Walnut-Brass Live Word Ribbon (Strictly Above Grid / Zero Layout Shift) */}
      <div
        aria-live="polite"
        data-golden-word-ribbon="true"
        data-ribbon-tone={liveTracedWord ? 'tracing' : ribbonFlash?.tone ?? 'idle'}
        style={{
          width: '100%',
          maxWidth: '100%',
          minWidth: 0,
          minHeight: isTight ? '34px' : '38px',
          padding: '4px 10px',
          boxSizing: 'border-box',
          backgroundColor: ribbonBg,
          borderTop: `1.5px solid ${ribbonBorder}`,
          borderBottom: `1.5px solid ${ribbonBorder}`,
          color: ribbonColor,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          textAlign: 'center',
          fontFamily: liveTracedWord
            ? PRINT_TYPOGRAPHY.displayFamily
            : PRINT_TYPOGRAPHY.uiFamily,
          fontSize: liveTracedWord ? '17px' : '12px',
          fontWeight: liveTracedWord ? 800 : 700,
          letterSpacing: liveTracedWord ? '0.16em' : '0.01em',
          overflow: 'hidden',
          transition: 'background-color 140ms ease, border-color 140ms ease',
        }}
      >
        <span
          style={{
            display: 'block',
            minWidth: 0,
            maxWidth: '100%',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: liveTracedWord ? 'nowrap' : 'normal',
            lineHeight: 1.2,
          }}
        >
          {ribbonDisplayText}
        </span>
      </div>
    </div>
  );

  const renderSpoolAndActions = () => (
    <div
      style={{
        width: '100%',
        display: 'flex',
        flexDirection: isLandscape ? 'column' : 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '8px',
      }}
    >
      {/* Brass Hint Spool Button (>= 44px, custom SVG spool — ZERO OS emoji!) */}
      <button
        type="button"
        data-golden-hint-spool="true"
        data-spool-charge={state.hintCharge}
        disabled={isSolvedNow}
        onClick={() => triggerHint(true)}
        style={{
          flex: isLandscape ? '0 0 auto' : '1 1 0',
          width: isLandscape ? '100%' : undefined,
          minHeight: '44px',
          padding: '0 12px',
          borderTopWidth: '1.5px',
          borderBottomWidth: '2px',
          borderLeftWidth: '0px',
          borderRightWidth: '0px',
          borderStyle: 'solid',
          borderTopColor: spoolReady ? '#C89220' : PUZZLE_CSS_TOKENS.paperRule,
          borderBottomColor: spoolReady ? '#7C540B' : '#B9AD95',
          borderLeftColor: 'transparent',
          borderRightColor: 'transparent',
          backgroundColor: spoolReady ? '#F6E5B7' : '#EFE8D8',
          color: PUZZLE_CSS_TOKENS.ink,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '8px',
          fontFamily: PRINT_TYPOGRAPHY.uiFamily,
          fontSize: '13px',
          fontWeight: 700,
          cursor: isSolvedNow ? 'default' : 'pointer',
          opacity: isSolvedNow ? 0.55 : 1,
          whiteSpace: 'nowrap',
        }}
      >
        {/* Custom Engraved Brass Spool SVG */}
        <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true">
          <rect x="3" y="2.5" width="14" height="2.6" rx="1" fill="#7D5416" />
          <rect x="3" y="14.9" width="14" height="2.6" rx="1" fill="#7D5416" />
          <rect x="6" y="5.1" width="8" height="9.8" fill="#E3C784" stroke="#7D5416" strokeWidth="1.2" />
          <line x1="6" y1="8.2" x2="14" y2="8.2" stroke="#A6741D" strokeWidth="1.2" />
          <line x1="6" y1="11.6" x2="14" y2="11.6" stroke="#A6741D" strokeWidth="1.2" />
        </svg>
        <span>
          {spoolReady
            ? 'Hint Spool Ready!'
            : `Hint Spool ${state.hintCharge}/${GOLDEN_THREAD_HINT_CHARGE_COST}`}
        </span>
      </button>

      {/* Tap-to-Chain Submit / Clear Controls (Always >= 44px when active, or Next Board on solve!) */}
      {isSolvedNow && seedPool.length > 1 ? (
        <button
          type="button"
          data-golden-next="true"
          data-next-puzzle-btn="true"
          onClick={handlePlayNextBoard}
          style={{
            flex: isLandscape ? '0 0 auto' : '1 1 0',
            width: isLandscape ? '100%' : undefined,
            minHeight: '44px',
            padding: '0 14px',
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
      ) : (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            width: isLandscape ? '100%' : undefined,
          }}
        >
          <button
            type="button"
            data-golden-clear="true"
            disabled={activePath.length === 0}
            onClick={() => {
              activePathRef.current = [];
              setActivePath([]);
              onPlayFoley('ui_click');
            }}
            style={{
              flex: isLandscape ? '1 1 0' : undefined,
              minHeight: '44px',
              minWidth: '58px',
              padding: '0 10px',
              border: `1px solid ${PUZZLE_CSS_TOKENS.paperRule}`,
              backgroundColor: 'transparent',
              color: activePath.length > 0 ? PUZZLE_CSS_TOKENS.ink : PUZZLE_CSS_TOKENS.graphite,
              fontFamily: PRINT_TYPOGRAPHY.uiFamily,
              fontSize: '13px',
              fontWeight: 600,
              cursor: activePath.length > 0 ? 'pointer' : 'default',
              opacity: activePath.length > 0 ? 1 : 0.45,
            }}
          >
            Clear
          </button>
          <button
            type="button"
            data-golden-submit="true"
            disabled={activePath.length < GOLDEN_THREAD_MIN_WORD_LEN}
            onClick={() => commitPath(activePathRef.current)}
            style={{
              flex: isLandscape ? '1 1 0' : undefined,
              minHeight: '44px',
              minWidth: '72px',
              padding: '0 12px',
              borderTopWidth: '1.5px',
              borderBottomWidth: '2px',
              borderLeftWidth: '0px',
              borderRightWidth: '0px',
              borderStyle: 'solid',
              borderTopColor:
                activePath.length >= GOLDEN_THREAD_MIN_WORD_LEN ? '#1E6B6B' : PUZZLE_CSS_TOKENS.paperRule,
              borderBottomColor:
                activePath.length >= GOLDEN_THREAD_MIN_WORD_LEN ? '#124646' : PUZZLE_CSS_TOKENS.paperRule,
              borderLeftColor: 'transparent',
              borderRightColor: 'transparent',
              backgroundColor:
                activePath.length >= GOLDEN_THREAD_MIN_WORD_LEN ? '#1E6B6B' : '#EAE3D2',
              color:
                activePath.length >= GOLDEN_THREAD_MIN_WORD_LEN
                  ? PRINT_PALETTE.inkOnAccent
                  : PUZZLE_CSS_TOKENS.graphite,
              fontFamily: PRINT_TYPOGRAPHY.uiFamily,
              fontSize: '13px',
              fontWeight: 700,
              cursor: activePath.length >= GOLDEN_THREAD_MIN_WORD_LEN ? 'pointer' : 'default',
              opacity: activePath.length >= GOLDEN_THREAD_MIN_WORD_LEN ? 1 : 0.5,
            }}
          >
            Weave
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div
      ref={containerRef}
      data-puzzle-view="golden-thread"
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
      {/* Portrait & Desktop: Stationary Theme Plaque + Live Word Ribbon Strictly Above Loom */}
      {!isLandscape && (
        <div style={{ width: `${gridW + bezelPadPx * 2 + 4}px`, maxWidth: '100%', flexShrink: 0 }}>
          {renderThemeHeaderAndRibbon()}
        </div>
      )}

      {/* Walnut-and-Brass Loom Bezel containing 6x8 Letter Lattice + Silk Thread SVG */}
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
          ref={loomRef}
          data-golden-loom="true"
          onPointerMove={handleLoomPointerMove}
          onPointerUp={(e) => finishLoomPointer(e, false)}
          onPointerCancel={(e) => finishLoomPointer(e, true)}
          style={{
            position: 'relative',
            width: `${gridW}px`,
            height: `${gridH}px`,
            backgroundColor: '#F6EFE0',
            border: '1px solid #C6A45B',
            boxShadow: 'inset 0 1px 6px rgba(60, 40, 18, 0.14)',
            touchAction: 'none',
          }}
        >
          {/* Continuous Silk-Thread Ribbon Layer (Spangram Gold + Theme Teal + Live Trace Cobalt) */}
          <svg
            width={gridW}
            height={gridH}
            viewBox={`0 0 ${gridW} ${gridH}`}
            aria-hidden="true"
            style={{
              position: 'absolute',
              inset: 0,
              pointerEvents: 'none',
            }}
          >
            {/* Found Theme Word Ribbons (Burnished Teal-Emerald) */}
            {activePuzzle.themeWords.map((tw) => {
              const up = tw.word.toUpperCase();
              if (!state.foundWords.includes(up)) return null;
              const pts = toSvgPoints(tw.path);
              return (
                <g key={`ribbon-${up}`} data-found-ribbon="theme" data-word={up}>
                  <polyline
                    points={pts}
                    fill="none"
                    stroke="#1E6B6B"
                    strokeWidth={Math.max(9, Math.round(tilePitch * 0.26))}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    opacity="0.88"
                  />
                  <polyline
                    points={pts}
                    fill="none"
                    stroke="#63B4AE"
                    strokeWidth={Math.max(3, Math.round(tilePitch * 0.08))}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    opacity="0.65"
                  />
                </g>
              );
            })}

            {/* Found Golden Thread Spangram Ribbon (Antique Gold Edge-to-Edge!) */}
            {state.spangramFound && (
              <g data-found-ribbon="spangram" data-word={activePuzzle.spangram.word}>
                <polyline
                  points={toSvgPoints(activePuzzle.spangram.path)}
                  fill="none"
                  stroke="#9C6A10"
                  strokeWidth={Math.max(11, Math.round(tilePitch * 0.3))}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <polyline
                  points={toSvgPoints(activePuzzle.spangram.path)}
                  fill="none"
                  stroke="#E5B647"
                  strokeWidth={Math.max(5.5, Math.round(tilePitch * 0.16))}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </g>
            )}

            {/* Active Drag / Tap-Chain Thread (Warm Architect's Cobalt) */}
            {activePath.length >= 2 && (
              <polyline
                data-active-ribbon="true"
                points={toSvgPoints(activePath)}
                fill="none"
                stroke={PRINT_PALETTE.cobalt}
                strokeWidth={Math.max(7, Math.round(tilePitch * 0.2))}
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity="0.78"
              />
            )}

            {/* Non-Spoiler Tier-1 Dashed Brass Halos + Tier-2 Start Compass Ring */}
            {Array.from(hintInfo.haloKeys).map((hk) => {
              const [rStr, cStr] = hk.split(',');
              const r = Number(rStr);
              const c = Number(cStr);
              const isStart = hintInfo.startKey === hk;
              const rad = Math.max(14, Math.round(tilePitch * 0.43));
              return (
                <g key={`halo-${hk}`} data-hint-halo={hk} data-hint-start={isStart ? 'true' : 'false'}>
                  <circle
                    cx={tileCenterX(c)}
                    cy={tileCenterY(r)}
                    r={rad}
                    fill="rgba(212, 154, 42, 0.14)"
                    stroke="#B07A12"
                    strokeWidth="2.2"
                    strokeDasharray="5 3"
                  />
                  {isStart && (
                    <circle
                      cx={tileCenterX(c)}
                      cy={tileCenterY(r)}
                      r={rad - 4}
                      fill="none"
                      stroke="#7D4E07"
                      strokeWidth="2.4"
                    />
                  )}
                </g>
              );
            })}
          </svg>

          {/* Interactive 6x8 Letter Disc Lattice */}
          {activePuzzle.grid.map((rowStr, r) =>
            rowStr.split('').map((letter, c) => {
              const key = coordKey(r, c);
              const locked = lockedTiles.get(key);
              const isSelected = activePathKeys.has(key);
              const isTip =
                activePath.length > 0 &&
                activePath[activePath.length - 1][0] === r &&
                activePath[activePath.length - 1][1] === c;
              const isFocused = focusedCoord?.[0] === r && focusedCoord?.[1] === c;
              const isHinted = hintInfo.haloKeys.has(key);
              const isHintStart = hintInfo.startKey === key;

              const discSize = Math.max(28, Math.round(tilePitch * 0.78));
              const discBg =
                locked?.kind === 'spangram'
                  ? '#F8E2A0'
                  : locked?.kind === 'theme'
                    ? '#D4ECEA'
                    : isSelected
                      ? PRINT_PALETTE.cobalt
                      : isHintStart
                        ? '#F9E7B6'
                        : 'transparent';
              const discBorder =
                locked?.kind === 'spangram'
                  ? '2px solid #9A680E'
                  : locked?.kind === 'theme'
                    ? '2px solid #1E6B6B'
                    : isTip
                      ? '2.5px solid #E5B647'
                      : isSelected
                        ? `2px solid ${PRINT_PALETTE.cobalt}`
                        : isFocused
                          ? `2px dashed ${PRINT_PALETTE.cobalt}`
                          : '1.5px solid transparent';
              const textColor =
                locked?.kind === 'spangram'
                  ? '#241704'
                  : locked?.kind === 'theme'
                    ? '#0F3838'
                    : isSelected
                      ? PRINT_PALETTE.inkOnAccent
                      : PUZZLE_CSS_TOKENS.ink;

              return (
                <button
                  key={key}
                  type="button"
                  data-thread-tile={key}
                  data-tile-letter={letter}
                  data-tile-state={
                    locked?.kind ?? (isSelected ? 'active' : isHinted ? 'hinted' : 'open')
                  }
                  aria-label={`Letter ${letter}, row ${r + 1} col ${c + 1}${
                    locked ? `, found in ${locked.word}` : isSelected ? ', selected' : ''
                  }`}
                  onPointerDown={(e) => handleTilePointerDown(e, r, c)}
                  onClick={() => handleTileClickFallback(r, c)}
                  style={{
                    position: 'absolute',
                    left: `${gridPadPx + c * tilePitch}px`,
                    top: `${gridPadPx + r * tilePitch}px`,
                    width: `${tilePitch}px`,
                    height: `${tilePitch}px`,
                    padding: 0,
                    margin: 0,
                    border: 'none',
                    background: 'transparent',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: locked ? 'default' : 'pointer',
                    touchAction: 'none',
                  }}
                >
                  <span
                    style={{
                      width: `${discSize}px`,
                      height: `${discSize}px`,
                      borderRadius: '50%',
                      backgroundColor: discBg,
                      border: discBorder,
                      boxSizing: 'border-box',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                      fontSize: `${Math.max(16, Math.min(24, Math.round(tilePitch * 0.43)))}px`,
                      fontWeight: 800,
                      color: textColor,
                      lineHeight: 1,
                      transition: 'background-color 120ms ease, transform 120ms ease',
                      transform: isTip ? 'scale(1.08)' : 'scale(1)',
                    }}
                  >
                    {letter}
                  </span>
                </button>
              );
            }),
          )}
        </div>
      </div>

      {/* Landscape Right Workbench Rail OR Portrait Bottom Control Rail */}
      <div
        style={{
          width: isLandscape ? `${landscapeRailW}px` : `${gridW + bezelPadPx * 2 + 4}px`,
          maxWidth: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: isLandscape ? '10px' : '6px',
          flexShrink: 0,
        }}
      >
        {isLandscape && renderThemeHeaderAndRibbon()}
        {renderSpoolAndActions()}
      </div>
    </div>
  );
};
