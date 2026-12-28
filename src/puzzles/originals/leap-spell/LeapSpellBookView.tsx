import React, { useMemo, useState } from 'react';
import packJson from '../../../../content/shared/originals/leap-spell-64pack.json';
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
import type { LeapSpellBoard, OriginalSavedEnvelope } from '../shared/types';
import {
  applyLeapSpellJump,
  createInitialLeapSpellState,
  evaluateLeapSpell,
  getLegalJumpsFrom,
  stepBackLeapSpell,
  type LeapSpellState,
} from './engine';

const LEAP_SPELL_BOARDS: readonly LeapSpellBoard[] =
  packJson.boards as unknown as LeapSpellBoard[];

interface LeapSpellStageProps {
  ctx: OriginalBookChildRenderProps<LeapSpellBoard, LeapSpellState>;
  viewportMode: PuzzlePageProps['viewportMode'];
  onPlayFoley: PuzzlePageProps['onPlayFoley'];
  selectedCell: { r: number; c: number } | null;
  setSelectedCell: React.Dispatch<React.SetStateAction<{ r: number; c: number } | null>>;
  statusNotice: string;
  setStatusNotice: React.Dispatch<React.SetStateAction<string>>;
}

const LeapSpellStage: React.FC<LeapSpellStageProps> = ({
  ctx,
  viewportMode,
  onPlayFoley,
  selectedCell,
  setSelectedCell,
  statusNotice,
  setStatusNotice,
}) => {
  const { board, state, isStateAligned, isSolved, commitState, onResetBoard } = ctx;

  const evaluation = useMemo(() => evaluateLeapSpell(state, board), [state, board]);

  const activeMoves = useMemo(() => {
    if (!selectedCell || evaluation.isSolved || evaluation.isWrongWord) return [];
    return getLegalJumpsFrom(state, selectedCell.r, selectedCell.c);
  }, [evaluation.isSolved, evaluation.isWrongWord, selectedCell, state]);

  const landingMap = useMemo(() => {
    const map = new Map<string, { overR: number; overC: number; jumpedLetter: string }>();
    for (const m of activeMoves) {
      map.set(`${m.toR}:${m.toC}`, {
        overR: m.overR,
        overC: m.overC,
        jumpedLetter: m.jumpedLetter,
      });
    }
    return map;
  }, [activeMoves]);

  const jumpOverKeys = useMemo(() => {
    const set = new Set<string>();
    for (const m of activeMoves) {
      set.add(`${m.overR}:${m.overC}`);
    }
    return set;
  }, [activeMoves]);

  const handleCellClick = (r: number, c: number) => {
    if (!isStateAligned || isSolved) return;
    const peg = state.grid[r]?.[c] ?? null;

    if (!peg && selectedCell) {
      const targetInfo = landingMap.get(`${r}:${c}`);
      if (targetInfo) {
        const res = applyLeapSpellJump(state, selectedCell.r, selectedCell.c, r, c);
        if (res.accepted) {
          commitState(res.state);
          setSelectedCell(null);
          setStatusNotice('');
          onPlayFoley('ivory_tile_clack', {
            pitchRate: 0.96 + Math.min(res.state.history.length, 6) * 0.04,
          });
          onPlayFoley('brass_wire_snap', { volume: 0.42, pitchRate: 1.08 });
          return;
        }
      }
      setSelectedCell(null);
      return;
    }

    if (peg) {
      if (selectedCell && selectedCell.r === r && selectedCell.c === c) {
        onPlayFoley('ui_click', { volume: 0.35 });
        setSelectedCell(null);
        setStatusNotice('');
        return;
      }
      const movesFromPeg = getLegalJumpsFrom(state, r, c);
      if (movesFromPeg.length === 0) {
        onPlayFoley('error_thud', { volume: 0.4 });
        setSelectedCell(null);
        if (!evaluation.isWrongWord && !evaluation.isStrandedDeadlock) {
          setStatusNotice(
            `No open jump from "${peg.letter}" right now — tap a peg next to another peg with an empty hole beyond it.`,
          );
        }
        return;
      }
      onPlayFoley('ui_click', { volume: 0.45 });
      setSelectedCell({ r, c });
      setStatusNotice('');
    }
  };

  const isLandscape = viewportMode === 'landscape';
  const isDesktop = viewportMode === 'desktop';
  const isTight = viewportMode === 'portrait-tight';
  const n = board.size;
  const wordLen = board.targetWord.length;

  const cellPx = isLandscape
    ? n >= 5
      ? 44
      : 46
    : isDesktop
      ? n >= 5
        ? 58
        : 66
      : isTight
        ? n >= 5
          ? 50
          : 58
        : n >= 5
          ? 56
          : 64;

  const railSlotPx = isLandscape
    ? wordLen >= 7
      ? 32
      : wordLen === 6
        ? 36
        : 40
    : wordLen >= 7
      ? isTight
        ? 38
        : 42
      : wordLen === 6
        ? isTight
          ? 42
          : 46
        : isTight
          ? 46
          : 50;

  const needsRecovery = evaluation.isWrongWord || evaluation.isStrandedDeadlock;

  const wordRailElement = (
    <div
      data-leap-word-rail="true"
      aria-label={`Brass Word Rail: ${evaluation.assembledWord || 'empty'}, ${evaluation.displayedLetters.length} of ${wordLen} letters`}
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '4px',
        padding: isLandscape ? '5px 6px' : '7px 10px',
        background: 'linear-gradient(180deg, #F4EBDC 0%, #E7D8B9 100%)',
        borderWidth: '1.5px',
        borderStyle: 'solid',
        borderColor: evaluation.isSolved
          ? PRINT_PALETTE.pressGreen
          : evaluation.isWrongWord
            ? PRINT_PALETTE.vermilion
            : '#9B7426',
        boxShadow: 'inset 0 1px 0 rgba(255, 250, 236, 0.8), 0 3px 8px rgba(28, 27, 25, 0.12)',
        width: isLandscape ? '100%' : undefined,
        minWidth: 0,
        maxWidth: '100%',
        boxSizing: 'border-box',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          width: '100%',
          gap: isLandscape ? '2px 6px' : '10px',
          fontSize: '12px',
          fontWeight: 800,
          letterSpacing: isLandscape ? '0.03em' : '0.06em',
          textTransform: 'uppercase',
          color: '#5A3E10',
        }}
      >
        <span>{isLandscape ? 'Word Rail' : 'Brass Word Rail'}</span>
        <span style={{ fontVariantNumeric: 'tabular-nums', color: '#735318' }}>
          {evaluation.remainingPegCount} {evaluation.remainingPegCount === 1 ? 'peg' : 'pegs'} left
        </span>
      </div>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${wordLen}, minmax(0, ${railSlotPx}px))`,
          alignItems: 'center',
          justifyContent: 'center',
          width: '100%',
          gap: isLandscape ? '3px' : wordLen >= 7 ? '4px' : '6px',
        }}
      >
        {Array.from({ length: wordLen }, (_, idx) => {
          const letter = evaluation.displayedLetters[idx] ?? '';
          const isFinalSlot = idx === wordLen - 1;
          const isFilled = letter.length > 0;
          const isAutoSnappedFinal = isFinalSlot && evaluation.lastStandingPeg !== null;
          return (
            <div
              key={`rail-${idx}`}
              data-leap-rail-slot={idx}
              style={{
                width: '100%',
                minWidth: 0,
                height: `${isLandscape ? 36 : Math.max(40, railSlotPx - 2)}px`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxSizing: 'border-box',
                borderRadius: '3px',
                borderWidth: isFilled ? '2px' : '1.5px',
                borderStyle: !isFilled && isFinalSlot ? 'dashed' : 'solid',
                borderColor: evaluation.isSolved
                  ? PRINT_PALETTE.pressGreen
                  : evaluation.isWrongWord && isFilled
                    ? PRINT_PALETTE.vermilion
                    : isAutoSnappedFinal
                      ? PRINT_PALETTE.cobalt
                      : isFilled
                        ? '#9B7426'
                        : isFinalSlot
                          ? '#9B7426'
                          : '#BDB39E',
                backgroundColor: evaluation.isSolved
                  ? '#E2EFE7'
                  : evaluation.isWrongWord && isFilled
                    ? '#FADBD8'
                    : isFilled
                      ? '#FAF6EC'
                      : isFinalSlot
                        ? '#F4E3BA'
                        : '#EFE6D2',
                color: evaluation.isSolved
                  ? PRINT_PALETTE.pressGreen
                  : evaluation.isWrongWord && isFilled
                    ? PRINT_PALETTE.vermilion
                    : '#1C1B19',
                fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                fontSize: isFilled
                  ? `${isLandscape ? 16 : wordLen >= 7 ? 18 : 20}px`
                  : '12px',
                fontWeight: 900,
                boxShadow: isFilled
                  ? 'inset 0 1px 0 rgba(255,255,255,0.85), 0 1px 2px rgba(28,27,25,0.16)'
                  : 'none',
              }}
            >
              {isFilled ? letter : isFinalSlot ? 'END' : '_'}
            </div>
          );
        })}
      </div>
    </div>
  );

  const cribbageBoardElement = (
    <div
      data-bezel="walnut-brass"
      style={{
        padding: isLandscape ? '6px' : '10px',
        background: 'linear-gradient(155deg, #4B2E1E 0%, #2C1B12 58%, #3B2316 100%)',
        borderRadius: '6px',
        borderWidth: '2px',
        borderStyle: 'solid',
        borderColor: evaluation.isSolved ? PRINT_PALETTE.pressGreen : '#C9A045',
        boxShadow: 'inset 0 1px 0 rgba(255, 240, 198, 0.28), 0 8px 20px rgba(28, 27, 25, 0.28)',
        flexShrink: 0,
        boxSizing: 'border-box',
      }}
    >
      <div
        role="grid"
        aria-label={`${board.title} Walnut Letter Pegboard`}
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${n}, ${cellPx}px)`,
          gridTemplateRows: `repeat(${n}, ${cellPx}px)`,
          gap: isLandscape ? '3px' : '6px',
          padding: '4px',
          backgroundColor: 'rgba(28, 16, 10, 0.32)',
          borderRadius: '4px',
          borderWidth: '1px',
          borderStyle: 'solid',
          borderColor: 'rgba(201, 160, 69, 0.42)',
        }}
      >
        {state.grid.map((rowArr, r) =>
          rowArr.map((peg, c) => {
            const cellKey = `${r}:${c}`;
            const isSelected = selectedCell?.r === r && selectedCell?.c === c;
            const landingTarget = landingMap.get(cellKey);
            const isValidLanding = Boolean(landingTarget);
            const isJumpOverCandidate = jumpOverKeys.has(cellKey);
            const canMove = evaluation.jumpablePegKeys.has(cellKey);
            const isFinalSurvivor =
              evaluation.lastStandingPeg?.r === r && evaluation.lastStandingPeg?.c === c;

            return (
              <div
                key={`ls-${r}-${c}`}
                role="gridcell"
                style={{
                  width: `${cellPx}px`,
                  height: `${cellPx}px`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  position: 'relative',
                }}
              >
                <button
                  type="button"
                  data-leap-cell={cellKey}
                  data-leap-peg={peg ? peg.letter : undefined}
                  data-leap-selected={isSelected ? 'true' : 'false'}
                  data-leap-target={isValidLanding ? 'true' : 'false'}
                  aria-pressed={peg ? isSelected : undefined}
                  aria-label={
                    peg
                      ? `Row ${r + 1} col ${c + 1}, letter peg ${peg.letter}${isSelected ? ', selected' : canMove ? ', jumpable' : ''}`
                      : isValidLanding && landingTarget
                        ? `Row ${r + 1} col ${c + 1}, valid jump landing over ${landingTarget.jumpedLetter}`
                        : `Row ${r + 1} col ${c + 1}, empty socket`
                  }
                  onClick={() => handleCellClick(r, c)}
                  style={{
                    width: `${cellPx}px`,
                    height: `${cellPx}px`,
                    minWidth: '44px',
                    minHeight: '44px',
                    padding: 0,
                    borderWidth: '0px',
                    backgroundColor: 'transparent',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: isSolved ? 'default' : peg || isValidLanding ? 'pointer' : 'default',
                  }}
                >
                  {peg ? (
                    <span
                      style={{
                        width: `${Math.max(36, cellPx - 6)}px`,
                        height: `${Math.max(36, cellPx - 6)}px`,
                        borderRadius: '50%',
                        boxSizing: 'border-box',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        background: isFinalSurvivor
                          ? evaluation.isSolved
                            ? 'radial-gradient(circle at 34% 28%, #EFFAF3 0%, #CBE8D6 65%, #8CC6A3 100%)'
                            : 'radial-gradient(circle at 34% 28%, #FFF2F0 0%, #F5C7C0 65%, #D98E82 100%)'
                          : isSelected
                            ? 'radial-gradient(circle at 34% 28%, #FFFFFF 0%, #FFF6DF 55%, #E7C875 100%)'
                            : 'radial-gradient(circle at 34% 28%, #FFFDF7 0%, #F4E8CD 62%, #D5BC84 100%)',
                        borderWidth: isSelected || isFinalSurvivor || isJumpOverCandidate ? '2.5px' : '2px',
                        borderStyle: isJumpOverCandidate && !isSelected ? 'dashed' : 'solid',
                        borderColor: isSelected
                          ? PRINT_PALETTE.cobalt
                          : isFinalSurvivor
                            ? evaluation.isSolved
                              ? PRINT_PALETTE.pressGreen
                              : PRINT_PALETTE.vermilion
                            : isJumpOverCandidate
                              ? '#EAD07E'
                              : canMove
                                ? '#DFAA35'
                                : '#9B7426',
                        boxShadow: isSelected
                          ? '0 0 0 3px rgba(29, 78, 137, 0.55), 0 5px 10px rgba(0, 0, 0, 0.42)'
                          : isJumpOverCandidate
                            ? '0 0 0 2px rgba(234, 208, 126, 0.5), 0 3px 6px rgba(0, 0, 0, 0.35)'
                            : 'inset 0 2px 2px rgba(255, 255, 255, 0.72), 0 3px 6px rgba(0, 0, 0, 0.38)',
                        color:
                          isFinalSurvivor && evaluation.isSolved
                            ? PRINT_PALETTE.pressGreen
                            : isFinalSurvivor && evaluation.isWrongWord
                              ? PRINT_PALETTE.vermilion
                              : '#1C1B19',
                        fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                        fontSize: `${Math.round(cellPx * 0.42)}px`,
                        fontWeight: 900,
                        lineHeight: 1,
                        transform: isSelected ? 'scale(1.06)' : 'scale(1)',
                        transition: 'transform 120ms ease, box-shadow 120ms ease',
                      }}
                    >
                      {peg.letter}
                    </span>
                  ) : (
                    <span
                      style={{
                        width: isValidLanding
                          ? `${Math.max(36, cellPx - 12)}px`
                          : `${Math.max(24, Math.round(cellPx * 0.46))}px`,
                        height: isValidLanding
                          ? `${Math.max(36, cellPx - 12)}px`
                          : `${Math.max(24, Math.round(cellPx * 0.46))}px`,
                        borderRadius: '50%',
                        boxSizing: 'border-box',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        background: isValidLanding
                          ? 'radial-gradient(circle, rgba(234, 208, 126, 0.55) 0%, #4A3114 74%)'
                          : 'radial-gradient(circle at 50% 56%, #180E08 0%, #2B1A10 72%, #432818 100%)',
                        borderWidth: isValidLanding ? '2.5px' : '1.5px',
                        borderStyle: isValidLanding ? 'dashed' : 'solid',
                        borderColor: isValidLanding ? '#F3DC92' : 'rgba(201, 160, 69, 0.34)',
                        boxShadow: isValidLanding
                          ? '0 0 12px rgba(234, 208, 126, 0.7), inset 0 1px 4px rgba(0,0,0,0.4)'
                          : 'inset 0 2px 5px rgba(0, 0, 0, 0.65)',
                        transition: 'all 120ms ease',
                      }}
                    >
                      {isValidLanding && (
                        <span
                          aria-hidden="true"
                          style={{
                            width: '10px',
                            height: '10px',
                            borderRadius: '50%',
                            backgroundColor: '#F6E2A1',
                            boxShadow: '0 0 6px rgba(246, 226, 161, 0.9)',
                          }}
                        />
                      )}
                    </span>
                  )}
                </button>
              </div>
            );
          }),
        )}
      </div>
    </div>
  );

  const controlsAndStatusElement = (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: isLandscape ? '6px' : '8px',
        flex: isLandscape ? '1 1 0' : undefined,
        minWidth: 0,
        width: isLandscape ? 'auto' : '100%',
        maxWidth: isLandscape ? '300px' : '370px',
        boxSizing: 'border-box',
      }}
    >
      {isLandscape && wordRailElement}

      {!isSolved && (
        <>
          {evaluation.isWrongWord && (
            <div
              data-leap-wrong-word="true"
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
              <span>
                &quot;{evaluation.assembledWord}&quot; isn’t a real word — tap Undo below or reset to try another jump order!
              </span>
              <button
                type="button"
                data-leap-reset="true"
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

          {evaluation.isStrandedDeadlock && (
            <div
              data-leap-deadlock="true"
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
              <span>
                No jumps left — {evaluation.remainingPegCount} pegs stranded. Tap Undo below or reset!
              </span>
              <button
                type="button"
                data-leap-reset="true"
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

          {!needsRecovery && statusNotice && (
            <div
              data-leap-notice="true"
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
                whiteSpace: 'normal',
                overflowWrap: 'break-word',
              }}
            >
              {statusNotice}
            </div>
          )}

          {!needsRecovery && !statusNotice && (
            <div
              style={{
                fontSize: '12px',
                fontWeight: 700,
                color: '#5A3E10',
                textAlign: 'center',
                lineHeight: 1.3,
                maxWidth: '100%',
                whiteSpace: 'normal',
                overflowWrap: 'break-word',
              }}
            >
              {selectedCell
                ? 'Tap a glowing gold socket to leap and stamp the jumped letter.'
                : 'Tap any letter peg to light up its open jump sockets.'}
            </div>
          )}
        </>
      )}
    </div>
  );

  return (
    <div
      data-original-stage="leap-spell"
      style={{
        display: 'flex',
        flexDirection: isLandscape ? 'row' : 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: isLandscape ? '10px' : isTight ? '8px' : '10px',
        width: '100%',
        maxWidth: '100%',
        minWidth: 0,
        overflow: 'hidden',
        boxSizing: 'border-box',
        padding: isLandscape ? '2px 4px' : '2px 6px',
        userSelect: 'none',
      }}
    >
      {!isLandscape && wordRailElement}
      {cribbageBoardElement}
      {controlsAndStatusElement}
    </div>
  );
};

