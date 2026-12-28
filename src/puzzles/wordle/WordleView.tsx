import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PUZZLE_CSS_TOKENS } from '../shared/puzzleThemeVars';
import {
  PRINT_PALETTE,
  PRINT_TYPOGRAPHY,
  type PuzzlePageProps,
  type WordleData,
} from '../../contracts';
import { getWordleLossWit, getWordleRankReaction } from '../shared/livingWorldWit';
import { useStaleSolvedSelfHeal } from '../shared/useStaleSolvedSelfHeal';
import { getWordleReplayData } from '../shared/vol1ReplayBank';
import {
  guardSavedStateForBoard,
  resolveSavedEntryIndex,
  withBoardSaveStamp,
} from '../shared/saveHygiene';
import { notifyBoardSolved, useBoardSessionBridge } from '../shared/boardSessionBridge';
import {
  getCachedLazyWordleEntries,
  isCampaignPuzzleId,
  loadLazyWordleEntries,
  useLazyReplayExtras,
} from '../content/lazyReplayLoader';
import {
  appendWordleChar,
  applyWordleHint,
  backspaceWordle,
  computeWordleKeyboardStates,
  computeWordleProgress,
  createInitialWordleState,
  getActiveWordleEntry,
  getWordleTileAccessibility,
  hydrateWordleState,
  submitWordleGuess,
  type WordleState,
  type WordleTileEval,
} from './engine';

// [P1-MAJOR-P05-KEYDROP]: Snappy ~450ms stagger flip so fast adult typists never feel sluggish!
const FLIP_STAGGER_MS = 95;
const FLIP_DURATION_MS = 260;

const TILE_COLORS: Record<WordleTileEval, { bg: string; fg: string; border: string }> = {
  correct: {
    bg: PRINT_PALETTE.pressGreen, // #266541 rich press emerald
    fg: PRINT_PALETTE.inkOnAccent, // #FAF7F0
    border: '#1B4B30',
  },
  present: {
    bg: '#E0A128', // Warm lively ochre (7.5:1 contrast with #1C1B19 ink!)
    fg: PUZZLE_CSS_TOKENS.ink, // #1C1B19
    border: '#B57F18',
  },
  absent: {
    bg: PUZZLE_CSS_TOKENS.graphite, // #4A4E54
    fg: PRINT_PALETTE.inkOnAccent, // #FAF7F0
    border: '#373B40',
  },
};

