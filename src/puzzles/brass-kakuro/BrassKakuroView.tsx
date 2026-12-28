import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PUZZLE_CSS_TOKENS } from '../shared/puzzleThemeVars';
import { useStaleSolvedSelfHeal } from '../shared/useStaleSolvedSelfHeal';
import { getDifficultyBadgeMeta, resolveSavedBoardIndex, sanitizeBoardTitle, withBoardSaveStamp } from '../shared/saveHygiene';
import { notifyBoardSolved, useBoardSessionBridge } from '../shared/boardSessionBridge';
import {
  getCachedLazyBrassKakuro,
  isCampaignPuzzleId,
  loadLazyBrassKakuro,
  useLazyReplayExtras,
} from '../content/lazyReplayLoader';
import {
  PRINT_PALETTE,
  PRINT_TYPOGRAPHY,
  type PuzzlePageProps,
} from '../../contracts';
import {
  applyKakuroHint,
  BRASS_KAKURO_WIT,
  buildKakuroIndex,
  computeKakuroProgressPercent,
  createInitialKakuroState,
  eraseKakuroCell,
  evaluateBrassKakuro,
  getBrassKakuroSeedPool,
  hydrateKakuroState,
  inputKakuroDigit,
  kakuroKey,
  moveKakuroSelection,
  redoKakuro,
  selectKakuroCell,
  setKakuroTool,
  undoKakuro,
  type BrassKakuroBoard,
  type BrassKakuroData,
  type BrassKakuroState,
} from './engine';

