import React, { useEffect, useMemo, useRef, useState } from 'react';
import packJson from '../../../../content/shared/originals/bit-cascade-64pack.json';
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
import type { BitCascadeBoard, OriginalSavedEnvelope } from '../shared/types';
import {
  bitCellKey,
  createInitialBitCascadeState,
  evaluateBitCascade,
  getBitCascadeCellKind,
  toggleBitCascadeSeed,
  undoBitCascade,
  type BitCascadeState,
} from './engine';

const BIT_CASCADE_BOARDS: readonly BitCascadeBoard[] =
  packJson.boards as unknown as BitCascadeBoard[];

export const BIT_CASCADE_WAVE_STEP_MS = 160;
export const BIT_CASCADE_POST_WAVE_GLOW_MS = 280;

interface BitCascadeStageProps {
  ctx: OriginalBookChildRenderProps<BitCascadeBoard, BitCascadeState>;
  viewportMode: PuzzlePageProps['viewportMode'];
  onPlayFoley: PuzzlePageProps['onPlayFoley'];
  statusNotice: string;
  setStatusNotice: React.Dispatch<React.SetStateAction<string>>;
}

const BitCascadeStage: React.FC<BitCascadeStageProps> = ({
  ctx,
  viewportMode,
  onPlayFoley,
  statusNotice,
  setStatusNotice,
}) => {
  const { board, state, isStateAligned, isSolved, commitState, onResetBoard } = ctx;
  const [visibleWave, setVisibleWave] = useState<number>(99);
  const foleyRef = useRef(onPlayFoley);
  foleyRef.current = onPlayFoley;

  const evaluation = useMemo(() => evaluateBitCascade(state, board), [state, board]);
  const seedsSignature = useMemo(
    () => state.seeds.map(([r, c]) => `${r}:${c}`).join('|'),
    [state.seeds],
  );

  // Tick-by-tick visual wave animation (160ms per cascade wave).
  // Keyed on `seedsSignature` so unrelated re-renders NEVER restart the wave!
  useEffect(() => {
    if (!isStateAligned || state.seeds.length === 0 || evaluation.waveCount === 0) {
      setVisibleWave(99);
      return;
    }
    setVisibleWave(0);
    const timers: number[] = [];
    for (let w = 1; w <= evaluation.waveCount; w++) {
      const id = window.setTimeout(() => {
        setVisibleWave(w);
        foleyRef.current('brass_wire_snap', {
          volume: 0.36,
          pitchRate: 0.96 + Math.min(w, 6) * 0.06,
        });
      }, w * BIT_CASCADE_WAVE_STEP_MS);
      timers.push(id);
    }
    return () => {
      for (const id of timers) window.clearTimeout(id);
    };
  }, [board.id, evaluation.waveCount, isStateAligned, seedsSignature, state.seeds.length]);

  const handleCellClick = (r: number, c: number) => {
    if (!isStateAligned || isSolved) return;
    const kind = getBitCascadeCellKind(board, r, c);
    if (kind === 'target') {
      onPlayFoley('error_thud', { volume: 0.35 });
      setStatusNotice('Gold Targets (◎) cannot hold seeds — ignite them with a chain wave!');
      return;
    }
    if (kind === 'guard') {
      onPlayFoley('error_thud', { volume: 0.35 });
      setStatusNotice('Red Guards (×) must stay dark at 0 — shield them from the wave!');
      return;
    }
    if (kind !== 'open') return;

    const res = toggleBitCascadeSeed(state, board, r, c);
    if (res.accepted) {
      commitState(res.state);
      setStatusNotice('');
      onPlayFoley(res.action === 'planted' ? 'ivory_tile_clack' : 'pencil_tap', {
        pitchRate: res.action === 'planted' ? 1.06 : 0.9,
      });
    } else if (res.reason === 'budget-full') {
      onPlayFoley('error_thud', { volume: 0.4 });
      setStatusNotice(
        `All ${board.seedBudget} seeds planted — tap a planted seed to lift it, or tap Undo / Reset.`,
      );
    }
  };

  const isLandscape = viewportMode === 'landscape';
  const isDesktop = viewportMode === 'desktop';
  const isTight = viewportMode === 'portrait-tight';
  const maxDim = Math.max(board.rows, board.cols);
  const cellPx = isLandscape
    ? maxDim >= 5
      ? 48
      : 54
    : isDesktop
      ? maxDim >= 5
        ? 58
        : 66
      : isTight
        ? maxDim >= 5
          ? 52
          : 60
        : maxDim >= 5
          ? 56
          : 64;

  const needsRecovery = evaluation.isGuardOverload || evaluation.isWaveShort;

  return (
    <div
      data-original-stage="bit-cascade"
      data-visible-wave={visibleWave}
      data-wave-count={evaluation.waveCount}
      style={{
        display: 'flex',
        flexDirection: isLandscape ? 'row' : 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: isLandscape ? '16px' : '10px',
        width: '100%',
        boxSizing: 'border-box',
        padding: '2px 8px',
        userSelect: 'none',
      }}
    >
      {/* Brass Binary Relay Matrix */}
      <div
        data-bezel="walnut-brass"
        style={{
          padding: isLandscape ? '7px' : '9px',
          background: 'linear-gradient(155deg, #3D2B1F 0%, #261912 58%, #342318 100%)',
          borderWidth: '2px',
          borderStyle: 'solid',
          borderColor:
            evaluation.isSolved && visibleWave >= evaluation.waveCount
              ? PRINT_PALETTE.pressGreen
              : evaluation.isGuardOverload
                ? PRINT_PALETTE.vermilion
                : '#C9A045',
          boxShadow: 'inset 0 1px 0 rgba(255, 240, 198, 0.28), 0 8px 20px rgba(28, 27, 25, 0.24)',
          flexShrink: 0,
        }}
      >
        <div
          role="grid"
          aria-label={`${board.title} Binary Relay Matrix`}
          style={{
            display: 'grid',
            gridTemplateColumns: `repeat(${board.cols}, ${cellPx}px)`,
            gridTemplateRows: `repeat(${board.rows}, ${cellPx}px)`,
            gap: '3px',
            padding: '4px',
            backgroundColor: '#5A3E10',
          }}
        >
          {Array.from({ length: board.rows }, (_, r) =>
            Array.from({ length: board.cols }, (_, c) => {
              const key = bitCellKey(r, c);
              const kind = getBitCascadeCellKind(board, r, c);
              const isSeed = evaluation.seedSet.has(key);
              const isLitFinal = evaluation.litSet.has(key);
              const waveNum = evaluation.waveIndexByCell.get(key);
              const isVisuallyLit =
                isLitFinal && (waveNum === undefined || waveNum <= visibleWave);

              let bg = '#FAF6EC';
              let borderColor = '#BDB39E';
              let color: string = '#4A4E54';

              if (kind === 'wall') {
                bg = '#2A1B12';
                borderColor = '#4B3220';
                color = '#6D543E';
              } else if (kind === 'fixed') {
                bg = '#D9A944';
                borderColor = '#735318';
                color = '#1C1B19';
              } else if (kind === 'target') {
                bg = isVisuallyLit ? '#D7EFE0' : '#F4E3BA';
                borderColor = isVisuallyLit ? PRINT_PALETTE.pressGreen : '#B5821C';
                color = isVisuallyLit ? PRINT_PALETTE.pressGreen : '#735318';
              } else if (kind === 'guard') {
                bg = isVisuallyLit ? '#FADBD8' : '#F9ECEA';
                borderColor = PRINT_PALETTE.vermilion;
                color = PRINT_PALETTE.vermilion;
              } else if (isSeed) {
                bg = '#DFAA35';
                borderColor = PRINT_PALETTE.cobalt;
                color = '#1C1B19';
              } else if (isVisuallyLit) {
                bg = '#EFE0B6';
                borderColor = '#9B7426';
                color = '#5A3E10';
              }

              return (
                <button
                  key={key}
                  type="button"
                  data-bit-cell={key}
                  data-bit-kind={kind}
                  data-bit-seed={isSeed ? 'true' : 'false'}
                  data-bit-lit={isLitFinal ? 'true' : 'false'}
                  data-bit-visually-lit={isVisuallyLit ? 'true' : 'false'}
                  disabled={kind === 'wall' || kind === 'fixed'}
                  onClick={() => handleCellClick(r, c)}
                  aria-label={`Row ${r + 1} col ${c + 1}, ${
                    kind === 'wall'
                      ? 'ceramic wall'
                      : kind === 'fixed'
                        ? 'fixed live 1 relay'
                        : kind === 'target'
                          ? `gold target, ${isVisuallyLit ? 'lit 1' : 'dark 0'}`
                          : kind === 'guard'
                            ? `red zero-guard, ${isVisuallyLit ? 'overloaded 1' : 'safe 0'}`
                            : isSeed
                              ? 'planted seed 1'
                              : isVisuallyLit
                                ? 'cascaded live 1'
                                : 'open 0 relay'
                  }`}
                  style={{
                    position: 'relative',
                    width: `${cellPx}px`,
                    height: `${cellPx}px`,
                    minWidth: '44px',
                    minHeight: '44px',
                    padding: 0,
                    boxSizing: 'border-box',
                    borderWidth:
                      isSeed || kind === 'target' || kind === 'guard' ? '2px' : '1.5px',
                    borderStyle: kind === 'guard' && !isVisuallyLit ? 'dashed' : 'solid',
                    borderColor,
                    backgroundColor: bg,
                    color,
                    fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                    fontSize: `${Math.round(cellPx * 0.38)}px`,
                    fontWeight: 900,
                    cursor:
                      isSolved || kind === 'wall' || kind === 'fixed' ? 'default' : 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    lineHeight: 1,
                    transition: 'background-color 140ms ease, border-color 140ms ease',
                  }}
                >
                  {kind === 'wall' ? (
                    <span aria-hidden="true" style={{ fontSize: '14px' }}>
                      ■
                    </span>
                  ) : kind === 'fixed' ? (
                    <>
                      <span>1</span>
                      <span style={{ fontSize: '12px', fontWeight: 700, opacity: 0.78 }}>FIX</span>
                    </>
                  ) : kind === 'target' ? (
                    <>
                      <span>{isVisuallyLit ? '1' : '◎'}</span>
                      <span style={{ fontSize: '12px', fontWeight: 800 }}>
                        {isVisuallyLit ? '◎' : '0'}
                      </span>
                    </>
                  ) : kind === 'guard' ? (
                    <>
                      <span>{isVisuallyLit ? '1' : '×'}</span>
                      <span style={{ fontSize: '12px', fontWeight: 800 }}>
                        {isVisuallyLit ? '×' : '0'}
                      </span>
                    </>
                  ) : (
                    <>
                      <span>{isSeed || isVisuallyLit ? '1' : '0'}</span>
                      {isSeed && (
                        <span
                          style={{
                            fontSize: '12px',
                            fontWeight: 800,
                            color: PRINT_PALETTE.cobalt,
                          }}
                        >
                          ●
                        </span>
                      )}
                      {!isSeed && isVisuallyLit && waveNum && waveNum > 0 && (
                        <span style={{ fontSize: '12px', fontWeight: 700, opacity: 0.75 }}>
                          W{waveNum}
                        </span>
                      )}
                    </>
                  )}
                </button>
              );
            }),
          )}
        </div>
      </div>

      {/* Right / Bottom HUD, Legend, Alerts & Controls */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '8px',
          width: '100%',
          maxWidth: isLandscape ? '310px' : '370px',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '10px',
            flexWrap: 'wrap',
            fontSize: '12px',
            fontWeight: 800,
            color: '#5A3E10',
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          <span data-bit-seed-counter="true">
            Seeds: {state.seeds.length} / {board.seedBudget}
          </span>
          <span style={{ color: PRINT_PALETTE.pressGreen }}>
            ◎ Targets: {evaluation.litTargetCount}/{evaluation.totalTargets}
          </span>
          <span style={{ color: PRINT_PALETTE.vermilion }}>
            × Guards: {evaluation.isGuardOverload ? 'TRIPPED' : 'SAFE'}
          </span>
        </div>

        {!isSolved && (
          <>
            {evaluation.isGuardOverload && (
              <div
                data-bitcascade-overload="true"
                role="alert"
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '8px 10px',
                  backgroundColor: '#FADBD8',
                  borderWidth: '2px',
                  borderStyle: 'solid',
                  borderColor: PRINT_PALETTE.vermilion,
                  color: PRINT_PALETTE.vermilion,
                  fontSize: '12.5px',
                  fontWeight: 800,
                  textAlign: 'center',
                  lineHeight: 1.32,
                  width: '100%',
                  boxSizing: 'border-box',
                }}
              >
                <span>Overload! A Red 0-Guard flipped to 1 — tap Undo below or reset to try another seed.</span>
                <button
                  type="button"
                  data-bit-reset="true"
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
              </div>
            )}

            {evaluation.isWaveShort && (
              <div
                data-bitcascade-short="true"
                role="alert"
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '8px 10px',
                  backgroundColor: '#FDF1D6',
                  borderWidth: '2px',
                  borderStyle: 'solid',
                  borderColor: '#9B7426',
                  color: '#5A3E10',
                  fontSize: '12.5px',
                  fontWeight: 800,
                  textAlign: 'center',
                  lineHeight: 1.32,
                  width: '100%',
                  boxSizing: 'border-box',
                }}
              >
                <span>Wave stopped short — some Gold Targets stayed dark. Tap Undo below or try a new seed!</span>
                <button
                  type="button"
                  data-bit-reset="true"
                  onClick={onResetBoard}
                  style={{
                    minHeight: '44px',
                    padding: '0 14px',
                    borderWidth: '1.5px',
                    borderStyle: 'solid',
                    borderColor: '#9B7426',
                    backgroundColor: PUZZLE_CSS_TOKENS.paper,
                    color: '#5A3E10',
                    fontSize: '13px',
                    fontWeight: 800,
                    cursor: 'pointer',
                  }}
                >
                  Reset
                </button>
              </div>
            )}

            {!needsRecovery && statusNotice && (
              <div
                role="status"
                style={{
                  padding: '6px 10px',
                  backgroundColor: '#F4EBDC',
                  borderWidth: '1px',
                  borderStyle: 'solid',
                  borderColor: '#C9A045',
                  color: '#5A3E10',
                  fontSize: '12px',
                  fontWeight: 700,
                  textAlign: 'center',
                  lineHeight: 1.3,
                  width: '100%',
                  boxSizing: 'border-box',
                }}
              >
                {statusNotice}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export const BitCascadeBookView: React.FC<
  PuzzlePageProps<OriginalBookStubData, OriginalSavedEnvelope<BitCascadeState>>
> = (pageProps) => {
  const [statusNotice, setStatusNotice] = useState<string>('');

  return (
    <OriginalBookPageFrame<BitCascadeBoard, BitCascadeState>
      kind="bit-cascade"
      singularName="Bit-Cascade"
      boards={BIT_CASCADE_BOARDS}
      pageProps={pageProps}
      createInitialState={createInitialBitCascadeState}
      isSolved={(s, b) => evaluateBitCascade(s, b).isSolved}
      canUndo={(s) => s.undoStack.length > 0}
      applyUndo={(s) => undoBitCascade(s)}
      computeProgressPercent={(s, b) => {
        const ev = evaluateBitCascade(s, b);
        if (ev.isSolved) return 100;
        const pct = Math.round((ev.litTargetCount / Math.max(1, ev.totalTargets)) * 80);
        return Math.min(95, pct);
      }}
      /**
       * Audit 58 Visual Polish:
       * Hold the Victory ribbon for `waveCount * 160ms + 280ms` so the final cascade wave
       * visibly ignites every Gold Target (`◎`) bright green (`1 ◎`) for a full `~280ms`
       * BEFORE the celebration ribbon drops in!
       */
      getSolveDelayMs={(s, b) =>
        evaluateBitCascade(s, b).waveCount * BIT_CASCADE_WAVE_STEP_MS +
        BIT_CASCADE_POST_WAVE_GLOW_MS
      }
      buildSolveMetrics={(s, _b, boardNumber) => ({
        summaryLine: `${s.seeds.length} seeds sparked a spotless relay cascade · 0 Guards hit`,
        shareLine: `The Grand Miniature · Bit-Cascade #${boardNumber} · ${s.seeds.length} Seeds · 0 Guards Hit`,
      })}
      onAfterUndo={() => setStatusNotice('')}
      onBoardResetOrSwitch={() => setStatusNotice('')}
      getContextExtra={(b) => `${b.seedBudget} Seeds`}
      renderStage={(ctx) => (
        <BitCascadeStage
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

export default BitCascadeBookView;
