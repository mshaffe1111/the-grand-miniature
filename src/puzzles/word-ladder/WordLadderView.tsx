import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PUZZLE_CSS_TOKENS } from '../shared/puzzleThemeVars';
import { useStaleSolvedSelfHeal } from '../shared/useStaleSolvedSelfHeal';
import {
  PRINT_PALETTE,
  PRINT_TYPOGRAPHY,
  type PuzzlePageProps,
  type WordLadderData,
} from '../../contracts';
import { getWordLadderSolvedLine, getWordLadderWitLine } from '../shared/livingWorldWit';
import { getVol2WordLadderReplayPool } from '../shared/vol2ReplayBank';
import {
  guardSavedStateForBoard,
  isSavedBoardPendingLazy,
  resolveSavedBoardIndex,
  sanitizeBoardTitle,
  withBoardSaveStamp,
} from '../shared/saveHygiene';
import { notifyBoardSolved, useBoardSessionBridge } from '../shared/boardSessionBridge';
import {
  getCachedLazyWordLadders,
  isCampaignPuzzleId,
  loadLazyWordLadders,
  useLazyReplayExtras,
} from '../content/lazyReplayLoader';
import {
  appendWordLadderChar,
  applyWordLadderHint,
  backspaceWordLadder,
  computeWordLadderProgressPercent,
  createInitialWordLadderState,
  findChangedLetterIndex,
  getEditableRungs,
  getPreviousRungWord,
  getWordLength,
  hydrateWordLadderState,
  isWordLadderSolved,
  redoWordLadder,
  submitWordLadderRung,
  undoWordLadder,
  type WordLadderState,
} from './engine';

