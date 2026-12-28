import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PUZZLE_CSS_TOKENS } from '../shared/puzzleThemeVars';
import { useStaleSolvedSelfHeal } from '../shared/useStaleSolvedSelfHeal';
import {
  PRINT_PALETTE,
  PRINT_TYPOGRAPHY,
  type CryptogramData,
  type PuzzlePageProps,
} from '../../contracts';
import { getCryptogramSolvedLine, getCryptogramWitLine } from '../shared/livingWorldWit';
import { getVol2CryptogramData } from '../shared/vol2ReplayBank';
import {
  guardSavedStateForBoard,
  resolveSavedEntryIndex,
  withBoardSaveStamp,
} from '../shared/saveHygiene';
import {
  notifyBoardSolved,
  publishBoardPoolSummary,
  useBoardSessionBridge,
} from '../shared/boardSessionBridge';
import {
  getCachedLazyCryptograms,
  isCampaignPuzzleId,
  loadLazyCryptograms,
  useLazyReplayExtras,
} from '../content/lazyReplayLoader';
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
  const basePuzzle = useMemo(() => getVol2CryptogramData(rawPuzzle), [rawPuzzle]);
  const { extras: wave5CryptoEntries, loading: lazyLoading } = useLazyReplayExtras(
    isCampaignPuzzleId(rawPuzzle.id),
    () => getCachedLazyCryptograms(),
    () => loadLazyCryptograms(),
    `crypto-lazy:${rawPuzzle.id}`,
  );
  const puzzle = useMemo(() => {
    if (wave5CryptoEntries.length === 0) return basePuzzle;
    const seen = new Set(basePuzzle.entries.map((e) => e.id));
    const extras = wave5CryptoEntries.filter((e) => !seen.has(e.id));
    if (extras.length === 0) return basePuzzle;
    return {
      ...basePuzzle,
      entries: [...basePuzzle.entries, ...extras],
    };
  }, [basePuzzle, wave5CryptoEntries]);
  const hydrateGuardedCryptogram = useCallback(
    (saved: CryptogramState | null | undefined): CryptogramState => {
      const typed = saved as (CryptogramState & { boardId?: string }) | null | undefined;
      const idx = resolveSavedEntryIndex(
        puzzle.entries,
        (e) => e.id,
        typed,
        typed?.entryIndex ?? 0,
      );
      const targetBoardId = getActiveCryptogramEntry(puzzle, idx).id;
      const guarded = guardSavedStateForBoard(saved, targetBoardId);
      return hydrateCryptogramState(puzzle, guarded ? { ...guarded, entryIndex: idx } : null);
    },
    [puzzle],
  );
  const [state, setState] = useState<CryptogramState>(() => hydrateGuardedCryptogram(savedState));
  const deepCryptoHydratedForRef = useRef<string | null>(null);
  useEffect(() => {
    if (lazyLoading || deepCryptoHydratedForRef.current === puzzle.id) return;
    deepCryptoHydratedForRef.current = puzzle.id;
    const typed = savedState as (CryptogramState & { boardId?: string }) | null | undefined;
    const savedIdx = resolveSavedEntryIndex(
      puzzle.entries,
      (e) => e.id,
      typed,
      typed?.entryIndex ?? 0,
    );
    if (savedIdx >= basePuzzle.entries.length && savedIdx < puzzle.entries.length) {
      const next = hydrateGuardedCryptogram(savedState);
      setState(next);
      stateRef.current = next;
      solvedFiredRef.current = isCryptogramEntrySolved(next, puzzle);
    }
  }, [basePuzzle.entries.length, hydrateGuardedCryptogram, lazyLoading, puzzle, savedState]);
  const [witToast, setWitToast] = useState<string>('');

  const stateRef = useRef(state);
  stateRef.current = state;
  const solvedFiredRef = useRef(isCryptogramEntrySolved(state, puzzle));
  const halfwayShownRef = useRef(false);
  const startedAtRef = useRef(Date.now());
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const prevSavedStateRef = useRef<CryptogramState | null | undefined>(savedState);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  }, [puzzle.id, state.entryIndex]);

  const hydratedPuzzleIdRef = useRef<string>(puzzle.id);
  useEffect(() => {
    if (hydratedPuzzleIdRef.current === puzzle.id) return;
    hydratedPuzzleIdRef.current = puzzle.id;
    const next = hydrateGuardedCryptogram(savedState);
    setState(next);
    stateRef.current = next;
    setWitToast('');
    solvedFiredRef.current = isCryptogramEntrySolved(next, puzzle);
    halfwayShownRef.current = computeCryptogramProgressPercent(next, puzzle) >= 50;
    startedAtRef.current = Date.now();
    prevSavedStateRef.current = savedState;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [puzzle.id]);

  // Guard against external Shell Clear Page / Play Again deleting savedState directly
  useEffect(() => {
    const prevSaved = prevSavedStateRef.current;
    prevSavedStateRef.current = savedState;
    const hasProgress =
      stateRef.current.undoStack.length > 0 ||
      computeCryptogramProgressPercent(stateRef.current, puzzle) > 0 ||
      isCryptogramEntrySolved(stateRef.current, puzzle) ||
      solvedFiredRef.current;
    if (prevSaved != null && savedState == null && hasProgress) {
      solvedFiredRef.current = false;
      halfwayShownRef.current = false;
      setWitToast('');
      startedAtRef.current = Date.now();
      const fresh = createInitialCryptogramState(puzzle, stateRef.current.entryIndex);
      stateRef.current = fresh;
      setState(fresh);
    }
  }, [puzzle, savedState]);

  const entry = useMemo(
    () => getActiveCryptogramEntry(puzzle, state.entryIndex),
    [puzzle, state.entryIndex],
  );
  const isEntrySolved = isCryptogramEntrySolved(state, puzzle);

  const savedCryptoBoardId = (savedState as (CryptogramState & { boardId?: string }) | null)?.boardId;
  useStaleSolvedSelfHeal({
    externalSolved,
    isSolvedNow: isEntrySolved,
    healKey: `${puzzle.id}:${state.entryIndex}`,
    getEnvelope: () =>
      withBoardSaveStamp(
        stateRef.current,
        getActiveCryptogramEntry(puzzle, stateRef.current.entryIndex).id,
      ),
    getProgressPercent: () => computeCryptogramProgressPercent(stateRef.current, puzzle),
    onStateChange,
    paused:
      lazyLoading &&
      ((savedState?.entryIndex ?? 0) >= basePuzzle.entries.length ||
        Boolean(
          savedCryptoBoardId && !basePuzzle.entries.some((e) => e.id === savedCryptoBoardId),
        )),
  });
  const dupes = useMemo(() => findDuplicatePlainMappings(state.mappings), [state.mappings]);
  const keyStates = useMemo(() => computeCryptogramKeyboardStates(state), [state]);

  const persistState = useCallback(
    (next: CryptogramState) => {
      stateRef.current = next;
      setState(next);
      const pct = computeCryptogramProgressPercent(next, puzzle);
      const activeForStamp = getActiveCryptogramEntry(puzzle, next.entryIndex);
      onStateChange(
        withBoardSaveStamp(
          { ...next, replayIndex: next.entryIndex } as CryptogramState,
          activeForStamp.id,
        ),
        pct,
      );

      if (isCryptogramEntrySolved(next, puzzle)) {
        if (!solvedFiredRef.current) {
          solvedFiredRef.current = true;
          onPlayFoley('success_chime');
          const active = getActiveCryptogramEntry(puzzle, next.entryIndex);
          const solvedWit = getCryptogramSolvedLine(active.id);
          notifyBoardSolved(onSolved, {
            puzzleId: puzzle.id,
            boardId: active.id,
            difficulty: 'medium',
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
  }, [isEntrySolved, keyStates, onKeyboardSpecChange, state.entryIndex]);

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

  // Desktop PC keyboard navigation (ArrowLeft/Right/Tab step cipher letters; A-Z/Backspace fallback when outside BookShell)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
      if (isCryptogramEntrySolved(stateRef.current, puzzle)) return;
      const curEntry = getActiveCryptogramEntry(puzzle, stateRef.current.entryIndex);
      const cipherOrder: string[] = [];
      for (const ch of curEntry.ciphertext.toUpperCase()) {
        if (/^[A-Z]$/.test(ch) && !cipherOrder.includes(ch)) cipherOrder.push(ch);
      }
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft' || e.key === 'Tab') {
        if (cipherOrder.length === 0) return;
        e.preventDefault();
        const dir = e.key === 'ArrowLeft' || (e.key === 'Tab' && e.shiftKey) ? -1 : 1;
        const curIdx = stateRef.current.activeCipherLetter
          ? cipherOrder.indexOf(stateRef.current.activeCipherLetter)
          : -1;
        const nextCh = cipherOrder[(curIdx + dir + cipherOrder.length) % cipherOrder.length];
        onPlayFoley('ui_click');
        persistState(selectCipherLetter(stateRef.current, puzzle, nextCh));
      } else if (/^[a-zA-Z]$/.test(e.key)) {
        e.preventDefault();
        const next = assignCryptogramLetter(stateRef.current, puzzle, e.key);
        if (next !== stateRef.current) {
          const nextDupes = findDuplicatePlainMappings(next.mappings);
          onPlayFoley(nextDupes.has(e.key.toUpperCase()) ? 'error_thud' : 'key_tap', { volume: 0.75 });
          persistState(next);
        }
      } else if (e.key === 'Backspace' || e.key === 'Delete') {
        e.preventDefault();
        const next = clearActiveCryptogramLetter(stateRef.current, puzzle);
        if (next !== stateRef.current) {
          onPlayFoley('key_backspace');
          persistState(next);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onPlayFoley, persistState, puzzle]);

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

  const handleJumpToQuote = useCallback(
    (targetIdx: number) => {
      const clampedIdx = Math.min(Math.max(0, targetIdx), Math.max(0, puzzle.entries.length - 1));
      solvedFiredRef.current = false;
      halfwayShownRef.current = false;
      setWitToast('');
      startedAtRef.current = Date.now();
      onPlayFoley('page_flip');
      const next = createInitialCryptogramState(puzzle, clampedIdx);
      persistState(next);
      publishBoardPoolSummary(puzzle.id, {
        currentIndex: clampedIdx,
        total: puzzle.entries.length,
        items: puzzle.entries.map((e, idx) => ({
          index: idx,
          id: e.id,
          title: `Quote #${idx + 1}`,
          solved: false,
        })),
      });
    },
    [onPlayFoley, persistState, puzzle],
  );

  const cryptoSummaryItems = useMemo(
    () =>
      puzzle.entries.map((e, idx) => ({
        index: idx,
        id: e.id,
        title: `Quote #${idx + 1}`,
        solved: idx === state.entryIndex && isEntrySolved,
      })),
    [isEntrySolved, puzzle.entries, state.entryIndex],
  );

  useBoardSessionBridge({
    puzzleId: puzzle.id,
    currentIndex: state.entryIndex,
    items: cryptoSummaryItems,
    isCurrentSolved: isEntrySolved,
    lazyLoading,
    onJumpToBoard: handleJumpToQuote,
  });

  const cipherWords = useMemo(
    () => entry.ciphertext.toUpperCase().trim().split(/\s+/).filter(Boolean),
    [entry.ciphertext],
  );

  const isTight = viewportMode === 'portrait-tight';
  const isLandscape = viewportMode === 'landscape';
  const isDesktop = viewportMode === 'desktop';
  const maxWordLen = useMemo(
    () =>
      Math.max(
        1,
        ...cipherWords.map((w) => w.replace(/[^A-Z]/g, '').length),
      ),
    [cipherWords],
  );
  const wordTileGapPx = maxWordLen >= 9 ? 2 : 3;
  const wordTileGap = `${wordTileGapPx}px`;
  // Generous >= 30-34px tiles for standard quotes, while dynamically fitting 9-11 letter + punctuation words
  // cleanly inside the exact inner walnut-brass tray width on 360x660 / 390x844 / 844x390 / 1280x800 (zero horiz overflow!)
  const innerTrayBudgetPx = isDesktop ? 420 : isLandscape ? 362 : isTight ? 294 : 312;
  const baseTileW = isTight ? 30 : isLandscape ? 32 : 34;
  const fitTileW = useMemo(() => {
    let best = baseTileW;
    for (const w of cipherWords) {
      const letters = w.replace(/[^A-Z]/g, '').length;
      if (letters <= 0) continue;
      const punctCount = w.length - letters;
      const totalItems = letters + punctCount;
      const reservedPx = punctCount * 12 + Math.max(0, totalItems - 1) * wordTileGapPx;
      const maxForWord = Math.floor((innerTrayBudgetPx - reservedPx) / letters);
      if (maxForWord < best) best = maxForWord;
    }
    return Math.max(24, best);
  }, [baseTileW, cipherWords, innerTrayBudgetPx, wordTileGapPx]);
  const tileW = fitTileW;
  const tileH = isLandscape ? 40 : isTight ? 42 : 46;

  return (
    <div
      ref={scrollRef}
      data-cryptogram-scroll="true"
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'flex-start',
        width: '100%',
        height: '100%',
        paddingTop: isLandscape ? '4px' : isTight ? '6px' : '8px',
        paddingBottom: isLandscape ? '8px' : '12px',
        paddingLeft: isLandscape || isTight ? '6px' : '8px',
        paddingRight: isLandscape || isTight ? '6px' : '8px',
        boxSizing: 'border-box',
        backgroundColor: PUZZLE_CSS_TOKENS.paper,
        color: PUZZLE_CSS_TOKENS.ink,
        fontFamily: PRINT_TYPOGRAPHY.uiFamily,
        userSelect: 'none',
        overflowY: 'auto',
        overflowX: 'hidden',
      }}
    >
      {/* Safe auto-margin inner column: centers when space permits, pins flush to top (y >= 0) when overflowing! */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: isLandscape ? '5px' : isTight ? '6px' : '10px',
          width: '100%',
          marginTop: 'auto',
          marginBottom: 'auto',
          flexShrink: 0,
        }}
      >
      {/* Sculpted Collector's Dark-Walnut & Burnished-Brass Quote Tray (Word-boundary safe!) */}
      <div
        data-bezel="walnut-brass"
        style={{
          width: '100%',
          maxWidth: isLandscape ? '444px' : '466px',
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
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'flex-end',
          justifyContent: 'center',
          rowGap: isLandscape ? '6px' : isTight ? '7px' : '10px',
          columnGap: isLandscape || isTight ? '12px' : '15px',
          padding: isLandscape ? '6px 8px' : isTight ? '7px 6px' : '10px 8px',
          boxSizing: 'border-box',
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
              gap: wordTileGap,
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
                      color: PUZZLE_CSS_TOKENS.ink,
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
                  data-cryptogram-tile={ch}
                  onClick={() => {
                    if (isEntrySolved) return;
                    onPlayFoley('ui_click');
                    persistState(selectCipherLetter(stateRef.current, puzzle, ch));
                  }}
                  aria-label={`Cipher ${ch}, decoded ${mapped || 'blank'}`}
                  style={{
                    width: `${tileW}px`,
                    minWidth: `${tileW}px`,
                    minHeight: `${tileH}px`,
                    padding: '2px 0',
                    boxSizing: 'border-box',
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
                            : PUZZLE_CSS_TOKENS.paper,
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
                            : PUZZLE_CSS_TOKENS.ink,
                    }}
                  >
                    {mapped || '\u00A0'}
                  </span>
                  <span
                    style={{
                      width: '80%',
                      height: '1.5px',
                      backgroundColor: isActive ? PRINT_PALETTE.cobalt : PUZZLE_CSS_TOKENS.ink,
                    }}
                  />
                  <span
                    style={{
                      fontSize: '12px',
                      fontWeight: 700,
                      lineHeight: 1.1,
                      color: PUZZLE_CSS_TOKENS.graphite,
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
              data-cryptogram-next="true"
              data-next-puzzle-btn="true"
              onClick={() => {
                solvedFiredRef.current = false;
                halfwayShownRef.current = false;
                setWitToast('');
                startedAtRef.current = Date.now();
                onPlayFoley('page_flip');
                const advanced = advanceCryptogramEntry(stateRef.current, puzzle);
                persistState(advanced);
                publishBoardPoolSummary(puzzle.id, {
                  currentIndex: advanced.entryIndex,
                  total: puzzle.entries.length,
                  items: puzzle.entries.map((e, idx) => ({
                    index: idx,
                    id: e.id,
                    title: `Quote #${idx + 1}`,
                    solved: false,
                  })),
                });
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
              Next Quote (#{((state.entryIndex + 1) % puzzle.entries.length) + 1}/
              {puzzle.entries.length}) →
            </button>
          )}
        </div>
      ) : (
        <div
          style={{
            fontSize: '12px',
            fontStyle: 'italic',
            color: PUZZLE_CSS_TOKENS.graphite,
            textAlign: 'center',
            maxWidth: '360px',
          }}
        >
          Clue: {entry.hint}
        </div>
      )}
      </div>
    </div>
  );
};
