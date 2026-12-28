import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PUZZLE_CSS_TOKENS } from '../shared/puzzleThemeVars';
import { useStaleSolvedSelfHeal } from '../shared/useStaleSolvedSelfHeal';
import { getDifficultyBadgeMeta, resolveSavedBoardIndex, sanitizeBoardTitle, withBoardSaveStamp } from '../shared/saveHygiene';
import { notifyBoardSolved, useBoardSessionBridge } from '../shared/boardSessionBridge';
import {
  getCachedLazyClockworkTectonic,
  isCampaignPuzzleId,
  loadLazyClockworkTectonic,
  useLazyReplayExtras,
} from '../content/lazyReplayLoader';
import {
  PRINT_PALETTE,
  PRINT_TYPOGRAPHY,
  type PuzzlePageProps,
} from '../../contracts';
import {
  applyTectonicHint,
  buildTectonicIndex,
  CLOCKWORK_TECTONIC_WIT,
  computeTectonicProgressPercent,
  createInitialTectonicState,
  eraseTectonicCell,
  evaluateClockworkTectonic,
  getClockworkTectonicSeedPool,
  getSelectedChamberSize,
  hydrateTectonicState,
  inputTectonicDigit,
  moveTectonicSelection,
  redoTectonic,
  selectTectonicCell,
  setTectonicTool,
  tectonicKey,
  undoTectonic,
  type ClockworkTectonicBoard,
  type ClockworkTectonicData,
  type ClockworkTectonicState,
} from './engine';

/**
 * 7 high-contrast colorblind-safe watercolor chamber tints + distinct subtle micro-textures
 * assigned via proper planar graph-coloring (adjacent chambers NEVER share a tint!).
 */
const CHAMBER_PALETTE: ReadonlyArray<{
  name: string;
  bg: string;
  pattern: string;
}> = [
  {
    name: 'Ivory Parchment',
    bg: '#F8F2E2',
    pattern: 'none',
  },
  {
    name: 'Sage Glass',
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
    name: 'Amber Linen',
    bg: '#F4E5BE',
    pattern:
      'radial-gradient(circle at 4px 4px, rgba(143,94,30,0.12) 1px, transparent 1.5px)',
  },
  {
    name: 'Wisteria Slate',
    bg: '#E8DFF2',
    pattern:
      'repeating-linear-gradient(90deg, transparent 0px, transparent 8px, rgba(101,60,120,0.08) 8px, rgba(101,60,120,0.08) 9px)',
  },
  {
    name: 'Teal Verdigris',
    bg: '#D4ECEB',
    pattern:
      'repeating-linear-gradient(0deg, transparent 0px, transparent 8px, rgba(24,107,107,0.08) 8px, rgba(24,107,107,0.08) 9px)',
  },
  {
    name: 'Terracotta Sand',
    bg: '#F3DFD3',
    pattern:
      'repeating-linear-gradient(135deg, transparent 0px, transparent 6px, rgba(164,66,42,0.08) 6px, rgba(164,66,42,0.08) 7px)',
  },
];

