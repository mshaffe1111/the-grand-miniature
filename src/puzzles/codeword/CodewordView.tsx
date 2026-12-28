import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PUZZLE_CSS_TOKENS } from '../shared/puzzleThemeVars';
import { useStaleSolvedSelfHeal } from '../shared/useStaleSolvedSelfHeal';
import {
  CELEBRATION_TIMING,
  PRINT_PALETTE,
  PRINT_TYPOGRAPHY,
  type CodewordData,
  type PuzzlePageProps,
} from '../../contracts';
import { getCodewordWitLine } from '../shared/livingWorldWit';
import { getVol2CodewordReplayPool } from '../shared/vol2ReplayBank';
import {
  guardSavedStateForBoard,
  isSavedBoardPendingLazy,
  resolveSavedBoardIndex,
  sanitizeBoardTitle,
  withBoardSaveStamp,
} from '../shared/saveHygiene';
import { notifyBoardSolved, useBoardSessionBridge } from '../shared/boardSessionBridge';
import {
  getCachedLazyCodewords,
  isCampaignPuzzleId,
  loadLazyCodewords,
  useLazyReplayExtras,
} from '../content/lazyReplayLoader';
import {
  applyCodewordHint,
  assignCodewordLetter,
  clearActiveCodewordCode,
  computeCodewordKeyboardStates,
  computeCodewordProgressPercent,
  createInitialCodewordState,
  findDuplicateCodewordLetters,
  getCodeGrid,
  getPresentCodesSorted,
  hydrateCodewordState,
  isCodewordSolved,
  redoCodeword,
  selectCodewordCell,
  selectCodewordCode,
  undoCodeword,
  type CodewordState,
} from './engine';

