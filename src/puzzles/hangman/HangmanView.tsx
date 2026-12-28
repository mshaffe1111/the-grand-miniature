import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PUZZLE_CSS_TOKENS } from '../shared/puzzleThemeVars';
import {
  PRINT_PALETTE,
  PRINT_TYPOGRAPHY,
  resolveAssetUrl,
  type HangmanData,
  type PuzzlePageProps,
} from '../../contracts';
import { getHangmanOutcomeWit, getRingmasterStageQuip, VOL1_LIVING_WORLD_WIT } from '../shared/livingWorldWit';
import { getHangmanReplayData } from '../shared/vol1ReplayBank';
import { useStaleSolvedSelfHeal } from '../shared/useStaleSolvedSelfHeal';
import {
  getCachedWave5cModule,
  isCampaignPuzzleId,
  loadWave5cModule,
  useLazyReplayExtras,
} from '../content/lazyReplayLoader';
import {
  advanceHangmanEntry,
  applyHangmanHint,
  computeHangmanKeyboardStates,
  computeHangmanProgressPercent,
  createInitialHangmanState,
  getActiveHangmanEntry,
  getHangmanStageImageIndex,
  getMissedHangmanLetters,
  guessHangmanLetter,
  hydrateHangmanState,
  retryHangmanEntry,
  tokenizePhraseWords,
  type HangmanState,
} from './engine';

/**
 * Engraved hexagonal antique-brass trapdoor bolt for "Don't Drop the Ringmaster!".
 * Locked bolts gleam in burnished antique brass (#C9A045 / #735318); spent bolts
 * visibly unthread into a recessed empty iron socket with a crisp ruby fracture tick.
 */
const BrassTrapdoorBoltSvg: React.FC<{
  index: number;
  spent: boolean;
  justPopped: boolean;
  dangerLast: boolean;
  variant?: 'bolt' | 'jewel';
}> = ({ index, spent, justPopped, dangerLast, variant = 'bolt' }) => {
  const gradId = `fb-hm-${variant}-${index}`;
  const isJewel = variant === 'jewel';
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      aria-hidden="true"
      style={{
        display: 'block',
        flexShrink: 0,
        animation: justPopped
          ? 'fb-hm-bolt-pop 340ms cubic-bezier(0.22, 0.8, 0.36, 1)'
          : dangerLast
            ? 'fb-hm-bolt-danger 920ms ease-in-out infinite'
            : 'none',
      }}
    >
      <defs>
        <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
          {isJewel ? (
            <>
              <stop offset="0%" stopColor="#86E3AD" />
              <stop offset="48%" stopColor="#26734D" />
              <stop offset="100%" stopColor="#123F29" />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor="#EAD07E" />
              <stop offset="52%" stopColor="#C9A045" />
              <stop offset="100%" stopColor="#7A5616" />
            </>
          )}
        </linearGradient>
      </defs>
      {spent ? (
        <>
          {/* Empty recessed socket after bolt/jewel slips */}
          <polygon
            points={isJewel ? '12,2.2 21.4,12 12,21.8 2.6,12' : '12,2.4 20.4,7.2 20.4,16.8 12,21.6 3.6,16.8 3.6,7.2'}
            fill="#EAE2D2"
            stroke="#4A4E54"
            strokeWidth="1.5"
            strokeDasharray="3 2"
          />
          <circle cx="12" cy="12" r="3.8" fill="none" stroke="#4A4E54" strokeWidth="1.4" />
          {/* Crisp ruby-vermilion unthreaded stress tick */}
          <line
            x1="8.2"
            y1="15.8"
            x2="15.8"
            y2="8.2"
            stroke="#B8293D"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </>
      ) : isJewel ? (
        <>
          {/* Faceted emerald stability jewel for Vol. 4 Midnight Express Dining Car */}
          <polygon
            points="12,1.8 21.6,12 12,22.2 2.4,12"
            fill={`url(#${gradId})`}
            stroke={dangerLast ? '#B8293D' : '#164A30'}
            strokeWidth={dangerLast ? '2' : '1.6'}
            strokeLinejoin="round"
          />
          <polygon
            points="12,5.6 17.6,12 12,18.4 6.4,12"
            fill="none"
            stroke="rgba(220, 255, 234, 0.55)"
            strokeWidth="1.1"
          />
          <line
            x1="9.2"
            y1="8.8"
            x2="14.2"
            y2="8.8"
            stroke="#E7FFF0"
            strokeWidth="1.1"
            strokeLinecap="round"
            opacity="0.78"
          />
        </>
      ) : (
        <>
          {/* Locked burnished antique-brass hex bolt head */}
          <polygon
            points="12,2 20.6,7 20.6,17 12,22 3.4,17 3.4,7"
            fill={`url(#${gradId})`}
            stroke={dangerLast ? '#B8293D' : '#5A3E10'}
            strokeWidth={dangerLast ? '2' : '1.6'}
            strokeLinejoin="round"
          />
          <circle
            cx="12"
            cy="12"
            r="5.3"
            fill="none"
            stroke="rgba(58, 39, 9, 0.42)"
            strokeWidth="1.1"
          />
          {/* Machined screw slot with warm top specular highlight */}
          <line
            x1="8.3"
            y1="9.2"
            x2="15.7"
            y2="14.8"
            stroke="#3A2709"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
          <line
            x1="8.9"
            y1="8.5"
            x2="15.9"
            y2="13.8"
            stroke="#FAF0CB"
            strokeWidth="0.9"
            strokeLinecap="round"
            opacity="0.72"
          />
        </>
      )}
    </svg>
  );
};

