import React, { useMemo, useState } from 'react';
import packJson from '../../../../content/shared/originals/brass-tension-64pack.json';
import {
  PRINT_PALETTE,
  PRINT_TYPOGRAPHY,
  type OriginalBookStubData,
  type PuzzlePageProps,
} from '../../../contracts';
import { PUZZLE_CSS_TOKENS } from '../../shared/puzzleThemeVars';
import {
  OriginalBookPageFrame,
  type OriginalBookChildRenderProps,
} from '../shared/OriginalBookPageFrame';
import type { BrassTensionBoard, BrassTensionPin, OriginalSavedEnvelope } from '../shared/types';
import {
  createInitialBrassTensionState,
  evaluateBrassTension,
  pressBrassTensionPin,
  stepBackBrassTension,
  type BrassTensionState,
} from './engine';

const BRASS_TENSION_BOARDS: readonly BrassTensionBoard[] =
  packJson.boards as unknown as BrassTensionBoard[];

function formatSignedGauge(val: number): string {
  return val > 0 ? `+${val}` : `${val}`;
}

interface BrassTensionStageProps {
  ctx: OriginalBookChildRenderProps<BrassTensionBoard, BrassTensionState>;
  viewportMode: PuzzlePageProps['viewportMode'];
  onPlayFoley: PuzzlePageProps['onPlayFoley'];
  statusNotice: string;
  setStatusNotice: React.Dispatch<React.SetStateAction<string>>;
}

