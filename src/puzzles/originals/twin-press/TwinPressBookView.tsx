import React, { useMemo, useState } from 'react';
import packJson from '../../../../content/shared/originals/twin-press-64pack.json';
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
import type { OriginalSavedEnvelope, TwinPressBoard } from '../shared/types';
import {
  createInitialTwinPressState,
  evaluateTwinPress,
  getTwinPressPartnerCell,
  toggleTwinPressCell,
  undoTwinPress,
  type TwinPressState,
} from './engine';

const TWIN_PRESS_BOARDS: readonly TwinPressBoard[] =
  packJson.boards as unknown as TwinPressBoard[];

function inkShadeStyle(level: number): React.CSSProperties {
  if (level >= 2) {
    return {
      backgroundColor: '#3B2418',
      backgroundImage:
        'repeating-linear-gradient(45deg, rgba(234,208,126,0.22) 0px, rgba(234,208,126,0.22) 1.5px, transparent 1.5px, transparent 6px), repeating-linear-gradient(-45deg, rgba(234,208,126,0.18) 0px, rgba(234,208,126,0.18) 1.5px, transparent 1.5px, transparent 6px)',
      color: '#FAF6EC',
    };
  }
  if (level === 1) {
    return {
      backgroundColor: '#DFC389',
      backgroundImage:
        'repeating-linear-gradient(45deg, rgba(90,62,16,0.18) 0px, rgba(90,62,16,0.18) 1.5px, transparent 1.5px, transparent 6px)',
      color: '#2E1F10',
    };
  }
  return {
    backgroundColor: '#FAF6EC',
    backgroundImage: 'none',
    color: '#6C6458',
  };
}

interface TwinPressStageProps {
  ctx: OriginalBookChildRenderProps<TwinPressBoard, TwinPressState>;
  viewportMode: PuzzlePageProps['viewportMode'];
  onPlayFoley: PuzzlePageProps['onPlayFoley'];
  hoveredCell: { row: number; col: number } | null;
  setHoveredCell: React.Dispatch<React.SetStateAction<{ row: number; col: number } | null>>;
  viewLayer: 'target' | 'live';
  setViewLayer: React.Dispatch<React.SetStateAction<'target' | 'live'>>;
}

