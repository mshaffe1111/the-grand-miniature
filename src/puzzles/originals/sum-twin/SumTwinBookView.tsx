import React, { useCallback, useEffect, useMemo, useState } from 'react';
import packJson from '../../../../content/shared/originals/sum-twin-64pack.json';
import {
  PRINT_PALETTE,
  PRINT_TYPOGRAPHY,
  type OriginalBookStubData,
  type PuzzlePageProps,
} from '../../../contracts';
import {
  OriginalBookPageFrame,
  type OriginalBookChildRenderProps,
} from '../shared/OriginalBookPageFrame';
import type { OriginalSavedEnvelope, SumTwinBoard } from '../shared/types';
import {
  createInitialSumTwinState,
  evaluateSumTwin,
  getSumTwinValidTopRange,
  isTopLetterLegalForColumn,
  letterToAlphabetValue,
  setSumTwinTopLetter,
  undoSumTwin,
  type SumTwinState,
} from './engine';
import {
  buildBaselineSumTwinLexicon,
  getCachedLiveSumTwinLexicon,
  loadLiveSumTwinLexicon,
  mergeSumTwinLexicons,
} from './lexicon';

const SUM_TWIN_BOARDS: readonly SumTwinBoard[] =
  packJson.boards as unknown as SumTwinBoard[];

const QWERTY_ROWS: readonly (readonly string[])[] = [
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
  ['Z', 'X', 'C', 'V', 'B', 'N', 'M', 'BACK'],
];

const RULER_ROW_1 = 'ABCDEFGHIJKLM'.split('');
const RULER_ROW_2 = 'NOPQRSTUVWXYZ'.split('');

interface SumTwinStageProps {
  ctx: OriginalBookChildRenderProps<SumTwinBoard, SumTwinState>;
  viewportMode: PuzzlePageProps['viewportMode'];
  onPlayFoley: PuzzlePageProps['onPlayFoley'];
  activeCol: number;
  setActiveCol: React.Dispatch<React.SetStateAction<number>>;
  getLexiconForBoard: (board: SumTwinBoard) => Set<string>;
}

