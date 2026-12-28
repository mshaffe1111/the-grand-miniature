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
  getCachedLazyLanternGallery,
  isCampaignPuzzleId,
  loadLazyLanternGallery,
  useLazyReplayExtras,
} from '../content/lazyReplayLoader';
import {
  PRINT_PALETTE,
  PRINT_TYPOGRAPHY,
  type PuzzlePageProps,
} from '../../contracts';
import {
  applyLanternHint,
  computeLanternProgressPercent,
  createInitialLanternState,
  evaluateLanternGallery,
  getLanternGallerySeedPool,
  getPillarTarget,
  hydrateLanternState,
  isPillarChar,
  LANTERN_GALLERY_WIT,
  redoLanternGallery,
  setLanternTool,
  tapLanternCell,
  undoLanternGallery,
  type LanternGalleryData,
  type LanternGalleryState,
} from './engine';

const LONG_PRESS_MS = 380;

const VOL4_BERTH_WIT = {
  halfwayQuip: 'Warm berth glow spreading down the sleeper car—mind zero partitions.',
  glareWarnQuip: 'Two berth lamps shine straight at each other—dim one.',
  pillarWarnQuip: 'Check the compartment number—one partition is overlit.',
  winQuip: 'Eleven brass berth lamps lit cleanly—not a dark step in the car!',
};

function getLanternBoardWit(boardId: string) {
  return boardId.startsWith('v4-') ? VOL4_BERTH_WIT : LANTERN_GALLERY_WIT;
}

/** [P1-MAJOR-VOL04-WORLD-COPY-BLEED] & Round 44 P2: Scrub ANY Arcade/Cloister/Wing/Gallery/Tower/Vault title on bonus boards played inside Vol. 4 or Vol. 5! */
function formatLanternTitleForVol(title: string, isVol4: boolean, isVol5 = false): string {
  if (!isVol4 && !isVol5) return title;
  if (isVol5) {
    return title
      .replace(/\b(East Cloister|West Wing|Cloister|Gallery|Cathedral|Atrium|Rotunda|Vault|Hall|Wing)\b/gi, 'Glasshouse Walk')
      .replace(/\bLantern\b/gi, 'Starlight');
  }
  return title
    .replace(/East Cloister Walk|East Cloister|West Wing Walk|West Wing/gi, 'Sleeper Corridor')
    .replace(/\b(Cloister|Gallery|Cathedral|Atrium|Rotunda|Conservatory|Tower|Vault|Alcove|Hall|Wing)\b/gi, 'Sleeper Car');
}

function formatLanternSolvedToast(board: LanternGalleryData, isVol4: boolean): string {
  if (!isVol4) return board.revealToast ?? LANTERN_GALLERY_WIT.winQuip;
  if (board.id.startsWith('v4-')) return board.revealToast ?? VOL4_BERTH_WIT.winQuip;
  const raw = board.revealToast ?? VOL4_BERTH_WIT.winQuip;
  return raw
    .replace(/East Cloister Walk|East Cloister|West Wing Walk|West Wing/gi, 'Sleeper Corridor')
    .replace(/\b(Cloister|Gallery|Cathedral|Atrium|Rotunda|Conservatory|Tower|Vault|Wing)\b/gi, 'Sleeper Corridor')
    .replace(/\bhall\b/gi, 'sleeper car');
}

