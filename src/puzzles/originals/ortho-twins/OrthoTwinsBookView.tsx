import React, { useEffect, useMemo, useRef, useState } from 'react';
import packJson from '../../../../content/shared/originals/ortho-twins-64pack.json';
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
import type { OriginalSavedEnvelope, OrthoDir, OrthoTwinsBoard } from '../shared/types';
import {
  createInitialOrthoTwinsState,
  evaluateOrthoTwins,
  stepOrthoTwins,
  undoOrthoTwins,
  type OrthoTwinsState,
} from './engine';

const ORTHO_TWINS_BOARDS: readonly OrthoTwinsBoard[] =
  packJson.boards as unknown as OrthoTwinsBoard[];

const DIR_LABELS: Readonly<Record<OrthoDir, { goldArrow: string; silverArrow: string; name: string }>> = {
  U: { goldArrow: '↑', silverArrow: '→', name: 'Up' },
  R: { goldArrow: '→', silverArrow: '↓', name: 'Right' },
  D: { goldArrow: '↓', silverArrow: '←', name: 'Down' },
  L: { goldArrow: '←', silverArrow: '↑', name: 'Left' },
};

interface OrthoTwinsStageProps {
  ctx: OriginalBookChildRenderProps<OrthoTwinsBoard, OrthoTwinsState>;
  viewportMode: PuzzlePageProps['viewportMode'];
  onPlayFoley: PuzzlePageProps['onPlayFoley'];
  blockedAlert: string;
  setBlockedAlert: React.Dispatch<React.SetStateAction<string>>;
  desyncHint: string;
  setDesyncHint: React.Dispatch<React.SetStateAction<string>>;
}