const SumTwinStage: React.FC<SumTwinStageProps> = ({
  ctx,
  viewportMode,
  onPlayFoley,
  activeCol,
  setActiveCol,
  getLexiconForBoard,
}) => {
  const { board, state, isStateAligned, isSolved, commitState } = ctx;

  const effectiveLexicon = useMemo(
    () => getLexiconForBoard(board),
    [board, getLexiconForBoard],
  );
  const evaluation = useMemo(
    () => evaluateSumTwin(state, board, effectiveLexicon),
    [board, effectiveLexicon, state],
  );

  const clampedCol = Math.min(Math.max(0, activeCol), board.wordLength - 1);
  const activeSum = board.columnSums[clampedCol] ?? 27;
  const activeRange = useMemo(() => getSumTwinValidTopRange(activeSum), [activeSum]);

  /**
   * Real-User Playtest Catch #1 (Backspace Cursor Snap-Back):
   * - If current active column has a letter -> clear it and KEEP `activeCol` there so the player
   *   can type a replacement immediately.
   * - If current active column is empty AND `activeCol > 0` -> clear `activeCol - 1` AND snap
   *   `activeCol` back to `activeCol - 1` so the brass A1..Z26 ruler & auto-dimmed paper keyboard
   *   instantly align with the cleared column with ZERO extra taps!
   */
  const handleKeyPress = (key: string) => {
    if (!isStateAligned || isSolved) return;
    if (key === 'BACK') {
      if (state.topLetters[clampedCol]) {
        const res = setSumTwinTopLetter(state, board, clampedCol, '');
        if (res.accepted) {
          commitState(res.state);
          setActiveCol(clampedCol);
          onPlayFoley('key_backspace', { pitchRate: 0.92 });
        }
      } else if (clampedCol > 0) {
        const prevCol = clampedCol - 1;
        setActiveCol(prevCol);
        const res = setSumTwinTopLetter(state, board, prevCol, '');
        if (res.accepted && res.state !== state) {
          commitState(res.state);
        }
        onPlayFoley('key_backspace', { pitchRate: 0.92 });
      }
      return;
    }

    const res = setSumTwinTopLetter(state, board, clampedCol, key);
    if (!res.accepted) {
      onPlayFoley('error_thud', { volume: 0.35 });
      return;
    }
    commitState(res.state);
    onPlayFoley('pencil_tap', { pitchRate: 0.98 + clampedCol * 0.03 });
    const nextEmpty = res.state.topLetters.findIndex((ch, idx) => idx > clampedCol && ch === '');
    if (nextEmpty >= 0) {
      setActiveCol(nextEmpty);
    } else if (clampedCol + 1 < board.wordLength) {
      setActiveCol(clampedCol + 1);
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || isSolved) return;
      if (/^[a-zA-Z]$/.test(e.key)) {
        e.preventDefault();
        handleKeyPress(e.key.toUpperCase());
        return;
      }
      if (e.key === 'Backspace' || e.key === 'Delete') {
        e.preventDefault();
        handleKeyPress('BACK');
        return;
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setActiveCol((c) => Math.max(0, c - 1));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setActiveCol((c) => Math.min(board.wordLength - 1, c + 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const isLandscape = viewportMode === 'landscape';
  const isTight = viewportMode === 'portrait-tight';
  const tilePx = isLandscape ? 46 : isTight ? 50 : 54;

  const rulerElement = (
    <div
      data-sumtwin-ruler="true"
      data-ruler-col={clampedCol}
      data-ruler-min={activeRange.min}
      data-ruler-max={activeRange.max}
      aria-label="A equals 1 through Z equals 26 Alphabet Value Ruler"
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '2px',
        padding: '4px 5px',
        backgroundColor: '#F3ECDD',
        borderWidth: '1px',
        borderStyle: 'solid',
        borderColor: '#C9A045',
        width: '100%',
        maxWidth: isLandscape ? '370px' : '356px',
        boxSizing: 'border-box',
      }}
    >
      {[RULER_ROW_1, RULER_ROW_2].map((rowChars, rIdx) => (
        <div
          key={rIdx}
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(13, minmax(0, 1fr))',
            gap: '1px',
          }}
        >
          {rowChars.map((ch) => {
            const val = letterToAlphabetValue(ch);
            const inRange = val >= activeRange.min && val <= activeRange.max;
            return (
              <div
                key={ch}
                data-ruler-letter={ch}
                data-ruler-in-range={inRange ? 'true' : 'false'}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '1px 0',
                  backgroundColor: inRange ? '#F4E3BA' : 'transparent',
                  color: inRange ? '#1C1B19' : '#8C816D',
                  opacity: inRange ? 1 : 0.45,
                  fontSize: '12px',
                  lineHeight: 1.05,
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                <span style={{ fontWeight: 800 }}>{ch}</span>
                <span style={{ fontWeight: 700 }}>{val}</span>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );

  const stackedBoardElement = (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '5px',
        flexShrink: 0,
      }}
    >
      <div
        style={{
          fontSize: '12px',
          fontWeight: 800,
          color: board.themeHint ? '#5A3E10' : PRINT_PALETTE.cobalt,
          backgroundColor: '#F3ECDD',
          borderWidth: '1px',
          borderStyle: 'solid',
          borderColor: '#C9A045',
          padding: '3px 10px',
          textAlign: 'center',
        }}
      >
        {board.themeHint ? `Hint: ${board.themeHint}` : 'Spicy Cipher · Pure Column Sums'}
      </div>

      <div
        data-bezel="walnut-brass"
        style={{
          padding: '7px 9px',
          background: 'linear-gradient(155deg, #3D2B1F 0%, #261912 58%, #342318 100%)',
          borderWidth: '2px',
          borderStyle: 'solid',
          borderColor: evaluation.isSolved ? PRINT_PALETTE.pressGreen : '#C9A045',
          boxShadow: 'inset 0 1px 0 rgba(255, 240, 198, 0.28), 0 6px 16px rgba(28, 27, 25, 0.24)',
        }}
      >
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: `repeat(${board.wordLength}, ${tilePx}px)`,
            gap: '5px',
          }}
        >
          {/* Brass Column Sum Dials */}
          {board.columnSums.map((sum, idx) => {
            const isActive = idx === clampedCol && !evaluation.isSolved;
            return (
              <div
                key={`sum-${idx}`}
                data-sumtwin-sum={idx}
                data-sumtwin-sum-active={isActive ? 'true' : 'false'}
                style={{
                  height: '26px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: isActive ? '#EAD07E' : '#C9A045',
                  color: '#1C1B19',
                  fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                  fontSize: '14px',
                  fontWeight: 900,
                  fontVariantNumeric: 'tabular-nums',
                  borderRadius: '2px',
                }}
              >
                {sum}
              </div>
            );
          })}

          {/* Top Row (Interactive Tap Slots) */}
          {evaluation.topLetters.map((ch, idx) => {
            const isSel = idx === clampedCol && !evaluation.isSolved;
            const val = letterToAlphabetValue(ch);
            return (
              <button
                key={`top-${idx}`}
                type="button"
                data-sumtwin-top={idx}
                data-sumtwin-active={isSel ? 'true' : 'false'}
                aria-pressed={isSel}
                aria-label={`Top word letter ${idx + 1}, column sum ${board.columnSums[idx]}, ${ch || 'empty'}`}
                onClick={() => {
                  onPlayFoley('ui_click', { volume: 0.35 });
                  setActiveCol(idx);
                }}
                style={{
                  width: `${tilePx}px`,
                  height: `${tilePx}px`,
                  minWidth: '44px',
                  minHeight: '44px',
                  padding: 0,
                  boxSizing: 'border-box',
                  borderWidth: isSel ? '3px' : '1.5px',
                  borderStyle: 'solid',
                  borderColor: evaluation.isSolved
                    ? PRINT_PALETTE.pressGreen
                    : isSel
                      ? PRINT_PALETTE.cobalt
                      : evaluation.isInvalidOrDuplicate
                        ? PRINT_PALETTE.vermilion
                        : '#9B7426',
                  backgroundColor: evaluation.isSolved
                    ? '#E2EFE7'
                    : isSel
                      ? '#FFFDF6'
                      : '#FAF6EC',
                  color: evaluation.isSolved ? PRINT_PALETTE.pressGreen : '#1C1B19',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  lineHeight: 1,
                  cursor: isSolved ? 'default' : 'pointer',
                }}
              >
                <span
                  style={{
                    fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                    fontSize: '20px',
                    fontWeight: 900,
                  }}
                >
                  {ch || '_'}
                </span>
                <span style={{ fontSize: '12px', fontWeight: 700, color: '#735318' }}>
                  {val > 0 ? val : 'TOP'}
                </span>
              </button>
            );
          })}

          {/* Bottom Row (Live Auto-Calculated Complement Letters) */}
          {evaluation.bottomLetters.map((ch, idx) => {
            const val = letterToAlphabetValue(ch);
            return (
              <div
                key={`bot-${idx}`}
                data-sumtwin-bottom={idx}
                aria-label={`Bottom word letter ${idx + 1}, auto calculated ${ch || 'waiting'}`}
                style={{
                  width: `${tilePx}px`,
                  height: `${tilePx}px`,
                  boxSizing: 'border-box',
                  borderWidth: '1.5px',
                  borderStyle: 'solid',
                  borderColor: evaluation.isSolved
                    ? PRINT_PALETTE.pressGreen
                    : evaluation.isInvalidOrDuplicate
                      ? PRINT_PALETTE.vermilion
                      : '#8C6B28',
                  backgroundColor: evaluation.isSolved
                    ? '#D7EFE0'
                    : ch
                      ? '#EFE4CE'
                      : '#3B281B',
                  color: evaluation.isSolved
                    ? PRINT_PALETTE.pressGreen
                    : ch
                      ? '#1C1B19'
                      : '#C9A045',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  lineHeight: 1,
                }}
              >
                <span
                  style={{
                    fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                    fontSize: '20px',
                    fontWeight: 900,
                  }}
                >
                  {ch || '·'}
                </span>
                <span style={{ fontSize: '12px', fontWeight: 700, opacity: ch ? 0.85 : 0.65 }}>
                  {val > 0 ? val : 'BOT'}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {evaluation.isInvalidOrDuplicate && (
        <div
          data-sumtwin-invalid="true"
          role="alert"
          style={{
            padding: '6px 10px',
            backgroundColor: '#FADBD8',
            borderWidth: '2px',
            borderStyle: 'solid',
            borderColor: PRINT_PALETTE.vermilion,
            color: PRINT_PALETTE.vermilion,
            fontSize: '12px',
            fontWeight: 800,
            textAlign: 'center',
            lineHeight: 1.3,
            maxWidth: '340px',
            boxSizing: 'border-box',
          }}
        >
          Both rows must spell real everyday words (and not the same word twice!).
        </div>
      )}
    </div>
  );

  const keyboardAndActionsElement = (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '6px',
        width: '100%',
        maxWidth: isLandscape ? '370px' : '360px',
      }}
    >
      {isLandscape && rulerElement}

      {/* Custom Paper QWERTY Keyboard with Live Auto-Dimming & ⌫ Backspace (BookShell owns Undo/Redo/Play Again & Victory Ribbon!) */}
      {!isSolved && (
        <div
          data-sumtwin-keyboard="true"
          role="group"
          aria-label="Sum-Twin Paper Keyboard"
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '4px',
            width: '100%',
          }}
        >
          {QWERTY_ROWS.map((row, rIdx) => (
            <div
              key={rIdx}
              style={{
                display: 'flex',
                justifyContent: 'center',
                gap: '3px',
                width: '100%',
              }}
            >
              {row.map((key) => {
                const isBack = key === 'BACK';
                const isLegal = isBack || isTopLetterLegalForColumn(key, activeSum);
                return (
                  <button
                    key={key}
                    type="button"
                    data-sumtwin-key={key}
                    data-sumtwin-key-impossible={!isLegal ? 'true' : 'false'}
                    disabled={!isLegal}
                    onClick={() => handleKeyPress(key)}
                    aria-label={
                      isBack
                        ? 'Backspace'
                        : isLegal
                          ? `Letter ${key}, value ${letterToAlphabetValue(key)}`
                          : `Letter ${key}, impossible for column sum ${activeSum}`
                    }
                    style={{
                      flex: isBack ? '1.5 1 0' : '1 1 0',
                      minWidth: isBack ? '46px' : '28px',
                      minHeight: '44px',
                      padding: 0,
                      borderTopWidth: '1px',
                      borderLeftWidth: '1px',
                      borderRightWidth: '1px',
                      borderBottomWidth: isLegal ? '2.5px' : '1px',
                      borderStyle: 'solid',
                      borderTopColor: isLegal ? '#9B7426' : '#C9C0AE',
                      borderLeftColor: isLegal ? '#9B7426' : '#C9C0AE',
                      borderRightColor: isLegal ? '#9B7426' : '#C9C0AE',
                      borderBottomColor: isLegal ? '#735318' : '#C9C0AE',
                      backgroundColor: isBack
                        ? '#EFE4CE'
                        : isLegal
                          ? '#FAF6EC'
                          : '#E6DFCE',
                      color: isLegal ? '#1C1B19' : '#8C816D',
                      opacity: isLegal ? 1 : 0.28,
                      fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                      fontSize: isBack ? '14px' : '15px',
                      fontWeight: 800,
                      cursor: isLegal ? 'pointer' : 'default',
                    }}
                  >
                    {isBack ? '⌫' : key}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <div
      data-original-stage="sum-twin"
      data-active-col={clampedCol}
      style={{
        display: 'flex',
        flexDirection: isLandscape ? 'row' : 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: isLandscape ? '14px' : '6px',
        width: '100%',
        boxSizing: 'border-box',
        padding: '2px 6px',
        userSelect: 'none',
      }}
    >
      {!isLandscape && rulerElement}
      {stackedBoardElement}
      {keyboardAndActionsElement}
    </div>
  );
};

export const SumTwinBookView: React.FC<
  PuzzlePageProps<OriginalBookStubData, OriginalSavedEnvelope<SumTwinState>>
> = (pageProps) => {
  const [activeCol, setActiveCol] = useState<number>(0);
  const [liveDictByLen, setLiveDictByLen] = useState<Record<number, Set<string> | null>>(() => ({
    4: getCachedLiveSumTwinLexicon(4),
    5: getCachedLiveSumTwinLexicon(5),
  }));

  // Zero-bloat lazy fetch of already-deployed public 4-letter & 5-letter everyday English lexicons
  useEffect(() => {
    let active = true;
    for (const len of [4, 5] as const) {
      if (getCachedLiveSumTwinLexicon(len)) continue;
      loadLiveSumTwinLexicon(len).then((loaded) => {
        if (active && loaded) {
          setLiveDictByLen((prev) => ({ ...prev, [len]: loaded }));
        }
      });
    }
    return () => {
      active = false;
    };
  }, []);

  const getLexiconForBoard = useCallback(
    (board: SumTwinBoard): Set<string> => {
      const baseline = buildBaselineSumTwinLexicon(board);
      const live = liveDictByLen[board.wordLength] ?? null;
      return mergeSumTwinLexicons(baseline, live);
    },
    [liveDictByLen],
  );

  return (
    <OriginalBookPageFrame<SumTwinBoard, SumTwinState>
      kind="sum-twin"
      singularName="Sum-Twin"
      boards={SUM_TWIN_BOARDS}
      pageProps={pageProps}
      createInitialState={createInitialSumTwinState}
      isSolved={(s, b) => evaluateSumTwin(s, b, getLexiconForBoard(b)).isSolved}
      canUndo={(s) => s.undoStack.length > 0}
      applyUndo={(s) => undoSumTwin(s)}
      computeProgressPercent={(s, b) => {
        const ev = evaluateSumTwin(s, b, getLexiconForBoard(b));
        if (ev.isSolved) return 100;
        return Math.min(90, Math.round((ev.filledCount / Math.max(1, b.wordLength)) * 85));
      }}
      buildSolveMetrics={(_s, _b, boardNumber) => ({
        summaryLine: 'Twin words balanced to every A=1..Z=26 column sum!',
        shareLine: `The Grand Miniature · Sum-Twin #${boardNumber} · Twin Columns Solved`,
      })}
      /**
       * Real-User Playtest Catch #1 (Undo Cursor Snap-Back):
       * Reverting Column `i` via Undo (inline OR BookShell topbar) immediately snaps `activeCol = i`,
       * updating the A1..Z26 brass ruler & auto-dimmed QWERTY keyboard for Column `i` with zero extra taps!
       */
      onAfterUndo={(_prev, next) => {
        if (typeof next.lastUndoneCol === 'number') {
          setActiveCol(next.lastUndoneCol);
        }
      }}
      onBoardResetOrSwitch={() => {
        setActiveCol(0);
      }}
      getContextExtra={(b) => `${b.wordLength}-Letter Twin`}
      renderStage={(ctx) => (
        <SumTwinStage
          ctx={ctx}
          viewportMode={pageProps.viewportMode}
          onPlayFoley={pageProps.onPlayFoley}
          activeCol={activeCol}
          setActiveCol={setActiveCol}
          getLexiconForBoard={getLexiconForBoard}
        />
      )}
    />
  );
};

export default SumTwinBookView;