export const BrassKakuroView: React.FC<
  PuzzlePageProps<BrassKakuroData, BrassKakuroState>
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
  const baseSeedPool = useMemo(() => getBrassKakuroSeedPool(puzzle), [puzzle]);
  const { extras: lazyBoards, loading: lazyLoading } = useLazyReplayExtras(
    isCampaignPuzzleId(puzzle.id),
    () => getCachedLazyBrassKakuro(),
    () => loadLazyBrassKakuro(),
    `bk-lazy:${puzzle.id}`,
  );
  const seedPool = useMemo(() => {
    if (lazyBoards.length === 0) return baseSeedPool;
    const seen = new Set(baseSeedPool.map((b) => b.id));
    return [...baseSeedPool, ...lazyBoards.filter((b) => !seen.has(b.id))];
  }, [baseSeedPool, lazyBoards]);
  const [state, setState] = useState<BrassKakuroState>(() => {
    const idx = resolveSavedBoardIndex(seedPool, savedState);
    return hydrateKakuroState(seedPool[idx] ?? puzzle, savedState, idx);
  });

  const replayIndex = Math.min(
    Math.max(0, state.replayIndex ?? 0),
    Math.max(0, seedPool.length - 1),
  );
  const activePuzzle = seedPool[replayIndex] ?? puzzle;
  const kakuroIndex = useMemo(() => buildKakuroIndex(activePuzzle), [activePuzzle]);
  const evaluation = useMemo(
    () => evaluateBrassKakuro(state, activePuzzle, kakuroIndex),
    [activePuzzle, kakuroIndex, state],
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
  activePuzzleRef.current = activePuzzle;
  const indexRef = useRef(kakuroIndex);

  useStaleSolvedSelfHeal({
    externalSolved,
    isSolvedNow,
    healKey: `${puzzle.id}:${replayIndex}`,
    getEnvelope: () => withBoardSaveStamp({ ...stateRef.current, replayIndex }, activePuzzleRef.current.id),
    getProgressPercent: () =>
      computeKakuroProgressPercent(stateRef.current, activePuzzleRef.current, indexRef.current),
    onStateChange,
    paused: lazyLoading && (savedState?.replayIndex ?? 0) >= baseSeedPool.length,
  });
  indexRef.current = kakuroIndex;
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
    const nextIdxObj = buildKakuroIndex(nextBoard);
    const hydrated = hydrateKakuroState(nextBoard, savedState, savedIdx);
    stateRef.current = hydrated;
    activePuzzleRef.current = nextBoard;
    indexRef.current = nextIdxObj;
    solvedFiredRef.current = evaluateBrassKakuro(hydrated, nextBoard, nextIdxObj).isSolved;
    setState(hydrated);
  }, [baseSeedPool.length, lazyBoards.length, lazyLoading, puzzle.id, savedState, seedPool]);
  const halfwayFiredRef = useRef(false);
  const startedAtRef = useRef(Date.now());
  const prevSavedStateRef = useRef<BrassKakuroState | null | undefined>(savedState);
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
    const next = hydrateKakuroState(targetBoard, savedState, idx);
    setState(next);
    stateRef.current = next;
    activePuzzleRef.current = targetBoard;
    setHintPulseKey(null);
    setNoticeText('');
    solvedFiredRef.current = evaluateBrassKakuro(next, targetBoard).isSolved;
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
      evaluateBrassKakuro(stateRef.current, puz, indexRef.current).filledCells > 0 ||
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
      const fresh = createInitialKakuroState(curBoard, curIdx, Boolean(stateRef.current.spotlessBoardSolved));
      stateRef.current = fresh;
      activePuzzleRef.current = curBoard;
      indexRef.current = buildKakuroIndex(curBoard);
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
    (next: BrassKakuroState, boardOverride?: BrassKakuroBoard) => {
      const targetBoard = boardOverride ?? activePuzzleRef.current;
      const targetIdx = boardOverride ? buildKakuroIndex(boardOverride) : indexRef.current;
      const ev = evaluateBrassKakuro(next, targetBoard, targetIdx);
      const stickySpotless =
        Boolean(stateRef.current.spotlessBoardSolved) ||
        Boolean(next.spotlessBoardSolved) ||
        (ev.isSolved && next.hintsUsed === 0);
      const stampedNext: BrassKakuroState =
        stickySpotless && !next.spotlessBoardSolved
          ? { ...next, spotlessBoardSolved: true }
          : next;

      stateRef.current = stampedNext;
      activePuzzleRef.current = targetBoard;
      indexRef.current = targetIdx;
      setState(stampedNext);
      onStateChange(
        withBoardSaveStamp(stampedNext, targetBoard.id),
        computeKakuroProgressPercent(stampedNext, targetBoard, targetIdx),
      );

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
            hintsUsed: stampedNext.hintsUsed,
            summaryLine: targetBoard.revealToast ?? BRASS_KAKURO_WIT.winQuip,
          });
        }
      } else {
        solvedFiredRef.current = false;
        if (ev.duplicateCells.size > 0) {
          showNotice(BRASS_KAKURO_WIT.duplicateQuip, 2200);
        } else if (ev.mismatchedRunIds.length > 0) {
          const hasOver = ev.mismatchedRunIds.some(
            (id) => ev.runEvals.get(id)?.status === 'over',
          );
          showNotice(
            hasOver ? BRASS_KAKURO_WIT.overSumQuip : BRASS_KAKURO_WIT.sumMismatchQuip,
            2200,
          );
        } else if (
          !halfwayFiredRef.current &&
          ev.totalOpenCells > 0 &&
          ev.filledCells >= Math.ceil(ev.totalOpenCells / 2)
        ) {
          halfwayFiredRef.current = true;
          showNotice(BRASS_KAKURO_WIT.halfwayQuip, 2000);
        }
      }
    },
    [onPlayFoley, onSolved, onStateChange, puzzle.id, showNotice],
  );

  // Publish Shell PaperLogicPad spec (1-9 Ink | Pencil + Erase; zero OS keyboard popup!)
  useEffect(() => {
    onKeyboardSpecChange({
      kind: isSolvedNow ? 'none' : 'logic-pad',
      logicMode: 'sudoku-9',
      activeLogicTool: state.tool,
    });
  }, [activePuzzle.id, isSolvedNow, onKeyboardSpecChange, replayIndex, state.tool]);

  // Full multi-step Undo & Redo (even post-solve!)
  useEffect(() => {
    onCapabilitiesChange({
      canUndo: state.undoStack.length > 0,
      canRedo: state.redoStack.length > 0,
      canHint: !isSolvedNow,
      isZoomed: false,
    });
  }, [isSolvedNow, onCapabilitiesChange, state.redoStack.length, state.undoStack.length]);

  // Active cell Across & Down run tally helper for crisp casual-smart ergonomics
  const selectedAcrossEval = useMemo(() => {
    if (!state.selected) return null;
    const run = kakuroIndex.acrossByCell.get(kakuroKey(state.selected.r, state.selected.c));
    return run ? evaluation.runEvals.get(run.id) ?? null : null;
  }, [evaluation.runEvals, kakuroIndex.acrossByCell, state.selected]);

  const selectedDownEval = useMemo(() => {
    if (!state.selected) return null;
    const run = kakuroIndex.downByCell.get(kakuroKey(state.selected.r, state.selected.c));
    return run ? evaluation.runEvals.get(run.id) ?? null : null;
  }, [evaluation.runEvals, kakuroIndex.downByCell, state.selected]);

  useEffect(() => {
    const boardTag = '';
    if (isSolvedNow) {
      onContextStripChange({
        label: `BRASS KAKURO${boardTag}`,
        text: activePuzzle.revealToast ?? BRASS_KAKURO_WIT.winQuip,
        counter: `${evaluation.satisfiedRunCount}/${evaluation.totalRunCount}`,
      });
    } else if (evaluation.duplicateCells.size > 0) {
      onContextStripChange({
        label: `DUPLICATE${boardTag}`,
        text: BRASS_KAKURO_WIT.duplicateQuip,
        counter: `${evaluation.satisfiedRunCount}/${evaluation.totalRunCount}`,
      });
    } else if (evaluation.mismatchedRunIds.length > 0) {
      onContextStripChange({
        label: `SUM CHECK${boardTag}`,
        text: BRASS_KAKURO_WIT.sumMismatchQuip,
        counter: `${evaluation.satisfiedRunCount}/${evaluation.totalRunCount}`,
      });
    } else if (selectedAcrossEval && selectedDownEval) {
      onContextStripChange({
        label: `CROSS-SUMS${boardTag}`,
        text: `Across ${selectedAcrossEval.sum}/${selectedAcrossEval.run.target} · Down ${selectedDownEval.sum}/${selectedDownEval.run.target} (digits 1–9, no repeats)`,
        counter: `${evaluation.satisfiedRunCount}/${evaluation.totalRunCount}`,
      });
    } else {
      onContextStripChange({
        label: `CROSS-SUMS${boardTag}`,
        text: 'Fill digits 1–9 without repeats to match every Down\\Across sum.',
        counter: `${evaluation.satisfiedRunCount}/${evaluation.totalRunCount}`,
      });
    }
  }, [
    activePuzzle.revealToast,
    evaluation.duplicateCells.size,
    evaluation.mismatchedRunIds.length,
    evaluation.satisfiedRunCount,
    evaluation.totalRunCount,
    isSolvedNow,
    onContextStripChange,
    replayIndex,
    seedPool.length,
    selectedAcrossEval,
    selectedDownEval,
  ]);

  const handleDigitEntry = useCallback(
    (digit: number) => {
      if (digit < 1 || digit > 9) return;
      const puz = activePuzzleRef.current;
      const idx = indexRef.current;
      const next = inputKakuroDigit(stateRef.current, puz, digit, idx);
      if (next !== stateRef.current) {
        const nextEv = evaluateBrassKakuro(next, puz, idx);
        if (!nextEv.isSolved) {
          if (nextEv.duplicateCells.size > 0 || nextEv.mismatchedRunIds.length > 0) {
            onPlayFoley('error_thud', { volume: 0.65 });
          } else {
            onPlayFoley(stateRef.current.tool === 'pencil' ? 'pencil_tap' : 'key_tap');
          }
        }
        persistState(next);
      }
    },
    [onPlayFoley, persistState],
  );

  // Subscribe cleanly to BookShell PaperLogicPad KeyboardInputChannel
  useEffect(() => {
    return keyboardChannel.subscribe((ev) => {
      if (ev.type === 'logic-digit') {
        handleDigitEntry(ev.value);
      } else if (ev.type === 'logic-tool') {
        if (ev.tool === 'erase') {
          const erased = eraseKakuroCell(stateRef.current);
          if (erased !== stateRef.current) {
            onPlayFoley('key_backspace');
            persistState(erased);
          } else {
            onPlayFoley('ui_click');
            persistState(setKakuroTool(stateRef.current, 'erase'));
          }
        } else if (ev.tool === 'fill' || ev.tool === 'pencil') {
          onPlayFoley('ui_click');
          persistState(setKakuroTool(stateRef.current, ev.tool));
        }
      } else if (ev.type === 'backspace') {
        const erased = eraseKakuroCell(stateRef.current);
        if (erased !== stateRef.current) {
          onPlayFoley('key_backspace');
          persistState(erased);
        }
      }
    });
  }, [handleDigitEntry, keyboardChannel, onPlayFoley, persistState]);

  // Desktop PC Keyboard: Arrow*, 1-9, Backspace/Delete, P/N Pencil toggle (defaultPrevented safe!)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'TEXTAREA' || target.isContentEditable)) return;

      const puz = activePuzzleRef.current;
      if (e.key >= '1' && e.key <= '9') {
        e.preventDefault();
        handleDigitEntry(Number(e.key));
      } else if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') {
        e.preventDefault();
        const erased = eraseKakuroCell(stateRef.current);
        if (erased !== stateRef.current) {
          onPlayFoley('key_backspace');
          persistState(erased);
        }
      } else if (e.key === 'p' || e.key === 'P' || e.key === 'n' || e.key === 'N') {
        e.preventDefault();
        onPlayFoley('ui_click');
        const nextTool = stateRef.current.tool === 'pencil' ? 'fill' : 'pencil';
        persistState(setKakuroTool(stateRef.current, nextTool));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        persistState(moveKakuroSelection(stateRef.current, puz, 'up'));
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        persistState(moveKakuroSelection(stateRef.current, puz, 'down'));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        persistState(moveKakuroSelection(stateRef.current, puz, 'left'));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        persistState(moveKakuroSelection(stateRef.current, puz, 'right'));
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
      persistState(
        createInitialKakuroState(nextBoard, clampedIdx, Boolean(stateRef.current.spotlessBoardSolved)),
        nextBoard,
      );
    },
    [clearTimers, onPlayFoley, persistState, puzzle, seedPool],
  );

  const handlePlayNextBoard = useCallback(() => {
    if (seedPool.length <= 1) return;
    const curIdx = Math.min(Math.max(0, stateRef.current.replayIndex ?? 0), seedPool.length - 1);
    handleJumpToBoard((curIdx + 1) % seedPool.length);
  }, [handleJumpToBoard, seedPool.length]);

  const kakuroSummaryItems = useMemo(
    () =>
      seedPool.map((b, idx) => ({
        index: idx,
        id: b.id,
        title: sanitizeBoardTitle(b.title) || `Kakuro #${idx + 1}`,
        difficulty: b.difficulty,
        solved: idx === replayIndex && isSolvedNow,
      })),
    [isSolvedNow, replayIndex, seedPool],
  );

  useBoardSessionBridge({
    puzzleId: puzzle.id,
    currentIndex: replayIndex,
    items: kakuroSummaryItems,
    isCurrentSolved: isSolvedNow,
    lazyLoading,
    onJumpToBoard: handleJumpToBoard,
  });

  // Register PuzzleEngineHandle
  useEffect(() => {
    registerHandle({
      requestHint() {
        const res = applyKakuroHint(stateRef.current, activePuzzleRef.current, indexRef.current);
        if (res.action === 'already-solved' || !res.cell || res.digit === null) return;
        onPlayFoley('hint_rustle');
        const hk = kakuroKey(res.cell.r, res.cell.c);
        setHintPulseKey(hk);
        schedule(() => setHintPulseKey(null), 1200);
        showNotice(
          res.action === 'fixed-wrong'
            ? `Hint: Corrected one cell to ${res.digit}.`
            : `Hint: Placed ${res.digit} in one key cross-sum cell.`,
          1800,
        );
        persistState(res.state);
      },
      undo() {
        if (stateRef.current.undoStack.length === 0) return;
        onPlayFoley('ui_click');
        persistState(undoKakuro(stateRef.current));
      },
      redo() {
        if (stateRef.current.redoStack.length === 0) return;
        onPlayFoley('ui_click');
        persistState(redoKakuro(stateRef.current));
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
          createInitialKakuroState(
            activePuzzleRef.current,
            replayIndex,
            Boolean(stateRef.current.spotlessBoardSolved),
          ),
          activePuzzleRef.current,
        );
      },
      zoomReset() {
        // Fits natively without zoom
      },
    });
    return () => registerHandle(null);
  }, [clearTimers, onPlayFoley, persistState, registerHandle, replayIndex, schedule, showNotice]);

  // Active run highlight sets for crisp visual cross-referencing
  const activeRunCells = useMemo(() => {
    const set = new Set<string>();
    if (!state.selected) return set;
    const key = kakuroKey(state.selected.r, state.selected.c);
    const aRun = kakuroIndex.acrossByCell.get(key);
    const dRun = kakuroIndex.downByCell.get(key);
    if (aRun) for (const [r, c] of aRun.cells) set.add(kakuroKey(r, c));
    if (dRun) for (const [r, c] of dRun.cells) set.add(kakuroKey(r, c));
    return set;
  }, [kakuroIndex.acrossByCell, kakuroIndex.downByCell, state.selected]);

  const activeClueKeys = useMemo(() => {
    const set = new Set<string>();
    if (!state.selected) return set;
    const key = kakuroKey(state.selected.r, state.selected.c);
    const aRun = kakuroIndex.acrossByCell.get(key);
    const dRun = kakuroIndex.downByCell.get(key);
    if (aRun) set.add(kakuroKey(aRun.clueRow, aRun.clueCol));
    if (dRun) set.add(kakuroKey(dRun.clueRow, dRun.clueCol));
    return set;
  }, [kakuroIndex.acrossByCell, kakuroIndex.downByCell, state.selected]);

  // Responsive board sizing across 360x660, 390x844, 844x390 Landscape, 1280x800 Desktop
  const isLandscape = viewportMode === 'landscape';
  const isTight = viewportMode === 'portrait-tight';
  const sideDockLandscape = isLandscape && stageBox.width >= 380;
  const bezelPadPx = isLandscape ? 5 : isTight ? 8 : 10;
  const sideColReserve = sideDockLandscape ? 168 : 0;
  const availW = Math.max(160, stageBox.width - sideColReserve - bezelPadPx * 2 - 12);
  const availH = Math.max(
    132,
    stageBox.height - (sideDockLandscape ? 8 : isLandscape ? 56 : isTight ? 56 : 74) - bezelPadPx * 2 - 6,
  );
  const cellByW = Math.floor(availW / activePuzzle.cols);
  const cellByH = Math.floor(availH / activePuzzle.rows);
  const minCell = isLandscape
    ? 24
    : activePuzzle.rows >= 6 || activePuzzle.cols >= 6
      ? 38
      : 44;
  const cellPx = Math.max(minCell, Math.min(72, Math.min(cellByW, cellByH)));
  const gridPxW = cellPx * activePuzzle.cols;
  const gridPxH = cellPx * activePuzzle.rows;

  const clueFontSize = cellPx >= 62 ? '14px' : cellPx >= 52 ? '13px' : '12px';

  const getClueTone = (status: string | undefined): string => {
    if (status === 'satisfied') return '#A4E8B8';
    if (status === 'duplicate' || status === 'mismatch' || status === 'over') return '#FFB3A6';
    return '#FAF3E2';
  };

  const statusColor =
    evaluation.duplicateCells.size > 0 || evaluation.mismatchedRunIds.length > 0
      ? PRINT_PALETTE.vermilion
      : isSolvedNow
        ? PRINT_PALETTE.pressGreen
        : '#5A3E10';

  const tierMeta = getDifficultyBadgeMeta(activePuzzle.difficulty);
  const footerText =
    noticeText ||
    (isSolvedNow
      ? activePuzzle.revealToast ?? BRASS_KAKURO_WIT.winQuip
      : `${evaluation.satisfiedRunCount}/${evaluation.totalRunCount} cross-sums matched · ${evaluation.filledCells}/${evaluation.totalOpenCells} cells`);

  return (
    <div
      ref={containerRef}
      data-puzzle-view="brass-kakuro"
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
          aria-label={`${activePuzzle.title} ${activePuzzle.rows} by ${activePuzzle.cols} Brass Kakuro grid`}
          style={{
            width: `${gridPxW}px`,
            height: `${gridPxH}px`,
            display: 'grid',
            gridTemplateColumns: `repeat(${activePuzzle.cols}, ${cellPx}px)`,
            gridTemplateRows: `repeat(${activePuzzle.rows}, ${cellPx}px)`,
            border: '1.5px solid #9E7428',
            backgroundColor: '#2B1F14',
            boxSizing: 'content-box',
          }}
        >
          {activePuzzle.cells.map((row, r) =>
            row.map((cell, c) => {
              const key = kakuroKey(r, c);

              // 1. Solid Etched Bronze Wall Cell
              if (cell.type === 'solid') {
                return (
                  <div
                    key={key}
                    data-kakuro-cell={key}
                    data-cell-kind="solid"
                    aria-hidden="true"
                    style={{
                      width: `${cellPx}px`,
                      height: `${cellPx}px`,
                      boxSizing: 'border-box',
                      border: '0.5px solid #5B4326',
                      background:
                        'repeating-linear-gradient(135deg, #2D2116 0px, #2D2116 4px, #35271A 4px, #35271A 8px)',
                    }}
                  />
                );
              }

              // 2. Diagonal-Split Etched Bronze Clue Cell (Down \ Across)
              if (cell.type === 'clue') {
                const acrossRun = kakuroIndex.acrossByClueCell.get(key);
                const downRun = kakuroIndex.downByClueCell.get(key);
                const acrossEval = acrossRun ? evaluation.runEvals.get(acrossRun.id) : undefined;
                const downEval = downRun ? evaluation.runEvals.get(downRun.id) : undefined;
                const isActiveHeader = activeClueKeys.has(key);

                return (
                  <div
                    key={key}
                    data-kakuro-cell={key}
                    data-cell-kind="clue"
                    data-across-status={acrossEval?.status ?? 'none'}
                    data-down-status={downEval?.status ?? 'none'}
                    aria-label={`Clue${cell.down != null ? ` down ${cell.down}` : ''}${
                      cell.across != null ? ` across ${cell.across}` : ''
                    }`}
                    style={{
                      position: 'relative',
                      width: `${cellPx}px`,
                      height: `${cellPx}px`,
                      boxSizing: 'border-box',
                      border: isActiveHeader ? '1.5px solid #E2B753' : '0.5px solid #6E5129',
                      background: isActiveHeader
                        ? 'linear-gradient(135deg, #4B3620 0%, #372717 100%)'
                        : 'linear-gradient(135deg, #3D2D1D 0%, #2C1F13 100%)',
                      overflow: 'hidden',
                    }}
                  >
                    {/* Crisp Antique-Gold Diagonal Split Hairline */}
                    <svg
                      width={cellPx}
                      height={cellPx}
                      viewBox="0 0 100 100"
                      preserveAspectRatio="none"
                      aria-hidden="true"
                      style={{
                        position: 'absolute',
                        inset: 0,
                        pointerEvents: 'none',
                      }}
                    >
                      <line
                        x1="0"
                        y1="0"
                        x2="100"
                        y2="100"
                        stroke={isActiveHeader ? '#E2B753' : '#9B7430'}
                        strokeWidth="3"
                      />
                    </svg>

                    {/* Upper-Right Across Sum */}
                    {typeof cell.across === 'number' && (
                      <span
                        data-clue-across={cell.across}
                        style={{
                          position: 'absolute',
                          top: '2px',
                          right: '4px',
                          fontFamily: PRINT_TYPOGRAPHY.uiFamily,
                          fontSize: clueFontSize,
                          fontWeight: 800,
                          fontVariantNumeric: 'tabular-nums',
                          lineHeight: 1.05,
                          color: getClueTone(acrossEval?.status),
                          pointerEvents: 'none',
                        }}
                      >
                        {cell.across}
                      </span>
                    )}

                    {/* Lower-Left Down Sum */}
                    {typeof cell.down === 'number' && (
                      <span
                        data-clue-down={cell.down}
                        style={{
                          position: 'absolute',
                          bottom: '2px',
                          left: '4px',
                          fontFamily: PRINT_TYPOGRAPHY.uiFamily,
                          fontSize: clueFontSize,
                          fontWeight: 800,
                          fontVariantNumeric: 'tabular-nums',
                          lineHeight: 1.05,
                          color: getClueTone(downEval?.status),
                          pointerEvents: 'none',
                        }}
                      >
                        {cell.down}
                      </span>
                    )}
                  </div>
                );
              }

              // 3. Playable Open Cross-Sum Cell (1..9 Ink or Graphite Pencil Notes)
              const val = state.values[r]?.[c] ?? 0;
              const notes = state.notes[r]?.[c] ?? [];
              const isSelected = state.selected?.r === r && state.selected?.c === c;
              const inActiveLane = activeRunCells.has(key);
              const isDuplicate = evaluation.duplicateCells.has(key);
              const aRun = kakuroIndex.acrossByCell.get(key);
              const dRun = kakuroIndex.downByCell.get(key);
              const aStatus = aRun ? evaluation.runEvals.get(aRun.id)?.status : undefined;
              const dStatus = dRun ? evaluation.runEvals.get(dRun.id)?.status : undefined;
              const hasLaneError =
                isDuplicate ||
                aStatus === 'mismatch' ||
                aStatus === 'over' ||
                dStatus === 'mismatch' ||
                dStatus === 'over';
              const bothSatisfied = aStatus === 'satisfied' && dStatus === 'satisfied';
              const isHinted = hintPulseKey === key;

              const bg = isSelected
                ? '#E2ECF8'
                : isHinted
                  ? '#DCF0E3'
                  : isDuplicate
                    ? '#FDE6E3'
                    : hasLaneError
                      ? '#FDF0EC'
                      : bothSatisfied
                        ? '#EAF5EE'
                        : inActiveLane
                          ? '#F5EBD4'
                          : '#FAF5E8';

              const digitColor =
                isDuplicate || hasLaneError
                  ? PRINT_PALETTE.vermilion
                  : bothSatisfied
                    ? PRINT_PALETTE.pressGreen
                    : PUZZLE_CSS_TOKENS.ink;

              return (
                <button
                  key={key}
                  type="button"
                  data-kakuro-cell={key}
                  data-cell-kind="open"
                  data-cell-value={val}
                  data-cell-duplicate={isDuplicate ? 'true' : 'false'}
                  data-cell-satisfied={bothSatisfied ? 'true' : 'false'}
                  aria-label={`Row ${r + 1} column ${c + 1}, ${
                    val > 0
                      ? `digit ${val}`
                      : notes.length > 0
                        ? `notes ${notes.join(' ')}`
                        : 'empty'
                  }`}
                  onClick={() => {
                    if (stateRef.current.tool === 'erase' && stateRef.current.selected?.r === r && stateRef.current.selected?.c === c) {
                      const erased = eraseKakuroCell(stateRef.current);
                      if (erased !== stateRef.current) {
                        onPlayFoley('key_backspace');
                        persistState(erased);
                        return;
                      }
                    }
                    onPlayFoley('ui_click');
                    const selState = selectKakuroCell(stateRef.current, activePuzzleRef.current, r, c);
                    stateRef.current = selState;
                    setState(selState);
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
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    outline: 'none',
                    overflow: 'hidden',
                    transition: 'background-color 110ms ease',
                  }}
                >
                  {val > 0 ? (
                    <span
                      style={{
                        fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                        fontSize: `${Math.max(14, Math.min(30, Math.round(cellPx * 0.48)))}px`,
                        fontWeight: 800,
                        fontVariantNumeric: 'tabular-nums',
                        color: digitColor,
                        lineHeight: 1,
                      }}
                    >
                      {val}
                    </span>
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
                        wordBreak: 'break-word',
                      }}
                    >
                      {notes.join(' ')}
                    </span>
                  ) : null}
                </button>
              );
            }),
          )}
        </div>
      </div>

      {/* Stationary Editorial Status Line + Post-Solve Next Board Switcher */}
      <div
        style={{
          width: sideDockLandscape ? 'clamp(136px, 28%, 196px)' : `${gridPxW + bezelPadPx * 2 + 4}px`,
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
          <span data-kakuro-notice="true">{footerText}</span>
        </div>

        {isSolvedNow && seedPool.length > 1 && (
          <button
            type="button"
            data-kakuro-next="true"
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
