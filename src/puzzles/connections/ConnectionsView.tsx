import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PUZZLE_CSS_TOKENS } from '../shared/puzzleThemeVars';
import { useStaleSolvedSelfHeal } from '../shared/useStaleSolvedSelfHeal';
import {
  PRINT_PALETTE,
  PRINT_TYPOGRAPHY,
  type ConnectionsData,
  type ConnectionsGroup,
  type PuzzlePageProps,
} from '../../contracts';
import {
  getConnectionsBannerWit,
  getConnectionsTierCelebration,
  matchConnectionsRedHerringTaunt,
} from '../shared/livingWorldWit';
import { getConnectionsReplayPool } from '../shared/vol1ReplayBank';
import {
  getCachedWave5cModule,
  isCampaignPuzzleId,
  loadWave5cModule,
  useLazyReplayExtras,
} from '../content/lazyReplayLoader';
import {
  applyConnectionsHint,
  computeConnectionsProgressPercent,
  createInitialConnectionsState,
  deselectConnectionsWords,
  hydrateConnectionsState,
  shuffleConnectionsBoard,
  submitConnectionsSelection,
  toggleConnectionsWord,
  type ConnectionsState,
} from './engine';

const TIER_EMBLEMS: Record<1 | 2 | 3 | 4, { roman: string; glyph: string; label: string }> = {
  1: { roman: 'I', glyph: '●', label: 'Tier I' },
  2: { roman: 'II', glyph: '✦', label: 'Tier II' },
  3: { roman: 'III', glyph: '◆', label: 'Tier III' },
  4: { roman: 'IV', glyph: '★', label: 'Tier IV' },
};

