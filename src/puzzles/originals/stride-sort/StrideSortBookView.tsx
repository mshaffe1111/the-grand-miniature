import React, { useEffect, useMemo, useRef, useState } from 'react';
import packJson from '../../../../content/shared/originals/stride-sort-64pack.json';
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
import type { OriginalSavedEnvelope, StrideSortBoard } from '../shared/types';
import {
  applyStrideSwap,
  createInitialStrideSortState,
  evaluateStrideSort,
  getStrideLegalTargets,
  undoStrideSort,
  type StrideSortState,
} from './engine';

const STRIDE_SORT_BOARDS: readonly StrideSortBoard[] =
  packJson.boards as unknown as StrideSortBoard[];

interface LeapArcFlash {
  from: number;
  to: number;
  stride: number;
}

interface StrideSortStageProps {
  ctx: OriginalBookChildRenderProps<StrideSortBoard, StrideSortState>;
  viewportMode: PuzzlePageProps['viewportMode'];
  onPlayFoley: PuzzlePageProps['onPlayFoley'];
  selectedIdx: number | null;
  setSelectedIdx: React.Dispatch<React.SetStateAction<number | null>>;
  statusNotice: string;
  setStatusNotice: React.Dispatch<React.SetStateAction<string>>;
  lastSwapArc: LeapArcFlash | null;
  setLastSwapArc: React.Dispatch<React.SetStateAction<LeapArcFlash | null>>;
}

