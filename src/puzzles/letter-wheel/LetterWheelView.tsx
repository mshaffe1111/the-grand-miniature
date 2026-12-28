import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PUZZLE_CSS_TOKENS } from '../shared/puzzleThemeVars';
import { useStaleSolvedSelfHeal } from '../shared/useStaleSolvedSelfHeal';
import {
  guardSavedStateForBoard,
  resolveSavedEntryIndex,
  sanitizeBoardTitle,
  withBoardSaveStamp,
} from '../shared/saveHygiene';
import { notifyBoardSolved, useBoardSessionBridge } from '../shared/boardSessionBridge';
import {
  PRINT_PALETTE,
  PRINT_TYPOGRAPHY,
  type PuzzlePageProps,
} from '../../contracts';
import {
  appendLetterWheelChar,
  applyLetterWheelHint,
  backspaceLetterWheel,
  createInitialLetterWheelState,
  evaluateLetterWheelProgress,
  getActiveHive,
  getLetterWheelSeedData,
  hydrateLetterWheelState,
  isLetterWheelPangram,
  LETTER_WHEEL_WIT,
  resolveLetterWheelRanks,
  sanitizeLetterWheelHive,
  shuffleLetterWheelOuter,
  submitLetterWheelWord,
  type LetterWheelData,
  type LetterWheelState,
} from './engine';
import {
  getCachedLazyLetterWheelHives,
  isCampaignPuzzleId,
  loadLazyLetterWheelHives,
  useLazyReplayExtras,
} from '../content/lazyReplayLoader';

const HEX_CLIP_PATH = 'polygon(25% 4%, 75% 4%, 98% 50%, 75% 96%, 25% 96%, 2% 50%)';

/** 6 regular honeycomb petal angles around the center gold hexagon */
const PETAL_ANGLES_DEG = [-90, -30, 30, 90, 150, 210] as const;

