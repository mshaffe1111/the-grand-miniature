import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CELEBRATION_TIMING,
  PRINT_PALETTE,
  PRINT_TYPOGRAPHY,
  type PuzzlePageProps,
  type SudokuData,
} from '../../contracts';
import { getSudokuWitLine } from '../shared/livingWorldWit';
import {
  applySudokuHint,
  computeRemainingDigitCounts,
  computeSudokuProgressPercent,
  createInitialSudokuState,
  eraseSudokuCell,
  findSudokuConflicts,
  hydrateSudokuState,
  inputSudokuDigit,
  isGivenCell,
  isSudokuSolved,
  moveSudokuSelection,
  redoSudoku,
  selectSudokuCell,
  setSudokuTool,
  toggleSudokuLockedDigit,
  undoSudoku,
  type SudokuState,
} from './engine';

export const SudokuView: React.FC<PuzzlePageProps<SudokuData, SudokuState>> = ({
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
  const [state, setState] = useState<SudokuState>(() => hydrateSudokuState(puzzle, savedState));
  const [hintBanner, setHintBanner] = useState<string>('');
  const [witToast, setWitToast] = useState<string>('');
  const [celebrating, setCelebrating] = useState(false);

  const stateRef = useRef(state);
  stateRef.current = state;
  const solvedFiredRef = useRef(externalSolved);
  const halfwayShownRef = useRef(false);
  const startedAtRef = useRef(Date.now());

  useEffect(() => {
    const next = hydrateSudokuState(puzzle, savedState);
    setState(next);
    stateRef.current = next;
    setHintBanner('');
    setWitToast('');
    setCelebrating(false);
    solvedFiredRef.current = externalSolved || isSudokuSolved(next, puzzle);
    halfwayShownRef.current = computeSudokuProgressPercent(next, puzzle) >= 50;
    startedAtRef.current = Date.now();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [puzzle.id]);

  const isSolvedNow = externalSolved || isSudokuSolved(state, puzzle);
  const conflicts = useMemo(
    () => findSudokuConflicts(state.values, puzzle),
    [puzzle, state.values],
  );
  const remainingCounts = useMemo(
    () => computeRemainingDigitCounts(state.values, puzzle),
    [puzzle, state.values],
  );

  const persistState = useCallback(
    (next: SudokuState) => {
      stateRef.current = next;
      setState(next);
      const pct = computeSudokuProgressPercent(next, puzzle);
      onStateChange(next, pct);

      if (isSudokuSolved(next, puzzle)) {
        if (!solvedFiredRef.current) {
          solvedFiredRef.current = true;
          setCelebrating(true);
          onPlayFoley('success_chime');
          const solvedWit = getSudokuWitLine(
            puzzle.id,
            puzzle.size === 6 ? 'solved6x6' : 'solved9x9',
          );
          onSolved({
            puzzleId: puzzle.id,
            elapsedMs: Date.now() - startedAtRef.current,
            hintsUsed: next.hintsUsed,
            summaryLine: solvedWit ?? puzzle.flavorNote,
          });
        }
      } else {
        solvedFiredRef.current = false;
        setCelebrating(false);
        if (pct >= 50 && !halfwayShownRef.current) {
          halfwayShownRef.current = true;
          const halfWit = getSudokuWitLine(
            puzzle.id,
            puzzle.size === 6 ? 'halfway6x6' : 'halfway9x9',
          );
          if (halfWit) {
            setWitToast(halfWit);
            window.setTimeout(() => setWitToast((c) => (c === halfWit ? '' : c)), 3000);
          }
        }
      }
    },
    [onPlayFoley, onSolved, onStateChange, puzzle],
  );

  // Publish Shell PaperLogicPad spec (sudoku-6 or sudoku-9)
  useEffect(() => {
    onKeyboardSpecChange({
      kind: isSolvedNow ? 'none' : 'logic-pad',
      logicMode: puzzle.size === 6 ? 'sudoku-6' : 'sudoku-9',
      activeLogicTool: state.tool,
    });
  }, [isSolvedNow, onKeyboardSpecChange, puzzle.size, state.tool]);

  useEffect(() => {
    onCapabilitiesChange({
      canUndo: state.undoStack.length > 0,
      canRedo: state.redoStack.length > 0,
      canHint: !isSolvedNow,
      isZoomed: false,
    });
  }, [isSolvedNow, onCapabilitiesChange, state.redoStack.length, state.undoStack.length]);

  // Crisp <= 65 char Context Strip (wired with Vol. 2 nautical wit + clean fallback!)
  useEffect(() => {
    const pct = computeSudokuProgressPercent(state, puzzle);
    if (isSolvedNow) {
      const solvedWit = getSudokuWitLine(
        puzzle.id,
        puzzle.size === 6 ? 'solved6x6' : 'solved9x9',
      );
      onContextStripChange({
        label: `${puzzle.size}×${puzzle.size} SUDOKU`,
        text: solvedWit ?? 'Every row, column, and box balanced cleanly!',
        counter: 'SOLVED',
      });
    } else if (hintBanner) {
      onContextStripChange({
        label: 'LOGIC HINT',
        text: hintBanner,
        counter: `${pct}%`,
      });
    } else if (conflicts.size > 0) {
      onContextStripChange({
        label: 'CONFLICT',
        text:
          getSudokuWitLine(puzzle.id, 'conflictNudge') ??
          'Duplicate digits spotted — check the highlighted row or box.',
        counter: `${pct}%`,
      });
    } else if (witToast) {
      onContextStripChange({
        label: `${puzzle.size}×${puzzle.size} SUDOKU`,
        text: witToast,
        counter: `${pct}%`,
      });
    } else if (state.lockedDigit !== null) {
      onContextStripChange({
        label: `PINNED #${state.lockedDigit}`,
        text: `Tap empty cells to stamp ${state.lockedDigit} (${state.tool === 'pencil' ? 'notes' : 'ink'}).`,
        counter: `${pct}%`,
      });
    } else {
      onContextStripChange({
        label: `${puzzle.size}×${puzzle.size} SUDOKU`,
        text: `Fill each row, col & box with 1–${puzzle.size}.`,
        counter: `${pct}%`,
      });
    }
  }, [conflicts.size, hintBanner, isSolvedNow, onContextStripChange, puzzle, state, witToast]);

  // Subscribe cleanly to PaperLogicPad events (zero <input> tags!)
  useEffect(() => {
    return keyboardChannel.subscribe((ev) => {
      if (solvedFiredRef.current) return;
      const cur = stateRef.current;
      if (ev.type === 'logic-digit') {
        setHintBanner('');
        const next = inputSudokuDigit(cur, puzzle, ev.value);
        if (next !== cur) {
          const nextConflicts = findSudokuConflicts(next.values, puzzle);
          if (nextConflicts.has(`${next.selectedRow},${next.selectedCol}`)) {
            onPlayFoley('error_thud', { volume: 0.7 });
          } else {
            onPlayFoley('pencil_tap', { pitchRate: cur.tool === 'pencil' ? 1.12 : 0.98 });
          }
          persistState(next);
        }
      } else if (ev.type === 'logic-tool') {
        if (ev.tool === 'fill' || ev.tool === 'pencil') {
          onPlayFoley('ui_click');
          if (ev.tool === 'pencil') {
            const pWit = getSudokuWitLine(puzzle.id, 'pencilModeOn');
            if (pWit) {
              setWitToast(pWit);
              window.setTimeout(() => setWitToast((c) => (c === pWit ? '' : c)), 2400);
            }
          }
          persistState(setSudokuTool(cur, ev.tool));
        } else if (ev.tool === 'erase') {
          const next = eraseSudokuCell(cur, puzzle);
          if (next !== cur) {
            onPlayFoley('key_backspace');
            persistState(next);
          }
        }
      }
    });
  }, [keyboardChannel, onPlayFoley, persistState, puzzle]);

  // Physical PC keyboard convenience (1-9, Backspace/Delete, Arrow keys, N for Pencil toggle)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (solvedFiredRef.current) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const cur = stateRef.current;
      if (/^[1-9]$/.test(e.key)) {
        const d = Number(e.key);
        if (d <= puzzle.size) {
          e.preventDefault();
          const next = inputSudokuDigit(cur, puzzle, d);
          if (next !== cur) {
            onPlayFoley('pencil_tap');
            persistState(next);
          }
        }
      } else if (e.key === 'Backspace' || e.key === 'Delete') {
        e.preventDefault();
        const next = eraseSudokuCell(cur, puzzle);
        if (next !== cur) {
          onPlayFoley('key_backspace');
          persistState(next);
        }
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        persistState(moveSudokuSelection(cur, puzzle, 'up'));
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        persistState(moveSudokuSelection(cur, puzzle, 'down'));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        persistState(moveSudokuSelection(cur, puzzle, 'left'));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        persistState(moveSudokuSelection(cur, puzzle, 'right'));
      } else if (e.key.toLowerCase() === 'n') {
        e.preventDefault();
        onPlayFoley('ui_click');
        persistState(setSudokuTool(cur, cur.tool === 'pencil' ? 'fill' : 'pencil'));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onPlayFoley, persistState, puzzle]);

  useEffect(() => {
    registerHandle({
      requestHint() {
        if (solvedFiredRef.current) return;
        const res = applySudokuHint(stateRef.current, puzzle);
        if (res.cell && res.explanation) {
          onPlayFoley('hint_rustle');
          setHintBanner(res.explanation);
          window.setTimeout(() => setHintBanner(''), 3400);
          persistState(res.state);
        }
      },
      undo() {
        const next = undoSudoku(stateRef.current);
        if (next !== stateRef.current) {
          onPlayFoley('pencil_tap');
          persistState(next);
        }
      },
      redo() {
        const next = redoSudoku(stateRef.current);
        if (next !== stateRef.current) {
          onPlayFoley('pencil_tap');
          persistState(next);
        }
      },
      reset() {
        solvedFiredRef.current = false;
        setCelebrating(false);
        setHintBanner('');
        startedAtRef.current = Date.now();
        onPlayFoley('page_flip');
        persistState(createInitialSudokuState(puzzle));
      },
      zoomReset() {
        // Fits natively without zoom
      },
    });
    return () => registerHandle(null);
  }, [onPlayFoley, persistState, puzzle, registerHandle]);

  const isTight = viewportMode === 'portrait-tight';
  const isLandscape = viewportMode === 'landscape';
  const isDesktop = viewportMode === 'desktop';

  const bezelPadPx = isDesktop ? 7 : isTight || isLandscape ? 3 : 5;
  const cellPx =
    puzzle.size === 6
      ? isDesktop
        ? 58
        : isLandscape
          ? 42
          : isTight
            ? 48
            : 54
      : isDesktop
        ? 44
        : isLandscape
          ? 30
          : isTight
            ? 33
            : 38;

  const selectedValue = state.values[state.selectedRow]?.[state.selectedCol] ?? 0;
  const highlightDigit = state.lockedDigit ?? (selectedValue > 0 ? selectedValue : null);
  const selBoxR = Math.floor(state.selectedRow / puzzle.boxRows);
  const selBoxC = Math.floor(state.selectedCol / puzzle.boxCols);
  const noteCols = puzzle.boxCols;

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: isTight ? '6px' : '8px',
        width: '100%',
        height: '100%',
        padding: isTight ? '4px' : '8px',
        boxSizing: 'border-box',
        backgroundColor: PRINT_PALETTE.paper,
        color: PRINT_PALETTE.ink,
        fontFamily: PRINT_TYPOGRAPHY.uiFamily,
        userSelect: 'none',
        overflow: 'hidden',
      }}
    >
      {/* Digit-First Pin Strip (compact >= 44px touch chips showing remaining counts!) */}
      {!isSolvedNow && !isLandscape && (
        <div
          role="group"
          aria-label="Pin digit for fast entry"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '4px',
            flexWrap: 'nowrap',
            width: '100%',
            maxWidth: `${cellPx * puzzle.size + 8}px`,
          }}
        >
          {Array.from({ length: puzzle.size }, (_, idx) => {
            const d = idx + 1;
            const left = remainingCounts[d] ?? 0;
            const pinned = state.lockedDigit === d;
            return (
              <button
                key={d}
                type="button"
                aria-pressed={pinned}
                aria-label={`Pin ${d}, ${left} left`}
                onClick={() => {
                  onPlayFoley('ui_click');
                  persistState(toggleSudokuLockedDigit(stateRef.current, puzzle, d));
                }}
                style={{
                  flex: '1 1 0',
                  minWidth: 0,
                  minHeight: '44px',
                  padding: '2px 0',
                  borderWidth: pinned ? '2px' : '1px',
                  borderStyle: 'solid',
                  borderColor: pinned ? PRINT_PALETTE.cobalt : PRINT_PALETTE.paperRule,
                  borderRadius: '3px',
                  backgroundColor: pinned
                    ? PRINT_PALETTE.cobalt
                    : left === 0
                      ? '#E5DFD0'
                      : PRINT_PALETTE.paperWarm,
                  color: pinned
                    ? PRINT_PALETTE.inkOnAccent
                    : left === 0
                      ? PRINT_PALETTE.graphite
                      : PRINT_PALETTE.ink,
                  opacity: left === 0 && !pinned ? 0.52 : 1,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  lineHeight: 1.05,
                  cursor: 'pointer',
                }}
              >
                <span style={{ fontSize: '14px', fontWeight: 800 }}>{d}</span>
                <span style={{ fontSize: '12px', fontWeight: 600, opacity: 0.85 }}>
                  {left === 0 ? '✓' : left}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Sculpted Collector's Dark-Walnut & Burnished-Brass Sudoku Tray */}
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
        aria-label={puzzle.title}
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${puzzle.size}, ${cellPx}px)`,
          gridTemplateRows: `repeat(${puzzle.size}, ${cellPx}px)`,
          width: 'fit-content',
          borderWidth: '2px',
          borderStyle: 'solid',
          borderColor: PRINT_PALETTE.ink,
          backgroundColor: PRINT_PALETTE.paper,
        }}
      >
        {state.values.map((rowArr, r) =>
          rowArr.map((val, c) => {
            const given = isGivenCell(puzzle, r, c);
            const isSel = !isSolvedNow && r === state.selectedRow && c === state.selectedCol;
            const inSameBox =
              Math.floor(r / puzzle.boxRows) === selBoxR &&
              Math.floor(c / puzzle.boxCols) === selBoxC;
            const isPeer =
              !isSolvedNow &&
              !isSel &&
              (r === state.selectedRow || c === state.selectedCol || inSameBox);
            const isSameDigit = !isSolvedNow && !isSel && highlightDigit !== null && val === highlightDigit;
            const hasConflict = conflicts.has(`${r},${c}`);
            const cellNotes = state.notes[r][c];
            const thickRight = (c + 1) % puzzle.boxCols === 0 && c !== puzzle.size - 1;
            const thickBottom = (r + 1) % puzzle.boxRows === 0 && r !== puzzle.size - 1;
            const delayMs = celebrating ? (r + c) * 28 : 0;

            const bg = celebrating
              ? '#D6ECDF'
              : hasConflict
                ? '#FDECE9'
                : isSel
                  ? '#F8DF9C'
                  : isSameDigit
                    ? '#EFE0B3'
                    : isPeer
                      ? '#E8F0F8'
                      : given
                        ? '#F0E9DA'
                        : PRINT_PALETTE.paper;

            return (
              <button
                key={`${r}-${c}`}
                type="button"
                role="gridcell"
                aria-label={`Row ${r + 1} Col ${c + 1}${val > 0 ? ` value ${val}` : ' empty'}`}
                onPointerDown={(e) => {
                  e.preventDefault();
                  if (isSolvedNow) return;
                  onPlayFoley('ui_click');
                  persistState(selectSudokuCell(stateRef.current, puzzle, r, c));
                }}
                style={{
                  position: 'relative',
                  width: `${cellPx}px`,
                  height: `${cellPx}px`,
                  boxSizing: 'border-box',
                  padding: 0,
                  margin: 0,
                  borderTopWidth: '0px',
                  borderLeftWidth: '0px',
                  borderRightWidth: c === puzzle.size - 1 ? '0px' : thickRight ? '2px' : '1px',
                  borderBottomWidth: r === puzzle.size - 1 ? '0px' : thickBottom ? '2px' : '1px',
                  borderStyle: 'solid',
                  borderTopColor: 'transparent',
                  borderLeftColor: 'transparent',
                  borderRightColor: thickRight ? PRINT_PALETTE.ink : PRINT_PALETTE.paperRule,
                  borderBottomColor: thickBottom ? PRINT_PALETTE.ink : PRINT_PALETTE.paperRule,
                  borderRadius: 0,
                  backgroundColor: bg,
                  boxShadow: isSel ? `inset 0 0 0 2.5px ${PRINT_PALETTE.cobalt}` : 'none',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: isSolvedNow ? 'default' : 'pointer',
                  transition: `background-color ${CELEBRATION_TIMING.rippleMs / 2}ms ease ${delayMs}ms`,
                }}
              >
                {val > 0 ? (
                  <span
                    style={{
                      fontFamily: PRINT_TYPOGRAPHY.uiFamily,
                      fontSize: `${Math.round(cellPx * 0.56)}px`,
                      fontWeight: given ? 800 : 700,
                      fontVariantNumeric: 'tabular-nums',
                      color: hasConflict
                        ? PRINT_PALETTE.vermilion
                        : given
                          ? PRINT_PALETTE.ink
                          : PRINT_PALETTE.cobalt,
                      lineHeight: 1,
                    }}
                  >
                    {val}
                  </span>
                ) : cellNotes.length > 0 ? (
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: `repeat(${noteCols}, 1fr)`,
                      width: '92%',
                      height: '92%',
                      alignItems: 'center',
                      justifyItems: 'center',
                    }}
                  >
                    {Array.from({ length: puzzle.size }, (_, idx) => {
                      const d = idx + 1;
                      const present = cellNotes.includes(d);
                      return (
                        <span
                          key={d}
                          style={{
                            fontSize: `${Math.max(12, Math.round(cellPx * 0.26))}px`,
                            fontWeight: highlightDigit === d ? 800 : 600,
                            lineHeight: 1,
                            color:
                              highlightDigit === d
                                ? PRINT_PALETTE.cobalt
                                : PRINT_PALETTE.graphite,
                            opacity: present ? 1 : 0,
                          }}
                        >
                          {d}
                        </span>
                      );
                    })}
                  </div>
                ) : null}
              </button>
            );
          }),
        )}
      </div>
      </div>

      {isSolvedNow && (
        <div
          style={{
            fontSize: '13px',
            fontWeight: 600,
            color: PRINT_PALETTE.pressGreen,
            textAlign: 'center',
            maxWidth: '340px',
          }}
        >
          {puzzle.flavorNote}
        </div>
      )}
    </div>
  );
};
