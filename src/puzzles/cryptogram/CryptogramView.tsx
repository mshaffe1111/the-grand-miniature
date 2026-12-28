import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  PRINT_PALETTE,
  PRINT_TYPOGRAPHY,
  type CryptogramData,
  type PuzzlePageProps,
} from '../../contracts';
import { getCryptogramSolvedLine, getCryptogramWitLine } from '../shared/livingWorldWit';
import {
  advanceCryptogramEntry,
  applyCryptogramHint,
  assignCryptogramLetter,
  clearActiveCryptogramLetter,
  computeCryptogramKeyboardStates,
  computeCryptogramProgressPercent,
  createInitialCryptogramState,
  findDuplicatePlainMappings,
  getActiveCryptogramEntry,
  hydrateCryptogramState,
  isCryptogramEntrySolved,
  redoCryptogram,
  selectCipherLetter,
  undoCryptogram,
  type CryptogramState,
} from './engine';

export const CryptogramView: React.FC<PuzzlePageProps<CryptogramData, CryptogramState>> = ({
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
  const [state, setState] = useState<CryptogramState>(() =>
    hydrateCryptogramState(puzzle, savedState),
  );
  const [witToast, setWitToast] = useState<string>('');

  const stateRef = useRef(state);
  stateRef.current = state;
  const solvedFiredRef = useRef(externalSolved);
  const halfwayShownRef = useRef(false);
  const startedAtRef = useRef(Date.now());

  useEffect(() => {
    const next = hydrateCryptogramState(puzzle, savedState);
    setState(next);
    stateRef.current = next;
    setWitToast('');
    solvedFiredRef.current = externalSolved || isCryptogramEntrySolved(next, puzzle);
    halfwayShownRef.current = computeCryptogramProgressPercent(next, puzzle) >= 50;
    startedAtRef.current = Date.now();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [puzzle.id]);

  const entry = useMemo(
    () => getActiveCryptogramEntry(puzzle, state.entryIndex),
    [puzzle, state.entryIndex],
  );
  const isEntrySolved = isCryptogramEntrySolved(state, puzzle);
  const dupes = useMemo(() => findDuplicatePlainMappings(state.mappings), [state.mappings]);
  const keyStates = useMemo(() => computeCryptogramKeyboardStates(state), [state]);

  const persistState = useCallback(
    (next: CryptogramState) => {
      stateRef.current = next;
      setState(next);
      const pct = computeCryptogramProgressPercent(next, puzzle);
      onStateChange(next, pct);

      if (isCryptogramEntrySolved(next, puzzle)) {
        if (!solvedFiredRef.current) {
          solvedFiredRef.current = true;
          onPlayFoley('success_chime');
          const active = getActiveCryptogramEntry(puzzle, next.entryIndex);
          const solvedWit = getCryptogramSolvedLine(active.id);
          onSolved({
            puzzleId: puzzle.id,
            elapsedMs: Date.now() - startedAtRef.current,
            hintsUsed: next.hintsUsed,
            summaryLine: solvedWit ?? `Decoded "${active.author}"!`,
          });
        }
      } else {
        solvedFiredRef.current = false;
        if (pct >= 50 && !halfwayShownRef.current) {
          halfwayShownRef.current = true;
          const halfWit = getCryptogramWitLine(puzzle.id, 'halfwayDecode');
          if (halfWit) {
            setWitToast(halfWit);
            window.setTimeout(() => setWitToast((c) => (c === halfWit ? '' : c)), 3000);
          }
        }
      }
    },
    [onPlayFoley, onSolved, onStateChange, puzzle],
  );

  // Publish Shell PaperKeyboard spec (zero <input> tags!)
  useEffect(() => {
    onKeyboardSpecChange({
      kind: isEntrySolved ? 'none' : 'qwerty',
      keyStates,
    });
  }, [isEntrySolved, keyStates, onKeyboardSpecChange]);

  useEffect(() => {
    onCapabilitiesChange({
      canUndo: state.undoStack.length > 0,
      canRedo: state.redoStack.length > 0,
      canHint: !isEntrySolved,
      isZoomed: false,
    });
  }, [isEntrySolved, onCapabilitiesChange, state.redoStack.length, state.undoStack.length]);

  // Crisp <= 65 char Context Strip (wired with Vol. 2 bottle-cipher wit!)
  useEffect(() => {
    const pct = computeCryptogramProgressPercent(state, puzzle);
    if (isEntrySolved) {
      onContextStripChange({
        label: 'DECODED',
        text: getCryptogramSolvedLine(entry.id) ?? `Attributed to ${entry.author}.`,
        counter: '100%',
      });
    } else if (witToast) {
      onContextStripChange({
        label: state.activeCipherLetter ? `CIPHER "${state.activeCipherLetter}"` : 'CRYPTOGRAM',
        text: witToast,
        counter: `${pct}%`,
      });
    } else if (dupes.size > 0) {
      onContextStripChange({
        label: 'DUPLICATE',
        text: 'Red letters are mapped to two cipher symbols.',
        counter: `${pct}%`,
      });
    } else {
      onContextStripChange({
        label: state.activeCipherLetter ? `CIPHER "${state.activeCipherLetter}"` : 'CRYPTOGRAM',
        text: 'Each cipher letter stands for one true letter.',
        counter: `${pct}%`,
      });
    }
  }, [dupes.size, entry.author, entry.id, isEntrySolved, onContextStripChange, puzzle, state, witToast]);

  useEffect(() => {
    return keyboardChannel.subscribe((ev) => {
      if (isCryptogramEntrySolved(stateRef.current, puzzle)) return;
      if (ev.type === 'char') {
        const up = ev.value.toUpperCase();
        if (stateRef.current.activeCipherLetter && up === stateRef.current.activeCipherLetter) {
          const selfWit = getCryptogramWitLine(puzzle.id, 'selfMapNudge');
          if (selfWit) {
            onPlayFoley('error_thud', { volume: 0.65 });
            setWitToast(selfWit);
            window.setTimeout(() => setWitToast((c) => (c === selfWit ? '' : c)), 2600);
            return;
          }
        }
        const next = assignCryptogramLetter(stateRef.current, puzzle, ev.value);
        if (next !== stateRef.current) {
          const nextDupes = findDuplicatePlainMappings(next.mappings);
          onPlayFoley(nextDupes.has(ev.value.toUpperCase()) ? 'error_thud' : 'key_tap', {
            volume: 0.75,
          });
          persistState(next);
        }
      } else if (ev.type === 'backspace') {
        const next = clearActiveCryptogramLetter(stateRef.current, puzzle);
        if (next !== stateRef.current) {
          onPlayFoley('key_backspace');
          persistState(next);
        }
      }
    });
  }, [keyboardChannel, onPlayFoley, persistState, puzzle]);

  useEffect(() => {
    registerHandle({
      requestHint() {
        if (isCryptogramEntrySolved(stateRef.current, puzzle)) return;
        const { state: next, revealedCipher } = applyCryptogramHint(stateRef.current, puzzle);
        if (revealedCipher) {
          onPlayFoley('hint_rustle');
          persistState(next);
        }
      },
      undo() {
        const next = undoCryptogram(stateRef.current);
        if (next !== stateRef.current) {
          onPlayFoley('pencil_tap');
          persistState(next);
        }
      },
      redo() {
        const next = redoCryptogram(stateRef.current);
        if (next !== stateRef.current) {
          onPlayFoley('pencil_tap');
          persistState(next);
        }
      },
      reset() {
        solvedFiredRef.current = false;
        startedAtRef.current = Date.now();
        onPlayFoley('page_flip');
        persistState(createInitialCryptogramState(puzzle, stateRef.current.entryIndex));
      },
      zoomReset() {
        // Fits natively without zoom
      },
    });
    return () => registerHandle(null);
  }, [onPlayFoley, persistState, puzzle, registerHandle]);

  const cipherWords = useMemo(
    () => entry.ciphertext.toUpperCase().trim().split(/\s+/).filter(Boolean),
    [entry.ciphertext],
  );

  const isTight = viewportMode === 'portrait-tight';
  const isLandscape = viewportMode === 'landscape';
  const tileW = isTight || isLandscape ? 24 : 28;
  const tileH = isTight || isLandscape ? 42 : 46;

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: isTight ? '8px' : '12px',
        width: '100%',
        height: '100%',
        padding: isTight ? '6px 8px' : '10px 14px',
        boxSizing: 'border-box',
        backgroundColor: PRINT_PALETTE.paper,
        color: PRINT_PALETTE.ink,
        fontFamily: PRINT_TYPOGRAPHY.uiFamily,
        userSelect: 'none',
        overflowY: 'auto',
      }}
    >
      {/* Sculpted Collector's Dark-Walnut & Burnished-Brass Quote Tray (Word-boundary safe!) */}
      <div
        data-bezel="walnut-brass"
        style={{
          width: '100%',
          maxWidth: '466px',
          padding: isTight || isLandscape ? '4px' : '7px',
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
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'flex-end',
          justifyContent: 'center',
          rowGap: isTight ? '8px' : '12px',
          columnGap: isTight ? '12px' : '16px',
          padding: isTight ? '8px' : '12px',
          backgroundColor: '#FAF6EC',
          borderWidth: '1.5px',
          borderStyle: 'solid',
          borderColor: isEntrySolved ? PRINT_PALETTE.pressGreen : '#9B7426',
          boxShadow: 'inset 0 1px 4px rgba(28, 27, 25, 0.08)',
        }}
      >
        {cipherWords.map((word, wIdx) => (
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
              const isLetter = /^[A-Z]$/.test(ch);
              if (!isLetter) {
                return (
                  <span
                    key={cIdx}
                    style={{
                      fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                      fontSize: '20px',
                      fontWeight: 700,
                      color: PRINT_PALETTE.ink,
                      paddingBottom: '16px',
                    }}
                  >
                    {ch}
                  </span>
                );
              }

              const mapped = state.mappings[ch] ?? '';
              const isLocked = state.lockedCipherLetters.includes(ch);
              const isActive = !isEntrySolved && state.activeCipherLetter === ch;
              const isConflict = mapped !== '' && dupes.has(mapped);

              return (
                <button
                  key={cIdx}
                  type="button"
                  onClick={() => {
                    if (isEntrySolved) return;
                    onPlayFoley('ui_click');
                    persistState(selectCipherLetter(stateRef.current, puzzle, ch));
                  }}
                  aria-label={`Cipher ${ch}, decoded ${mapped || 'blank'}`}
                  style={{
                    width: `${tileW}px`,
                    minHeight: `${tileH}px`,
                    padding: '2px 0',
                    borderWidth: isActive ? '2px' : '1px',
                    borderStyle: 'solid',
                    borderColor: isConflict
                      ? PRINT_PALETTE.vermilion
                      : isActive
                        ? PRINT_PALETTE.cobalt
                        : 'transparent',
                    borderRadius: '3px',
                    backgroundColor: isEntrySolved
                      ? '#DCEEE3'
                      : isConflict
                        ? '#FDECE9'
                        : isActive
                          ? '#F8DF9C'
                          : isLocked
                            ? '#E4EDF5'
                            : PRINT_PALETTE.paper,
                    display: 'inline-flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    cursor: isEntrySolved ? 'default' : 'pointer',
                  }}
                >
                  <span
                    style={{
                      fontSize: isTight ? '16px' : '18px',
                      fontWeight: 800,
                      lineHeight: 1.1,
                      color: isConflict
                        ? PRINT_PALETTE.vermilion
                        : isEntrySolved
                          ? PRINT_PALETTE.pressGreen
                          : isLocked
                            ? PRINT_PALETTE.cobalt
                            : PRINT_PALETTE.ink,
                    }}
                  >
                    {mapped || '\u00A0'}
                  </span>
                  <span
                    style={{
                      width: '80%',
                      height: '1.5px',
                      backgroundColor: isActive ? PRINT_PALETTE.cobalt : PRINT_PALETTE.ink,
                    }}
                  />
                  <span
                    style={{
                      fontSize: '12px',
                      fontWeight: 700,
                      lineHeight: 1.1,
                      color: PRINT_PALETTE.graphite,
                    }}
                  >
                    {ch}
                  </span>
                </button>
              );
            })}
          </div>
        ))}
      </div>
      </div>

      {/* Author Attribution Banner (revealed crisply on crack!) + Next Quote replay */}
      {isEntrySolved ? (
        <div
          style={{
            textAlign: 'center',
            padding: '10px 16px',
            backgroundColor: '#E2EFE7',
            borderWidth: '1.5px',
            borderStyle: 'solid',
            borderColor: PRINT_PALETTE.pressGreen,
            maxWidth: '380px',
          }}
        >
          <div
            style={{
              fontFamily: PRINT_TYPOGRAPHY.displayFamily,
              fontSize: '17px',
              fontWeight: 800,
              color: PRINT_PALETTE.pressGreen,
            }}
          >
            — {entry.author}
          </div>
          {puzzle.entries.length > 1 && (
            <button
              type="button"
              onClick={() => {
                onPlayFoley('page_flip');
                persistState(advanceCryptogramEntry(stateRef.current, puzzle));
              }}
              style={{
                marginTop: '8px',
                minHeight: '44px',
                padding: '0 16px',
                borderWidth: '1.5px',
                borderStyle: 'solid',
                borderColor: PRINT_PALETTE.cobalt,
                backgroundColor: PRINT_PALETTE.cobalt,
                color: PRINT_PALETTE.inkOnAccent,
                fontFamily: PRINT_TYPOGRAPHY.uiFamily,
                fontSize: '13px',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Next Quote ({((state.entryIndex + 1) % puzzle.entries.length) + 1}/
              {puzzle.entries.length}) →
            </button>
          )}
        </div>
      ) : (
        <div
          style={{
            fontSize: '12px',
            fontStyle: 'italic',
            color: PRINT_PALETTE.graphite,
            textAlign: 'center',
            maxWidth: '360px',
          }}
        >
          Clue: {entry.hint}
        </div>
      )}
    </div>
  );
};