const OrthoTwinsStage: React.FC<OrthoTwinsStageProps> = ({
  ctx,
  viewportMode,
  onPlayFoley,
  blockedAlert,
  setBlockedAlert,
  desyncHint,
  setDesyncHint,
}) => {
  const { board, state, isStateAligned, isSolved, commitState } = ctx;
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);

  const evaluation = useMemo(() => evaluateOrthoTwins(state, board), [state, board]);
  const wallSet = useMemo(() => new Set(board.walls.map(([r, c]) => `${r}:${c}`)), [board.walls]);

  const handleStep = (dir: OrthoDir) => {
    if (!isStateAligned || isSolved) return;
    const res = stepOrthoTwins(state, board, dir);
    if (!res.accepted) {
      onPlayFoley('error_thud', { volume: 0.48 });
      setDesyncHint('');
      setBlockedAlert('Blocked! Both walkers bumped walls or each other — try another heading.');
      return;
    }
    commitState(res.state);
    setBlockedAlert('');
    if (res.isWallDesync) {
      onPlayFoley('brass_wire_snap', { pitchRate: 1.15 });
      setDesyncHint(
        res.goldMoved
          ? 'Wall desync! Silver held steady while Gold stepped.'
          : 'Wall desync! Gold held steady while Silver stepped.',
      );
    } else {
      onPlayFoley('ivory_tile_clack', { pitchRate: 1.0 });
      setDesyncHint('');
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || isSolved) return;
      const keyMap: Record<string, OrthoDir> = {
        ArrowUp: 'U',
        w: 'U',
        W: 'U',
        ArrowRight: 'R',
        d: 'R',
        D: 'R',
        ArrowDown: 'D',
        s: 'D',
        S: 'D',
        ArrowLeft: 'L',
        a: 'L',
        A: 'L',
      };
      const dir = keyMap[e.key];
      if (dir) {
        e.preventDefault();
        handleStep(dir);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const isLandscape = viewportMode === 'landscape';
  const isDesktop = viewportMode === 'desktop';
  const isTight = viewportMode === 'portrait-tight';
  const cellPx = isLandscape ? 46 : isDesktop ? 58 : isTight ? 48 : 52;

  const renderDirButton = (dir: OrthoDir) => {
    const info = DIR_LABELS[dir];
    const silverNextDir: OrthoDir =
      dir === 'U' ? 'R' : dir === 'R' ? 'D' : dir === 'D' ? 'L' : 'U';
    return (
      <button
        type="button"
        data-ortho-dir={dir}
        disabled={isSolved}
        onClick={() => handleStep(dir)}
        aria-label={`Move Gold ${info.name} (Silver steps ${DIR_LABELS[silverNextDir].name})`}
        style={{
          minWidth: '68px',
          minHeight: '48px',
          padding: '2px 6px',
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
          cursor: isSolved ? 'default' : 'pointer',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          lineHeight: 1.05,
        }}
      >
        <span style={{ fontSize: '18px', fontWeight: 900, color: '#9B6A12' }}>
          {info.goldArrow}
        </span>
        <span style={{ fontSize: '12px', fontWeight: 800, color: '#4A5564' }}>
          G{info.goldArrow} S{info.silverArrow}
        </span>
      </button>
    );
  };

  return (
    <div
      data-original-stage="ortho-twins"
      style={{
        display: 'flex',
        flexDirection: isLandscape || isDesktop ? 'row' : 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: isDesktop ? '24px' : isLandscape ? '16px' : '8px',
        width: '100%',
        boxSizing: 'border-box',
        padding: '2px 8px',
        userSelect: 'none',
      }}
    >
      {/* 5x5 Walled Brass Courtyard (Direct Touch Swipe Supported) */}
      <div
        data-bezel="walnut-brass"
        onPointerDown={(e) => {
          swipeStartRef.current = { x: e.clientX, y: e.clientY };
        }}
        onPointerUp={(e) => {
          const start = swipeStartRef.current;
          swipeStartRef.current = null;
          if (!start) return;
          const dx = e.clientX - start.x;
          const dy = e.clientY - start.y;
          if (Math.hypot(dx, dy) < 28) return;
          if (Math.abs(dx) >= Math.abs(dy)) {
            handleStep(dx > 0 ? 'R' : 'L');
          } else {
            handleStep(dy > 0 ? 'D' : 'U');
          }
        }}
        style={{
          padding: '7px',
          background: 'linear-gradient(155deg, #3D2B1F 0%, #261912 58%, #342318 100%)',
          borderWidth: '2px',
          borderStyle: 'solid',
          borderColor: evaluation.isSolved ? PRINT_PALETTE.pressGreen : '#C9A045',
          boxShadow: 'inset 0 1px 0 rgba(255, 240, 198, 0.28), 0 8px 20px rgba(28, 27, 25, 0.26)',
          touchAction: 'none',
          flexShrink: 0,
        }}
      >
        <div
          role="grid"
          aria-label={`${board.title} 5 by 5 Coupled Courtyard`}
          style={{
            display: 'grid',
            gridTemplateColumns: `repeat(${board.cols}, ${cellPx}px)`,
            gridTemplateRows: `repeat(${board.rows}, ${cellPx}px)`,
            gap: '2px',
            padding: '3px',
            backgroundColor: '#735318',
          }}
        >
          {Array.from({ length: board.rows }, (_, r) =>
            Array.from({ length: board.cols }, (_, c) => {
              const key = `${r}:${c}`;
              const isWall = wallSet.has(key);
              const isGoldGoal = board.goldGoal[0] === r && board.goldGoal[1] === c;
              const isSilverGoal = board.silverGoal[0] === r && board.silverGoal[1] === c;
              const hasGold = state.goldPos[0] === r && state.goldPos[1] === c;
              const hasSilver = state.silverPos[0] === r && state.silverPos[1] === c;

              return (
                <div
                  key={key}
                  role="gridcell"
                  data-ortho-cell={key}
                  data-ortho-walker={hasGold ? 'gold' : hasSilver ? 'silver' : undefined}
                  aria-label={`Row ${r + 1} col ${c + 1}${isWall ? ', stone wall' : ''}${isGoldGoal ? ', gold pedestal' : ''}${isSilverGoal ? ', silver pedestal' : ''}${hasGold ? ', gold walker' : ''}${hasSilver ? ', silver walker' : ''}`}
                  style={{
                    position: 'relative',
                    width: `${cellPx}px`,
                    height: `${cellPx}px`,
                    boxSizing: 'border-box',
                    backgroundColor: isWall
                      ? '#2E1E14'
                      : isGoldGoal
                        ? hasGold
                          ? '#D7EFE0'
                          : '#F6E6BD'
                        : isSilverGoal
                          ? hasSilver
                            ? '#D7EFE0'
                            : '#E1E7EE'
                          : '#FAF6EC',
                    borderWidth: isGoldGoal || isSilverGoal ? '2px' : '1px',
                    borderStyle: isGoldGoal || isSilverGoal ? 'dashed' : 'solid',
                    borderColor: isWall
                      ? '#4E3524'
                      : isGoldGoal
                        ? hasGold
                          ? PRINT_PALETTE.pressGreen
                          : '#B5821C'
                        : isSilverGoal
                          ? hasSilver
                            ? PRINT_PALETTE.pressGreen
                            : '#4A5D73'
                          : 'rgba(155, 116, 38, 0.25)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {!hasGold && !hasSilver && isGoldGoal && (
                    <span style={{ fontSize: '12px', fontWeight: 900, color: '#8E5F14' }}>◎G</span>
                  )}
                  {!hasGold && !hasSilver && isSilverGoal && (
                    <span style={{ fontSize: '12px', fontWeight: 900, color: '#3D4F63' }}>◇S</span>
                  )}

                  {hasGold && (
                    <span
                      style={{
                        width: `${cellPx - 10}px`,
                        height: `${cellPx - 10}px`,
                        borderRadius: '50%',
                        background:
                          'radial-gradient(circle at 32% 28%, #FFF0B3 0%, #DFAA35 60%, #9B6A12 100%)',
                        borderWidth: '2px',
                        borderStyle: 'solid',
                        borderColor: isGoldGoal ? PRINT_PALETTE.pressGreen : '#5A3E10',
                        boxShadow: '0 2px 6px rgba(28, 27, 25, 0.35)',
                        color: '#1C1B19',
                        fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                        fontSize: '15px',
                        fontWeight: 900,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      G
                    </span>
                  )}

                  {hasSilver && (
                    <span
                      style={{
                        width: `${cellPx - 12}px`,
                        height: `${cellPx - 12}px`,
                        borderRadius: '6px',
                        background:
                          'linear-gradient(145deg, #F4F7FA 0%, #B8C5D4 58%, #6D7F94 100%)',
                        borderWidth: '2px',
                        borderStyle: 'solid',
                        borderColor: isSilverGoal ? PRINT_PALETTE.pressGreen : '#2C3A4A',
                        boxShadow: '0 2px 6px rgba(28, 27, 25, 0.35)',
                        color: '#18222D',
                        fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                        fontSize: '15px',
                        fontWeight: 900,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      S
                    </span>
                  )}
                </div>
              );
            }),
          )}
        </div>
      </div>

      {/* Right / Bottom Coupled D-Pad, Moves/Par HUD & Alerts */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '7px',
          width: '100%',
          maxWidth: isLandscape ? '300px' : '350px',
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
          <span data-ortho-moves="true">
            Moves: {evaluation.moves} · Par: {board.par}
          </span>
          <span>● Gold = Dir</span>
          <span>■ Silver = 90° CW</span>
        </div>

        {!isSolved && (
          <>
            {blockedAlert && (
              <div
                data-orthotwins-blocked="true"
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
                  width: '100%',
                  boxSizing: 'border-box',
                }}
              >
                {blockedAlert}
              </div>
            )}

            {!blockedAlert && desyncHint && (
              <div
                role="status"
                style={{
                  padding: '4px 10px',
                  backgroundColor: '#F3ECDD',
                  borderWidth: '1px',
                  borderStyle: 'solid',
                  borderColor: '#C9A045',
                  color: '#5A3E10',
                  fontSize: '12px',
                  fontWeight: 700,
                  textAlign: 'center',
                  width: '100%',
                  boxSizing: 'border-box',
                }}
              >
                {desyncHint}
              </div>
            )}

            <div
              data-ortho-dpad="true"
              role="group"
              aria-label="Coupled Walker Direction Pad"
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(3, auto)',
                gap: '5px',
                alignItems: 'center',
                justifyItems: 'center',
              }}
            >
              <div />
              {renderDirButton('U')}
              <div />
              {renderDirButton('L')}
              {renderDirButton('D')}
              {renderDirButton('R')}
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export const OrthoTwinsBookView: React.FC<
  PuzzlePageProps<OriginalBookStubData, OriginalSavedEnvelope<OrthoTwinsState>>
> = (pageProps) => {
  const [blockedAlert, setBlockedAlert] = useState<string>('');
  const [desyncHint, setDesyncHint] = useState<string>('');

  return (
    <OriginalBookPageFrame<OrthoTwinsBoard, OrthoTwinsState>
      kind="ortho-twins"
      singularName="Ortho-Twins"
      boards={ORTHO_TWINS_BOARDS}
      pageProps={pageProps}
      createInitialState={createInitialOrthoTwinsState}
      isSolved={(s, b) => evaluateOrthoTwins(s, b).isSolved}
      canUndo={(s) => s.undoStack.length > 0}
      applyUndo={(s) => undoOrthoTwins(s)}
      computeProgressPercent={(s, b) => {
        const ev = evaluateOrthoTwins(s, b);
        if (ev.isSolved) return 100;
        const pct = (ev.goldOnGoal ? 45 : 0) + (ev.silverOnGoal ? 45 : 0) + Math.min(25, ev.moves * 3);
        return Math.min(95, pct);
      }}
      buildSolveMetrics={(s, b, boardNumber) => {
        const ev = evaluateOrthoTwins(s, b);
        return {
          summaryLine: ev.hitPar
            ? `★ Twin landing in ${ev.moves} steps (Par ${b.par} Gold Seal!)`
            : `Both walkers landed in ${ev.moves} steps (Par ${b.par})`,
          shareLine: ev.hitPar
            ? `The Grand Miniature · Ortho-Twins #${boardNumber} · ${ev.moves}/${b.par} Par Gold Seal`
            : `The Grand Miniature · Ortho-Twins #${boardNumber} · ${ev.moves} Steps (Par ${b.par})`,
          parMet: ev.hitPar,
        };
      }}
      onAfterUndo={() => {
        setBlockedAlert('');
        setDesyncHint('');
      }}
      onBoardResetOrSwitch={() => {
        setBlockedAlert('');
        setDesyncHint('');
      }}
      getContextExtra={(b) => `Par ${b.par}`}
      renderStage={(ctx) => (
        <OrthoTwinsStage
          ctx={ctx}
          viewportMode={pageProps.viewportMode}
          onPlayFoley={pageProps.onPlayFoley}
          blockedAlert={blockedAlert}
          setBlockedAlert={setBlockedAlert}
          desyncHint={desyncHint}
          setDesyncHint={setDesyncHint}
        />
      )}
    />
  );
};

export default OrthoTwinsBookView;
