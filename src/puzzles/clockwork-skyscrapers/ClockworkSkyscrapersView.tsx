import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PUZZLE_CSS_TOKENS } from '../shared/puzzleThemeVars';
import { useStaleSolvedSelfHeal } from '../shared/useStaleSolvedSelfHeal';
import { getDifficultyBadgeMeta, resolveSavedBoardIndex, sanitizeBoardTitle, withBoardSaveStamp } from '../shared/saveHygiene';
import { notifyBoardSolved, useBoardSessionBridge } from '../shared/boardSessionBridge';
import {
  getCachedLazyClockworkSkyscrapers,
  isCampaignPuzzleId,
  loadLazyClockworkSkyscrapers,
  useLazyReplayExtras,
} from '../content/lazyReplayLoader';
import {
  PRINT_PALETTE,
  PRINT_TYPOGRAPHY,
  type PuzzlePageProps,
} from '../../contracts';
import {
  applySkyscrapersHint,
  CLOCKWORK_SKYSCRAPERS_WIT,
  computeSkyscrapersProgressPercent,
  createInitialSkyscrapersState,
  eraseSkyscrapersCell,
  evaluateClockworkSkyscrapers,
  getClockworkSkyscrapersSeedPool,
  hydrateSkyscrapersState,
  inputSkyscrapersDigit,
  moveSkyscrapersSelection,
  redoSkyscrapers,
  selectSkyscrapersCell,
  setSkyscrapersTool,
  skyKey,
  undoSkyscrapers,
  type ClockworkSkyscrapersBoard,
  type ClockworkSkyscrapersData,
  type ClockworkSkyscrapersState,
  type SpyglassStatus,
} from './engine';

/** Subtle progressive champagne-parchment warmth scaling with tower height 1..N */
const TOWER_WARMTH_BG = ['#FAF6EC', '#F7F0DF', '#F3E8CE', '#EEDFB9', '#E8D39E'] as const;

export const ClockworkSkyscrapersView: React.FC<
  PuzzlePageProps<ClockworkSkyscrapersData, ClockworkSkyscrapersState>
