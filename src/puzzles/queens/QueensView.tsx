import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PUZZLE_CSS_TOKENS } from '../shared/puzzleThemeVars';
import { useStaleSolvedSelfHeal } from '../shared/useStaleSolvedSelfHeal';
import {
  CELEBRATION_TIMING,
  PRINT_PALETTE,
  PRINT_TYPOGRAPHY,
  type PuzzlePageProps,
  type QueensData,
} from '../../contracts';
import { getQueensWitLine } from '../shared/livingWorldWit';
import { getVol2QueensReplayPool } from '../shared/vol2ReplayBank';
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
  getCachedLazyQueensBoards,
  isCampaignPuzzleId,
  loadLazyQueensBoards,
  useLazyReplayExtras,
} from '../content/lazyReplayLoader';
import {
  applyQueensDragMark,
  applyQueensHint,
  cloneQueensGrid,
  commitQueensGrid,
  computeQueensProgressPercent,
  createInitialQueensState,
  findQueensConflicts,
  hydrateQueensState,
  isQueensSolved,
  redoQueens,
  setQueensTool,
  tapQueensCell,
  toggleQueensAutoCross,
  undoQueens,
  type QueensCell,
  type QueensState,
} from './engine';

const CLASH_GRACE_MS = 280;

/**
 * High-contrast, colorblind-safe editorial gouache region swatches & subtle engraving micro-patterns.
 * Guarantees crisp hue separation (especially cool Rose Pink vs. warm Apricot Peach) AND >= 7:1
 * WCAG AAA contrast under #1C1B19 brass-crown ink across every Queens 6×6 and 7×7 board.
 */
const QUEENS_DISTINCT_PALETTE: ReadonlyArray<{
  bg: string;
  pattern?: string;
  patternSize?: string;
}> = [
  // 0: Warm Butter Gold
  { bg: '#F6DE9B' },
  // 1: Fresh Meadow Sage (diagonal hatch)
  {
    bg: '#BFE2C4',
    pattern: 'repeating-linear-gradient(45deg, rgba(28, 72, 42, 0.08) 0 1.5px, transparent 1.5px 8px)',
  },
  // 2: Harbor Sky Blue (horizontal ledger rule)
  {
    bg: '#B7D9F2',
    pattern: 'repeating-linear-gradient(0deg, rgba(24, 68, 114, 0.08) 0 1.5px, transparent 1.5px 8px)',
  },
  // 3: Cool Rose-Berry Pink (reverse diagonal hatch — unmistakably distinct from Apricot Peach!)
  {
    bg: '#F0B6C8',
    pattern: 'repeating-linear-gradient(-45deg, rgba(134, 34, 72, 0.11) 0 1.5px, transparent 1.5px 7px)',
  },
  // 4: Wisteria Lavender (fine stipple dot grid)
  {
    bg: '#D5C2EC',
    pattern: 'radial-gradient(rgba(74, 42, 118, 0.13) 1.2px, transparent 1.2px)',
    patternSize: '8px 8px',
  },
  // 5: Warm Apricot-Terracotta Peach (vertical linen rule — warm orange vs. cool rose pink!)
  {
    bg: '#F8C99A',
    pattern: 'repeating-linear-gradient(90deg, rgba(138, 66, 14, 0.11) 0 1.5px, transparent 1.5px 7px)',
  },
  // 6: Seafoam Aqua (spaced cross-stipple)
  {
    bg: '#B2E3DC',
    pattern: 'radial-gradient(rgba(18, 92, 86, 0.12) 1.2px, transparent 1.2px)',
    patternSize: '9px 9px',
  },
  // 7: Periwinkle Slate (diagonal weave)
  {
    bg: '#C8CEE8',
    pattern: 'repeating-linear-gradient(135deg, rgba(44, 54, 108, 0.09) 0 1.5px, transparent 1.5px 8px)',
  },
  // 8: Warm Parchment Olive (horizontal dots)
  {
    bg: '#DDE2B5',
    pattern: 'radial-gradient(rgba(78, 86, 26, 0.12) 1.1px, transparent 1.1px)',
    patternSize: '7px 7px',
  },
];