const StrideSortStage: React.FC<StrideSortStageProps> = ({
  ctx,
  viewportMode,
  onPlayFoley,
  selectedIdx,
  setSelectedIdx,
  statusNotice,
  setStatusNotice,
  lastSwapArc,
  setLastSwapArc,
}) => {
  const { board, state, isStateAligned, isSolved, commitState } = ctx;
  const arcTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (arcTimerRef.current !== null) window.clearTimeout(arcTimerRef.current);
    };
  }, []);

  const evaluation = useMemo(() => evaluateStrideSort(state, board), [state, board]);

  const activeTargets = useMemo(() => {
    if (selectedIdx === null || evaluation.isSolved) return [];
    return getStrideLegalTargets(state.tiles, selectedIdx);
  }, [evaluation.isSolved, selectedIdx, state.tiles]);

  const executeSwap = (fromIdx: number, toIdx: number, strideVal: number) => {
    const res = applyStrideSwap(state, fromIdx, toIdx);
    if (!res.accepted) return false;
    commitState(res.state);
    setSelectedIdx(null);
    setStatusNotice('');
    setLastSwapArc({ from: fromIdx, to: toIdx, stride: strideVal });
    if (arcTimerRef.current !== null) window.clearTimeout(arcTimerRef.current);
    arcTimerRef.current = window.setTimeout(() => {
      setLastSwapArc(null);
      arcTimerRef.current = null;
    }, 280);
    onPlayFoley('ivory_tile_clack', { pitchRate: 1.04 });
    onPlayFoley('brass_wire_snap', { volume: 0.4, pitchRate: 1.1 });
    return true;
  };

  const handleTileTap = (idx: number) => {
    if (!isStateAligned || isSolved) return;

    // 1. If a 2-partner tile is currently selected and user taps one of its glowing ±K targets -> leap-swap!
    if (selectedIdx !== null && activeTargets.includes(idx)) {
      executeSwap(selectedIdx, idx, state.tiles[selectedIdx]);
      return;
    }

    // 2. Tapping the already-selected tile deselects it cleanly
    if (selectedIdx === idx) {
      onPlayFoley('ui_click', { volume: 0.35 });
      setSelectedIdx(null);
      setStatusNotice('');
      return;
    }

    // 3. Evaluate legal ±K partners for the newly tapped tile
    const targets = getStrideLegalTargets(state.tiles, idx);
    if (targets.length === 0) {
      onPlayFoley('error_thud', { volume: 0.4 });
      setSelectedIdx(null);
      setStatusNotice('No tile lies exactly K spaces away — tap a different number to leap!');
      return;
    }

    // Audit 58 Single-Partner Auto-Leap Polish (100% matches ? Rules Step 2!):
    // When ONLY 1 partner sits K spaces away, vault & swap immediately in 1 tap!
    if (targets.length === 1) {
      executeSwap(idx, targets[0], state.tiles[idx]);
      return;
    }

    // When 2 partners sit ±K spaces away (left AND right), highlight both glowing gold landing tiles
    onPlayFoley('ui_click', { volume: 0.45 });
    setSelectedIdx(idx);
    setStatusNotice('');
  };

  const isLandscape = viewportMode === 'landscape';
  const isDesktop = viewportMode === 'desktop';
  const isTight = viewportMode === 'portrait-tight';
  const n = board.size;

  // Fits cleanly inside 360px even for N=7 (`7 * 44 + 6 * 3 + 12 = 338px <= 360px`, all >= 44px targets!)
  const tileW = isDesktop
    ? n >= 7
      ? 62
      : 68
    : isLandscape
      ? n >= 7
        ? 56
        : 64
      : isTight
        ? n >= 7
          ? 44
          : n === 6
            ? 48
            : 54
        : n >= 7
          ? 46
          : n === 6
            ? 52
            : 58;
  const tileH = isLandscape ? 58 : 66;
  const gapPx = isTight && n >= 7 ? 3 : 5;
  const trayWidth = n * tileW + (n - 1) * gapPx;

  return (
    <div
      data-original-stage="stride-sort"
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: isLandscape ? '8px' : '12px',
        width: '100%',
        boxSizing: 'border-box',
        padding: '2px 6px',
        userSelect: 'none',
      }}
    >
      {/* Moves vs Par Brass HUD */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '12px',
          flexWrap: 'wrap',
          fontSize: '12.5px',
          fontWeight: 800,
          fontVariantNumeric: 'tabular-nums',
          color: '#5A3E10',
        }}
      >
        <span
          data-stride-moves="true"
          style={{
            padding: '3px 10px',
            backgroundColor: '#F3ECDD',
            borderWidth: '1px',
            borderStyle: 'solid',
            borderColor: '#C9A045',
          }}
        >
          Moves: {evaluation.moves} · Par: {board.par}
        </span>
        <span style={{ color: PRINT_PALETTE.pressGreen }}>
          In Place: {evaluation.inPlaceCount} / {n}
        </span>
      </div>

      {/* Horizontal Walnut-and-Brass Acrobatic Stride Tray */}
      <div
        data-bezel="walnut-brass"
        style={{
          padding: isTight && n >= 7 ? '8px 6px 10px' : '10px 10px 12px',
          background: 'linear-gradient(155deg, #4B2E1E 0%, #2C1B12 58%, #3B2316 100%)',
          borderRadius: '6px',
          borderWidth: '2px',
          borderStyle: 'solid',
          borderColor: evaluation.isSolved ? PRINT_PALETTE.pressGreen : '#C9A045',
          boxShadow: 'inset 0 1px 0 rgba(255, 240, 198, 0.28), 0 8px 20px rgba(28, 27, 25, 0.25)',
        }}
      >
        {/* Overhead Golden Leap-Arc Indicator (shows live ±K choices OR transient 1-tap auto-leap arc!) */}
        <svg
          width={trayWidth}
          height={28}
          viewBox={`0 0 ${trayWidth} 28`}
          aria-hidden="true"
          style={{ display: 'block', marginBottom: '2px', overflow: 'visible' }}
        >
          {selectedIdx !== null &&
            activeTargets.map((targetIdx) => {
              const x1 = selectedIdx * (tileW + gapPx) + tileW / 2;
              const x2 = targetIdx * (tileW + gapPx) + tileW / 2;
              const midX = (x1 + x2) / 2;
              const strideVal = state.tiles[selectedIdx];
              return (
                <g key={`arc-${selectedIdx}-${targetIdx}`}>
                  <path
                    d={`M ${x1} 26 Q ${midX} 2 ${x2} 26`}
                    fill="none"
                    stroke="#F3DC92"
                    strokeWidth="2.4"
                    strokeDasharray="4 2"
                  />
                  <circle cx={x2} cy={24} r={3.5} fill="#F3DC92" />
                  <text
                    x={midX}
                    y={12}
                    textAnchor="middle"
                    fontSize="12"
                    fontWeight="900"
                    fill="#F6E2A1"
                    fontFamily={PRINT_TYPOGRAPHY.uiFamily}
                  >
                    ±{strideVal}
                  </text>
                </g>
              );
            })}
          {selectedIdx === null && lastSwapArc && (
            <g>
              <path
                d={`M ${lastSwapArc.from * (tileW + gapPx) + tileW / 2} 26 Q ${((lastSwapArc.from + lastSwapArc.to) * (tileW + gapPx)) / 2 + tileW / 2} 2 ${lastSwapArc.to * (tileW + gapPx) + tileW / 2} 26`}
                fill="none"
                stroke="#F6E2A1"
                strokeWidth="2.6"
              />
              <circle
                cx={lastSwapArc.to * (tileW + gapPx) + tileW / 2}
                cy={24}
                r={3.5}
                fill="#F6E2A1"
              />
              <text
                x={((lastSwapArc.from + lastSwapArc.to) * (tileW + gapPx)) / 2 + tileW / 2}
                y={12}
                textAnchor="middle"
                fontSize="12"
                fontWeight="900"
                fill="#F6E2A1"
                fontFamily={PRINT_TYPOGRAPHY.uiFamily}
              >
                ±{lastSwapArc.stride}
              </text>
            </g>
          )}
        </svg>

        {/* Tile Row */}
        <div
          role="group"
          aria-label={`${board.title} Numbered Brass Tile Tray`}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: `${gapPx}px`,
          }}
        >
          {state.tiles.map((val, idx) => {
            const isSelected = selectedIdx === idx;
            const isTarget = activeTargets.includes(idx);
            const isHome = val === board.goal[idx];
            const tilePartners = getStrideLegalTargets(state.tiles, idx).length;
            return (
              <button
                key={`slot-${idx}`}
                type="button"
                data-stride-slot={idx}
                data-stride-value={val}
                data-stride-partners={tilePartners}
                data-stride-selected={isSelected ? 'true' : 'false'}
                data-stride-target={isTarget ? 'true' : 'false'}
                aria-pressed={isSelected}
                aria-label={`Slot ${idx + 1} holds tile ${val}${isSelected ? ', selected' : isTarget ? ', valid leap target' : tilePartners === 1 ? ', single-tap auto-leap' : isHome ? ', in sorted spot' : ''}`}
                onClick={() => handleTileTap(idx)}
                style={{
                  position: 'relative',
                  width: `${tileW}px`,
                  height: `${tileH}px`,
                  minWidth: '44px',
                  minHeight: '54px',
                  padding: 0,
                  boxSizing: 'border-box',
                  borderRadius: '4px',
                  borderWidth: isSelected || isTarget ? '2.5px' : '1.5px',
                  borderStyle: isTarget ? 'dashed' : 'solid',
                  borderColor: evaluation.isSolved
                    ? PRINT_PALETTE.pressGreen
                    : isSelected
                      ? PRINT_PALETTE.cobalt
                      : isTarget
                        ? '#F3DC92'
                        : isHome
                          ? PRINT_PALETTE.pressGreen
                          : '#C9A045',
                  background: evaluation.isSolved
                    ? 'linear-gradient(180deg, #E2EFE7 0%, #C6E2D0 100%)'
                    : isSelected
                      ? 'linear-gradient(180deg, #FFFDF7 0%, #F4E3BA 100%)'
                      : isTarget
                        ? 'linear-gradient(180deg, #FFF3CE 0%, #E7C469 100%)'
                        : 'linear-gradient(180deg, #FAF6EC 0%, #EADFC5 100%)',
                  boxShadow: isSelected
                    ? '0 0 0 3px rgba(29, 78, 137, 0.55), 0 4px 10px rgba(0,0,0,0.4)'
                    : isTarget
                      ? '0 0 10px rgba(243, 220, 146, 0.7)'
                      : 'inset 0 1px 0 rgba(255,255,255,0.8), 0 3px 6px rgba(0,0,0,0.34)',
                  color: evaluation.isSolved ? PRINT_PALETTE.pressGreen : '#1C1B19',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  lineHeight: 1,
                  cursor: isSolved ? 'default' : 'pointer',
                  transform: isSelected ? 'translateY(-3px)' : 'none',
                  transition: 'transform 120ms ease, box-shadow 120ms ease',
                }}
              >
                <span
                  style={{
                    fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                    fontSize: `${tileW >= 54 ? 24 : 20}px`,
                    fontWeight: 900,
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {val}
                </span>
                <span
                  style={{
                    fontSize: '12px',
                    fontWeight: 800,
                    color: isHome ? PRINT_PALETTE.pressGreen : '#735318',
                    marginTop: '3px',
                  }}
                >
                  {isHome ? '✓' : `#${idx + 1}`}
                </span>
              </button>
            );
          })}
        </div>

        {/* Engraved Goal Index Footing */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            marginTop: '5px',
            padding: '0 4px',
            fontSize: '12px',
            fontWeight: 700,
            color: '#EAD07E',
          }}
        >
          <span>Goal: 1 → {n}</span>
          <span>Tap K to leap ±K</span>
        </div>
      </div>

      {/* Status Notice & Non-Spoiling Alert (BookShell bottom bar owns Undo/Redo/Play Again & Victory Ribbon!) */}
      {!isSolved &&
        (statusNotice ? (
          <div
            data-stride-notice="true"
            role="alert"
            style={{
              padding: '6px 10px',
              backgroundColor: '#FADBD8',
              borderWidth: '1.5px',
              borderStyle: 'solid',
              borderColor: PRINT_PALETTE.vermilion,
              color: PRINT_PALETTE.vermilion,
              fontSize: '12px',
              fontWeight: 800,
              textAlign: 'center',
              maxWidth: '350px',
            }}
          >
            {statusNotice}
          </div>
        ) : (
          <div style={{ fontSize: '12px', fontWeight: 700, color: '#5A3E10', textAlign: 'center' }}>
            {selectedIdx !== null
              ? `Tile ${state.tiles[selectedIdx]} can leap left or right — tap a glowing gold partner!`
              : 'Tap any tile K — single partners leap at once; twin partners light up to pick!'}
          </div>
        ))}
    </div>
  );
};

