import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  PRINT_PALETTE,
  PRINT_TYPOGRAPHY,
  type PuzzlePageProps,
  type WordLadderData,
} from '../../contracts';
import { getWordLadderSolvedLine, getWordLadderWitLine } from '../shared/livingWorldWit';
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
  const [state, setState] = useState<WordLadderState>(() =>
    hydrateWordLadderState(puzzle, savedState),
  );
  const [shaking, setShaking] = useState(false);
  const [toastText, setToastText] = useState('');

  const stateRef = useRef(state);
  stateRef.current = state;
  const solvedFiredRef = useRef(externalSolved);
  const startedAtRef = useRef(Date.now());

  useEffect(() => {
    const next = hydrateWordLadderState(puzzle, savedState);
    setState(next);
    stateRef.current = next;
    setShaking(false);
    setToastText('');
    solvedFiredRef.current = externalSolved || isWordLadderSolved(next, puzzle);
    startedAtRef.current = Date.now();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [puzzle.id]);

  const editableRungs = useMemo(() => getEditableRungs(puzzle), [puzzle]);
  const wordLen = getWordLength(puzzle);
  const activeIdx = state.solvedRungs.length;
  const isSolvedNow = externalSolved || isWordLadderSolved(state, puzzle);
  const activeRung = !isSolvedNow ? editableRungs[activeIdx] ?? null : null;

  const persistState = useCallback(
    (next: WordLadderState) => {
      stateRef.current = next;
      setState(next);
      onStateChange(next, computeWordLadderProgressPercent(next, puzzle));

      if (isWordLadderSolved(next, puzzle)) {
        if (!solvedFiredRef.current) {
          solvedFiredRef.current = true;
          onPlayFoley('success_chime');
          onSolved({
            puzzleId: puzzle.id,
            elapsedMs: Date.now() - startedAtRef.current,
            hintsUsed: next.hintsUsed,
            summaryLine:
              getWordLadderSolvedLine(puzzle.id) ??
              `Bridged ${puzzle.startWord.toUpperCase()} → ${puzzle.endWord.toUpperCase()} in ${editableRungs.length} steps!`,
          });
        }
      } else {
        solvedFiredRef.current = false;
      }
    },
    [editableRungs.length, onPlayFoley, onSolved, onStateChange, puzzle],
  );

  // Publish Shell PaperKeyboard spec (ENTER, zero <input> tags!)
  useEffect(() => {
    onKeyboardSpecChange({
      kind: isSolvedNow ? 'none' : 'qwerty',
      primaryActionLabel: 'ENTER',
      primaryActionId: 'ENTER',
    });
  }, [isSolvedNow, onKeyboardSpecChange]);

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
    if (isSolvedNow) {
      onContextStripChange({
        label: 'LADDER COMPLETE',
        text:
          getWordLadderSolvedLine(puzzle.id) ??
          `${puzzle.startWord.toUpperCase()} → ${puzzle.endWord.toUpperCase()} linked cleanly!`,
        counter: 'SOLVED',
      });
    } else if (activeRung) {
      onContextStripChange({
        label: `RUNG ${activeIdx + 1}`,
        text: activeRung.clue,
        counter,
      });
    }
  }, [
    activeIdx,
    activeRung,
    editableRungs.length,
    isSolvedNow,
    onContextStripChange,
    puzzle.endWord,
    puzzle.id,
    puzzle.startWord,
    state.solvedRungs.length,
  ]);

  const handleSubmit = useCallback(() => {
    const { state: next, outcome } = submitWordLadderRung(stateRef.current, puzzle);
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
      setToastText(`Enter a ${wordLen}-letter word.`);
    } else if (outcome.kind === 'not-one-letter-change') {
      setToastText(
        getWordLadderWitLine(puzzle.id, 'twoLetterDiff') ??
          `Change exactly 1 letter from ${outcome.prevWord}.`,
      );
    } else if (outcome.kind === 'invalid-word') {
      setToastText(getWordLadderWitLine(puzzle.id, 'notAWord') ?? 'Not in word list.');
    } else {
      setToastText("Valid step, but doesn't match this rung's clue.");
    }
    window.setTimeout(() => setToastText(''), 1900);
  }, [onPlayFoley, persistState, puzzle, wordLen]);

  useEffect(() => {
    return keyboardChannel.subscribe((ev) => {
      if (isWordLadderSolved(stateRef.current, puzzle)) return;
      if (ev.type === 'char') {
        const next = appendWordLadderChar(stateRef.current, puzzle, ev.value);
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
  }, [handleSubmit, keyboardChannel, onPlayFoley, persistState, puzzle]);

  useEffect(() => {
    registerHandle({
      requestHint() {
        if (isWordLadderSolved(stateRef.current, puzzle)) return;
        const { state: next, message } = applyWordLadderHint(stateRef.current, puzzle);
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
        persistState(createInitialWordLadderState());
      },
      zoomReset() {
        // Fits natively without zoom
      },
    });
    return () => registerHandle(null);
  }, [onPlayFoley, persistState, puzzle, registerHandle]);

  const isTight = viewportMode === 'portrait-tight';
  const isLandscape = viewportMode === 'landscape';
  const totalRows = editableRungs.length + 2; // startWord + editable + endWord
  const tileH = isLandscape
    ? Math.min(36, Math.floor(228 / totalRows))
    : isTight
      ? Math.min(40, Math.floor(292 / totalRows))
      : Math.min(46, Math.floor(372 / totalRows));
  const tileW = Math.max(38, tileH + 2);

  const prevWordForActive = getPreviousRungWord(state, puzzle);
  const endChangedIdx = isSolvedNow
    ? findChangedLetterIndex(
        state.solvedRungs[state.solvedRungs.length - 1] ?? puzzle.startWord,
        puzzle.endWord,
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
        backgroundColor: PRINT_PALETTE.paper,
        color: PRINT_PALETTE.ink,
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
          gap: '5px',
          padding: isTight || isLandscape ? '6px 8px' : '8px 12px',
          backgroundColor: '#FAF6EC',
          borderWidth: '1px',
          borderStyle: 'solid',
          borderColor: '#9B7426',
        }}
      >
        {/* Top Locked Anchor: startWord */}
        <div style={{ display: 'flex', gap: '5px' }} aria-label={`Start word ${puzzle.startWord}`}>
          {puzzle.startWord
            .toUpperCase()
            .split('')
            .map((ch, idx) => (
              <div
                key={`start-${idx}`}
                style={{
                  width: `${tileW}px`,
                  height: `${tileH}px`,
                  borderRadius: '2px',
                  backgroundColor: '#253240',
                  color: PRINT_PALETTE.inkOnAccent,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: `${Math.round(tileH * 0.52)}px`,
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
              ? puzzle.startWord.toUpperCase()
              : state.solvedRungs[rIdx - 1] ?? puzzle.startWord.toUpperCase();
          const solvedWord = isSolvedRung ? state.solvedRungs[rIdx] : '';
          const changedIdx = isSolvedRung ? findChangedLetterIndex(prevWord, solvedWord) : null;

          return (
            <div
              key={`rung-${rIdx}-${rung.word}`}
              style={{
                display: 'flex',
                gap: '5px',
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
                          ? PRINT_PALETTE.paper
                          : PRINT_PALETTE.paperWarm;

                return (
                  <div
                    key={cIdx}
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
                              : PRINT_PALETTE.paperRule,
                      backgroundColor: bg,
                      color: isChangedTile || isGhostHint || isLiveMutation
                        ? PRINT_PALETTE.cobalt
                        : isSolvedRung
                          ? PRINT_PALETTE.pressGreen
                          : PRINT_PALETTE.ink,
                      opacity: isGhostHint ? 0.72 : 1,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: `${Math.round(tileH * 0.52)}px`,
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
        <div style={{ display: 'flex', gap: '5px' }} aria-label={`Target word ${puzzle.endWord}`}>
          {puzzle.endWord
            .toUpperCase()
            .split('')
            .map((ch, idx) => {
              const isFinalMutation = endChangedIdx === idx;
              return (
                <div
                  key={`end-${idx}`}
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
                    fontSize: `${Math.round(tileH * 0.52)}px`,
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
    </div>
  );
};