export const LetterWheelView: React.FC<PuzzlePageProps<LetterWheelData, LetterWheelState>> = ({
  puzzle,
  savedState,
  solved: externalSolved,
  viewportMode,
  onStateChange,
  onKeyboardSpecChange,
  onCapabilitiesChange,
  onContextStripChange,
  onPlayFoley,
  onSolved,
  registerHandle,
}) => {
  const baseData = useMemo(() => getLetterWheelSeedData(puzzle), [puzzle]);
  const { extras: wave5Hives, loading: lazyLoading } = useLazyReplayExtras(
    isCampaignPuzzleId(puzzle.id),
    () => getCachedLazyLetterWheelHives(),
    () => loadLazyLetterWheelHives(),
    `letter-wheel-lazy:${puzzle.id}`,
  );
  const fullData = useMemo(() => {
    if (wave5Hives.length === 0) return baseData;
    const seen = new Set(baseData.hives.map((h) => h.id));
    const extras = wave5Hives
      .filter((h) => !seen.has(h.id))
      .map((h) => sanitizeLetterWheelHive(h));
    if (extras.length === 0) return baseData;
    return {
      ...baseData,
      hives: [...baseData.hives, ...extras],
    };
  }, [baseData, wave5Hives]);
  const hydrateGuardedWheel = useCallback(
    (saved: LetterWheelState | null | undefined): LetterWheelState => {
      const typed = saved as (LetterWheelState & { boardId?: string }) | null | undefined;
      const idx = resolveSavedEntryIndex(
        fullData.hives,
        (h) => h.id,
        typed,
        typed?.hiveIndex ?? 0,
      );
      const targetBoardId = getActiveHive(fullData, idx).id;
      const guarded = guardSavedStateForBoard(saved, targetBoardId);
      return hydrateLetterWheelState(fullData, guarded, guarded ? idx : 0);
    },
    [fullData],
  );
  const [state, setState] = useState<LetterWheelState>(() => hydrateGuardedWheel(savedState));
  const deepHiveHydratedForRef = useRef<string | null>(null);
  useEffect(() => {
    if (lazyLoading || deepHiveHydratedForRef.current === puzzle.id) return;
    deepHiveHydratedForRef.current = puzzle.id;
    const typed = savedState as (LetterWheelState & { boardId?: string }) | null | undefined;
    const savedIdx = resolveSavedEntryIndex(
      fullData.hives,
      (h) => h.id,
      typed,
      typed?.hiveIndex ?? 0,
    );
    if (savedIdx >= baseData.hives.length && savedIdx < fullData.hives.length) {
      const next = hydrateGuardedWheel(savedState);
      setState(next);
      stateRef.current = next;
      fullDataRef.current = fullData;
      solvedFiredRef.current = evaluateLetterWheelProgress(next, fullData).isMastered;
    }
  }, [baseData.hives.length, fullData, hydrateGuardedWheel, lazyLoading, puzzle.id, savedState]);

  const activeHive = useMemo(() => getActiveHive(fullData, state.hiveIndex), [fullData, state.hiveIndex]);
  const ranks = useMemo(() => resolveLetterWheelRanks(fullData), [fullData]);
  const progress = useMemo(
    () => evaluateLetterWheelProgress(state, fullData),
    [fullData, state],
  );

  const [toastText, setToastText] = useState<string>('');
  const [toastTone, setToastTone] = useState<'gold' | 'emerald' | 'crimson'>('gold');
  const [shaking, setShaking] = useState(false);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const [containerHeight, setContainerHeight] = useState<number>(0);
  const stateRef = useRef(state);
  stateRef.current = state;
  const fullDataRef = useRef(fullData);
  fullDataRef.current = fullData;

  const savedWheelBoardId = (savedState as (LetterWheelState & { boardId?: string }) | null)?.boardId;
  useStaleSolvedSelfHeal({
    externalSolved,
    isSolvedNow: progress.isMastered,
    healKey: `${puzzle.id}:${state.hiveIndex}`,
    getEnvelope: () =>
      withBoardSaveStamp(
        stateRef.current,
        getActiveHive(fullDataRef.current, stateRef.current.hiveIndex).id,
      ),
    getProgressPercent: () =>
      evaluateLetterWheelProgress(stateRef.current, fullDataRef.current).percentToMaster,
    onStateChange,
    paused:
      lazyLoading &&
      ((savedState?.hiveIndex ?? 0) >= baseData.hives.length ||
        Boolean(savedWheelBoardId && !baseData.hives.some((h) => h.id === savedWheelBoardId))),
  });
  const solvedFiredRef = useRef(progress.isMastered);
  const startedAtRef = useRef(Date.now());
  const prevSavedStateRef = useRef<LetterWheelState | null | undefined>(savedState);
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

  const hydratedPuzzleIdRef = useRef<string>(puzzle.id);
  useEffect(() => {
    if (hydratedPuzzleIdRef.current === puzzle.id) return;
    hydratedPuzzleIdRef.current = puzzle.id;
    clearTimers();
    const next = hydrateGuardedWheel(savedState);
    setState(next);
    stateRef.current = next;
    fullDataRef.current = fullData;
    setToastText('');
    setShaking(false);
    solvedFiredRef.current = evaluateLetterWheelProgress(next, fullData).isMastered;
    startedAtRef.current = Date.now();
    prevSavedStateRef.current = savedState;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [puzzle.id]);

  // Guard against external Shell Clear Page / Play Again deleting savedState directly
  useEffect(() => {
    const prevSaved = prevSavedStateRef.current;
    prevSavedStateRef.current = savedState;
    const hasProgress =
      stateRef.current.foundWords.length > 0 ||
      stateRef.current.currentInput.length > 0 ||
      stateRef.current.hiveIndex > 0 ||
      solvedFiredRef.current;
    if (prevSaved != null && savedState == null && hasProgress) {
      clearTimers();
      solvedFiredRef.current = false;
      setToastText('');
      setShaking(false);
      startedAtRef.current = Date.now();
      const fresh = createInitialLetterWheelState(fullDataRef.current, stateRef.current.hiveIndex);
      stateRef.current = fresh;
      setState(fresh);
    }
  }, [clearTimers, savedState]);

  // Tactile 7-tile honeycomb wheel — zero OS keyboard needed!
  useEffect(() => {
    onKeyboardSpecChange({ kind: 'none' });
  }, [onKeyboardSpecChange]);

  const showToast = useCallback(
    (msg: string, tone: 'gold' | 'emerald' | 'crimson', ms = 2200) => {
      setToastText(msg);
      setToastTone(tone);
      schedule(() => {
        setToastText((cur) => (cur === msg ? '' : cur));
      }, ms);
    },
    [schedule],
  );

  const persistState = useCallback(
    (next: LetterWheelState) => {
      const data = fullDataRef.current;
      stateRef.current = next;
      setState(next);
      const prog = evaluateLetterWheelProgress(next, data);
      onStateChange(
        withBoardSaveStamp(next, getActiveHive(data, next.hiveIndex).id),
        prog.percentToMaster,
      );
    },
    [onStateChange],
  );

  const handleSubmit = useCallback(() => {
    const data = fullDataRef.current;
    const hive = getActiveHive(data, stateRef.current.hiveIndex);
    const { state: next, outcome } = submitLetterWheelWord(stateRef.current, data);

    if (outcome.kind === 'accepted') {
      persistState(next);
      if (outcome.isPangram) {
        onPlayFoley('success_chime');
        showToast(`★ PANGRAM! ${outcome.word} (+${outcome.points} pts)`, 'gold', 2800);
      } else {
        onPlayFoley('reveal_pop', {
          pitchRate: Math.min(1.35, 1.0 + outcome.points * 0.03),
        });
        showToast(`${outcome.word} +${outcome.points} ${outcome.points === 1 ? 'pt' : 'pts'}`, 'emerald', 1500);
      }

      if (outcome.reachedMasterRank && !solvedFiredRef.current) {
        solvedFiredRef.current = true;
        const hiveWinLine =
          LETTER_WHEEL_WIT.byHiveId[hive.id] ??
          `Reached ${resolveLetterWheelRanks(data)[3]?.label ?? 'Watchmaker'} rank on ${hive.title}!`;
        notifyBoardSolved(onSolved, {
          puzzleId: puzzle.id,
          boardId: hive.id,
          difficulty: 'medium',
          elapsedMs: Date.now() - startedAtRef.current,
          hintsUsed: next.hintsUsed,
          summaryLine: hiveWinLine,
        });
      }
      return;
    }

    onPlayFoley('error_thud');
    setShaking(true);
    schedule(() => setShaking(false), 340);
    persistState(next);

    if (outcome.kind === 'too-short') {
      showToast(LETTER_WHEEL_WIT.tooShort, 'crimson', 1900);
    } else if (outcome.kind === 'missing-center') {
      showToast(LETTER_WHEEL_WIT.missingCenter, 'crimson', 2000);
    } else if (outcome.kind === 'already-found') {
      showToast(LETTER_WHEEL_WIT.alreadyFound, 'crimson', 1900);
    } else if (outcome.kind === 'invalid-letters') {
      showToast('Use only the seven brass wheel letters.', 'crimson', 1800);
    } else {
      showToast(`"${outcome.word}" isn't in this hive's lexicon.`, 'crimson', 1800);
    }
  }, [onPlayFoley, onSolved, persistState, puzzle.id, schedule, showToast]);

  // Physical PC keyboard support (A-Z wheel letters, Backspace, Enter, Space to shuffle!)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
      if (/^[a-zA-Z]$/.test(e.key)) {
        const next = appendLetterWheelChar(stateRef.current, fullDataRef.current, e.key);
        if (next !== stateRef.current) {
          e.preventDefault();
          const curHive = fullDataRef.current.hives[stateRef.current.hiveIndex] ?? fullDataRef.current.hives[0];
          onPlayFoley('ivory_tile_clack', {
            volume: 0.74,
            pitchRate: e.key.toUpperCase() === curHive?.center ? 1.08 : 1.0,
          });
          persistState(next);
        }
      } else if (e.key === 'Backspace' || e.key === 'Delete') {
        const next = backspaceLetterWheel(stateRef.current);
        if (next !== stateRef.current) {
          e.preventDefault();
          onPlayFoley('key_backspace');
          persistState(next);
        }
      } else if (e.key === 'Enter') {
        if (stateRef.current.currentInput.length > 0) {
          e.preventDefault();
          handleSubmit();
        }
      } else if (e.key === ' ') {
        e.preventDefault();
        onPlayFoley('page_flip');
        persistState(shuffleLetterWheelOuter(stateRef.current));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleSubmit, onPlayFoley, persistState]);

  useEffect(() => {
    onCapabilitiesChange({
      canUndo: false,
      canRedo: false,
      canHint: !progress.isCompleteHive,
      isZoomed: false,
    });
  }, [onCapabilitiesChange, progress.isCompleteHive]);

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const sync = () => {
      const h = Math.floor(el.getBoundingClientRect().height);
      if (h > 0) {
        setContainerHeight((prev) => (prev === h ? prev : h));
      }
    };
    sync();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const isTight = viewportMode === 'portrait-tight';
  const isLandscape = viewportMode === 'landscape';
  const isCompactVertical =
    !isLandscape &&
    ((containerHeight > 0 && containerHeight < 465) || (isTight && progress.isMastered));
  const wheelTag = '';
  const rankHeaderLabel = `${progress.rank.label.toUpperCase()}${wheelTag}`;
  const hiveInstructionText = progress.isMastered
    ? progress.prestigeNextRank
      ? `${activeHive.title} stamped! Keep hunting (${progress.pointsToPrestige} pts to ${progress.prestigeNextRank.label}) or jump to Next Hive.`
      : `${activeHive.title} mastered! Keep hunting or switch hives.`
    : `Build 4+ letter words using "${activeHive.center}" every time.`;

  // In Landscape (844x390), integrate the APPRENTICE · #1/5 rank/progress header cleanly into the
  // right-hand workbench panel and suppress the detached Shell context column so there is zero floating box!
  useEffect(() => {
    if (isLandscape) {
      onContextStripChange(null);
      return;
    }
    onContextStripChange({
      label: rankHeaderLabel,
      text: hiveInstructionText,
      counter: `${progress.score} pts`,
    });
  }, [
    hiveInstructionText,
    isLandscape,
    onContextStripChange,
    progress.score,
    rankHeaderLabel,
  ]);

  const handleJumpToHive = useCallback(
    (targetIdx: number) => {
      if (fullData.hives.length === 0) return;
      const clampedIdx = Math.min(Math.max(0, targetIdx), fullData.hives.length - 1);
      clearTimers();
      solvedFiredRef.current = false;
      setToastText('');
      setShaking(false);
      startedAtRef.current = Date.now();
      onPlayFoley('page_flip');
      persistState(createInitialLetterWheelState(fullData, clampedIdx));
    },
    [clearTimers, fullData, onPlayFoley, persistState],
  );

  const handlePlayNextHive = useCallback(() => {
    if (fullData.hives.length <= 1) return;
    const nextIdx = (stateRef.current.hiveIndex + 1) % fullData.hives.length;
    handleJumpToHive(nextIdx);
  }, [fullData.hives.length, handleJumpToHive]);

  const wheelSummaryItems = useMemo(
    () =>
      fullData.hives.map((h, idx) => ({
        index: idx,
        id: h.id,
        title: sanitizeBoardTitle(h.title) || `Hive #${idx + 1}`,
        solved: idx === state.hiveIndex && progress.isMastered,
      })),
    [fullData.hives, progress.isMastered, state.hiveIndex],
  );

  useBoardSessionBridge({
    puzzleId: puzzle.id,
    currentIndex: state.hiveIndex,
    items: wheelSummaryItems,
    isCurrentSolved: progress.isMastered,
    lazyLoading,
    onJumpToBoard: handleJumpToHive,
  });

  useEffect(() => {
    registerHandle({
      requestHint() {
        const { state: next, hintMessage } = applyLetterWheelHint(
          stateRef.current,
          fullDataRef.current,
        );
        if (!hintMessage) return;
        onPlayFoley('hint_rustle');
        persistState(next);
        showToast(hintMessage, 'gold', 2600);
      },
      undo() {
        // Use Delete / Clear for current word
      },
      redo() {
        // Not applicable
      },
      reset() {
        clearTimers();
        solvedFiredRef.current = false;
        setToastText('');
        setShaking(false);
        startedAtRef.current = Date.now();
        onPlayFoley('page_flip');
        persistState(createInitialLetterWheelState(fullDataRef.current, stateRef.current.hiveIndex));
      },
      zoomReset() {
        // Fits natively
      },
    });
    return () => registerHandle(null);
  }, [clearTimers, onPlayFoley, persistState, registerHandle, showToast]);

  const hexW = isCompactVertical ? 50 : isLandscape ? 54 : isTight ? 54 : 62;
  const hexH = isCompactVertical ? 44 : Math.round(hexW * 0.88);
  const orbitR = isCompactVertical ? 45 : Math.round(hexW * 0.94);
  const wheelBox = orbitR * 2 + hexW + (isCompactVertical ? 6 : 10);
  const centerXY = wheelBox / 2;

  const tapLetter = (letter: string) => {
    const next = appendLetterWheelChar(stateRef.current, fullDataRef.current, letter);
    if (next !== stateRef.current) {
      onPlayFoley('ivory_tile_clack', {
      volume: 0.74,
      pitchRate: letter === activeHive.center ? 1.08 : 1.0,
    });
      persistState(next);
    }
  };

  return (
    <div
      ref={rootRef}
      style={{
        display: 'flex',
        flexDirection: isLandscape ? 'row' : 'column',
        alignItems: 'center',
        justifyContent: isLandscape ? 'center' : 'flex-start',
        gap: isLandscape ? '14px' : isCompactVertical ? '4px' : isTight ? '5px' : '8px',
        width: '100%',
        height: '100%',
        padding: isTight ? '3px 6px' : '6px 10px',
        boxSizing: 'border-box',
        backgroundColor: PUZZLE_CSS_TOKENS.paper,
        color: PUZZLE_CSS_TOKENS.ink,
        fontFamily: PRINT_TYPOGRAPHY.uiFamily,
        userSelect: 'none',
        overflow: 'hidden',
      }}
    >
      <style>{`
        @keyframes fb-lw-shake {
          0%, 100% { transform: translateX(0); }
          25% { transform: translateX(-6px); }
          50% { transform: translateX(6px); }
          75% { transform: translateX(-4px); }
        }
      `}</style>

      {/* Left / Top: Sculpted Walnut & Brass Honeycomb Astrolabe Wheel */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: isCompactVertical ? '3px' : isTight || isLandscape ? '4px' : '6px',
          flexShrink: 0,
        }}
      >
        {/* Live Typed Word Display + Feedback Hairline */}
        <div
          aria-live="polite"
          data-wheel-input="true"
          style={{
            minHeight: isCompactVertical ? '28px' : '34px',
            minWidth: '210px',
            padding: isCompactVertical ? '1px 10px' : '2px 12px',
            borderBottomWidth: '2px',
            borderBottomStyle: 'solid',
            borderBottomColor: shaking ? PRINT_PALETTE.vermilion : '#9B7426',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontFamily: PRINT_TYPOGRAPHY.displayFamily,
            fontSize: isCompactVertical ? '19px' : '22px',
            fontWeight: 900,
            letterSpacing: '0.12em',
            animation: shaking ? 'fb-lw-shake 320ms ease-in-out' : 'none',
          }}
        >
          {state.currentInput ? (
            state.currentInput.split('').map((ch, idx) => (
              <span
                key={idx}
                style={{
                  color: ch === activeHive.center ? '#A66F0A' : PUZZLE_CSS_TOKENS.ink,
                }}
              >
                {ch}
              </span>
            ))
          ) : (
            <span
              style={{
                fontFamily: PRINT_TYPOGRAPHY.uiFamily,
                fontSize: '12.5px',
                fontWeight: 600,
                letterSpacing: '0.02em',
                color: PUZZLE_CSS_TOKENS.graphite,
                opacity: 0.78,
              }}
            >
              Tap petals to form a word…
            </span>
          )}
        </div>

        <div
          aria-live="polite"
          data-wheel-toast="true"
          style={{
            minHeight: isCompactVertical ? (toastText ? '16px' : '2px') : '20px',
            fontSize: '12px',
            fontWeight: 700,
            textAlign: 'center',
            color:
              toastTone === 'crimson'
                ? PRINT_PALETTE.vermilion
                : toastTone === 'emerald'
                  ? PRINT_PALETTE.pressGreen
                  : '#8F5E1E',
          }}
        >
          {toastText}
        </div>

        {/* Walnut & Burnished-Brass Honeycomb Medallion */}
        <div
          data-bezel="walnut-brass"
          style={{
            padding: isCompactVertical ? '4px' : isTight || isLandscape ? '6px' : '9px',
            borderRadius: '50%',
            background: 'linear-gradient(155deg, #3D2B1F 0%, #2A1D15 55%, #37261A 100%)',
            borderWidth: '2px',
            borderStyle: 'solid',
            borderColor: '#C9A045',
            boxShadow:
              'inset 0 1px 0 rgba(255, 240, 198, 0.28), 0 0 0 1.5px #735318, 0 8px 20px rgba(28, 27, 25, 0.22)',
          }}
        >
          <div
            role="group"
            aria-label={`${activeHive.title} letter wheel`}
            style={{
              position: 'relative',
              width: `${wheelBox}px`,
              height: `${wheelBox}px`,
              borderRadius: '50%',
              backgroundColor: '#F5EFE2',
              borderWidth: '1px',
              borderStyle: 'solid',
              borderColor: '#9B7426',
              boxShadow: 'inset 0 2px 8px rgba(28, 27, 25, 0.12)',
            }}
          >
            {/* Center Burnished Gold Jewel Hexagon */}
            <button
              type="button"
              data-wheel-center={activeHive.center}
              aria-label={`Center required letter ${activeHive.center}`}
              onClick={() => tapLetter(activeHive.center)}
              style={{
                position: 'absolute',
                left: `${centerXY - hexW / 2}px`,
                top: `${centerXY - hexH / 2}px`,
                width: `${hexW}px`,
                height: `${hexH}px`,
                clipPath: HEX_CLIP_PATH,
                border: 'none',
                padding: 0,
                background: 'linear-gradient(155deg, #F4C44E 0%, #D4941E 100%)',
                color: PUZZLE_CSS_TOKENS.ink,
                fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                fontSize: `${isTight || isLandscape ? 21 : 24}px`,
                fontWeight: 900,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
            >
              {activeHive.center}
            </button>

            {/* 6 Ivory Outer Honeycomb Petals */}
            {state.outerOrder.slice(0, 6).map((letter, idx) => {
              const rad = (PETAL_ANGLES_DEG[idx] * Math.PI) / 180;
              const px = centerXY + Math.cos(rad) * orbitR;
              const py = centerXY + Math.sin(rad) * orbitR;
              return (
                <button
                  key={`${idx}-${letter}`}
                  type="button"
                  data-wheel-outer={letter}
                  aria-label={`Outer letter ${letter}`}
                  onClick={() => tapLetter(letter)}
                  style={{
                    position: 'absolute',
                    left: `${px - hexW / 2}px`,
                    top: `${py - hexH / 2}px`,
                    width: `${hexW}px`,
                    height: `${hexH}px`,
                    clipPath: HEX_CLIP_PATH,
                    border: 'none',
                    padding: 0,
                    background: 'linear-gradient(155deg, #FAF6EC 0%, #E7DCC5 100%)',
                    color: PUZZLE_CSS_TOKENS.ink,
                    fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                    fontSize: `${isTight || isLandscape ? 20 : 22}px`,
                    fontWeight: 800,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                  }}
                >
                  {letter}
                </button>
              );
            })}
          </div>
        </div>

        {/* >= 44px Wheel Action Bar: Clear · Shuffle · Submit */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
            width: '100%',
            maxWidth: '300px',
          }}
        >
          <button
            type="button"
            data-wheel-delete="true"
            disabled={state.currentInput.length === 0}
            onClick={() => {
              onPlayFoley('key_backspace');
              persistState(backspaceLetterWheel(stateRef.current));
            }}
            style={{
              minHeight: '44px',
              flex: 1,
              padding: '0 10px',
              borderWidth: '1.5px',
              borderStyle: 'solid',
              borderColor: state.currentInput.length > 0 ? PUZZLE_CSS_TOKENS.ink : '#9E9382',
              backgroundColor: state.currentInput.length > 0 ? PUZZLE_CSS_TOKENS.paper : '#F2ECE0',
              color: state.currentInput.length > 0 ? PUZZLE_CSS_TOKENS.ink : '#5B554A',
              fontFamily: PRINT_TYPOGRAPHY.uiFamily,
              fontSize: '13px',
              fontWeight: 700,
              cursor: state.currentInput.length > 0 ? 'pointer' : 'default',
            }}
          >
            Delete
          </button>
          <button
            type="button"
            data-wheel-shuffle="true"
            onClick={() => {
              onPlayFoley('page_flip');
              persistState(shuffleLetterWheelOuter(stateRef.current));
            }}
            style={{
              minHeight: '44px',
              flex: 1,
              padding: '0 10px',
              borderWidth: '1.5px',
              borderStyle: 'solid',
              borderColor: '#9B7426',
              backgroundColor: '#EFE4CE',
              color: '#5A3E10',
              fontFamily: PRINT_TYPOGRAPHY.displayFamily,
              fontSize: '13px',
              fontWeight: 800,
              cursor: 'pointer',
            }}
          >
            Shuffle
          </button>
          <button
            type="button"
            data-wheel-submit="true"
            disabled={state.currentInput.length === 0}
            onClick={handleSubmit}
            style={{
              minHeight: '44px',
              flex: 1.15,
              padding: '0 12px',
              borderWidth: '1.5px',
              borderStyle: 'solid',
              borderColor:
                state.currentInput.length > 0 ? PRINT_PALETTE.pressGreen : '#9E9382',
              backgroundColor:
                state.currentInput.length > 0 ? PRINT_PALETTE.pressGreen : '#F2ECE0',
              color: state.currentInput.length > 0 ? PRINT_PALETTE.inkOnAccent : '#5B554A',
              fontFamily: PRINT_TYPOGRAPHY.uiFamily,
              fontSize: '13px',
              fontWeight: 700,
              cursor: state.currentInput.length > 0 ? 'pointer' : 'default',
            }}
          >
            Enter
          </button>
        </div>
      </div>

      {/* Right / Bottom: Integrated Rank/Progress Header + Stepped 4-Tier Rank Meter + Found Words Collector Ledger */}
      <div
        data-wheel-workbench-panel="true"
        style={{
          flex: '1 1 0',
          minWidth: 0,
          minHeight: 0,
          width: isLandscape ? 'auto' : '100%',
          maxWidth: isLandscape ? '416px' : '400px',
          height: isLandscape ? '100%' : 'auto',
          maxHeight: isLandscape
            ? containerHeight > 0
              ? `${Math.max(240, containerHeight - 12)}px`
              : '352px'
            : 'none',
          display: 'flex',
          flexDirection: 'column',
          gap: isLandscape ? '8px' : isCompactVertical ? '4px' : '6px',
          borderTopWidth: isLandscape ? '0px' : '1.5px',
          borderLeftWidth: isLandscape ? '1.5px' : '0px',
          borderRightWidth: '0px',
          borderBottomWidth: '0px',
          borderStyle: 'solid',
          borderTopColor: '#C9A045',
          borderLeftColor: '#C9A045',
          borderRightColor: 'transparent',
          borderBottomColor: 'transparent',
          paddingTop: isLandscape ? '2px' : isCompactVertical ? '4px' : '6px',
          paddingLeft: isLandscape ? '14px' : '2px',
          boxSizing: 'border-box',
        }}
      >
        {/* Landscape Integrated Editorial Header (replaces awkward detached Shell floating box!) */}
        {isLandscape && (
          <div
            data-wheel-landscape-header="true"
            style={{
              flexShrink: 0,
              borderLeftWidth: '2.5px',
              borderLeftStyle: 'solid',
              borderLeftColor: '#9B7426',
              backgroundColor: '#F1E9D8',
              padding: '6px 10px',
              display: 'flex',
              flexDirection: 'column',
              gap: '2px',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'baseline',
                justifyContent: 'space-between',
                gap: '8px',
              }}
            >
              <span
                style={{
                  fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                  fontSize: '12.5px',
                  fontWeight: 800,
                  letterSpacing: '0.06em',
                  color: '#5A3E10',
                }}
              >
                {rankHeaderLabel}
              </span>
              <span
                style={{
                  fontSize: '12px',
                  fontWeight: 800,
                  color: PUZZLE_CSS_TOKENS.ink,
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {progress.score} pts
              </span>
            </div>
            <span
              style={{
                fontSize: '12px',
                lineHeight: 1.3,
                color: '#463F34',
                fontWeight: 500,
              }}
            >
              {hiveInstructionText}
            </span>
          </div>
        )}

        {/* Stepped Rank Meter (Apprentice -> Cartographer -> Clockmaster -> Grand Architect) */}
        <div
          data-wheel-rank={progress.rank.label}
          style={{ display: 'flex', flexDirection: 'column', gap: '4px', flexShrink: 0 }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'baseline',
              justifyContent: 'space-between',
              gap: '6px',
            }}
          >
            <span
              style={{
                fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                fontSize: isLandscape ? '12.5px' : '13.5px',
                fontWeight: 800,
                color: '#5A3E10',
              }}
            >
              {isLandscape
                ? activeHive.title
                : `${progress.rank.label} · ${progress.score} pts`}
            </span>
            <span
              style={{
                fontSize: '12px',
                fontWeight: 700,
                color: PUZZLE_CSS_TOKENS.graphite,
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              {progress.nextRank
                ? `${progress.pointsToNextRank} to ${progress.nextRank.label}`
                : progress.totalPangrams > 0
                  ? `★ ${progress.pangramsFound.length}/${progress.totalPangrams} pangrams`
                  : `${state.foundWords.length}/${activeHive.validWords.length} words`}
            </span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: `repeat(${ranks.length}, 1fr)`, gap: '4px' }}>
            {ranks.map((r, idx) => {
              const reached = idx <= progress.rankIndex;
              return (
                <div
                  key={r.id}
                  style={{
                    height: '6px',
                    backgroundColor: reached
                      ? idx === ranks.length - 1
                        ? PRINT_PALETTE.pressGreen
                        : '#C9A045'
                      : '#DFD5C0',
                    transition: 'background-color 220ms ease',
                  }}
                />
              );
            })}
          </div>
        </div>

        {/* Crisp Editorial "Found Words (N)" Collector Header Strip */}
        <div
          data-wheel-found-header="true"
          style={{
            flexShrink: 0,
            display: 'flex',
            alignItems: 'baseline',
            justifyContent: 'space-between',
            gap: '8px',
            borderBottomWidth: '1px',
            borderBottomStyle: 'solid',
            borderBottomColor: '#D4C7AC',
            paddingBottom: '3px',
            marginTop: '1px',
          }}
        >
          <span
            style={{
              fontFamily: PRINT_TYPOGRAPHY.displayFamily,
              fontSize: '12px',
              fontWeight: 800,
              letterSpacing: '0.05em',
              textTransform: 'uppercase',
              color: '#4F3913',
            }}
          >
            Found Words ({state.foundWords.length})
          </span>
          <span
            style={{
              fontSize: '12px',
              fontWeight: 600,
              color: PUZZLE_CSS_TOKENS.graphite,
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {state.foundWords.length}/{activeHive.validWords.length} in hive
          </span>
        </div>

        {/* Scrollable Found Word-Bank Tags (Pangrams highlighted with ★ gold rule!) */}
        <div
          data-wheel-wordbank="true"
          style={{
            flex: '1 1 0',
            minHeight: isCompactVertical ? '32px' : '44px',
            overflowY: 'auto',
            display: 'flex',
            flexWrap: 'wrap',
            alignContent: 'flex-start',
            gap: '5px',
            paddingTop: '2px',
          }}
        >
          {state.foundWords.length === 0 ? (
            <div
              style={{
                fontSize: '12px',
                fontStyle: 'italic',
                color: PUZZLE_CSS_TOKENS.graphite,
              }}
            >
              {activeHive.flavorNote ?? `Find 4+ letter words using "${activeHive.center}".`}
            </div>
          ) : (
            state.foundWords.map((word) => {
              const isPan = isLetterWheelPangram(word, activeHive);
              return (
                <span
                  key={word}
                  data-pangram-chip={isPan ? 'true' : undefined}
                  style={{
                    padding: '2px 8px',
                    borderWidth: isPan ? '1.5px' : '1px',
                    borderStyle: 'solid',
                    borderColor: isPan ? '#C9A045' : '#C9BEA7',
                    backgroundColor: isPan ? '#FBF0C9' : PUZZLE_CSS_TOKENS.paperWarm,
                    color: isPan ? '#5A3E10' : PUZZLE_CSS_TOKENS.ink,
                    fontFamily: PRINT_TYPOGRAPHY.uiFamily,
                    fontSize: '12px',
                    fontWeight: isPan ? 800 : 700,
                    letterSpacing: '0.03em',
                  }}
                >
                  {isPan ? `★ ${word}` : word}
                </span>
              );
            })
          )}
        </div>

        {progress.isMastered && fullData.hives.length > 1 && (
          <div style={{ display: 'flex', justifyContent: 'center', flexShrink: 0 }}>
            <button
              type="button"
              data-wheel-next="true"
              data-next-puzzle-btn="true"
              onClick={handlePlayNextHive}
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
                cursor: 'pointer',
              }}
            >
              {state.hiveIndex + 1 < fullData.hives.length
                ? `Next Hive (#${state.hiveIndex + 2}/${fullData.hives.length}) →`
                : `Replay #1/${fullData.hives.length} →`}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
