import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  PRINT_PALETTE,
  PRINT_TYPOGRAPHY,
  type PuzzlePageProps,
} from '../../contracts';
import {
  appendJumbleChar,
  applyJumbleHint,
  backspaceJumble,
  CLOCKWORK_JUMBLE_WIT,
  computeJumbleProgressPercent,
  createInitialJumbleState,
  evaluateFocusedJumbleEntry,
  getCanonicalPunchlineLetters,
  getClockworkJumbleSeedPool,
  getUnlockedCircledGears,
  hydrateJumbleState,
  redoJumble,
  setJumbleFocus,
  shuffleJumbleBank,
  undoJumble,
  type ClockworkJumbleData,
  type ClockworkJumbleState,
  type JumbleSubmitOutcome,
} from './engine';

export const ClockworkJumbleView: React.FC<
  PuzzlePageProps<ClockworkJumbleData, ClockworkJumbleState>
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
  const seedPool = useMemo(() => getClockworkJumbleSeedPool(puzzle), [puzzle]);
  const [state, setState] = useState<ClockworkJumbleState>(() => {
    const idx = Math.min(Math.max(0, savedState?.replayIndex ?? 0), Math.max(0, seedPool.length - 1));
    return hydrateJumbleState(seedPool[idx] ?? puzzle, savedState, idx);
  });

  const replayIndex = Math.min(Math.max(0, state.replayIndex ?? 0), Math.max(0, seedPool.length - 1));
  const activePuzzle = seedPool[replayIndex] ?? puzzle;
  const isSolvedNow = state.solved || (replayIndex === 0 && externalSolved && state.undoStack.length === 0);
  const isLostNow = !isSolvedNow && state.status === 'lost';
  const allWordsSolved = state.solvedWordIndices.length >= activePuzzle.words.length;

  const [shakingTarget, setShakingTarget] = useState<'punchline' | number | null>(null);
  const [noticeText, setNoticeText] = useState<string>('');

  const stateRef = useRef(state);
  stateRef.current = state;
  const activePuzzleRef = useRef(activePuzzle);
  activePuzzleRef.current = activePuzzle;
  const solvedFiredRef = useRef(isSolvedNow);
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
    const idx = Math.min(Math.max(0, savedState?.replayIndex ?? 0), Math.max(0, seedPool.length - 1));
    const targetBoard = seedPool[idx] ?? puzzle;
    const next = hydrateJumbleState(targetBoard, savedState, idx);
    setState(next);
    stateRef.current = next;
    activePuzzleRef.current = targetBoard;
    setShakingTarget(null);
    setNoticeText('');
    solvedFiredRef.current = next.solved || (idx === 0 && externalSolved);
    startedAtRef.current = Date.now();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [puzzle.id]);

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
    (next: ClockworkJumbleState, boardOverride?: ClockworkJumbleData) => {
      const targetBoard = boardOverride ?? activePuzzleRef.current;
      stateRef.current = next;
      activePuzzleRef.current = targetBoard;
      setState(next);
      onStateChange(next, computeJumbleProgressPercent(next, targetBoard));

      if (next.solved) {
        setNoticeText('');
        if (!solvedFiredRef.current) {
          solvedFiredRef.current = true;
          onPlayFoley('success_chime');
          onSolved({
            puzzleId: puzzle.id,
            elapsedMs: Date.now() - startedAtRef.current,
            hintsUsed: next.hintsUsed,
            summaryLine: targetBoard.revealToast ?? CLOCKWORK_JUMBLE_WIT.winQuip,
          });
        }
      } else {
        solvedFiredRef.current = false;
      }
    },
    [onPlayFoley, onSolved, onStateChange, puzzle.id],
  );

  const processOutcome = useCallback(
    (outcome: JumbleSubmitOutcome | null, nextState: ClockworkJumbleState) => {
      if (!outcome) {
        persistState(nextState);
        return;
      }
      if (outcome.kind === 'word-solved') {
        onPlayFoley('reveal_pop', { pitchRate: 1.04 + nextState.solvedWordIndices.length * 0.06 });
        if (outcome.allWordsSolved) {
          showNotice(CLOCKWORK_JUMBLE_WIT.halfwayQuip, 2400);
        }
        persistState(nextState);
        return;
      }
      if (outcome.kind === 'word-wrong') {
        onPlayFoley('error_thud');
        setShakingTarget(outcome.wordIndex);
        schedule(() => setShakingTarget(null), 360);
        showNotice('Not quite that word — tap Backspace or rearrange.', 1800);
        persistState(nextState);
        return;
      }
      if (outcome.kind === 'punchline-solved') {
        persistState(nextState);
        return;
      }
      if (outcome.kind === 'punchline-wrong') {
        onPlayFoley('error_thud');
        setShakingTarget('punchline');
        schedule(() => setShakingTarget(null), 360);
        showNotice(CLOCKWORK_JUMBLE_WIT.wrongPunchQuip, 2400);
        persistState(nextState);
        return;
      }
      persistState(nextState);
    },
    [onPlayFoley, persistState, schedule, showNotice],
  );

  // Publish Shell PaperKeyboard QWERTY spec (zero native <input>!)
  useEffect(() => {
    onKeyboardSpecChange({
      kind: isSolvedNow || isLostNow ? 'none' : 'qwerty',
      primaryActionLabel: 'ENTER',
      primaryActionId: 'ENTER',
    });
  }, [isLostNow, isSolvedNow, onKeyboardSpecChange]);

  // Full multi-step Undo & Redo (even post-solve!)
  useEffect(() => {
    onCapabilitiesChange({
      canUndo: state.undoStack.length > 0,
      canRedo: state.redoStack.length > 0,
      canHint: !isSolvedNow && !isLostNow,
      isZoomed: false,
    });
  }, [isLostNow, isSolvedNow, onCapabilitiesChange, state.redoStack.length, state.undoStack.length]);

  useEffect(() => {
    const boardTag = seedPool.length > 1 ? ` · #${replayIndex + 1}/${seedPool.length}` : '';
    if (isSolvedNow) {
      onContextStripChange({
        label: `JUMBLE${boardTag}`,
        text: activePuzzle.revealToast ?? CLOCKWORK_JUMBLE_WIT.winQuip,
        counter: '4/4 + PUN',
      });
    } else if (isLostNow) {
      onContextStripChange({
        label: `TRY AGAIN${boardTag}`,
        text: 'Secret pun stays locked — tap Try Again fresh!',
        counter: `${state.solvedWordIndices.length}/4`,
      });
    } else if (allWordsSolved) {
      onContextStripChange({
        label: `FINAL PUN${boardTag}`,
        text: 'Unscramble the circled brass gears for the punchline!',
        counter: '4/4 WORDS',
      });
    } else {
      onContextStripChange({
        label: `JUMBLE${boardTag}`,
        text: 'Unscramble 4 words to drop circled gears into the pun.',
        counter: `${state.solvedWordIndices.length}/4 WORDS`,
      });
    }
  }, [
    activePuzzle.revealToast,
    allWordsSolved,
    isLostNow,
    isSolvedNow,
    onContextStripChange,
    replayIndex,
    seedPool.length,
    state.solvedWordIndices.length,
  ]);

  // Subscribe cleanly to Shell QWERTY keyboardChannel
  useEffect(() => {
    return keyboardChannel.subscribe((ev) => {
      if (stateRef.current.status !== 'playing') return;
      const puz = activePuzzleRef.current;
      if (ev.type === 'char') {
        onPlayFoley('key_tap');
        const { state: next, outcome } = appendJumbleChar(stateRef.current, puz, ev.value);
        processOutcome(outcome, next);
      } else if (ev.type === 'backspace') {
        const next = backspaceJumble(stateRef.current, ev.clearWord);
        if (next !== stateRef.current) {
          onPlayFoley('key_backspace');
          persistState(next);
        }
      } else if (ev.type === 'action' && ev.id === 'ENTER') {
        const { state: next, outcome } = evaluateFocusedJumbleEntry(stateRef.current, puz);
        processOutcome(outcome, next);
      }
    });
  }, [keyboardChannel, onPlayFoley, persistState, processOutcome]);

  const handleRetrySet = useCallback(() => {
    clearTimers();
    solvedFiredRef.current = false;
    setShakingTarget(null);
    setNoticeText('');
    startedAtRef.current = Date.now();
    onPlayFoley('page_flip');
    persistState(createInitialJumbleState(activePuzzleRef.current, replayIndex), activePuzzleRef.current);
  }, [clearTimers, onPlayFoley, persistState, replayIndex]);

  const handlePlayNextJumble = useCallback(() => {
    if (seedPool.length <= 1) return;
    const nextIdx = (replayIndex + 1) % seedPool.length;
    const nextBoard = seedPool[nextIdx] ?? puzzle;
    clearTimers();
    solvedFiredRef.current = false;
    setShakingTarget(null);
    setNoticeText('');
    startedAtRef.current = Date.now();
    onPlayFoley('page_flip');
    persistState(createInitialJumbleState(nextBoard, nextIdx), nextBoard);
  }, [clearTimers, onPlayFoley, persistState, puzzle, replayIndex, seedPool]);

  useEffect(() => {
    registerHandle({
      requestHint() {
        const { state: next, revealedChar } = applyJumbleHint(
          stateRef.current,
          activePuzzleRef.current,
        );
        if (!revealedChar) return;
        onPlayFoley('hint_rustle');
        showNotice(`Hint: Placed "${revealedChar}" into the active slot.`, 1800);
        persistState(next);
      },
      undo() {
        if (stateRef.current.undoStack.length === 0) return;
        onPlayFoley('ui_click');
        persistState(undoJumble(stateRef.current));
      },
      redo() {
        if (stateRef.current.redoStack.length === 0) return;
        onPlayFoley('ui_click');
        persistState(redoJumble(stateRef.current));
      },
      reset() {
        handleRetrySet();
      },
      zoomReset() {
        // Fits natively
      },
    });
    return () => registerHandle(null);
  }, [handleRetrySet, onPlayFoley, persistState, registerHandle, showNotice]);

  const circledGears = useMemo(
    () => getUnlockedCircledGears(state, activePuzzle),
    [activePuzzle, state],
  );
  const orderedBankGears = useMemo(
    () => state.bankOrder.map((idx) => circledGears[idx]).filter(Boolean),
    [circledGears, state.bankOrder],
  );

  // Track which letters in the bank are already typed into punchlineInput so tapped brass tiles dim cleanly
  const usedBankIndices = useMemo(() => {
    const used = new Set<number>();
    const typed = state.punchlineInput.split('');
    for (const ch of typed) {
      const match = orderedBankGears.find((g) => g.unlocked && g.letter === ch && !used.has(g.bankIdx));
      if (match) used.add(match.bankIdx);
    }
    return used;
  }, [orderedBankGears, state.punchlineInput]);

  const isTight = viewportMode === 'portrait-tight';
  const isLandscape = viewportMode === 'landscape';
  const punchTotalLen = getCanonicalPunchlineLetters(activePuzzle).length;

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: isLandscape ? 'row' : 'column',
        alignItems: isLandscape ? 'stretch' : 'center',
        justifyContent: isLandscape ? 'center' : 'flex-start',
        gap: isLandscape ? '10px' : isTight ? '5px' : '7px',
        width: '100%',
        height: '100%',
        padding: isTight ? '3px 6px' : '6px 8px',
        boxSizing: 'border-box',
        backgroundColor: PRINT_PALETTE.paper,
        color: PRINT_PALETTE.ink,
        fontFamily: PRINT_TYPOGRAPHY.uiFamily,
        userSelect: 'none',
        overflow: 'hidden',
      }}
    >
      <style>{`
        @keyframes fb-cj-shake {
          0%, 100% { transform: translateX(0); }
          25% { transform: translateX(-6px); }
          50% { transform: translateX(6px); }
          75% { transform: translateX(-4px); }
        }
      `}</style>

      {/* Top/Left: 4 Scrambled Brass-Gear Word Rows inside Walnut & Brass Collector Tray */}
      <div
        data-bezel="walnut-brass"
        style={{
          width: isLandscape ? '52%' : '100%',
          maxWidth: isLandscape ? '380px' : '420px',
          padding: isTight || isLandscape ? '4px' : '6px',
          boxSizing: 'border-box',
          background: 'linear-gradient(155deg, #3D2B1F 0%, #2A1D15 55%, #37261A 100%)',
          borderWidth: '2px',
          borderStyle: 'solid',
          borderColor: '#C9A045',
          boxShadow:
            'inset 0 1px 0 rgba(255, 240, 198, 0.28), 0 0 0 1.5px #735318, 0 6px 16px rgba(28, 27, 25, 0.2)',
          flexShrink: 0,
        }}
      >
        <div
          style={{
            backgroundColor: '#FAF6EC',
            borderWidth: '1px',
            borderStyle: 'solid',
            borderColor: '#9B7426',
            padding: isTight || isLandscape ? '4px 6px' : '6px 8px',
            display: 'flex',
            flexDirection: 'column',
            gap: isTight || isLandscape ? '4px' : '6px',
          }}
        >
          {activePuzzle.words.map((item, wIdx) => {
            const wordSolved = state.solvedWordIndices.includes(wIdx);
            const isActive =
              state.status === 'playing' && state.focus.kind === 'word' && state.focus.wordIndex === wIdx;
            const inputStr = wordSolved ? item.word.toUpperCase() : state.wordInputs[wIdx] ?? '';
            const isShaking = shakingTarget === wIdx;

            // Compute used letter counts so tapping scrambled brass tiles dims used tiles cleanly
            const usedScramblePositions = new Set<number>();
            if (!wordSolved) {
              const letters = item.scrambled.toUpperCase().split('');
              for (const typedCh of inputStr) {
                const pos = letters.findIndex((c, idx) => c === typedCh && !usedScramblePositions.has(idx));
                if (pos >= 0) usedScramblePositions.add(pos);
              }
            }

            return (
              <div
                key={wIdx}
                data-jumble-row={wIdx}
                data-jumble-word-solved={wordSolved ? 'true' : 'false'}
                onClick={() => {
                  if (!wordSolved && state.status === 'playing') {
                    onPlayFoley('ui_click');
                    persistState(setJumbleFocus(stateRef.current, activePuzzle, { kind: 'word', wordIndex: wIdx }));
                  }
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '6px',
                  padding: '3px 5px',
                  backgroundColor: wordSolved
                    ? '#E6F3EB'
                    : isActive
                      ? '#F7ECD1'
                      : 'transparent',
                  borderLeftWidth: '3px',
                  borderLeftStyle: 'solid',
                  borderLeftColor: wordSolved
                    ? PRINT_PALETTE.pressGreen
                    : isActive
                      ? PRINT_PALETTE.cobalt
                      : '#C9BEA7',
                  cursor: wordSolved ? 'default' : 'pointer',
                  animation: isShaking ? 'fb-cj-shake 340ms ease-in-out' : 'none',
                }}
              >
                {/* Scrambled Brass Clue Tiles (1-tap direct letter drop!) */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '2px', flexShrink: 0 }}>
                  {item.scrambled.toUpperCase().split('').map((ch, sIdx) => {
                    const consumed = wordSolved || usedScramblePositions.has(sIdx);
                    return (
                      <button
                        key={sIdx}
                        type="button"
                        disabled={consumed || state.status !== 'playing'}
                        data-jumble-tile={`${wIdx}:${sIdx}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (consumed || state.status !== 'playing') return;
                          onPlayFoley('key_tap');
                          const focused = setJumbleFocus(stateRef.current, activePuzzle, {
                            kind: 'word',
                            wordIndex: wIdx,
                          });
                          const { state: next, outcome } = appendJumbleChar(focused, activePuzzle, ch);
                          processOutcome(outcome, next);
                        }}
                        style={{
                          minWidth: isTight ? '22px' : '24px',
                          minHeight: '34px',
                          padding: '0 2px',
                          borderWidth: '1px',
                          borderStyle: 'solid',
                          borderColor: consumed ? '#D4CBB8' : '#9B7426',
                          backgroundColor: consumed ? '#EFE9DA' : '#F3E4BE',
                          color: consumed ? '#9A9182' : PRINT_PALETTE.ink,
                          fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                          fontSize: '12.5px',
                          fontWeight: 800,
                          cursor: consumed ? 'default' : 'pointer',
                        }}
                      >
                        {ch}
                      </button>
                    );
                  })}
                </div>

                {/* Engraved Answer Slots with Circled Antique-Brass Gear Rings */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '3px' }}>
                  {Array.from({ length: item.word.length }, (_, cIdx) => {
                    const isCircled = item.circledIndices.includes(cIdx);
                    const ch = inputStr[cIdx] ?? '';
                    const isCaret = isActive && cIdx === inputStr.length;
                    return (
                      <span
                        key={cIdx}
                        data-circled-slot={isCircled ? 'true' : undefined}
                        style={{
                          width: isTight ? '22px' : '25px',
                          height: isTight ? '24px' : '26px',
                          borderRadius: isCircled ? '50%' : '2px',
                          borderWidth: isCircled ? '2px' : '1.5px',
                          borderStyle: 'solid',
                          borderColor: wordSolved
                            ? isCircled
                              ? '#C9A045'
                              : PRINT_PALETTE.pressGreen
                            : isCaret
                              ? PRINT_PALETTE.cobalt
                              : isCircled
                                ? '#9B7426'
                                : '#ACA08C',
                          backgroundColor: wordSolved
                            ? isCircled
                              ? '#F9E7B2'
                              : '#FFFFFF'
                            : isCircled
                              ? '#FBF4E2'
                              : PRINT_PALETTE.paper,
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                          fontSize: '13.5px',
                          fontWeight: 800,
                          color: wordSolved ? PRINT_PALETTE.pressGreen : PRINT_PALETTE.ink,
                        }}
                      >
                        {ch}
                      </span>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom/Right: Witty Pun Riddle Card & Circled Brass Gear Tray */}
      <div
        style={{
          width: isLandscape ? '46%' : '100%',
          maxWidth: isLandscape ? '360px' : '420px',
          padding: isTight ? '6px 8px' : '8px 10px',
          boxSizing: 'border-box',
          backgroundColor: PRINT_PALETTE.paperWarm,
          borderWidth: '1.5px',
          borderStyle: 'solid',
          borderColor: state.focus.kind === 'punchline' && !isSolvedNow ? PRINT_PALETTE.cobalt : '#C9A045',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '5px',
        }}
      >
        <div
          style={{
            fontFamily: PRINT_TYPOGRAPHY.displayFamily,
            fontSize: isTight ? '12.5px' : '13px',
            fontStyle: 'italic',
            fontWeight: 600,
            color: PRINT_PALETTE.ink,
            textAlign: 'center',
            lineHeight: 1.28,
          }}
        >
          {activePuzzle.riddleSetup}
        </div>
        <div
          style={{
            fontSize: '12px',
            fontWeight: 800,
            color: '#5A3E10',
            textAlign: 'center',
          }}
        >
          {activePuzzle.punchlinePrompt}
        </div>

        {/* Multi-Word Pun Answer Slots (strictly hidden on loss — zero spoilers!) */}
        <div
          data-jumble-punchline-slots="true"
          onClick={() => {
            if (state.status === 'playing') {
              onPlayFoley('ui_click');
              persistState(setJumbleFocus(stateRef.current, activePuzzle, { kind: 'punchline' }));
            }
          }}
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '10px',
            padding: '2px 0',
            cursor: state.status === 'playing' ? 'pointer' : 'default',
            animation: shakingTarget === 'punchline' ? 'fb-cj-shake 340ms ease-in-out' : 'none',
          }}
        >
          {(() => {
            let offset = 0;
            const visibleLetters = isSolvedNow
              ? getCanonicalPunchlineLetters(activePuzzle)
              : isLostNow
                ? ''
                : state.punchlineInput;
            const slotW = punchTotalLen >= 8 ? 24 : 27;
            return activePuzzle.punchlinePattern.map((len, gIdx) => {
              const start = offset;
              offset += len;
              return (
                <div key={gIdx} style={{ display: 'inline-flex', gap: '3px' }}>
                  {Array.from({ length: len }, (_, cIdx) => {
                    const globalIdx = start + cIdx;
                    const ch = visibleLetters[globalIdx] ?? '';
                    const isCaret =
                      state.status === 'playing' &&
                      state.focus.kind === 'punchline' &&
                      globalIdx === state.punchlineInput.length;
                    return (
                      <span
                        key={cIdx}
                        style={{
                          width: `${slotW}px`,
                          height: '28px',
                          borderBottomWidth: '2.5px',
                          borderBottomStyle: 'solid',
                          borderBottomColor: isSolvedNow
                            ? PRINT_PALETTE.pressGreen
                            : isCaret
                              ? PRINT_PALETTE.cobalt
                              : '#735318',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                          fontSize: '16px',
                          fontWeight: 900,
                          color: isSolvedNow ? PRINT_PALETTE.pressGreen : PRINT_PALETTE.ink,
                        }}
                      >
                        {ch}
                      </span>
                    );
                  })}
                </div>
              );
            });
          })()}
        </div>

        {/* Circled Brass Gear Letter Bank + Shuffle Button */}
        {state.status === 'playing' && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexWrap: 'wrap',
              gap: '4px',
              marginTop: '2px',
            }}
          >
            {orderedBankGears.map((g) => {
              const isUsed = usedBankIndices.has(g.bankIdx);
              return (
                <button
                  key={g.bankIdx}
                  type="button"
                  disabled={!g.unlocked || isUsed}
                  data-bank-gear={g.bankIdx}
                  onClick={() => {
                    if (!g.unlocked || isUsed) return;
                    onPlayFoley('key_tap');
                    const focused = setJumbleFocus(stateRef.current, activePuzzle, { kind: 'punchline' });
                    const { state: next, outcome } = appendJumbleChar(focused, activePuzzle, g.letter);
                    processOutcome(outcome, next);
                  }}
                  style={{
                    minWidth: '30px',
                    minHeight: '34px',
                    borderRadius: '50%',
                    borderWidth: '1.5px',
                    borderStyle: 'solid',
                    borderColor: g.unlocked && !isUsed ? '#9B7426' : '#CFC5B2',
                    backgroundColor: !g.unlocked
                      ? '#ECE5D5'
                      : isUsed
                        ? '#E5DDD0'
                        : '#F9E7B2',
                    color: g.unlocked && !isUsed ? '#5A3E10' : '#9A9182',
                    fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                    fontSize: '13.5px',
                    fontWeight: 900,
                    cursor: g.unlocked && !isUsed ? 'pointer' : 'default',
                  }}
                >
                  {g.unlocked ? g.letter : '?'}
                </button>
              );
            })}
            <button
              type="button"
              data-jumble-shuffle="true"
              onClick={() => {
                onPlayFoley('page_flip');
                persistState(shuffleJumbleBank(stateRef.current));
              }}
              style={{
                minHeight: '44px',
                padding: '0 10px',
                borderWidth: '1.5px',
                borderStyle: 'solid',
                borderColor: '#9B7426',
                backgroundColor: '#EFE4CE',
                color: '#5A3E10',
                fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                fontSize: '12px',
                fontWeight: 800,
                cursor: 'pointer',
              }}
            >
              Shuffle
            </button>
          </div>
        )}

        {/* Notice / Zero-Spoiler Try Again / Next Jumble */}
        {noticeText && (
          <div
            aria-live="polite"
            data-jumble-notice="true"
            style={{
              fontSize: '12px',
              fontWeight: 700,
              color: PRINT_PALETTE.vermilion,
              textAlign: 'center',
            }}
          >
            {noticeText}
          </div>
        )}

        {(isSolvedNow || isLostNow) && (
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '8px', marginTop: '2px' }}>
            {isLostNow && (
              <button
                type="button"
                data-jumble-retry="true"
                onClick={handleRetrySet}
                style={{
                  minHeight: '44px',
                  padding: '0 16px',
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
            {seedPool.length > 1 && (
              <button
                type="button"
                data-jumble-next="true"
                onClick={handlePlayNextJumble}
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
                  color: PRINT_PALETTE.ink,
                  fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                  fontSize: '13px',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                {replayIndex + 1 < seedPool.length ? 'Next Jumble →' : 'Replay First Jumble →'}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