export const HangmanView: React.FC<PuzzlePageProps<HangmanData, HangmanState>> = ({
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
  const basePuzzle = useMemo(() => getHangmanReplayData(rawPuzzle), [rawPuzzle]);
  const { extras: wave5HangmanEntries, loading: lazyLoading } = useLazyReplayExtras(
    isCampaignPuzzleId(rawPuzzle.id),
    () => getCachedWave5cModule()?.getWave5HangmanEntries() ?? null,
    () => loadWave5cModule().then((m) => m.getWave5HangmanEntries()),
    `hangman-w5c:${rawPuzzle.id}`,
  );
  const puzzle = useMemo(() => {
    if (wave5HangmanEntries.length === 0) return basePuzzle;
    const seen = new Set(basePuzzle.entries.map((e) => e.phrase.trim().toUpperCase()));
    const extras = wave5HangmanEntries.filter((e) => {
      const key = e.phrase.trim().toUpperCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    if (extras.length === 0) return basePuzzle;
    return {
      ...basePuzzle,
      entries: [...basePuzzle.entries, ...extras],
    };
  }, [basePuzzle, wave5HangmanEntries]);
  const [state, setState] = useState<HangmanState>(() =>
    hydrateHangmanState(puzzle, savedState),
  );
  const deepHangmanHydratedRef = useRef(false);
  useEffect(() => {
    if (lazyLoading || deepHangmanHydratedRef.current) return;
    const savedIdx = savedState?.entryIndex ?? 0;
    if (savedIdx >= basePuzzle.entries.length && savedIdx < puzzle.entries.length) {
      deepHangmanHydratedRef.current = true;
      const next = hydrateHangmanState(puzzle, savedState);
      setState(next);
      stateRef.current = next;
    }
  }, [basePuzzle.entries.length, lazyLoading, puzzle, savedState]);
  const [lastHitLetter, setLastHitLetter] = useState<string | null>(null);
  const [lastPoppedBoltIdx, setLastPoppedBoltIdx] = useState<number | null>(null);
  const [imgFailed, setImgFailed] = useState(false);
  const [callItMode, setCallItMode] = useState(false);
  const [callItInput, setCallItInput] = useState('');
  const [callItNotice, setCallItNotice] = useState('');

  const stateRef = useRef(state);
  stateRef.current = state;
  const callItModeRef = useRef(callItMode);
  callItModeRef.current = callItMode;
  const callItInputRef = useRef(callItInput);
  callItInputRef.current = callItInput;
  const solvedFiredRef = useRef(externalSolved);
  const startedAtRef = useRef(Date.now());
  const timersRef = useRef<Set<number>>(new Set());

  const scheduleTimeout = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timersRef.current.delete(id);
      fn();
    }, ms);
    timersRef.current.add(id);
  }, []);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      for (const id of timers) window.clearTimeout(id);
      timers.clear();
    };
  }, []);

  useEffect(() => {
    const next = hydrateHangmanState(puzzle, savedState);
    setState(next);
    stateRef.current = next;
    setLastHitLetter(null);
    setLastPoppedBoltIdx(null);
    setImgFailed(false);
    setCallItMode(false);
    setCallItInput('');
    setCallItNotice('');
    solvedFiredRef.current = externalSolved || next.status === 'won';
    startedAtRef.current = Date.now();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [puzzle.id]);

  // Preload all 7 Grand Miniature editorial stage plates for crisp crossfade transitions
  useEffect(() => {
    for (const url of puzzle.stageImageUrls) {
      const img = new Image();
      img.src = resolveAssetUrl(url);
    }
  }, [puzzle.stageImageUrls]);

  const entry = useMemo(
    () => getActiveHangmanEntry(puzzle, state.entryIndex),
    [puzzle, state.entryIndex],
  );
  const words = useMemo(() => tokenizePhraseWords(entry.phrase), [entry.phrase]);
  const guessedSet = useMemo(() => new Set(state.guessedLetters), [state.guessedLetters]);
  const missedLetters = useMemo(
    () => getMissedHangmanLetters(state, puzzle),
    [puzzle, state],
  );
  const keyStates = useMemo(
    () => computeHangmanKeyboardStates(state, puzzle),
    [puzzle, state],
  );

  const isRoundOver = state.status !== 'playing';

  useStaleSolvedSelfHeal({
    externalSolved,
    isSolvedNow: state.status === 'won',
    healKey: `${puzzle.id}:${state.entryIndex}`,
    getEnvelope: () => stateRef.current,
    getProgressPercent: () => computeHangmanProgressPercent(stateRef.current, puzzle),
    onStateChange,
    paused: lazyLoading && (savedState?.entryIndex ?? 0) >= basePuzzle.entries.length,
  });
  const stageIdx = getHangmanStageImageIndex(state.wrongGuesses, puzzle.stageImageUrls.length);
  const currentStageUrl = puzzle.stageImageUrls[stageIdx]
    ? resolveAssetUrl(puzzle.stageImageUrls[stageIdx])
    : '';

  useEffect(() => {
    setImgFailed(false);
  }, [currentStageUrl]);

  const commitState = useCallback(
    (next: HangmanState) => {
      stateRef.current = next;
      setState(next);
      onStateChange(next, computeHangmanProgressPercent(next, puzzle));
    },
    [onStateChange, puzzle],
  );

  // Publish Shell PaperKeyboard spec (in Call It! mode, ENTER & Backspace activate cleanly!)
  useEffect(() => {
    onKeyboardSpecChange({
      kind: isRoundOver ? 'none' : 'qwerty',
      keyStates: callItMode ? {} : keyStates,
      ...(callItMode ? { primaryActionLabel: 'CALL IT', primaryActionId: 'ENTER' as const } : {}),
    });
  }, [callItMode, isRoundOver, keyStates, onKeyboardSpecChange]);

  // Publish Shell capabilities
  useEffect(() => {
    onCapabilitiesChange({
      canUndo: false,
      canRedo: false,
      canHint: !isRoundOver,
      isZoomed: false,
    });
  }, [isRoundOver, onCapabilitiesChange]);

  // Publish Shell contextStrip (UI-HM-02: zero redundant category/counter repetition or orphan wrap on 390px!)
  useEffect(() => {
    const remaining = Math.max(0, puzzle.maxWrongGuesses - state.wrongGuesses);
    const phraseNum = `${state.entryIndex + 1}/${Math.max(1, puzzle.entries.length)}`;
    const rawFirst = entry.category.trim().split(/\s+/)[0]?.toUpperCase() || 'STAGE';
    const catShort =
      rawFirst === 'IMPROVISATION'
        ? 'IMPROV'
        : rawFirst.length > 10
          ? 'STAGE'
          : rawFirst;
    const isVol3 = puzzle.id.startsWith('v3-');
    const isVol4 = puzzle.id.startsWith('v4-');
    if (state.status === 'won') {
      onContextStripChange({
        label: catShort,
        text:
          entry.flavorNote.trim().length <= 48
            ? entry.flavorNote.trim()
            : isVol4
              ? 'Steady tray! Read the note below.'
              : isVol3
                ? 'Encore! Read the note below.'
                : 'Safe! Read the note below.',
        counter: `SOLVED · ${phraseNum}`,
      });
    } else if (state.status === 'lost') {
      onContextStripChange({
        label: isVol4 ? 'CLOCHE TUMBLED' : isVol3 ? 'NEEDLE SKIPPED' : 'OUT OF BOLTS',
        text: 'Tap Try Again below.',
        counter: isVol4
          ? `0 JEWELS · ${phraseNum}`
          : isVol3
            ? `0 PINS · ${phraseNum}`
            : `0 BOLTS · ${phraseNum}`,
      });
    } else {
      onContextStripChange({
        label: catShort,
        text: state.hintRevealed
          ? 'Hint revealed below the illustration!'
          : isVol4
            ? 'Crack the phrase before the emerald jewels drop!'
            : isVol3
              ? 'Crack the phrase before the pins pop!'
              : 'Crack the phrase before the bolts pop!',
        counter: isVol4
          ? `${remaining} ${remaining === 1 ? 'jewel' : 'jewels'}`
          : isVol3
            ? `${remaining} ${remaining === 1 ? 'pin' : 'pins'}`
            : `${remaining} ${remaining === 1 ? 'bolt' : 'bolts'}`,
      });
    }
  }, [
    entry.category,
    entry.flavorNote,
    onContextStripChange,
    puzzle.entries.length,
    puzzle.id,
    puzzle.maxWrongGuesses,
    state.entryIndex,
    state.hintRevealed,
    state.status,
    state.wrongGuesses,
  ]);

  const handleLetterGuess = useCallback(
    (rawChar: string) => {
      const cur = stateRef.current;
      const { state: next, outcome } = guessHangmanLetter(cur, puzzle, rawChar);

      if (outcome.kind === 'ignored' || outcome.kind === 'duplicate') return;

      commitState(next);

      if (outcome.kind === 'hit') {
        setLastHitLetter(outcome.letter);
        scheduleTimeout(() => setLastHitLetter(null), 420);

        if (outcome.status === 'won') {
          onPlayFoley('success_chime');
          if (!solvedFiredRef.current) {
            solvedFiredRef.current = true;
            const activeEntry = getActiveHangmanEntry(puzzle, next.entryIndex);
            onSolved({
              puzzleId: puzzle.id,
              elapsedMs: Date.now() - startedAtRef.current,
              hintsUsed: next.hintsUsed,
              summaryLine: `${activeEntry.phrase} — ${activeEntry.flavorNote}`,
            });
          }
        } else {
          onPlayFoley('reveal_pop', {
            pitchRate: Math.min(1.35, 1.0 + outcome.occurrences * 0.06),
          });
        }
      } else if (outcome.kind === 'miss') {
        const poppedIdx = Math.max(0, outcome.wrongGuesses - 1);
        setLastPoppedBoltIdx(poppedIdx);
        scheduleTimeout(() => {
          setLastPoppedBoltIdx((cur) => (cur === poppedIdx ? null : cur));
        }, 420);
        onPlayFoley('error_thud', {
          pitchRate: Math.max(0.82, 1.0 - outcome.wrongGuesses * 0.03),
        });
      }
    },
    [commitState, onPlayFoley, onSolved, puzzle, scheduleTimeout],
  );

  const handleSubmitCallIt = useCallback(() => {
    const cur = stateRef.current;
    if (cur.status !== 'playing') return;
    const targetLetters = entry.phrase.toUpperCase().replace(/[^A-Z]/g, '');
    const guessLetters = callItInputRef.current.toUpperCase().replace(/[^A-Z]/g, '');
    if (guessLetters.length === 0) return;

    if (guessLetters === targetLetters) {
      // Exact Call-It triumph! Reveal all phrase letters cleanly and win!
      const uniqueTarget = Array.from(new Set(targetLetters.split('')));
      const mergedGuessed = Array.from(new Set([...cur.guessedLetters, ...uniqueTarget]));
      const completedEntryIds = cur.completedEntryIds.includes(entry.id)
        ? cur.completedEntryIds
        : [...cur.completedEntryIds, entry.id];
      const wonState: HangmanState = {
        ...cur,
        guessedLetters: mergedGuessed,
        status: 'won',
        completedEntryIds,
      };
      setCallItMode(false);
      setCallItInput('');
      setCallItNotice('');
      commitState(wonState);
      onPlayFoley('success_chime');
      if (!solvedFiredRef.current) {
        solvedFiredRef.current = true;
        onSolved({
          puzzleId: puzzle.id,
          elapsedMs: Date.now() - startedAtRef.current,
          hintsUsed: wonState.hintsUsed,
          summaryLine: `${entry.phrase} — ${entry.flavorNote}`,
        });
      }
      return;
    }

    // Wrong Call-It attempt -> snaps 1 brass bolt cleanly without spoiling the phrase!
    const nextWrong = Math.min(puzzle.maxWrongGuesses, cur.wrongGuesses + 1);
    const poppedIdx = Math.max(0, nextWrong - 1);
    const nextStatus = nextWrong >= puzzle.maxWrongGuesses ? 'lost' : 'playing';
    const penalized: HangmanState = {
      ...cur,
      wrongGuesses: nextWrong,
      status: nextStatus,
    };
    setCallItMode(false);
    setCallItInput('');
    const missCallNotice = puzzle.id.startsWith('v4-')
      ? 'Not quite — one emerald jewel slipped!'
      : puzzle.id.startsWith('v3-')
        ? 'Not quite — one tonearm pin popped!'
        : 'Not quite — one brass bolt snapped!';
    setCallItNotice(nextStatus === 'lost' ? '' : missCallNotice);
    scheduleTimeout(() => setCallItNotice(''), 2200);
    setLastPoppedBoltIdx(poppedIdx);
    scheduleTimeout(() => {
      setLastPoppedBoltIdx((c) => (c === poppedIdx ? null : c));
    }, 420);
    onPlayFoley('error_thud', { pitchRate: Math.max(0.82, 1.0 - nextWrong * 0.03) });
    commitState(penalized);
  }, [commitState, entry.flavorNote, entry.id, entry.phrase, onPlayFoley, onSolved, puzzle.id, puzzle.maxWrongGuesses, scheduleTimeout]);

  // Subscribe cleanly to Shell PaperKeyboard (zero <input> elements!)
  useEffect(() => {
    return keyboardChannel.subscribe((ev) => {
      if (stateRef.current.status !== 'playing') return;
      if (callItModeRef.current) {
        if (ev.type === 'char') {
          const ch = ev.value.toUpperCase();
          if (/^[A-Z]$/.test(ch)) {
            onPlayFoley('key_tap');
            setCallItInput((prev) => (prev.length < 28 ? prev + ch : prev));
          }
        } else if (ev.type === 'backspace') {
          onPlayFoley('key_backspace');
          setCallItInput((prev) => (ev.clearWord ? '' : prev.slice(0, -1)));
        } else if (ev.type === 'action' && ev.id === 'ENTER') {
          handleSubmitCallIt();
        }
        return;
      }
      if (ev.type === 'char') {
        handleLetterGuess(ev.value);
      }
    });
  }, [handleLetterGuess, handleSubmitCallIt, keyboardChannel, onPlayFoley]);

  // Physical Backspace/Delete support while Call It! mode is open (BookShell suppresses Backspace for Hangman)
  useEffect(() => {
    if (!callItMode || isRoundOver) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'Backspace' || e.key === 'Delete') {
        e.preventDefault();
        if (callItInputRef.current.length > 0) {
          onPlayFoley('key_backspace');
          setCallItInput((prev) => prev.slice(0, -1));
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [callItMode, isRoundOver, onPlayFoley]);

  // Register imperative Shell handle
  useEffect(() => {
    registerHandle({
      requestHint() {
        if (stateRef.current.status !== 'playing') return;
        const { state: next, revealedLetter } = applyHangmanHint(stateRef.current, puzzle);
        if (revealedLetter) {
          onPlayFoley('hint_rustle');
          setLastHitLetter(revealedLetter);
          window.setTimeout(() => setLastHitLetter(null), 500);
          commitState(next);

          if (next.status === 'won' && !solvedFiredRef.current) {
            solvedFiredRef.current = true;
            onPlayFoley('success_chime');
            const activeEntry = getActiveHangmanEntry(puzzle, next.entryIndex);
            onSolved({
              puzzleId: puzzle.id,
              elapsedMs: Date.now() - startedAtRef.current,
              hintsUsed: next.hintsUsed,
              summaryLine: `${activeEntry.phrase} — ${activeEntry.flavorNote}`,
            });
          }
        }
      },
      undo() {
        // Hangman guesses are committed
      },
      redo() {
        // Hangman guesses are committed
      },
      reset() {
        solvedFiredRef.current = false;
        setLastHitLetter(null);
        setLastPoppedBoltIdx(null);
        startedAtRef.current = Date.now();
        onPlayFoley('page_flip');
        commitState(createInitialHangmanState(stateRef.current.entryIndex));
      },
      zoomReset() {
        // Fits natively without zoom
      },
    });
    return () => registerHandle(null);
  }, [commitState, onPlayFoley, onSolved, puzzle, registerHandle]);

  const handleNextPhrase = () => {
    solvedFiredRef.current = false;
    setLastHitLetter(null);
    setLastPoppedBoltIdx(null);
    startedAtRef.current = Date.now();
    onPlayFoley('page_flip');
    commitState(advanceHangmanEntry(stateRef.current, puzzle));
  };

  const handleRetryPhrase = () => {
    solvedFiredRef.current = false;
    setLastHitLetter(null);
    setLastPoppedBoltIdx(null);
    startedAtRef.current = Date.now();
    onPlayFoley('page_flip');
    commitState(retryHangmanEntry(stateRef.current));
  };

  const isTight = viewportMode === 'portrait-tight';
  const isLandscape = viewportMode === 'landscape';
  const isDesktop = viewportMode === 'desktop';

  // Adapt slot size gently to longest single word so zero words EVER overflow horizontally on 360px
  const longestWordLen = Math.max(1, ...words.map((w) => w.length));
  const maxSlotAreaW = isLandscape ? 300 : isDesktop ? 420 : isTight ? 332 : 362;
  const baseSlotW = isDesktop ? 34 : isTight ? 26 : 30;
  const slotW = Math.max(19, Math.min(baseSlotW, Math.floor((maxSlotAreaW - 16) / longestWordLen) - 3));
  const slotFontPx = Math.max(15, Math.round(slotW * 0.72));

  const artHeightPx = isRoundOver
    ? isDesktop
      ? 200
      : isLandscape
        ? 148
        : isTight
          ? 138
          : 184
    : isDesktop
      ? 248
      : isLandscape
        ? 168
        : isTight
          ? 174
          : 248;
  const remainingTries = Math.max(0, puzzle.maxWrongGuesses - state.wrongGuesses);
  const dangerLastLife = state.status === 'playing' && remainingTries === 1;
  const ringmasterQuip = getRingmasterStageQuip(puzzle.id, state.wrongGuesses);
  const isVol1Ringmaster = puzzle.id.startsWith('p07-hangman');
  const isVol3Maestra = puzzle.id.startsWith('v3-');
  const isVol4MaitreD = puzzle.id.startsWith('v4-');
  const outcomeWitLine =
    state.status === 'playing'
      ? null
      : getHangmanOutcomeWit(puzzle.id, state.status === 'won' ? 'win' : 'loss');

  return (
    <div
      data-hangman-stage="true"
      style={{
        display: 'flex',
        flexDirection: isLandscape ? 'row' : 'column',
        alignItems: 'center',
        justifyContent: isLandscape ? 'center' : 'flex-start',
        gap: isDesktop ? '10px' : isLandscape ? '12px' : isTight ? '5px' : '7px',
        width: '100%',
        height: '100%',
        paddingTop: isTight || isLandscape ? '2px' : '4px',
        paddingBottom: isTight || isLandscape ? '2px' : '8px',
        paddingLeft: isTight || isLandscape ? '6px' : '10px',
        paddingRight: isTight || isLandscape ? '6px' : '10px',
        boxSizing: 'border-box',
        backgroundColor: PUZZLE_CSS_TOKENS.paper,
        color: PUZZLE_CSS_TOKENS.ink,
        fontFamily: PRINT_TYPOGRAPHY.uiFamily,
        userSelect: 'none',
        overflow: 'hidden',
      }}
    >
      <style>{`
        @keyframes fb-hm-pop {
          0% { transform: scale(0.75); }
          60% { transform: scale(1.16); }
          100% { transform: scale(1); }
        }
        @keyframes fb-hm-fade {
          from { opacity: 0.35; }
          to { opacity: 1; }
        }
        @keyframes fb-hm-bolt-pop {
          0% { transform: rotate(0deg) scale(1); opacity: 1; }
          45% { transform: rotate(45deg) scale(1.18) translateY(-2px); opacity: 0.9; }
          100% { transform: rotate(68deg) scale(0.96) translateY(1px); opacity: 1; }
        }
        @keyframes fb-hm-bolt-danger {
          0%, 100% { transform: scale(1); }
          50% { transform: scale(1.14); }
        }
      `}</style>

      {/* [P1-MAJOR-P07-PILLARBOX]: Brass-and-Velvet Vaudeville Proscenium tightly locked to 4:3 (zero white pillarboxes!) */}
      <div
        data-bezel="vaudeville-proscenium"
        style={{
          position: 'relative',
          width: '100%',
          maxWidth: `${Math.min(isDesktop ? 360 : isLandscape ? 236 : 344, Math.round(artHeightPx * (4 / 3)) + 14)}px`,
          padding: isTight || isLandscape ? '4px' : '6px',
          boxSizing: 'border-box',
          flexShrink: 0,
          background: 'linear-gradient(155deg, #5B1924 0%, #340C13 54%, #4A141E 100%)',
          borderWidth: '2px',
          borderStyle: 'solid',
          borderColor: '#C9A045',
          boxShadow:
            'inset 0 1px 0 rgba(255, 240, 198, 0.34), 0 0 0 1.5px #735318, 0 8px 20px rgba(28, 27, 25, 0.24)',
        }}
      >
        {(
          [
            { top: '2px', left: '2px' },
            { top: '2px', right: '2px' },
            { bottom: '2px', left: '2px' },
            { bottom: '2px', right: '2px' },
          ] as const
        ).map((pos, i) => (
          <span
            key={i}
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
          style={{
            position: 'relative',
            width: '100%',
            aspectRatio: '4 / 3',
            maxHeight: `${artHeightPx}px`,
            backgroundColor: '#340C13',
            borderWidth: '1px',
            borderStyle: 'solid',
            borderColor: '#9B7426',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            overflow: 'hidden',
          }}
        >
          {currentStageUrl && !imgFailed ? (
            <img
              key={currentStageUrl}
              src={currentStageUrl}
              alt={`Hangman illustration stage ${state.wrongGuesses} of ${puzzle.maxWrongGuesses}`}
              onError={() => setImgFailed(true)}
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                display: 'block',
                animation: 'fb-hm-fade 280ms ease-out',
              }}
            />
          ) : (
            <div
              style={{
                padding: '12px',
                textAlign: 'center',
                fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                fontSize: '14px',
                color: PUZZLE_CSS_TOKENS.graphite,
              }}
            >
              <div>Hangman · Stage {state.wrongGuesses}/{puzzle.maxWrongGuesses}</div>
              <div style={{ fontSize: '12px', marginTop: '4px' }}>
                {remainingTries}{' '}
                {isVol4MaitreD
                  ? remainingTries === 1
                    ? 'jewel'
                    : 'jewels'
                  : isVol3Maestra
                    ? remainingTries === 1
                      ? 'pin'
                      : 'pins'
                    : remainingTries === 1
                      ? 'bolt'
                      : 'bolts'}{' '}
                locked
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Phrase & Category Column */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: isLandscape ? (isRoundOver ? '4px' : '6px') : isTight ? '6px' : '10px',
          width: isLandscape ? undefined : '100%',
          flex: isLandscape ? '1 1 0' : undefined,
          minWidth: 0,
          maxWidth: isDesktop ? '440px' : isLandscape ? '420px' : '370px',
        }}
      >
        {/* Frameless Editorial Category + Life Diamonds + Vermilion-Slashed Missed Letters */}
        <div
          style={{
            display: 'flex',
            flexDirection: isLandscape ? 'column' : 'row',
            flexWrap: isLandscape ? 'nowrap' : 'wrap',
            alignItems: 'center',
            justifyContent: 'center',
            gap: isLandscape ? '4px' : '10px',
            paddingBottom: '4px',
            borderBottomWidth: '1px',
            borderBottomStyle: 'solid',
            borderBottomColor: PUZZLE_CSS_TOKENS.paperRule,
            width: isLandscape ? '100%' : undefined,
          }}
        >
          <span
            data-hangman-category="true"
            style={{
              fontFamily: PRINT_TYPOGRAPHY.displayFamily,
              fontSize: '12px',
              fontWeight: 700,
              letterSpacing: isLandscape ? '0.05em' : '0.09em',
              textTransform: 'uppercase',
              color: PRINT_PALETTE.cobalt,
              whiteSpace: 'nowrap',
              overflowWrap: 'normal',
              wordBreak: 'normal',
            }}
          >
            {entry.category}
          </span>

          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
            }}
          >
          <div
            aria-label={`${remainingTries} of ${puzzle.maxWrongGuesses} ${
              isVol4MaitreD
                ? 'emerald stability jewels'
                : isVol3Maestra
                  ? 'tonearm pins'
                  : 'brass trapdoor bolts'
            } locked`}
            style={{ display: 'flex', alignItems: 'center', gap: '4px' }}
          >
            {Array.from({ length: puzzle.maxWrongGuesses }, (_, i) => {
              const spent = i < state.wrongGuesses;
              return (
                <BrassTrapdoorBoltSvg
                  key={i}
                  index={i}
                  spent={spent}
                  justPopped={lastPoppedBoltIdx === i}
                  dangerLast={dangerLastLife && !spent && i === puzzle.maxWrongGuesses - 1}
                  variant={isVol4MaitreD ? 'jewel' : 'bolt'}
                />
              );
            })}
          </div>

          {/* Frameless Hand-Slashed Vermilion Missed Letters */}
          {missedLetters.length > 0 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
              {missedLetters.map((ch) => (
                <span
                  key={ch}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    width: '18px',
                    height: '18px',
                    fontSize: '13px',
                    fontWeight: 700,
                    color: PRINT_PALETTE.vermilion,
                    background: `linear-gradient(to top left, transparent calc(50% - 1.2px), ${PRINT_PALETTE.vermilion} 50%, transparent calc(50% + 1.2px))`,
                  }}
                >
                  {ch}
                </span>
              ))}
            </div>
          )}

          {/* Adult High-Stakes "Call It!" Solve-Phrase Toggle (>= 44px touch target) */}
          {!isRoundOver && (
            <button
              type="button"
              data-hangman-call-it="true"
              aria-pressed={callItMode}
              onClick={() => {
                onPlayFoley('ui_click');
                setCallItMode((prev) => {
                  const next = !prev;
                  if (!next) setCallItInput('');
                  return next;
                });
              }}
              style={{
                minHeight: '44px',
                padding: '0 10px',
                borderTopWidth: '1px',
                borderBottomWidth: '2px',
                borderLeftWidth: '1px',
                borderRightWidth: '1px',
                borderStyle: 'solid',
                borderTopColor: callItMode ? '#735318' : '#C9A045',
                borderBottomColor: '#735318',
                borderLeftColor: '#C9A045',
                borderRightColor: '#C9A045',
                backgroundColor: callItMode ? '#3D2B1F' : '#EFE4CE',
                color: callItMode ? '#FAF6EC' : '#5A3E10',
                fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                fontSize: '12px',
                fontWeight: 800,
                letterSpacing: '0.04em',
                cursor: 'pointer',
              }}
            >
              {callItMode ? 'Cancel Call' : 'Call It!'}
            </button>
          )}
          </div>
        </div>

        {/* Active "Call It!" Paper Callout Buffer (Zero <input> elements — typed via Shell keyboard!) */}
        {callItMode && !isRoundOver && (
          <div
            aria-live="polite"
            style={{
              width: '100%',
              padding: '6px 10px',
              boxSizing: 'border-box',
              backgroundColor: '#FAF6EC',
              borderWidth: '1.5px',
              borderStyle: 'solid',
              borderColor: '#C9A045',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '8px',
            }}
          >
            <div style={{ minWidth: 0, textAlign: 'left' }}>
              <div style={{ fontSize: '12px', fontWeight: 700, color: '#735318' }}>
                CALL THE FULL PHRASE (1 {isVol4MaitreD ? 'jewel' : isVol3Maestra ? 'pin' : 'bolt'} on miss):
              </div>
              <div
                style={{
                  fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                  fontSize: '15px',
                  fontWeight: 800,
                  letterSpacing: '0.08em',
                  color: PUZZLE_CSS_TOKENS.ink,
                }}
              >
                {callItInput || 'Type letters below…'}
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
              <button
                type="button"
                data-hangman-callit-backspace="true"
                aria-label="Backspace letter"
                disabled={callItInput.length === 0}
                onClick={() => {
                  if (callItInput.length === 0) return;
                  onPlayFoley('key_backspace');
                  setCallItInput((prev) => prev.slice(0, -1));
                }}
                style={{
                  minWidth: '44px',
                  minHeight: '44px',
                  padding: '0 10px',
                  borderWidth: '1.5px',
                  borderStyle: 'solid',
                  borderColor: callItInput.length > 0 ? '#735318' : '#D5CCB8',
                  backgroundColor: callItInput.length > 0 ? '#EFE4CE' : PUZZLE_CSS_TOKENS.paperWarm,
                  color: callItInput.length > 0 ? PUZZLE_CSS_TOKENS.ink : PUZZLE_CSS_TOKENS.graphite,
                  opacity: callItInput.length > 0 ? 1 : 0.55,
                  fontFamily: PRINT_TYPOGRAPHY.uiFamily,
                  fontSize: '16px',
                  fontWeight: 800,
                  cursor: callItInput.length > 0 ? 'pointer' : 'default',
                }}
              >
                ⌫
              </button>
              <button
                type="button"
                disabled={callItInput.length === 0}
                onClick={handleSubmitCallIt}
                style={{
                  minHeight: '44px',
                  padding: '0 12px',
                  flexShrink: 0,
                  borderWidth: '1.5px',
                  borderStyle: 'solid',
                  borderColor: callItInput.length > 0 ? PRINT_PALETTE.pressGreen : '#C9A045',
                  backgroundColor: callItInput.length > 0 ? PRINT_PALETTE.pressGreen : '#EFE4CE',
                  color: callItInput.length > 0 ? PRINT_PALETTE.inkOnAccent : '#5A3E10',
                  fontFamily: PRINT_TYPOGRAPHY.uiFamily,
                  fontSize: '12.5px',
                  fontWeight: 800,
                  cursor: callItInput.length > 0 ? 'pointer' : 'default',
                }}
              >
                Submit
              </button>
            </div>
          </div>
        )}

        {callItNotice && !isRoundOver && (
          <div
            aria-live="polite"
            style={{
              fontSize: '12px',
              fontWeight: 700,
              color: PRINT_PALETTE.vermilion,
              textAlign: 'center',
            }}
          >
            {callItNotice}
          </div>
        )}

        {/* Frameless Ringmaster Living-World Quip (Vol. 1 Showman Voice — zero speech bubble!) */}
        {ringmasterQuip && !isRoundOver && !state.hintRevealed && (
          <div
            aria-live="polite"
            style={{
              width: '100%',
              padding: '2px 8px',
              boxSizing: 'border-box',
              textAlign: 'center',
              fontFamily: PRINT_TYPOGRAPHY.displayFamily,
              fontSize: isTight ? '12px' : '12.5px',
              fontStyle: 'italic',
              fontWeight: 600,
              lineHeight: 1.28,
              color: dangerLastLife ? '#B8293D' : '#735318',
            }}
          >
            &ldquo;{ringmasterQuip.quip}&rdquo;
          </div>
        )}

        {/* Dedicated inline editorial Hint strip (S2A-05: NEVER drop hints silently regardless of char length!) */}
        {state.hintRevealed && !isRoundOver && (
          <div
            aria-live="polite"
            style={{
              width: '100%',
              padding: '5px 10px',
              boxSizing: 'border-box',
              backgroundColor: '#E4EDF5',
              borderWidth: '1px',
              borderStyle: 'solid',
              borderColor: PRINT_PALETTE.cobalt,
              borderRadius: '3px',
              fontSize: '12.5px',
              fontWeight: 600,
              lineHeight: 1.3,
              color: PRINT_PALETTE.cobalt,
              textAlign: 'center',
            }}
          >
            Hint: {entry.hint}
          </div>
        )}

        {/* Word-Boundary-Safe Hand-Ruled Phrase Blanks (NEVER splits a word across two lines!) */}
        <div
          aria-label="Secret phrase"
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'center',
            rowGap: isTight ? '8px' : '12px',
            columnGap: isTight ? '12px' : '16px',
            padding: '4px 2px',
          }}
        >
          {words.map((word, wIdx) => (
            <div
              key={`${wIdx}-${word}`}
              style={{
                display: 'inline-flex',
                flexWrap: 'nowrap',
                alignItems: 'flex-end',
                gap: '3px',
                whiteSpace: 'nowrap',
              }}
            >
              {word.split('').map((ch, cIdx) => {
                const isAlpha = /^[A-Z]$/.test(ch);
                if (!isAlpha) {
                  return (
                    <span
                      key={cIdx}
                      style={{
                        fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                        fontSize: `${slotFontPx}px`,
                        fontWeight: 700,
                        color: PUZZLE_CSS_TOKENS.ink,
                        paddingBottom: '2px',
                      }}
                    >
                      {ch}
                    </span>
                  );
                }

                const isGuessed = guessedSet.has(ch);
                // Zero-spoiler law: NEVER reveal unguessed letters on loss so the player can retry cleanly!
                const visibleChar = isGuessed ? ch : '';
                const isJustPopped = lastHitLetter === ch;

                return (
                  <span
                    key={cIdx}
                    style={{
                      width: `${slotW}px`,
                      height: `${Math.round(slotW * 1.18)}px`,
                      borderBottom: `2px solid ${
                        state.status === 'won'
                          ? PRINT_PALETTE.pressGreen
                          : state.status === 'lost' && !isGuessed
                            ? PRINT_PALETTE.vermilion
                            : PUZZLE_CSS_TOKENS.ink
                      }`,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontFamily: PRINT_TYPOGRAPHY.uiFamily,
                      fontSize: `${slotFontPx}px`,
                      fontWeight: 700,
                      lineHeight: 1,
                      color:
                        state.status === 'won'
                          ? PRINT_PALETTE.pressGreen
                          : PUZZLE_CSS_TOKENS.ink,
                      animation: isJustPopped ? 'fb-hm-pop 280ms ease-out' : 'none',
                    }}
                  >
                    {visibleChar}
                  </span>
                );
              })}
            </div>
          ))}
        </div>

        {/* Post-Round Action Bar FIRST so Shell Win Drawer NEVER covers Next Phrase →! */}
        {isRoundOver && (
          <div
            data-hangman-postround="true"
            style={{
              padding: isLandscape ? '6px 8px' : '8px 10px',
              width: '100%',
              boxSizing: 'border-box',
              textAlign: 'center',
              backgroundColor: PUZZLE_CSS_TOKENS.paperWarm,
              borderWidth: '1.5px',
              borderStyle: 'solid',
              borderColor: '#C9A045',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'center',
                flexWrap: 'wrap',
                gap: '8px',
                marginBottom: isLandscape ? '4px' : '6px',
              }}
            >
              {state.status === 'lost' && (
                <button
                  type="button"
                  onClick={handleRetryPhrase}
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
                  onClick={handleNextPhrase}
                  style={{
                    minHeight: '44px',
                    padding: '0 14px',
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
                    cursor: 'pointer',
                  }}
                >
                  Next Phrase ({((state.entryIndex + 1) % puzzle.entries.length) + 1}/
                  {puzzle.entries.length}) →
                </button>
              )}
            </div>
            <div
              style={{
                fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                fontSize: '14.5px',
                fontWeight: 700,
                color:
                  state.status === 'won' ? PRINT_PALETTE.pressGreen : PRINT_PALETTE.vermilion,
              }}
            >
              {isVol1Ringmaster
                ? state.status === 'won'
                  ? state.wrongGuesses === 0
                    ? VOL1_LIVING_WORLD_WIT.ringmasterQuips.win
                    : (() => {
                        const wordCount =
                          (['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six'][remainingTries] ??
                            String(remainingTries));
                        return `${wordCount} ${remainingTries === 1 ? 'bolt' : 'bolts'} held — take a bow!`;
                      })()
                  : VOL1_LIVING_WORLD_WIT.ringmasterQuips.splash
                : isVol4MaitreD
                  ? state.status === 'won'
                    ? 'Cloche Steady!'
                    : 'Cloche Tumbled!'
                  : isVol3Maestra
                    ? outcomeWitLine ??
                      (state.status === 'won' ? 'Encore Solved!' : 'Needle Skipped!')
                    : state.status === 'won'
                      ? 'Crisply Solved!'
                      : 'Out of Bolts!'}
            </div>
            <div
              data-hangman-postround-body="true"
              style={{
                fontSize: '12.5px',
                color: PUZZLE_CSS_TOKENS.ink,
                marginTop: '3px',
                lineHeight: 1.3,
              }}
            >
              {state.status === 'won'
                ? entry.flavorNote
                : isVol4MaitreD
                  ? 'The silver cloche tumbled into the velvet booth — reset the emerald jewels and try again!'
                  : isVol3Maestra
                    ? 'Needle skipped! The brass horn kept the secret — reset the pins and try again!'
                    : isVol1Ringmaster || puzzle.id.startsWith('v2-')
                      ? 'Ker-splosh! The octopus kept the secret — dry off and try again!'
                      : 'Out of bolts! The secret phrase stays locked — reset and try again!'}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
