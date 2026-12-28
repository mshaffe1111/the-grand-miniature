import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PUZZLE_CSS_TOKENS } from '../shared/puzzleThemeVars';
import { useStaleSolvedSelfHeal } from '../shared/useStaleSolvedSelfHeal';
import {
  CELEBRATION_TIMING,
  PRINT_PALETTE,
  PRINT_TYPOGRAPHY,
  type PuzzlePageProps,
  type SudokuData,
} from '../../contracts';
import { getSudokuWitLine } from '../shared/livingWorldWit';
import { getVol2SudokuReplayPool } from '../shared/vol2ReplayBank';
import {
  guardSavedStateForBoard,
  isSavedBoardPendingLazy,
  resolveSavedBoardIndex,
  sanitizeBoardTitle,
  withBoardSaveStamp,
} from '../shared/saveHygiene';
import { notifyBoardSolved, useBoardSessionBridge } from '../shared/boardSessionBridge';
import {
  getCachedLazySudokuBoards,
  isCampaignPuzzleId,
  loadLazySudokuBoards,
  useLazyReplayExtras,
} from '../content/lazyReplayLoader';
import {
  applySudokuHint,
  computeRemainingDigitCounts,
  computeSudokuProgressPercent,
  createInitialSudokuState,
  eraseSudokuCell,
  findSudokuConflicts,
  hydrateSudokuState,
  inputSudokuDigit,
  isGivenCell,
  isSudokuSolved,
  moveSudokuSelection,
  redoSudoku,
  selectSudokuCell,
  setSudokuTool,
  toggleSudokuLockedDigit,
  undoSudoku,
  type SudokuState,
} from './engine';