export const WordLadderView: React.FC<PuzzlePageProps<WordLadderData, WordLadderState>> = ({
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
  const baseReplayPool = useMemo(() => getVol2WordLadderReplayPool(puzzle), [puzzle]);
  const { extras: wave5Ladders, loading: lazyLoading } = useLazyReplayExtras(
    isCampaignPuzzleId(puzzle.id),
    () => getCachedLazyWordLadders(baseReplayPool[0]?.allowedWords ?? puzzle.allowedWords),
    () => loadLazyWordLadders(baseReplayPool[0]?.allowedWords ?? puzzle.allowedWords),
    `ladder-lazy:${puzzle.id}`,
  );
  const replayPool = useMemo(() => {
    if (wave5Ladders.length === 0) return baseReplayPool;
    const seen = new Set(baseReplayPool.map((b) => b.id));
    return [...baseReplayPool, ...wave5Ladders.filter((b) => !seen.has(b.id))];
  }, [baseReplayPool, wave5Ladders]);
  const [replayIndex, setReplayIndex] = useState<number>(() =>
    resolveSavedBoardIndex(
      replayPool,
      savedState as (WordLadderState & { replayIndex?: number; boardId?: string }) | null,
    ),
  );
  const activePuzzle = replayPool[replayIndex] ?? puzzle;

  const [state, setState] = useState<WordLadderState>(() =>
    hydrateWordLadderState(activePuzzle, guardSavedStateForBoard(savedState, activePuzzle.id)),
  );
  const deepLadderHydratedForRef = useRef<string | null>(null);
  useEffect(() => {
    if (lazyLoading || deepLadderHydratedForRef.current === puzzle.id) return;
    deepLadderHydratedForRef.current = puzzle.id;
    const savedIdx = resolveSavedBoardIndex(
      replayPool,
      savedState as (WordLadderState & { replayIndex?: number; boardId?: string }) | null,
    );
    if (savedIdx >= baseReplayPool.length && savedIdx < replayPool.length) {
      const targetBoard = replayPool[savedIdx] ?? puzzle;
      setReplayIndex(savedIdx);
      replayIndexRef.current = savedIdx;
      activePuzzleRef.current = targetBoard;
      const next = hydrateWordLadderState(
        targetBoard,
        guardSavedStateForBoard(savedState, targetBoard.id),
      );
      setState(next);
      stateRef.current = next;
      solvedFiredRef.current = isWordLadderSolved(next, targetBoard);
    }
  }, [baseReplayPool.length, lazyLoading, puzzle, replayPool, savedState]);
  const [shaking, setShaking] = useState(false);
  const [toastText, setToastText] = useState('');

  const stateRef = useRef(state);
  stateRef.current = state;
  const activePuzzleRef = useRef(activePuzzle);
  activePuzzleRef.current = activePuzzle;
  const replayIndexRef = useRef(replayIndex);
  replayIndexRef.current = replayIndex;
  const solvedFiredRef = useRef(isWordLadderSolved(state, activePuzzle));
  const startedAtRef = useRef(Date.now());
  const prevSavedStateRef = useRef<WordLadderState | null | undefined>(savedState);

  const hydratedPuzzleIdRef = useRef<string>(puzzle.id);
  useEffect(() => {
    if (hydratedPuzzleIdRef.current === puzzle.id) return;
    hydratedPuzzleIdRef.current = puzzle.id;
    const clampedIdx = resolveSavedBoardIndex(
      replayPool,
      savedState as (WordLadderState & { replayIndex?: number; boardId?: string }) | null,
    );
    const targetBoard = replayPool[clampedIdx] ?? puzzle;
    setReplayIndex(clampedIdx);
    replayIndexRef.current = clampedIdx;
    activePuzzleRef.current = targetBoard;
    const next = hydrateWordLadderState(
      targetBoard,
      guardSavedStateForBoard(savedState, targetBoard.id),
    );
    setState(next);
    stateRef.current = next;
    setShaking(false);
    setToastText('');
    solvedFiredRef.current = isWordLadderSolved(next, targetBoard);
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
      stateRef.current.solvedRungs.length > 0 ||
      stateRef.current.currentInput.length > 0 ||
      isWordLadderSolved(stateRef.current, puz) ||
      solvedFiredRef.current ||
      replayIndexRef.current > 0;
    if (prevSaved != null && savedState == null && hasProgress) {
      solvedFiredRef.current = false;
      setShaking(false);
      setToastText('');
      startedAtRef.current = Date.now();
      const curIdx = Math.min(Math.max(0, replayIndexRef.current), Math.max(0, replayPool.length - 1));
      const curBoard = replayPool[curIdx] ?? activePuzzleRef.current ?? puzzle;
      setReplayIndex(curIdx);
      replayIndexRef.current = curIdx;
      activePuzzleRef.current = curBoard;
      const fresh = createInitialWordLadderState();
      stateRef.current = fresh;
      setState(fresh);
    }
  }, [puzzle, replayPool, savedState]);

  const editableRungs = useMemo(() => getEditableRungs(activePuzzle), [activePuzzle]);
  const wordLen = getWordLength(activePuzzle);
  const activeIdx = state.solvedRungs.length;
  const isSolvedNow = isWordLadderSolved(state, activePuzzle);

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
      computeWordLadderProgressPercent(stateRef.current, activePuzzleRef.current),
    onStateChange,
    paused: isSavedBoardPendingLazy(
      baseReplayPool,
      savedState as (WordLadderState & { replayIndex?: number; boardId?: string }) | null,
      lazyLoading,
    ),
  });
  const activeRung = !isSolvedNow ? editableRungs[activeIdx] ?? null : null;

  const persistState = useCallback(
    (next: WordLadderState, boardOverride?: WordLadderData, idxOverride?: number) => {
      const targetBoard = boardOverride ?? activePuzzleRef.current;
      const targetIdx = idxOverride ?? replayIndexRef.current;
      const envelope = { ...next, replayIndex: targetIdx } as WordLadderState;
      stateRef.current = next;
      setState(next);
      onStateChange(
        withBoardSaveStamp(envelope, targetBoard.id),
        computeWordLadderProgressPercent(next, targetBoard),
      );

      if (isWordLadderSolved(next, targetBoard)) {
        if (!solvedFiredRef.current) {
          solvedFiredRef.current = true;
          onPlayFoley('success_chime');
          notifyBoardSolved(onSolved, {
            puzzleId: puzzle.id,
            boardId: targetBoard.id,
            difficulty: 'easy',
            elapsedMs: Date.now() - startedAtRef.current,
            hintsUsed: next.hintsUsed,
            summaryLine:
              getWordLadderSolvedLine(targetBoard.id) ??
              `Bridged ${targetBoard.startWord.toUpperCase()} → ${targetBoard.endWord.toUpperCase()} in ${getEditableRungs(targetBoard).length} steps!`,
          });
        }
      } else {
        solvedFiredRef.current = false;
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
      setShaking(false);
      setToastText('');
      startedAtRef.current = Date.now();
      setReplayIndex(clampedIdx);
      replayIndexRef.current = clampedIdx;
      activePuzzleRef.current = nextBoard;
      onPlayFoley('page_flip');
      persistState(createInitialWordLadderState(), nextBoard, clampedIdx);
    },
    [onPlayFoley, persistState, puzzle, replayPool],
  );

  const handlePlayBonusBoard = useCallback(() => {
    if (replayPool.length <= 1) return;
    const nextIdx = (replayIndexRef.current + 1) % replayPool.length;
    handleJumpToBoard(nextIdx);
  }, [handleJumpToBoard, replayPool.length]);

  const ladderSummaryItems = useMemo(
    () =>
      replayPool.map((b, idx) => ({
        index: idx,
        id: b.id,
        title:
          sanitizeBoardTitle(b.title) ||
          `${b.startWord.toUpperCase()} → ${b.endWord.toUpperCase()}`,
        solved: idx === replayIndex && isSolvedNow,
      })),
    [isSolvedNow, replayIndex, replayPool],
  );

  useBoardSessionBridge({
    puzzleId: puzzle.id,
    currentIndex: replayIndex,
    items: ladderSummaryItems,
    isCurrentSolved: isSolvedNow,
    lazyLoading,
    onJumpToBoard: handleJumpToBoard,
  });

  // Publish Shell PaperKeyboard spec (ENTER, zero <input> tags!)
  useEffect(() => {
    onKeyboardSpecChange({
      kind: isSolvedNow ? 'none' : 'qwerty',
      primaryActionLabel: 'ENTER',
      primaryActionId: 'ENTER',
    });
  }, [activePuzzle.id, isSolvedNow, onKeyboardSpecChange, replayIndex]);

  useEffect(() => {
    onCapabilitiesChange({
      canUndo: state.undoStack.length > 0,
      canRedo: state.redoStack.length > 0,
      canHint: !isSolvedNow,
      isZoomed: false,
    });
  }, [isSolvedNow, onCapabilitiesChange, state.redoStack.length, state.undoStack.length]);

  // Crisp rung clue in Context Strip (<= 65 chars per contract, zero slicing!)
  useEffect(() => {
    const counter = `${state.solvedRungs.length} / ${editableRungs.length}`;
    const boardTag = '';
    if (isSolvedNow) {
      onContextStripChange({
        label: `LADDER COMPLETE${boardTag}`,
        text:
          getWordLadderSolvedLine(activePuzzle.id) ??
          `${activePuzzle.startWord.toUpperCase()} → ${activePuzzle.endWord.toUpperCase()} linked cleanly!`,
        counter: 'SOLVED',
      });
    } else if (activeRung) {
      onContextStripChange({
        label: `RUNG ${activeIdx + 1}${boardTag}`,
        text: activeRung.clue,
        counter,
      });
    }
  }, [
    activeIdx,
    activePuzzle.endWord,
    activePuzzle.id,
    activePuzzle.startWord,
    activeRung,
    editableRungs.length,
    isSolvedNow,
    onContextStripChange,
    replayIndex,
    replayPool.length,
    state.solvedRungs.length,
  ]);

  const handleSubmit = useCallback(() => {
    const puz = activePuzzleRef.current;
    const { state: next, outcome } = submitWordLadderRung(stateRef.current, puz);
    if (outcome.kind === 'accepted') {
      setToastText('');
      onPlayFoley('reveal_pop', { pitchRate: 1.0 + outcome.rungIndex * 0.06 });
      persistState(next);
      return;
    }

    onPlayFoley('error_thud');
    setShaking(true);
    window.setTimeout(() => setShaking(false), 360);

    if (outcome.kind === 'too-short') {
      setToastText(`Enter a ${getWordLength(puz)}-letter word.`);
    } else if (outcome.kind === 'not-one-letter-change') {
      setToastText(
        getWordLadderWitLine(puz.id, 'twoLetterDiff') ??
          `Change exactly 1 letter from ${outcome.prevWord}.`,
      );
    } else if (outcome.kind === 'invalid-word') {
      setToastText(getWordLadderWitLine(puz.id, 'notAWord') ?? 'Not in word list.');
    } else {
      setToastText("Valid step, but doesn't match this rung's clue.");
    }
    window.setTimeout(() => setToastText(''), 1900);
  }, [onPlayFoley, persistState]);

  useEffect(() => {
    return keyboardChannel.subscribe((ev) => {
      const puz = activePuzzleRef.current;
      if (isWordLadderSolved(stateRef.current, puz)) return;
      if (ev.type === 'char') {
        const next = appendWordLadderChar(stateRef.current, puz, ev.value);
        if (next !== stateRef.current) {
          onPlayFoley('key_tap');
          persistState(next);
        }
      } else if (ev.type === 'backspace') {
        const next = backspaceWordLadder(stateRef.current, ev.clearWord);
        if (next !== stateRef.current) {
          onPlayFoley('key_backspace');
          persistState(next);
        }
      } else if (ev.type === 'action' && ev.id === 'ENTER') {
        handleSubmit();
      }
    });
  }, [handleSubmit, keyboardChannel, onPlayFoley, persistState]);

  // Desktop PC keyboard fallback (respects e.defaultPrevented so zero double-entry inside BookShell!)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
      const puz = activePuzzleRef.current;
      if (isWordLadderSolved(stateRef.current, puz)) return;
      if (/^[a-zA-Z]$/.test(e.key)) {
        e.preventDefault();
        const next = appendWordLadderChar(stateRef.current, puz, e.key);
        if (next !== stateRef.current) {
          onPlayFoley('key_tap');
          persistState(next);
        }
      } else if (e.key === 'Backspace' || e.key === 'Delete') {
        e.preventDefault();
        const next = backspaceWordLadder(stateRef.current, false);
        if (next !== stateRef.current) {
          onPlayFoley('key_backspace');
          persistState(next);
        }
      } else if (e.key === 'Enter') {
        e.preventDefault();
        handleSubmit();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleSubmit, onPlayFoley, persistState]);

  useEffect(() => {
    registerHandle({
      requestHint() {
        const puz = activePuzzleRef.current;
        if (isWordLadderSolved(stateRef.current, puz)) return;
        const { state: next, message } = applyWordLadderHint(stateRef.current, puz);
        if (message) {
          onPlayFoley('hint_rustle');
          setToastText(message);
          window.setTimeout(() => setToastText(''), 2200);
          persistState(next);
        }
      },
      undo() {
        const next = undoWordLadder(stateRef.current);
        if (next !== stateRef.current) {
          onPlayFoley('pencil_tap');
          persistState(next);
        }
      },
      redo() {
        const next = redoWordLadder(stateRef.current);
        if (next !== stateRef.current) {
          onPlayFoley('pencil_tap');
          persistState(next);
        }
      },
      reset() {
        solvedFiredRef.current = false;
        setShaking(false);
        setToastText('');
        startedAtRef.current = Date.now();
        onPlayFoley('page_flip');
        persistState(createInitialWordLadderState(), activePuzzleRef.current, replayIndexRef.current);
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
  const totalRows = editableRungs.length + 2; // startWord + editable + endWord
  const tileGapPx = isTight || isLandscape ? 5 : 7;
  const rowGapsTotal = Math.max(0, totalRows - 1) * tileGapPx;
  const tileH = isLandscape
    ? Math.max(32, Math.min(44, Math.floor((290 - rowGapsTotal) / totalRows)))
    : isTight
      ? Math.max(32, Math.min(48, Math.floor((286 - rowGapsTotal) / totalRows)))
      : isDesktop
        ? Math.max(40, Math.min(64, Math.floor((490 - rowGapsTotal) / totalRows)))
        : Math.max(40, Math.min(62, Math.floor((416 - rowGapsTotal) / totalRows)));
  const maxTileW = isLandscape
    ? Math.floor(296 / Math.max(1, wordLen))
    : isTight
      ? Math.floor(264 / Math.max(1, wordLen))
      : isDesktop
        ? Math.floor(316 / Math.max(1, wordLen))
        : Math.floor(292 / Math.max(1, wordLen));
  const tileW = Math.max(40, Math.min(maxTileW, tileH + 4));
  const tileGap = `${tileGapPx}px`;
  const tileFontPx = Math.max(18, Math.round(tileH * 0.54));

  const prevWordForActive = getPreviousRungWord(state, activePuzzle);
  const endChangedIdx = isSolvedNow
    ? findChangedLetterIndex(
        state.solvedRungs[state.solvedRungs.length - 1] ?? activePuzzle.startWord,
        activePuzzle.endWord,
      )
    : null;

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: isTight || isLandscape ? '5px' : '7px',
        width: '100%',
        height: '100%',
        padding: isTight ? '4px 8px' : '8px 12px',
        boxSizing: 'border-box',
        backgroundColor: PUZZLE_CSS_TOKENS.paper,
        color: PUZZLE_CSS_TOKENS.ink,
        fontFamily: PRINT_TYPOGRAPHY.uiFamily,
        userSelect: 'none',
        overflow: 'hidden',
      }}
    >
      <style>{`
        @keyframes fb-wl-shake {
          0%, 100% { transform: translateX(0); }
          25% { transform: translateX(-7px); }
          50% { transform: translateX(7px); }
          75% { transform: translateX(-5px); }
        }
      `}</style>

      {/* Reserved 24px Editorial Rule Toast Lane (Zero layout shift, zero bubble!) */}
      <div
        aria-live="polite"
        style={{
          height: '24px',
          minHeight: '24px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {toastText && (
          <div
            style={{
              padding: '0 8px',
              borderBottomWidth: '2px',
              borderBottomStyle: 'solid',
              borderBottomColor: PRINT_PALETTE.vermilion,
              color: PRINT_PALETTE.vermilion,
              fontSize: '12px',
              fontWeight: 700,
            }}
          >
            {toastText}
          </div>
        )}
      </div>

      {/* Sculpted Collector's Dark-Walnut & Burnished-Brass Word-Ladder Case */}
      <div
        data-bezel="walnut-brass"
        style={{
          padding: isTight || isLandscape ? '5px 7px' : '8px 10px',
          background: 'linear-gradient(155deg, #3D2B1F 0%, #2A1D15 55%, #37261A 100%)',
          borderWidth: isTight || isLandscape ? '1.5px' : '2px',
          borderStyle: 'solid',
          borderColor: '#C9A045',
          boxShadow:
            'inset 0 1px 0 rgba(255, 240, 198, 0.26), 0 0 0 1.5px #735318, 0 7px 18px rgba(28, 27, 25, 0.2)',
        }}
      >
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: tileGap,
          padding: isTight || isLandscape ? '6px 8px' : '10px 12px',
          backgroundColor: '#FAF6EC',
          borderWidth: '1px',
          borderStyle: 'solid',
          borderColor: '#9B7426',
        }}
      >
        {/* Top Locked Anchor: startWord */}
        <div style={{ display: 'flex', gap: tileGap }} aria-label={`Start word ${activePuzzle.startWord}`}>
          {activePuzzle.startWord
            .toUpperCase()
            .split('')
            .map((ch, idx) => (
              <div
                key={`start-${idx}`}
                data-word-ladder-tile="true"
                style={{
                  width: `${tileW}px`,
                  height: `${tileH}px`,
                  borderRadius: '2px',
                  backgroundColor: '#253240',
                  color: PRINT_PALETTE.inkOnAccent,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: `${tileFontPx}px`,
                  fontWeight: 800,
                }}
              >
                {ch}
              </div>
            ))}
        </div>

        {/* Intermediate Editable Rungs */}
        {editableRungs.map((rung, rIdx) => {
          const isSolvedRung = rIdx < state.solvedRungs.length;
          const isCurrent = !isSolvedNow && rIdx === activeIdx;
          const prevWord =
            rIdx === 0
              ? activePuzzle.startWord.toUpperCase()
              : state.solvedRungs[rIdx - 1] ?? activePuzzle.startWord.toUpperCase();
          const solvedWord = isSolvedRung ? state.solvedRungs[rIdx] : '';
          const changedIdx = isSolvedRung ? findChangedLetterIndex(prevWord, solvedWord) : null;

          return (
            <div
              key={`rung-${rIdx}-${rung.word}`}
              style={{
                display: 'flex',
                gap: tileGap,
                animation: isCurrent && shaking ? 'fb-wl-shake 340ms ease-in-out' : 'none',
              }}
            >
              {Array.from({ length: wordLen }, (_, cIdx) => {
                const char = isSolvedRung
                  ? solvedWord[cIdx]
                  : isCurrent
                    ? state.currentInput[cIdx] ?? state.hintedPositions[cIdx] ?? ''
                    : '';
                const isGhostHint =
                  isCurrent && !state.currentInput[cIdx] && Boolean(state.hintedPositions[cIdx]);
                const isChangedTile = isSolvedRung && changedIdx === cIdx;
                const isLiveMutation =
                  isCurrent &&
                  Boolean(state.currentInput[cIdx]) &&
                  state.currentInput[cIdx] !== prevWordForActive[cIdx];

                const bg = isChangedTile
                  ? '#F8DF9C' // Cobalt ink on Warm Gold marks exact 1-letter rung mutation!
                  : isSolvedRung
                    ? '#E2EFE7'
                    : isCurrent && shaking
                      ? '#FDECE9'
                      : isLiveMutation
                        ? '#DCE9F7'
                        : isCurrent
                          ? PUZZLE_CSS_TOKENS.paper
                          : PUZZLE_CSS_TOKENS.paperWarm;

                return (
                  <div
                    key={cIdx}
                    data-word-ladder-tile="true"
                    style={{
                      width: `${tileW}px`,
                      height: `${tileH}px`,
                      boxSizing: 'border-box',
                      borderRadius: '2px',
                      borderWidth: isCurrent || isChangedTile ? '2px' : '1.5px',
                      borderStyle: isGhostHint ? 'dashed' : 'solid',
                      borderColor: isChangedTile
                        ? PRINT_PALETTE.cobalt
                        : isCurrent && shaking
                          ? PRINT_PALETTE.vermilion
                          : isCurrent
                            ? PRINT_PALETTE.cobalt
                            : isSolvedRung
                              ? PRINT_PALETTE.pressGreen
                              : PUZZLE_CSS_TOKENS.paperRule,
                      backgroundColor: bg,
                      color: isChangedTile || isGhostHint || isLiveMutation
                        ? PRINT_PALETTE.cobalt
                        : isSolvedRung
                          ? PRINT_PALETTE.pressGreen
                          : PUZZLE_CSS_TOKENS.ink,
                      opacity: isGhostHint ? 0.72 : 1,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: `${tileFontPx}px`,
                      fontWeight: 800,
                    }}
                  >
                    {char}
                  </div>
                );
              })}
            </div>
          );
        })}

        {/* Bottom Locked Goal: endWord */}
        <div style={{ display: 'flex', gap: tileGap }} aria-label={`Target word ${activePuzzle.endWord}`}>
          {activePuzzle.endWord
            .toUpperCase()
            .split('')
            .map((ch, idx) => {
              const isFinalMutation = endChangedIdx === idx;
              return (
                <div
                  key={`end-${idx}`}
                  data-word-ladder-tile="true"
                  style={{
                    width: `${tileW}px`,
                    height: `${tileH}px`,
                    borderRadius: '2px',
                    borderWidth: isFinalMutation ? '2px' : '1.5px',
                    borderStyle: 'solid',
                    borderColor: isFinalMutation ? '#E0A128' : PRINT_PALETTE.pressGreen,
                    backgroundColor: PRINT_PALETTE.pressGreen,
                    color: PRINT_PALETTE.inkOnAccent,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: `${tileFontPx}px`,
                    fontWeight: 800,
                  }}
                >
                  {ch}
                </div>
              );
            })}
        </div>
      </div>
      </div>

      {isSolvedNow && replayPool.length > 1 && (
        <button
          type="button"
          data-word-ladder-next="true"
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
            ? `Next Ladder (#${replayIndex + 2}/${replayPool.length}) →`
            : `Replay #1/${replayPool.length} →`}
        </button>
      )}
    </div>
  );
};