export const StrideSortBookView: React.FC<
  PuzzlePageProps<OriginalBookStubData, OriginalSavedEnvelope<StrideSortState>>
> = (pageProps) => {
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [statusNotice, setStatusNotice] = useState<string>('');
  const [lastSwapArc, setLastSwapArc] = useState<LeapArcFlash | null>(null);

  return (
    <OriginalBookPageFrame<StrideSortBoard, StrideSortState>
      kind="stride-sort"
      singularName="Stride-Sort"
      boards={STRIDE_SORT_BOARDS}
      pageProps={pageProps}
      createInitialState={createInitialStrideSortState}
      isSolved={(s, b) => evaluateStrideSort(s, b).isSolved}
      canUndo={(s) => s.undoStack.length > 0}
      applyUndo={(s) => undoStrideSort(s)}
      computeProgressPercent={(s, b) => {
        const ev = evaluateStrideSort(s, b);
        if (ev.isSolved) return 100;
        return Math.min(95, Math.round((ev.inPlaceCount / Math.max(1, b.size)) * 90));
      }}
      buildSolveMetrics={(s, b, boardNumber) => {
        const ev = evaluateStrideSort(s, b);
        return {
          summaryLine: ev.hitPar
            ? `★ Tray sorted in ${ev.moves} leaps (Par ${b.par} Gold Seal!)`
            : `Tray sorted in ${ev.moves} leaps (Par ${b.par})`,
          shareLine: ev.hitPar
            ? `The Grand Miniature · Stride-Sort #${boardNumber} · ${ev.moves}/${b.par} Par Gold Seal`
            : `The Grand Miniature · Stride-Sort #${boardNumber} · ${ev.moves} Leaps (Par ${b.par})`,
          parMet: ev.hitPar,
        };
      }}
      onAfterUndo={() => {
        setSelectedIdx(null);
        setStatusNotice('');
        setLastSwapArc(null);
      }}
      onBoardResetOrSwitch={() => {
        setSelectedIdx(null);
        setStatusNotice('');
        setLastSwapArc(null);
      }}
      getContextExtra={(b) => `Par ${b.par}`}
      renderStage={(ctx) => (
        <StrideSortStage
          ctx={ctx}
          viewportMode={pageProps.viewportMode}
          onPlayFoley={pageProps.onPlayFoley}
          selectedIdx={selectedIdx}
          setSelectedIdx={setSelectedIdx}
          statusNotice={statusNotice}
          setStatusNotice={setStatusNotice}
          lastSwapArc={lastSwapArc}
          setLastSwapArc={setLastSwapArc}
        />
      )}
    />
  );
};

export default StrideSortBookView;