export const WordleView: React.FC<PuzzlePageProps<WordleData, WordleState>> = ({
  puzzle: rawPuzzle,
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
  const basePuzzle = useMemo(() => getWordleReplayData(rawPuzzle), [rawPuzzle]);
  const { extras: wave5WordleEntries, loading: lazyLoading } = useLazyReplayExtras(
    isCampaignPuzzleId(rawPuzzle.id),
    () => getCachedLazyWordleEntries(),
    () => loadLazyWordleEntries(),
    `wordle-lazy:${rawPuzzle.id}`,
  );
  const puzzle = useMemo(() => {
    if (wave5WordleEntries.length === 0) return basePuzzle;
    const seen = new Set(basePuzzle.entries.map((e) => e.word.toUpperCase()));
    const allowed = new Set(basePuzzle.allowedGuesses.map((w) => w.toUpperCase()));
    const extras = wave5WordleEntries.filter((e) => {
      const up = e.word.toUpperCase();
      allowed.add(up);
      if (up.length !== basePuzzle.wordLength || seen.has(up)) return false;
      seen.add(up);
      return true;
    });
    if (extras.length === 0) return basePuzzle;
    return {
      ...basePuzzle,
      entries: [...basePuzzle.entries, ...extras],
      allowedGuesses: Array.from(allowed),
    };
  }, [basePuzzle, wave5WordleEntries]);
  const wordleEntryBoardId = useCallback(
    (entryIdx: number) => `${puzzle.id}:${getActiveWordleEntry(puzzle, entryIdx).word.toUpperCase()}`,
    [puzzle],
  );
  const hydrateGuardedWordle = useCallback(
    (saved: WordleState | null | undefined): WordleState => {
      const typed = saved as (WordleState & { boardId?: string }) | null | undefined;
      const idx = resolveSavedEntryIndex(
        puzzle.entries,
        (e) => `${puzzle.id}:${e.word.toUpperCase()}`,
        typed,
        typed?.entryIndex ?? 0,
      );
      const targetBoardId = `${puzzle.id}:${getActiveWordleEntry(puzzle, idx).word.toUpperCase()}`;
      const guarded = guardSavedStateForBoard(saved, targetBoardId);
      return hydrateWordleState(puzzle, guarded ? { ...guarded, entryIndex: idx } : null);
    },
    [puzzle],
  );
  const [state, setState] = useState<WordleState>(() => hydrateGuardedWordle(savedState));
  const deepWordleHydratedForRef = useRef<string | null>(null);
  useEffect(() => {
    if (lazyLoading || deepWordleHydratedForRef.current === puzzle.id) return;
    deepWordleHydratedForRef.current = puzzle.id;
    const typed = savedState as (WordleState & { boardId?: string }) | null | undefined;
    const savedIdx = resolveSavedEntryIndex(
      puzzle.entries,
      (e) => `${puzzle.id}:${e.word.toUpperCase()}`,
      typed,
      typed?.entryIndex ?? 0,
    );
    if (savedIdx >= basePuzzle.entries.length && savedIdx < puzzle.entries.length) {
      const next = hydrateGuardedWordle(savedState);
      setState(next);
      stateRef.current = next;
      setRevealedRowCount(next.guesses.length);
      solvedFiredRef.current = next.status === 'won';
    }
  }, [basePuzzle.entries.length, hydrateGuardedWordle, lazyLoading, puzzle, savedState]);
  // Tracks how many rows have fully finished flipping so keyboard keyStates update strictly AFTER tile #5!
  const [revealedRowCount, setRevealedRowCount] = useState<number>(() => state.guesses.length);
  // Tracks per-tile flip midpoints for the currently flipping row
  const [flippingRow, setFlippingRow] = useState<number | null>(null);
  const [flippedTileCount, setFlippedTileCount] = useState<number>(0);
  const [shakingRow, setShakingRow] = useState<number | null>(null);
  const [popTileKey, setPopTileKey] = useState<string | null>(null);
  const [toastText, setToastText] = useState<string>('');
  const [winningBounceRow, setWinningBounceRow] = useState<number | null>(null);
  const [shellSyncTick, setShellSyncTick] = useState(0);
  const [stageBox, setStageBox] = useState<{ width: number; height: number }>({
    width: 366,
    height: 430,
  });

  const containerRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;
  const flippingRef = useRef(false);
  const solvedFiredRef = useRef(state.status === 'won');
  const startedAtRef = useRef(Date.now());
  const prevSavedStateRef = useRef<WordleState | null | undefined>(savedState);
  const timersRef = useRef<number[]>([]);

  const clearAllTimers = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  }, []);

  const schedule = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  useEffect(() => () => clearAllTimers(), [clearAllTimers]);

  // Re-assert shell bindings 1 tick after mount so cached page revisits survive parent effect reset
  useEffect(() => {
    const id = window.setTimeout(() => setShellSyncTick((t) => t + 1), 0);
    return () => window.clearTimeout(id);
  }, [puzzle.id]);

  // Measure available stage so the 6x5 Walnut & Brass Letterpress Tray fills portrait & desktop generously!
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
    window.addEventListener('resize', measure);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener('resize', measure);
    };
  }, []);

  // Re-hydrate when switching puzzles
  const hydratedPuzzleIdRef = useRef<string>(puzzle.id);
  useEffect(() => {
    if (hydratedPuzzleIdRef.current === puzzle.id) return;
    hydratedPuzzleIdRef.current = puzzle.id;
    clearAllTimers();
    const next = hydrateGuardedWordle(savedState);
    setState(next);
    stateRef.current = next;
    setRevealedRowCount(next.guesses.length);
    setFlippingRow(null);
    setFlippedTileCount(0);
    flippingRef.current = false;
    setShakingRow(null);
    setPopTileKey(null);
    setWinningBounceRow(null);
    setToastText('');
    solvedFiredRef.current = next.status === 'won';
    startedAtRef.current = Date.now();
    prevSavedStateRef.current = savedState;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [puzzle.id]);

  const activeEntry = useMemo(
    () => getActiveWordleEntry(puzzle, state.entryIndex),
    [puzzle, state.entryIndex],
  );

  const isFinished = state.status !== 'playing' && flippingRow === null;

  const savedWordleBoardId = (savedState as (WordleState & { boardId?: string }) | null)?.boardId;
  useStaleSolvedSelfHeal({
    externalSolved,
    isSolvedNow: state.status === 'won',
    healKey: `${puzzle.id}:${state.entryIndex}`,
    getEnvelope: () =>
      withBoardSaveStamp(stateRef.current, wordleEntryBoardId(stateRef.current.entryIndex)),
    getProgressPercent: () => computeWordleProgress(stateRef.current, puzzle),
    onStateChange,
    paused:
      lazyLoading &&
      ((savedState?.entryIndex ?? 0) >= basePuzzle.entries.length ||
        Boolean(
          savedWordleBoardId &&
            !basePuzzle.entries.some(
              (e) => `${puzzle.id}:${e.word.toUpperCase()}` === savedWordleBoardId,
            ),
        )),
  });

  const showToast = useCallback(
    (msg: string, durationMs = 1500) => {
      setToastText(msg);
      schedule(() => {
        setToastText((cur) => (cur === msg ? '' : cur));
      }, durationMs);
    },
    [schedule],
  );

  const persistState = useCallback(
    (next: WordleState) => {
      stateRef.current = next;
      setState(next);
      onStateChange(
        withBoardSaveStamp(next, wordleEntryBoardId(next.entryIndex)),
        computeWordleProgress(next, puzzle),
      );
    },
    [onStateChange, puzzle, wordleEntryBoardId],
  );

  // Unified clean board reset for Clear Page (EXT-02), Try Again, and Play Another Word (EXT-03)
  const resetBoard = useCallback(
    (nextEntryIndex: number, emitPersist = true) => {
      clearAllTimers();
      flippingRef.current = false;
      solvedFiredRef.current = false;
      setFlippingRow(null);
      setFlippedTileCount(0);
      setShakingRow(null);
      setPopTileKey(null);
      setWinningBounceRow(null);
      setToastText('');
      setRevealedRowCount(0);
      startedAtRef.current = Date.now();

      const fresh = createInitialWordleState(nextEntryIndex);
      stateRef.current = fresh;
      setState(fresh);

      // Immediately restore Shell PaperKeyboard, Hint capability, and idle prompt
      onKeyboardSpecChange({
        kind: 'qwerty',
        primaryActionLabel: 'ENTER',
        primaryActionId: 'ENTER',
        keyStates: {},
      });
      onCapabilitiesChange({
        canUndo: false,
        canRedo: false,
        canHint: true,
        isZoomed: false,
      });
      onContextStripChange({
        label: 'WORDLE',
        text: `Guess the ${puzzle.wordLength}-letter word in ${puzzle.maxGuesses} tries.`,
        counter: `0 / ${puzzle.maxGuesses}`,
      });
      if (emitPersist) {
        onStateChange(withBoardSaveStamp(fresh, wordleEntryBoardId(fresh.entryIndex)), 0);
      }
      setShellSyncTick((t) => t + 1);
    },
    [
      clearAllTimers,
      onCapabilitiesChange,
      onContextStripChange,
      onKeyboardSpecChange,
      onStateChange,
      puzzle.maxGuesses,
      puzzle.wordLength,
      wordleEntryBoardId,
    ],
  );

  // Guard against external Shell Clear Page deleting savedState directly
  useEffect(() => {
    const prevSaved = prevSavedStateRef.current;
    prevSavedStateRef.current = savedState;
    const hasBoardContent =
      stateRef.current.guesses.length > 0 ||
      stateRef.current.currentInput.length > 0 ||
      stateRef.current.status !== 'playing';
    if (prevSaved != null && savedState == null && !externalSolved && hasBoardContent) {
      resetBoard(stateRef.current.entryIndex, false);
    }
  }, [externalSolved, resetBoard, savedState]);

  const keyStates = useMemo(
    () => computeWordleKeyboardStates(state, revealedRowCount),
    [revealedRowCount, state],
  );

  // Publish Shell QWERTY spec (keyStates update strictly after tile #5 flips!)
  useEffect(() => {
    onKeyboardSpecChange({
      kind: isFinished ? 'none' : 'qwerty',
      primaryActionLabel: 'ENTER',
      primaryActionId: 'ENTER',
      keyStates,
    });
  }, [isFinished, keyStates, onKeyboardSpecChange, shellSyncTick, state.entryIndex]);

  // Publish Shell capabilities
  useEffect(() => {
    onCapabilitiesChange({
      canUndo: false,
      canRedo: false,
      canHint: state.status === 'playing' && flippingRow === null,
      isZoomed: false,
    });
  }, [flippingRow, onCapabilitiesChange, shellSyncTick, state.status]);

  // Publish Shell contextStrip (EXT-04: never duplicate definition in both top strip & bottom reveal card!)
  useEffect(() => {
    const guessCounter = `${Math.min(revealedRowCount, puzzle.maxGuesses)} / ${puzzle.maxGuesses}`;
    if (isFinished) {
      if (state.status === 'won') {
        const tries = state.guesses.length;
        const witReaction = getWordleRankReaction(puzzle.id, tries);
        onContextStripChange({
          label: witReaction ? witReaction.rankTitle.toUpperCase() : 'SOLVED',
          text:
            witReaction?.line ??
            `Found "${activeEntry.word.toUpperCase()}" in ${tries} ${tries === 1 ? 'try' : 'tries'}!`,
          counter: guessCounter,
        });
      } else {
        onContextStripChange({
          label: 'OUT OF TRIES',
          text:
            getWordleLossWit(puzzle.id) ??
            'Out of presses — the secret word stays locked! Try again fresh.',
          counter: guessCounter,
        });
      }
    } else {
      onContextStripChange({
        label: 'WORDLE',
        text: `Guess the ${puzzle.wordLength}-letter word in ${puzzle.maxGuesses} tries.`,
        counter: guessCounter,
      });
    }
  }, [
    activeEntry,
    isFinished,
    onContextStripChange,
    puzzle.id,
    puzzle.maxGuesses,
    puzzle.wordLength,
    revealedRowCount,
    shellSyncTick,
    state.guesses.length,
    state.status,
  ]);

  const handleSubmit = useCallback(() => {
    if (flippingRef.current) return;
    const cur = stateRef.current;
    if (cur.status !== 'playing') return;

    const { state: next, outcome } = submitWordleGuess(cur, puzzle);
    if (outcome.kind === 'too-short') {
      onPlayFoley('error_thud');
      setShakingRow(cur.guesses.length);
      showToast(`Need ${puzzle.wordLength} letters`);
      schedule(() => setShakingRow(null), 360);
      return;
    }
    if (outcome.kind === 'invalid-word') {
      onPlayFoley('error_thud');
      setShakingRow(cur.guesses.length);
      showToast('Not in word list');
      schedule(() => setShakingRow(null), 360);
      return;
    }

    // Valid guess -> begin staggered 220ms tile flip reveal!
    flippingRef.current = true;
    setFlippingRow(outcome.rowIndex);
    setFlippedTileCount(0);
    persistState(next);

    let greensSoFar = 0;
    for (let i = 0; i < puzzle.wordLength; i++) {
      const tileEval = outcome.evaluation[i];
      const midpointMs = i * FLIP_STAGGER_MS + Math.round(FLIP_DURATION_MS / 2);
      schedule(() => {
        setFlippedTileCount(i + 1);
        if (tileEval === 'correct') {
          greensSoFar++;
          onPlayFoley('reveal_pop', { pitchRate: 1.0 + greensSoFar * 0.08 });
        } else if (tileEval === 'present') {
          onPlayFoley('reveal_pop', { pitchRate: 0.96 });
        } else {
          onPlayFoley('key_tap', { pitchRate: 0.85, volume: 0.7 });
        }
      }, midpointMs);
    }

    // Strictly AFTER tile #5 completes its flip -> sync keyboard colors & trigger win/loss payoff!
    const totalFlipMs = (puzzle.wordLength - 1) * FLIP_STAGGER_MS + FLIP_DURATION_MS + 30;
    schedule(() => {
      flippingRef.current = false;
      setFlippingRow(null);
      setRevealedRowCount(next.guesses.length);

      if (outcome.status === 'won') {
        setWinningBounceRow(outcome.rowIndex);
        const witReaction = getWordleRankReaction(puzzle.id, next.guesses.length);
        const praise =
          witReaction?.rankTitle ??
          (next.guesses.length === 1
            ? 'Genius!'
            : next.guesses.length <= 3
              ? 'Splendid!'
              : next.guesses.length <= 5
                ? 'Crisply solved!'
                : 'Phew!');
        showToast(praise, 2400);
        onPlayFoley('success_chime');

        if (!solvedFiredRef.current) {
          solvedFiredRef.current = true;
          notifyBoardSolved(onSolved, {
            puzzleId: puzzle.id,
            boardId: `${puzzle.id}:${activeEntry.word.toUpperCase()}`,
            difficulty: 'medium',
            elapsedMs: Date.now() - startedAtRef.current,
            hintsUsed: next.hintsUsed,
            summaryLine: `${activeEntry.word.toUpperCase()} — ${activeEntry.definition}`,
          });
        }
      } else if (outcome.status === 'lost') {
        onPlayFoley('error_thud');
        showToast('Secret locked — try again fresh!', 2400);
      }
    }, totalFlipMs);
  }, [activeEntry, onPlayFoley, onSolved, persistState, puzzle, schedule, showToast]);

  // Subscribe cleanly to Shell keyboardChannel (zero <input> elements!)
  // [P1-MAJOR-P05-KEYDROP]: NEVER drop char/backspace keystrokes during row-flip animation;
  // only guard duplicate ENTER submissions while evaluating!
  useEffect(() => {
    return keyboardChannel.subscribe((ev) => {
      const cur = stateRef.current;
      if (cur.status !== 'playing') return;

      if (ev.type === 'char') {
        const next = appendWordleChar(cur, puzzle, ev.value);
        if (next !== cur) {
          onPlayFoley('key_tap');
          const key = `${cur.guesses.length}-${next.currentInput.length - 1}`;
          setPopTileKey(key);
          schedule(() => setPopTileKey((p) => (p === key ? null : p)), 130);
          persistState(next);
        }
      } else if (ev.type === 'backspace') {
        const next = backspaceWordle(cur, ev.clearWord);
        if (next !== cur) {
          onPlayFoley('key_backspace');
          persistState(next);
        }
      } else if (ev.type === 'action' && ev.id === 'ENTER') {
        if (flippingRef.current) return;
        handleSubmit();
      }
    });
  }, [handleSubmit, keyboardChannel, onPlayFoley, persistState, puzzle, schedule]);

  // Register imperative Shell handle
  useEffect(() => {
    registerHandle({
      requestHint() {
        if (flippingRef.current || stateRef.current.status !== 'playing') return;
        const { state: next, revealedPosition, revealedLetter } = applyWordleHint(
          stateRef.current,
          puzzle,
        );
        if (revealedPosition !== null && revealedLetter) {
          onPlayFoley('hint_rustle');
          persistState(next);
          showToast(`Hint: Letter #${revealedPosition + 1} is "${revealedLetter}"`, 2200);
        }
      },
      undo() {
        // Wordle guesses are permanent once submitted
      },
      redo() {
        // Wordle guesses are permanent once submitted
      },
      reset() {
        onPlayFoley('page_flip');
        resetBoard(stateRef.current.entryIndex, true);
      },
      zoomReset() {
        // Wordle fits natively without zoom
      },
    });
    return () => registerHandle(null);
  }, [onPlayFoley, persistState, puzzle, registerHandle, resetBoard, shellSyncTick, showToast]);

  const handleRetryCurrentWord = () => {
    onPlayFoley('page_flip');
    resetBoard(stateRef.current.entryIndex, true);
  };

  const handlePlayNextWord = () => {
    const nextIdx = (stateRef.current.entryIndex + 1) % Math.max(1, puzzle.entries.length);
    onPlayFoley('page_flip');
    resetBoard(nextIdx, true);
  };

  const handleJumpToWord = useCallback(
    (targetIdx: number) => {
      onPlayFoley('page_flip');
      resetBoard(targetIdx, true);
    },
    [onPlayFoley, resetBoard],
  );

  const wordleSummaryItems = useMemo(
    () =>
      puzzle.entries.map((entry, idx) => ({
        index: idx,
        id: `${puzzle.id}:${entry.word.toUpperCase()}`,
        title: `Word #${idx + 1}`,
        solved: idx === state.entryIndex && state.status === 'won',
      })),
    [puzzle.entries, puzzle.id, state.entryIndex, state.status],
  );

  useBoardSessionBridge({
    puzzleId: puzzle.id,
    currentIndex: state.entryIndex,
    items: wordleSummaryItems,
    isCurrentSolved: state.status === 'won',
    lazyLoading,
    onJumpToBoard: handleJumpToWord,
  });

  const isTight = viewportMode === 'portrait-tight';
  const isLandscape = viewportMode === 'landscape';
  const isDesktop = viewportMode === 'desktop';

  const gapPx = isLandscape ? 4 : isTight ? (isFinished ? 4 : 5) : 7;
  const bezelPadPx = isLandscape ? 5 : isTight ? (isFinished ? 6 : 8) : 13;
  const toastLaneH = isLandscape || (isTight && isFinished) ? 20 : 26;
  const toastMarginBottom = isTight || isLandscape ? 2 : 6;
  const revealCardReserve = isLandscape ? 0 : isFinished ? (isTight ? 136 : 152) : 0;
  const reservedVerticalH =
    toastLaneH + toastMarginBottom + revealCardReserve + (isTight || isLandscape ? 8 : 20);
  const availW = isLandscape && isFinished ? Math.max(200, stageBox.width - 210) : stageBox.width;
  const maxTileByW = Math.floor(
    (availW - bezelPadPx * 2 - 20 - gapPx * (puzzle.wordLength - 1)) / puzzle.wordLength,
  );
  const maxTileByH = Math.floor(
    (stageBox.height - reservedVerticalH - bezelPadPx * 2 - 6 - gapPx * (puzzle.maxGuesses - 1)) /
      puzzle.maxGuesses,
  );
  const computedTile = Math.min(maxTileByW, maxTileByH);
  const fallbackTile = isDesktop ? 62 : isLandscape ? 38 : isTight ? (isFinished ? 34 : 46) : 58;
  const minTileFloor = isLandscape ? (isFinished ? 28 : 32) : isTight && isFinished ? 30 : 38;
  const tileSize = Math.max(
    minTileFloor,
    Math.min(isDesktop ? 66 : 62, computedTile > 24 ? computedTile : fallbackTile),
  );

  return (
    <div
      ref={containerRef}
      data-wordle-stage="true"
      style={{
        display: 'flex',
        flexDirection: isLandscape && isFinished ? 'row' : 'column',
        alignItems: isLandscape && isFinished ? 'flex-start' : 'center',
        justifyContent: !isLandscape && isTight && isFinished ? 'flex-start' : 'center',
        gap: isLandscape && isFinished ? '12px' : '0px',
        width: '100%',
        height: '100%',
        paddingTop: isTight || isLandscape ? '2px' : '8px',
        paddingBottom: isTight || isLandscape ? '2px' : '8px',
        paddingLeft: isTight || isLandscape ? '6px' : '10px',
        paddingRight: isTight || isLandscape ? '6px' : '10px',
        boxSizing: 'border-box',
        backgroundColor: PUZZLE_CSS_TOKENS.paper,
        color: PUZZLE_CSS_TOKENS.ink,
        fontFamily: PRINT_TYPOGRAPHY.uiFamily,
        userSelect: 'none',
        touchAction: 'manipulation',
        overflow: 'hidden',
      }}
    >
      <style>{`
        @keyframes fb-wordle-pop {
          0% { transform: scale(0.94); }
          50% { transform: scale(1.1); }
          100% { transform: scale(1); }
        }
        @keyframes fb-wordle-shake {
          0%, 100% { transform: translateX(0); }
          20% { transform: translateX(-7px); }
          40% { transform: translateX(7px); }
          60% { transform: translateX(-6px); }
          80% { transform: translateX(6px); }
        }
        @keyframes fb-wordle-flip {
          0% { transform: rotateX(0deg); }
          50% { transform: rotateX(-90deg); }
          100% { transform: rotateX(0deg); }
        }
        @keyframes fb-wordle-hop {
          0%, 100% { transform: translateY(0); }
          45% { transform: translateY(-9px); }
        }
      `}</style>

      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          marginTop: isLandscape && isFinished ? 'auto' : undefined,
          marginBottom: isLandscape && isFinished ? 'auto' : undefined,
        }}
      >
      {/* Reserved Inline Toast Lane — ZERO layout shift when invalid-word/hint notices appear */}
      <div
        aria-live="polite"
        data-wordle-toast-lane="true"
        style={{
          height: `${toastLaneH}px`,
          minHeight: `${toastLaneH}px`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: `${toastMarginBottom}px`,
          flexShrink: 0,
        }}
      >
        {toastText && (
          <div
            style={{
              padding: '1px 10px',
              borderBottomWidth: '2px',
              borderBottomStyle: 'solid',
              borderBottomColor: PUZZLE_CSS_TOKENS.ink,
              color: PUZZLE_CSS_TOKENS.ink,
              fontFamily: PRINT_TYPOGRAPHY.displayFamily,
              fontSize: '13px',
              fontWeight: 700,
              letterSpacing: '0.03em',
            }}
          >
            {toastText}
          </div>
        )}
      </div>

      {/* P1-VIBE-GAP: 6x5 Sculpted Dark Walnut & Burnished Antique-Brass Mechanical Letterpress Tray */}
      <div
        role="grid"
        aria-label={puzzle.title}
        style={{
          position: 'relative',
          display: 'flex',
          flexDirection: 'column',
          gap: `${gapPx}px`,
          paddingTop: `${bezelPadPx}px`,
          paddingBottom: `${bezelPadPx}px`,
          paddingLeft: `${bezelPadPx}px`,
          paddingRight: `${bezelPadPx}px`,
          background: 'linear-gradient(155deg, #3D2B1F 0%, #2A1D15 55%, #37261A 100%)',
          borderWidth: '2px',
          borderStyle: 'solid',
          borderColor: '#C9A045',
          boxShadow:
            'inset 0 2px 6px rgba(0, 0, 0, 0.45), 0 0 0 1.5px #735318, 0 8px 20px rgba(28, 27, 25, 0.24)',
        }}
      >
        {/* 4 Subtle Engraved Antique-Brass Corner Rivets */}
        {[
          { top: '3px', left: '3px' },
          { top: '3px', right: '3px' },
          { bottom: '3px', left: '3px' },
          { bottom: '3px', right: '3px' },
        ].map((pos, idx) => (
          <span
            key={idx}
            aria-hidden="true"
            style={{
              position: 'absolute',
              ...pos,
              width: '5px',
              height: '5px',
              borderRadius: '50%',
              backgroundColor: '#D6B05A',
              boxShadow: 'inset 0 -1px 0 #735318',
              pointerEvents: 'none',
            }}
          />
        ))}
        {Array.from({ length: puzzle.maxGuesses }, (_, r) => {
          const isSubmittedRow = r < state.guesses.length;
          const isActiveRow = r === state.guesses.length && state.status === 'playing';
          const isFlippingThisRow = flippingRow === r;
          const isShaking = shakingRow === r;
          const isWinRow = winningBounceRow === r;

          return (
            <div
              key={r}
              role="row"
              style={{
                display: 'flex',
                gap: `${gapPx}px`,
                animation: isShaking ? 'fb-wordle-shake 320ms ease-in-out' : 'none',
              }}
            >
              {Array.from({ length: puzzle.wordLength }, (_, c) => {
                const submittedLetter = isSubmittedRow ? state.guesses[r][c] : '';
                const typedLetter = isActiveRow ? state.currentInput[c] ?? '' : '';
                const ghostHint = isActiveRow && !typedLetter ? state.hintedLetters[c] ?? '' : '';
                const displayChar = submittedLetter || typedLetter || ghostHint;
                const isGhostOnly = !submittedLetter && !typedLetter && Boolean(ghostHint);

                const tileEval = isSubmittedRow ? state.evaluations[r]?.[c] : undefined;
                const faceRevealed =
                  isSubmittedRow &&
                  (!isFlippingThisRow || c < flippedTileCount) &&
                  Boolean(tileEval);

                const colors =
                  faceRevealed && tileEval
                    ? TILE_COLORS[tileEval]
                    : isShaking && isActiveRow
                      ? {
                          bg: '#FDECE9', // Subtle coral-tinted invalid-guess shake
                          fg: PRINT_PALETTE.vermilion,
                          border: PRINT_PALETTE.vermilion,
                        }
                      : {
                          bg: typedLetter !== '' ? '#FAF7F0' : '#EFE6D4',
                          fg: isGhostOnly ? PRINT_PALETTE.cobalt : PUZZLE_CSS_TOKENS.ink,
                          border:
                            typedLetter !== ''
                              ? '#C9A045'
                              : isGhostOnly
                                ? PRINT_PALETTE.cobalt
                                : '#8B7355',
                        };

                const keyId = `${r}-${c}`;
                const isPopping = popTileKey === keyId;

                let animation = 'none';
                if (isFlippingThisRow) {
                  animation = `fb-wordle-flip ${FLIP_DURATION_MS}ms ease-in-out ${c * FLIP_STAGGER_MS}ms forwards`;
                } else if (isWinRow) {
                  animation = `fb-wordle-hop 460ms ease-in-out ${c * 90}ms`;
                } else if (isPopping) {
                  animation = 'fb-wordle-pop 115ms ease-out';
                }

                const tileA11y =
                  faceRevealed && tileEval && displayChar
                    ? getWordleTileAccessibility(displayChar, tileEval)
                    : null;
                const cellAriaLabel = tileA11y
                  ? tileA11y.ariaLabel
                  : isGhostOnly
                    ? `${displayChar}, hinted letter`
                    : displayChar
                      ? `${displayChar}, row ${r + 1} column ${c + 1}`
                      : `Row ${r + 1} column ${c + 1}, empty`;

                return (
                  <div
                    key={keyId}
                    role="gridcell"
                    aria-label={cellAriaLabel}
                    style={{
                      position: 'relative',
                      width: `${tileSize}px`,
                      height: `${tileSize}px`,
                      boxSizing: 'border-box',
                      borderWidth: '2px',
                      borderStyle: isGhostOnly ? 'dashed' : 'solid',
                      borderColor: colors.border,
                      backgroundColor: colors.bg,
                      color: colors.fg,
                      boxShadow: faceRevealed
                        ? 'inset 0 1px 0 rgba(255, 255, 255, 0.24), inset 0 -2px 0 rgba(28, 27, 25, 0.28), 0 2px 4px rgba(0, 0, 0, 0.28)'
                        : typedLetter !== ''
                          ? 'inset 0 1px 0 rgba(255, 255, 255, 0.7), 0 2px 4px rgba(0, 0, 0, 0.28)'
                          : 'inset 0 2px 4px rgba(42, 29, 21, 0.24)',
                      borderRadius: '3px',
                      opacity: isGhostOnly ? 0.65 : 1,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontFamily: PRINT_TYPOGRAPHY.uiFamily,
                      fontSize: `${Math.round(tileSize * 0.52)}px`,
                      fontWeight: 700,
                      lineHeight: 1,
                      animation,
                      backfaceVisibility: 'hidden',
                    }}
                  >
                    {displayChar}
                    {/* EXT-04 / Field Guide: Crisp engraved colorblind stamp (✓ / ◆ / ×) on EVERY evaluated tile */}
                    {tileA11y && (
                      <span
                        aria-hidden="true"
                        data-stamp={tileA11y.glyph}
                        style={{
                          position: 'absolute',
                          top: '2px',
                          right: '3px',
                          fontSize: `${Math.max(12, Math.round(tileSize * 0.22))}px`,
                          lineHeight: 1,
                          fontWeight: 800,
                          opacity: 0.96,
                          pointerEvents: 'none',
                        }}
                      >
                        {tileA11y.glyph}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
      </div>

      {/* Post-Round Hairline-Ruled Dictionary Entry Reveal (Zero boxy modal!) */}
      {isFinished && (
        <div
          data-wordle-reveal-card="true"
          style={{
            marginTop: isLandscape ? 'auto' : isTight ? '6px' : '10px',
            marginBottom: isLandscape ? 'auto' : undefined,
            paddingTop: isTight ? '5px' : '8px',
            paddingBottom: isTight ? '5px' : '8px',
            paddingLeft: '6px',
            paddingRight: '6px',
            width: isLandscape ? '196px' : '100%',
            maxWidth: isLandscape ? '200px' : '340px',
            textAlign: 'center',
            borderTopWidth: '2px',
            borderTopStyle: 'double',
            borderTopColor: PUZZLE_CSS_TOKENS.ink,
            borderBottomWidth: '1px',
            borderBottomStyle: 'solid',
            borderBottomColor: PUZZLE_CSS_TOKENS.paperRule,
            flexShrink: 0,
          }}
        >
          {state.status === 'won' ? (
            <>
              <div
                style={{
                  fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                  fontSize: '16px',
                  fontWeight: 700,
                  color: PRINT_PALETTE.pressGreen,
                  letterSpacing: '0.06em',
                }}
              >
                {activeEntry.word.toUpperCase()}
              </div>
              <div
                style={{
                  fontSize: '13px',
                  color: PUZZLE_CSS_TOKENS.ink,
                  marginTop: '2px',
                  lineHeight: 1.35,
                }}
              >
                {activeEntry.definition}
              </div>
            </>
          ) : (
            <>
              <div
                style={{
                  fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                  fontSize: '15px',
                  fontWeight: 700,
                  color: PRINT_PALETTE.vermilion,
                  letterSpacing: '0.04em',
                }}
              >
                Secret Word Stays Locked
              </div>
              <div
                style={{
                  fontSize: '13px',
                  color: PUZZLE_CSS_TOKENS.ink,
                  marginTop: '2px',
                  lineHeight: 1.35,
                }}
              >
                Out of presses — the secret word stays locked! Try again fresh.
              </div>
            </>
          )}
          <div
            style={{
              display: 'flex',
              justifyContent: 'center',
              flexWrap: 'wrap',
              gap: '8px',
              marginTop: isTight ? '5px' : '8px',
            }}
          >
            {state.status === 'lost' && (
              <button
                type="button"
                onClick={handleRetryCurrentWord}
                style={{
                  minHeight: '44px',
                  padding: '0 14px',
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
            {puzzle.entries.length > 1 && (
              <button
                type="button"
                data-next-puzzle-btn={state.status === 'won' ? 'true' : undefined}
                onClick={handlePlayNextWord}
                style={{
                  minHeight: '44px',
                  padding: '0 14px',
                  borderWidth: '1.5px',
                  borderStyle: 'solid',
                  borderColor: PUZZLE_CSS_TOKENS.ink,
                  backgroundColor: PUZZLE_CSS_TOKENS.paper,
                  color: PUZZLE_CSS_TOKENS.ink,
                  fontFamily: PRINT_TYPOGRAPHY.uiFamily,
                  fontSize: '13px',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                {state.status === 'lost'
                  ? 'Skip to Next Word →'
                  : `Next Word (#${((state.entryIndex + 1) % puzzle.entries.length) + 1}/${puzzle.entries.length}) →`}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