export const ConnectionsView: React.FC<PuzzlePageProps<ConnectionsData, ConnectionsState>> = ({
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
  const baseReplayPool = useMemo(() => getConnectionsReplayPool(puzzle), [puzzle]);
  const { extras: wave5Connections, loading: lazyLoading } = useLazyReplayExtras(
    isCampaignPuzzleId(puzzle.id),
    () => getCachedWave5cModule()?.getWave5Connections() ?? null,
    () => loadWave5cModule().then((m) => m.getWave5Connections()),
    `conn-w5c:${puzzle.id}`,
  );
  const replayPool = useMemo(() => {
    if (wave5Connections.length === 0) return baseReplayPool;
    const seen = new Set(baseReplayPool.map((b) => b.id));
    return [...baseReplayPool, ...wave5Connections.filter((b) => !seen.has(b.id))];
  }, [baseReplayPool, wave5Connections]);

  const [state, setState] = useState<ConnectionsState>(() => {
    const idx = Math.min(Math.max(0, savedState?.replayIndex ?? 0), replayPool.length - 1);
    return hydrateConnectionsState(replayPool[idx] ?? puzzle, savedState);
  });
  const replayIndex = Math.min(Math.max(0, state.replayIndex ?? 0), replayPool.length - 1);
  const activePuzzle = replayPool[replayIndex] ?? puzzle;

  const deepConnHydratedRef = useRef(false);
  useEffect(() => {
    if (lazyLoading || deepConnHydratedRef.current) return;
    const savedIdx = savedState?.replayIndex ?? 0;
    if (savedIdx >= baseReplayPool.length && savedIdx < replayPool.length) {
      deepConnHydratedRef.current = true;
      const targetBoard = replayPool[savedIdx] ?? puzzle;
      const next = hydrateConnectionsState(targetBoard, savedState);
      setState(next);
      stateRef.current = next;
      activePuzzleRef.current = targetBoard;
    }
  }, [baseReplayPool.length, lazyLoading, puzzle, replayPool, savedState]);

  const [submitting, setSubmitting] = useState(false);
  const [shakingSelection, setShakingSelection] = useState(false);
  const [toastText, setToastText] = useState('');
  const [pinMode, setPinMode] = useState(false);
  const [pinnedWords, setPinnedWords] = useState<string[]>([]);

  const stateRef = useRef(state);
  stateRef.current = state;
  const activePuzzleRef = useRef(activePuzzle);
  activePuzzleRef.current = activePuzzle;
  const solvedFiredRef = useRef(externalSolved);
  const startedAtRef = useRef(Date.now());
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

  useEffect(() => {
    clearTimers();
    const idx = Math.min(Math.max(0, savedState?.replayIndex ?? 0), replayPool.length - 1);
    const targetBoard = replayPool[idx] ?? puzzle;
    const next = hydrateConnectionsState(targetBoard, savedState);
    setState(next);
    stateRef.current = next;
    activePuzzleRef.current = targetBoard;
    setSubmitting(false);
    setShakingSelection(false);
    setToastText('');
    setPinMode(false);
    setPinnedWords([]);
    solvedFiredRef.current = next.status === 'won' || (idx === 0 && externalSolved);
    startedAtRef.current = Date.now();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [puzzle.id]);

  const showToast = useCallback(
    (msg: string, durationMs = 1700) => {
      setToastText(msg);
      schedule(() => {
        setToastText((cur) => (cur === msg ? '' : cur));
      }, durationMs);
    },
    [schedule],
  );

  const persistState = useCallback(
    (next: ConnectionsState, targetBoardOverride?: ConnectionsData) => {
      const targetBoard = targetBoardOverride ?? activePuzzleRef.current;
      stateRef.current = next;
      activePuzzleRef.current = targetBoard;
      setState(next);
      onStateChange(next, computeConnectionsProgressPercent(next, targetBoard));
    },
    [onStateChange],
  );

  useStaleSolvedSelfHeal({
    externalSolved,
    isSolvedNow: state.status === 'won',
    healKey: `${puzzle.id}:${replayIndex}`,
    getEnvelope: () => ({ ...stateRef.current, replayIndex }),
    getProgressPercent: () =>
      computeConnectionsProgressPercent(stateRef.current, activePuzzleRef.current),
    onStateChange,
    paused: lazyLoading && (savedState?.replayIndex ?? 0) >= baseReplayPool.length,
  });

  const handlePlayNextBoard = useCallback(() => {
    if (replayPool.length <= 1) return;
    const nextIdx = (replayIndex + 1) % replayPool.length;
    const nextBoard = replayPool[nextIdx] ?? puzzle;
    clearTimers();
    solvedFiredRef.current = false;
    setSubmitting(false);
    setShakingSelection(false);
    setToastText('');
    setPinMode(false);
    setPinnedWords([]);
    startedAtRef.current = Date.now();
    onPlayFoley('page_flip');
    persistState(createInitialConnectionsState(nextBoard, nextIdx), nextBoard);
  }, [clearTimers, onPlayFoley, persistState, puzzle, replayIndex, replayPool]);

  // Pure 4x4 touch tiles — no bottom Shell keyboard needed
  useEffect(() => {
    onKeyboardSpecChange({ kind: 'none' });
  }, [onKeyboardSpecChange]);

  const isFinished = state.status !== 'playing';
  const remainingMistakes = Math.max(0, activePuzzle.maxMistakes - state.mistakesMade);

  useEffect(() => {
    onCapabilitiesChange({
      canUndo: false,
      canRedo: false,
      canHint: !isFinished && !submitting,
      isZoomed: false,
    });
  }, [isFinished, onCapabilitiesChange, submitting]);

  // Crisp <= 54 char Context Strip prompt (zero mid-word slicing!)
  useEffect(() => {
    const solvedCount = state.solvedGroupIds.length;
    const boardTag = replayIndex > 0 && replayPool.length > 1 ? ` · #${replayIndex + 1}` : '';
    if (state.status === 'won') {
      onContextStripChange({
        label: `CONNECTIONS${boardTag}`,
        text: 'All 4 hidden categories linked cleanly!',
        counter: '4 / 4',
      });
    } else if (state.status === 'lost') {
      onContextStripChange({
        label: `OUT OF TRIES${boardTag}`,
        text: '0 tries left — tap Try Again below.',
        counter: `${solvedCount} / 4`,
      });
    } else {
      onContextStripChange({
        label: replayIndex > 0 ? `BOARD ${replayIndex + 1}/${replayPool.length}` : '4 GROUPS',
        text: 'Group 16 words into 4 matching categories.',
        counter: `${solvedCount} / 4`,
      });
    }
  }, [onContextStripChange, replayIndex, replayPool.length, state.solvedGroupIds.length, state.status]);

  useEffect(() => {
    registerHandle({
      requestHint() {
        if (submitting || stateRef.current.status !== 'playing') return;
        const { state: next, hintedPair } = applyConnectionsHint(
          stateRef.current,
          activePuzzleRef.current,
        );
        if (hintedPair.length > 0) {
          onPlayFoley('hint_rustle');
          persistState(next);
          showToast('Hint: These words share a category!', 2000);
        }
      },
      undo() {
        // Group submissions are committed
      },
      redo() {
        // Group submissions are committed
      },
      reset() {
        clearTimers();
        solvedFiredRef.current = false;
        setSubmitting(false);
        setShakingSelection(false);
        setToastText('');
        setPinMode(false);
        setPinnedWords([]);
        startedAtRef.current = Date.now();
        onPlayFoley('page_flip');
        persistState(createInitialConnectionsState(puzzle, 0), puzzle);
      },
      zoomReset() {
        // Fits natively without zoom
      },
    });
    return () => registerHandle(null);
  }, [clearTimers, onPlayFoley, persistState, puzzle, registerHandle, showToast, submitting]);

  const handleTileTap = (word: string) => {
    if (submitting || isFinished) return;
    if (pinMode) {
      const willPin = !pinnedWords.includes(word);
      setPinnedWords((prev) =>
        prev.includes(word) ? prev.filter((w) => w !== word) : [...prev, word],
      );
      onPlayFoley('pencil_tap', { volume: 0.55, pitchRate: willPin ? 1.18 : 0.92 });
      return;
    }
    const { state: next, outcome } = toggleConnectionsWord(stateRef.current, word);
    if (outcome === 'selected' || outcome === 'deselected') {
      onPlayFoley('ui_click');
      persistState(next);
    } else if (outcome === 'max-selected') {
      onPlayFoley('pencil_tap', { volume: 0.5, pitchRate: 0.9 });
      showToast('Pick 4 words — tap Submit or deselect one.', 1200);
    }
  };

  const handleSubmit = () => {
    if (submitting || stateRef.current.selectedWords.length !== 4) return;
    setSubmitting(true);
    onPlayFoley('pencil_tap', { pitchRate: 1.05 });

    // Anticipation hop wave (340ms) before locking the verdict
    schedule(() => {
      const currentBoard = activePuzzleRef.current;
      const submittedWords = [...stateRef.current.selectedWords];
      const { state: next, outcome } = submitConnectionsSelection(stateRef.current, currentBoard);
      setSubmitting(false);

      if (outcome.kind === 'duplicate') {
        onPlayFoley('ui_click');
        showToast(
          (replayIndex === 0 ? getConnectionsBannerWit(puzzle.id, 'alreadyGuessed') : null) ??
            'Already guessed! (No mistake counted)',
          1800,
        );
        return;
      }

      if (outcome.kind === 'correct') {
        const solvedWordSet = new Set(outcome.group.words);
        setPinnedWords((prev) => prev.filter((w) => !solvedWordSet.has(w)));
        persistState(next);
        const tierLine =
          replayIndex === 0
            ? getConnectionsTierCelebration(puzzle.id, outcome.group.difficulty)
            : outcome.group.explanation;
        if (outcome.isNowSolved) {
          setPinMode(false);
          setToastText('');
          onPlayFoley('success_chime');
          if (!solvedFiredRef.current) {
            solvedFiredRef.current = true;
            onSolved({
              puzzleId: puzzle.id,
              elapsedMs: Date.now() - startedAtRef.current,
              hintsUsed: next.hintsUsed,
              summaryLine:
                tierLine ??
                `All 4 categories solved with ${currentBoard.maxMistakes - next.mistakesMade} tries to spare!`,
            });
          }
        } else {
          if (tierLine) {
            showToast(tierLine, 2100);
          }
          onPlayFoley('reveal_pop', {
            pitchRate: 1.0 + next.solvedGroupIds.length * 0.08,
          });
        }
        return;
      }

      if (outcome.kind === 'wrong') {
        persistState(next);
        setShakingSelection(true);
        onPlayFoley('error_thud');
        schedule(() => setShakingSelection(false), 380);

        const redHerringTaunt =
          replayIndex === 0 ? matchConnectionsRedHerringTaunt(puzzle.id, submittedWords) : null;
        if (redHerringTaunt && !outcome.isNowLost) {
          showToast(redHerringTaunt, 2600);
        } else if (outcome.oneAway && !outcome.isNowLost) {
          showToast(
            (replayIndex === 0 ? getConnectionsBannerWit(puzzle.id, 'oneAway') : null) ??
              'One away…',
            2200,
          );
        } else if (outcome.isNowLost) {
          // Zero-spoiler law + P1-MAJOR-P08-TRIPLECOPY: clear top toast so ONLY the single loss card below displays!
          setToastText('');
        }
      }
    }, 340);
  };

  // Ordered visible solved bands ONLY (Zero-spoiler law: unsolved groups stay hidden on loss!)
  const visibleBands: ConnectionsGroup[] = useMemo(() => {
    const byId = new Map(activePuzzle.groups.map((g) => [g.id, g]));
    return state.solvedGroupIds
      .map((id) => byId.get(id))
      .filter((g): g is ConnectionsGroup => Boolean(g));
  }, [activePuzzle.groups, state.solvedGroupIds]);

  const displayBoardWords = state.boardOrder;

  const isTight = viewportMode === 'portrait-tight';
  const isLandscape = viewportMode === 'landscape';

  const getTileFontPx = (word: string) => {
    const len = word.length;
    if (isTight || isLandscape) {
      if (len >= 9) return 12;
      if (len >= 7) return 12.5;
      return 13.5;
    }
    if (len >= 9) return 12.5;
    if (len >= 7) return 13.5;
    return 14.5;
  };

  const tileHeightPx = isLandscape ? 52 : isTight ? 62 : 70;
  const bandHeightPx = isLandscape ? 54 : isTight ? 62 : 70;

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: isLandscape ? 'row' : 'column',
        alignItems: 'center',
        justifyContent: isLandscape ? 'center' : 'flex-start',
        gap: isLandscape ? '14px' : isTight ? '6px' : '10px',
        width: '100%',
        height: '100%',
        padding: isTight ? '2px 6px' : '6px 10px',
        boxSizing: 'border-box',
        backgroundColor: PUZZLE_CSS_TOKENS.paper,
        color: PUZZLE_CSS_TOKENS.ink,
        fontFamily: PRINT_TYPOGRAPHY.uiFamily,
        userSelect: 'none',
        overflow: 'hidden',
      }}
    >
      <style>{`
        @keyframes fb-conn-hop {
          0%, 100% { transform: translateY(-2px); }
          50% { transform: translateY(-9px); }
        }
        @keyframes fb-conn-shake {
          0%, 100% { transform: translateX(0); }
          22% { transform: translateX(-6px); }
          45% { transform: translateX(6px); }
          68% { transform: translateX(-5px); }
          86% { transform: translateX(5px); }
        }
        @keyframes fb-conn-band-in {
          from { opacity: 0; transform: scale(0.95); }
          to { opacity: 1; transform: scale(1); }
        }
      `}</style>

      {/* Main Board Area */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          width: '100%',
          maxWidth: isLandscape ? '470px' : '440px',
          gap: isTight ? '5px' : '6px',
        }}
      >
        {/* Reserved 26px Editorial Hairline Toast Lane — ZERO layout shift & zero black box */}
        <div
          aria-live="polite"
          style={{
            height: '26px',
            minHeight: '26px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {toastText ? (
            <div
              data-conn-toast="true"
              style={{
                padding: '2px 12px',
                borderRadius: '2px',
                backgroundColor: '#F5EFE2',
                color: PUZZLE_CSS_TOKENS.ink,
                borderTopWidth: '1px',
                borderLeftWidth: '1px',
                borderRightWidth: '1px',
                borderBottomWidth: '2px',
                borderStyle: 'solid',
                borderTopColor: '#D6C8AC',
                borderLeftColor: '#D6C8AC',
                borderRightColor: '#D6C8AC',
                borderBottomColor: '#9B7426',
                fontSize: '12px',
                fontWeight: 700,
                letterSpacing: '0.01em',
              }}
            >
              {toastText}
            </div>
          ) : pinMode && !isFinished ? (
            <div
              data-conn-pin-banner="true"
              style={{
                padding: '1px 10px',
                borderBottomWidth: '1.5px',
                borderBottomStyle: 'solid',
                borderBottomColor: '#9B7426',
                color: '#735318',
                fontSize: '12px',
                fontWeight: 700,
                letterSpacing: '0.02em',
              }}
            >
              Pin Mode — tap words to flag decoys
            </div>
          ) : null}
        </div>

        {/* Merged Solved Category Bands (WCAG-AA bandHex + grayscale-safe Engraved Tier Emblems!) */}
        {visibleBands.map((group) => {
          const tier = TIER_EMBLEMS[group.difficulty] ?? TIER_EMBLEMS[1];
          return (
            <div
              key={group.id}
              style={{
                width: '100%',
                minHeight: `${bandHeightPx}px`,
                padding: '6px 10px',
                boxSizing: 'border-box',
                borderRadius: '2px',
                backgroundColor: group.bandHex,
                color: group.textHex,
                borderTopWidth: '1.5px',
                borderBottomWidth: '2px',
                borderLeftWidth: '1px',
                borderRightWidth: '1px',
                borderStyle: 'solid',
                borderTopColor: 'rgba(28, 27, 25, 0.28)',
                borderBottomColor: 'rgba(28, 27, 25, 0.36)',
                borderLeftColor: 'rgba(28, 27, 25, 0.18)',
                borderRightColor: 'rgba(28, 27, 25, 0.18)',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                textAlign: 'center',
                boxShadow: 'inset 0 0 0 2px rgba(255, 255, 255, 0.14)',
                animation: 'fb-conn-band-in 280ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '7px',
                  flexWrap: 'wrap',
                }}
              >
                <span
                  data-tier-emblem={group.difficulty}
                  aria-label={tier.label}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '3px',
                    padding: '1px 6px',
                    borderRadius: '2px',
                    borderWidth: '1px',
                    borderStyle: 'solid',
                    borderColor: 'currentColor',
                    fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                    fontSize: '12px',
                    fontWeight: 800,
                    letterSpacing: '0.05em',
                    lineHeight: 1.1,
                  }}
                >
                  <span>{tier.roman}</span>
                  <span aria-hidden="true">{tier.glyph}</span>
                </span>
                <span
                  style={{
                    fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                    fontSize: isTight ? '13px' : '14px',
                    fontWeight: 800,
                    letterSpacing: '0.04em',
                    textTransform: 'uppercase',
                    lineHeight: 1.15,
                  }}
                >
                  {group.category}
                </span>
              </div>
              <div
                style={{
                  fontSize: isTight ? '12px' : '12.5px',
                  fontWeight: 700,
                  letterSpacing: '0.03em',
                  marginTop: '2px',
                }}
              >
                {group.words.join(' · ')}
              </div>
              {group.explanation && !isLandscape && (
                <div
                  style={{
                    fontSize: '12px',
                    opacity: 0.9,
                    marginTop: '1px',
                    lineHeight: 1.2,
                  }}
                >
                  {group.explanation}
                </div>
              )}
            </div>
          );
        })}

        {/* Remaining 4-Column Unsolved Tiles inside Sculpted Walnut & Burnished-Brass Collector Tray (matches p08.webp!) */}
        {displayBoardWords.length > 0 && (
          <div
            data-bezel="walnut-brass"
            style={{
              width: '100%',
              padding: isTight || isLandscape ? '4px' : '6px',
              boxSizing: 'border-box',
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
                gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
                gap: isTight ? '5px' : '6px',
                width: '100%',
                padding: isTight ? '4px' : '6px',
                boxSizing: 'border-box',
                backgroundColor: '#EFE7D6',
                borderWidth: '1px',
                borderStyle: 'solid',
                borderColor: '#9B7426',
                boxShadow: 'inset 0 2px 5px rgba(28, 27, 25, 0.1)',
              }}
            >
            {displayBoardWords.map((word) => {
              const selIdx = state.selectedWords.indexOf(word);
              const isSelected = selIdx >= 0;
              const isHinted = state.hintedWords.includes(word);
              const isPinned = pinnedWords.includes(word);

              let anim = 'none';
              if (submitting && isSelected) {
                anim = `fb-conn-hop 280ms ease-in-out ${selIdx * 65}ms`;
              } else if (shakingSelection && isSelected) {
                anim = 'fb-conn-shake 340ms ease-in-out';
              }

              return (
                <button
                  key={word}
                  type="button"
                  role="gridcell"
                  aria-pressed={isSelected}
                  aria-label={isPinned ? `${word} (pinned decoy)` : word}
                  data-pinned={isPinned ? 'true' : undefined}
                  onClick={() => handleTileTap(word)}
                  style={{
                    position: 'relative',
                    minHeight: `${tileHeightPx}px`,
                    padding: '4px 4px',
                    boxSizing: 'border-box',
                    borderRadius: '2px',
                    borderWidth: isSelected || isHinted || isPinned ? '2px' : '1.5px',
                    borderStyle: 'solid',
                    borderColor:
                      shakingSelection && isSelected
                        ? PRINT_PALETTE.vermilion
                        : isSelected
                          ? PRINT_PALETTE.cobalt
                          : isHinted || isPinned
                            ? '#9B7426'
                            : '#B8A88C',
                    backgroundColor:
                      shakingSelection && isSelected
                        ? PRINT_PALETTE.vermilion
                        : isSelected
                          ? PRINT_PALETTE.cobalt
                          : isPinned
                            ? '#FBF4E2'
                            : PUZZLE_CSS_TOKENS.paper,
                    color: isSelected ? PRINT_PALETTE.inkOnAccent : PUZZLE_CSS_TOKENS.ink,
                    fontFamily: PRINT_TYPOGRAPHY.uiFamily,
                    fontSize: `${getTileFontPx(word)}px`,
                    fontWeight: 700,
                    lineHeight: 1.15,
                    letterSpacing: '0.025em',
                    textTransform: 'uppercase',
                    textAlign: 'center',
                    wordBreak: 'normal',
                    overflowWrap: 'break-word',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    transform: isSelected ? 'translateY(-2px)' : 'translateY(0)',
                    boxShadow: isSelected
                      ? 'inset 0 0 0 1.5px #C9A045, 0 3px 8px rgba(29, 78, 137, 0.28)'
                      : 'inset 0 -2px 0 rgba(115, 83, 24, 0.2), inset 0 1px 0 rgba(255, 255, 255, 0.72), 0 1px 2px rgba(28, 27, 25, 0.08)',
                    cursor: isFinished ? 'default' : 'pointer',
                    transition: 'transform 120ms ease, background-color 140ms ease',
                    animation: anim,
                  }}
                >
                  {isPinned && (
                    <svg
                      width="13"
                      height="13"
                      viewBox="0 0 14 14"
                      aria-hidden="true"
                      style={{
                        position: 'absolute',
                        top: '3px',
                        right: '3px',
                        pointerEvents: 'none',
                      }}
                    >
                      <circle
                        cx="8.5"
                        cy="4.5"
                        r="3"
                        fill={isSelected ? '#EAD07E' : '#C9A045'}
                        stroke={isSelected ? '#2A1D15' : '#6A4B14'}
                        strokeWidth="1.2"
                      />
                      <line
                        x1="6.3"
                        y1="6.7"
                        x2="2.6"
                        y2="11.2"
                        stroke={isSelected ? '#FAF7F0' : '#6A4B14'}
                        strokeWidth="1.6"
                        strokeLinecap="round"
                      />
                    </svg>
                  )}
                  {word}
                </button>
              );
            })}
            </div>
          </div>
        )}
      </div>

      {/* Controls & 4 Ink-Pip Mistakes Bar (Stacked below on Portrait/Desktop; Right column in Landscape) */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '8px',
          width: isLandscape ? '186px' : '100%',
          maxWidth: isLandscape ? '186px' : '440px',
          flexShrink: 0,
        }}
      >
        {/* 4 Ink-Pip Mistakes Tracker (hidden on win so Shell Win drawer never slices it!) */}
        {state.status !== 'won' && (
          <div
            aria-label={`${remainingMistakes} mistakes remaining`}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              fontSize: '12.5px',
              fontWeight: 600,
              color: PUZZLE_CSS_TOKENS.graphite,
            }}
          >
            <span>Mistakes left:</span>
            <div style={{ display: 'flex', gap: '5px' }}>
              {Array.from({ length: activePuzzle.maxMistakes }, (_, i) => {
                const alive = i < remainingMistakes;
                return (
                  <span
                    key={i}
                    aria-hidden="true"
                    style={{
                      fontSize: '13px',
                      lineHeight: 1,
                      color: alive ? PRINT_PALETTE.cobalt : PRINT_PALETTE.vermilion,
                      opacity: alive ? 1 : 0.4,
                      transition: 'all 220ms ease',
                    }}
                  >
                    {alive ? '◆' : '◇'}
                  </span>
                );
              })}
            </div>
          </div>
        )}

        {/* >= 44px Action Bar: Shuffle · Pin · Deselect · Submit */}
        {!isFinished && (
          <div
            style={
              isLandscape
                ? {
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr',
                    gap: '6px',
                    width: '100%',
                  }
                : {
                    display: 'flex',
                    flexDirection: 'row',
                    alignItems: 'stretch',
                    justifyContent: 'center',
                    gap: isTight ? '5px' : '6px',
                    width: '100%',
                  }
            }
          >
            <button
              type="button"
              disabled={submitting}
              onClick={() => {
                onPlayFoley('page_flip');
                persistState(shuffleConnectionsBoard(stateRef.current, Math.random, pinnedWords));
              }}
              style={{
                minHeight: '44px',
                flex: isLandscape ? undefined : 1,
                padding: isTight ? '0 6px' : '0 10px',
                borderWidth: '1.5px',
                borderStyle: 'solid',
                borderColor: PUZZLE_CSS_TOKENS.ink,
                borderRadius: '4px',
                backgroundColor: PUZZLE_CSS_TOKENS.paperWarm,
                color: PUZZLE_CSS_TOKENS.ink,
                fontFamily: PRINT_TYPOGRAPHY.uiFamily,
                fontSize: isTight ? '12.5px' : '13px',
                fontWeight: 700,
                whiteSpace: 'nowrap',
                cursor: 'pointer',
              }}
            >
              Shuffle
            </button>

            <button
              type="button"
              disabled={submitting}
              aria-pressed={pinMode}
              data-conn-pin-toggle="true"
              onClick={() => {
                onPlayFoley('ui_click');
                setPinMode((prev) => !prev);
              }}
              style={{
                minHeight: '44px',
                flex: isLandscape ? undefined : 0.9,
                padding: isTight ? '0 6px' : '0 10px',
                borderWidth: '1.5px',
                borderStyle: 'solid',
                borderColor: pinMode ? '#C9A045' : '#9B7426',
                borderRadius: '4px',
                backgroundColor: pinMode ? '#3D2B1F' : '#F6EFE0',
                color: pinMode ? '#F6E3A6' : '#5E4212',
                fontFamily: PRINT_TYPOGRAPHY.uiFamily,
                fontSize: isTight ? '12.5px' : '13px',
                fontWeight: 700,
                whiteSpace: 'nowrap',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '4px',
                cursor: 'pointer',
              }}
            >
              <svg width="12" height="12" viewBox="0 0 14 14" aria-hidden="true">
                <circle
                  cx="8.5"
                  cy="4.5"
                  r="3"
                  fill={pinMode ? '#EAD07E' : '#C9A045'}
                  stroke={pinMode ? '#2A1D15' : '#5E4212'}
                  strokeWidth="1.2"
                />
                <line
                  x1="6.3"
                  y1="6.7"
                  x2="2.6"
                  y2="11.2"
                  stroke={pinMode ? '#F6E3A6' : '#5E4212'}
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
              </svg>
              <span>Pin</span>
            </button>

            <button
              type="button"
              disabled={submitting || state.selectedWords.length === 0}
              onClick={() => {
                onPlayFoley('ui_click');
                persistState(deselectConnectionsWords(stateRef.current));
              }}
              style={{
                minHeight: '44px',
                flex: isLandscape ? undefined : 1.05,
                padding: isTight ? '0 6px' : '0 10px',
                borderWidth: '1.5px',
                borderStyle: 'solid',
                borderColor:
                  state.selectedWords.length === 0 ? '#9E9382' : PUZZLE_CSS_TOKENS.ink,
                borderRadius: '4px',
                backgroundColor:
                  state.selectedWords.length === 0 ? '#F2ECE0' : PUZZLE_CSS_TOKENS.paper,
                color:
                  state.selectedWords.length === 0 ? '#5B554A' : PUZZLE_CSS_TOKENS.ink,
                fontFamily: PRINT_TYPOGRAPHY.uiFamily,
                fontSize: isTight ? '12.5px' : '13px',
                fontWeight: 700,
                whiteSpace: 'nowrap',
                cursor: state.selectedWords.length === 0 ? 'default' : 'pointer',
              }}
            >
              Deselect
            </button>

            <button
              type="button"
              disabled={submitting || state.selectedWords.length !== 4}
              onClick={handleSubmit}
              style={{
                minHeight: '44px',
                flex: isLandscape ? undefined : 1.15,
                padding: isTight ? '0 8px' : '0 12px',
                borderWidth: '1.5px',
                borderStyle: 'solid',
                borderColor:
                  state.selectedWords.length === 4 ? PRINT_PALETTE.pressGreen : '#9E9382',
                borderRadius: '4px',
                backgroundColor:
                  state.selectedWords.length === 4 ? PRINT_PALETTE.pressGreen : '#F2ECE0',
                color:
                  state.selectedWords.length === 4 ? PRINT_PALETTE.inkOnAccent : '#5B554A',
                fontFamily: PRINT_TYPOGRAPHY.uiFamily,
                fontSize: isTight ? '12.5px' : '13px',
                fontWeight: 700,
                whiteSpace: 'nowrap',
                cursor: state.selectedWords.length === 4 ? 'pointer' : 'default',
              }}
            >
              Submit
            </button>
          </div>
        )}

        {/* Zero-spoiler Loss Prompt + Post-Round Try Again / Next Board → */}
        {isFinished && state.status === 'lost' && (
          <div
            style={{
              fontSize: '12.5px',
              fontWeight: 600,
              color: PRINT_PALETTE.vermilion,
              textAlign: 'center',
              lineHeight: 1.3,
              padding: '2px 4px',
            }}
          >
            Out of mistakes — those decoys bit hard! Try again fresh.
          </div>
        )}
        {isFinished && (state.status === 'lost' || replayPool.length > 1) && (
          <div
            style={{
              display: 'flex',
              flexDirection: isLandscape ? 'column' : 'row',
              alignItems: 'center',
              justifyContent: 'center',
              flexWrap: 'wrap',
              gap: '8px',
              width: '100%',
              marginTop: '4px',
            }}
          >
            {state.status === 'lost' && (
              <button
                type="button"
                onClick={() => {
                  clearTimers();
                  solvedFiredRef.current = false;
                  setSubmitting(false);
                  setShakingSelection(false);
                  setToastText('');
                  setPinMode(false);
                  setPinnedWords([]);
                  startedAtRef.current = Date.now();
                  onPlayFoley('page_flip');
                  persistState(createInitialConnectionsState(activePuzzle, replayIndex), activePuzzle);
                }}
                style={{
                  minHeight: '44px',
                  paddingTop: '0px',
                  paddingBottom: '0px',
                  paddingLeft: '16px',
                  paddingRight: '16px',
                  borderWidth: '1.5px',
                  borderStyle: 'solid',
                  borderColor: PRINT_PALETTE.vermilion,
                  borderRadius: '4px',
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

            {replayPool.length > 1 && (
              <button
                type="button"
                onClick={handlePlayNextBoard}
                style={{
                  minHeight: '44px',
                  paddingTop: '0px',
                  paddingBottom: '0px',
                  paddingLeft: '16px',
                  paddingRight: '16px',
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
                {replayIndex + 1 < replayPool.length ? 'Next Board →' : 'Replay Main Board →'}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