const BrassTensionStage: React.FC<BrassTensionStageProps> = ({
  ctx,
  viewportMode,
  onPlayFoley,
  statusNotice,
  setStatusNotice,
}) => {
  const { board, state, isStateAligned, isSolved, commitState, onResetBoard } = ctx;

  const evaluation = useMemo(() => evaluateBrassTension(state, board), [state, board]);

  const pinLookup = useMemo(() => {
    const map = new Map<string, BrassTensionPin>();
    for (const p of board.pins) {
      map.set(`${p.row}:${p.col}`, p);
    }
    return map;
  }, [board.pins]);

  const pressedStepMap = useMemo(() => {
    const map = new Map<string, number>();
    state.pressedOrder.forEach((id, i) => map.set(id, i + 1));
    return map;
  }, [state.pressedOrder]);

  const isLandscape = viewportMode === 'landscape';
  const isTight = viewportMode === 'portrait-tight';
  const maxDim = Math.max(board.rows, board.cols);
  const cellPx = isLandscape
    ? maxDim >= 5
      ? 46
      : 54
    : isTight
      ? maxDim >= 5
        ? 48
        : 56
      : maxDim >= 5
        ? 54
        : 64;
  const gaugeSize = isLandscape ? 36 : 40;

  const handlePinClick = (pin: BrassTensionPin) => {
    if (!isStateAligned || isSolved) return;
    const res = pressBrassTensionPin(state, board, pin.id);
    if (res.accepted) {
      commitState(res.state);
      setStatusNotice('');
      onPlayFoley(pin.delta > 0 ? 'brass_wire_snap' : 'ivory_tile_clack', {
        pitchRate: pin.delta > 0 ? 1.12 : 0.92,
      });
    } else if (res.reason === 'locked') {
      onPlayFoley('error_thud', { volume: 0.55 });
      const rVal = evaluation.rowGauges[pin.row] ?? 0;
      const cVal = evaluation.colGauges[pin.col] ?? 0;
      setStatusNotice(
        `Locked: Row (${formatSignedGauge(rVal)}) + Col (${formatSignedGauge(cVal)}) = ${formatSignedGauge(rVal + cVal)}, needs ${formatSignedGauge(pin.target)}.`,
      );
    }
  };

  return (
    <div
      data-original-stage="brass-tension"
      style={{
        display: 'flex',
        flexDirection: isLandscape ? 'row' : 'column',
        alignItems: 'center',
        justifyContent: isLandscape ? 'center' : 'flex-start',
        gap: isLandscape ? '16px' : '10px',
        width: '100%',
        boxSizing: 'border-box',
        padding: '2px 8px',
        userSelect: 'none',
      }}
    >
      {/* Mechanical Chronometer Watchplate with Row & Column Rail Gauges */}
      <div
        data-bezel="walnut-brass"
        style={{
          padding: '8px',
          background: 'linear-gradient(155deg, #3D2B1F 0%, #261912 58%, #342318 100%)',
          borderWidth: '2px',
          borderStyle: 'solid',
          borderColor: evaluation.isSolved ? PRINT_PALETTE.pressGreen : '#C9A045',
          boxShadow: 'inset 0 1px 0 rgba(255, 240, 198, 0.28), 0 8px 20px rgba(28, 27, 25, 0.24)',
          flexShrink: 0,
        }}
      >
        <div
          role="grid"
          aria-label={`${board.title} Chronometer Pin Plate`}
          style={{
            display: 'grid',
            gridTemplateColumns: `${gaugeSize}px repeat(${board.cols}, ${cellPx}px)`,
            gridTemplateRows: `${gaugeSize}px repeat(${board.rows}, ${cellPx}px)`,
            gap: '3px',
            padding: '4px',
            backgroundColor: '#FAF5E8',
            borderWidth: '1px',
            borderStyle: 'solid',
            borderColor: '#9B7426',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '12px',
              fontWeight: 800,
              color: '#735318',
            }}
          >
            R+C
          </div>

          {evaluation.colGauges.map((gVal, c) => (
            <div
              key={`col-gauge-${c}`}
              data-col-gauge={c}
              aria-label={`Column ${c + 1} gauge ${formatSignedGauge(gVal)}`}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: gVal > 0 ? '#F4E3BA' : gVal < 0 ? '#E4DFEC' : '#EDE6D6',
                borderWidth: '1.5px',
                borderStyle: 'solid',
                borderColor: gVal > 0 ? '#9B7426' : gVal < 0 ? '#8B4A2B' : '#BDB39E',
                color: gVal > 0 ? '#5A3E10' : gVal < 0 ? '#7D3018' : PUZZLE_CSS_TOKENS.graphite,
                fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                fontSize: '14px',
                fontWeight: 800,
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              {formatSignedGauge(gVal)}
            </div>
          ))}

          {Array.from({ length: board.rows }, (_, r) => {
            const rVal = evaluation.rowGauges[r] ?? 0;
            return (
              <React.Fragment key={`row-${r}`}>
                <div
                  data-row-gauge={r}
                  aria-label={`Row ${r + 1} gauge ${formatSignedGauge(rVal)}`}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: rVal > 0 ? '#F4E3BA' : rVal < 0 ? '#E4DFEC' : '#EDE6D6',
                    borderWidth: '1.5px',
                    borderStyle: 'solid',
                    borderColor: rVal > 0 ? '#9B7426' : rVal < 0 ? '#8B4A2B' : '#BDB39E',
                    color: rVal > 0 ? '#5A3E10' : rVal < 0 ? '#7D3018' : PUZZLE_CSS_TOKENS.graphite,
                    fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                    fontSize: '14px',
                    fontWeight: 800,
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {formatSignedGauge(rVal)}
                </div>

                {Array.from({ length: board.cols }, (_, c) => {
                  const pin = pinLookup.get(`${r}:${c}`);
                  if (!pin) {
                    return (
                      <div
                        key={`empty-${r}-${c}`}
                        role="gridcell"
                        style={{
                          width: `${cellPx}px`,
                          height: `${cellPx}px`,
                          backgroundColor: '#F3ECDD',
                          borderWidth: '1px',
                          borderStyle: 'dashed',
                          borderColor: 'rgba(155, 116, 38, 0.25)',
                          boxSizing: 'border-box',
                        }}
                      />
                    );
                  }

                  const isPressed = evaluation.pressedSet.has(pin.id);
                  const isArmed = evaluation.armedPinIds.has(pin.id);
                  const isGold = pin.delta > 0;
                  const stepNum = pressedStepMap.get(pin.id);

                  return (
                    <div
                      key={pin.id}
                      role="gridcell"
                      style={{
                        width: `${cellPx}px`,
                        height: `${cellPx}px`,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: isArmed ? 'rgba(38, 101, 65, 0.14)' : '#F5EFE1',
                        borderWidth: isArmed ? '2px' : '1px',
                        borderStyle: 'solid',
                        borderColor: isArmed
                          ? PRINT_PALETTE.pressGreen
                          : 'rgba(155, 116, 38, 0.32)',
                        boxSizing: 'border-box',
                      }}
                    >
                      <button
                        type="button"
                        data-tension-pin={pin.id}
                        data-pin-armed={isArmed ? 'true' : 'false'}
                        data-pin-pressed={isPressed ? 'true' : 'false'}
                        data-pin-delta={pin.delta}
                        disabled={isPressed}
                        onClick={() => handlePinClick(pin)}
                        aria-label={`${isGold ? 'Gold plus one circle' : 'Copper minus one octagon'} pin ${pin.id}, target ${formatSignedGauge(pin.target)}, ${isPressed ? 'pressed' : isArmed ? 'armed ready' : 'locked'}`}
                        style={{
                          width: `${Math.max(44, cellPx - 6)}px`,
                          height: `${Math.max(44, cellPx - 6)}px`,
                          padding: 0,
                          borderWidth: '0px',
                          borderRadius: isGold ? '50%' : '0px',
                          clipPath: isGold
                            ? undefined
                            : 'polygon(29% 0%, 71% 0%, 100% 29%, 100% 71%, 71% 100%, 29% 100%, 0% 71%, 0% 29%)',
                          background: isPressed
                            ? '#D4CCB9'
                            : isGold
                              ? isArmed
                                ? 'radial-gradient(circle at 32% 28%, #FCE397 0%, #D99E26 65%, #9B6A12 100%)'
                                : 'radial-gradient(circle at 32% 28%, #EFE0B6 0%, #C6A358 75%, #9A7C3A 100%)'
                              : isArmed
                                ? 'radial-gradient(circle at 32% 28%, #E69A78 0%, #B45232 65%, #7D2F18 100%)'
                                : 'radial-gradient(circle at 32% 28%, #D9B09E 0%, #9E6450 75%, #754535 100%)',
                          color: isPressed ? '#5E584D' : isGold ? '#1C1B19' : '#FAF7F0',
                          boxShadow: isPressed
                            ? 'inset 0 2px 4px rgba(0,0,0,0.22)'
                            : isArmed
                              ? '0 3px 8px rgba(38, 101, 65, 0.42)'
                              : '0 1px 3px rgba(28, 27, 25, 0.25)',
                          opacity: isPressed ? 0.68 : isArmed ? 1 : 0.82,
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          justifyContent: 'center',
                          lineHeight: 1.05,
                          cursor: isPressed ? 'default' : 'pointer',
                        }}
                      >
                        <span
                          style={{
                            fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                            fontSize: '15px',
                            fontWeight: 800,
                            fontVariantNumeric: 'tabular-nums',
                          }}
                        >
                          {isPressed ? '✓' : formatSignedGauge(pin.target)}
                        </span>
                        <span style={{ fontSize: '12px', fontWeight: 800, letterSpacing: '0.02em' }}>
                          {isPressed ? `#${stepNum}` : isGold ? '+1' : '-1'}
                        </span>
                      </button>
                    </div>
                  );
                })}
              </React.Fragment>
            );
          })}
        </div>
      </div>

      {/* Right / Bottom Legend, Status, Deadlock Alert & Controls */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '8px',
          maxWidth: isLandscape ? '270px' : '360px',
          width: '100%',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '12px',
            flexWrap: 'wrap',
            fontSize: '12px',
            fontWeight: 700,
            color: '#5A3E10',
          }}
        >
          <span>● Gold Circle: +1 Rail</span>
          <span>⬣ Copper Octagon: −1 Rail</span>
          <span style={{ fontVariantNumeric: 'tabular-nums' }}>
            {state.pressedOrder.length} / {board.pins.length} Pins
          </span>
        </div>

        {!isSolved && (evaluation.isDeadlocked || statusNotice) && (
          <div
            data-tension-deadlock={evaluation.isDeadlocked ? 'true' : 'false'}
            role={evaluation.isDeadlocked ? 'alert' : 'status'}
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '6px',
              padding: '8px 10px',
              backgroundColor: evaluation.isDeadlocked ? '#FADBD8' : '#F4EBDC',
              borderWidth: evaluation.isDeadlocked ? '2px' : '1px',
              borderStyle: 'solid',
              borderColor: evaluation.isDeadlocked ? PRINT_PALETTE.vermilion : '#C9A045',
              color: evaluation.isDeadlocked ? PRINT_PALETTE.vermilion : '#5A3E10',
              fontSize: '12.5px',
              fontWeight: 800,
              textAlign: 'center',
              lineHeight: 1.32,
              width: '100%',
              boxSizing: 'border-box',
            }}
          >
            <span>
              {evaluation.isDeadlocked
                ? 'Deadlocked — no pins left can unlock! Tap Undo below or reset.'
                : statusNotice}
            </span>
            {evaluation.isDeadlocked && (
              <button
                type="button"
                data-tension-reset="true"
                onClick={onResetBoard}
                style={{
                  minHeight: '44px',
                  padding: '0 14px',
                  borderWidth: '1.5px',
                  borderStyle: 'solid',
                  borderColor: PRINT_PALETTE.vermilion,
                  backgroundColor: PUZZLE_CSS_TOKENS.paper,
                  color: PRINT_PALETTE.vermilion,
                  fontSize: '13px',
                  fontWeight: 800,
                  cursor: 'pointer',
                }}
              >
                Reset
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export const BrassTensionBookView: React.FC<
  PuzzlePageProps<OriginalBookStubData, OriginalSavedEnvelope<BrassTensionState>>
> = (pageProps) => {
  const [statusNotice, setStatusNotice] = useState<string>('');

  return (
    <OriginalBookPageFrame<BrassTensionBoard, BrassTensionState>
      kind="brass-tension"
      singularName="Brass Tension"
      boards={BRASS_TENSION_BOARDS}
      pageProps={pageProps}
      createInitialState={createInitialBrassTensionState}
      isSolved={(s, b) => evaluateBrassTension(s, b).isSolved}
      canUndo={(s) => s.pressedOrder.length > 0}
      applyUndo={(s) => stepBackBrassTension(s)}
      computeProgressPercent={(s, b) =>
        Math.min(99, Math.round((s.pressedOrder.length / Math.max(1, b.pins.length)) * 100))
      }
      buildSolveMetrics={(_s, b, boardNumber) => ({
        summaryLine: `All ${b.pins.length} chrono-pins seated in flawless sequence`,
        shareLine: `The Grand Miniature · Brass Tension #${boardNumber} · ${b.pins.length}/${b.pins.length} Pins in Order`,
      })}
      onAfterUndo={() => setStatusNotice('')}
      onBoardResetOrSwitch={() => setStatusNotice('')}
      getContextExtra={(b) => `${b.pins.length} Pins`}
      renderStage={(ctx) => (
        <BrassTensionStage
          ctx={ctx}
          viewportMode={pageProps.viewportMode}
          onPlayFoley={pageProps.onPlayFoley}
          statusNotice={statusNotice}
          setStatusNotice={setStatusNotice}
        />
      )}
    />
  );
};

export default BrassTensionBookView;
