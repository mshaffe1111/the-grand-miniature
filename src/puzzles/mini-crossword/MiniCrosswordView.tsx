import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PUZZLE_CSS_TOKENS } from '../shared/puzzleThemeVars';
import {
  CELEBRATION_TIMING,
  PRINT_PALETTE,
  PRINT_TYPOGRAPHY,
  type MiniCrosswordData,
  type PuzzlePageProps,
} from '../../contracts';
import { getCrosswordSolvedWit } from '../shared/livingWorldWit';
import { useStaleSolvedSelfHeal } from '../shared/useStaleSolvedSelfHeal';
import { getMiniCrosswordReplayPool } from '../shared/vol1ReplayBank';
import {
  guardSavedStateForBoard,
  isSavedBoardPendingLazy,
  resolveSavedBoardIndex,
  sanitizeBoardTitle,
  withBoardSaveStamp,
} from '../shared/saveHygiene';
import { notifyBoardSolved, useBoardSessionBridge } from '../shared/boardSessionBridge';
import {
  getCachedLazyCrosswords,
  isCampaignPuzzleId,
  loadLazyCrosswords,
  useLazyReplayExtras,
} from '../content/lazyReplayLoader';
import {
  applyMiniCrosswordHint,
  backspaceMiniCrossword,
  checkMiniCrosswordEntries,
  computeMiniCrosswordProgress,
  createInitialMiniCrosswordState,
  formatCrosswordContextStrip,
  getActiveClue,
  getClueNumberGrid,
  getOrderedClues,
  getWordCells,
  hydrateMiniCrosswordState,
  inputMiniCrosswordChar,
  isBlackSquare,
  isClueFilled,
  isMiniCrosswordGridFull,
  isMiniCrosswordSolved,
  moveMiniCrosswordArrow,
  redoMiniCrossword,
  selectClueByMeta,
  selectMiniCrosswordCell,
  stepMiniCrosswordClue,
  toggleMiniCrosswordDirection,
  undoMiniCrossword,
  type MiniCrosswordState,
} from './engine';