export const LanternGalleryView: React.FC<
  PuzzlePageProps<LanternGalleryData, LanternGalleryState>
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
  const baseSeedPool = useMemo(() => getLanternGallerySeedPool(puzzle), [puzzle]);
  const { extras: pack11Boards, loading: lazyLoading } = useLazyReplayExtras(
    isCampaignPuzzleId(puzzle.id),
    () => getCachedLazyLanternGallery(),
    () => loadLazyLanternGallery(),
    `lg-lazy:${puzzle.id}`,
  );
  const seedPool = useMemo(() => {
    if (pack11Boards.length === 0) return baseSeedPool;
    const seen = new Set(baseSeedPool.map((b) => b.id));
    return [...baseSeedPool, ...pack11Boards.filter((b) => !seen.has(b.id))];
  }, [baseSeedPool, pack11Boards]);
  const [state, setState] = useState<LanternGalleryState>(() => {
    const idx = resolveSavedBoardIndex(seedPool, savedState);
    return hydrateLanternState(seedPool[idx] ?? puzzle, savedState, idx);
  });
  const deepLgHydratedForRef = useRef<string | null>(null);
  useEffect(() => {
    if (lazyLoading || deepLgHydratedForRef.current === puzzle.id) return;
    deepLgHydratedForRef.current = puzzle.id;
    const savedIdx = resolveSavedBoardIndex(seedPool, savedState);
    if (savedIdx >= baseSeedPool.length && savedIdx < seedPool.length) {
      const targetBoard = seedPool[savedIdx] ?? puzzle;
      const next = hydrateLanternState(targetBoard, savedState, savedIdx);
      setState(next);
      stateRef.current = next;
      activePuzzleRef.current = targetBoard;
      solvedFiredRef.current = evaluateLanternGallery(next, targetBoard).isSolved;
    }
  }, [baseSeedPool.length, lazyLoading, puzzle, savedState, seedPool]);

  const replayIndex = Math.min(Math.max(0, state.replayIndex ?? 0), Math.max(0, seedPool.length - 1));
  const activePuzzle = seedPool[replayIndex] ?? puzzle;
  const evaluation = useMemo(
    () => evaluateLanternGallery(state, activePuzzle),
    [activePuzzle, state],
  );

  const [hintCellKey, setHintCellKey] = useState<string | null>(null);
  const [kbCursor, setKbCursor] = useState<{ r: number; c: number } | null>(null);
  const kbCursorRef = useRef<{ r: number; c: number } | null>(kbCursor);
  kbCursorRef.current = kbCursor;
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
    isSolvedNow: evaluation.isSolved,
    healKey: `${puzzle.id}:${replayIndex}`,
    getEnvelope: () => withBoardSaveStamp({ ...stateRef.current, replayIndex }, activePuzzleRef.current.id),
    getProgressPercent: () =>
      computeLanternProgressPercent(stateRef.current, activePuzzleRef.current),
    onStateChange,
    paused: lazyLoading && (savedState?.replayIndex ?? 0) >= baseSeedPool.length,
  });
  activePuzzleRef.current = activePuzzle;
  const solvedFiredRef = useRef(evaluation.isSolved);
  const halfwayFiredRef = useRef(false);
  const startedAtRef = useRef(Date.now());
  const prevSavedStateRef = useRef<LanternGalleryState | null | undefined>(savedState);
  const timersRef = useRef<number[]>([]);
  const longPressRef = useRef<{ timer: number | null; triggered: boolean }>({
    timer: null,
    triggered: false,
  });

  const clearTimers = useCallback(() => {
    for (const id of timersRef.current) window.clearTimeout(id);
    timersRef.current = [];
    if (longPressRef.current.timer !== null) {
      window.clearTimeout(longPressRef.current.timer);
      longPressRef.current.timer = null;
    }
  }, []);

  const schedule = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  useEffect(() => () => clearTimers(), [clearTimers]);

  // Measure live stage area via ResizeObserver for crisp 44-50px square cells across all viewports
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
    return () => window.clearTimeout(t);
  }, []);

  const hydratedPuzzleIdRef = useRef<string>(puzzle.id);
  useEffect(() => {
    if (hydratedPuzzleIdRef.current === puzzle.id) return;
    hydratedPuzzleIdRef.current = puzzle.id;
    clearTimers();
    const idx = resolveSavedBoardIndex(seedPool, savedState);
    const targetBoard = seedPool[idx] ?? puzzle;
    const next = hydrateLanternState(targetBoard, savedState, idx);
    setState(next);
    stateRef.current = next;
    activePuzzleRef.current = targetBoard;
    setHintCellKey(null);
    setNoticeText('');
    solvedFiredRef.current = evaluateLanternGallery(next, targetBoard).isSolved;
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
      stateRef.current.cells.some((row) => row.some((c) => c !== 'empty')) ||
      evaluateLanternGallery(stateRef.current, puz).lanternCount > 0 ||
      stateRef.current.replayIndex > 0 ||
      solvedFiredRef.current;
    if (prevSaved != null && savedState == null && hasProgress) {
      clearTimers();
      solvedFiredRef.current = false;
      halfwayFiredRef.current = false;
      setHintCellKey(null);
      setNoticeText('');
      startedAtRef.current = Date.now();
      const curIdx = Math.min(Math.max(0, stateRef.current.replayIndex ?? 0), Math.max(0, seedPool.length - 1));
      const curBoard = seedPool[curIdx] ?? activePuzzleRef.current ?? puzzle;
      const fresh = createInitialLanternState(curBoard, curIdx);
      stateRef.current = fresh;
      activePuzzleRef.current = curBoard;
      setState(fresh);
    }
  }, [clearTimers, puzzle, savedState, seedPool]);

  // Direct-grid optical tapping — zero OS or bottom keyboard needed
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
    (next: LanternGalleryState, boardOverride?: LanternGalleryData) => {
      const targetBoard = boardOverride ?? activePuzzleRef.current;
      const ev = evaluateLanternGallery(next, targetBoard);
      const finalState: LanternGalleryState = ev.isSolved
        ? { ...next, solvedBoardIds: appendSolvedBoardId(next.solvedBoardIds, targetBoard.id) }
        : next;
      stateRef.current = finalState;
      activePuzzleRef.current = targetBoard;
      setState(finalState);
      onStateChange(
        withBoardSaveStamp(finalState, targetBoard.id),
        computeLanternProgressPercent(finalState, targetBoard),
      );

      const targetWit = getLanternBoardWit(targetBoard.id);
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
            summaryLine: formatLanternSolvedToast(targetBoard, puzzle.id.startsWith('v4-') || targetBoard.id.startsWith('v4-')),
          });
        }
      } else {
        solvedFiredRef.current = false;
        if (ev.glarePairs.length > 0) {
          showNotice(targetWit.glareWarnQuip, 2400);
        } else if (ev.overlitPillars.length > 0) {
          showNotice(targetWit.pillarWarnQuip, 2400);
        } else if (
          !halfwayFiredRef.current &&
          ev.litOpenCells >= Math.ceil(ev.totalOpenCells * 0.55) &&
          ev.darkLeftCount > 0
        ) {
          halfwayFiredRef.current = true;
          showNotice(targetWit.halfwayQuip, 2200);
        }
      }
    },
    [onPlayFoley, onSolved, onStateChange, puzzle.id, showNotice],
  );

  // Full multi-step Undo & Redo (even post-solve!)
  useEffect(() => {
    onCapabilitiesChange({
      canUndo: state.undoStack.length > 0,
      canRedo: state.redoStack.length > 0,
      canHint: !evaluation.isSolved,
      isZoomed: false,
    });
  }, [evaluation.isSolved, onCapabilitiesChange, state.redoStack.length, state.undoStack.length]);

  const isVol4Berths = puzzle.id.startsWith('v4-') || activePuzzle.id.startsWith('v4-');
  const activeWit = getLanternBoardWit(isVol4Berths ? 'v4-berths' : activePuzzle.id);

  useEffect(() => {
    const boardTag = '';
    if (evaluation.isSolved) {
      // [P0-VETO4-VOL04-P10-SOLVED-CLIP]: Keep top strip text concise (<= 42c) so Landscape 844x390 right rail
      // never wraps 3-4 lines or clips Next Page ->; full revealToast renders cleanly in the stage notice bar!
      onContextStripChange({
        label: isVol4Berths ? `BERTH LANTERNS${boardTag}` : `LANTERN GALLERY${boardTag}`,
        text: isVol4Berths
          ? 'All berth lamps lit — zero glare!'
          : 'Every corridor bathed in amber — zero glare!',
        counter: '0 DARK',
      });
    } else if (evaluation.glarePairs.length > 0) {
      onContextStripChange({
        label: `LAMP GLARE${boardTag}`,
        text: activeWit.glareWarnQuip,
        counter: `${evaluation.darkLeftCount} DARK`,
      });
    } else if (evaluation.overlitPillars.length > 0) {
      onContextStripChange({
        label: isVol4Berths ? `BERTH COUNT${boardTag}` : `PILLAR COUNT${boardTag}`,
        text: activeWit.pillarWarnQuip,
        counter: `${evaluation.darkLeftCount} DARK`,
      });
    } else {
      onContextStripChange({
        label: isVol4Berths ? `BERTH LANTERNS${boardTag}` : `GALLERY${boardTag}`,
        text: isVol4Berths
          ? 'Tap sleeper berths to light every compartment without glare.'
          : 'Tap open tiles to light every hall without lamp glare.',
        counter: `${evaluation.darkLeftCount} DARK`,
      });
    }
  }, [
    activeWit.glareWarnQuip,
    activeWit.pillarWarnQuip,
    evaluation.darkLeftCount,
    evaluation.glarePairs.length,
    evaluation.isSolved,
    evaluation.overlitPillars.length,
    isVol4Berths,
    onContextStripChange,
    replayIndex,
    seedPool.length,
  ]);

  const handleJumpToHall = useCallback(
    (targetIdx: number) => {
      if (seedPool.length === 0) return;
      const clampedIdx = Math.min(Math.max(0, targetIdx), seedPool.length - 1);
      const curBoard = activePuzzleRef.current;
      const curSolved = evaluateLanternGallery(stateRef.current, curBoard).isSolved;
      const solvedIds = curSolved
        ? appendSolvedBoardId(stateRef.current.solvedBoardIds, curBoard.id)
        : stateRef.current.solvedBoardIds ?? [];
      const nextBoard = seedPool[clampedIdx] ?? puzzle;
      clearTimers();
      solvedFiredRef.current = false;
      halfwayFiredRef.current = false;
      setHintCellKey(null);
      setNoticeText('');
      startedAtRef.current = Date.now();
      onPlayFoley('page_flip');
      persistState(
        { ...createInitialLanternState(nextBoard, clampedIdx), solvedBoardIds: solvedIds },
        nextBoard,
      );
      publishBoardPoolSummary(puzzle.id, {
        currentIndex: clampedIdx,
        total: seedPool.length,
        items: seedPool.map((b, idx) => ({
          index: idx,
          id: b.id,
          title: sanitizeBoardTitle(b.title) || `Lantern #${idx + 1}`,
          difficulty: b.difficulty,
          solved: solvedIds.includes(b.id),
        })),
      });
    },
    [clearTimers, onPlayFoley, persistState, puzzle, seedPool],
  );

  const handlePlayNextHall = useCallback(() => {
    if (seedPool.length <= 1) return;
    const curIdx = Math.min(Math.max(0, stateRef.current.replayIndex ?? 0), seedPool.length - 1);
    const curBoard = activePuzzleRef.current;
    const curSolved = evaluateLanternGallery(stateRef.current, curBoard).isSolved;
    const mergedSolved = new Set<string>([
      ...(stateRef.current.solvedBoardIds ?? []),
      ...getSolvedBoardIdsForPuzzle(puzzle.id),
    ]);
    if (curSolved) mergedSolved.add(curBoard.id);
    const nextIdx = pickNextSequentialBoardIndex(seedPool, curIdx, Array.from(mergedSolved));
    handleJumpToHall(nextIdx);
  }, [handleJumpToHall, puzzle.id, seedPool]);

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

  const lgSummaryItems = useMemo(() => {
    const solvedSet = new Set(mergedSolvedIds);
    const isVol4 = puzzle.id.startsWith('v4-');
    const isVol5 = puzzle.id.startsWith('v5-');
    return seedPool.map((b, idx) => ({
      index: idx,
      id: b.id,
      title: sanitizeBoardTitle(formatLanternTitleForVol(b.title, isVol4, isVol5)) || `Lantern #${idx + 1}`,
      difficulty: b.difficulty,
      solved: solvedSet.has(b.id),
    }));
  }, [mergedSolvedIds, puzzle.id, seedPool]);

  useBoardSessionBridge({
    puzzleId: puzzle.id,
    currentIndex: replayIndex,
    nextIndex: nextSequentialIdx,
    items: lgSummaryItems,
    isCurrentSolved: evaluation.isSolved,
    lazyLoading,
    onJumpToBoard: handleJumpToHall,
  });

  useEffect(() => {
    registerHandle({
      requestHint() {
        const res = applyLanternHint(stateRef.current, activePuzzleRef.current);
        if (res.action === 'already-solved' || !res.cell) return;
        onPlayFoley('hint_rustle');
        setHintCellKey(`${res.cell.r},${res.cell.c}`);
        schedule(() => setHintCellKey(null), 1100);
        showNotice(
          res.action === 'removed-wrong'
            ? 'Hint: Dimmed one misplaced lantern.'
            : 'Hint: Lit one key Tiffany brass lantern.',
          1800,
        );
        persistState(res.state);
      },
      undo() {
        if (stateRef.current.undoStack.length === 0) return;
        onPlayFoley('ui_click');
        persistState(undoLanternGallery(stateRef.current));
      },
      redo() {
        if (stateRef.current.redoStack.length === 0) return;
        onPlayFoley('ui_click');
        persistState(redoLanternGallery(stateRef.current));
      },
      reset() {
        clearTimers();
        solvedFiredRef.current = false;
        halfwayFiredRef.current = false;
        setHintCellKey(null);
        setNoticeText('');
        startedAtRef.current = Date.now();
        onPlayFoley('page_flip');
        persistState(createInitialLanternState(activePuzzleRef.current, replayIndex), activePuzzleRef.current);
      },
      zoomReset() {
        // Fits natively without zoom
      },
    });
    return () => registerHandle(null);
  }, [clearTimers, onPlayFoley, persistState, registerHandle, replayIndex, schedule, showNotice]);

  const handleCellAction = useCallback(
    (r: number, c: number, forceDarkToggle = false) => {
      const res = tapLanternCell(stateRef.current, activePuzzleRef.current, r, c, {
        forceDarkToggle,
      });
      if (!res.changed) return;

      const prevEval = evaluateLanternGallery(stateRef.current, activePuzzleRef.current);
      const nextEval = evaluateLanternGallery(res.state, activePuzzleRef.current);
      const wallClueJustSatisfied =
        Object.values(nextEval.pillarByKey).filter((p) => p.status === 'satisfied').length >
        Object.values(prevEval.pillarByKey).filter((p) => p.status === 'satisfied').length;
      if (nextEval.glarePairs.length > 0 && res.nextValue === 'lantern') {
        onPlayFoley('error_thud', { volume: 0.7 });
      } else if (res.nextValue === 'lantern') {
        onPlayFoley(
          'glass_lantern_chime',
          wallClueJustSatisfied ? { volume: 0.88, pitchRate: 1.08 } : { volume: 0.8, pitchRate: 1.04 },
        );
      } else if (res.nextValue === 'mark-dark') {
        onPlayFoley('pencil_tap', { volume: 0.55, pitchRate: 0.96 });
      } else {
        onPlayFoley('ui_click');
      }
      persistState(res.state);
    },
    [onPlayFoley, persistState],
  );

  // Clear keyboard cursor on puzzle/board switch
  useEffect(() => {
    setKbCursor(null);
  }, [activePuzzle.id]);

  // Desktop keyboard play: Arrow grid cursor + Space/L (lantern) + X (dark mark) + Backspace (clear)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || solvedFiredRef.current) return;
      const puz = activePuzzleRef.current;
      const rows = puz.rows;
      const cols = puz.cols;
      if (rows <= 0 || cols <= 0) return;

      const findFirstOpen = (): { r: number; c: number } => {
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            if (!isPillarChar(puz.grid[r]?.[c])) return { r, c };
          }
        }
        return { r: 0, c: 0 };
      };

      if (e.key === 'ArrowUp' || e.key === 'ArrowDown' || e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        const base = kbCursorRef.current ?? findFirstOpen();
        const dr = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0;
        const dc = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
        const nr = Math.max(0, Math.min(rows - 1, base.r + dr));
        const nc = Math.max(0, Math.min(cols - 1, base.c + dc));
        setKbCursor({ r: nr, c: nc });
        return;
      }

      const cur = kbCursorRef.current;
      if (!cur || isPillarChar(puz.grid[cur.r]?.[cur.c])) return;
      const lower = e.key.toLowerCase();
      if (e.key === ' ' || lower === 'l') {
        e.preventDefault();
        handleCellAction(cur.r, cur.c, false);
      } else if (lower === 'x') {
        e.preventDefault();
        handleCellAction(cur.r, cur.c, true);
      } else if (e.key === 'Backspace' || e.key === 'Delete') {
        e.preventDefault();
        const mark = stateRef.current.cells[cur.r]?.[cur.c];
        if (mark === 'lantern') {
          handleCellAction(cur.r, cur.c, false);
        } else if (mark === 'mark-dark') {
          handleCellAction(cur.r, cur.c, true);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleCellAction]);

  // Responsive board sizing (44-50px square cells on 390x844, split rail on 844x390 Landscape!)
  const isTight = viewportMode === 'portrait-tight';
  const isLandscape = viewportMode === 'landscape';
  const isDesktop = viewportMode === 'desktop';

  const landscapeRailW = 176;
  const isWidePortraitGrid = !isDesktop && !isLandscape && activePuzzle.cols >= 8;
  const isSolvedWithNext = evaluation.isSolved && seedPool.length > 1;
  const bezelPadPx = isTight || isLandscape || isWidePortraitGrid ? 3 : 6;
  const bezelChromePx = bezelPadPx * 2 + 6;
  const sidePadPx = isWidePortraitGrid ? 2 : 6;
  const availW = isLandscape
    ? stageBox.width - landscapeRailW - 22 - bezelChromePx
    : stageBox.width - sidePadPx * 2 - bezelChromePx;
  // [P0-VETO4-VOL04-P10-SOLVED-CLIP] & [PASS41B-360-NEXTPAGE-4PX]: Reserve full solved footer height
  // (notice + 44px Next Board + >=10px margin) so Next Board & Next Page sit cleanly <= 650px at 360x660!
  const portraitReservePx = isSolvedWithNext
    ? isTight
      ? 124
      : 126
    : isTight
      ? 90
      : 104;
  const availH = isLandscape
    ? stageBox.height - (isSolvedWithNext ? 14 : 12) - bezelChromePx
    : stageBox.height - portraitReservePx - bezelChromePx;

  const computedCell = Math.floor(
    Math.min(availW / Math.max(1, activePuzzle.cols), availH / Math.max(1, activePuzzle.rows)),
  );
  const minCellPx = isTight && isSolvedWithNext ? 25 : isTight || isLandscape ? 28 : 34;
  const fallbackCell = isDesktop ? 50 : isLandscape ? 34 : isTight ? (isSolvedWithNext ? 29 : 39) : 46;
  const cellPx = Math.max(
    minCellPx,
    Math.min(isDesktop ? 54 : 50, computedCell > 22 ? computedCell : fallbackCell),
  );
  const boardW = cellPx * activePuzzle.cols;
  const boardH = cellPx * activePuzzle.rows;

  return (
    <div
      ref={containerRef}
      style={{
        display: 'flex',
        flexDirection: isLandscape ? 'row' : 'column',
        alignItems: 'center',
        justifyContent: isLandscape ? 'center' : 'flex-start',
        gap: isLandscape ? '10px' : isTight ? (isSolvedWithNext ? '2px' : '5px') : '7px',
        width: '100%',
        height: '100%',
        paddingTop: isTight ? '1px' : '4px',
        paddingBottom: isTight ? '1px' : '6px',
        paddingLeft: `${sidePadPx}px`,
        paddingRight: `${sidePadPx}px`,
        boxSizing: 'border-box',
        backgroundColor: PUZZLE_CSS_TOKENS.paper,
        color: PUZZLE_CSS_TOKENS.ink,
        fontFamily: PRINT_TYPOGRAPHY.uiFamily,
        userSelect: 'none',
        overflow: 'hidden',
      }}
    >
      <style>{`
        @keyframes fb-lg-glare {
          0%, 100% { opacity: 0.92; }
          50% { opacity: 0.48; }
        }
      `}</style>

      {/* Sculpted Walnut & Burnished-Brass Gallery Frame */}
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
        {/* Four miniature brass corner rivets */}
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
          aria-label={
            isVol4Berths
              ? `${formatLanternTitleForVol(activePuzzle.title, true)} sleeper-car berth grid`
              : `${activePuzzle.title} lantern gallery grid`
          }
          style={{
            position: 'relative',
            display: 'grid',
            gridTemplateColumns: `repeat(${activePuzzle.cols}, ${cellPx}px)`,
            gridTemplateRows: `repeat(${activePuzzle.rows}, ${cellPx}px)`,
            width: `${boardW}px`,
            height: `${boardH}px`,
            backgroundColor: '#2A1D15',
            borderWidth: '1px',
            borderStyle: 'solid',
            borderColor: '#9B7426',
            boxSizing: 'content-box',
          }}
        >
          {Array.from({ length: activePuzzle.rows }, (_, r) =>
            Array.from({ length: activePuzzle.cols }, (_, c) => {
              const ch = activePuzzle.grid[r]?.[c];
              const key = `${r},${c}`;

              if (isPillarChar(ch)) {
                const target = getPillarTarget(ch);
                const pEval = target !== null ? evaluation.pillarByKey[key] : null;
                const pColor =
                  pEval?.status === 'satisfied'
                    ? '#F0B841'
                    : pEval?.status === 'over'
                      ? PRINT_PALETTE.vermilion
                      : '#F7F3E9';

                return (
                  <div
                    key={key}
                    role="gridcell"
                    data-cell-kind="pillar"
                    data-pillar-status={pEval?.status ?? 'blind'}
                    aria-label={
                      target !== null
                        ? isVol4Berths
                          ? `Partition requiring ${target} berth lamps, currently ${pEval?.adjacentLanterns ?? 0}`
                          : `Pillar requiring ${target} lanterns, currently ${pEval?.adjacentLanterns ?? 0}`
                        : isVol4Berths
                          ? 'Sleeper-car mahogany partition'
                          : 'Stone gallery pillar'
                    }
                    style={{
                      width: `${cellPx}px`,
                      height: `${cellPx}px`,
                      boxSizing: 'border-box',
                      backgroundColor: '#1C1B19',
                      borderWidth: '0.5px',
                      borderStyle: 'solid',
                      borderColor: pEval?.status === 'satisfied' ? '#9B7426' : '#35302A',
                      boxShadow:
                        pEval?.status === 'satisfied'
                          ? 'inset 0 0 0 1.5px rgba(240, 184, 65, 0.55)'
                          : 'inset 0 1px 0 rgba(255, 255, 255, 0.12)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {target !== null ? (
                      <span
                        style={{
                          fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                          fontSize: `${Math.max(17, Math.min(23, Math.round(cellPx * 0.48)))}px`,
                          fontWeight: 800,
                          lineHeight: 1,
                          color: pColor,
                          transition: 'color 180ms ease',
                        }}
                      >
                        {target}
                      </span>
                    ) : (
                      /* Etched antique-brass 8-point rosette on unnumbered # piers (Pre-Mortem Guard #2) */
                      <svg
                        width={Math.round(cellPx * 0.52)}
                        height={Math.round(cellPx * 0.52)}
                        viewBox="0 0 24 24"
                        aria-hidden="true"
                      >
                        <circle
                          cx="12"
                          cy="12"
                          r="7.5"
                          fill="none"
                          stroke="#7D6229"
                          strokeWidth="1.2"
                          strokeOpacity={0.75}
                        />
                        <path
                          d="M12 4.5 L12 19.5 M4.5 12 L19.5 12 M6.8 6.8 L17.2 17.2 M17.2 6.8 L6.8 17.2"
                          stroke="#8F6E2E"
                          strokeWidth="1.15"
                          strokeOpacity={0.7}
                          strokeLinecap="round"
                        />
                        <circle cx="12" cy="12" r="2.2" fill="#8F6E2E" fillOpacity={0.8} />
                      </svg>
                    )}
                  </div>
                );
              }

              const mark = state.cells[r][c];
              const isLit = evaluation.litCounts[r][c] > 0;
              const isGlaring = evaluation.glareLanternKeys.has(key);
              const isHinted = hintCellKey === key;
              const isKbFocused = kbCursor?.r === r && kbCursor?.c === c;

              // Warm Sunburst Gold Tiffany light + subtle diagonal sun-ray hatching for monochrome clarity!
              const bgStyle: React.CSSProperties = isGlaring
                ? {
                    backgroundColor: '#FBE0DC',
                    backgroundImage:
                      'repeating-linear-gradient(-45deg, rgba(194, 59, 43, 0.14) 0px, rgba(194, 59, 43, 0.14) 2px, transparent 2px, transparent 8px)',
                  }
                : isLit
                  ? {
                      backgroundColor: '#FBF0C9',
                      backgroundImage:
                        'repeating-linear-gradient(-45deg, rgba(212, 154, 42, 0.16) 0px, rgba(212, 154, 42, 0.16) 2px, transparent 2px, transparent 8px)',
                    }
                  : {
                      backgroundColor: '#EAE2D0',
                      backgroundImage: 'none',
                    };

              return (
                <button
                  key={key}
                  type="button"
                  role="gridcell"
                  data-cell-kind="open"
                  data-row={r}
                  data-col={c}
                  data-cell-state={mark}
                  data-lit={isLit ? 'true' : 'false'}
                  data-glaring={isGlaring ? 'true' : undefined}
                  aria-label={`Row ${r + 1} Col ${c + 1}, ${
                    mark === 'lantern'
                      ? isGlaring
                        ? isVol4Berths
                          ? 'berth lamp with glare conflict'
                          : 'lantern with glare conflict'
                        : isVol4Berths
                          ? 'brass berth lamp'
                          : 'Tiffany lantern'
                      : mark === 'mark-dark'
                        ? 'marked dark'
                        : isLit
                          ? isVol4Berths
                            ? 'lit sleeper berth'
                            : 'illuminated floor'
                          : isVol4Berths
                            ? 'dark sleeper berth'
                            : 'dark floor'
                  }`}
                  onPointerDown={() => {
                    longPressRef.current.triggered = false;
                    if (longPressRef.current.timer !== null) {
                      window.clearTimeout(longPressRef.current.timer);
                    }
                    longPressRef.current.timer = window.setTimeout(() => {
                      longPressRef.current.triggered = true;
                      longPressRef.current.timer = null;
                      handleCellAction(r, c, true);
                    }, LONG_PRESS_MS);
                  }}
                  onPointerUp={() => {
                    if (longPressRef.current.timer !== null) {
                      window.clearTimeout(longPressRef.current.timer);
                      longPressRef.current.timer = null;
                    }
                  }}
                  onPointerLeave={() => {
                    if (longPressRef.current.timer !== null) {
                      window.clearTimeout(longPressRef.current.timer);
                      longPressRef.current.timer = null;
                    }
                  }}
                  onClick={() => {
                    if (longPressRef.current.triggered) {
                      longPressRef.current.triggered = false;
                      return;
                    }
                    handleCellAction(r, c, false);
                  }}
                  style={{
                    width: `${cellPx}px`,
                    height: `${cellPx}px`,
                    padding: 0,
                    margin: 0,
                    boxSizing: 'border-box',
                    borderWidth: isHinted || isKbFocused ? '2px' : '0.5px',
                    borderStyle: 'solid',
                    borderColor: isHinted || isKbFocused
                      ? PRINT_PALETTE.cobalt
                      : isGlaring
                        ? PRINT_PALETTE.vermilion
                        : isLit
                          ? '#D5B66E'
                          : '#C9BEA7',
                    ...bgStyle,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    position: 'relative',
                    transition: 'background-color 180ms ease',
                  }}
                >
                  {mark === 'lantern' && (
                    <svg
                      width={Math.round(cellPx * 0.72)}
                      height={Math.round(cellPx * 0.72)}
                      viewBox="0 0 32 32"
                      aria-hidden="true"
                      style={{
                        animation: isGlaring ? 'fb-lg-glare 700ms ease-in-out infinite' : 'none',
                      }}
                    >
                      {/* Warm Tiffany Skylight Halo */}
                      <circle
                        cx="16"
                        cy="16"
                        r="13.5"
                        fill={isGlaring ? 'rgba(194, 59, 43, 0.24)' : 'rgba(240, 184, 65, 0.34)'}
                      />
                      {/* Octagonal Stained-Glass Tiffany Lantern Body */}
                      <polygon
                        points="16,4.5 24,8.5 27.5,16 24,23.5 16,27.5 8,23.5 4.5,16 8,8.5"
                        fill={isGlaring ? PRINT_PALETTE.vermilion : '#F0B841'}
                        stroke={isGlaring ? '#6E140B' : '#5A3E10'}
                        strokeWidth="1.8"
                      />
                      {/* Inner Filigree Ribs & Luminous Core */}
                      <path
                        d="M16 4.5 L16 27.5 M4.5 16 L27.5 16 M8.5 8.5 L23.5 23.5 M23.5 8.5 L8.5 23.5"
                        stroke={isGlaring ? '#7A1910' : '#735318'}
                        strokeWidth="1"
                        strokeOpacity={0.55}
                      />
                      <circle
                        cx="16"
                        cy="16"
                        r="4.5"
                        fill={isGlaring ? '#FFE2DE' : '#FFF7D6'}
                        stroke={isGlaring ? '#8B1E12' : '#8F5E1E'}
                        strokeWidth="1.2"
                      />
                    </svg>
                  )}

                  {mark === 'mark-dark' && (
                    <span
                      aria-hidden="true"
                      style={{
                        fontFamily: PRINT_TYPOGRAPHY.uiFamily,
                        fontSize: `${Math.max(15, Math.round(cellPx * 0.38))}px`,
                        fontWeight: 700,
                        lineHeight: 1,
                        color: isLit ? '#8F6E2E' : '#6A6154',
                      }}
                    >
                      ×
                    </span>
                  )}
                </button>
              );
            }),
          )}

          {/* Crimson Glare-Beam Sightline Overlay (Instant 0.2s conflict readability!) */}
          {evaluation.glarePairs.length > 0 && (
            <svg
              width={boardW}
              height={boardH}
              viewBox={`0 0 ${boardW} ${boardH}`}
              aria-hidden="true"
              style={{
                position: 'absolute',
                inset: 0,
                pointerEvents: 'none',
                zIndex: 4,
              }}
            >
              {evaluation.glarePairs.map((pair) => {
                const x1 = (pair.a.c + 0.5) * cellPx;
                const y1 = (pair.a.r + 0.5) * cellPx;
                const x2 = (pair.b.c + 0.5) * cellPx;
                const y2 = (pair.b.r + 0.5) * cellPx;
                return (
                  <g key={pair.key} data-glare-beam={pair.key}>
                    <line
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke="#FAF6EC"
                      strokeWidth="5"
                      strokeOpacity={0.75}
                    />
                    <line
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke={PRINT_PALETTE.vermilion}
                      strokeWidth="2.8"
                      strokeDasharray="6 4"
                      style={{ animation: 'fb-lg-glare 700ms ease-in-out infinite' }}
                    />
                  </g>
                );
              })}
            </svg>
          )}
        </div>
      </div>

      {/* Sculpted Brass Control Ribbon (Bottom in Portrait/PC · Right Margin in Landscape!) */}
      <div
        style={{
          width: isLandscape ? `${landscapeRailW}px` : `${boardW + bezelPadPx * 2 + 4}px`,
          maxWidth: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: isTight && isSolvedWithNext ? '3px' : '6px',
          flexShrink: 0,
        }}
      >
        {/* Row 1: Monochrome-Safe DARK LEFT Tally + Single Pill-Free Lamp | Dark × Toggle
            ([P0-VETO4-VOL04-P10-SOLVED-CLIP]: Hide redundant 0 DARK LEFT row on tight/landscape solved view so Next Board fits with >=8px margin!) */}
        {!(evaluation.isSolved && (isTight || isLandscape)) && (
        <div
          style={{
            width: '100%',
            display: 'flex',
            flexDirection: isLandscape ? 'column' : 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px',
            borderTopWidth: '1.5px',
            borderBottomWidth: '1px',
            borderLeftWidth: '0px',
            borderRightWidth: '0px',
            borderStyle: 'solid',
            borderTopColor: '#C9A045',
            borderBottomColor: '#D6C8AC',
            borderLeftColor: 'transparent',
            borderRightColor: 'transparent',
            paddingTop: '4px',
            paddingBottom: '4px',
          }}
        >
          <div
            data-dark-left={evaluation.darkLeftCount}
            aria-live="polite"
            style={{
              fontFamily: PRINT_TYPOGRAPHY.displayFamily,
              fontSize: '13px',
              fontWeight: 800,
              letterSpacing: '0.05em',
              fontVariantNumeric: 'tabular-nums',
              color:
                evaluation.darkLeftCount === 0
                  ? PRINT_PALETTE.pressGreen
                  : evaluation.glarePairs.length > 0
                    ? PRINT_PALETTE.vermilion
                    : '#5A3E10',
              whiteSpace: 'nowrap',
            }}
          >
            {evaluation.darkLeftCount} DARK LEFT
          </div>

          {!evaluation.isSolved && (
            <div
              role="tablist"
              aria-label="Lantern tap mode"
              style={{ display: 'flex', alignItems: 'center', gap: '4px' }}
            >
              {(
                [
                  { id: 'lantern', label: 'Lamp' },
                  { id: 'mark-dark', label: 'Dark ×' },
                ] as const
              ).map((tab) => {
                const active = state.tool === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    data-lantern-tool={tab.id}
                    onClick={() => {
                      onPlayFoley('ui_click');
                      setState((prev) => {
                        const next = setLanternTool(prev, tab.id);
                        stateRef.current = next;
                        return next;
                      });
                    }}
                    style={{
                      minHeight: '44px',
                      padding: '0 12px',
                      borderTopWidth: '1px',
                      borderLeftWidth: '1px',
                      borderRightWidth: '1px',
                      borderBottomWidth: active ? '2.5px' : '1px',
                      borderStyle: 'solid',
                      borderTopColor: active ? '#C9A045' : '#C9BEA7',
                      borderLeftColor: active ? '#C9A045' : '#C9BEA7',
                      borderRightColor: active ? '#C9A045' : '#C9BEA7',
                      borderBottomColor: active ? '#735318' : '#C9BEA7',
                      backgroundColor: active ? '#EFE4CE' : PUZZLE_CSS_TOKENS.paper,
                      color: active ? '#5A3E10' : PUZZLE_CSS_TOKENS.graphite,
                      fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                      fontSize: '12.5px',
                      fontWeight: 800,
                      letterSpacing: '0.04em',
                      whiteSpace: 'nowrap',
                      cursor: 'pointer',
                    }}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>
        )}

        {/* Curator Editorial Quip / Glare Alert */}
        <div
          aria-live="polite"
          style={{
            minHeight: isTight && isSolvedWithNext ? '16px' : '20px',
            width: '100%',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '5px',
            textAlign: 'center',
            fontSize: '12px',
            fontWeight: 700,
            lineHeight: 1.2,
            color:
              evaluation.glarePairs.length > 0 || evaluation.overlitPillars.length > 0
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
                  padding: '0px 5px',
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
          <span data-lantern-notice="true">
            {noticeText ||
              (evaluation.isSolved
                ? formatLanternSolvedToast(activePuzzle, isVol4Berths)
                : isVol4Berths
                  ? `${evaluation.lanternCount} berth lamps lit · long-press for ×`
                  : `${evaluation.lanternCount} lanterns lit · long-press for ×`)}
          </span>
        </div>

        {/* Post-Solve Next Hall Switcher (steps smoothly across tier-ordered solver-proven boards!) */}
        {evaluation.isSolved && seedPool.length > 1 && (() => {
          const nextBoard = seedPool[nextSequentialIdx];
          const allSolved = seedPool.every((b) => mergedSolvedIds.includes(b.id));
          return (
            <button
              type="button"
              data-lantern-next="true"
              data-next-puzzle-btn="true"
              data-next-board-id={nextBoard?.id}
              data-next-board-index={nextSequentialIdx}
              data-next-difficulty={nextBoard?.difficulty ?? 'medium'}
              onClick={handlePlayNextHall}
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
