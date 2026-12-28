import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CELEBRATION_TIMING,
  PRINT_PALETTE,
  PRINT_TYPOGRAPHY,
  type CodewordData,
  type PuzzlePageProps,
} from '../../contracts';
import { getCodewordWitLine } from '../shared/livingWorldWit';
import {
  applyCodewordHint,
  assignCodewordLetter,
  clearActiveCodewordCode,
  computeCodewordKeyboardStates,
  computeCodewordProgressPercent,
  createInitialCodewordState,
  findDuplicateCodewordLetters,
  getCodeGrid,
  getPresentCodesSorted,
  hydrateCodewordState,
  isCodewordSolved,
  redoCodeword,
  selectCodewordCell,
  selectCodewordCode,
  undoCodeword,
  type CodewordState,
} from './engine';

export const CodewordView: React.FC<PuzzlePageProps<CodewordData, CodewordState>> = ({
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
  const [state, setState] = useState<CodewordState>(() =>
    hydrateCodewordState(puzzle, savedState),
  );
  const [witToast, setWitToast] = useState<string>('');
  const [celebrating, setCelebrating] = useState(false);

  const stateRef = useRef(state);
  stateRef.current = state;
  const solvedFiredRef = useRef(externalSolved);
  const milestoneRef = useRef<number>(0);
  const startedAtRef = useRef(Date.now());

  useEffect(() => {
    const next = hydrateCodewordState(puzzle, savedState);
    setState(next);
    stateRef.current = next;
    setWitToast('');
    setCelebrating(false);
    solvedFiredRef.current = externalSolved || isCodewordSolved(next, puzzle);
    milestoneRef.current = 0;
    startedAtRef.current = Date.now();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [puzzle.id]);

  const codeGrid = useMemo(() => getCodeGrid(puzzle), [puzzle]);
  const presentCodes = useMemo(() => getPresentCodesSorted(puzzle), [puzzle]);
  const dupes = useMemo(
    () => findDuplicateCodewordLetters(state.assignments),
    [state.assignments],
  );
  const keyStates = useMemo(() => computeCodewordKeyboardStates(state), [state]);
  const isSolvedNow = externalSolved || isCodewordSolved(state, puzzle);

  const persistState = useCallback(
    (next: CodewordState) => {
      stateRef.current = next;
      setState(next);
      onStateChange(next, computeCodewordProgressPercent(next, puzzle));

      if (isCodewordSolved(next, puzzle)) {
        if (!solvedFiredRef.current) {
          solvedFiredRef.current = true;
          setCelebrating(true);
          onPlayFoley('success_chime');
          onSolved({
            puzzleId: puzzle.id,
            elapsedMs: Date.now() - startedAtRef.current,
            hintsUsed: next.hintsUsed,
            summaryLine: getCodewordWitLine(puzzle.id, 'solved') ?? puzzle.flavorNote,
          });
        }
      } else {
        solvedFiredRef.current = false;
        setCelebrating(false);
        const cracked = presentCodes.filter((c) => Boolean(next.assignments[c])).length;
        if (cracked >= 12 && milestoneRef.current < 12) {
          milestoneRef.current = 12;
          const line = getCodewordWitLine(puzzle.id, 'milestone12');
          if (line) {
            setWitToast(line);
            window.setTimeout(() => setWitToast((c) => (c === line ? '' : c)), 3000);
          }
        } else if (cracked >= 6 && milestoneRef.current < 6) {
          milestoneRef.current = 6;
          const line = getCodewordWitLine(puzzle.id, 'milestone6');
          if (line) {
            setWitToast(line);
            window.setTimeout(() => setWitToast((c) => (c === line ? '' : c)), 3000);
          }
        }
      }
    },
    [onPlayFoley, onSolved, onStateChange, presentCodes, puzzle],
  );

  // Publish Shell PaperKeyboard spec (zero <input> tags!)
  useEffect(() => {
    onKeyboardSpecChange({
      kind: isSolvedNow ? 'none' : 'qwerty',
      keyStates,
    });
  }, [isSolvedNow, keyStates, onKeyboardSpecChange]);

  useEffect(() => {
    onCapabilitiesChange({
      canUndo: state.undoStack.length > 0,
      canRedo: state.redoStack.length > 0,
      canHint: !isSolvedNow,
      isZoomed: false,
    });
  }, [isSolvedNow, onCapabilitiesChange, state.redoStack.length, state.undoStack.length]);

  // Crisp <= 65 char Context Strip (wired with Vol. 2 Bottle-Chart cipher wit!)
  useEffect(() => {
    const crackedCount = presentCodes.filter((c) => Boolean(state.assignments[c])).length;
    const counter = `${crackedCount}/${presentCodes.length}`;
    if (isSolvedNow) {
      onContextStripChange({
        label: 'CIPHER CRACKED',
        text: getCodewordWitLine(puzzle.id, 'solved') ?? 'Every numbered square decoded cleanly!',
        counter: 'SOLVED',
      });
    } else if (dupes.size > 0) {
      onContextStripChange({
        label: 'DUPLICATE',
        text:
          getCodewordWitLine(puzzle.id, 'duplicateLetter') ??
          'Red letters are assigned to two different codes.',
        counter,
      });
    } else if (witToast) {
      onContextStripChange({
        label: state.activeCode !== null ? `CODE #${state.activeCode}` : 'CODEWORD',
        text: witToast,
        counter,
      });
    } else {
      onContextStripChange({
        label: state.activeCode !== null ? `CODE #${state.activeCode}` : 'CODEWORD',
        text: 'Each number 1–26 stands for one unique letter.',
        counter,
      });
    }
  }, [
    dupes.size,
    isSolvedNow,
    onContextStripChange,
    presentCodes,
    puzzle.id,
    state.activeCode,
    state.assignments,
    witToast,
  ]);

  // Subscribe cleanly to Shell PaperKeyboard
  useEffect(() => {
    return keyboardChannel.subscribe((ev) => {
      if (solvedFiredRef.current) return;
      if (ev.type === 'char') {
        const next = assignCodewordLetter(stateRef.current, puzzle, ev.value);
        if (next !== stateRef.current) {
          const nextDupes = findDuplicateCodewordLetters(next.assignments);
          onPlayFoley(nextDupes.has(ev.value.toUpperCase()) ? 'error_thud' : 'key_tap', {
            volume: 0.78,
          });
          persistState(next);
        }
      } else if (ev.type === 'backspace') {
        const next = clearActiveCodewordCode(stateRef.current, puzzle);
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
        if (solvedFiredRef.current) return;
        const { state: next, revealedCode } = applyCodewordHint(stateRef.current, puzzle);
        if (revealedCode !== null) {
          onPlayFoley('hint_rustle');
          persistState(next);
        }
      },
      undo() {
        const next = undoCodeword(stateRef.current);
        if (next !== stateRef.current) {
          onPlayFoley('pencil_tap');
          persistState(next);
        }
      },
      redo() {
        const next = redoCodeword(stateRef.current);
        if (next !== stateRef.current) {
          onPlayFoley('pencil_tap');
          persistState(next);
        }
      },
      reset() {
        solvedFiredRef.current = false;
        setCelebrating(false);
        startedAtRef.current = Date.now();
        onPlayFoley('page_flip');
        persistState(createInitialCodewordState(puzzle));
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
  const maxDim = Math.max(puzzle.rows, puzzle.cols);

  const bezelPadPx = isDesktop ? 7 : isTight || isLandscape ? 3 : 5;
  const cellPx =
    maxDim >= 9
      ? isDesktop
        ? 40
        : isLandscape
          ? 29
          : isTight
            ? 31
            : 36
      : isDesktop
        ? 46
        : isLandscape
          ? 36
          : isTight
            ? 39
            : 45;

  const gridOuterW = cellPx * puzzle.cols + (puzzle.cols - 1) + 4;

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
        padding: isTight ? '4px 6px' : '8px 10px',
        boxSizing: 'border-box',
        backgroundColor: PRINT_PALETTE.paper,
        color: PRINT_PALETTE.ink,
        fontFamily: PRINT_TYPOGRAPHY.uiFamily,
        userSelect: 'none',
        overflow: 'hidden',
      }}
    >
      {/* Sculpted Collector's Dark-Walnut & Burnished-Brass Codeword Tray */}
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
          gridTemplateColumns: `repeat(${puzzle.cols}, ${cellPx}px)`,
          gridTemplateRows: `repeat(${puzzle.rows}, ${cellPx}px)`,
          width: 'fit-content',
          borderWidth: '2px',
          borderStyle: 'solid',
          borderColor: PRINT_PALETTE.ink,
          backgroundColor: PRINT_PALETTE.ink,
          gap: '1px',
          overflow: 'hidden',
        }}
      >
        {codeGrid.map((rowArr, r) =>
          rowArr.map((code, c) => {
            if (code === null) {
              return (
                <div
                  key={`${r}-${c}`}
                  aria-hidden="true"
                  style={{
                    width: `${cellPx}px`,
                    height: `${cellPx}px`,
                    boxSizing: 'border-box',
                    backgroundColor: '#253240',
                    boxShadow:
                      'inset 1.5px 1.5px 0 rgba(255, 255, 255, 0.12), inset -1.5px -1.5px 0 rgba(0, 0, 0, 0.3)',
                  }}
                />
              );
            }

            const letter = state.assignments[code] ?? '';
            const isLocked = state.lockedCodes.includes(code);
            const isPrimaryCell =
              !isSolvedNow && state.activeCell?.row === r && state.activeCell?.col === c;
            const isSiblingCode = !isSolvedNow && state.activeCode === code;
            const isConflict = letter !== '' && dupes.has(letter);
            const delayMs = celebrating ? (r + c) * 30 : 0;

            const bg = celebrating
              ? '#D6ECDF'
              : isConflict
                ? '#FDECE9'
                : isPrimaryCell
                  ? '#F8DF9C'
                  : isSiblingCode
                    ? '#DCE9F7'
                    : isLocked
                      ? '#EDF2F7'
                      : PRINT_PALETTE.paper;

            return (
              <button
                key={`${r}-${c}`}
                type="button"
                role="gridcell"
                aria-label={`Code ${code}${letter ? `, letter ${letter}` : ', blank'}`}
                onPointerDown={(e) => {
                  e.preventDefault();
                  if (isSolvedNow) return;
                  onPlayFoley('ui_click');
                  persistState(selectCodewordCell(stateRef.current, puzzle, r, c));
                }}
                style={{
                  position: 'relative',
                  width: `${cellPx}px`,
                  height: `${cellPx}px`,
                  boxSizing: 'border-box',
                  padding: 0,
                  margin: 0,
                  border: 'none',
                  borderRadius: 0,
                  backgroundColor: bg,
                  boxShadow: isPrimaryCell ? `inset 0 0 0 2.5px ${PRINT_PALETTE.cobalt}` : 'none',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: isSolvedNow ? 'default' : 'pointer',
                  transition: `background-color ${CELEBRATION_TIMING.rippleMs / 2}ms ease ${delayMs}ms`,
                }}
              >
                <span
                  style={{
                    position: 'absolute',
                    top: '1.5px',
                    left: '2.5px',
                    fontSize: `${Math.max(12, Math.round(cellPx * 0.25))}px`,
                    lineHeight: 1,
                    fontWeight: 700,
                    fontVariantNumeric: 'tabular-nums',
                    color: isSiblingCode ? PRINT_PALETTE.cobalt : PRINT_PALETTE.graphite,
                    pointerEvents: 'none',
                  }}
                >
                  {code}
                </span>

                <span
                  style={{
                    fontFamily: PRINT_TYPOGRAPHY.uiFamily,
                    fontSize: `${Math.max(15, Math.round(cellPx * 0.5))}px`,
                    fontWeight: 800,
                    lineHeight: 1,
                    paddingTop: '5px',
                    color: isConflict
                      ? PRINT_PALETTE.vermilion
                      : isLocked
                        ? PRINT_PALETTE.cobalt
                        : PRINT_PALETTE.ink,
                    pointerEvents: 'none',
                  }}
                >
                  {letter}
                </span>
              </button>
            );
          }),
        )}
      </div>
      </div>

      {/* Engraved Open-Paper 1–26 Cipher Legend Ribbon (>= 44px touch targets, zero bubbles/blocks!) */}
      {!isLandscape && (
        <div
          aria-label="Cipher number legend"
          style={{
            width: '100%',
            maxWidth: `${Math.max(344, gridOuterW + 24)}px`,
            paddingTop: '4px',
            borderTopWidth: '2px',
            borderTopStyle: 'double',
            borderTopColor: PRINT_PALETTE.ink,
            display: 'flex',
            flexWrap: 'nowrap',
            overflowX: 'auto',
            justifyContent: presentCodes.length <= 9 ? 'center' : 'flex-start',
            gap: '4px',
          }}
        >
          {presentCodes.map((code) => {
            const letter = state.assignments[code] ?? '';
            const isLocked = state.lockedCodes.includes(code);
            const isSelected = !isSolvedNow && state.activeCode === code;
            const isConflict = letter !== '' && dupes.has(letter);
            return (
              <button
                key={code}
                type="button"
                onClick={() => {
                  if (isSolvedNow) return;
                  onPlayFoley('ui_click');
                  persistState(selectCodewordCode(stateRef.current, puzzle, code));
                }}
                style={{
                  flexShrink: 0,
                  minWidth: '34px',
                  minHeight: '44px',
                  padding: '2px 4px',
                  borderTopWidth: '0px',
                  borderLeftWidth: '0px',
                  borderRightWidth: '0px',
                  borderBottomWidth: isSelected ? '2.5px' : '1px',
                  borderStyle: 'solid',
                  borderTopColor: 'transparent',
                  borderLeftColor: 'transparent',
                  borderRightColor: 'transparent',
                  borderBottomColor: isConflict
                    ? PRINT_PALETTE.vermilion
                    : isSelected
                      ? PRINT_PALETTE.cobalt
                      : PRINT_PALETTE.paperRule,
                  backgroundColor: isSelected
                    ? '#DCE9F7'
                    : isConflict
                      ? '#FDECE9'
                      : 'transparent',
                  display: 'inline-flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  lineHeight: 1.1,
                  cursor: isSolvedNow ? 'default' : 'pointer',
                }}
              >
                <span
                  style={{
                    fontSize: '12px',
                    fontWeight: 700,
                    fontVariantNumeric: 'tabular-nums',
                    color: PRINT_PALETTE.graphite,
                  }}
                >
                  {code}
                </span>
                <span
                  style={{
                    fontSize: '12px',
                    fontWeight: 800,
                    color: isConflict
                      ? PRINT_PALETTE.vermilion
                      : isLocked
                        ? PRINT_PALETTE.cobalt
                        : letter
                          ? PRINT_PALETTE.ink
                          : PRINT_PALETTE.paperRule,
                  }}
                >
                  {letter || '·'}
                </span>
              </button>
            );
          })}
        </div>
      )}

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