export const ClockworkTectonicView: React.FC<
  PuzzlePageProps<ClockworkTectonicData, ClockworkTectonicState>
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
  const baseSeedPool = useMemo(() => getClockworkTectonicSeedPool(puzzle), [puzzle]);
  const { extras: lazyBoards, loading: lazyLoading } = useLazyReplayExtras(
    isCampaignPuzzleId(puzzle.id),
    () => getCachedLazyClockworkTectonic(),
    () => loadLazyClockworkTectonic(),
    `ct-lazy:${puzzle.id}`,
  );
  const seedPool = useMemo(() => {
    if (lazyBoards.length === 0) return baseSeedPool;
    const seen = new Set(baseSeedPool.map((b) => b.id));
    return [...baseSeedPool, ...lazyBoards.filter((b) => !seen.has(b.id))];
  }, [baseSeedPool, lazyBoards]);
  const [state, setState] = useState<ClockworkTectonicState>(() => {
    const idx = resolveSavedBoardIndex(seedPool, savedState);
    return hydrateTectonicState(seedPool[idx] ?? puzzle, savedState, idx);
  });

  const replayIndex = Math.min(
    Math.max(0, state.replayIndex ?? 0),
    Math.max(0, seedPool.length - 1),
  );
  const activePuzzle = seedPool[replayIndex] ?? puzzle;
  const tectonicIndex = useMemo(() => buildTectonicIndex(activePuzzle), [activePuzzle]);
  const evaluation = useMemo(
    () => evaluateClockworkTectonic(state, activePuzzle, tectonicIndex),
    [activePuzzle, state, tectonicIndex],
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
  const indexRef = useRef(tectonicIndex);

  useStaleSolvedSelfHeal({
    externalSolved,
    isSolvedNow,
    healKey: `${puzzle.id}:${replayIndex}`,
    getEnvelope: () => withBoardSaveStamp({ ...stateRef.current, replayIndex }, activePuzzleRef.current.id),
    getProgressPercent: () =>
      computeTectonicProgressPercent(stateRef.current, activePuzzleRef.current, indexRef.current),
    onStateChange,
    paused: lazyLoading && (savedState?.replayIndex ?? 0) >= baseSeedPool.length,
  });
  indexRef.current = tectonicIndex;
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
    const nextIdxObj = buildTectonicIndex(nextBoard);
    const hydrated = hydrateTectonicState(nextBoard, savedState, savedIdx);
    stateRef.current = hydrated;
    activePuzzleRef.current = nextBoard;
    indexRef.current = nextIdxObj;
    solvedFiredRef.current = evaluateClockworkTectonic(hydrated, nextBoard, nextIdxObj).isSolved;
    setState(hydrated);
  }, [baseSeedPool.length, lazyBoards.length, lazyLoading, puzzle.id, savedState, seedPool]);
  const halfwayFiredRef = useRef(false);
  const startedAtRef = useRef(Date.now());
  const prevSavedStateRef = useRef<ClockworkTectonicState | null | undefined>(savedState);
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
    const next = hydrateTectonicState(targetBoard, savedState, idx);
    setState(next);
    stateRef.current = next;
    activePuzzleRef.current = targetBoard;
    indexRef.current = buildTectonicIndex(targetBoard);
    setHintPulseKey(null);
    setNoticeText('');
    solvedFiredRef.current = evaluateClockworkTectonic(next, targetBoard).isSolved;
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
      stateRef.current.replayIndex > 0 ||
      stateRef.current.hintsUsed > 0 ||
      solvedFiredRef.current ||
      computeTectonicProgressPercent(stateRef.current, puz, indexRef.current) > 0;
    if (prevSaved != null && savedState == null && hasProgress) {
      clearTimers();
      solvedFiredRef.current = false;
      halfwayFiredRef.current = false;
      setHintPulseKey(null);
      setNoticeText('');
      startedAtRef.current = Date.now();
      const curIdx = Math.min(Math.max(0, stateRef.current.replayIndex ?? 0), Math.max(0, seedPool.length - 1));
      const curBoard = seedPool[curIdx] ?? activePuzzleRef.current ?? puzzle;
      const fresh = createInitialTectonicState(curBoard, curIdx);
      stateRef.current = fresh;
      activePuzzleRef.current = curBoard;
      indexRef.current = buildTectonicIndex(curBoard);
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
    (next: ClockworkTectonicState, boardOverride?: ClockworkTectonicBoard) => {
      const targetBoard = boardOverride ?? activePuzzleRef.current;
      const targetIdx = boardOverride ? buildTectonicIndex(boardOverride) : indexRef.current;
      stateRef.current = next;
      activePuzzleRef.current = targetBoard;
      indexRef.current = targetIdx;
      setState(next);
      onStateChange(
        withBoardSaveStamp(next, targetBoard.id),
        computeTectonicProgressPercent(next, targetBoard, targetIdx),
      );

      const ev = evaluateClockworkTectonic(next, targetBoard, targetIdx);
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
            summaryLine: targetBoard.revealToast ?? CLOCKWORK_TECTONIC_WIT.winQuip,
          });
        }
      } else {
        solvedFiredRef.current = false;
        if (ev.neighborConflictCells.size > 0) {
          showNotice(CLOCKWORK_TECTONIC_WIT.neighborClashQuip, 2200);
        } else if (ev.chamberConflictCells.size > 0) {
          showNotice(CLOCKWORK_TECTONIC_WIT.chamberDupQuip, 2200);
        } else if (
          !halfwayFiredRef.current &&
          ev.satisfiedChamberCount >= Math.ceil(ev.totalChamberCount / 2)
        ) {
          halfwayFiredRef.current = true;
          showNotice(CLOCKWORK_TECTONIC_WIT.halfwayQuip, 2000);
        }
      }
    },
    [onPlayFoley, onSolved, onStateChange, puzzle.id, showNotice],
  );

  const boardMaxChamberK = useMemo(
    () => Math.max(1, ...tectonicIndex.chamberSizes),
    [tectonicIndex],
  );

  // Publish Shell PaperLogicPad spec with exact maxDigit derived from actual board chambers (1..5 -> ZERO dead '6' key!)
  useEffect(() => {
    onKeyboardSpecChange({
      kind: isSolvedNow ? 'none' : 'logic-pad',
      logicMode: 'sudoku-6',
      maxDigit: boardMaxChamberK,
      activeLogicTool: state.tool,
    });
  }, [activePuzzle.id, boardMaxChamberK, isSolvedNow, onKeyboardSpecChange, replayIndex, state.tool]);

  // Full multi-step Undo & Redo (even post-solve!)
  useEffect(() => {
    onCapabilitiesChange({
      canUndo: state.undoStack.length > 0,
      canRedo: state.redoStack.length > 0,
      canHint: !isSolvedNow,
      isZoomed: false,
    });
  }, [isSolvedNow, onCapabilitiesChange, state.redoStack.length, state.undoStack.length]);

  const selectedChamberK = useMemo(
    () => getSelectedChamberSize(state, activePuzzle, tectonicIndex),
    [activePuzzle, state, tectonicIndex],
  );

  useEffect(() => {
    const boardTag = '';
    if (isSolvedNow) {
      onContextStripChange({
        label: `TECTONIC${boardTag}`,
        text: activePuzzle.revealToast ?? CLOCKWORK_TECTONIC_WIT.winQuip,
        counter: `${evaluation.satisfiedChamberCount}/${evaluation.totalChamberCount}`,
      });
    } else if (evaluation.neighborConflictCells.size > 0) {
      onContextStripChange({
        label: `TOUCHING TWINS${boardTag}`,
        text: CLOCKWORK_TECTONIC_WIT.neighborClashQuip,
        counter: `${evaluation.satisfiedChamberCount}/${evaluation.totalChamberCount}`,
      });
    } else if (evaluation.chamberConflictCells.size > 0) {
      onContextStripChange({
        label: `CHAMBER DUP${boardTag}`,
        text: CLOCKWORK_TECTONIC_WIT.chamberDupQuip,
        counter: `${evaluation.satisfiedChamberCount}/${evaluation.totalChamberCount}`,
      });
    } else {
      onContextStripChange({
        label: `CHAMBER 1–${boardMaxChamberK}${boardTag}`,
        text: `This chamber: 1–${selectedChamberK} · Fill each chamber 1..K with zero touching twins.`,
        counter: `${evaluation.satisfiedChamberCount}/${evaluation.totalChamberCount}`,
      });
    }
  }, [
    activePuzzle.revealToast,
    boardMaxChamberK,
    evaluation.chamberConflictCells.size,
    evaluation.neighborConflictCells.size,
    evaluation.satisfiedChamberCount,
    evaluation.totalChamberCount,
    isSolvedNow,
    onContextStripChange,
    replayIndex,
    seedPool.length,
    selectedChamberK,
  ]);

  const handleDigitEntry = useCallback(
    (digit: number) => {
      const puz = activePuzzleRef.current;
      const idx = indexRef.current;
      const sel = stateRef.current.selected;
      if ((puz.givens[sel.r]?.[sel.c] ?? 0) > 0) {
        onPlayFoley('pencil_tap', { volume: 0.4, pitchRate: 0.85 });
        showNotice('Engraved brass givens stay locked.', 1300);
        return;
      }
      const chamberK = getSelectedChamberSize(stateRef.current, puz, idx);
      if (digit < 1 || digit > chamberK) {
        onPlayFoley('pencil_tap', { volume: 0.4, pitchRate: 0.85 });
        showNotice(`This ${chamberK}-cell chamber only holds digits 1–${chamberK}.`, 1500);
        return;
      }
      const next = inputTectonicDigit(stateRef.current, puz, digit, idx);
      if (next !== stateRef.current) {
        const nextEv = evaluateClockworkTectonic(next, puz, idx);
        if (!nextEv.isSolved) {
          if (nextEv.conflictCells.size > 0) {
            onPlayFoley('error_thud', { volume: 0.65 });
          } else {
            onPlayFoley(stateRef.current.tool === 'pencil' ? 'pencil_tap' : 'key_tap');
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
          const erased = eraseTectonicCell(stateRef.current, activePuzzleRef.current);
          if (erased !== stateRef.current) {
            onPlayFoley('key_backspace');
            persistState(erased);
          } else {
            onPlayFoley('ui_click');
            persistState(setTectonicTool(stateRef.current, 'erase'));
          }
        } else if (ev.tool === 'fill' || ev.tool === 'pencil') {
          onPlayFoley('ui_click');
          persistState(setTectonicTool(stateRef.current, ev.tool));
        }
      } else if (ev.type === 'backspace') {
        const erased = eraseTectonicCell(stateRef.current, activePuzzleRef.current);
        if (erased !== stateRef.current) {
          onPlayFoley('key_backspace');
          persistState(erased);
        }
      }
    });
  }, [handleDigitEntry, keyboardChannel, onPlayFoley, persistState]);

  // Desktop PC Keyboard: Arrow*, 1..5, Backspace/Delete/0, P/N Pencil toggle (defaultPrevented safe!)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'TEXTAREA' || target.isContentEditable)) return;

      const puz = activePuzzleRef.current;
      const liveMaxK = Math.max(1, ...indexRef.current.chamberSizes);
      if (e.key >= '1' && e.key <= String(liveMaxK)) {
        e.preventDefault();
        handleDigitEntry(Number(e.key));
      } else if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') {
        e.preventDefault();
        const erased = eraseTectonicCell(stateRef.current, puz);
        if (erased !== stateRef.current) {
          onPlayFoley('key_backspace');
          persistState(erased);
        }
      } else if (e.key === 'p' || e.key === 'P' || e.key === 'n' || e.key === 'N') {
        e.preventDefault();
        onPlayFoley('ui_click');
        const nextTool = stateRef.current.tool === 'pencil' ? 'fill' : 'pencil';
        persistState(setTectonicTool(stateRef.current, nextTool));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        persistState(moveTectonicSelection(stateRef.current, puz, 'up'));
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        persistState(moveTectonicSelection(stateRef.current, puz, 'down'));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        persistState(moveTectonicSelection(stateRef.current, puz, 'left'));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        persistState(moveTectonicSelection(stateRef.current, puz, 'right'));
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
      persistState(createInitialTectonicState(nextBoard, clampedIdx), nextBoard);
    },
    [clearTimers, onPlayFoley, persistState, puzzle, seedPool],
  );

  const handlePlayNextBoard = useCallback(() => {
    if (seedPool.length <= 1) return;
    const curIdx = Math.min(Math.max(0, stateRef.current.replayIndex ?? 0), seedPool.length - 1);
    handleJumpToBoard((curIdx + 1) % seedPool.length);
  }, [handleJumpToBoard, seedPool.length]);

  const tectonicSummaryItems = useMemo(
    () =>
      seedPool.map((b, idx) => ({
        index: idx,
        id: b.id,
        title: sanitizeBoardTitle(b.title) || `Tectonic #${idx + 1}`,
        difficulty: b.difficulty,
        solved: idx === replayIndex && isSolvedNow,
      })),
    [isSolvedNow, replayIndex, seedPool],
  );

  useBoardSessionBridge({
    puzzleId: puzzle.id,
    currentIndex: replayIndex,
    items: tectonicSummaryItems,
    isCurrentSolved: isSolvedNow,
    lazyLoading,
    onJumpToBoard: handleJumpToBoard,
  });

  // Register PuzzleEngineHandle
  useEffect(() => {
    registerHandle({
      requestHint() {
        const res = applyTectonicHint(stateRef.current, activePuzzleRef.current, indexRef.current);
        if (res.action === 'already-solved' || !res.cell || res.digit === null) return;
        onPlayFoley('hint_rustle');
        setHintPulseKey(tectonicKey(res.cell.r, res.cell.c));
        schedule(() => setHintPulseKey(null), 1200);
        showNotice(
          res.action === 'fixed-wrong'
            ? `Hint: Corrected one chamber cell to ${res.digit}.`
            : `Hint: Placed ${res.digit} in one key chamber cell.`,
          1800,
        );
        persistState(res.state);
      },
      undo() {
        if (stateRef.current.undoStack.length === 0) return;
        onPlayFoley('ui_click');
        persistState(undoTectonic(stateRef.current));
      },
      redo() {
        if (stateRef.current.redoStack.length === 0) return;
        onPlayFoley('ui_click');
        persistState(redoTectonic(stateRef.current));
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
          createInitialTectonicState(activePuzzleRef.current, replayIndex),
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
  const sideColReserve = sideDockLandscape ? 168 : 0;
  const availW = Math.max(160, stageBox.width - sideColReserve - bezelPadPx * 2 - 12);
  const availH = Math.max(
    132,
    stageBox.height - (sideDockLandscape ? 8 : isLandscape ? 54 : isTight ? 54 : 72) - bezelPadPx * 2 - 6,
  );
  const cellByW = Math.floor(availW / activePuzzle.cols);
  const cellByH = Math.floor(availH / activePuzzle.rows);
  const minCell = isLandscape
    ? 24
    : activePuzzle.rows >= 7 || activePuzzle.cols >= 7
      ? 34
      : 42;
  const cellPx = Math.max(minCell, Math.min(64, Math.min(cellByW, cellByH)));
  const gridPxW = cellPx * activePuzzle.cols;
  const gridPxH = cellPx * activePuzzle.rows;

  const statusColor =
    evaluation.conflictCells.size > 0
      ? PRINT_PALETTE.vermilion
      : isSolvedNow
        ? PRINT_PALETTE.pressGreen
        : '#5A3E10';

  const tierMeta = getDifficultyBadgeMeta(activePuzzle.difficulty);
  const footerText =
    noticeText ||
    (isSolvedNow
      ? activePuzzle.revealToast ?? CLOCKWORK_TECTONIC_WIT.winQuip
      : `${evaluation.satisfiedChamberCount}/${evaluation.totalChamberCount} chambers balanced · ${evaluation.filledCells}/${evaluation.totalCells} cells`);

  return (
    <div
      ref={containerRef}
      data-puzzle-view="clockwork-tectonic"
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
          aria-label={`${activePuzzle.title} ${activePuzzle.rows} by ${activePuzzle.cols} Clockwork Tectonic board`}
          style={{
            width: `${gridPxW}px`,
            height: `${gridPxH}px`,
            display: 'grid',
            gridTemplateColumns: `repeat(${activePuzzle.cols}, ${cellPx}px)`,
            gridTemplateRows: `repeat(${activePuzzle.rows}, ${cellPx}px)`,
            border: '2px solid #2A1E13',
            backgroundColor: '#2A1E13',
          }}
        >
          {activePuzzle.regions.map((regRow, r) =>
            regRow.map((gid, c) => {
              const key = tectonicKey(r, c);
              const val = state.values[r]?.[c] ?? 0;
              const notes = state.notes[r]?.[c] ?? [];
              const isGiven = (activePuzzle.givens[r]?.[c] ?? 0) > 0;
              const isSelected = state.selected.r === r && state.selected.c === c;
              const isConflict = evaluation.conflictCells.has(key);
              const chStatus = evaluation.chamberStatus[gid];
              const isSatisfiedChamber = chStatus === 'satisfied';
              const isHinted = hintPulseKey === key;

              const colorIdx = tectonicIndex.chamberColorIndex[gid] ?? 0;
              const swatch = CHAMBER_PALETTE[colorIdx % CHAMBER_PALETTE.length];
              const chamberK = tectonicIndex.chamberSizes[gid] ?? 5;

              // Bold walnut-ink chamber borders cleanly separating every Suguru region
              const topWall = r === 0 || activePuzzle.regions[r - 1][c] !== gid;
              const bottomWall =
                r === activePuzzle.rows - 1 || activePuzzle.regions[r + 1][c] !== gid;
              const leftWall = c === 0 || activePuzzle.regions[r][c - 1] !== gid;
              const rightWall =
                c === activePuzzle.cols - 1 || activePuzzle.regions[r][c + 1] !== gid;

              const bg = isSelected
                ? '#DCEAF9'
                : isHinted
                  ? '#D6F0DF'
                  : isConflict
                    ? '#FDE2DD'
                    : swatch.bg;

              const numColor = isConflict
                ? PRINT_PALETTE.vermilion
                : isGiven
                  ? PUZZLE_CSS_TOKENS.ink
                  : isSatisfiedChamber
                    ? PRINT_PALETTE.pressGreen
                    : PRINT_PALETTE.cobalt;

              return (
                <button
                  key={key}
                  type="button"
                  role="gridcell"
                  data-tectonic-cell={key}
                  data-chamber-id={gid}
                  data-chamber-status={chStatus}
                  data-cell-value={val}
                  data-given={isGiven ? 'true' : 'false'}
                  data-conflict={isConflict ? 'true' : 'false'}
                  aria-label={`Row ${r + 1} column ${c + 1}, ${swatch.name} ${chamberK}-cell chamber, ${
                    val > 0
                      ? `${isGiven ? 'given ' : ''}digit ${val}`
                      : notes.length > 0
                        ? `notes ${notes.join(' ')}`
                        : 'empty'
                  }`}
                  onClick={() => {
                    if (stateRef.current.tool === 'erase' && isSelected && !isGiven) {
                      const erased = eraseTectonicCell(stateRef.current, activePuzzleRef.current);
                      if (erased !== stateRef.current) {
                        onPlayFoley('key_backspace');
                        persistState(erased);
                        return;
                      }
                    }
                    onPlayFoley('ui_click');
                    const nextSel = selectTectonicCell(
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
                    backgroundImage: isSelected || isConflict || isHinted ? 'none' : swatch.pattern,
                    backgroundSize: colorIdx === 3 ? '8px 8px' : undefined,
                    boxShadow: isSatisfiedChamber
                      ? 'inset 0 0 0 2px rgba(38, 101, 65, 0.28)'
                      : undefined,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    outline: isSelected ? `2.5px solid ${PRINT_PALETTE.cobalt}` : 'none',
                    outlineOffset: '-3px',
                    overflow: 'hidden',
                  }}
                >
                  {val > 0 ? (
                    <span
                      style={{
                        fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                        fontSize: `${Math.max(14, Math.min(28, Math.round(cellPx * 0.48)))}px`,
                        fontWeight: isGiven ? 900 : 700,
                        fontVariantNumeric: 'tabular-nums',
                        color: numColor,
                        lineHeight: 1,
                        textDecoration: isGiven ? 'underline' : 'none',
                        textDecorationColor: isGiven ? 'rgba(155, 116, 48, 0.55)' : undefined,
                        textUnderlineOffset: '3px',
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
          <span data-tectonic-notice="true">{footerText}</span>
        </div>

        {isSolvedNow && seedPool.length > 1 && (
          <button
            type="button"
            data-tectonic-next="true"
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
