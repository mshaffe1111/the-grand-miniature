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
  getCachedLazyCrossWordles,
  isCampaignPuzzleId,
  loadLazyCrossWordles,
  useLazyReplayExtras,
} from '../content/lazyReplayLoader';
import {
  PRINT_PALETTE,
  PRINT_TYPOGRAPHY,
  type PuzzlePageProps,
} from '../../contracts';
import {
  applyCrossWordleHint,
  computeCrossWordleProgressPercent,
  createInitialCrossWordleState,
  CROSS_WORDLE_WIT,
  evaluateCrossWordle,
  getCrossWordleSeedPool,
  hydrateCrossWordleState,
  isScrewCell,
  redoCrossWordle,
  swapCrossWordleTiles,
  undoCrossWordle,
  type CrossWordleData,
  type CrossWordleState,
} from './engine';

type ClueBadgeKey = 'A0' | 'A2' | 'A4' | 'D0' | 'D2' | 'D4';

interface ClueBadgeMeta {
  key: ClueBadgeKey;
  shortLabel: string;
  direction: 'across' | 'down';
  index: number;
  clue: string;
}

export const CrossWordleView: React.FC<PuzzlePageProps<CrossWordleData, CrossWordleState>> = ({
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
  const baseSeedPool = useMemo(() => getCrossWordleSeedPool(puzzle), [puzzle]);
  const { extras: wave5Boards, loading: lazyLoading } = useLazyReplayExtras(
    isCampaignPuzzleId(puzzle.id),
    () => getCachedLazyCrossWordles(),
    () => loadLazyCrossWordles(),
    `cw-lazy:${puzzle.id}`,
  );
  const seedPool = useMemo(() => {
    if (wave5Boards.length === 0) return baseSeedPool;
    const seen = new Set(baseSeedPool.map((b) => b.id));
    return [...baseSeedPool, ...wave5Boards.filter((b) => !seen.has(b.id))];
  }, [baseSeedPool, wave5Boards]);
  const [state, setState] = useState<CrossWordleState>(() => {
    const idx = resolveSavedBoardIndex(seedPool, savedState);
    return hydrateCrossWordleState(seedPool[idx] ?? puzzle, savedState, idx);
  });
  const deepCwHydratedForRef = useRef<string | null>(null);
  useEffect(() => {
    if (lazyLoading || deepCwHydratedForRef.current === puzzle.id) return;
    deepCwHydratedForRef.current = puzzle.id;
    const savedIdx = resolveSavedBoardIndex(seedPool, savedState);
    if (savedIdx >= baseSeedPool.length && savedIdx < seedPool.length) {
      const targetBoard = seedPool[savedIdx] ?? puzzle;
      const next = hydrateCrossWordleState(targetBoard, savedState, savedIdx);
      setState(next);
      stateRef.current = next;
      activePuzzleRef.current = targetBoard;
      solvedFiredRef.current = evaluateCrossWordle(next, targetBoard).isSolved;
    }
  }, [baseSeedPool.length, lazyLoading, puzzle, savedState, seedPool]);

  const replayIndex = Math.min(Math.max(0, state.replayIndex ?? 0), Math.max(0, seedPool.length - 1));
  const activePuzzle = seedPool[replayIndex] ?? puzzle;
  const evaluation = useMemo(
    () => evaluateCrossWordle(state, activePuzzle),
    [activePuzzle, state],
  );

  const [selectedTile, setSelectedTile] = useState<[number, number] | null>(null);
  const [kbCursor, setKbCursor] = useState<[number, number] | null>(null);
  const [recentSwapKeys, setRecentSwapKeys] = useState<string[]>([]);
  const [activeClueKey, setActiveClueKey] = useState<ClueBadgeKey | null>(null);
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
      computeCrossWordleProgressPercent(stateRef.current, activePuzzleRef.current),
    onStateChange,
    paused: lazyLoading && (savedState?.replayIndex ?? 0) >= baseSeedPool.length,
  });
  activePuzzleRef.current = activePuzzle;
  const solvedFiredRef = useRef(evaluation.isSolved);
  const halfwayFiredRef = useRef(false);
  const startedAtRef = useRef(Date.now());
  const prevSavedStateRef = useRef<CrossWordleState | null | undefined>(savedState);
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
    const next = hydrateCrossWordleState(targetBoard, savedState, idx);
    setState(next);
    stateRef.current = next;
    activePuzzleRef.current = targetBoard;
    setSelectedTile(null);
    setRecentSwapKeys([]);
    setActiveClueKey(null);
    setNoticeText('');
    solvedFiredRef.current = evaluateCrossWordle(next, targetBoard).isSolved;
    halfwayFiredRef.current = false;
    startedAtRef.current = Date.now();
    prevSavedStateRef.current = savedState;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [puzzle.id]);

  // Guard against external Shell Clear Page / Play Again deleting savedState directly
  useEffect(() => {
    const prevSaved = prevSavedStateRef.current;
    prevSavedStateRef.current = savedState;
    const curEv = evaluateCrossWordle(stateRef.current, activePuzzleRef.current);
    const hasProgress =
      stateRef.current.swapsUsed > 0 ||
      stateRef.current.hintsUsed > 0 ||
      stateRef.current.undoStack.length > 0 ||
      stateRef.current.status !== 'playing' ||
      curEv.isSolved ||
      curEv.isLost ||
      stateRef.current.replayIndex > 0 ||
      solvedFiredRef.current;
    if (prevSaved != null && savedState == null && hasProgress) {
      clearTimers();
      solvedFiredRef.current = false;
      halfwayFiredRef.current = false;
      setSelectedTile(null);
      setKbCursor(null);
      setRecentSwapKeys([]);
      setActiveClueKey(null);
      setNoticeText('');
      startedAtRef.current = Date.now();
      const curIdx = Math.min(Math.max(0, stateRef.current.replayIndex ?? 0), Math.max(0, seedPool.length - 1));
      const curBoard = seedPool[curIdx] ?? activePuzzleRef.current ?? puzzle;
      const fresh = createInitialCrossWordleState(curBoard, curIdx);
      stateRef.current = fresh;
      activePuzzleRef.current = curBoard;
      setState(fresh);
      onStateChange(withBoardSaveStamp(fresh, curBoard.id), 0);
    }
  }, [clearTimers, onStateChange, puzzle, savedState, seedPool]);

  // Direct-grid tile swapping — zero OS or bottom keyboard needed!
  useEffect(() => {
    onKeyboardSpecChange({ kind: 'none' });
  }, [onKeyboardSpecChange]);

  const clueBadges: ClueBadgeMeta[] = useMemo(() => {
    const out: ClueBadgeMeta[] = [];
    const acrossMap = new Map(activePuzzle.words.across.map((w) => [w.row ?? 0, w.clue]));
    const downMap = new Map(activePuzzle.words.down.map((w) => [w.col ?? 0, w.clue]));
    for (const [idx, label] of [
      [0, '1A'],
      [2, '2A'],
      [4, '3A'],
    ] as const) {
      const clue = acrossMap.get(idx);
      if (clue) out.push({ key: `A${idx}` as ClueBadgeKey, shortLabel: label, direction: 'across', index: idx, clue });
    }
    for (const [idx, label] of [
      [0, '1D'],
      [2, '2D'],
      [4, '3D'],
    ] as const) {
      const clue = downMap.get(idx);
      if (clue) out.push({ key: `D${idx}` as ClueBadgeKey, shortLabel: label, direction: 'down', index: idx, clue });
    }
    return out;
  }, [activePuzzle.words]);

  const activeClueBadge = useMemo(
    () => clueBadges.find((b) => b.key === activeClueKey) ?? null,
    [activeClueKey, clueBadges],
  );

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
    (next: CrossWordleState, boardOverride?: CrossWordleData) => {
      const targetBoard = boardOverride ?? activePuzzleRef.current;
      const ev = evaluateCrossWordle(next, targetBoard);
      const finalState: CrossWordleState = ev.isSolved
        ? { ...next, solvedBoardIds: appendSolvedBoardId(next.solvedBoardIds, targetBoard.id) }
        : next;
      stateRef.current = finalState;
      activePuzzleRef.current = targetBoard;
      setState(finalState);
      onStateChange(
        withBoardSaveStamp(finalState, targetBoard.id),
        computeCrossWordleProgressPercent(finalState, targetBoard),
      );

      if (ev.isSolved) {
        setSelectedTile(null);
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
            summaryLine:
              finalState.swapsUsed <= targetBoard.minSwaps
                ? CROSS_WORDLE_WIT.winPerfectQuip
                : targetBoard.revealToast ?? CROSS_WORDLE_WIT.winQuip,
          });
        }
      } else if (ev.isLost) {
        setSelectedTile(null);
        onPlayFoley('error_thud');
        // Zero-spoiler law: NEVER reveal any unsolved words on loss!
        setNoticeText(CROSS_WORDLE_WIT.outOfSwapsQuip);
      } else {
        solvedFiredRef.current = false;
        if (ev.swapsRemaining === 3) {
          showNotice(CROSS_WORDLE_WIT.lowSwapsQuip, 2400);
        } else if (
          !halfwayFiredRef.current &&
          ev.greenCount >= Math.ceil(ev.totalLetterTiles * 0.58)
        ) {
          halfwayFiredRef.current = true;
          showNotice(CROSS_WORDLE_WIT.halfwayQuip, 2200);
        }
      }
    },
    [onPlayFoley, onSolved, onStateChange, puzzle.id, showNotice],
  );

  // Full multi-step Undo & Redo during active play (disabled once lost or solved so Loss requires clean Try Again!)
  useEffect(() => {
    onCapabilitiesChange({
      canUndo: evaluation.status === 'playing' && state.undoStack.length > 0,
      canRedo: evaluation.status === 'playing' && state.redoStack.length > 0,
      canHint: evaluation.status === 'playing',
      isZoomed: false,
    });
  }, [evaluation.status, onCapabilitiesChange, state.redoStack.length, state.undoStack.length]);

  useEffect(() => {
    const boardTag = '';
    if (evaluation.isSolved) {
      onContextStripChange({
        label: `CROSS-WORDLE${boardTag}`,
        text: activePuzzle.id.startsWith('v4-')
          ? activePuzzle.revealToast ?? CROSS_WORDLE_WIT.winQuip
          : state.swapsUsed <= activePuzzle.minSwaps
            ? CROSS_WORDLE_WIT.winPerfectQuip
            : activePuzzle.revealToast ?? CROSS_WORDLE_WIT.winQuip,
        counter: `${state.swapsUsed}/${activePuzzle.parSwaps} SWAPS`,
      });
    } else if (evaluation.isLost) {
      onContextStripChange({
        label: `OUT OF SWAPS${boardTag}`,
        text: CROSS_WORDLE_WIT.outOfSwapsQuip,
        counter: '0 LEFT',
      });
    } else {
      onContextStripChange({
        label: `CROSS-WORDLE${boardTag}`,
        text: 'Tap two unlocked tiles to swap and align all 6 words.',
        counter: `${evaluation.swapsRemaining} SWAPS`,
      });
    }
  }, [
    activePuzzle.id,
    activePuzzle.minSwaps,
    activePuzzle.parSwaps,
    activePuzzle.revealToast,
    evaluation.isLost,
    evaluation.isSolved,
    evaluation.swapsRemaining,
    onContextStripChange,
    replayIndex,
    seedPool.length,
    state.swapsUsed,
  ]);

  const handleRetryBoard = useCallback(() => {
    clearTimers();
    solvedFiredRef.current = false;
    halfwayFiredRef.current = false;
    setSelectedTile(null);
    setKbCursor(null);
    setRecentSwapKeys([]);
    setActiveClueKey(null);
    setNoticeText('');
    startedAtRef.current = Date.now();
    onPlayFoley('page_flip');
    const targetBoard = activePuzzleRef.current;
    const targetIdx = Math.min(
      Math.max(0, stateRef.current.replayIndex ?? 0),
      Math.max(0, seedPool.length - 1),
    );
    persistState(
      {
        ...createInitialCrossWordleState(targetBoard, targetIdx),
        ...(stateRef.current.solvedBoardIds?.length ? { solvedBoardIds: stateRef.current.solvedBoardIds } : {}),
      },
      targetBoard,
    );
  }, [clearTimers, onPlayFoley, persistState, seedPool.length]);

  const handleJumpToGalley = useCallback(
    (targetIdx: number) => {
      if (seedPool.length === 0) return;
      const clampedIdx = Math.min(Math.max(0, targetIdx), seedPool.length - 1);
      const curBoard = activePuzzleRef.current;
      const curSolved = evaluateCrossWordle(stateRef.current, curBoard).isSolved;
      const solvedIds = curSolved
        ? appendSolvedBoardId(stateRef.current.solvedBoardIds, curBoard.id)
        : stateRef.current.solvedBoardIds ?? [];
      const nextBoard = seedPool[clampedIdx] ?? puzzle;
      clearTimers();
      solvedFiredRef.current = false;
      halfwayFiredRef.current = false;
      setSelectedTile(null);
      setRecentSwapKeys([]);
      setActiveClueKey(null);
      setNoticeText('');
      startedAtRef.current = Date.now();
      onPlayFoley('page_flip');
      persistState(
        { ...createInitialCrossWordleState(nextBoard, clampedIdx), solvedBoardIds: solvedIds },
        nextBoard,
      );
      publishBoardPoolSummary(puzzle.id, {
        currentIndex: clampedIdx,
        total: seedPool.length,
        items: seedPool.map((b, idx) => ({
          index: idx,
          id: b.id,
          title: sanitizeBoardTitle(b.title) || `Cross-Wordle #${idx + 1}`,
          difficulty: b.difficulty,
          solved: solvedIds.includes(b.id),
        })),
      });
    },
    [clearTimers, onPlayFoley, persistState, puzzle, seedPool],
  );

  const handlePlayNextGalley = useCallback(() => {
    if (seedPool.length <= 1) return;
    const curIdx = Math.min(Math.max(0, stateRef.current.replayIndex ?? 0), seedPool.length - 1);
    const curBoard = activePuzzleRef.current;
    const curSolved = evaluateCrossWordle(stateRef.current, curBoard).isSolved;
    const mergedSolved = new Set<string>([
      ...(stateRef.current.solvedBoardIds ?? []),
      ...getSolvedBoardIdsForPuzzle(puzzle.id),
    ]);
    if (curSolved) mergedSolved.add(curBoard.id);
    const nextIdx = pickNextSequentialBoardIndex(seedPool, curIdx, Array.from(mergedSolved));
    handleJumpToGalley(nextIdx);
  }, [handleJumpToGalley, puzzle.id, seedPool]);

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

  const cwArcadeSummaryItems = useMemo(() => {
    const solvedSet = new Set(mergedSolvedIds);
    return seedPool.map((b, idx) => ({
      index: idx,
      id: b.id,
      title: sanitizeBoardTitle(b.title) || `Cross-Wordle #${idx + 1}`,
      difficulty: b.difficulty,
      solved: solvedSet.has(b.id),
    }));
  }, [mergedSolvedIds, seedPool]);

  useBoardSessionBridge({
    puzzleId: puzzle.id,
    currentIndex: replayIndex,
    nextIndex: nextSequentialIdx,
    items: cwArcadeSummaryItems,
    isCurrentSolved: evaluation.isSolved,
    lazyLoading,
    onJumpToBoard: handleJumpToGalley,
  });

  useEffect(() => {
    registerHandle({
      requestHint() {
        const res = applyCrossWordleHint(stateRef.current, activePuzzleRef.current);
        if (!res.swapped) return;
        const [[r1, c1], [r2, c2]] = res.swapped;
        onPlayFoley('hint_rustle');
        setSelectedTile(null);
        setRecentSwapKeys([`${r1},${c1}`, `${r2},${c2}`]);
        schedule(() => setRecentSwapKeys([]), 520);
        showNotice('Hint: Locked a brass letter into place!', 1800);
        persistState(res.state);
      },
      undo() {
        const curEv = evaluateCrossWordle(stateRef.current, activePuzzleRef.current);
        if (curEv.status !== 'playing' || stateRef.current.undoStack.length === 0) return;
        onPlayFoley('ui_click');
        setSelectedTile(null);
        setNoticeText('');
        persistState(undoCrossWordle(stateRef.current, activePuzzleRef.current));
      },
      redo() {
        const curEv = evaluateCrossWordle(stateRef.current, activePuzzleRef.current);
        if (curEv.status !== 'playing' || stateRef.current.redoStack.length === 0) return;
        onPlayFoley('ui_click');
        setSelectedTile(null);
        setNoticeText('');
        persistState(redoCrossWordle(stateRef.current, activePuzzleRef.current));
      },
      reset() {
        handleRetryBoard();
      },
      zoomReset() {
        // Fits natively
      },
    });
    return () => registerHandle(null);
  }, [handleRetryBoard, onPlayFoley, persistState, registerHandle, schedule, showNotice]);

  const handleTileTap = useCallback((r: number, c: number) => {
    const puz = activePuzzleRef.current;
    const ev = evaluateCrossWordle(stateRef.current, puz);
    if (ev.status !== 'playing') return;
    if (isScrewCell(puz, r, c)) return;

    const fb = ev.feedback[r][c];
    if (fb === 'G') {
      onPlayFoley('pencil_tap', { volume: 0.4, pitchRate: 1.25 });
      showNotice('Emerald ✓ tiles are locked in exact position.', 1300);
      return;
    }

    if (!selectedTile) {
      setSelectedTile([r, c]);
      onPlayFoley('ivory_tile_clack', { volume: 0.74, pitchRate: 1.0 });
      return;
    }

    const [sr, sc] = selectedTile;
    if (sr === r && sc === c) {
      setSelectedTile(null);
      onPlayFoley('ivory_tile_clack', { volume: 0.68, pitchRate: 0.9 });
      return;
    }

    const res = swapCrossWordleTiles(stateRef.current, puz, [sr, sc], [r, c]);
    setSelectedTile(null);
    if (res.outcome.kind === 'swapped') {
      setRecentSwapKeys([`${sr},${sc}`, `${r},${c}`]);
      schedule(() => setRecentSwapKeys([]), 320);
      onPlayFoley('ivory_tile_clack', {
        volume: res.outcome.newlyLocked > 0 ? 0.82 : 0.78,
        pitchRate: res.outcome.newlyLocked >= 2 ? 1.12 : res.outcome.newlyLocked === 1 ? 1.05 : 0.96,
      });
      persistState(res.state);
    }
  }, [onPlayFoley, persistState, schedule, selectedTile, showNotice]);

  // Desktop PC keyboard navigation: Arrows move tile cursor, Enter/Space selects/swaps, Escape clears, 1-6 peeks clues!
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
      const puz = activePuzzleRef.current;
      const ev = evaluateCrossWordle(stateRef.current, puz);
      if (ev.status !== 'playing') return;

      if (e.key === 'Escape') {
        if (selectedTile || activeClueKey) {
          e.preventDefault();
          setSelectedTile(null);
          setActiveClueKey(null);
        }
        return;
      }

      if (e.key >= '1' && e.key <= '6') {
        const idx = Number(e.key) - 1;
        const badge = clueBadges[idx];
        if (badge) {
          e.preventDefault();
          onPlayFoley('ui_click');
          setActiveClueKey((prev) => (prev === badge.key ? null : badge.key));
        }
        return;
      }

      if (e.key === 'ArrowUp' || e.key === 'ArrowDown' || e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        const dr = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0;
        const dc = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
        let [r, c] = kbCursor ?? selectedTile ?? [0, 0];
        for (let step = 0; step < puz.rows * puz.cols; step++) {
          r = (r + dr + puz.rows) % puz.rows;
          c = (c + dc + puz.cols) % puz.cols;
          if (!isScrewCell(puz, r, c)) {
            setKbCursor([r, c]);
            break;
          }
        }
        return;
      }

      if (e.key === 'Enter' || e.key === ' ') {
        const target = kbCursor ?? selectedTile ?? [0, 0];
        if (!isScrewCell(puz, target[0], target[1])) {
          e.preventDefault();
          setKbCursor(target);
          handleTileTap(target[0], target[1]);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeClueKey, clueBadges, handleTileTap, kbCursor, onPlayFoley, selectedTile]);

  // Responsive board sizing (Portrait FIRST -> Landscape -> PC)
  const isTight = viewportMode === 'portrait-tight';
  const isLandscape = viewportMode === 'landscape';
  const isDesktop = viewportMode === 'desktop';

  const landscapeRailW = 216;
  const bezelPadPx = isTight || isLandscape ? 5 : 7;
  // Exact outer + inner chrome: bezelPad*2 + outer border 4px + inner pad 10px + inner border 2px = bezelPad*2 + 16
  const bezelChromePx = bezelPadPx * 2 + 16;
  const gridGapPx = isTight || isLandscape ? 4 : 6;
  const availW = isLandscape
    ? stageBox.width - landscapeRailW - 22 - bezelChromePx
    : stageBox.width - 14 - bezelChromePx;
  const availH = isLandscape
    ? stageBox.height - 14 - bezelChromePx
    : stageBox.height - (isTight ? 148 : 168) - bezelChromePx;

  const computedTile = Math.floor((Math.min(availW, availH) - gridGapPx * 4) / 5);
  const fallbackTile = isDesktop ? 62 : isLandscape ? 48 : isTight ? 52 : 60;
  const tilePx = Math.max(44, Math.min(isDesktop ? 66 : 64, computedTile > 34 ? computedTile : fallbackTile));
  const innerBoardPx = tilePx * 5 + gridGapPx * 4;

  const isInActiveClueLane = (r: number, c: number): boolean => {
    if (!activeClueBadge) return false;
    return activeClueBadge.direction === 'across' ? r === activeClueBadge.index : c === activeClueBadge.index;
  };

  return (
    <div
      ref={containerRef}
      style={{
        display: 'flex',
        flexDirection: isLandscape ? 'row' : 'column',
        alignItems: 'center',
        justifyContent: isLandscape ? 'center' : 'flex-start',
        gap: isLandscape ? '14px' : isTight ? '6px' : '8px',
        width: '100%',
        height: '100%',
        paddingTop: isTight || isLandscape ? '2px' : '6px',
        paddingBottom: '4px',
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
      <style>{`
        @keyframes fb-cw-swap-pop {
          0% { transform: scale(0.92); }
          55% { transform: scale(1.06); }
          100% { transform: scale(1); }
        }
      `}</style>

      {/* Sculpted Walnut & Burnished-Brass Typesetter Galley Tray */}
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
          aria-label={`${activePuzzle.title} brass cross-wordle grid`}
          style={{
            display: 'grid',
            gridTemplateColumns: `repeat(5, ${tilePx}px)`,
            gridTemplateRows: `repeat(5, ${tilePx}px)`,
            gap: `${gridGapPx}px`,
            width: `${innerBoardPx}px`,
            height: `${innerBoardPx}px`,
            padding: '5px',
            boxSizing: 'content-box',
            backgroundColor: '#EFE7D6',
            borderWidth: '1px',
            borderStyle: 'solid',
            borderColor: '#9B7426',
            boxShadow: 'inset 0 2px 5px rgba(28, 27, 25, 0.12)',
          }}
        >
          {Array.from({ length: 5 }, (_, r) =>
            Array.from({ length: 5 }, (_, c) => {
              const key = `${r},${c}`;
              const fb = evaluation.feedback[r][c];

              // 4 Dark Watch-Screw Corners (1,1), (1,3), (3,1), (3,3)
              if (fb === '#') {
                const slotDeg = (r + c) % 4 === 2 ? 36 : -28;
                return (
                  <div
                    key={key}
                    data-screw-cell={key}
                    aria-hidden="true"
                    style={{
                      width: `${tilePx}px`,
                      height: `${tilePx}px`,
                      boxSizing: 'border-box',
                      backgroundColor: '#2A1D15',
                      borderWidth: '1.5px',
                      borderStyle: 'solid',
                      borderColor: '#735318',
                      boxShadow: 'inset 0 2px 5px rgba(0, 0, 0, 0.45)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <svg
                      width={Math.round(tilePx * 0.48)}
                      height={Math.round(tilePx * 0.48)}
                      viewBox="0 0 24 24"
                    >
                      <circle cx="12" cy="12" r="9.5" fill="#9B7426" stroke="#5A3E10" strokeWidth="1.6" />
                      <circle cx="12" cy="12" r="7" fill="#C9A045" />
                      <line
                        x1="6.5"
                        y1="12"
                        x2="17.5"
                        y2="12"
                        stroke="#3D2B1F"
                        strokeWidth="2.4"
                        strokeLinecap="round"
                        transform={`rotate(${slotDeg} 12 12)`}
                      />
                    </svg>
                  </div>
                );
              }

              const letter = state.grid[r][c];
              const isSelected = selectedTile?.[0] === r && selectedTile?.[1] === c;
              const isKbFocused = kbCursor?.[0] === r && kbCursor?.[1] === c;
              const isSwapped = recentSwapKeys.includes(key);
              const inClueLane = isInActiveClueLane(r, c);

              const tileBg =
                fb === 'G'
                  ? '#266541' // Emerald Wing (locked exact spot!)
                  : fb === 'Y'
                    ? '#E8B038' // Sunburst Gold (right word, wrong spot!)
                    : '#E8E0CF'; // Warm Slate Parchment (belongs elsewhere)

              const tileColor = fb === 'G' ? '#FAF7F0' : PUZZLE_CSS_TOKENS.ink;
              const stampChar = fb === 'G' ? '✓' : fb === 'Y' ? '◆' : '×';
              const stampColor =
                fb === 'G' ? '#D6F3E0' : fb === 'Y' ? '#5A3E10' : '#736A5C';

              return (
                <button
                  key={key}
                  type="button"
                  role="gridcell"
                  data-cw-tile={key}
                  data-cw-feedback={fb}
                  data-cw-kb-focus={isKbFocused ? 'true' : undefined}
                  aria-pressed={isSelected}
                  aria-label={`Row ${r + 1} Col ${c + 1}, letter ${letter}, ${
                    fb === 'G' ? 'locked correct' : fb === 'Y' ? 'in crossing word' : 'belongs elsewhere'
                  }`}
                  onClick={() => handleTileTap(r, c)}
                  style={{
                    position: 'relative',
                    width: `${tilePx}px`,
                    height: `${tilePx}px`,
                    padding: 0,
                    margin: 0,
                    boxSizing: 'border-box',
                    borderRadius: '2px',
                    borderWidth: isSelected ? '2.5px' : inClueLane ? '2px' : '1.5px',
                    borderStyle: 'solid',
                    borderColor: isSelected
                      ? PRINT_PALETTE.cobalt
                      : inClueLane
                        ? '#1D4E89'
                        : fb === 'G'
                          ? '#19492D'
                          : fb === 'Y'
                            ? '#8F5E1E'
                            : '#ACA08C',
                    backgroundColor: tileBg,
                    color: tileColor,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    transform: isSelected ? 'translateY(-3px) scale(1.04)' : 'translateY(0)',
                    boxShadow: isSelected
                      ? '0 0 0 2px #EAD07E, 0 5px 12px rgba(29, 78, 137, 0.34)'
                      : isKbFocused
                        ? `0 0 0 2.5px ${PRINT_PALETTE.cobalt}`
                        : fb === 'G'
                          ? 'inset 0 1px 0 rgba(255, 255, 255, 0.22)'
                          : 'inset 0 -2px 0 rgba(42, 29, 21, 0.18), 0 1px 2px rgba(28, 27, 25, 0.1)',
                    cursor: evaluation.status !== 'playing' || fb === 'G' ? 'default' : 'pointer',
                    transition: 'transform 130ms ease, background-color 180ms ease',
                    animation: isSwapped ? 'fb-cw-swap-pop 280ms ease-out' : 'none',
                  }}
                >
                  {/* Colorblind-safe Wordle corner stamp (✓ / ◆ / ×) */}
                  <span
                    aria-hidden="true"
                    style={{
                      position: 'absolute',
                      top: '2px',
                      right: '4px',
                      fontSize: '12px',
                      fontWeight: 800,
                      lineHeight: 1,
                      color: stampColor,
                      pointerEvents: 'none',
                    }}
                  >
                    {stampChar}
                  </span>

                  <span
                    style={{
                      fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                      fontSize: `${Math.max(20, Math.min(27, Math.round(tilePx * 0.46)))}px`,
                      fontWeight: 900,
                      lineHeight: 1,
                      pointerEvents: 'none',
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

      {/* Swaps Tally, Optional Crossword Clue Peek Rail & Zero-Spoiler Try Again / Next Galley */}
      <div
        style={{
          width: isLandscape ? `${landscapeRailW}px` : `${innerBoardPx + bezelPadPx * 2 + 16}px`,
          maxWidth: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '6px',
          flexShrink: 0,
        }}
      >
        {/* Swaps Remaining + Emerald Progress Hairline */}
        <div
          style={{
            width: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderTopWidth: '1.5px',
            borderBottomWidth: '1px',
            borderLeftWidth: '0px',
            borderRightWidth: '0px',
            borderStyle: 'solid',
            borderTopColor: '#C9A045',
            borderBottomColor: '#D6C8AC',
            borderLeftColor: 'transparent',
            borderRightColor: 'transparent',
            padding: '4px 2px',
          }}
        >
          <span
            data-swaps-left={evaluation.swapsRemaining}
            style={{
              fontFamily: PRINT_TYPOGRAPHY.displayFamily,
              fontSize: '13px',
              fontWeight: 800,
              fontVariantNumeric: 'tabular-nums',
              color:
                evaluation.isLost || evaluation.swapsRemaining <= 3
                  ? PRINT_PALETTE.vermilion
                  : '#5A3E10',
            }}
          >
            {evaluation.swapsRemaining} SWAPS LEFT
          </span>
          <span
            style={{
              fontSize: '12px',
              fontWeight: 700,
              color: PRINT_PALETTE.pressGreen,
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {evaluation.greenCount}/{evaluation.totalLetterTiles} ✓
          </span>
        </div>

        {/* Optional Subtle Crossword Clue Peek Buttons (1A 2A 3A · 1D 2D 3D — >= 44px tall!) */}
        {evaluation.status === 'playing' && clueBadges.length > 0 && (
          <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <div
              role="tablist"
              aria-label="Peek crossword word clues"
              style={{
                display: 'grid',
                gridTemplateColumns: isLandscape ? 'repeat(3, minmax(0, 1fr))' : 'repeat(6, minmax(0, 1fr))',
                gap: '4px',
                width: '100%',
              }}
            >
              {clueBadges.map((b) => {
                const active = activeClueKey === b.key;
                return (
                  <button
                    key={b.key}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    data-cw-clue-btn={b.key}
                    onClick={() => {
                      onPlayFoley('ui_click');
                      setActiveClueKey((prev) => (prev === b.key ? null : b.key));
                    }}
                    style={{
                      minHeight: '44px',
                      padding: '0 4px',
                      borderWidth: '1px',
                      borderStyle: 'solid',
                      borderColor: active ? PRINT_PALETTE.cobalt : '#C9BEA7',
                      backgroundColor: active ? '#DCE9F7' : '#F6EFE0',
                      color: active ? PRINT_PALETTE.cobalt : '#5A3E10',
                      fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                      fontSize: '12px',
                      fontWeight: 800,
                      cursor: 'pointer',
                    }}
                  >
                    {b.shortLabel}
                  </button>
                );
              })}
            </div>

            {activeClueBadge && (
              <div
                data-cw-clue-text="true"
                aria-live="polite"
                style={{
                  padding: '4px 8px',
                  backgroundColor: '#F5EFE2',
                  borderLeftWidth: '2.5px',
                  borderLeftStyle: 'solid',
                  borderLeftColor: PRINT_PALETTE.cobalt,
                  fontSize: '12px',
                  fontWeight: 600,
                  color: PUZZLE_CSS_TOKENS.ink,
                  lineHeight: 1.28,
                }}
              >
                <strong style={{ color: PRINT_PALETTE.cobalt, marginRight: '5px' }}>
                  {activeClueBadge.shortLabel}:
                </strong>
                {activeClueBadge.clue}
              </div>
            )}
          </div>
        )}

        {/* Live Notice / Zero-Spoiler Loss Message */}
        <div
          aria-live="polite"
          style={{
            minHeight: '20px',
            width: '100%',
            textAlign: 'center',
            fontSize: '12px',
            fontWeight: 700,
            lineHeight: 1.25,
            color: evaluation.isLost ? PRINT_PALETTE.vermilion : '#5A3E10',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '6px',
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
          <span data-cw-notice="true">
            {noticeText ||
              (evaluation.isSolved
                ? state.swapsUsed <= activePuzzle.minSwaps
                  ? CROSS_WORDLE_WIT.winPerfectQuip
                  : activePuzzle.revealToast ?? CROSS_WORDLE_WIT.winQuip
                : evaluation.isLost
                  ? CROSS_WORDLE_WIT.outOfSwapsQuip
                  : 'Tap any two unlocked tiles to swap · tap 1A–3D for clues')}
          </span>
        </div>

        {/* Post-Round Actions: Zero-Spoiler Try Again on Loss + Next Galley → */}
        {evaluation.status !== 'playing' && (
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'center',
              gap: '8px',
              width: '100%',
            }}
          >
            {evaluation.isLost && (
              <button
                type="button"
                data-cw-retry="true"
                onClick={handleRetryBoard}
                style={{
                  minHeight: '44px',
                  padding: '0 16px',
                  borderWidth: '1.5px',
                  borderStyle: 'solid',
                  borderColor: PRINT_PALETTE.vermilion,
                  backgroundColor: PRINT_PALETTE.vermilion,
                  color: PRINT_PALETTE.inkOnAccent,
                  fontFamily: PRINT_TYPOGRAPHY.uiFamily,
                  fontSize: '13px',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                Try Again
              </button>
            )}
            {seedPool.length > 1 && (() => {
              const nextBoard = seedPool[nextSequentialIdx];
              const allSolved = seedPool.every((b) => mergedSolvedIds.includes(b.id));
              return (
                <button
                  type="button"
                  data-cw-next="true"
                  data-next-puzzle-btn={evaluation.isSolved ? 'true' : undefined}
                  data-next-board-id={nextBoard?.id}
                  data-next-board-index={nextSequentialIdx}
                  data-next-difficulty={nextBoard?.difficulty ?? 'medium'}
                  onClick={handlePlayNextGalley}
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
                  {evaluation.isLost
                    ? 'Try Another Board →'
                    : formatNextSequentialBoardCta(seedPool.length, nextSequentialIdx, allSolved)}
                </button>
              );
            })()}
          </div>
        )}
      </div>
    </div>
  );
};