const TwinPressStage: React.FC<TwinPressStageProps> = ({
  ctx,
  viewportMode,
  onPlayFoley,
  hoveredCell,
  setHoveredCell,
  viewLayer,
  setViewLayer,
}) => {
  const { board, state, isStateAligned, isSolved, commitState } = ctx;
  const [pressPulse, setPressPulse] = useState(false);

  const evaluation = useMemo(() => evaluateTwinPress(state, board), [state, board]);

  const partnerHighlight = useMemo(() => {
    if (!hoveredCell) return null;
    return getTwinPressPartnerCell(hoveredCell.row, hoveredCell.col, board.size, board.transform);
  }, [board.size, board.transform, hoveredCell]);

  const isLandscape = viewportMode === 'landscape';
  const isDesktop = viewportMode === 'desktop';
  const isTight = viewportMode === 'portrait-tight';
  const isSideBySide = isLandscape || isDesktop;
  const n = board.size;

  // Audit 57 tightened Portrait sizing: Target Proof + Brass Stamp Carver + controls 100% above the fold!
  const proofCellPx = isDesktop
    ? n >= 5
      ? 44
      : 52
    : isLandscape
      ? n >= 5
        ? 30
        : 38
      : isTight
        ? n >= 5
          ? 24
          : 28
        : n >= 5
          ? 26
          : 32;
  const carverCellPx = isDesktop
    ? n >= 5
      ? 48
      : 56
    : isLandscape
      ? n >= 5
        ? 44
        : 46
      : 44;

  const transformGlyph =
    board.transform === 'rot90_ccw' ? '↺' : board.transform === 'rot180' ? '⟳' : '↻';

  const handleToggleCell = (r: number, c: number) => {
    if (!isStateAligned || isSolved) return;
    setHoveredCell({ row: r, col: c });
    setPressPulse(true);
    window.setTimeout(() => setPressPulse(false), 160);
    const next = toggleTwinPressCell(state, r, c);
    commitState(next);
    const wasCarved = state.stamp[r]?.[c] === 1;
    onPlayFoley(wasCarved ? 'pencil_tap' : 'ivory_tile_clack', {
      pitchRate: wasCarved ? 0.92 : 1.06,
    });
  };

  return (
    <div
      data-original-stage="twin-press"
      data-layout-mode={isSideBySide ? 'side-by-side' : 'stacked'}
      style={{
        display: isSideBySide ? 'grid' : 'flex',
        gridTemplateColumns: isSideBySide ? 'repeat(2, minmax(0, auto))' : undefined,
        flexDirection: isSideBySide ? undefined : 'column',
        alignItems: isSideBySide ? 'start' : 'center',
        justifyContent: 'center',
        justifyItems: isSideBySide ? 'center' : undefined,
        gap: isDesktop ? '24px' : isLandscape ? '14px' : '4px',
        width: '100%',
        boxSizing: 'border-box',
        padding: isDesktop ? '4px 16px' : isLandscape ? '2px 10px' : '2px 6px',
        userSelect: 'none',
      }}
    >
      {/* Target Proof Sheet */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: isSideBySide ? '5px' : '3px',
          flexShrink: 0,
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px',
            width: '100%',
            maxWidth: `${proofCellPx * n + 20}px`,
          }}
        >
          <span
            style={{
              fontFamily: PRINT_TYPOGRAPHY.displayFamily,
              fontSize: '12px',
              fontWeight: 800,
              letterSpacing: '0.06em',
              textTransform: 'uppercase',
              color: '#5A3E10',
            }}
          >
            {viewLayer === 'target' ? 'Target Proof' : 'Your Live Proof'}
          </span>
          <span
            data-twin-transform={board.transform}
            style={{
              fontSize: '12px',
              fontWeight: 700,
              color: PRINT_PALETTE.cobalt,
              whiteSpace: 'nowrap',
            }}
          >
            {transformGlyph} {board.transformLabel}
          </span>
        </div>

        <div
          data-twin-proof-sheet="true"
          role="grid"
          aria-label={`${board.title} ${viewLayer === 'target' ? 'Target Proof Sheet' : 'Your Live Proof Sheet'}`}
          style={{
            display: 'grid',
            gridTemplateColumns: `repeat(${n}, ${proofCellPx}px)`,
            gridTemplateRows: `repeat(${n}, ${proofCellPx}px)`,
            gap: '2px',
            padding: '5px',
            backgroundColor: '#EDE6D6',
            borderWidth: '1.5px',
            borderStyle: 'solid',
            borderColor: evaluation.isSolved ? PRINT_PALETTE.pressGreen : '#9B7426',
            boxShadow: pressPulse
              ? '0 0 0 2px rgba(29, 78, 137, 0.35), 0 4px 12px rgba(28, 27, 25, 0.14)'
              : '0 4px 12px rgba(28, 27, 25, 0.1)',
            transition: 'box-shadow 140ms ease, transform 140ms ease',
            transform: pressPulse ? 'scale(0.985)' : 'scale(1)',
          }}
        >
          {board.target.map((rowArr, r) =>
            rowArr.map((targetVal, c) => {
              const liveVal = evaluation.proof[r]?.[c] ?? 0;
              const shownVal = viewLayer === 'target' ? targetVal : liveVal;
              const isMatched = liveVal === targetVal;
              const isOver = liveVal > targetVal;
              const isPrimaryFocus = hoveredCell?.row === r && hoveredCell?.col === c;
              const isPartnerFocus = partnerHighlight?.row === r && partnerHighlight?.col === c;
              const shade = inkShadeStyle(shownVal);

              return (
                <div
                  key={`proof-${r}-${c}`}
                  role="gridcell"
                  data-proof-cell={`${r}:${c}`}
                  data-target-ink={targetVal}
                  data-live-ink={liveVal}
                  aria-label={`Proof row ${r + 1} col ${c + 1}, target ${targetVal}, yours ${liveVal}`}
                  style={{
                    position: 'relative',
                    width: `${proofCellPx}px`,
                    height: `${proofCellPx}px`,
                    boxSizing: 'border-box',
                    borderWidth: isOver ? '2px' : '1px',
                    borderStyle: 'solid',
                    borderColor: isPrimaryFocus
                      ? PRINT_PALETTE.cobalt
                      : isPartnerFocus
                        ? '#C9A045'
                        : isOver
                          ? PRINT_PALETTE.vermilion
                          : 'rgba(90, 62, 16, 0.36)',
                    boxShadow:
                      isPrimaryFocus || isPartnerFocus
                        ? `inset 0 0 0 2px ${isPrimaryFocus ? PRINT_PALETTE.cobalt : '#D49A2A'}`
                        : 'none',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '12px',
                    fontWeight: 800,
                    ...shade,
                  }}
                >
                  <span style={{ opacity: shownVal === 0 ? 0.32 : 0.92 }}>
                    {shownVal === 2 ? 'II' : shownVal === 1 ? 'I' : '·'}
                  </span>
                  <span
                    aria-hidden="true"
                    data-proof-match={isMatched ? 'matched' : 'mismatched'}
                    style={{
                      position: 'absolute',
                      top: '2px',
                      right: '2px',
                      width: '8px',
                      height: '8px',
                      borderRadius: '50%',
                      boxSizing: 'border-box',
                      backgroundColor: isMatched ? PRINT_PALETTE.pressGreen : 'transparent',
                      borderWidth: isMatched ? '1px' : '2px',
                      borderStyle: 'solid',
                      borderColor: isMatched
                        ? 'rgba(250, 246, 236, 0.9)'
                        : isOver
                          ? PRINT_PALETTE.vermilion
                          : '#9B7426',
                    }}
                  />
                </div>
              );
            }),
          )}
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
            flexWrap: 'wrap',
            fontSize: '12px',
            color: PUZZLE_CSS_TOKENS.graphite,
          }}
        >
          <span>· Blank</span>
          <span>I Light</span>
          <span>II Dark</span>
          <button
            type="button"
            data-twin-layer-toggle="true"
            onClick={() => {
              onPlayFoley('ui_click');
              setViewLayer((v) => (v === 'target' ? 'live' : 'target'));
            }}
            style={{
              minHeight: '44px',
              padding: '0 10px',
              borderWidth: '1px',
              borderStyle: 'solid',
              borderColor: '#9B7426',
              backgroundColor: viewLayer === 'live' ? '#EFE4CE' : PUZZLE_CSS_TOKENS.paper,
              color: '#5A3E10',
              fontFamily: PRINT_TYPOGRAPHY.uiFamily,
              fontSize: '12px',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            {viewLayer === 'target' ? 'View Your Proof' : 'View Target'}
          </button>
        </div>
      </div>

      {/* Brass Stamp Carver */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: isSideBySide ? '6px' : '4px',
          flexShrink: 0,
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            width: '100%',
            maxWidth: `${carverCellPx * n + 20}px`,
            gap: '8px',
          }}
        >
          <span
            style={{
              fontFamily: PRINT_TYPOGRAPHY.displayFamily,
              fontSize: '12px',
              fontWeight: 800,
              letterSpacing: '0.06em',
              textTransform: 'uppercase',
              color: '#5A3E10',
            }}
          >
            Brass Stamp Carver
          </span>
          <span
            data-twin-match-counter="true"
            style={{
              fontSize: '12px',
              fontWeight: 800,
              color: evaluation.isSolved ? PRINT_PALETTE.pressGreen : '#5A3E10',
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {evaluation.matchedCells} / {evaluation.totalCells} matched
          </span>
        </div>

        <div
          data-bezel="walnut-brass"
          role="grid"
          aria-label={`${board.title} Brass Stamp Block`}
          style={{
            display: 'grid',
            gridTemplateColumns: `repeat(${n}, ${carverCellPx}px)`,
            gridTemplateRows: `repeat(${n}, ${carverCellPx}px)`,
            gap: '3px',
            padding: '6px',
            background: 'linear-gradient(155deg, #4B2E1E 0%, #2C1B12 58%, #3B2316 100%)',
            borderWidth: '2px',
            borderStyle: 'solid',
            borderColor: evaluation.isSolved ? PRINT_PALETTE.pressGreen : '#C9A045',
            boxShadow: 'inset 0 1px 0 rgba(255, 240, 198, 0.25), 0 6px 16px rgba(28, 27, 25, 0.22)',
          }}
        >
          {state.stamp.map((rowArr, r) =>
            rowArr.map((carved, c) => {
              const isActive = carved === 1;
              return (
                <button
                  key={`carve-${r}-${c}`}
                  type="button"
                  data-carve-cell={`${r}:${c}`}
                  aria-pressed={isActive}
                  aria-label={`Stamp block row ${r + 1} col ${c + 1}, ${isActive ? 'carved tooth' : 'blank'}`}
                  onPointerEnter={() => setHoveredCell({ row: r, col: c })}
                  onClick={() => handleToggleCell(r, c)}
                  style={{
                    width: `${carverCellPx}px`,
                    height: `${carverCellPx}px`,
                    minWidth: '44px',
                    minHeight: '44px',
                    padding: 0,
                    borderWidth: isActive ? '2px' : '1px',
                    borderStyle: 'solid',
                    borderColor: isActive ? '#EAD07E' : 'rgba(201, 160, 69, 0.45)',
                    background: isActive
                      ? 'linear-gradient(145deg, #D9A944 0%, #B17C1F 60%, #8E5F14 100%)'
                      : '#FAF6EC',
                    boxShadow: isActive
                      ? 'inset 0 1px 0 rgba(255, 248, 224, 0.65), 0 2px 5px rgba(0,0,0,0.35)'
                      : 'inset 0 1px 3px rgba(28, 27, 25, 0.14)',
                    color: isActive ? '#1C1B19' : 'rgba(90, 62, 16, 0.36)',
                    fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                    fontSize: '16px',
                    fontWeight: 800,
                    cursor: isSolved ? 'default' : 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {isActive ? '◆' : ''}
                </button>
              );
            }),
          )}
        </div>
      </div>
    </div>
  );
};

export const TwinPressBookView: React.FC<
  PuzzlePageProps<OriginalBookStubData, OriginalSavedEnvelope<TwinPressState>>
> = (pageProps) => {
  const [hoveredCell, setHoveredCell] = useState<{ row: number; col: number } | null>(null);
  const [viewLayer, setViewLayer] = useState<'target' | 'live'>('target');

  return (
    <OriginalBookPageFrame<TwinPressBoard, TwinPressState>
      kind="twin-press"
      singularName="Twin-Press"
      boards={TWIN_PRESS_BOARDS}
      pageProps={pageProps}
      createInitialState={createInitialTwinPressState}
      isSolved={(s, b) => evaluateTwinPress(s, b).isSolved}
      canUndo={(s) => s.undoStack.length > 0}
      applyUndo={(s) => undoTwinPress(s)}
      solveFoleyCues={['stamp_slam', 'success_chime']}
      computeProgressPercent={(s, b) => {
        const ev = evaluateTwinPress(s, b);
        if (ev.isSolved) return 100;
        const carved = s.stamp.flat().reduce((acc, v) => acc + (v === 1 ? 1 : 0), 0);
        if (carved === 0) return 0;
        return Math.min(95, Math.round((ev.matchedCells / Math.max(1, ev.totalCells)) * 90));
      }}
      buildSolveMetrics={(s, _b, boardNumber) => {
        const carvedTeeth = s.stamp.flat().reduce((acc, v) => acc + (v === 1 ? 1 : 0), 0);
        return {
          summaryLine: `Double-struck proof matched with ${carvedTeeth} carved brass teeth`,
          shareLine: `The Grand Miniature · Twin-Press #${boardNumber} · ${carvedTeeth} Teeth Carved`,
        };
      }}
      onBoardResetOrSwitch={() => {
        setHoveredCell(null);
        setViewLayer('target');
      }}
      getContextExtra={(b) => b.transformLabel}
      renderStage={(ctx) => (
        <TwinPressStage
          ctx={ctx}
          viewportMode={pageProps.viewportMode}
          onPlayFoley={pageProps.onPlayFoley}
          hoveredCell={hoveredCell}
          setHoveredCell={setHoveredCell}
          viewLayer={viewLayer}
          setViewLayer={setViewLayer}
        />
      )}
    />
  );
};

export default TwinPressBookView;