export const SudokuView: React.FC<PuzzlePageProps<SudokuData, SudokuState>> = ({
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
  const baseReplayPool = useMemo(() => getVol2SudokuReplayPool(puzzle), [puzzle]);
  const { extras: pack11Boards, loading: lazyLoading } = useLazyReplayExtras(
    isCampaignPuzzleId(puzzle.id),
    () => getCachedLazySudokuBoards(puzzle.size),
    () => loadLazySudokuBoards(puzzle.size),
    `sudoku-lazy:${puzzle.id}:${puzzle.size}`,
  );
  const replayPool = useMemo(() => {
    if (pack11Boards.length === 0) return baseReplayPool;
    const seen = new Set(baseReplayPool.map((b) => b.id));
    return [...baseReplayPool, ...pack11Boards.filter((b) => !seen.has(b.id))];
  }, [baseReplayPool, pack11Boards]);
  const [replayIndex, setReplayIndex] = useState<number>(() =>
    resolveSavedBoardIndex(
      replayPool,
      savedState as (SudokuState & { replayIndex?: number; boardId?: string }) | null,
    ),
  );
  const activePuzzle = replayPool[replayIndex] ?? puzzle;

  const [state, setState] = useState<SudokuState>(() =>
    hydrateSudokuState(activePuzzle, guardSavedStateForBoard(savedState, activePuzzle.id)),
  );
  const deepSudokuHydratedForRef = useRef<string | null>(null);
  useEffect(() => {
    if (lazyLoading || deepSudokuHydratedForRef.current === puzzle.id) return;
    deepSudokuHydratedForRef.current = puzzle.id;
    const savedIdx = resolveSavedBoardIndex(
      replayPool,
      savedState as (SudokuState & { replayIndex?: number; boardId?: string }) | null,
    );
    if (savedIdx >= baseReplayPool.length && savedIdx < replayPool.length) {
      const targetBoard = replayPool[savedIdx] ?? puzzle;
      setReplayIndex(savedIdx);
      replayIndexRef.current = savedIdx;
      activePuzzleRef.current = targetBoard;
      const next = hydrateSudokuState(
        targetBoard,
        guardSavedStateForBoard(savedState, targetBoard.id),
      );
      setState(next);
      stateRef.current = next;
      solvedFiredRef.current = isSudokuSolved(next, targetBoard);
    }
  }, [baseReplayPool.length, lazyLoading, puzzle, replayPool, savedState]);
  const [hintBanner, setHintBanner] = useState<string>('');
  const [witToast, setWitToast] = useState<string>('');
  const [celebrating, setCelebrating] = useState(false);

  const stateRef = useRef(state);
  stateRef.current = state;
  const activePuzzleRef = useRef(activePuzzle);
  activePuzzleRef.current = activePuzzle;
  const replayIndexRef = useRef(replayIndex);
  replayIndexRef.current = replayIndex;
  const solvedFiredRef = useRef(isSudokuSolved(state, activePuzzle));
  const halfwayShownRef = useRef(false);
  const startedAtRef = useRef(Date.now());
  const hintTimerRef = useRef<number | null>(null);
  const prevSavedStateRef = useRef<SudokuState | null | undefined>(savedState);

  const hydratedPuzzleIdRef = useRef<string>(puzzle.id);
  useEffect(() => {
    if (hydratedPuzzleIdRef.current === puzzle.id) return;
    hydratedPuzzleIdRef.current = puzzle.id;
    const clampedIdx = resolveSavedBoardIndex(
      replayPool,
      savedState as (SudokuState & { replayIndex?: number; boardId?: string }) | null,
    );
    const targetBoard = replayPool[clampedIdx] ?? puzzle;
    setReplayIndex(clampedIdx);
    replayIndexRef.current = clampedIdx;
    activePuzzleRef.current = targetBoard;
    const next = hydrateSudokuState(
      targetBoard,
      guardSavedStateForBoard(savedState, targetBoard.id),
    );
    setState(next);
    stateRef.current = next;
    setHintBanner('');
    setWitToast('');
    setCelebrating(false);
    solvedFiredRef.current = isSudokuSolved(next, targetBoard);
    halfwayShownRef.current = computeSudokuProgressPercent(next, targetBoard) >= 50;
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
      computeSudokuProgressPercent(stateRef.current, puz) > 0 ||
      isSudokuSolved(stateRef.current, puz) ||
      solvedFiredRef.current ||
      replayIndexRef.current > 0;
    if (prevSaved != null && savedState == null && hasProgress) {
      solvedFiredRef.current = false;
      halfwayShownRef.current = false;
      setCelebrating(false);
      setHintBanner('');
      setWitToast('');
      startedAtRef.current = Date.now();
      const curIdx = Math.min(Math.max(0, replayIndexRef.current), Math.max(0, replayPool.length - 1));
      const curBoard = replayPool[curIdx] ?? activePuzzleRef.current ?? puzzle;
      setReplayIndex(curIdx);
      replayIndexRef.current = curIdx;
      activePuzzleRef.current = curBoard;
      const fresh = createInitialSudokuState(curBoard);
      stateRef.current = fresh;
      setState(fresh);
    }
  }, [puzzle, replayPool, savedState]);

  // Guard against transient dimension mismatch if puzzle.size switches (e.g. 6x6 -> 9x9) before useEffect rehydrates
  const renderState = useMemo(
    () =>
      state.values.length === activePuzzle.size &&
      state.notes.length === activePuzzle.size
        ? state
        : hydrateSudokuState(activePuzzle, guardSavedStateForBoard(savedState, activePuzzle.id)),
    [activePuzzle, savedState, state],
  );

  const isSolvedNow = isSudokuSolved(renderState, activePuzzle);

  useStaleSolvedSelfHeal({
    externalSolved,
    isSolvedNow,
    healKey: `${puzzle.id}:${replayIndex}`,
    getEnvelope: () =>
      withBoardSaveStamp(
        { ...stateRef.current, replayIndex },
        activePuzzleRef.current.id,
      ),
    getProgressPercent: () => computeSudokuProgressPercent(stateRef.current, activePuzzleRef.current),
    onStateChange,
    paused: isSavedBoardPendingLazy(
      baseReplayPool,
      savedState as (SudokuState & { replayIndex?: number; boardId?: string }) | null,
      lazyLoading,
    ),
  });
  const conflicts = useMemo(
    () => findSudokuConflicts(renderState.values, activePuzzle),
    [activePuzzle, renderState.values],
  );
  const remainingCounts = useMemo(
    () => computeRemainingDigitCounts(renderState.values, activePuzzle),
    [activePuzzle, renderState.values],
  );

  const persistState = useCallback(
    (next: SudokuState, boardOverride?: SudokuData, idxOverride?: number) => {
      const targetBoard = boardOverride ?? activePuzzleRef.current;
      const targetIdx = idxOverride ?? replayIndexRef.current;
      const envelope =
        targetIdx > 0
          ? ({ ...next, replayIndex: targetIdx } as SudokuState)
          : next;
      stateRef.current = next;
      setState(next);
      const pct = computeSudokuProgressPercent(next, targetBoard);
      onStateChange(withBoardSaveStamp(envelope, targetBoard.id), pct);

      if (isSudokuSolved(next, targetBoard)) {
        if (!solvedFiredRef.current) {
          solvedFiredRef.current = true;
          setCelebrating(true);
          onPlayFoley('success_chime');
          const solvedWit = getSudokuWitLine(
            targetBoard.id,
            targetBoard.size === 6 ? 'solved6x6' : 'solved9x9',
          );
          notifyBoardSolved(onSolved, {
            puzzleId: puzzle.id,
            boardId: targetBoard.id,
            difficulty: targetBoard.size <= 6 ? 'easy' : 'medium',
            elapsedMs: Date.now() - startedAtRef.current,
            hintsUsed: next.hintsUsed,
            summaryLine: solvedWit ?? targetBoard.flavorNote,
          });
        }
      } else {
        solvedFiredRef.current = false;
        setCelebrating(false);
        if (pct >= 50 && !halfwayShownRef.current) {
          halfwayShownRef.current = true;
          const halfWit = getSudokuWitLine(
            targetBoard.id,
            targetBoard.size === 6 ? 'halfway6x6' : 'halfway9x9',
          );
          if (halfWit) {
            setWitToast(halfWit);
            window.setTimeout(() => setWitToast((c) => (c === halfWit ? '' : c)), 3000);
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
      halfwayShownRef.current = false;
      setCelebrating(false);
      setHintBanner('');
      setWitToast('');
      startedAtRef.current = Date.now();
      setReplayIndex(clampedIdx);
      replayIndexRef.current = clampedIdx;
      activePuzzleRef.current = nextBoard;
      onPlayFoley('page_flip');
      persistState(createInitialSudokuState(nextBoard), nextBoard, clampedIdx);
    },
    [onPlayFoley, persistState, puzzle, replayPool],
  );

  const handlePlayBonusBoard = useCallback(() => {
    if (replayPool.length <= 1) return;
    const nextIdx = (replayIndexRef.current + 1) % replayPool.length;
    handleJumpToBoard(nextIdx);
  }, [handleJumpToBoard, replayPool.length]);

  const sudokuSummaryItems = useMemo(
    () =>
      replayPool.map((b, idx) => ({
        index: idx,
        id: b.id,
        title: sanitizeBoardTitle(b.title) || `Sudoku #${idx + 1}`,
        difficulty: b.size <= 6 ? 'easy' : 'medium',
        solved: idx === replayIndex && isSolvedNow,
      })),
    [isSolvedNow, replayIndex, replayPool],
  );

  useBoardSessionBridge({
    puzzleId: puzzle.id,
    currentIndex: replayIndex,
    items: sudokuSummaryItems,
    isCurrentSolved: isSolvedNow,
    lazyLoading,
    onJumpToBoard: handleJumpToBoard,
  });

  // Publish Shell PaperLogicPad spec (sudoku-6 or sudoku-9)
  useEffect(() => {
    onKeyboardSpecChange({
      kind: isSolvedNow ? 'none' : 'logic-pad',
      logicMode: activePuzzle.size === 6 ? 'sudoku-6' : 'sudoku-9',
      activeLogicTool: state.tool,
    });
  }, [activePuzzle.id, activePuzzle.size, isSolvedNow, onKeyboardSpecChange, replayIndex, state.tool]);

  useEffect(() => {
    onCapabilitiesChange({
      canUndo: state.undoStack.length > 0,
      canRedo: state.redoStack.length > 0,
      canHint: !isSolvedNow,
      isZoomed: false,
    });
  }, [isSolvedNow, onCapabilitiesChange, state.redoStack.length, state.undoStack.length]);

  const isTight = viewportMode === 'portrait-tight';
  const isLandscape = viewportMode === 'landscape';
  const isDesktop = viewportMode === 'desktop';
  const hidePinStrip = isLandscape || (isTight && activePuzzle.size === 9);

  // Never trap the player in pinned-digit mode if viewport hides the Pin strip (e.g., 390×844 -> 360×660 or landscape)
  useEffect(() => {
    if (hidePinStrip && stateRef.current.lockedDigit !== null) {
      persistState(
        toggleSudokuLockedDigit(
          stateRef.current,
          activePuzzleRef.current,
          stateRef.current.lockedDigit,
        ),
      );
    }
  }, [hidePinStrip, persistState]);

  // Crisp <= 65 char Context Strip (wired with Vol. 2 nautical wit + clean fallback!)
  useEffect(() => {
    const pct = computeSudokuProgressPercent(renderState, activePuzzle);
    const boardTag = '';
    if (isSolvedNow) {
      const solvedWit = getSudokuWitLine(
        activePuzzle.id,
        activePuzzle.size === 6 ? 'solved6x6' : 'solved9x9',
      );
      onContextStripChange({
        label: `${activePuzzle.size}×${activePuzzle.size} SUDOKU${boardTag}`,
        text: solvedWit ?? activePuzzle.flavorNote ?? 'Every row, column, and box balanced cleanly!',
        counter: 'SOLVED',
      });
    } else if (hintBanner) {
      onContextStripChange({
        label: 'LOGIC HINT',
        text: hintBanner,
        counter: `${pct}%`,
      });
    } else if (conflicts.size > 0) {
      onContextStripChange({
        label: 'CONFLICT',
        text:
          getSudokuWitLine(activePuzzle.id, 'conflictNudge') ??
          'Duplicate digits spotted — check the highlighted row or box.',
        counter: `${pct}%`,
      });
    } else if (witToast) {
      onContextStripChange({
        label: `${activePuzzle.size}×${activePuzzle.size} SUDOKU${boardTag}`,
        text: witToast,
        counter: `${pct}%`,
      });
    } else if (!hidePinStrip && renderState.lockedDigit !== null) {
      onContextStripChange({
        label: `PINNED #${renderState.lockedDigit}`,
        text: `Tap empty cells to stamp ${renderState.lockedDigit} (${renderState.tool === 'pencil' ? 'notes' : 'ink'}).`,
        counter: `${pct}%`,
      });
    } else {
      onContextStripChange({
        label: `${activePuzzle.size}×${activePuzzle.size} SUDOKU${boardTag}`,
        text: `Fill each row, col & box with 1–${activePuzzle.size}.`,
        counter: `${pct}%`,
      });
    }
  }, [activePuzzle, conflicts.size, hidePinStrip, hintBanner, isSolvedNow, onContextStripChange, renderState, replayIndex, replayPool.length, witToast]);

  // Subscribe cleanly to PaperLogicPad events (zero <input> tags!)
  useEffect(() => {
    return keyboardChannel.subscribe((ev) => {
      if (solvedFiredRef.current) return;
      const cur = stateRef.current;
      const puz = activePuzzleRef.current;
      if (ev.type === 'logic-digit') {
        setHintBanner('');
        const next = inputSudokuDigit(cur, puz, ev.value);
        if (next !== cur) {
          const nextConflicts = findSudokuConflicts(next.values, puz);
          if (nextConflicts.has(`${next.selectedRow},${next.selectedCol}`)) {
            onPlayFoley('error_thud', { volume: 0.7 });
          } else {
            onPlayFoley('pencil_tap', { pitchRate: cur.tool === 'pencil' ? 1.12 : 0.98 });
          }
          persistState(next);
        }
      } else if (ev.type === 'logic-tool') {
        if (ev.tool === 'fill' || ev.tool === 'pencil') {
          onPlayFoley('ui_click');
          if (ev.tool === 'pencil') {
            const pWit = getSudokuWitLine(puz.id, 'pencilModeOn');
            if (pWit) {
              setWitToast(pWit);
              window.setTimeout(() => setWitToast((c) => (c === pWit ? '' : c)), 2400);
            }
          }
          persistState(setSudokuTool(cur, ev.tool));
        } else if (ev.tool === 'erase') {
          const next = eraseSudokuCell(cur, puz);
          if (next !== cur) {
            onPlayFoley('key_backspace');
            persistState(next);
          }
        }
      }
    });
  }, [keyboardChannel, onPlayFoley, persistState]);

  // Physical PC keyboard convenience (1-9, Backspace/Delete, Arrow keys, N for Pencil toggle; avoids double-fire with BookShell)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || solvedFiredRef.current) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const cur = stateRef.current;
      const puz = activePuzzleRef.current;
      if (/^[1-9]$/.test(e.key)) {
        const d = Number(e.key);
        if (d <= puz.size) {
          e.preventDefault();
          const next = inputSudokuDigit(cur, puz, d);
          if (next !== cur) {
            onPlayFoley('pencil_tap');
            persistState(next);
          }
        }
      } else if (e.key === 'Backspace' || e.key === 'Delete') {
        e.preventDefault();
        const next = eraseSudokuCell(cur, puz);
        if (next !== cur) {
          onPlayFoley('key_backspace');
          persistState(next);
        }
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        persistState(moveSudokuSelection(cur, puz, 'up'));
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        persistState(moveSudokuSelection(cur, puz, 'down'));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        persistState(moveSudokuSelection(cur, puz, 'left'));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        persistState(moveSudokuSelection(cur, puz, 'right'));
      } else if (e.key.toLowerCase() === 'n') {
        e.preventDefault();
        onPlayFoley('ui_click');
        persistState(setSudokuTool(cur, cur.tool === 'pencil' ? 'fill' : 'pencil'));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onPlayFoley, persistState]);

  useEffect(() => {
    registerHandle({
      requestHint() {
        const puz = activePuzzleRef.current;
        if (isSudokuSolved(stateRef.current, puz)) return;
        const res = applySudokuHint(stateRef.current, puz);
        if (res.cell && res.explanation) {
          onPlayFoley('hint_rustle');
          if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
          setHintBanner(res.explanation);
          hintTimerRef.current = window.setTimeout(() => setHintBanner(''), 5200);
          persistState(res.state);
        }
      },
      undo() {
        const next = undoSudoku(stateRef.current);
        if (next !== stateRef.current) {
          onPlayFoley('pencil_tap');
          persistState(next);
        }
      },
      redo() {
        const next = redoSudoku(stateRef.current);
        if (next !== stateRef.current) {
          onPlayFoley('pencil_tap');
          persistState(next);
        }
      },
      reset() {
        const puz = activePuzzleRef.current;
        solvedFiredRef.current = false;
        setCelebrating(false);
        setHintBanner('');
        startedAtRef.current = Date.now();
        onPlayFoley('page_flip');
        persistState(createInitialSudokuState(puz), puz, replayIndexRef.current);
      },
      zoomReset() {
        // Fits natively without zoom
      },
    });
    return () => registerHandle(null);
  }, [onPlayFoley, persistState, registerHandle]);

  const isLandscape9 = isLandscape && activePuzzle.size === 9;
  const bezelPadPx = isDesktop ? 7 : isLandscape9 ? 0 : isLandscape || isTight ? 2 : 4;
  const cellPx =
    activePuzzle.size === 6
      ? isDesktop
        ? 58
        : isLandscape
          ? 44
          : isTight
            ? 45
            : 54
      : isDesktop
        ? 44
        : isLandscape
          ? 32
          : isTight
            ? 34
            : 40;
  // [S3-ROUND13A-LOCK] & [P1][S4-GOLD-SUDOKU-844-30PX]: On 844x390 Landscape 9x9, zero outer padding/bezel border
  // (brass frame via box-shadow = 0px layout chrome) + 1px grid border keeps 9x32 + 2 = 290px <= 292px so Shell
  // auto-fit stays at scale=1.0 and BOTH rendered width & height stay >= 32.0px with 0px clip!
  const cellHeightPx = cellPx;

  const selectedValue = renderState.values[renderState.selectedRow]?.[renderState.selectedCol] ?? 0;
  const highlightDigit = renderState.lockedDigit ?? (selectedValue > 0 ? selectedValue : null);
  const selBoxR = Math.floor(renderState.selectedRow / activePuzzle.boxRows);
  const selBoxC = Math.floor(renderState.selectedCol / activePuzzle.boxCols);
  const noteCols = activePuzzle.boxCols;

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: isLandscape ? 'row' : 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: isLandscape ? '10px' : isTight ? '4px' : '8px',
        width: '100%',
        height: '100%',
        padding: isLandscape9 ? '0px' : isLandscape ? '2px 6px' : isTight ? '2px' : '6px',
        boxSizing: 'border-box',
        backgroundColor: PUZZLE_CSS_TOKENS.paper,
        color: PUZZLE_CSS_TOKENS.ink,
        fontFamily: PRINT_TYPOGRAPHY.uiFamily,
        userSelect: 'none',
        overflow: 'hidden',
      }}
    >
      {/* Digit-First Pin Strip (compact >= 44px touch chips; hidden on landscape & tight 9x9 so all 9 rows fit unclipped!) */}
      {!isSolvedNow && !hidePinStrip && (
        <div
          role="group"
          aria-label="Pin digit for fast entry"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '4px',
            flexWrap: 'nowrap',
            width: '100%',
            maxWidth: `${cellPx * activePuzzle.size + 8}px`,
          }}
        >
          {Array.from({ length: activePuzzle.size }, (_, idx) => {
            const d = idx + 1;
            const left = remainingCounts[d] ?? 0;
            const pinned = state.lockedDigit === d;
            return (
              <button
                key={d}
                type="button"
                aria-pressed={pinned}
                aria-label={`Pin ${d}, ${left} left`}
                onClick={() => {
                  onPlayFoley('ui_click');
                  persistState(toggleSudokuLockedDigit(stateRef.current, activePuzzleRef.current, d));
                }}
                style={{
                  flex: '1 1 0',
                  minWidth: 0,
                  minHeight: '44px',
                  padding: '2px 0',
                  borderWidth: pinned ? '2px' : '1px',
                  borderStyle: 'solid',
                  borderColor: pinned ? PRINT_PALETTE.cobalt : PUZZLE_CSS_TOKENS.paperRule,
                  borderRadius: '3px',
                  backgroundColor: pinned
                    ? PRINT_PALETTE.cobalt
                    : left === 0
                      ? '#E5DFD0'
                      : PUZZLE_CSS_TOKENS.paperWarm,
                  color: pinned
                    ? PRINT_PALETTE.inkOnAccent
                    : left === 0
                      ? PUZZLE_CSS_TOKENS.graphite
                      : PUZZLE_CSS_TOKENS.ink,
                  opacity: left === 0 && !pinned ? 0.52 : 1,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  lineHeight: 1.05,
                  cursor: 'pointer',
                }}
              >
                <span style={{ fontSize: '14px', fontWeight: 800 }}>{d}</span>
                <span style={{ fontSize: '12px', fontWeight: 600, opacity: 0.85 }}>
                  {left === 0 ? '✓' : left}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Sculpted Collector's Dark-Walnut & Burnished-Brass Sudoku Tray */}
      <div
        data-bezel="walnut-brass"
        style={{
          padding: `${bezelPadPx}px`,
          background: 'linear-gradient(155deg, #3D2B1F 0%, #2A1D15 55%, #37261A 100%)',
          borderWidth: isDesktop ? '2px' : isLandscape9 ? '0px' : '1.5px',
          borderStyle: 'solid',
          borderColor: '#C9A045',
          boxShadow: isLandscape9
            ? '0 0 0 1.5px #C9A045, 0 0 0 3px #735318, 0 6px 16px rgba(28, 27, 25, 0.22)'
            : 'inset 0 1px 0 rgba(255, 240, 198, 0.28), 0 0 0 1.5px #735318, 0 8px 20px rgba(28, 27, 25, 0.22)',
        }}
      >
      <div
        role="grid"
        aria-label={activePuzzle.title}
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${activePuzzle.size}, ${cellPx}px)`,
          gridTemplateRows: `repeat(${activePuzzle.size}, ${cellHeightPx}px)`,
          width: 'fit-content',
          borderWidth: isLandscape9 ? '1px' : '2px',
          borderStyle: 'solid',
          borderColor: PUZZLE_CSS_TOKENS.ink,
          backgroundColor: PUZZLE_CSS_TOKENS.paper,
        }}
      >
        {renderState.values.map((rowArr, r) =>
          rowArr.map((val, c) => {
            const given = isGivenCell(activePuzzle, r, c);
            const isSel = !isSolvedNow && r === renderState.selectedRow && c === renderState.selectedCol;
            const inSameBox =
              Math.floor(r / activePuzzle.boxRows) === selBoxR &&
              Math.floor(c / activePuzzle.boxCols) === selBoxC;
            const isPeer =
              !isSolvedNow &&
              !isSel &&
              (r === renderState.selectedRow || c === renderState.selectedCol || inSameBox);
            const isSameDigit = !isSolvedNow && !isSel && highlightDigit !== null && val === highlightDigit;
            const hasConflict = conflicts.has(`${r},${c}`);
            const cellNotes = renderState.notes[r]?.[c] ?? [];
            const thickRight = (c + 1) % activePuzzle.boxCols === 0 && c !== activePuzzle.size - 1;
            const thickBottom = (r + 1) % activePuzzle.boxRows === 0 && r !== activePuzzle.size - 1;
            const delayMs = celebrating ? (r + c) * 28 : 0;

            const bg = celebrating
              ? '#D6ECDF'
              : hasConflict
                ? '#FDECE9'
                : isSel
                  ? '#F8DF9C'
                  : isSameDigit
                    ? '#EFE0B3'
                    : isPeer
                      ? '#E8F0F8'
                      : given
                        ? '#F0E9DA'
                        : PUZZLE_CSS_TOKENS.paper;

            return (
              <button
                key={`${r}-${c}`}
                type="button"
                role="gridcell"
                aria-label={`Row ${r + 1} Col ${c + 1}${val > 0 ? ` value ${val}` : ' empty'}`}
                onPointerDown={(e) => {
                  e.preventDefault();
                  if (isSolvedNow) return;
                  onPlayFoley('ui_click');
                  persistState(selectSudokuCell(stateRef.current, activePuzzleRef.current, r, c));
                }}
                style={{
                  position: 'relative',
                  width: `${cellPx}px`,
                  height: `${cellHeightPx}px`,
                  boxSizing: 'border-box',
                  padding: 0,
                  margin: 0,
                  borderTopWidth: '0px',
                  borderLeftWidth: '0px',
                  borderRightWidth: c === activePuzzle.size - 1 ? '0px' : thickRight ? '2px' : '1px',
                  borderBottomWidth: r === activePuzzle.size - 1 ? '0px' : thickBottom ? '2px' : '1px',
                  borderStyle: 'solid',
                  borderTopColor: 'transparent',
                  borderLeftColor: 'transparent',
                  borderRightColor: thickRight ? PUZZLE_CSS_TOKENS.ink : PUZZLE_CSS_TOKENS.paperRule,
                  borderBottomColor: thickBottom ? PUZZLE_CSS_TOKENS.ink : PUZZLE_CSS_TOKENS.paperRule,
                  borderRadius: 0,
                  backgroundColor: bg,
                  boxShadow: isSel ? `inset 0 0 0 2.5px ${PRINT_PALETTE.cobalt}` : 'none',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  overflow: 'hidden',
                  cursor: isSolvedNow ? 'default' : 'pointer',
                  transition: `background-color ${CELEBRATION_TIMING.rippleMs / 2}ms ease ${delayMs}ms`,
                }}
              >
                {val > 0 ? (
                  <span
                    style={{
                      fontFamily: PRINT_TYPOGRAPHY.uiFamily,
                      fontSize: `${Math.round(cellPx * 0.56)}px`,
                      fontWeight: given ? 800 : 700,
                      fontVariantNumeric: 'tabular-nums',
                      color: hasConflict
                        ? PRINT_PALETTE.vermilion
                        : given
                          ? PUZZLE_CSS_TOKENS.ink
                          : PRINT_PALETTE.cobalt,
                      lineHeight: 1,
                    }}
                  >
                    {val}
                  </span>
                ) : cellNotes.length > 0 ? (
                  <div
                    data-sudoku-notes="true"
                    style={{
                      display: 'grid',
                      gridTemplateColumns: `repeat(${noteCols}, 1fr)`,
                      width: cellPx <= 35 && activePuzzle.size === 9 ? '116%' : '92%',
                      height: cellPx <= 35 && activePuzzle.size === 9 ? '116%' : '92%',
                      alignItems: 'center',
                      justifyItems: 'center',
                      transform:
                        cellPx <= 35 && activePuzzle.size === 9 ? 'scale(0.76)' : 'none',
                      transformOrigin: 'center center',
                      flexShrink: 0,
                    }}
                  >
                    {Array.from({ length: activePuzzle.size }, (_, idx) => {
                      const d = idx + 1;
                      const present = cellNotes.includes(d);
                      return (
                        <span
                          key={d}
                          style={{
                            fontSize: `${Math.max(12, Math.round(cellPx * 0.26))}px`,
                            fontWeight: highlightDigit === d ? 800 : 600,
                            lineHeight: 1,
                            color:
                              highlightDigit === d
                                ? PRINT_PALETTE.cobalt
                                : PUZZLE_CSS_TOKENS.graphite,
                            opacity: present ? 1 : 0,
                          }}
                        >
                          {d}
                        </span>
                      );
                    })}
                  </div>
                ) : null}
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
            maxWidth: isLandscape ? '156px' : '340px',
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
              data-sudoku-next="true"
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
                ? `Next Sudoku (#${replayIndex + 2}/${replayPool.length}) →`
                : `Replay #1/${replayPool.length} →`}
            </button>
          )}
        </div>
      )}
    </div>
  );
};
