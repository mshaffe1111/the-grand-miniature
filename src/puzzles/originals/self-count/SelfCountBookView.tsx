import React, { useEffect, useMemo, useState } from 'react';
import packJson from '../../../../content/shared/originals/self-count-64pack.json';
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
import type { OriginalSavedEnvelope, SelfCountBoard } from '../shared/types';
import {
  createInitialSelfCountState,
  evaluateSelfCount,
  isSelfCountGiven,
  setSelfCountCell,
  undoSelfCount,
  type SelfCountState,
} from './engine';

const SELF_COUNT_BOARDS: readonly SelfCountBoard[] =
  packJson.boards as unknown as SelfCountBoard[];

function findFirstEditableCell(board: SelfCountBoard): { row: number; col: number } {
  for (let r = 0; r < board.size; r++) {
    for (let c = 0; c < board.size; c++) {
      if (!isSelfCountGiven(board, r, c)) return { row: r, col: c };
    }
  }
  return { row: 0, col: 0 };
}

interface SelfCountStageProps {
  ctx: OriginalBookChildRenderProps<SelfCountBoard, SelfCountState>;
  viewportMode: PuzzlePageProps['viewportMode'];
  onPlayFoley: PuzzlePageProps['onPlayFoley'];
  selected: { row: number; col: number };
  setSelected: React.Dispatch<React.SetStateAction<{ row: number; col: number }>>;
}