export const CodewordView: React.FC<PuzzlePageProps<CodewordData, CodewordState>> = ({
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
  const baseReplayPool = useMemo(() => getVol2CodewordReplayPool(puzzle), [puzzle]);
  const { extras: wave5Codewords, loading: lazyLoading } = useLazyReplayExtras(
    isCampaignPuzzleId(puzzle.id),
    () => getCachedLazyCodewords(puzzle.subtitle),
    () => loadLazyCodewords(puzzle.subtitle),
    `codeword-lazy:${puzzle.id}`,
  );
  const replayPool = useMemo(() => {
    if (wave5Codewords.length === 0) return baseReplayPool;
    const seen = new Set(baseReplayPool.map((b) => b.id));
    return [...baseReplayPool, ...wave5Codewords.filter((b) => !seen.has(b.id))];
  }, [baseReplayPool, wave5Codewords]);
  const [replayIndex, setReplayIndex] = useState<number>(() =>
    resolveSavedBoardIndex(
      replayPool,
      savedState as (CodewordState & { replayIndex?: number; boardId?: string }) | null,
    ),
  );
  const activePuzzle = replayPool[replayIndex] ?? puzzle;

  const [state, setState] = useState<CodewordState>(() =>
    hydrateCodewordState(activePuzzle, guardSavedStateForBoard(savedState, activePuzzle.id)),
  );
  const deepCodewordHydratedForRef = useRef<string | null>(null);
  useEffect(() => {
    if (lazyLoading || deepCodewordHydratedForRef.current === puzzle.id) return;
    deepCodewordHydratedForRef.current = puzzle.id;
    const savedIdx = resolveSavedBoardIndex(
      replayPool,
      savedState as (CodewordState & { replayIndex?: number; boardId?: string }) | null,
    );
    if (savedIdx >= baseReplayPool.length && savedIdx < replayPool.length) {
      const targetBoard = replayPool[savedIdx] ?? puzzle;
      setReplayIndex(savedIdx);
      replayIndexRef.current = savedIdx;
      activePuzzleRef.current = targetBoard;
      const next = hydrateCodewordState(
        targetBoard,
        guardSavedStateForBoard(savedState, targetBoard.id),
      );
      setState(next);
      stateRef.current = next;
      solvedFiredRef.current = isCodewordSolved(next, targetBoard);
    }
  }, [baseReplayPool.length, lazyLoading, puzzle, replayPool, savedState]);
  const [witToast, setWitToast] = useState<string>('');
  const [celebrating, setCelebrating] = useState(false);

  const stateRef = useRef(state);
  stateRef.current = state;
  const activePuzzleRef = useRef(activePuzzle);
  activePuzzleRef.current = activePuzzle;
  const replayIndexRef = useRef(replayIndex);
  replayIndexRef.current = replayIndex;
  const solvedFiredRef = useRef(isCodewordSolved(state, activePuzzle));
  const milestoneRef = useRef<number>(0);
  const startedAtRef = useRef(Date.now());
  const prevSavedStateRef = useRef<CodewordState | null | undefined>(savedState);

  const hydratedPuzzleIdRef = useRef<string>(puzzle.id);
  useEffect(() => {
    if (hydratedPuzzleIdRef.current === puzzle.id) return;
    hydratedPuzzleIdRef.current = puzzle.id;
    const clampedIdx = resolveSavedBoardIndex(
      replayPool,
      savedState as (CodewordState & { replayIndex?: number; boardId?: string }) | null,
    );
    const targetBoard = replayPool[clampedIdx] ?? puzzle;
    setReplayIndex(clampedIdx);
    replayIndexRef.current = clampedIdx;
    activePuzzleRef.current = targetBoard;
    const next = hydrateCodewordState(
      targetBoard,
      guardSavedStateForBoard(savedState, targetBoard.id),
    );
    setState(next);
    stateRef.current = next;
    setWitToast('');
    setCelebrating(false);
    solvedFiredRef.current = isCodewordSolved(next, targetBoard);
    milestoneRef.current = 0;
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
      computeCodewordProgressPercent(stateRef.current, puz) > 0 ||
      isCodewordSolved(stateRef.current, puz) ||
      solvedFiredRef.current ||
      replayIndexRef.current > 0;
    if (prevSaved != null && savedState == null && hasProgress) {
      solvedFiredRef.current = false;
      milestoneRef.current = 0;
      setWitToast('');
      setCelebrating(false);
      startedAtRef.current = Date.now();
      const curIdx = Math.min(Math.max(0, replayIndexRef.current), Math.max(0, replayPool.length - 1));
      const curBoard = replayPool[curIdx] ?? activePuzzleRef.current ?? puzzle;
      setReplayIndex(curIdx);
      replayIndexRef.current = curIdx;
      activePuzzleRef.current = curBoard;
      const fresh = createInitialCodewordState(curBoard);
      stateRef.current = fresh;
      setState(fresh);
    }
  }, [puzzle, replayPool, savedState]);

  const codeGrid = useMemo(() => getCodeGrid(activePuzzle), [activePuzzle]);
  const presentCodes = useMemo(() => getPresentCodesSorted(activePuzzle), [activePuzzle]);
  const dupes = useMemo(
    () => findDuplicateCodewordLetters(state.assignments),
    [state.assignments],
  );
  const keyStates = useMemo(() => computeCodewordKeyboardStates(state), [state]);
  const isSolvedNow = isCodewordSolved(state, activePuzzle);

  useStaleSolvedSelfHeal({
    externalSolved,
    isSolvedNow,
    healKey: `${puzzle.id}:${replayIndex}`,
    getEnvelope: () =>
      withBoardSaveStamp(
        { ...stateRef.current, replayIndex },
        activePuzzleRef.current.id,
      ),
    getProgressPercent: () => computeCodewordProgressPercent(stateRef.current, activePuzzleRef.current),
    onStateChange,
    paused: isSavedBoardPendingLazy(
      baseReplayPool,
      savedState as (CodewordState & { replayIndex?: number; boardId?: string }) | null,
      lazyLoading,
    ),
  });

  const persistState = useCallback(
    (next: CodewordState, boardOverride?: CodewordData, idxOverride?: number) => {
      const targetBoard = boardOverride ?? activePuzzleRef.current;
      const targetIdx = idxOverride ?? replayIndexRef.current;
      const envelope = { ...next, replayIndex: targetIdx } as CodewordState;
      stateRef.current = next;
      setState(next);
      onStateChange(
        withBoardSaveStamp(envelope, targetBoard.id),
        computeCodewordProgressPercent(next, targetBoard),
      );

      if (isCodewordSolved(next, targetBoard)) {
        if (!solvedFiredRef.current) {
          solvedFiredRef.current = true;
          setCelebrating(true);
          onPlayFoley('success_chime');
          notifyBoardSolved(onSolved, {
            puzzleId: puzzle.id,
            boardId: targetBoard.id,
            difficulty: 'medium',
            elapsedMs: Date.now() - startedAtRef.current,
            hintsUsed: next.hintsUsed,
            summaryLine: getCodewordWitLine(targetBoard.id, 'solved') ?? targetBoard.flavorNote,
          });
        }
      } else {
        solvedFiredRef.current = false;
        setCelebrating(false);
        const codes = getPresentCodesSorted(targetBoard);
        const cracked = codes.filter((c) => Boolean(next.assignments[c])).length;
        if (cracked >= 12 && milestoneRef.current < 12) {
          milestoneRef.current = 12;
          const line = getCodewordWitLine(targetBoard.id, 'milestone12');
          if (line) {
            setWitToast(line);
            window.setTimeout(() => setWitToast((c) => (c === line ? '' : c)), 3000);
          }
        } else if (cracked >= 6 && milestoneRef.current < 6) {
          milestoneRef.current = 6;
          const line = getCodewordWitLine(targetBoard.id, 'milestone6');
          if (line) {
            setWitToast(line);
            window.setTimeout(() => setWitToast((c) => (c === line ? '' : c)), 3000);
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
      milestoneRef.current = 0;
      setWitToast('');
      setCelebrating(false);
      startedAtRef.current = Date.now();
      setReplayIndex(clampedIdx);
      replayIndexRef.current = clampedIdx;
      activePuzzleRef.current = nextBoard;
      onPlayFoley('page_flip');
      persistState(createInitialCodewordState(nextBoard), nextBoard, clampedIdx);
    },
    [onPlayFoley, persistState, puzzle, replayPool],
  );

  const handlePlayBonusBoard = useCallback(() => {
    if (replayPool.length <= 1) return;
    const nextIdx = (replayIndexRef.current + 1) % replayPool.length;
    handleJumpToBoard(nextIdx);
  }, [handleJumpToBoard, replayPool.length]);

  const codewordSummaryItems = useMemo(
    () =>
      replayPool.map((b, idx) => ({
        index: idx,
        id: b.id,
        title: sanitizeBoardTitle(b.title) || `Codeword #${idx + 1}`,
        solved: idx === replayIndex && isSolvedNow,
      })),
    [isSolvedNow, replayIndex, replayPool],
  );

  useBoardSessionBridge({
    puzzleId: puzzle.id,
    currentIndex: replayIndex,
    items: codewordSummaryItems,
    isCurrentSolved: isSolvedNow,
    lazyLoading,
    onJumpToBoard: handleJumpToBoard,
  });

  // Publish Shell PaperKeyboard spec (zero <input> tags!)
  useEffect(() => {
    onKeyboardSpecChange({
      kind: isSolvedNow ? 'none' : 'qwerty',
      keyStates,
    });
  }, [activePuzzle.id, isSolvedNow, keyStates, onKeyboardSpecChange, replayIndex]);

  useEffect(() => {
    onCapabilitiesChange({
      canUndo: state.undoStack.length > 0,
      canRedo: state.redoStack.length > 0,
      canHint: !isSolvedNow,
      isZoomed: false,
    });
  }, [isSolvedNow, onCapabilitiesChange, state.redoStack.length, state.undoStack.length]);

  // Crisp <= 65 char Context Strip (wired with Vol. 2 Bottle-Chart cipher wit!)
  useEffect(() => {
    const uniqueAssigned = new Set<string>();
    for (const c of presentCodes) {
      const ch = state.assignments[c];
      if (ch) uniqueAssigned.add(ch);
    }
    const crackedCount = uniqueAssigned.size;
    const counter = `${crackedCount}/${presentCodes.length}`;
    const boardTag = '';
    if (isSolvedNow) {
      onContextStripChange({
        label: `CIPHER CRACKED${boardTag}`,
        text: getCodewordWitLine(activePuzzle.id, 'solved') ?? activePuzzle.flavorNote ?? 'Every numbered square decoded cleanly!',
        counter: 'SOLVED',
      });
    } else if (dupes.size > 0) {
      onContextStripChange({
        label: 'DUPLICATE',
        text:
          getCodewordWitLine(activePuzzle.id, 'duplicateLetter') ??
          'Red letters are assigned to two different codes.',
        counter,
      });
    } else if (witToast) {
      onContextStripChange({
        label: witToast.includes('already owns #')
          ? 'DUPLICATE'
          : state.activeCode !== null
            ? `CODE #${state.activeCode}${boardTag}`
            : `CODEWORD${boardTag}`,
        text: witToast,
        counter,
      });
    } else {
      onContextStripChange({
        label: state.activeCode !== null ? `CODE #${state.activeCode}${boardTag}` : `CODEWORD${boardTag}`,
        text: `Each number 1–${presentCodes.length} stands for one unique letter.`,
        counter,
      });
    }
  }, [
    activePuzzle.flavorNote,
    activePuzzle.id,
    dupes.size,
    isSolvedNow,
    onContextStripChange,
    presentCodes,
    replayIndex,
    replayPool.length,
    state.activeCode,
    state.assignments,
    witToast,
  ]);

  // Subscribe cleanly to Shell PaperKeyboard
  useEffect(() => {
    return keyboardChannel.subscribe((ev) => {
      const puz = activePuzzleRef.current;
      if (isCodewordSolved(stateRef.current, puz)) return;
      if (ev.type === 'char') {
        const ch = ev.value.trim().toUpperCase();
        const activeCode = stateRef.current.activeCode;
        const ownerEntry = Object.entries(stateRef.current.assignments).find(
          ([k, v]) => Number(k) !== activeCode && v === ch,
        );
        if (ownerEntry) {
          onPlayFoley('error_thud', { volume: 0.78 });
          const dupMsg = `${ch} already owns #${ownerEntry[0]} — clear #${ownerEntry[0]} first or pick another letter.`;
          setWitToast(dupMsg);
          window.setTimeout(() => setWitToast((c) => (c === dupMsg ? '' : c)), 2800);
          return;
        }
        const next = assignCodewordLetter(stateRef.current, puz, ev.value);
        if (next !== stateRef.current) {
          onPlayFoley('ivory_tile_clack', { volume: 0.78, pitchRate: 1.02 });
          persistState(next);
        }
      } else if (ev.type === 'backspace') {
        const next = clearActiveCodewordCode(stateRef.current, puz);
        if (next !== stateRef.current) {
          onPlayFoley('key_backspace');
          persistState(next);
        }
      }
    });
  }, [keyboardChannel, onPlayFoley, persistState]);

  // Desktop PC keyboard navigation (ArrowLeft/Right/Tab step cipher codes; A-Z/Backspace fallback outside BookShell)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
      const puz = activePuzzleRef.current;
      if (isCodewordSolved(stateRef.current, puz)) return;
      const codes = getPresentCodesSorted(puz);
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft' || e.key === 'Tab') {
        if (codes.length === 0) return;
        e.preventDefault();
        const dir = e.key === 'ArrowLeft' || (e.key === 'Tab' && e.shiftKey) ? -1 : 1;
        const curIdx = stateRef.current.activeCode !== null ? codes.indexOf(stateRef.current.activeCode) : -1;
        const nextCode = codes[(curIdx + dir + codes.length) % codes.length];
        onPlayFoley('ui_click');
        persistState(selectCodewordCode(stateRef.current, puz, nextCode));
      } else if (/^[a-zA-Z]$/.test(e.key)) {
        e.preventDefault();
        const ch = e.key.toUpperCase();
        const activeCode = stateRef.current.activeCode;
        const ownerEntry = Object.entries(stateRef.current.assignments).find(
          ([k, v]) => Number(k) !== activeCode && v === ch,
        );
        if (ownerEntry) {
          onPlayFoley('error_thud', { volume: 0.78 });
          const dupMsg = `${ch} already owns #${ownerEntry[0]} — clear #${ownerEntry[0]} first or pick another letter.`;
          setWitToast(dupMsg);
          window.setTimeout(() => setWitToast((c) => (c === dupMsg ? '' : c)), 2800);
          return;
        }
        const next = assignCodewordLetter(stateRef.current, puz, e.key);
        if (next !== stateRef.current) {
          onPlayFoley('ivory_tile_clack', { volume: 0.78, pitchRate: 1.02 });
          persistState(next);
        }
      } else if (e.key === 'Backspace' || e.key === 'Delete') {
        e.preventDefault();
        const next = clearActiveCodewordCode(stateRef.current, puz);
        if (next !== stateRef.current) {
          onPlayFoley('key_backspace');
          persistState(next);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onPlayFoley, persistState]);

  useEffect(() => {
    registerHandle({
      requestHint() {
        const puz = activePuzzleRef.current;
        if (isCodewordSolved(stateRef.current, puz)) return;
        const { state: next, revealedCode } = applyCodewordHint(stateRef.current, puz);
        if (revealedCode !== null) {
          onPlayFoley('hint_rustle');
          persistState(next);
        }
      },
      undo() {
        const next = undoCodeword(stateRef.current);
        if (next !== stateRef.current) {
          onPlayFoley('pencil_tap');
          persistState(next);
        }
      },
      redo() {
        const next = redoCodeword(stateRef.current);
        if (next !== stateRef.current) {
          onPlayFoley('pencil_tap');
          persistState(next);
        }
      },
      reset() {
        const puz = activePuzzleRef.current;
        solvedFiredRef.current = false;
        setCelebrating(false);
        startedAtRef.current = Date.now();
        onPlayFoley('page_flip');
        persistState(createInitialCodewordState(puz), puz, replayIndexRef.current);
      },
      zoomReset() {
        // Fits natively without zoom
      },
    });
    return () => registerHandle(null);
  }, [onPlayFoley, persistState, registerHandle]);

  const isTight = viewportMode === 'portrait-tight';
  const isLandscape = viewportMode === 'landscape';
  const isDesktop = viewportMode === 'desktop';
  const maxDim = Math.max(activePuzzle.rows, activePuzzle.cols);

  const bezelPadPx = isDesktop ? 7 : isTight ? 2 : isLandscape ? 3 : 5;
  const cellPx =
    maxDim >= 9
      ? isDesktop
        ? 40
        : isLandscape
          ? 29
          : isTight
            ? 29
            : 36
      : isDesktop
        ? 46
        : isLandscape
          ? 32
          : isTight
            ? 33
            : 45;

  const gridOuterW = cellPx * activePuzzle.cols + (activePuzzle.cols - 1) + 4;

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: isLandscape ? 'row' : 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: isTight ? '4px' : isLandscape ? '6px' : '8px',
        width: '100%',
        height: '100%',
        padding: isLandscape ? '4px 4px' : isTight ? '2px 6px' : '8px 10px',
        boxSizing: 'border-box',
        backgroundColor: PUZZLE_CSS_TOKENS.paper,
        color: PUZZLE_CSS_TOKENS.ink,
        fontFamily: PRINT_TYPOGRAPHY.uiFamily,
        userSelect: 'none',
        overflow: 'hidden',
      }}
    >
      {/* Sculpted Collector's Dark-Walnut & Burnished-Brass Codeword Tray */}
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
          gridTemplateColumns: `repeat(${activePuzzle.cols}, ${cellPx}px)`,
          gridTemplateRows: `repeat(${activePuzzle.rows}, ${cellPx}px)`,
          width: 'fit-content',
          borderWidth: '2px',
          borderStyle: 'solid',
          borderColor: PUZZLE_CSS_TOKENS.ink,
          backgroundColor: PUZZLE_CSS_TOKENS.ink,
          gap: '1px',
          overflow: 'hidden',
        }}
      >
        {codeGrid.map((rowArr, r) =>
          rowArr.map((code, c) => {
            if (code === null) {
              return (
                <div
                  key={`${r}-${c}`}
                  aria-hidden="true"
                  style={{
                    width: `${cellPx}px`,
                    height: `${cellPx}px`,
                    boxSizing: 'border-box',
                    backgroundColor: '#253240',
                    boxShadow:
                      'inset 1.5px 1.5px 0 rgba(255, 255, 255, 0.12), inset -1.5px -1.5px 0 rgba(0, 0, 0, 0.3)',
                  }}
                />
              );
            }

            const letter = state.assignments[code] ?? '';
            const isLocked = state.lockedCodes.includes(code);
            const isPrimaryCell =
              !isSolvedNow && state.activeCell?.row === r && state.activeCell?.col === c;
            const isSiblingCode = !isSolvedNow && state.activeCode === code;
            const isConflict = letter !== '' && dupes.has(letter);
            const delayMs = celebrating ? (r + c) * 30 : 0;

            const bg = celebrating
              ? '#D6ECDF'
              : isConflict
                ? '#FDECE9'
                : isPrimaryCell
                  ? '#F8DF9C'
                  : isSiblingCode
                    ? '#DCE9F7'
                    : isLocked
                      ? '#EDF2F7'
                      : PUZZLE_CSS_TOKENS.paper;

            return (
              <button
                key={`${r}-${c}`}
                type="button"
                role="gridcell"
                aria-label={`Code ${code}${letter ? `, letter ${letter}` : ', blank'}`}
                onPointerDown={(e) => {
                  e.preventDefault();
                  if (isSolvedNow) return;
                  onPlayFoley('ui_click');
                  persistState(selectCodewordCell(stateRef.current, activePuzzleRef.current, r, c));
                }}
                style={{
                  position: 'relative',
                  width: `${cellPx}px`,
                  height: `${cellPx}px`,
                  boxSizing: 'border-box',
                  padding: 0,
                  margin: 0,
                  border: 'none',
                  borderRadius: 0,
                  backgroundColor: bg,
                  boxShadow: isPrimaryCell
                    ? `inset 0 0 0 ${isTight ? '2px' : '2.5px'} ${PRINT_PALETTE.cobalt}`
                    : 'none',
                  display: 'flex',
                  alignItems: isTight ? 'flex-end' : 'center',
                  justifyContent: 'center',
                  paddingBottom: isTight ? '2px' : 0,
                  cursor: isSolvedNow ? 'default' : 'pointer',
                  transition: `background-color ${CELEBRATION_TIMING.rippleMs / 2}ms ease ${delayMs}ms`,
                }}
              >
                <span
                  style={{
                    position: 'absolute',
                    top: isTight ? '2.5px' : '2px',
                    left: isTight ? '3px' : '3px',
                    fontSize: `${Math.max(12, Math.round(cellPx * 0.25))}px`,
                    lineHeight: isTight ? 0.92 : 1,
                    fontWeight: 700,
                    fontVariantNumeric: 'tabular-nums',
                    color: isSiblingCode ? PRINT_PALETTE.cobalt : PUZZLE_CSS_TOKENS.graphite,
                    pointerEvents: 'none',
                  }}
                >
                  {code}
                </span>

                <span
                  style={{
                    fontFamily: PRINT_TYPOGRAPHY.uiFamily,
                    fontSize: isTight ? '15px' : `${Math.max(15, Math.round(cellPx * 0.5))}px`,
                    fontWeight: 800,
                    lineHeight: 1,
                    paddingTop: isTight ? 0 : '5px',
                    color: isConflict
                      ? PRINT_PALETTE.vermilion
                      : isLocked
                        ? PRINT_PALETTE.cobalt
                        : PUZZLE_CSS_TOKENS.ink,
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

      {/* Engraved Open-Paper 1–26 Cipher Legend Ribbon (visible on Portrait, Landscape, & Desktop!) */}
      <div
        aria-label="Cipher number legend"
        style={
          isLandscape
            ? {
                width: '132px',
                maxHeight: '100%',
                overflowY: 'auto',
                paddingLeft: '6px',
                borderLeftWidth: '2px',
                borderLeftStyle: 'double',
                borderLeftColor: PUZZLE_CSS_TOKENS.ink,
                display: 'grid',
                gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                gap: '3px',
                alignContent: 'center',
                flexShrink: 0,
              }
            : {
                width: '100%',
                maxWidth: `${Math.max(352, gridOuterW + 32)}px`,
                paddingTop: isTight ? '3px' : '4px',
                borderTopWidth: '2px',
                borderTopStyle: 'double',
                borderTopColor: PUZZLE_CSS_TOKENS.ink,
                display: 'grid',
                gridTemplateColumns: `repeat(${Math.min(9, Math.max(6, Math.ceil(presentCodes.length / 2)))}, minmax(0, 1fr))`,
                gap: isTight ? '3px' : '4px',
              }
        }
      >
          {presentCodes.map((code) => {
            const letter = state.assignments[code] ?? '';
            const isLocked = state.lockedCodes.includes(code);
            const isSelected = !isSolvedNow && state.activeCode === code;
            const isConflict = letter !== '' && dupes.has(letter);
            return (
              <button
                key={code}
                type="button"
                onClick={() => {
                  if (isSolvedNow) return;
                  onPlayFoley('ui_click');
                  persistState(selectCodewordCode(stateRef.current, activePuzzleRef.current, code));
                }}
                style={{
                  width: '100%',
                  minWidth: 0,
                  minHeight: isTight ? '34px' : '44px',
                  padding: isTight ? '1px 2px' : '2px 2px',
                  borderTopWidth: '0px',
                  borderLeftWidth: '0px',
                  borderRightWidth: '0px',
                  borderBottomWidth: isSelected ? '2.5px' : '1px',
                  borderStyle: 'solid',
                  borderTopColor: 'transparent',
                  borderLeftColor: 'transparent',
                  borderRightColor: 'transparent',
                  borderBottomColor: isConflict
                    ? PRINT_PALETTE.vermilion
                    : isSelected
                      ? PRINT_PALETTE.cobalt
                      : PUZZLE_CSS_TOKENS.paperRule,
                  backgroundColor: isSelected
                    ? '#DCE9F7'
                    : isConflict
                      ? '#FDECE9'
                      : 'transparent',
                  display: 'inline-flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  lineHeight: isTight ? 1.05 : 1.1,
                  cursor: isSolvedNow ? 'default' : 'pointer',
                }}
              >
                <span
                  style={{
                    fontSize: '12px',
                    fontWeight: 700,
                    fontVariantNumeric: 'tabular-nums',
                    color: PUZZLE_CSS_TOKENS.graphite,
                  }}
                >
                  {code}
                </span>
                <span
                  style={{
                    fontSize: '12px',
                    fontWeight: 800,
                    color: isConflict
                      ? PRINT_PALETTE.vermilion
                      : isLocked
                        ? PRINT_PALETTE.cobalt
                        : letter
                          ? PUZZLE_CSS_TOKENS.ink
                          : PUZZLE_CSS_TOKENS.graphite,
                  }}
                >
                  {letter || '·'}
                </span>
              </button>
            );
          })}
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
              data-codeword-next="true"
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
                ? `Next Codeword (#${replayIndex + 2}/${replayPool.length}) →`
                : `Replay #1/${replayPool.length} →`}
            </button>
          )}
        </div>
      )}
    </div>
  );
};