export const MiniCrosswordView: React.FC<
  PuzzlePageProps<MiniCrosswordData, MiniCrosswordState>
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
  const baseReplayPool = useMemo(() => getMiniCrosswordReplayPool(puzzle), [puzzle]);
  const cwKind = puzzle.kind === 'classic-crossword' ? 'classic-crossword' : 'mini-crossword';
  const { extras: wave5Crosswords, loading: lazyLoading } = useLazyReplayExtras(
    isCampaignPuzzleId(puzzle.id),
    () => getCachedLazyCrosswords(cwKind),
    () => loadLazyCrosswords(cwKind),
    `cw-lazy:${puzzle.id}:${cwKind}`,
  );
  const replayPool = useMemo(() => {
    if (wave5Crosswords.length === 0) return baseReplayPool;
    const seen = new Set(baseReplayPool.map((b) => b.id));
    return [...baseReplayPool, ...wave5Crosswords.filter((b) => !seen.has(b.id))];
  }, [baseReplayPool, wave5Crosswords]);
  const [state, setState] = useState<MiniCrosswordState>(() => {
    const idx = resolveSavedBoardIndex(
      replayPool,
      savedState as (MiniCrosswordState & { boardId?: string }) | null,
    );
    const target = replayPool[idx] ?? puzzle;
    const guarded = guardSavedStateForBoard(savedState, target.id);
    return hydrateMiniCrosswordState(target, guarded ? { ...guarded, replayIndex: idx } : null);
  });
  const replayIndex = Math.min(Math.max(0, state.replayIndex ?? 0), replayPool.length - 1);
  const activePuzzle = replayPool[replayIndex] ?? puzzle;

  const deepCwHydratedForRef = useRef<string | null>(null);
  useEffect(() => {
    if (lazyLoading || deepCwHydratedForRef.current === puzzle.id) return;
    deepCwHydratedForRef.current = puzzle.id;
    const savedIdx = resolveSavedBoardIndex(
      replayPool,
      savedState as (MiniCrosswordState & { boardId?: string }) | null,
    );
    if (savedIdx >= baseReplayPool.length && savedIdx < replayPool.length) {
      const target = replayPool[savedIdx] ?? puzzle;
      const guarded = guardSavedStateForBoard(savedState, target.id);
      const next = hydrateMiniCrosswordState(
        target,
        guarded ? { ...guarded, replayIndex: savedIdx } : null,
      );
      setState(next);
      stateRef.current = next;
      activePuzzleRef.current = target;
      solvedFiredRef.current = isMiniCrosswordSolved(next, target);
    }
  }, [baseReplayPool.length, lazyLoading, puzzle, replayPool, savedState]);

  const [celebrating, setCelebrating] = useState(false);
  const [celebratePulse, setCelebratePulse] = useState(false);
  const [almostNotice, setAlmostNotice] = useState(false);
  const [checkToast, setCheckToast] = useState<string>('');
  const [wordBounceKeys, setWordBounceKeys] = useState<Set<string>>(() => new Set());
  const [cluesDrawerOpen, setCluesDrawerOpen] = useState(false);
  const [shellSyncTick, setShellSyncTick] = useState(0);
  const [stageBox, setStageBox] = useState<{ width: number; height: number }>({
    width: 380,
    height: 320,
  });

  const containerRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;
  const activePuzzleRef = useRef(activePuzzle);
  activePuzzleRef.current = activePuzzle;
  const solvedFiredRef = useRef(isMiniCrosswordSolved(state, activePuzzle));
  const startedAtRef = useRef(Date.now());
  const prevSavedStateRef = useRef<MiniCrosswordState | null | undefined>(savedState);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const measure = () => {
      if (el.clientHeight > 0 && el.clientWidth > 0) {
        setStageBox((prev) =>
          prev.width === el.clientWidth && prev.height === el.clientHeight
            ? prev
            : { width: el.clientWidth, height: el.clientHeight },
        );
      }
    };
    measure();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver((entries) => {
        const w = Math.round(entries[0]?.contentRect.width ?? el.clientWidth);
        const h = Math.round(entries[0]?.contentRect.height ?? el.clientHeight);
        if (w > 0 && h > 0) {
          setStageBox((prev) => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
        }
      });
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);

  useEffect(() => {
    const id = window.setTimeout(() => setShellSyncTick((t) => t + 1), 0);
    return () => window.clearTimeout(id);
  }, [puzzle.id]);

  // Re-hydrate if switching puzzles
  const hydratedPuzzleIdRef = useRef<string>(puzzle.id);
  useEffect(() => {
    if (hydratedPuzzleIdRef.current === puzzle.id) return;
    hydratedPuzzleIdRef.current = puzzle.id;
    const idx = resolveSavedBoardIndex(
      replayPool,
      savedState as (MiniCrosswordState & { boardId?: string }) | null,
    );
    const targetPuzzle = replayPool[idx] ?? puzzle;
    const guarded = guardSavedStateForBoard(savedState, targetPuzzle.id);
    const next = hydrateMiniCrosswordState(
      targetPuzzle,
      guarded ? { ...guarded, replayIndex: idx } : null,
    );
    setState(next);
    stateRef.current = next;
    activePuzzleRef.current = targetPuzzle;
    const alreadySolved = isMiniCrosswordSolved(next, targetPuzzle);
    solvedFiredRef.current = alreadySolved;
    setCelebrating(alreadySolved);
    setCelebratePulse(false);
    setAlmostNotice(!alreadySolved && isMiniCrosswordGridFull(next, targetPuzzle));
    setCheckToast('');
    setCluesDrawerOpen(false);
    startedAtRef.current = Date.now();
    prevSavedStateRef.current = savedState;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [puzzle.id]);

  // Guard against external Shell Clear Page / Play Again deleting savedState directly ([P0-BLOCKER-P11-SOFTLOCK])
  useEffect(() => {
    const prevSaved = prevSavedStateRef.current;
    prevSavedStateRef.current = savedState;
    const hasAnyEntry =
      stateRef.current.entries.some((row) => row.some((ch) => ch !== '')) ||
      (stateRef.current.replayIndex ?? 0) > 0;
    if (
      prevSaved != null &&
      savedState == null &&
      (hasAnyEntry || solvedFiredRef.current || celebrating)
    ) {
      solvedFiredRef.current = false;
      setCelebrating(false);
      setCelebratePulse(false);
      setAlmostNotice(false);
      setCheckToast('');
      setCluesDrawerOpen(false);
      startedAtRef.current = Date.now();
      const curIdx = Math.min(Math.max(0, stateRef.current.replayIndex ?? 0), Math.max(0, replayPool.length - 1));
      const curBoard = replayPool[curIdx] ?? activePuzzleRef.current ?? puzzle;
      const fresh = createInitialMiniCrosswordState(curBoard, curIdx);
      stateRef.current = fresh;
      activePuzzleRef.current = curBoard;
      setState(fresh);
      onKeyboardSpecChange({
        kind: 'qwerty',
        primaryActionLabel: fresh.direction === 'across' ? 'Across ⇄' : 'Down ⇄',
        primaryActionId: 'TOGGLE_DIR',
      });
      onCapabilitiesChange({
        canUndo: false,
        canRedo: false,
        canHint: true,
        isZoomed: false,
      });
      onContextStripChange(formatCrosswordContextStrip(fresh, puzzle));
      setShellSyncTick((t) => t + 1);
    }
  }, [
    celebrating,
    onCapabilitiesChange,
    onContextStripChange,
    onKeyboardSpecChange,
    puzzle,
    savedState,
  ]);

  const clueNumbers = useMemo(() => getClueNumberGrid(activePuzzle), [activePuzzle]);
  const orderedClues = useMemo(() => getOrderedClues(activePuzzle), [activePuzzle]);
  const acrossClues = useMemo(
    () => orderedClues.filter((c) => c.direction === 'across'),
    [orderedClues],
  );
  const downClues = useMemo(
    () => orderedClues.filter((c) => c.direction === 'down'),
    [orderedClues],
  );

  // [P0-BLOCKER-P11-SOFTLOCK]: Derive solved strictly from live grid state so Play Again NEVER softlocks!
  const isSolvedNow = isMiniCrosswordSolved(state, activePuzzle);

  useStaleSolvedSelfHeal({
    externalSolved,
    isSolvedNow,
    healKey: `${puzzle.id}:${replayIndex}`,
    getEnvelope: () =>
      withBoardSaveStamp(
        { ...stateRef.current, replayIndex },
        activePuzzleRef.current.id,
      ),
    getProgressPercent: () =>
      computeMiniCrosswordProgress(stateRef.current, activePuzzleRef.current).percent,
    onStateChange,
    paused: isSavedBoardPendingLazy(
      baseReplayPool,
      savedState as (MiniCrosswordState & { boardId?: string }) | null,
      lazyLoading,
    ),
  });

  const commitState = useCallback(
    (next: MiniCrosswordState, targetPuzzleOverride?: MiniCrosswordData) => {
      const targetPuz = targetPuzzleOverride ?? activePuzzleRef.current;
      const prev = stateRef.current;
      stateRef.current = next;
      activePuzzleRef.current = targetPuz;
      setState(next);
      const { percent } = computeMiniCrosswordProgress(next, targetPuz);
      onStateChange(withBoardSaveStamp(next, targetPuz.id), percent);

      // Detect newly completed Across/Down word for joyful celebratory bounce ripple
      if (!targetPuzzleOverride) {
        const newlyCompleted = new Set<string>();
        for (const cl of orderedClues) {
          if (!isClueFilled(prev, targetPuz, cl) && isClueFilled(next, targetPuz, cl)) {
            for (const cell of getWordCells(targetPuz, cl.row, cl.col, cl.direction)) {
              newlyCompleted.add(`${cell.row},${cell.col}`);
            }
          }
        }
        if (newlyCompleted.size > 0) {
          setWordBounceKeys(newlyCompleted);
          window.setTimeout(() => setWordBounceKeys(new Set()), 420);
        }
      }

      const solvedNow = isMiniCrosswordSolved(next, targetPuz);
      if (solvedNow) {
        if (!solvedFiredRef.current) {
          solvedFiredRef.current = true;
          setAlmostNotice(false);
          setCheckToast('');
          setCluesDrawerOpen(false);
          setCelebrating(true);
          setCelebratePulse(true);
          window.setTimeout(() => setCelebratePulse(false), CELEBRATION_TIMING.rippleMs);
          onPlayFoley('success_chime');
          const witLine = getCrosswordSolvedWit(puzzle.id, puzzle.kind);
          notifyBoardSolved(onSolved, {
            puzzleId: puzzle.id,
            boardId: targetPuz.id,
            difficulty: targetPuz.kind === 'classic-crossword' ? 'medium' : 'easy',
            elapsedMs: Date.now() - startedAtRef.current,
            hintsUsed: next.hintsUsed,
            summaryLine:
              (next.replayIndex ?? 0) > 0
                ? `${targetPuz.title} — ${targetPuz.authorNote}`
                : witLine
                  ? witLine
                  : next.hintsUsed === 0
                    ? `Solved cleanly — ${targetPuz.authorNote}`
                    : `Completed with ${next.hintsUsed} hint${next.hintsUsed === 1 ? '' : 's'}`,
          });
        }
      } else {
        solvedFiredRef.current = false;
        setCelebrating(false);
        setCelebratePulse(false);
        if (isMiniCrosswordGridFull(next, targetPuz)) {
          setAlmostNotice(true);
        } else {
          setAlmostNotice(false);
        }
      }
    },
    [onPlayFoley, onSolved, onStateChange, orderedClues, puzzle.id, puzzle.kind],
  );

  const handleJumpToMini = useCallback(
    (targetIdx: number) => {
      if (replayPool.length === 0) return;
      const clampedIdx = Math.min(Math.max(0, targetIdx), replayPool.length - 1);
      const nextPuzzle = replayPool[clampedIdx] ?? puzzle;
      solvedFiredRef.current = false;
      setCelebrating(false);
      setCelebratePulse(false);
      setAlmostNotice(false);
      setCheckToast('');
      setCluesDrawerOpen(false);
      setWordBounceKeys(new Set());
      startedAtRef.current = Date.now();
      onPlayFoley('page_flip');
      const fresh = createInitialMiniCrosswordState(nextPuzzle, clampedIdx);
      commitState(fresh, nextPuzzle);
      setShellSyncTick((t) => t + 1);
    },
    [commitState, onPlayFoley, puzzle, replayPool],
  );

  const handlePlayNextMini = useCallback(() => {
    if (replayPool.length <= 1) return;
    const curIdx = Math.min(Math.max(0, stateRef.current.replayIndex ?? 0), replayPool.length - 1);
    handleJumpToMini((curIdx + 1) % replayPool.length);
  }, [handleJumpToMini, replayPool.length]);

  const cwPoolSummaryItems = useMemo(
    () =>
      replayPool.map((b, idx) => ({
        index: idx,
        id: b.id,
        title: sanitizeBoardTitle(b.title) || `Crossword #${idx + 1}`,
        solved: idx === replayIndex && isSolvedNow,
      })),
    [isSolvedNow, replayIndex, replayPool],
  );

  useBoardSessionBridge({
    puzzleId: puzzle.id,
    currentIndex: replayIndex,
    items: cwPoolSummaryItems,
    isCurrentSolved: isSolvedNow,
    lazyLoading,
    onJumpToBoard: handleJumpToMini,
  });

  // Publish Shell keyboard spec
  useEffect(() => {
    onKeyboardSpecChange({
      kind: isSolvedNow ? 'none' : 'qwerty',
      primaryActionLabel: state.direction === 'across' ? 'Across ⇄' : 'Down ⇄',
      primaryActionId: 'TOGGLE_DIR',
    });
  }, [isSolvedNow, onKeyboardSpecChange, shellSyncTick, state.direction]);

  // Publish Shell capabilities (Undo/Redo ALWAYS active even after solving!)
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

  // Publish active clue to Shell contextStrip (<= 72 chars guaranteed; zero conflicting inner #k/M counter!)
  useEffect(() => {
    const strip = formatCrosswordContextStrip(state, activePuzzle);
    onContextStripChange(strip);
  }, [activePuzzle, onContextStripChange, shellSyncTick, state]);

  const runCheckMistakes = useCallback(() => {
    if (solvedFiredRef.current) return;
    const { state: checked, wrongCount } = checkMiniCrosswordEntries(
      stateRef.current,
      activePuzzleRef.current,
    );
    onPlayFoley(wrongCount > 0 ? 'error_thud' : 'ui_click');
    commitState(checked);
    const msg =
      wrongCount === 1
        ? '1 letter needs another look!'
        : wrongCount > 1
          ? `${wrongCount} letters need another look!`
          : 'Every filled letter looks right!';
    setCheckToast(msg);
    window.setTimeout(() => {
      setCheckToast((cur) => (cur === msg ? '' : cur));
    }, 3200);
  }, [commitState, onPlayFoley]);

  // Subscribe to Book Shell KeyboardInputChannel
  useEffect(() => {
    return keyboardChannel.subscribe((ev) => {
      if (solvedFiredRef.current) return;
      const cur = stateRef.current;
      const puz = activePuzzleRef.current;
      if (ev.type === 'char') {
        const next = inputMiniCrosswordChar(cur, puz, ev.value);
        if (next !== cur) {
          setCheckToast('');
          onPlayFoley('key_tap');
          commitState(next);
        }
      } else if (ev.type === 'backspace') {
        const next = backspaceMiniCrossword(cur, puz, ev.clearWord);
        if (next !== cur) {
          setCheckToast('');
          onPlayFoley('key_backspace');
          commitState(next);
        }
      } else if (ev.type === 'action') {
        if (ev.id === 'TOGGLE_DIR') {
          const next = toggleMiniCrosswordDirection(cur, puz);
          onPlayFoley('ui_click');
          commitState(next);
        } else if (ev.id === 'NEXT_CLUE' || ev.id === 'ENTER') {
          const next = stepMiniCrosswordClue(cur, puz, 1);
          onPlayFoley('ui_click');
          commitState(next);
        } else if (ev.id === 'PREV_CLUE') {
          const next = stepMiniCrosswordClue(cur, puz, -1);
          onPlayFoley('ui_click');
          commitState(next);
        } else if (ev.id === 'CHECK') {
          runCheckMistakes();
        }
      }
    });
  }, [commitState, keyboardChannel, onPlayFoley, runCheckMistakes]);

  // Physical PC arrow grid navigation ONLY (letters, backspace, enter, AND Tab flow strictly via BookShell keyboardChannel — RT-108!)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || solvedFiredRef.current) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const cur = stateRef.current;
      const puz = activePuzzleRef.current;
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        commitState(moveMiniCrosswordArrow(cur, puz, 'up'));
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        commitState(moveMiniCrosswordArrow(cur, puz, 'down'));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        commitState(moveMiniCrosswordArrow(cur, puz, 'left'));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        commitState(moveMiniCrosswordArrow(cur, puz, 'right'));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [commitState]);

  // Register imperative Shell handle
  useEffect(() => {
    registerHandle({
      requestHint() {
        if (solvedFiredRef.current) return;
        const { state: next, hintedCell } = applyMiniCrosswordHint(
          stateRef.current,
          activePuzzleRef.current,
        );
        if (hintedCell) {
          onPlayFoley('hint_rustle');
          commitState(next);
        }
      },
      undo() {
        const next = undoMiniCrossword(stateRef.current);
        if (next !== stateRef.current) {
          onPlayFoley('pencil_tap');
          commitState(next);
        }
      },
      redo() {
        const next = redoMiniCrossword(stateRef.current);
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
        setCelebratePulse(false);
        setAlmostNotice(false);
        setCheckToast('');
        setCluesDrawerOpen(false);
        startedAtRef.current = Date.now();
        onPlayFoley('page_flip');
        const fresh = createInitialMiniCrosswordState(curPuz, curIdx);
        commitState(fresh, curPuz);
        onKeyboardSpecChange({
          kind: 'qwerty',
          primaryActionLabel: fresh.direction === 'across' ? 'Across ⇄' : 'Down ⇄',
          primaryActionId: 'TOGGLE_DIR',
        });
        onCapabilitiesChange({
          canUndo: false,
          canRedo: false,
          canHint: true,
          isZoomed: false,
        });
        onContextStripChange(formatCrosswordContextStrip(fresh, puzzle));
        setShellSyncTick((t) => t + 1);
      },
      zoomReset() {
        // Crossword fits 100% natively without zoom
      },
    });
    return () => registerHandle(null);
  }, [
    commitState,
    onCapabilitiesChange,
    onContextStripChange,
    onKeyboardSpecChange,
    onPlayFoley,
    puzzle,
    registerHandle,
    shellSyncTick,
  ]);

  const activeWordSet = useMemo(() => {
    const cells = getWordCells(activePuzzle, state.activeRow, state.activeCol, state.direction);
    return new Set(cells.map((c) => `${c.row},${c.col}`));
  }, [activePuzzle, state.activeCol, state.activeRow, state.direction]);

  const activeClue = useMemo(
    () => getActiveClue(activePuzzle, state.activeRow, state.activeCol, state.direction),
    [activePuzzle, state.activeCol, state.activeRow, state.direction],
  );

  const isDesktop = viewportMode === 'desktop';
  const isTight = viewportMode === 'portrait-tight';
  const isLandscape = viewportMode === 'landscape';

  const gridDim = Math.max(activePuzzle.rows, activePuzzle.cols);
  const isTightLarge = isTight && gridDim >= 7;
  const stageHeight = stageBox.height;
  const stageWidth = stageBox.width;
  const bezelPadPx = isDesktop ? 7 : isLandscape ? 2 : isTightLarge ? 2 : isTight ? 3 : 6;
  const landscapeMiniCellPx =
    stageHeight >= 292
      ? Math.max(44, Math.min(50, Math.floor((stageHeight - 66) / Math.max(1, gridDim))))
      : 44;
  // [P0-VETO4-KB-01]: Maximize 7x7 cells cleanly up to >= 44px on 844x390 Landscape without clipping!
  const landscapeLargeCellPx = Math.max(
    32,
    Math.min(46, Math.floor((stageHeight - 14) / Math.max(1, gridDim))),
  );
  // [PASS19-P11-TIGHT]: On 360x660 7x7 Classic Crossword, trim vertical spacing + 1px/cell
  // so the 44px Clues button sits cleanly above the Undo / Redo divider with zero bottom clip!
  const tightLargeCellPx =
    stageHeight > 0 && stageHeight < 372
      ? Math.max(41, Math.min(43, Math.floor((stageHeight - 59) / Math.max(1, gridDim))))
      : 43;
  const cellSizePx =
    gridDim >= 7
      ? isDesktop
        ? 46
        : isLandscape
          ? landscapeLargeCellPx
          : isTight
            ? tightLargeCellPx
            : 48
      : isDesktop
        ? 56
        : isLandscape
          ? landscapeMiniCellPx
          : isTight
            ? 52
            : 60;
  const gridInnerWidthPx = cellSizePx * activePuzzle.cols;
  const gridOuterWidthPx = gridInnerWidthPx + 4 + bezelPadPx * 2 + 4;
  const hideNavInLandscapeLarge = isLandscape && gridDim >= 7;
  const showLandscapeSideRail = hideNavInLandscapeLarge && !isSolvedNow && stageWidth >= gridOuterWidthPx + 84;
  const showLandscapeSolvedRail = isLandscape && isSolvedNow && replayPool.length > 1;
  const useLandscapeRow = showLandscapeSideRail || showLandscapeSolvedRail;

  return (
    <div
      ref={containerRef}
      data-crossword-stage="true"
      style={{
        position: 'relative',
        display: 'flex',
        flexDirection: useLandscapeRow ? 'row' : 'column',
        alignItems: useLandscapeRow ? 'flex-start' : 'center',
        justifyContent: useLandscapeRow ? 'center' : 'flex-start',
        gap: isDesktop ? '10px' : isLandscape ? '10px' : '6px',
        width: '100%',
        height: '100%',
        padding: isTightLarge
          ? '0px 6px'
          : isTight
            ? '2px 6px'
            : isLandscape
              ? '2px 6px'
              : isDesktop
                ? '8px 14px'
                : '4px 10px',
        boxSizing: 'border-box',
        backgroundColor: PUZZLE_CSS_TOKENS.paper,
        color: PUZZLE_CSS_TOKENS.ink,
        fontFamily: PRINT_TYPOGRAPHY.uiFamily,
        userSelect: 'none',
        touchAction: 'manipulation',
        overflow: 'hidden',
      }}
    >
      {/* Left/Center Column: Crisp Printed Grid + Quick Clue Stepper */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: isTightLarge ? '2px' : isTight ? '5px' : '7px',
          marginTop: isLandscape ? 'auto' : undefined,
          marginBottom: isLandscape ? 'auto' : undefined,
        }}
      >
        {/* EXT-05: Crisp Editorial Check-Mistakes Toast (Zero layout shift when active!) */}
        {checkToast && (
          <div
            role="status"
            aria-live="polite"
            style={{
              padding: '2px 10px',
              borderBottomWidth: '2px',
              borderBottomStyle: 'solid',
              borderBottomColor: PRINT_PALETTE.vermilion,
              backgroundColor: '#FBEAE7',
              color: PRINT_PALETTE.vermilion,
              fontFamily: PRINT_TYPOGRAPHY.displayFamily,
              fontSize: '13px',
              fontWeight: 700,
              letterSpacing: '0.02em',
            }}
          >
            {checkToast}
          </div>
        )}

        {/* P1-VIBE-GAP: Sculpted Dark Walnut & Burnished Antique-Brass Letterpress Frame */}
        <div
          style={{
            paddingTop: `${bezelPadPx}px`,
            paddingBottom: `${bezelPadPx}px`,
            paddingLeft: `${bezelPadPx}px`,
            paddingRight: `${bezelPadPx}px`,
            background: 'linear-gradient(155deg, #3D2B1F 0%, #2A1D15 55%, #37261A 100%)',
            borderWidth: isTight || isLandscape ? '1.5px' : '2px',
            borderStyle: 'solid',
            borderColor: '#C9A045',
            boxShadow:
              'inset 0 1px 0 rgba(255, 240, 198, 0.26), 0 0 0 1.5px #735318, 0 7px 18px rgba(28, 27, 25, 0.2)',
          }}
        >
        <div
          role="grid"
          aria-label={activePuzzle.title}
          style={{
            display: 'grid',
            gridTemplateColumns: `repeat(${activePuzzle.cols}, ${cellSizePx}px)`,
            gridTemplateRows: `repeat(${activePuzzle.rows}, ${cellSizePx}px)`,
            width: 'fit-content',
            borderWidth: '2px',
            borderStyle: 'solid',
            borderColor: PUZZLE_CSS_TOKENS.ink,
            backgroundColor: PUZZLE_CSS_TOKENS.ink,
            gap: '0px',
            overflow: 'hidden',
          }}
        >
          {Array.from({ length: activePuzzle.rows }, (_, r) =>
            Array.from({ length: activePuzzle.cols }, (_, c) => {
              const black = isBlackSquare(activePuzzle, r, c);
              const key = `${r},${c}`;
              const isActive = !isSolvedNow && r === state.activeRow && c === state.activeCol;
              const inWord = !isSolvedNow && activeWordSet.has(key);
              const letter = state.entries[r]?.[c] ?? '';
              const isHint = state.revealed[r]?.[c] ?? false;
              const isWrong = state.checkedWrong[r]?.[c] ?? false;
              const num = clueNumbers[r]?.[c] ?? null;
              const hasRightRule = c < activePuzzle.cols - 1;
              const hasBottomRule = r < activePuzzle.rows - 1;

              if (black) {
                return (
                  <div
                    key={key}
                    aria-hidden="true"
                    style={{
                      width: `${cellSizePx}px`,
                      height: `${cellSizePx}px`,
                      boxSizing: 'border-box',
                      borderTopWidth: '0px',
                      borderLeftWidth: '0px',
                      borderRightWidth: hasRightRule ? '1.5px' : '0px',
                      borderBottomWidth: hasBottomRule ? '1.5px' : '0px',
                      borderStyle: 'solid',
                      borderColor: PUZZLE_CSS_TOKENS.ink,
                      backgroundColor: '#253240', // Deep Archival Navy-Charcoal with subtle corner bevel
                      boxShadow:
                        'inset 1.5px 1.5px 0 rgba(255, 255, 255, 0.12), inset -1.5px -1.5px 0 rgba(0, 0, 0, 0.3)',
                    }}
                  />
                );
              }

              // Strictly OPAQUE print-paper tints (RT-101 & EXT-05: crisp 1.5px #1C1B19 grid borders ALWAYS visible!)
              const isWordBouncing = wordBounceKeys.has(key);
              const bg =
                isSolvedNow || celebrating
                  ? '#D6ECDF'
                  : isWrong
                    ? '#FBE4DF'
                    : isActive
                      ? '#F8DF9C'
                      : inWord
                        ? '#DCE9F7'
                        : PUZZLE_CSS_TOKENS.paper;

              const rippleDelayMs = celebratePulse ? (r + c) * 40 : isWordBouncing ? (r + c) * 24 : 0;

              return (
                <button
                  key={key}
                  type="button"
                  role="gridcell"
                  aria-label={`Row ${r + 1} Column ${c + 1}${letter ? ` ${letter}` : ' empty'}${isWrong ? ', incorrect' : ''}`}
                  onPointerDown={(e) => {
                    e.preventDefault();
                    if (isSolvedNow) return;
                    onPlayFoley('ui_click');
                    commitState(selectMiniCrosswordCell(stateRef.current, activePuzzle, r, c));
                  }}
                  style={{
                    position: 'relative',
                    width: `${cellSizePx}px`,
                    height: `${cellSizePx}px`,
                    boxSizing: 'border-box',
                    padding: 0,
                    margin: 0,
                    borderTopWidth: '0px',
                    borderLeftWidth: '0px',
                    borderRightWidth: hasRightRule ? '1.5px' : '0px',
                    borderBottomWidth: hasBottomRule ? '1.5px' : '0px',
                    borderStyle: 'solid',
                    borderColor: PUZZLE_CSS_TOKENS.ink,
                    borderRadius: 0,
                    backgroundColor: bg,
                    boxShadow: isActive
                      ? `inset 0 0 0 2.5px ${isWrong ? PRINT_PALETTE.vermilion : PRINT_PALETTE.cobalt}`
                      : isWrong
                        ? `inset 0 0 0 2px ${PRINT_PALETTE.vermilion}`
                        : 'none',
                    cursor: isSolvedNow ? 'default' : 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    transition: `background-color ${CELEBRATION_TIMING.rippleMs / 2}ms ease ${rippleDelayMs}ms`,
                  }}
                >
                  {num !== null && (
                    <span
                      style={{
                        position: 'absolute',
                        top: '2px',
                        left: '3px',
                        fontSize: `${Math.max(12, Math.round(cellSizePx * 0.21))}px`,
                        lineHeight: 1,
                        fontWeight: 700,
                        color: PRINT_PALETTE.cobalt,
                        pointerEvents: 'none',
                      }}
                    >
                      {num}
                    </span>
                  )}

                  <span
                    style={{
                      fontFamily: PRINT_TYPOGRAPHY.uiFamily,
                      fontSize: `${Math.max(18, Math.round(cellSizePx * 0.52))}px`,
                      fontWeight: 700,
                      lineHeight: 1,
                      paddingTop: '4px',
                      color: isWrong
                        ? PRINT_PALETTE.vermilion
                        : isHint
                          ? PRINT_PALETTE.cobalt
                          : PUZZLE_CSS_TOKENS.ink,
                      transform: celebratePulse || isWordBouncing ? 'scale(1.12)' : 'scale(1)',
                      transition: `transform 180ms ease ${rippleDelayMs}ms`,
                      pointerEvents: 'none',
                    }}
                  >
                    {letter}
                  </span>

                  {/* Subtle cobalt pencil corner dot for hint-revealed squares */}
                  {isHint && (
                    <span
                      aria-hidden="true"
                      style={{
                        position: 'absolute',
                        top: '3px',
                        right: '3px',
                        width: '5px',
                        height: '5px',
                        borderRadius: '50%',
                        backgroundColor: PRINT_PALETTE.cobalt,
                        pointerEvents: 'none',
                      }}
                    />
                  )}

                  {/* EXT-05: Crisp Vermilion diagonal check-mark + corner X on verified wrong letter */}
                  {isWrong && (
                    <>
                      <span
                        aria-hidden="true"
                        style={{
                          position: 'absolute',
                          inset: '3px',
                          background: `linear-gradient(to top left, transparent calc(50% - 1.5px), ${PRINT_PALETTE.vermilion} 50%, transparent calc(50% + 1.5px))`,
                          pointerEvents: 'none',
                        }}
                      />
                      <span
                        aria-hidden="true"
                        style={{
                          position: 'absolute',
                          top: '2px',
                          right: '3px',
                          fontSize: '12px',
                          lineHeight: 1,
                          fontWeight: 800,
                          color: PRINT_PALETTE.vermilion,
                          pointerEvents: 'none',
                        }}
                      >
                        ×
                      </span>
                    </>
                  )}
                </button>
              );
            }),
          )}
        </div>
        </div>

        {/* Hairline-Ruled Editorial Clue Bar — >= 44px touch targets, zero boxy chrome! */}
        {!isSolvedNow && !hideNavInLandscapeLarge && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              width: `${gridOuterWidthPx}px`,
              gap: '6px',
              borderBottomWidth: '1px',
              borderBottomStyle: 'solid',
              borderBottomColor: PUZZLE_CSS_TOKENS.paperRule,
            }}
          >
            <button
              type="button"
              onClick={() => {
                onPlayFoley('ui_click');
                commitState(stepMiniCrosswordClue(stateRef.current, activePuzzle, -1));
              }}
              style={{
                minHeight: '44px',
                minWidth: '52px',
                padding: '0 8px',
                border: 'none',
                backgroundColor: 'transparent',
                color: PUZZLE_CSS_TOKENS.ink,
                fontFamily: PRINT_TYPOGRAPHY.uiFamily,
                fontSize: '13px',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              ‹ Prev
            </button>

            {almostNotice ? (
              <button
                type="button"
                onClick={runCheckMistakes}
                style={{
                  minHeight: '44px',
                  flex: 1,
                  padding: '0 10px',
                  borderTopWidth: '0px',
                  borderLeftWidth: '0px',
                  borderRightWidth: '0px',
                  borderBottomWidth: '2px',
                  borderStyle: 'solid',
                  borderTopColor: 'transparent',
                  borderLeftColor: 'transparent',
                  borderRightColor: 'transparent',
                  borderBottomColor: PRINT_PALETTE.vermilion,
                  backgroundColor: '#FBEAE7',
                  color: PRINT_PALETTE.vermilion,
                  fontFamily: PRINT_TYPOGRAPHY.uiFamily,
                  fontSize: '13px',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                Almost! Check Mistakes
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  onPlayFoley('ui_click');
                  commitState(toggleMiniCrosswordDirection(stateRef.current, activePuzzle));
                }}
                style={{
                  minHeight: '44px',
                  flex: 1,
                  padding: '0 6px',
                  border: 'none',
                  backgroundColor: 'transparent',
                  color: PRINT_PALETTE.cobalt,
                  fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                  fontSize: '13px',
                  fontWeight: 700,
                  whiteSpace: 'nowrap',
                  cursor: 'pointer',
                }}
              >
                {state.direction === 'across' ? 'Across ⇄' : 'Down ⇄'}
              </button>
            )}

            {!isDesktop && (
              <button
                type="button"
                data-crossword-clues-toggle="true"
                aria-expanded={cluesDrawerOpen}
                onClick={() => {
                  onPlayFoley('ui_click');
                  setCluesDrawerOpen((prev) => !prev);
                }}
                style={{
                  minHeight: '44px',
                  padding: '0 10px',
                  borderTopWidth: '1px',
                  borderBottomWidth: '2px',
                  borderLeftWidth: '1px',
                  borderRightWidth: '1px',
                  borderStyle: 'solid',
                  borderTopColor: '#C9A045',
                  borderLeftColor: '#C9A045',
                  borderRightColor: '#C9A045',
                  borderBottomColor: '#735318',
                  backgroundColor: cluesDrawerOpen ? '#3D2B1F' : '#EFE4CE',
                  color: cluesDrawerOpen ? '#F6E3A6' : '#5A3E10',
                  fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                  fontSize: '12.5px',
                  fontWeight: 800,
                  whiteSpace: 'nowrap',
                  cursor: 'pointer',
                }}
              >
                Clues
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                onPlayFoley('ui_click');
                commitState(stepMiniCrosswordClue(stateRef.current, activePuzzle, 1));
              }}
              style={{
                minHeight: '44px',
                minWidth: '52px',
                padding: '0 8px',
                border: 'none',
                backgroundColor: 'transparent',
                color: PUZZLE_CSS_TOKENS.ink,
                fontFamily: PRINT_TYPOGRAPHY.uiFamily,
                fontSize: '13px',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Next ›
            </button>
          </div>
        )}

        {/* Zero-Clutter Post-Solve Bonus Mini Switcher (5 verified 5x5 Minis on Vol. 1 Page 1!) */}
        {isSolvedNow && replayPool.length > 1 && !showLandscapeSolvedRail && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '8px',
              width: `${gridOuterWidthPx}px`,
              paddingTop: '4px',
              borderTopWidth: '1.5px',
              borderBottomWidth: '0px',
              borderLeftWidth: '0px',
              borderRightWidth: '0px',
              borderStyle: 'solid',
              borderTopColor: '#C9A045',
              borderBottomColor: 'transparent',
              borderLeftColor: 'transparent',
              borderRightColor: 'transparent',
            }}
          >
            <span
              style={{
                fontFamily: PRINT_TYPOGRAPHY.uiFamily,
                fontSize: '12px',
                fontWeight: 700,
                color: '#5A3E10',
              }}
            >
              {activePuzzle.kind === 'classic-crossword' ? '7×7' : 'Mini'} {replayIndex + 1} /{' '}
              {replayPool.length} Solved
            </span>
            <button
              type="button"
              data-next-puzzle-btn="true"
              onClick={handlePlayNextMini}
              style={{
                minHeight: '44px',
                paddingTop: '0px',
                paddingBottom: '0px',
                paddingLeft: '14px',
                paddingRight: '14px',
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
              {activePuzzle.kind === 'classic-crossword'
                ? replayIndex + 1 < replayPool.length
                  ? `Next 7×7 (#${replayIndex + 2}/${replayPool.length}) →`
                  : `Replay #1/${replayPool.length} →`
                : replayIndex + 1 < replayPool.length
                  ? `Next Crossword (#${replayIndex + 2}/${replayPool.length}) →`
                  : `Replay #1/${replayPool.length} →`}
            </button>
          </div>
        )}
      </div>

      {/* Landscape Solved Side Rail — keeps 7x7 Row 1 100% unclipped at 844x390! */}
      {showLandscapeSolvedRail && (
        <div
          data-crossword-landscape-solved-rail="true"
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
            marginTop: 'auto',
            marginBottom: 'auto',
            paddingLeft: '10px',
            borderLeftWidth: '1.5px',
            borderLeftStyle: 'solid',
            borderLeftColor: '#C9A045',
            flexShrink: 0,
          }}
        >
          <span
            style={{
              fontFamily: PRINT_TYPOGRAPHY.uiFamily,
              fontSize: '12px',
              fontWeight: 700,
              color: '#5A3E10',
              whiteSpace: 'nowrap',
            }}
          >
            {activePuzzle.kind === 'classic-crossword' ? '7×7' : 'Mini'} {replayIndex + 1} /{' '}
            {replayPool.length} Solved
          </span>
          <button
            type="button"
            data-next-puzzle-btn="true"
            onClick={handlePlayNextMini}
            style={{
              minHeight: '44px',
              paddingTop: '0px',
              paddingBottom: '0px',
              paddingLeft: '14px',
              paddingRight: '14px',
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
            {activePuzzle.kind === 'classic-crossword'
              ? replayIndex + 1 < replayPool.length
                ? `Next 7×7 (#${replayIndex + 2}/${replayPool.length}) →`
                : `Replay #1/${replayPool.length} →`
              : replayIndex + 1 < replayPool.length
                ? `Next Crossword (#${replayIndex + 2}/${replayPool.length}) →`
                : `Replay #1/${replayPool.length} →`}
          </button>
        </div>
      )}

      {/* Landscape 7x7 Side Rail for Clues Drawer & Direction Toggle (preserves full vertical grid height!) */}
      {showLandscapeSideRail && (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'stretch',
            justifyContent: 'center',
            gap: '6px',
            width: '78px',
            marginTop: 'auto',
            marginBottom: 'auto',
            flexShrink: 0,
          }}
        >
          <button
            type="button"
            data-crossword-clues-toggle="true"
            aria-expanded={cluesDrawerOpen}
            onClick={() => {
              onPlayFoley('ui_click');
              setCluesDrawerOpen((prev) => !prev);
            }}
            style={{
              minHeight: '44px',
              padding: '0 6px',
              borderWidth: '1.5px',
              borderStyle: 'solid',
              borderColor: '#C9A045',
              backgroundColor: cluesDrawerOpen ? '#3D2B1F' : '#EFE4CE',
              color: cluesDrawerOpen ? '#F6E3A6' : '#5A3E10',
              fontFamily: PRINT_TYPOGRAPHY.displayFamily,
              fontSize: '12.5px',
              fontWeight: 800,
              cursor: 'pointer',
            }}
          >
            Clues
          </button>
          <button
            type="button"
            onClick={() => {
              onPlayFoley('ui_click');
              commitState(toggleMiniCrosswordDirection(stateRef.current, activePuzzle));
            }}
            style={{
              minHeight: '44px',
              padding: '0 6px',
              borderWidth: '1px',
              borderStyle: 'solid',
              borderColor: PUZZLE_CSS_TOKENS.paperRule,
              backgroundColor: PUZZLE_CSS_TOKENS.paperWarm,
              color: PRINT_PALETTE.cobalt,
              fontFamily: PRINT_TYPOGRAPHY.displayFamily,
              fontSize: '12px',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            {state.direction === 'across' ? 'Across ⇄' : 'Down ⇄'}
          </button>
          <button
            type="button"
            onClick={() => {
              onPlayFoley('ui_click');
              commitState(stepMiniCrosswordClue(stateRef.current, activePuzzle, 1));
            }}
            style={{
              minHeight: '44px',
              padding: '0 6px',
              borderWidth: '1px',
              borderStyle: 'solid',
              borderColor: PUZZLE_CSS_TOKENS.paperRule,
              backgroundColor: PUZZLE_CSS_TOKENS.paper,
              color: PUZZLE_CSS_TOKENS.ink,
              fontFamily: PRINT_TYPOGRAPHY.uiFamily,
              fontSize: '12.5px',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Next ›
          </button>
        </div>
      )}

      {/* Optional Mobile/Landscape Full Across & Down Clue Sheet Drawer ([P0-VETO4-KB-01]) */}
      {!isDesktop && cluesDrawerOpen && (
        <div
          role="dialog"
          aria-label="All crossword clues"
          data-crossword-clues-drawer="true"
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 25,
            backgroundColor: PUZZLE_CSS_TOKENS.paper,
            display: 'flex',
            flexDirection: 'column',
            padding: '6px 10px',
            boxSizing: 'border-box',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              borderBottomWidth: '1.5px',
              borderBottomStyle: 'solid',
              borderBottomColor: '#C9A045',
              paddingBottom: '4px',
              marginBottom: '6px',
              flexShrink: 0,
            }}
          >
            <span
              style={{
                fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                fontSize: '14px',
                fontWeight: 800,
                letterSpacing: '0.06em',
                color: '#5A3E10',
                textTransform: 'uppercase',
              }}
            >
              Across &amp; Down Clues
            </span>
            <button
              type="button"
              onClick={() => {
                onPlayFoley('ui_click');
                setCluesDrawerOpen(false);
              }}
              style={{
                minHeight: '44px',
                padding: '0 12px',
                borderWidth: '1.5px',
                borderStyle: 'solid',
                borderColor: '#C9A045',
                backgroundColor: '#EFE4CE',
                color: PUZZLE_CSS_TOKENS.ink,
                fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                fontSize: '12.5px',
                fontWeight: 800,
                cursor: 'pointer',
              }}
            >
              Back to Grid ×
            </button>
          </div>
          <div
            style={{
              flex: '1 1 0',
              minHeight: 0,
              overflowY: 'auto',
              scrollbarWidth: 'thin',
              scrollbarColor: '#C9A045 transparent',
              display: 'grid',
              gridTemplateColumns: isLandscape ? '1fr 1fr' : '1fr',
              gap: '10px',
            }}
          >
            {[
              { heading: 'ACROSS', list: acrossClues },
              { heading: 'DOWN', list: downClues },
            ].map(({ heading, list }) => (
              <div key={heading}>
                <div
                  style={{
                    fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                    fontSize: '12.5px',
                    fontWeight: 800,
                    letterSpacing: '0.08em',
                    color: PUZZLE_CSS_TOKENS.graphite,
                    borderBottom: `1.5px solid ${PUZZLE_CSS_TOKENS.ink}`,
                    paddingBottom: '2px',
                    marginBottom: '4px',
                  }}
                >
                  {heading}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                  {list.map((cl) => {
                    const isCurrent =
                      activeClue?.number === cl.number && activeClue?.direction === cl.direction;
                    const done = isClueFilled(state, activePuzzle, cl);
                    return (
                      <button
                        key={`${cl.direction}-${cl.number}`}
                        type="button"
                        onClick={() => {
                          onPlayFoley('ui_click');
                          commitState(selectClueByMeta(stateRef.current, activePuzzle, cl));
                          setCluesDrawerOpen(false);
                        }}
                        style={{
                          minHeight: '44px',
                          textAlign: 'left',
                          borderTopWidth: '0px',
                          borderLeftWidth: '0px',
                          borderRightWidth: '0px',
                          borderBottomWidth: '1px',
                          borderStyle: 'solid',
                          borderTopColor: 'transparent',
                          borderLeftColor: 'transparent',
                          borderRightColor: 'transparent',
                          borderBottomColor: PUZZLE_CSS_TOKENS.paperRule,
                          padding: '4px 6px',
                          backgroundColor: isCurrent ? 'rgba(212, 154, 42, 0.24)' : 'transparent',
                          color: done ? PUZZLE_CSS_TOKENS.graphite : PUZZLE_CSS_TOKENS.ink,
                          textDecoration: done ? 'line-through' : 'none',
                          fontSize: '12.5px',
                          lineHeight: 1.3,
                          cursor: 'pointer',
                        }}
                      >
                        <strong style={{ marginRight: '5px' }}>{cl.number}.</strong>
                        {cl.clue}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Desktop Printed 2-Column Across & Down Clue Sheet stacked cleanly BELOW grid inside left spread page */}
      {isDesktop && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)',
            gap: '14px',
            width: '100%',
            maxWidth: '470px',
            flex: '1 1 0',
            minHeight: '120px',
            overflowY: 'auto',
            overflowX: 'hidden',
            scrollbarWidth: 'thin',
            scrollbarColor: '#C9A045 transparent',
            padding: '10px 8px 4px',
            boxSizing: 'border-box',
            borderTop: `1px solid ${PUZZLE_CSS_TOKENS.paperRule}`,
          }}
        >
          {[
            { heading: 'ACROSS', list: acrossClues },
            { heading: 'DOWN', list: downClues },
          ].map(({ heading, list }) => (
            <div key={heading}>
              <div
                style={{
                  fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                  fontSize: '13px',
                  fontWeight: 700,
                  letterSpacing: '0.08em',
                  color: PUZZLE_CSS_TOKENS.graphite,
                  borderBottom: `1.5px solid ${PUZZLE_CSS_TOKENS.ink}`,
                  paddingBottom: '4px',
                  marginBottom: '6px',
                }}
              >
                {heading}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                {list.map((cl) => {
                  const isCurrent =
                    activeClue?.number === cl.number && activeClue?.direction === cl.direction;
                  const done = isClueFilled(state, activePuzzle, cl);
                  return (
                    <button
                      key={`${cl.direction}-${cl.number}`}
                      type="button"
                      onClick={() => {
                        if (isSolvedNow) return;
                        onPlayFoley('ui_click');
                        commitState(selectClueByMeta(stateRef.current, activePuzzle, cl));
                      }}
                      style={{
                        textAlign: 'left',
                        border: 'none',
                        padding: '5px 6px',
                        backgroundColor: isCurrent
                          ? 'rgba(212, 154, 42, 0.25)'
                          : 'transparent',
                        color: done ? PUZZLE_CSS_TOKENS.graphite : PUZZLE_CSS_TOKENS.ink,
                        textDecoration: done ? 'line-through' : 'none',
                        fontSize: '13px',
                        lineHeight: 1.35,
                        cursor: isSolvedNow ? 'default' : 'pointer',
                      }}
                    >
                      <strong style={{ marginRight: '5px' }}>{cl.number}.</strong>
                      {cl.clue}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