const SelfCountStage: React.FC<SelfCountStageProps> = ({
  ctx,
  viewportMode,
  onPlayFoley,
  selected,
  setSelected,
}) => {
  const { board, state, isStateAligned, isSolved, commitState } = ctx;

  const clampedSelected = useMemo(
    () => ({
      row: Math.min(Math.max(0, selected.row), board.size - 1),
      col: Math.min(Math.max(0, selected.col), board.size - 1),
    }),
    [board.size, selected.col, selected.row],
  );

  const evaluation = useMemo(() => evaluateSelfCount(state, board), [state, board]);

  const handleDigitInput = (digit: number) => {
    if (!isStateAligned || isSolved) return;
    if (isSelfCountGiven(board, clampedSelected.row, clampedSelected.col)) {
      onPlayFoley('error_thud', { volume: 0.4 });
      return;
    }
    const next = setSelfCountCell(state, board, clampedSelected.row, clampedSelected.col, digit);
    if (next !== state) {
      commitState(next);
      onPlayFoley(digit === 0 ? 'key_backspace' : 'pencil_tap', {
        pitchRate: digit === 0 ? 0.9 : 0.96 + digit * 0.04,
      });
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || isSolved) return;
      if (e.key >= '1' && e.key <= String(board.maxDigit)) {
        e.preventDefault();
        handleDigitInput(Number(e.key));
        return;
      }
      if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') {
        e.preventDefault();
        handleDigitInput(0);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelected((s) => ({ row: Math.max(0, s.row - 1), col: s.col }));
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelected((s) => ({ row: Math.min(board.size - 1, s.row + 1), col: s.col }));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setSelected((s) => ({ row: s.row, col: Math.max(0, s.col - 1) }));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setSelected((s) => ({ row: s.row, col: Math.min(board.size - 1, s.col + 1) }));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const isLandscape = viewportMode === 'landscape';
  const isTight = viewportMode === 'portrait-tight';
  const n = board.size;
  const cellPx = isLandscape
    ? n >= 5
      ? 48
      : 58
    : isTight
      ? n >= 5
        ? 50
        : 60
      : n >= 5
        ? 56
        : 66;

  const digits = Array.from({ length: board.maxDigit }, (_, i) => i + 1);
  const selectedAudit = evaluation.cells[clampedSelected.row]?.[clampedSelected.col];

  return (
    <div
      data-original-stage="self-count"
      data-selected-cell={`${clampedSelected.row}:${clampedSelected.col}`}
      style={{
        display: 'flex',
        flexDirection: isLandscape ? 'row' : 'column',
        alignItems: 'center',
        justifyContent: isLandscape ? 'center' : 'flex-start',
        gap: isLandscape ? '18px' : '12px',
        width: '100%',
        boxSizing: 'border-box',
        padding: '2px 8px',
        userSelect: 'none',
      }}
    >
      {/* Census Ledger Grid */}
      <div
        data-bezel="walnut-brass"
        style={{
          padding: '8px',
          background: 'linear-gradient(155deg, #3D2B1F 0%, #261912 58%, #342318 100%)',
          borderWidth: '2px',
          borderStyle: 'solid',
          borderColor: evaluation.isSolved ? PRINT_PALETTE.pressGreen : '#C9A045',
          boxShadow: 'inset 0 1px 0 rgba(255, 240, 198, 0.28), 0 8px 20px rgba(28, 27, 25, 0.22)',
          flexShrink: 0,
        }}
      >
        <div
          role="grid"
          aria-label={`${board.title} Self-Count Census Grid`}
          style={{
            display: 'grid',
            gridTemplateColumns: `repeat(${n}, ${cellPx}px)`,
            gridTemplateRows: `repeat(${n}, ${cellPx}px)`,
            gap: '2px',
            padding: '3px',
            backgroundColor: '#735318',
          }}
        >
          {state.grid.map((rowArr, r) =>
            rowArr.map((val, c) => {
              const given = isSelfCountGiven(board, r, c);
              const audit = evaluation.cells[r]?.[c];
              const isSel = clampedSelected.row === r && clampedSelected.col === c;
              const isSightline = !isSel && (clampedSelected.row === r || clampedSelected.col === c);

              let bg: string = '#FAF6EC';
              if (audit?.status === 'exact') bg = isSightline ? '#D5E9DC' : '#E2EFE7';
              else if (audit?.status === 'over') bg = '#FADBD8';
              else if (isSightline) bg = '#F4E6C4';
              else if (given) bg = '#EFE7D4';

              const textColor =
                audit?.status === 'over'
                  ? PRINT_PALETTE.vermilion
                  : audit?.status === 'exact'
                    ? PRINT_PALETTE.pressGreen
                    : given
                      ? '#1C1B19'
                      : PRINT_PALETTE.cobalt;

              return (
                <button
                  key={`sc-${r}-${c}`}
                  type="button"
                  data-selfcount-cell={`${r}:${c}`}
                  data-selfcount-selected={isSel ? 'true' : 'false'}
                  data-cell-status={audit?.status ?? 'empty'}
                  data-sightline={isSightline ? 'true' : 'false'}
                  onClick={() => {
                    onPlayFoley('ui_click', { volume: 0.35 });
                    setSelected({ row: r, col: c });
                  }}
                  aria-pressed={isSel}
                  aria-label={`Row ${r + 1} col ${c + 1}, ${val > 0 ? `digit ${val}, ${given ? 'printed clue' : 'entered'}, count ${audit?.actualCount ?? 0}` : 'empty'}`}
                  style={{
                    position: 'relative',
                    width: `${cellPx}px`,
                    height: `${cellPx}px`,
                    minWidth: '44px',
                    minHeight: '44px',
                    padding: 0,
                    borderWidth: '0px',
                    backgroundColor: bg,
                    boxShadow: isSel
                      ? `inset 0 0 0 3px ${PRINT_PALETTE.cobalt}`
                      : isSightline
                        ? 'inset 0 0 0 1.5px rgba(29, 78, 137, 0.32)'
                        : 'none',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                  }}
                >
                  <span
                    style={{
                      fontFamily: given ? PRINT_TYPOGRAPHY.displayFamily : PRINT_TYPOGRAPHY.uiFamily,
                      fontSize: `${Math.round(cellPx * 0.44)}px`,
                      fontWeight: given ? 900 : 800,
                      color: textColor,
                      lineHeight: 1,
                    }}
                  >
                    {val > 0 ? val : ''}
                  </span>
                  {val > 0 && audit && (
                    <span
                      aria-hidden="true"
                      style={{
                        position: 'absolute',
                        bottom: '2px',
                        right: '3px',
                        fontSize: '12px',
                        fontWeight: 800,
                        lineHeight: 1,
                        fontVariantNumeric: 'tabular-nums',
                        color:
                          audit.status === 'exact'
                            ? PRINT_PALETTE.pressGreen
                            : audit.status === 'over'
                              ? PRINT_PALETTE.vermilion
                              : '#7A6747',
                      }}
                    >
                      {audit.status === 'exact' ? '✓' : `${audit.actualCount}/${val}`}
                    </span>
                  )}
                </button>
              );
            }),
          )}
        </div>
      </div>

      {/* Custom 1-Thumb Paper Number Pad + Live Census Status (Zero <input> tags!) */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '8px',
          width: '100%',
          maxWidth: isLandscape ? '320px' : '360px',
        }}
      >
        <div
          style={{
            fontSize: '12.5px',
            fontWeight: 700,
            color:
              evaluation.conflictCount > 0
                ? PRINT_PALETTE.vermilion
                : evaluation.isSolved
                  ? PRINT_PALETTE.pressGreen
                  : '#5A3E10',
            textAlign: 'center',
          }}
        >
          {evaluation.isSolved
            ? 'All census squares agree!'
            : selectedAudit && selectedAudit.value > 0
              ? `Selected ${selectedAudit.value}: sees ${selectedAudit.actualCount} in row + col (${selectedAudit.status === 'exact' ? 'exact match!' : selectedAudit.status === 'over' ? 'too many / impossible' : 'needs more'})`
              : `Tap a digit (1–${board.maxDigit}) to fill row ${clampedSelected.row + 1}, col ${clampedSelected.col + 1}.`}
        </div>

        {!isSolved && (
          <div
            data-selfcount-pad="true"
            role="group"
            aria-label="Self-Count Number Pad"
            style={{
              display: 'grid',
              gridTemplateColumns: `repeat(${digits.length + 1}, minmax(44px, 1fr))`,
              gap: '6px',
              width: '100%',
            }}
          >
            {digits.map((d) => (
              <button
                key={d}
                type="button"
                data-selfcount-key={d}
                onClick={() => handleDigitInput(d)}
                style={{
                  minHeight: '48px',
                  padding: '0 6px',
                  borderTopWidth: '1.5px',
                  borderLeftWidth: '1.5px',
                  borderRightWidth: '1.5px',
                  borderBottomWidth: '3px',
                  borderStyle: 'solid',
                  borderTopColor: '#9B7426',
                  borderLeftColor: '#9B7426',
                  borderRightColor: '#9B7426',
                  borderBottomColor: '#735318',
                  backgroundColor: '#FAF6EC',
                  color: '#1C1B19',
                  fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                  fontSize: '18px',
                  fontWeight: 800,
                  cursor: 'pointer',
                }}
              >
                {d}
              </button>
            ))}
            <button
              type="button"
              data-selfcount-key="clear"
              onClick={() => handleDigitInput(0)}
              style={{
                minHeight: '48px',
                padding: '0 6px',
                borderTopWidth: '1.5px',
                borderLeftWidth: '1.5px',
                borderRightWidth: '1.5px',
                borderBottomWidth: '3px',
                borderStyle: 'solid',
                borderTopColor: '#9B7426',
                borderLeftColor: '#9B7426',
                borderRightColor: '#9B7426',
                borderBottomColor: '#735318',
                backgroundColor: '#EFE4CE',
                color: '#5A3E10',
                fontFamily: PRINT_TYPOGRAPHY.uiFamily,
                fontSize: '12px',
                fontWeight: 800,
                cursor: 'pointer',
              }}
            >
              Clear
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export const SelfCountBookView: React.FC<
  PuzzlePageProps<OriginalBookStubData, OriginalSavedEnvelope<SelfCountState>>
> = (pageProps) => {
  const [selected, setSelected] = useState<{ row: number; col: number }>(() =>
    findFirstEditableCell(SELF_COUNT_BOARDS[0]),
  );

  return (
    <OriginalBookPageFrame<SelfCountBoard, SelfCountState>
      kind="self-count"
      singularName="Self-Count"
      boards={SELF_COUNT_BOARDS}
      pageProps={pageProps}
      createInitialState={createInitialSelfCountState}
      isSolved={(s, b) => evaluateSelfCount(s, b).isSolved}
      canUndo={(s) => s.undoStack.length > 0}
      applyUndo={(s) => undoSelfCount(s)}
      computeProgressPercent={(s, b) => {
        const ev = evaluateSelfCount(s, b);
        if (ev.isSolved) return 100;
        const givensCount = b.givens.flat().filter((v) => v > 0).length;
        const editable = Math.max(1, ev.totalCells - givensCount);
        const entered = Math.max(0, ev.filledCount - givensCount);
        return Math.min(95, Math.round((entered / editable) * 90));
      }}
      buildSolveMetrics={(_s, b, boardNumber) => ({
        summaryLine: `${b.size}×${b.size} census reconciled — every square tells the truth`,
        shareLine: `The Grand Miniature · Self-Count #${boardNumber} · ${b.size}×${b.size} Census Clean`,
      })}
      /**
       * Real-User Playtest Catch #2:
       * When the player taps Undo (inline OR BookShell topbar), automatically snap cell focus
       * straight back to the exact `(row, col)` cell that was just reverted!
       */
      onAfterUndo={(_prev, next) => {
        if (next.lastUndoneCell) {
          setSelected({ row: next.lastUndoneCell.row, col: next.lastUndoneCell.col });
        }
      }}
      onBoardResetOrSwitch={(board) => {
        setSelected(findFirstEditableCell(board));
      }}
      getContextExtra={(b) => `${b.size}×${b.size} Grid`}
      renderStage={(ctx) => (
        <SelfCountStage
          ctx={ctx}
          viewportMode={pageProps.viewportMode}
          onPlayFoley={pageProps.onPlayFoley}
          selected={selected}
          setSelected={setSelected}
        />
      )}
    />
  );
};

export default SelfCountBookView;