export const QueensView: React.FC<PuzzlePageProps<QueensData, QueensState>> = ({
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
  const baseReplayPool = useMemo(() => getVol2QueensReplayPool(puzzle), [puzzle]);
  const queensSize = puzzle.size === 6 || puzzle.size === 7 ? puzzle.size : null;
  const { extras: pack11Boards, loading: lazyLoading } = useLazyReplayExtras(
    isCampaignPuzzleId(puzzle.id) && queensSize !== null,
    () => (queensSize ? getCachedLazyQueensBoards(queensSize) : []),
    () => (queensSize ? loadLazyQueensBoards(queensSize) : Promise.resolve([])),
    `queens-lazy:${puzzle.id}:${puzzle.size}`,
  );
  const replayPool = useMemo(() => {
    if (pack11Boards.length === 0) return baseReplayPool;
    const seen = new Set(baseReplayPool.map((b) => b.id));
    return [...baseReplayPool, ...pack11Boards.filter((b) => !seen.has(b.id))];
  }, [baseReplayPool, pack11Boards]);
  const [replayIndex, setReplayIndex] = useState<number>(() =>
    resolveSavedBoardIndex(
      replayPool,
      savedState as (QueensState & { replayIndex?: number; boardId?: string }) | null,
    ),
  );
  const activePuzzle = replayPool[replayIndex] ?? puzzle;

  const [state, setState] = useState<QueensState>(() =>
    hydrateQueensState(activePuzzle, guardSavedStateForBoard(savedState, activePuzzle.id)),
  );
  const deepQueensHydratedForRef = useRef<string | null>(null);
  useEffect(() => {
    if (lazyLoading || deepQueensHydratedForRef.current === puzzle.id) return;
    deepQueensHydratedForRef.current = puzzle.id;
    const savedIdx = resolveSavedBoardIndex(
      replayPool,
      savedState as (QueensState & { replayIndex?: number; boardId?: string }) | null,
    );
    if (savedIdx >= baseReplayPool.length && savedIdx < replayPool.length) {
      const targetBoard = replayPool[savedIdx] ?? puzzle;
      setReplayIndex(savedIdx);
      replayIndexRef.current = savedIdx;
      activePuzzleRef.current = targetBoard;
      const next = hydrateQueensState(
        targetBoard,
        guardSavedStateForBoard(savedState, targetBoard.id),
      );
      setState(next);
      stateRef.current = next;
      solvedFiredRef.current = isQueensSolved(next, targetBoard);
    }
  }, [baseReplayPool.length, lazyLoading, puzzle, replayPool, savedState]);
  const [liveGrid, setLiveGrid] = useState<QueensCell[][] | null>(null);
  const [visibleConflicts, setVisibleConflicts] = useState<Set<string>>(() => new Set());
  const [hintPulse, setHintPulse] = useState<{ row: number; col: number } | null>(null);
  const [witToast, setWitToast] = useState<string>('');
  const [celebrating, setCelebrating] = useState(false);
  const [kbCursor, setKbCursor] = useState<{ r: number; c: number } | null>(null);
  const kbCursorRef = useRef<{ r: number; c: number } | null>(kbCursor);
  kbCursorRef.current = kbCursor;

  const stateRef = useRef(state);
  stateRef.current = state;
  const activePuzzleRef = useRef(activePuzzle);
  activePuzzleRef.current = activePuzzle;
  const replayIndexRef = useRef(replayIndex);
  replayIndexRef.current = replayIndex;
  const liveGridRef = useRef<QueensCell[][] | null>(null);
  const clashTimerRef = useRef<number | null>(null);
  const solvedFiredRef = useRef(isQueensSolved(state, activePuzzle));
  const milestoneFlagsRef = useRef({ first: false, half: false });
  const startedAtRef = useRef(Date.now());
  const prevSavedStateRef = useRef<QueensState | null | undefined>(savedState);

  const dragRef = useRef<{
    active: boolean;
    startRow: number;
    startCol: number;
    moved: boolean;
    paintValue: 0 | 1;
    startSnapshot: QueensCell[][];
  } | null>(null);

  const hydratedPuzzleIdRef = useRef<string>(puzzle.id);
  useEffect(() => {
    if (hydratedPuzzleIdRef.current === puzzle.id) return;
    hydratedPuzzleIdRef.current = puzzle.id;
    const clampedIdx = resolveSavedBoardIndex(
      replayPool,
      savedState as (QueensState & { replayIndex?: number; boardId?: string }) | null,
    );
    const targetBoard = replayPool[clampedIdx] ?? puzzle;
    setReplayIndex(clampedIdx);
    replayIndexRef.current = clampedIdx;
    activePuzzleRef.current = targetBoard;
    const next = hydrateQueensState(
      targetBoard,
      guardSavedStateForBoard(savedState, targetBoard.id),
    );
    setState(next);
    stateRef.current = next;
    setLiveGrid(null);
    liveGridRef.current = null;
    setVisibleConflicts(findQueensConflicts(next.grid, targetBoard));
    setHintPulse(null);
    setWitToast('');
    setCelebrating(false);
    solvedFiredRef.current = isQueensSolved(next, targetBoard);
    milestoneFlagsRef.current = { first: false, half: false };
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
      computeQueensProgressPercent(stateRef.current, puz) > 0 ||
      isQueensSolved(stateRef.current, puz) ||
      solvedFiredRef.current ||
      replayIndexRef.current > 0;
    if (prevSaved != null && savedState == null && hasProgress) {
      solvedFiredRef.current = false;
      milestoneFlagsRef.current = { first: false, half: false };
      setCelebrating(false);
      setLiveGrid(null);
      liveGridRef.current = null;
      setVisibleConflicts(new Set());
      setHintPulse(null);
      setWitToast('');
      startedAtRef.current = Date.now();
      const curIdx = Math.min(Math.max(0, replayIndexRef.current), Math.max(0, replayPool.length - 1));
      const curBoard = replayPool[curIdx] ?? activePuzzleRef.current ?? puzzle;
      setReplayIndex(curIdx);
      replayIndexRef.current = curIdx;
      activePuzzleRef.current = curBoard;
      const fresh = createInitialQueensState(curBoard);
      stateRef.current = fresh;
      setState(fresh);
    }
  }, [puzzle, replayPool, savedState]);

  // 280ms grace delay before displaying crown clash crosshatching (prevents flash mid double-tap!)
  const rawConflicts = useMemo(
    () => findQueensConflicts(state.grid, activePuzzle),
    [activePuzzle, state.grid],
  );

  useEffect(() => {
    if (clashTimerRef.current !== null) {
      window.clearTimeout(clashTimerRef.current);
      clashTimerRef.current = null;
    }
    if (rawConflicts.size === 0) {
      setVisibleConflicts(new Set());
      return;
    }
    clashTimerRef.current = window.setTimeout(() => {
      setVisibleConflicts(new Set(rawConflicts));
      onPlayFoley('error_thud', { volume: 0.6 });
    }, CLASH_GRACE_MS);

    return () => {
      if (clashTimerRef.current !== null) window.clearTimeout(clashTimerRef.current);
    };
  }, [onPlayFoley, rawConflicts]);

  const activeGrid = liveGrid ?? state.grid;
  const isSolvedNow = isQueensSolved(state, activePuzzle);

  useStaleSolvedSelfHeal({
    externalSolved,
    isSolvedNow,
    healKey: `${puzzle.id}:${replayIndex}`,
    getEnvelope: () =>
      withBoardSaveStamp(
        { ...stateRef.current, replayIndex },
        activePuzzleRef.current.id,
      ),
    getProgressPercent: () => computeQueensProgressPercent(stateRef.current, activePuzzleRef.current),
    onStateChange,
    paused: isSavedBoardPendingLazy(
      baseReplayPool,
      savedState as (QueensState & { replayIndex?: number; boardId?: string }) | null,
      lazyLoading,
    ),
  });

  const persistState = useCallback(
    (next: QueensState, boardOverride?: QueensData, idxOverride?: number) => {
      const targetBoard = boardOverride ?? activePuzzleRef.current;
      const targetIdx = idxOverride ?? replayIndexRef.current;
      const envelope = { ...next, replayIndex: targetIdx } as QueensState;
      stateRef.current = next;
      setState(next);
      onStateChange(
        withBoardSaveStamp(envelope, targetBoard.id),
        computeQueensProgressPercent(next, targetBoard),
      );

      if (isQueensSolved(next, targetBoard)) {
        if (!solvedFiredRef.current) {
          solvedFiredRef.current = true;
          setCelebrating(true);
          onPlayFoley('success_chime');
          notifyBoardSolved(onSolved, {
            puzzleId: puzzle.id,
            boardId: targetBoard.id,
            difficulty: targetBoard.size <= 6 ? 'easy' : 'medium',
            elapsedMs: Date.now() - startedAtRef.current,
            hintsUsed: next.hintsUsed,
            summaryLine: getQueensWitLine(targetBoard.id, 'solved') ?? targetBoard.flavorNote,
          });
        }
      } else {
        solvedFiredRef.current = false;
        setCelebrating(false);
        let placed = 0;
        for (const row of next.grid) for (const v of row) if (v === 2) placed++;
        const halfTarget = Math.ceil(targetBoard.size / 2);
        if (placed === 1 && !milestoneFlagsRef.current.first) {
          milestoneFlagsRef.current.first = true;
          const line = getQueensWitLine(targetBoard.id, 'firstCrown');
          if (line) {
            setWitToast(line);
            window.setTimeout(() => setWitToast((c) => (c === line ? '' : c)), 2800);
          }
        } else if (placed >= halfTarget && !milestoneFlagsRef.current.half) {
          milestoneFlagsRef.current.half = true;
          const line = getQueensWitLine(targetBoard.id, 'halfway');
          if (line) {
            setWitToast(line);
            window.setTimeout(() => setWitToast((c) => (c === line ? '' : c)), 2800);
          }
        }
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
      milestoneFlagsRef.current = { first: false, half: false };
      setCelebrating(false);
      setLiveGrid(null);
      liveGridRef.current = null;
      setVisibleConflicts(new Set());
      setHintPulse(null);
      setWitToast('');
      startedAtRef.current = Date.now();
      setReplayIndex(clampedIdx);
      replayIndexRef.current = clampedIdx;
      activePuzzleRef.current = nextBoard;
      onPlayFoley('page_flip');
      persistState(createInitialQueensState(nextBoard), nextBoard, clampedIdx);
      publishBoardPoolSummary(puzzle.id, {
        currentIndex: clampedIdx,
        total: replayPool.length,
        items: replayPool.map((b, idx) => ({
          index: idx,
          id: b.id,
          title: sanitizeBoardTitle(b.title) || `Queens #${idx + 1}`,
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

  const queensSummaryItems = useMemo(
    () =>
      replayPool.map((b, idx) => ({
        index: idx,
        id: b.id,
        title: sanitizeBoardTitle(b.title) || `Queens #${idx + 1}`,
        solved: idx === replayIndex && isSolvedNow,
      })),
    [isSolvedNow, replayIndex, replayPool],
  );

  useBoardSessionBridge({
    puzzleId: puzzle.id,
    currentIndex: replayIndex,
    items: queensSummaryItems,
    isCurrentSolved: isSolvedNow,
    lazyLoading,
    onJumpToBoard: handleJumpToBoard,
  });

  // Publish Shell PaperLogicPad spec (queens)
  useEffect(() => {
    onKeyboardSpecChange({
      kind: isSolvedNow ? 'none' : 'logic-pad',
      logicMode: 'queens',
      activeLogicTool: state.tool,
    });
  }, [activePuzzle.id, isSolvedNow, onKeyboardSpecChange, replayIndex, state.tool]);

  useEffect(() => {
    onCapabilitiesChange({
      canUndo: state.undoStack.length > 0,
      canRedo: state.redoStack.length > 0,
      canHint: !isSolvedNow,
      isZoomed: false,
    });
  }, [isSolvedNow, onCapabilitiesChange, state.redoStack.length, state.undoStack.length]);

  const crownCount = useMemo(() => {
    let n = 0;
    for (const row of activeGrid) for (const v of row) if (v === 2) n++;
    return n;
  }, [activeGrid]);

  // Crisp <= 65 char Context Strip (wired with Vol. 2 nautical archipelago wit!)
  useEffect(() => {
    const boardTag = '';
    if (isSolvedNow) {
      onContextStripChange({
        label: `QUEENS SOLVED${boardTag}`,
        text: getQueensWitLine(activePuzzle.id, 'solved') ?? activePuzzle.flavorNote ?? 'Every region crowned with zero clashes!',
        counter: `${activePuzzle.size} / ${activePuzzle.size} ♛`,
      });
    } else if (visibleConflicts.size > 0) {
      onContextStripChange({
        label: 'CLASH!',
        text:
          getQueensWitLine(activePuzzle.id, 'touchClash') ??
          'Crowns cannot share a row, col, region, or corner.',
        counter: `${crownCount} / ${activePuzzle.size} ♛`,
      });
    } else if (witToast) {
      onContextStripChange({
        label: `QUEENS${boardTag}`,
        text: witToast,
        counter: `${crownCount} / ${activePuzzle.size} ♛`,
      });
    } else {
      onContextStripChange({
        label: `QUEENS${boardTag}`,
        text: '1 ♛ per row, col & color — never touching.',
        counter: `${crownCount} / ${activePuzzle.size} ♛`,
      });
    }
  }, [activePuzzle.flavorNote, activePuzzle.id, activePuzzle.size, crownCount, isSolvedNow, onContextStripChange, replayIndex, replayPool.length, visibleConflicts.size, witToast]);

  useEffect(() => {
    return keyboardChannel.subscribe((ev) => {
      if (solvedFiredRef.current) return;
      if (ev.type === 'logic-tool') {
        if (ev.tool === 'fill' || ev.tool === 'mark' || ev.tool === 'erase') {
          onPlayFoley('ui_click');
          persistState(setQueensTool(stateRef.current, ev.tool));
        }
      }
    });
  }, [keyboardChannel, onPlayFoley, persistState]);

  useEffect(() => {
    registerHandle({
      requestHint() {
        const puz = activePuzzleRef.current;
        if (isQueensSolved(stateRef.current, puz)) return;
        const { state: next, cell } = applyQueensHint(stateRef.current, puz);
        if (cell) {
          onPlayFoley('hint_rustle');
          setHintPulse(cell);
          window.setTimeout(() => setHintPulse(null), 1200);
          persistState(next);
        }
      },
      undo() {
        const next = undoQueens(stateRef.current, activePuzzleRef.current);
        if (next !== stateRef.current) {
          onPlayFoley('pencil_tap');
          persistState(next);
        }
      },
      redo() {
        const next = redoQueens(stateRef.current, activePuzzleRef.current);
        if (next !== stateRef.current) {
          onPlayFoley('pencil_tap');
          persistState(next);
        }
      },
      reset() {
        const puz = activePuzzleRef.current;
        solvedFiredRef.current = false;
        milestoneFlagsRef.current = { first: false, half: false };
        setCelebrating(false);
        setLiveGrid(null);
        liveGridRef.current = null;
        setVisibleConflicts(new Set());
        setHintPulse(null);
        setWitToast('');
        startedAtRef.current = Date.now();
        onPlayFoley('page_flip');
        persistState(createInitialQueensState(puz), puz, replayIndexRef.current);
      },
      zoomReset() {
        // Fits natively without zoom
      },
    });
    return () => registerHandle(null);
  }, [onPlayFoley, persistState, registerHandle]);

  const handleCellPointerDown = (
    r: number,
    c: number,
    e: React.PointerEvent<HTMLButtonElement>,
  ) => {
    if (isSolvedNow) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    const curVal = stateRef.current.grid[r][c];
    dragRef.current = {
      active: true,
      startRow: r,
      startCol: c,
      moved: false,
      paintValue: curVal === 1 ? 0 : 1,
      startSnapshot: cloneQueensGrid(stateRef.current.grid),
    };
  };

  const handleCellPointerEnter = (r: number, c: number) => {
    const d = dragRef.current;
    if (!d || !d.active) return;
    let working = liveGridRef.current ?? cloneQueensGrid(stateRef.current.grid);

    if (!d.moved && (r !== d.startRow || c !== d.startCol)) {
      d.moved = true;
      working = applyQueensDragMark(working, d.startRow, d.startCol, d.paintValue).grid;
    }

    if (d.moved) {
      const res = applyQueensDragMark(working, r, c, d.paintValue);
      liveGridRef.current = res.grid;
      setLiveGrid(res.grid);
      if (res.changed) {
        onPlayFoley('pencil_stroke', { volume: 0.45 });
      }
    }
  };

  useEffect(() => {
    const finish = () => {
      const d = dragRef.current;
      if (!d || !d.active) return;
      dragRef.current = null;

      if (d.moved && liveGridRef.current) {
        const committed = commitQueensGrid(
          stateRef.current,
          activePuzzleRef.current,
          liveGridRef.current,
          d.startSnapshot,
        );
        liveGridRef.current = null;
        setLiveGrid(null);
        persistState(committed);
      } else {
        liveGridRef.current = null;
        setLiveGrid(null);
        const { state: next, placedCrown } = tapQueensCell(
          stateRef.current,
          activePuzzleRef.current,
          d.startRow,
          d.startCol,
        );
        onPlayFoley(placedCrown ? 'reveal_pop' : 'pencil_tap', {
          pitchRate: placedCrown ? 1.08 : 0.96,
        });
        persistState(next);
      }
    };
    const handlePointerMove = (e: PointerEvent) => {
      const d = dragRef.current;
      if (!d || !d.active) return;
      const el = document.elementFromPoint(e.clientX, e.clientY);
      const cellBtn = el?.closest?.('[data-queens-cell]') as HTMLElement | null;
      if (!cellBtn) return;
      const raw = cellBtn.getAttribute('data-queens-cell');
      if (!raw) return;
      const [rStr, cStr] = raw.split(':');
      const r = Number(rStr);
      const c = Number(cStr);
      if (Number.isNaN(r) || Number.isNaN(c)) return;
      let working = liveGridRef.current ?? cloneQueensGrid(stateRef.current.grid);
      if (!d.moved && (r !== d.startRow || c !== d.startCol)) {
        d.moved = true;
        working = applyQueensDragMark(working, d.startRow, d.startCol, d.paintValue).grid;
      }
      if (d.moved) {
        const res = applyQueensDragMark(working, r, c, d.paintValue);
        liveGridRef.current = res.grid;
        setLiveGrid(res.grid);
        if (res.changed) {
          onPlayFoley('pencil_stroke', { volume: 0.45 });
        }
      }
    };
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', finish);
    window.addEventListener('pointercancel', finish);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', finish);
      window.removeEventListener('pointercancel', finish);
    };
  }, [onPlayFoley, persistState, puzzle]);

  useEffect(() => {
    setKbCursor(null);
  }, [activePuzzle.id]);

  // Desktop keyboard play: Arrow grid cursor + Space/Q (crown) + X (mark) + Backspace (clear)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || solvedFiredRef.current) return;
      const puz = activePuzzleRef.current;
      const n = puz.size;
      if (n <= 0) return;

      if (e.key === 'ArrowUp' || e.key === 'ArrowDown' || e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        const base = kbCursorRef.current ?? { r: 0, c: 0 };
        const dr = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0;
        const dc = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
        setKbCursor({
          r: Math.max(0, Math.min(n - 1, base.r + dr)),
          c: Math.max(0, Math.min(n - 1, base.c + dc)),
        });
        return;
      }

      const cur = kbCursorRef.current;
      if (!cur) return;
      const lower = e.key.toLowerCase();
      if (e.key === ' ' || lower === 'q') {
        e.preventDefault();
        const { state: next, placedCrown } = tapQueensCell(stateRef.current, puz, cur.r, cur.c);
        onPlayFoley(placedCrown ? 'reveal_pop' : 'pencil_tap', {
          pitchRate: placedCrown ? 1.08 : 0.96,
        });
        persistState(next);
      } else if (lower === 'x') {
        e.preventDefault();
        const curVal = stateRef.current.grid[cur.r]?.[cur.c] ?? 0;
        const snapshot = cloneQueensGrid(stateRef.current.grid);
        const res = applyQueensDragMark(cloneQueensGrid(stateRef.current.grid), cur.r, cur.c, curVal === 1 ? 0 : 1);
        if (res.changed) {
          onPlayFoley('pencil_tap', { pitchRate: 0.96 });
          persistState(commitQueensGrid(stateRef.current, puz, res.grid, snapshot));
        }
      } else if (e.key === 'Backspace' || e.key === 'Delete') {
        e.preventDefault();
        const curVal = stateRef.current.grid[cur.r]?.[cur.c] ?? 0;
        if (curVal !== 0) {
          const snapshot = cloneQueensGrid(stateRef.current.grid);
          const nextGrid = cloneQueensGrid(stateRef.current.grid);
          nextGrid[cur.r][cur.c] = 0;
          onPlayFoley('ui_click');
          persistState(commitQueensGrid(stateRef.current, puz, nextGrid, snapshot));
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onPlayFoley, persistState]);

  const isTight = viewportMode === 'portrait-tight';
  const isLandscape = viewportMode === 'landscape';
  const isDesktop = viewportMode === 'desktop';

  const bezelPadPx = isDesktop ? 7 : isTight || isLandscape ? 3 : 5;
  const maxSide = isDesktop ? 368 : isLandscape ? 244 : isTight ? 304 : 340;
  const cellPx = Math.floor(maxSide / Math.max(1, activePuzzle.size));

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '8px',
        width: '100%',
        height: '100%',
        padding: isTight ? '4px' : '8px',
        boxSizing: 'border-box',
        backgroundColor: PUZZLE_CSS_TOKENS.paper,
        color: PUZZLE_CSS_TOKENS.ink,
        fontFamily: PRINT_TYPOGRAPHY.uiFamily,
        userSelect: 'none',
        overflow: 'hidden',
      }}
    >
      {/* Compact Auto-× Assist Toggle Row (>= 44px button!) */}
      {!isSolvedNow && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            width: `${cellPx * activePuzzle.size + 4}px`,
            gap: '8px',
          }}
        >
          <span style={{ fontSize: '12px', fontWeight: 600, color: PUZZLE_CSS_TOKENS.graphite }}>
            Tap: × → ♛ · Drag: paint ×
          </span>
          <button
            type="button"
            aria-pressed={state.autoCrossEnabled}
            onClick={() => {
              onPlayFoley('ui_click');
              persistState(toggleQueensAutoCross(stateRef.current, activePuzzleRef.current));
            }}
            style={{
              minHeight: '44px',
              padding: '0 12px',
              borderWidth: '1.5px',
              borderStyle: 'solid',
              borderColor: state.autoCrossEnabled ? PRINT_PALETTE.cobalt : PUZZLE_CSS_TOKENS.paperRule,
              borderRadius: '4px',
              backgroundColor: state.autoCrossEnabled ? '#DCE9F7' : PUZZLE_CSS_TOKENS.paperWarm,
              color: state.autoCrossEnabled ? PRINT_PALETTE.cobalt : PUZZLE_CSS_TOKENS.graphite,
              fontFamily: PRINT_TYPOGRAPHY.uiFamily,
              fontSize: '12px',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Auto ×: {state.autoCrossEnabled ? 'ON' : 'OFF'}
          </button>
        </div>
      )}

      {/* Sculpted Collector's Dark-Walnut & Burnished-Brass Queens Tray */}
      <div
        data-bezel="walnut-brass"
        style={{
          padding: `${bezelPadPx}px`,
          background: 'linear-gradient(155deg, #3D2B1F 0%, #2A1D15 55%, #37261A 100%)',
          borderWidth: isDesktop ? '2px' : '1.5px',
          borderStyle: 'solid',
          borderColor: '#C9A045',
          boxShadow:
            'inset 0 1px 0 rgba(255, 240, 198, 0.28), 0 0 0 1.5px #735318, 0 8px 20px rgba(28, 27, 25, 0.22)',
        }}
      >
      <div
        role="grid"
        aria-label={activePuzzle.title}
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${activePuzzle.size}, ${cellPx}px)`,
          gridTemplateRows: `repeat(${activePuzzle.size}, ${cellPx}px)`,
          width: 'fit-content',
          borderWidth: '2px',
          borderStyle: 'solid',
          borderColor: PUZZLE_CSS_TOKENS.ink,
          touchAction: 'none',
        }}
      >
        {activeGrid.map((rowArr, r) =>
          rowArr.map((val, c) => {
            const reg = activePuzzle.regions[r][c];
            const distinctSwatch = QUEENS_DISTINCT_PALETTE[reg % QUEENS_DISTINCT_PALETTE.length];
            const regionBg = distinctSwatch?.bg ?? activePuzzle.regionHexes[reg] ?? PUZZLE_CSS_TOKENS.paperWarm;
            const isClash = visibleConflicts.has(`${r},${c}`);
            const isHint = hintPulse?.row === r && hintPulse?.col === c;
            const isKbFocused = kbCursor?.r === r && kbCursor?.c === c;
            const wallTop = r > 0 && activePuzzle.regions[r - 1][c] !== reg;
            const wallLeft = c > 0 && activePuzzle.regions[r][c - 1] !== reg;
            const wallRight = c < activePuzzle.size - 1 && activePuzzle.regions[r][c + 1] !== reg;
            const wallBottom = r < activePuzzle.size - 1 && activePuzzle.regions[r + 1][c] !== reg;
            const delayMs = celebrating ? (r + c) * 32 : 0;
            const cellStateLabel =
              val === 2
                ? ', crown placed'
                : (val === 1 || val === 3) && !isSolvedNow
                  ? ', marked X'
                  : ', empty';

            return (
              <button
                key={`${r}-${c}`}
                type="button"
                role="gridcell"
                data-queens-cell={`${r}:${c}`}
                data-queens-region={reg}
                aria-label={`Row ${r + 1} Col ${c + 1} region ${reg + 1}${cellStateLabel}`}
                onPointerDown={(e) => handleCellPointerDown(r, c, e)}
                onPointerEnter={() => handleCellPointerEnter(r, c)}
                style={{
                  position: 'relative',
                  width: `${cellPx}px`,
                  height: `${cellPx}px`,
                  boxSizing: 'border-box',
                  padding: 0,
                  margin: 0,
                  borderTopWidth: r === 0 ? '0px' : wallTop ? '2px' : '0.5px',
                  borderLeftWidth: c === 0 ? '0px' : wallLeft ? '2px' : '0.5px',
                  borderRightWidth: c === activePuzzle.size - 1 ? '0px' : wallRight ? '2px' : '0.5px',
                  borderBottomWidth: r === activePuzzle.size - 1 ? '0px' : wallBottom ? '2px' : '0.5px',
                  borderStyle: 'solid',
                  borderTopColor: wallTop ? PUZZLE_CSS_TOKENS.ink : 'rgba(28, 27, 25, 0.22)',
                  borderLeftColor: wallLeft ? PUZZLE_CSS_TOKENS.ink : 'rgba(28, 27, 25, 0.22)',
                  borderRightColor: wallRight ? PUZZLE_CSS_TOKENS.ink : 'rgba(28, 27, 25, 0.22)',
                  borderBottomColor: wallBottom ? PUZZLE_CSS_TOKENS.ink : 'rgba(28, 27, 25, 0.22)',
                  borderRadius: 0,
                  backgroundColor: isClash ? '#F9C6BE' : regionBg,
                  backgroundImage: isClash ? 'none' : distinctSwatch?.pattern ?? 'none',
                  backgroundSize: !isClash && distinctSwatch?.patternSize ? distinctSwatch.patternSize : undefined,
                  boxShadow: isHint || isKbFocused
                    ? `inset 0 0 0 3px ${PRINT_PALETTE.cobalt}`
                    : isClash
                      ? `inset 0 0 0 2.5px ${PRINT_PALETTE.vermilion}`
                      : 'none',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: isSolvedNow ? 'default' : 'pointer',
                  touchAction: 'none',
                  transition: `transform ${CELEBRATION_TIMING.rippleMs / 2}ms ease ${delayMs}ms`,
                  transform: celebrating && val === 2 ? 'scale(1.12)' : 'scale(1)',
                }}
              >
                {val === 2 && (
                  <span
                    aria-hidden="true"
                    style={{
                      fontSize: `${Math.round(cellPx * 0.62)}px`,
                      lineHeight: 1,
                      color: isClash ? PRINT_PALETTE.vermilion : PUZZLE_CSS_TOKENS.ink,
                      textShadow: '0 1px 0 rgba(255, 255, 255, 0.45)',
                      pointerEvents: 'none',
                    }}
                  >
                    ♛
                  </span>
                )}
                {(val === 1 || val === 3) && !isSolvedNow && (
                  <span
                    aria-hidden="true"
                    style={{
                      fontSize: `${Math.round(cellPx * 0.46)}px`,
                      fontWeight: 700,
                      lineHeight: 1,
                      color:
                        val === 1
                          ? PRINT_PALETTE.vermilion
                          : 'rgba(28, 27, 25, 0.35)',
                      pointerEvents: 'none',
                    }}
                  >
                    ×
                  </span>
                )}
              </button>
            );
          }),
        )}
      </div>
      </div>

      {isSolvedNow && (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '6px',
            maxWidth: '340px',
          }}
        >
          <div
            style={{
              fontSize: '13px',
              fontWeight: 600,
              color: PRINT_PALETTE.pressGreen,
              textAlign: 'center',
            }}
          >
            {activePuzzle.flavorNote}
          </div>
          {replayPool.length > 1 && (
            <button
              type="button"
              data-queens-next="true"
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
                ? 'Next Queens →'
                : 'Replay Queens →'}
            </button>
          )}
        </div>
      )}
    </div>
  );
};