export const LeapSpellBookView: React.FC<
  PuzzlePageProps<OriginalBookStubData, OriginalSavedEnvelope<LeapSpellState>>
> = (pageProps) => {
  const [selectedCell, setSelectedCell] = useState<{ r: number; c: number } | null>(null);
  const [statusNotice, setStatusNotice] = useState<string>('');

  return (
    <OriginalBookPageFrame<LeapSpellBoard, LeapSpellState>
      kind="leap-spell"
      singularName="Leap-Spell"
      boards={LEAP_SPELL_BOARDS}
      pageProps={pageProps}
      createInitialState={createInitialLeapSpellState}
      isSolved={(s, b) => evaluateLeapSpell(s, b).isSolved}
      canUndo={(s) => s.history.length > 0}
      applyUndo={(s) => stepBackLeapSpell(s)}
      computeProgressPercent={(s, b) => {
        const totalJumps = Math.max(1, b.pegs.length - 1);
        return Math.min(99, Math.round((s.history.length / totalJumps) * 100));
      }}
      buildSolveMetrics={(s, b, boardNumber) => {
        const ev = evaluateLeapSpell(s, b);
        const total = Math.max(1, b.pegs.length - 1);
        return {
          summaryLine: `${ev.assembledWord} stamped in ${s.history.length} clean leaps`,
          shareLine: `The Grand Miniature · Leap-Spell #${boardNumber} · ${s.history.length}/${total} Leaps`,
        };
      }}
      onAfterUndo={() => {
        setSelectedCell(null);
        setStatusNotice('');
      }}
      onBoardResetOrSwitch={() => {
        setSelectedCell(null);
        setStatusNotice('');
      }}
      getContextExtra={(b) => `${b.targetWord.length}-Letter Word`}
      renderStage={(ctx) => (
        <LeapSpellStage
          ctx={ctx}
          viewportMode={pageProps.viewportMode}
          onPlayFoley={pageProps.onPlayFoley}
          selectedCell={selectedCell}
          setSelectedCell={setSelectedCell}
          statusNotice={statusNotice}
          setStatusNotice={setStatusNotice}
        />
      )}
    />
  );
};

export default LeapSpellBookView;