> = ({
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
  const baseSeedPool = useMemo(() => getClockworkSkyscrapersSeedPool(puzzle), [puzzle]);
  const { extras: lazyBoards, loading: lazyLoading } = useLazyReplayExtras(
    isCampaignPuzzleId(puzzle.id),
    () => getCachedLazyClockworkSkyscrapers(),
    () => loadLazyClockworkSkyscrapers(),
    `cs-lazy:${puzzle.id}`,
  );
  const seedPool = useMemo(() => {
    if (lazyBoards.length === 0) return baseSeedPool;
    const seen = new Set(baseSeedPool.map((b) => b.id));
    return [...baseSeedPool, ...lazyBoards.filter((b) => !seen.has(b.id))];
  }, [baseSeedPool, lazyBoards]);
  const [state, setState] = useState<ClockworkSkyscrapersState>(() => {
    const idx = resolveSavedBoardIndex(seedPool, savedState);
    return hydrateSkyscrapersState(seedPool[idx] ?? puzzle, savedState, idx);
  });

  const replayIndex = Math.min(
    Math.max(0, state.replayIndex ?? 0),
    Math.max(0, seedPool.length - 1),
  );
  const activePuzzle = seedPool[replayIndex] ?? puzzle;
  const evaluation = useMemo(
    () => evaluateClockworkSkyscrapers(state, activePuzzle),
    [activePuzzle, state],
  );
  const isSolvedNow = evaluation.isSolved;

  const [hintPulseKey, setHintPulseKey] = useState<string | null>(null);
  const [noticeText, setNoticeText] = useState<string>('');
  const [stageBox, setStageBox] = useState<{ width: number; height: number }>(() =>
    viewportMode === 'landscape' ? { width: 520, height: 268 } : { width: 374, height: 460 },
  );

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
      computeSkyscrapersProgressPercent(stateRef.current, activePuzzleRef.current),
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
    const hydrated = hydrateSkyscrapersState(nextBoard, savedState, savedIdx);
    stateRef.current = hydrated;
    activePuzzleRef.current = nextBoard;
    solvedFiredRef.current = evaluateClockworkSkyscrapers(hydrated, nextBoard).isSolved;
    setState(hydrated);
  }, [baseSeedPool.length, lazyBoards.length, lazyLoading, puzzle.id, savedState, seedPool]);
  const halfwayFiredRef = useRef(false);
  const startedAtRef = useRef(Date.now());
  const prevSavedStateRef = useRef<ClockworkSkyscrapersState | null | undefined>(savedState);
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
    const next = hydrateSkyscrapersState(targetBoard, savedState, idx);
    setState(next);
    stateRef.current = next;
    activePuzzleRef.current = targetBoard;
    setHintPulseKey(null);
    setNoticeText('');
    solvedFiredRef.current = evaluateClockworkSkyscrapers(next, targetBoard).isSolved;
    halfwayFiredRef.current = false;
    startedAtRef.current = Date.now();
    prevSavedStateRef.current = savedState;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [puzzle.id]);

  // Guard against external Shell Clear Page / Play Again deleting savedState in place
  useEffect(() => {
    const prevSaved = prevSavedStateRef.current;
    prevSavedStateRef.current = savedState;
    const puz = activePuzzleRef.current;
    const hasProgress =
      stateRef.current.undoStack.length > 0 ||
      evaluateClockworkSkyscrapers(stateRef.current, puz).filledCells > 0 ||
      stateRef.current.replayIndex > 0 ||
      stateRef.current.hintsUsed > 0 ||
      solvedFiredRef.current;
    if (prevSaved != null && savedState == null && hasProgress) {
      clearTimers();
      solvedFiredRef.current = false;
      halfwayFiredRef.current = false;
      setHintPulseKey(null);
      setNoticeText('');
      startedAtRef.current = Date.now();
      const curIdx = Math.min(Math.max(0, stateRef.current.replayIndex ?? 0), Math.max(0, seedPool.length - 1));
      const curBoard = seedPool[curIdx] ?? activePuzzleRef.current ?? puzzle;
      const fresh = createInitialSkyscrapersState(curBoard, curIdx);
      stateRef.current = fresh;
      activePuzzleRef.current = curBoard;
      setState(fresh);
    }
  }, [clearTimers, puzzle, savedState, seedPool]);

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
    (next: ClockworkSkyscrapersState, boardOverride?: ClockworkSkyscrapersBoard) => {
      const targetBoard = boardOverride ?? activePuzzleRef.current;
      stateRef.current = next;
      activePuzzleRef.current = targetBoard;
      setState(next);
      onStateChange(
        withBoardSaveStamp(next, targetBoard.id),
        computeSkyscrapersProgressPercent(next, targetBoard),
      );

      const ev = evaluateClockworkSkyscrapers(next, targetBoard);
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
            hintsUsed: next.hintsUsed,
            summaryLine: targetBoard.revealToast ?? CLOCKWORK_SKYSCRAPERS_WIT.winQuip,
          });
        }
      } else {
        solvedFiredRef.current = false;
        if (ev.duplicateCells.size > 0) {
          showNotice(CLOCKWORK_SKYSCRAPERS_WIT.duplicateQuip, 2200);
        } else if (ev.mismatchCount > 0) {
          showNotice(CLOCKWORK_SKYSCRAPERS_WIT.sightlineQuip, 2200);
        } else if (
          !halfwayFiredRef.current &&
          ev.filledCells >= Math.ceil(ev.totalCells / 2)
        ) {
          halfwayFiredRef.current = true;
          showNotice(CLOCKWORK_SKYSCRAPERS_WIT.halfwayQuip, 2000);
        }
      }
    },
    [onPlayFoley, onSolved, onStateChange, puzzle.id, showNotice],
  );

  // Publish Shell PaperLogicPad spec with exact maxDigit (1..4 on 4x4, 1..5 on 5x5 -> ZERO dead keys!)
  useEffect(() => {
    onKeyboardSpecChange({
      kind: isSolvedNow ? 'none' : 'logic-pad',
      logicMode: 'sudoku-6',
      maxDigit: activePuzzle.size,
      activeLogicTool: state.tool,
    });
  }, [activePuzzle.id, activePuzzle.size, isSolvedNow, onKeyboardSpecChange, replayIndex, state.tool]);

  // Full multi-step Undo & Redo (even post-solve!)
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
        label: `SKYSCRAPERS${boardTag}`,
        text: activePuzzle.revealToast ?? CLOCKWORK_SKYSCRAPERS_WIT.winQuip,
        counter: `${evaluation.satisfiedClueCount}/${evaluation.totalClueCount}`,
      });
    } else if (evaluation.duplicateCells.size > 0) {
      onContextStripChange({
        label: `DUPLICATE${boardTag}`,
        text: CLOCKWORK_SKYSCRAPERS_WIT.duplicateQuip,
        counter: `1–${activePuzzle.size}`,
      });
    } else if (evaluation.mismatchCount > 0) {
      onContextStripChange({
        label: `SIGHTLINE${boardTag}`,
        text: CLOCKWORK_SKYSCRAPERS_WIT.sightlineQuip,
        counter: `${evaluation.satisfiedClueCount}/${evaluation.totalClueCount}`,
      });
    } else {
      onContextStripChange({
        label: `${activePuzzle.size}×${activePuzzle.size} TOWERS${boardTag}`,
        text: `Place heights 1–${activePuzzle.size} once per lane; edge spyglasses count visible spires.`,
        counter: `${evaluation.satisfiedClueCount}/${evaluation.totalClueCount}`,
      });
    }
  }, [
    activePuzzle.revealToast,
    activePuzzle.size,
    evaluation.duplicateCells.size,
    evaluation.mismatchCount,
    evaluation.satisfiedClueCount,
    evaluation.totalClueCount,
    isSolvedNow,
    onContextStripChange,
    replayIndex,
    seedPool.length,
  ]);

  const handleDigitEntry = useCallback(
    (digit: number) => {
      const puz = activePuzzleRef.current;
      if (digit < 1 || digit > puz.size) {
        onPlayFoley('pencil_tap', { volume: 0.4, pitchRate: 0.85 });
        showNotice(`This ${puz.size}×${puz.size} skyline uses heights 1–${puz.size}.`, 1400);
        return;
      }
      const next = inputSkyscrapersDigit(stateRef.current, puz, digit);
      if (next !== stateRef.current) {
        const nextEv = evaluateClockworkSkyscrapers(next, puz);
        if (!nextEv.isSolved) {
          if (nextEv.duplicateCells.size > 0 || nextEv.mismatchCount > 0) {
            onPlayFoley('error_thud', { volume: 0.65 });
          } else if (stateRef.current.tool === 'pencil') {
            onPlayFoley('pencil_tap');
          } else {
            onPlayFoley('ivory_tile_clack', { volume: 0.78, pitchRate: 0.94 + digit * 0.03 });
          }
        }
        persistState(next);
      }
    },
    [onPlayFoley, persistState, showNotice],
  );

  // Subscribe cleanly to BookShell PaperLogicPad KeyboardInputChannel
  useEffect(() => {
    return keyboardChannel.subscribe((ev) => {
      if (ev.type === 'logic-digit') {
        handleDigitEntry(ev.value);
      } else if (ev.type === 'logic-tool') {
        if (ev.tool === 'erase') {
          const erased = eraseSkyscrapersCell(stateRef.current);
          if (erased !== stateRef.current) {
            onPlayFoley('key_backspace');
            persistState(erased);
          } else {
            onPlayFoley('ui_click');
            persistState(setSkyscrapersTool(stateRef.current, 'erase'));
          }
        } else if (ev.tool === 'fill' || ev.tool === 'pencil') {
          onPlayFoley('ui_click');
          persistState(setSkyscrapersTool(stateRef.current, ev.tool));
        }
      } else if (ev.type === 'backspace') {
        const erased = eraseSkyscrapersCell(stateRef.current);
        if (erased !== stateRef.current) {
          onPlayFoley('key_backspace');
          persistState(erased);
        }
      }
    });
  }, [handleDigitEntry, keyboardChannel, onPlayFoley, persistState]);

  // Desktop PC Keyboard: Arrow*, 1..N, Backspace/Delete, P/N Pencil toggle (defaultPrevented safe!)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'TEXTAREA' || target.isContentEditable)) return;

      const puz = activePuzzleRef.current;
      if (e.key >= '1' && e.key <= String(puz.size)) {
        e.preventDefault();
        handleDigitEntry(Number(e.key));
      } else if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') {
        e.preventDefault();
        const erased = eraseSkyscrapersCell(stateRef.current);
        if (erased !== stateRef.current) {
          onPlayFoley('key_backspace');
          persistState(erased);
        }
      } else if (e.key === 'p' || e.key === 'P' || e.key === 'n' || e.key === 'N') {
        e.preventDefault();
        onPlayFoley('ui_click');
        const nextTool = stateRef.current.tool === 'pencil' ? 'fill' : 'pencil';
        persistState(setSkyscrapersTool(stateRef.current, nextTool));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        persistState(moveSkyscrapersSelection(stateRef.current, puz, 'up'));
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        persistState(moveSkyscrapersSelection(stateRef.current, puz, 'down'));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        persistState(moveSkyscrapersSelection(stateRef.current, puz, 'left'));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        persistState(moveSkyscrapersSelection(stateRef.current, puz, 'right'));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleDigitEntry, onPlayFoley, persistState]);

  const handleJumpToBoard = useCallback(
    (targetIdx: number) => {
      if (seedPool.length === 0) return;
      const clampedIdx = Math.min(Math.max(0, targetIdx), seedPool.length - 1);
      const nextBoard = seedPool[clampedIdx] ?? puzzle;
      clearTimers();
      solvedFiredRef.current = false;
      halfwayFiredRef.current = false;
      setHintPulseKey(null);
      setNoticeText('');
      startedAtRef.current = Date.now();
      onPlayFoley('page_flip');
      persistState(createInitialSkyscrapersState(nextBoard, clampedIdx), nextBoard);
    },
    [clearTimers, onPlayFoley, persistState, puzzle, seedPool],
  );

  const handlePlayNextBoard = useCallback(() => {
    if (seedPool.length <= 1) return;
    const curIdx = Math.min(Math.max(0, stateRef.current.replayIndex ?? 0), seedPool.length - 1);
    handleJumpToBoard((curIdx + 1) % seedPool.length);
  }, [handleJumpToBoard, seedPool.length]);

  const skySummaryItems = useMemo(
    () =>
      seedPool.map((b, idx) => ({
        index: idx,
        id: b.id,
        title: sanitizeBoardTitle(b.title) || `Skyscrapers #${idx + 1}`,
        difficulty: b.difficulty,
        solved: idx === replayIndex && isSolvedNow,
      })),
    [isSolvedNow, replayIndex, seedPool],
  );

  useBoardSessionBridge({
    puzzleId: puzzle.id,
    currentIndex: replayIndex,
    items: skySummaryItems,
    isCurrentSolved: isSolvedNow,
    lazyLoading,
    onJumpToBoard: handleJumpToBoard,
  });

  // Register PuzzleEngineHandle
  useEffect(() => {
    registerHandle({
      requestHint() {
        const res = applySkyscrapersHint(stateRef.current, activePuzzleRef.current);
        if (res.action === 'already-solved' || !res.cell || res.height === null) return;
        onPlayFoley('hint_rustle');
        setHintPulseKey(skyKey(res.cell.r, res.cell.c));
        schedule(() => setHintPulseKey(null), 1200);
        showNotice(
          res.action === 'fixed-wrong'
            ? `Hint: Corrected one tower to height ${res.height}.`
            : `Hint: Raised a height-${res.height} brass tower.`,
          1800,
        );
        persistState(res.state);
      },
      undo() {
        if (stateRef.current.undoStack.length === 0) return;
        onPlayFoley('ui_click');
        persistState(undoSkyscrapers(stateRef.current));
      },
      redo() {
        if (stateRef.current.redoStack.length === 0) return;
        onPlayFoley('ui_click');
        persistState(redoSkyscrapers(stateRef.current));
      },
      reset() {
        clearTimers();
        solvedFiredRef.current = false;
        halfwayFiredRef.current = false;
        setHintPulseKey(null);
        setNoticeText('');
        startedAtRef.current = Date.now();
        onPlayFoley('page_flip');
        persistState(
          createInitialSkyscrapersState(activePuzzleRef.current, replayIndex),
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
  const sideDockLandscape = isLandscape && stageBox.width >= 380;
  const bezelPadPx = isLandscape ? 5 : isTight ? 7 : 10;
  const edgePx = isLandscape ? 20 : 28;
  const n = activePuzzle.size;

  const sideColReserve = sideDockLandscape ? 168 : 0;
  const availW = Math.max(160, stageBox.width - sideColReserve - bezelPadPx * 2 - 12);
  const availH = Math.max(
    132,
    stageBox.height - (sideDockLandscape ? 8 : isLandscape ? 54 : isTight ? 54 : 74) - bezelPadPx * 2 - 6,
  );
  const cellByW = Math.floor((availW - edgePx * 2) / n);
  const cellByH = Math.floor((availH - edgePx * 2) / n);
  const minCell = isLandscape ? 24 : n >= 5 ? 40 : 44;
  const cellPx = Math.max(minCell, Math.min(68, Math.min(cellByW, cellByH)));

  const totalPx = edgePx * 2 + cellPx * n;

  const renderSpyglassClue = (
    side: 'top' | 'bottom' | 'left' | 'right',
    idx: number,
    clue: number | null,
    status: SpyglassStatus,
    isActiveLane: boolean,
  ) => {
    const isHoriz = side === 'top' || side === 'bottom';
    const w = isHoriz ? cellPx : edgePx;
    const h = isHoriz ? edgePx : cellPx;
    const arrow = side === 'top' ? '▾' : side === 'bottom' ? '▴' : side === 'left' ? '▸' : '◂';

    const bg =
      clue === null
        ? '#261C12'
        : status === 'mismatch'
          ? '#6E2219'
          : status === 'satisfied'
            ? '#1E5236'
            : isActiveLane
              ? '#4B361F'
              : '#312316';
    const fg =
      status === 'mismatch'
        ? '#FFD9D4'
        : status === 'satisfied'
          ? '#D6F5E0'
          : isActiveLane
            ? '#F6D98B'
            : '#EFE4CE';

    return (
      <div
        key={`clue-${side}-${idx}`}
        data-spyglass={`${side}:${idx}`}
        data-spyglass-status={status}
        aria-label={
          clue === null ? undefined : `${side} lane ${idx + 1} sees ${clue} towers, ${status}`
        }
        style={{
          width: `${w}px`,
          height: `${h}px`,
          backgroundColor: bg,
          color: fg,
          display: 'flex',
          flexDirection: isHoriz ? 'row' : 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '2px',
          fontFamily: PRINT_TYPOGRAPHY.displayFamily,
          fontSize: '14px',
          fontWeight: 800,
          fontVariantNumeric: 'tabular-nums',
          lineHeight: 1,
          boxSizing: 'border-box',
          border:
            clue !== null && isActiveLane
              ? '1px solid #D9AC4C'
              : '0.5px solid rgba(155, 116, 48, 0.35)',
        }}
      >
        {clue !== null && (
          <>
            <span>{clue}</span>
            <span
              aria-hidden="true"
              style={{
                fontSize: '12px',
                opacity: 0.78,
                lineHeight: 1,
              }}
            >
              {arrow}
            </span>
          </>
        )}
      </div>
    );
  };

  const statusColor =
    evaluation.duplicateCells.size > 0 || evaluation.mismatchCount > 0
      ? PRINT_PALETTE.vermilion
      : isSolvedNow
        ? PRINT_PALETTE.pressGreen
        : '#5A3E10';

  const tierMeta = getDifficultyBadgeMeta(activePuzzle.difficulty);
  const footerText =
    noticeText ||
    (isSolvedNow
      ? activePuzzle.revealToast ?? CLOCKWORK_SKYSCRAPERS_WIT.winQuip
      : `${evaluation.satisfiedClueCount}/${evaluation.totalClueCount} spyglasses matched · ${evaluation.filledCells}/${evaluation.totalCells} towers`);

  return (
    <div
      ref={containerRef}
      data-puzzle-view="clockwork-skyscrapers"
      data-board-id={activePuzzle.id}
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: sideDockLandscape ? 'row' : 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: sideDockLandscape ? '12px' : isLandscape ? '4px' : isTight ? '6px' : '8px',
        padding: isLandscape ? '2px 6px' : '4px 6px',
        boxSizing: 'border-box',
        overflow: 'hidden',
        userSelect: 'none',
        WebkitUserSelect: 'none',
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
          role="grid"
          aria-label={`${activePuzzle.title} ${n} by ${n} Clockwork Skyscrapers skyline`}
          style={{
            width: `${totalPx}px`,
            height: `${totalPx}px`,
            display: 'grid',
            gridTemplateColumns: `${edgePx}px repeat(${n}, ${cellPx}px) ${edgePx}px`,
            gridTemplateRows: `${edgePx}px repeat(${n}, ${cellPx}px) ${edgePx}px`,
            border: '1px solid #B58E43',
            backgroundColor: '#261C12',
          }}
        >
          {/* Row 0: Corner + Top Spyglass Clues + Corner */}
          <div aria-hidden="true" style={{ width: `${edgePx}px`, height: `${edgePx}px`, backgroundColor: '#241A12' }} />
          {activePuzzle.top.map((cl, c) =>
            renderSpyglassClue('top', c, cl, evaluation.topStatus[c], state.selected.c === c),
          )}
          <div aria-hidden="true" style={{ width: `${edgePx}px`, height: `${edgePx}px`, backgroundColor: '#241A12' }} />

          {/* Interior Rows: Left Spyglass + N Tower Cells + Right Spyglass */}
          {Array.from({ length: n }, (_, r) => (
            <React.Fragment key={`sky-row-${r}`}>
              {renderSpyglassClue(
                'left',
                r,
                activePuzzle.left[r],
                evaluation.leftStatus[r],
                state.selected.r === r,
              )}

              {Array.from({ length: n }, (_, c) => {
                const key = skyKey(r, c);
                const val = state.values[r]?.[c] ?? 0;
                const notes = state.notes[r]?.[c] ?? [];
                const isSelected = state.selected.r === r && state.selected.c === c;
                const inSameLane = state.selected.r === r || state.selected.c === c;
                const isDup = evaluation.duplicateCells.has(key);
                const isHinted = hintPulseKey === key;

                const warmthIdx = val > 0 ? Math.min(TOWER_WARMTH_BG.length - 1, val - 1) : 0;
                const bg = isSelected
                  ? '#E1ECF8'
                  : isHinted
                    ? '#DCF0E3'
                    : isDup
                      ? '#FDE5E1'
                      : val > 0
                        ? TOWER_WARMTH_BG[warmthIdx]
                        : inSameLane
                          ? '#F5EEDB'
                          : '#FAF6EC';

                const pipFillRatio = val > 0 ? val / n : 0;
                const barHeightPx = val > 0 ? Math.max(4, Math.round(pipFillRatio * 10)) : 0;

                return (
                  <button
                    key={key}
                    type="button"
                    data-sky-cell={key}
                    data-tower-height={val}
                    data-cell-duplicate={isDup ? 'true' : 'false'}
                    aria-label={`Row ${r + 1} column ${c + 1}, ${
                      val > 0
                        ? `tower height ${val}`
                        : notes.length > 0
                          ? `notes ${notes.join(' ')}`
                          : 'empty plot'
                    }`}
                    onClick={() => {
                      if (stateRef.current.tool === 'erase' && isSelected) {
                        const erased = eraseSkyscrapersCell(stateRef.current);
                        if (erased !== stateRef.current) {
                          onPlayFoley('key_backspace');
                          persistState(erased);
                          return;
                        }
                      }
                      onPlayFoley('ui_click');
                      const nextSel = selectSkyscrapersCell(
                        stateRef.current,
                        activePuzzleRef.current,
                        r,
                        c,
                      );
                      stateRef.current = nextSel;
                      setState(nextSel);
                    }}
                    style={{
                      position: 'relative',
                      width: `${cellPx}px`,
                      height: `${cellPx}px`,
                      padding: '2px',
                      margin: 0,
                      boxSizing: 'border-box',
                      border: isSelected
                        ? `2.5px solid ${PRINT_PALETTE.cobalt}`
                        : '0.5px solid #C5B38F',
                      backgroundColor: bg,
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      outline: 'none',
                      overflow: 'hidden',
                    }}
                  >
                    {val > 0 ? (
                      <>
                        <span
                          style={{
                            fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                            fontSize: `${Math.max(14, Math.min(28, Math.round(cellPx * 0.46)))}px`,
                            fontWeight: 800,
                            fontVariantNumeric: 'tabular-nums',
                            color: isDup
                              ? PRINT_PALETTE.vermilion
                              : isSolvedNow
                                ? PRINT_PALETTE.pressGreen
                                : PUZZLE_CSS_TOKENS.ink,
                            lineHeight: 1,
                            marginBottom: '3px',
                          }}
                        >
                          {val}
                        </span>
                        {/* Architectural Ascending Brass Plinth / Spire Height-Pip Bar */}
                        <span
                          data-height-plinth={val}
                          aria-hidden="true"
                          style={{
                            position: 'absolute',
                            bottom: '3px',
                            left: '6px',
                            right: '6px',
                            height: `${barHeightPx}px`,
                            borderRadius: '2px 2px 0 0',
                            background: isDup
                              ? PRINT_PALETTE.vermilion
                              : val === n
                                ? 'linear-gradient(90deg, #8F5E14 0%, #E5B647 50%, #8F5E14 100%)'
                                : 'linear-gradient(90deg, #9C7838 0%, #C9A14A 100%)',
                            opacity: isDup ? 0.85 : 0.65 + pipFillRatio * 0.35,
                          }}
                        />
                      </>
                    ) : notes.length > 0 ? (
                      <span
                        data-cell-notes={notes.join(',')}
                        style={{
                          fontFamily: PRINT_TYPOGRAPHY.uiFamily,
                          fontSize: '12px',
                          fontWeight: 700,
                          fontVariantNumeric: 'tabular-nums',
                          lineHeight: 1.05,
                          letterSpacing: '0.03em',
                          color: PUZZLE_CSS_TOKENS.graphite,
                          textAlign: 'center',
                        }}
                      >
                        {notes.join(' ')}
                      </span>
                    ) : null}
                  </button>
                );
              })}

              {renderSpyglassClue(
                'right',
                r,
                activePuzzle.right[r],
                evaluation.rightStatus[r],
                state.selected.r === r,
              )}
            </React.Fragment>
          ))}

          {/* Bottom Row: Corner + Bottom Spyglass Clues + Corner */}
          <div aria-hidden="true" style={{ width: `${edgePx}px`, height: `${edgePx}px`, backgroundColor: '#241A12' }} />
          {activePuzzle.bottom.map((cl, c) =>
            renderSpyglassClue('bottom', c, cl, evaluation.bottomStatus[c], state.selected.c === c),
          )}
          <div aria-hidden="true" style={{ width: `${edgePx}px`, height: `${edgePx}px`, backgroundColor: '#241A12' }} />
        </div>
      </div>

      {/* Stationary Editorial Status Line + Post-Solve Next Board Switcher */}
      <div
        style={{
          width: sideDockLandscape ? 'clamp(136px, 28%, 196px)' : `${totalPx + bezelPadPx * 2 + 4}px`,
          maxWidth: '100%',
          minWidth: 0,
          display: 'flex',
          flexDirection: 'column',
          alignItems: sideDockLandscape ? 'flex-start' : 'center',
          gap: '6px',
          flexShrink: sideDockLandscape ? 1 : 0,
        }}
      >
        <div
          aria-live="polite"
          style={{
            minHeight: '22px',
            width: '100%',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: sideDockLandscape ? 'flex-start' : 'center',
            gap: '6px',
            textAlign: sideDockLandscape ? 'left' : 'center',
            fontFamily: PRINT_TYPOGRAPHY.uiFamily,
            fontSize: '12px',
            fontWeight: 700,
            lineHeight: 1.2,
            color: statusColor,
          }}
        >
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
          <span data-skyscrapers-notice="true">{footerText}</span>
        </div>

        {isSolvedNow && seedPool.length > 1 && (
          <button
            type="button"
            data-skyscrapers-next="true"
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
