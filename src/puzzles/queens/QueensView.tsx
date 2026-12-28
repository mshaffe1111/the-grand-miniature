import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CELEBRATION_TIMING,
  PRINT_PALETTE,
  PRINT_TYPOGRAPHY,
  type PuzzlePageProps,
  type QueensData,
} from '../../contracts';
import { getQueensWitLine } from '../shared/livingWorldWit';
import {
  applyQueensDragMark,
  applyQueensHint,
  cloneQueensGrid,
  commitQueensGrid,
  computeQueensProgressPercent,
  createInitialQueensState,
  findQueensConflicts,
  hydrateQueensState,
  isQueensSolved,
  redoQueens,
  setQueensTool,
  tapQueensCell,
  toggleQueensAutoCross,
  undoQueens,
  type QueensCell,
  type QueensState,
} from './engine';

const CLASH_GRACE_MS = 280;

export const QueensView: React.FC<PuzzlePageProps<QueensData, QueensState>> = ({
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
  const [state, setState] = useState<QueensState>(() => hydrateQueensState(puzzle, savedState));
  const [liveGrid, setLiveGrid] = useState<QueensCell[][] | null>(null);
  const [visibleConflicts, setVisibleConflicts] = useState<Set<string>>(() => new Set());
  const [hintPulse, setHintPulse] = useState<{ row: number; col: number } | null>(null);
  const [witToast, setWitToast] = useState<string>('');
  const [celebrating, setCelebrating] = useState(false);

  const stateRef = useRef(state);
  stateRef.current = state;
  const liveGridRef = useRef<QueensCell[][] | null>(null);
  const clashTimerRef = useRef<number | null>(null);
  const solvedFiredRef = useRef(externalSolved);
  const milestoneFlagsRef = useRef({ first: false, half: false });
  const startedAtRef = useRef(Date.now());

  const dragRef = useRef<{
    active: boolean;
    startRow: number;
    startCol: number;
    moved: boolean;
    paintValue: 0 | 1;
    startSnapshot: QueensCell[][];
  } | null>(null);

  useEffect(() => {
    const next = hydrateQueensState(puzzle, savedState);
    setState(next);
    stateRef.current = next;
    setLiveGrid(null);
    liveGridRef.current = null;
    setVisibleConflicts(findQueensConflicts(next.grid, puzzle));
    setHintPulse(null);
    setWitToast('');
    setCelebrating(false);
    solvedFiredRef.current = externalSolved || isQueensSolved(next, puzzle);
    milestoneFlagsRef.current = { first: false, half: false };
    startedAtRef.current = Date.now();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [puzzle.id]);

  // 280ms grace delay before displaying crown clash crosshatching (prevents flash mid double-tap!)
  const rawConflicts = useMemo(
    () => findQueensConflicts(state.grid, puzzle),
    [puzzle, state.grid],
  );

  useEffect(() => {
    if (clashTimerRef.current !== null) {
      window.clearTimeout(clashTimerRef.current);
      clashTimerRef.current = null;
    }
    if (rawConflicts.size === 0) {
      setVisibleConflicts(new Set());
      return;
    }
    clashTimerRef.current = window.setTimeout(() => {
      setVisibleConflicts(new Set(rawConflicts));
      onPlayFoley('error_thud', { volume: 0.6 });
    }, CLASH_GRACE_MS);

    return () => {
      if (clashTimerRef.current !== null) window.clearTimeout(clashTimerRef.current);
    };
  }, [onPlayFoley, rawConflicts]);

  const activeGrid = liveGrid ?? state.grid;
  const isSolvedNow = externalSolved || isQueensSolved(state, puzzle);

  const persistState = useCallback(
    (next: QueensState) => {
      stateRef.current = next;
      setState(next);
      onStateChange(next, computeQueensProgressPercent(next, puzzle));

      if (isQueensSolved(next, puzzle)) {
        if (!solvedFiredRef.current) {
          solvedFiredRef.current = true;
          setCelebrating(true);
          onPlayFoley('success_chime');
          onSolved({
            puzzleId: puzzle.id,
            elapsedMs: Date.now() - startedAtRef.current,
            hintsUsed: next.hintsUsed,
            summaryLine: getQueensWitLine(puzzle.id, 'solved') ?? puzzle.flavorNote,
          });
        }
      } else {
        solvedFiredRef.current = false;
        setCelebrating(false);
        let placed = 0;
        for (const row of next.grid) for (const v of row) if (v === 2) placed++;
        const halfTarget = Math.ceil(puzzle.size / 2);
        if (placed === 1 && !milestoneFlagsRef.current.first) {
          milestoneFlagsRef.current.first = true;
          const line = getQueensWitLine(puzzle.id, 'firstCrown');
          if (line) {
            setWitToast(line);
            window.setTimeout(() => setWitToast((c) => (c === line ? '' : c)), 2800);
          }
        } else if (placed >= halfTarget && !milestoneFlagsRef.current.half) {
          milestoneFlagsRef.current.half = true;
          const line = getQueensWitLine(puzzle.id, 'halfway');
          if (line) {
            setWitToast(line);
            window.setTimeout(() => setWitToast((c) => (c === line ? '' : c)), 2800);
          }
        }
      }
    },
    [onPlayFoley, onSolved, onStateChange, puzzle],
  );

  // Publish Shell PaperLogicPad spec (queens)
  useEffect(() => {
    onKeyboardSpecChange({
      kind: isSolvedNow ? 'none' : 'logic-pad',
      logicMode: 'queens',
      activeLogicTool: state.tool,
    });
  }, [isSolvedNow, onKeyboardSpecChange, state.tool]);

  useEffect(() => {
    onCapabilitiesChange({
      canUndo: state.undoStack.length > 0,
      canRedo: state.redoStack.length > 0,
      canHint: !isSolvedNow,
      isZoomed: false,
    });
  }, [isSolvedNow, onCapabilitiesChange, state.redoStack.length, state.undoStack.length]);

  const crownCount = useMemo(() => {
    let n = 0;
    for (const row of activeGrid) for (const v of row) if (v === 2) n++;
    return n;
  }, [activeGrid]);

  // Crisp <= 65 char Context Strip (wired with Vol. 2 nautical archipelago wit!)
  useEffect(() => {
    if (isSolvedNow) {
      onContextStripChange({
        label: 'QUEENS SOLVED',
        text: getQueensWitLine(puzzle.id, 'solved') ?? 'Every region crowned with zero clashes!',
        counter: `${puzzle.size} / ${puzzle.size} ♛`,
      });
    } else if (visibleConflicts.size > 0) {
      onContextStripChange({
        label: 'CLASH!',
        text:
          getQueensWitLine(puzzle.id, 'touchClash') ??
          'Crowns cannot share a row, col, region, or corner.',
        counter: `${crownCount} / ${puzzle.size} ♛`,
      });
    } else if (witToast) {
      onContextStripChange({
        label: 'QUEENS',
        text: witToast,
        counter: `${crownCount} / ${puzzle.size} ♛`,
      });
    } else {
      onContextStripChange({
        label: 'QUEENS',
        text: '1 ♛ per row, col & color — never touching.',
        counter: `${crownCount} / ${puzzle.size} ♛`,
      });
    }
  }, [crownCount, isSolvedNow, onContextStripChange, puzzle.id, puzzle.size, visibleConflicts.size, witToast]);

  useEffect(() => {
    return keyboardChannel.subscribe((ev) => {
      if (solvedFiredRef.current) return;
      if (ev.type === 'logic-tool') {
        if (ev.tool === 'fill' || ev.tool === 'mark' || ev.tool === 'erase') {
          onPlayFoley('ui_click');
          persistState(setQueensTool(stateRef.current, ev.tool));
        }
      }
    });
  }, [keyboardChannel, onPlayFoley, persistState]);

  useEffect(() => {
    registerHandle({
      requestHint() {
        if (solvedFiredRef.current) return;
        const { state: next, cell } = applyQueensHint(stateRef.current, puzzle);
        if (cell) {
          onPlayFoley('hint_rustle');
          setHintPulse(cell);
          window.setTimeout(() => setHintPulse(null), 1200);
          persistState(next);
        }
      },
      undo() {
        const next = undoQueens(stateRef.current, puzzle);
        if (next !== stateRef.current) {
          onPlayFoley('pencil_tap');
          persistState(next);
        }
      },
      redo() {
        const next = redoQueens(stateRef.current, puzzle);
        if (next !== stateRef.current) {
          onPlayFoley('pencil_tap');
          persistState(next);
        }
      },
      reset() {
        solvedFiredRef.current = false;
        setCelebrating(false);
        setVisibleConflicts(new Set());
        setHintPulse(null);
        startedAtRef.current = Date.now();
        onPlayFoley('page_flip');
        persistState(createInitialQueensState(puzzle));
      },
      zoomReset() {
        // Fits natively without zoom
      },
    });
    return () => registerHandle(null);
  }, [onPlayFoley, persistState, puzzle, registerHandle]);

  const handleCellPointerDown = (
    r: number,
    c: number,
    e: React.PointerEvent<HTMLButtonElement>,
  ) => {
    if (isSolvedNow) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    const curVal = stateRef.current.grid[r][c];
    dragRef.current = {
      active: true,
      startRow: r,
      startCol: c,
      moved: false,
      paintValue: curVal === 1 ? 0 : 1,
      startSnapshot: cloneQueensGrid(stateRef.current.grid),
    };
  };

  const handleCellPointerEnter = (r: number, c: number) => {
    const d = dragRef.current;
    if (!d || !d.active) return;
    let working = liveGridRef.current ?? cloneQueensGrid(stateRef.current.grid);

    if (!d.moved && (r !== d.startRow || c !== d.startCol)) {
      d.moved = true;
      working = applyQueensDragMark(working, d.startRow, d.startCol, d.paintValue).grid;
    }

    if (d.moved) {
      const res = applyQueensDragMark(working, r, c, d.paintValue);
      liveGridRef.current = res.grid;
      setLiveGrid(res.grid);
      if (res.changed) {
        onPlayFoley('pencil_stroke', { volume: 0.45 });
      }
    }
  };

  useEffect(() => {
    const finish = () => {
      const d = dragRef.current;
      if (!d || !d.active) return;
      dragRef.current = null;

      if (d.moved && liveGridRef.current) {
        const committed = commitQueensGrid(
          stateRef.current,
          puzzle,
          liveGridRef.current,
          d.startSnapshot,
        );
        liveGridRef.current = null;
        setLiveGrid(null);
        persistState(committed);
      } else {
        liveGridRef.current = null;
        setLiveGrid(null);
        const { state: next, placedCrown } = tapQueensCell(
          stateRef.current,
          puzzle,
          d.startRow,
          d.startCol,
        );
        onPlayFoley(placedCrown ? 'reveal_pop' : 'pencil_tap', {
          pitchRate: placedCrown ? 1.08 : 0.96,
        });
        persistState(next);
      }
    };
    const handlePointerMove = (e: PointerEvent) => {
      const d = dragRef.current;
      if (!d || !d.active) return;
      const el = document.elementFromPoint(e.clientX, e.clientY);
      const cellBtn = el?.closest?.('[data-queens-cell]') as HTMLElement | null;
      if (!cellBtn) return;
      const raw = cellBtn.getAttribute('data-queens-cell');
      if (!raw) return;
      const [rStr, cStr] = raw.split(':');
      const r = Number(rStr);
      const c = Number(cStr);
      if (Number.isNaN(r) || Number.isNaN(c)) return;
      let working = liveGridRef.current ?? cloneQueensGrid(stateRef.current.grid);
      if (!d.moved && (r !== d.startRow || c !== d.startCol)) {
        d.moved = true;
        working = applyQueensDragMark(working, d.startRow, d.startCol, d.paintValue).grid;
      }
      if (d.moved) {
        const res = applyQueensDragMark(working, r, c, d.paintValue);
        liveGridRef.current = res.grid;
        setLiveGrid(res.grid);
        if (res.changed) {
          onPlayFoley('pencil_stroke', { volume: 0.45 });
        }
      }
    };
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', finish);
    window.addEventListener('pointercancel', finish);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', finish);
      window.removeEventListener('pointercancel', finish);
    };
  }, [onPlayFoley, persistState, puzzle]);

  const isTight = viewportMode === 'portrait-tight';
  const isLandscape = viewportMode === 'landscape';
  const isDesktop = viewportMode === 'desktop';

  const bezelPadPx = isDesktop ? 7 : isTight || isLandscape ? 3 : 5;
  const maxSide = isDesktop ? 368 : isLandscape ? 244 : isTight ? 304 : 340;
  const cellPx = Math.floor(maxSide / Math.max(1, puzzle.size));

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '8px',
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
      {/* Compact Auto-× Assist Toggle Row (>= 44px button!) */}
      {!isSolvedNow && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            width: `${cellPx * puzzle.size + 4}px`,
            gap: '8px',
          }}
        >
          <span style={{ fontSize: '12px', fontWeight: 600, color: PRINT_PALETTE.graphite }}>
            Tap: × → ♛ · Drag: paint ×
          </span>
          <button
            type="button"
            aria-pressed={state.autoCrossEnabled}
            onClick={() => {
              onPlayFoley('ui_click');
              persistState(toggleQueensAutoCross(stateRef.current, puzzle));
            }}
            style={{
              minHeight: '44px',
              padding: '0 12px',
              borderWidth: '1.5px',
              borderStyle: 'solid',
              borderColor: state.autoCrossEnabled ? PRINT_PALETTE.cobalt : PRINT_PALETTE.paperRule,
              borderRadius: '4px',
              backgroundColor: state.autoCrossEnabled ? '#DCE9F7' : PRINT_PALETTE.paperWarm,
              color: state.autoCrossEnabled ? PRINT_PALETTE.cobalt : PRINT_PALETTE.graphite,
              fontFamily: PRINT_TYPOGRAPHY.uiFamily,
              fontSize: '12px',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Auto ×: {state.autoCrossEnabled ? 'ON' : 'OFF'}
          </button>
        </div>
      )}

      {/* Sculpted Collector's Dark-Walnut & Burnished-Brass Queens Tray */}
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
          touchAction: 'none',
        }}
      >
        {activeGrid.map((rowArr, r) =>
          rowArr.map((val, c) => {
            const reg = puzzle.regions[r][c];
            const regionBg = puzzle.regionHexes[reg] ?? PRINT_PALETTE.paperWarm;
            const isClash = visibleConflicts.has(`${r},${c}`);
            const isHint = hintPulse?.row === r && hintPulse?.col === c;
            const wallTop = r > 0 && puzzle.regions[r - 1][c] !== reg;
            const wallLeft = c > 0 && puzzle.regions[r][c - 1] !== reg;
            const wallRight = c < puzzle.size - 1 && puzzle.regions[r][c + 1] !== reg;
            const wallBottom = r < puzzle.size - 1 && puzzle.regions[r + 1][c] !== reg;
            const delayMs = celebrating ? (r + c) * 32 : 0;

            return (
              <button
                key={`${r}-${c}`}
                type="button"
                role="gridcell"
                data-queens-cell={`${r}:${c}`}
                aria-label={`Row ${r + 1} Col ${c + 1} region ${reg + 1}`}
                onPointerDown={(e) => handleCellPointerDown(r, c, e)}
                onPointerEnter={() => handleCellPointerEnter(r, c)}
                style={{
                  position: 'relative',
                  width: `${cellPx}px`,
                  height: `${cellPx}px`,
                  boxSizing: 'border-box',
                  padding: 0,
                  margin: 0,
                  borderTopWidth: r === 0 ? '0px' : wallTop ? '2px' : '0.5px',
                  borderLeftWidth: c === 0 ? '0px' : wallLeft ? '2px' : '0.5px',
                  borderRightWidth: c === puzzle.size - 1 ? '0px' : wallRight ? '2px' : '0.5px',
                  borderBottomWidth: r === puzzle.size - 1 ? '0px' : wallBottom ? '2px' : '0.5px',
                  borderStyle: 'solid',
                  borderTopColor: wallTop ? PRINT_PALETTE.ink : 'rgba(28, 27, 25, 0.22)',
                  borderLeftColor: wallLeft ? PRINT_PALETTE.ink : 'rgba(28, 27, 25, 0.22)',
                  borderRightColor: wallRight ? PRINT_PALETTE.ink : 'rgba(28, 27, 25, 0.22)',
                  borderBottomColor: wallBottom ? PRINT_PALETTE.ink : 'rgba(28, 27, 25, 0.22)',
                  borderRadius: 0,
                  backgroundColor: isClash ? '#F9C6BE' : regionBg,
                  boxShadow: isHint
                    ? `inset 0 0 0 3px ${PRINT_PALETTE.cobalt}`
                    : isClash
                      ? `inset 0 0 0 2.5px ${PRINT_PALETTE.vermilion}`
                      : 'none',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: isSolvedNow ? 'default' : 'pointer',
                  touchAction: 'none',
                  transition: `transform ${CELEBRATION_TIMING.rippleMs / 2}ms ease ${delayMs}ms`,
                  transform: celebrating && val === 2 ? 'scale(1.12)' : 'scale(1)',
                }}
              >
                {val === 2 && (
                  <span
                    aria-hidden="true"
                    style={{
                      fontSize: `${Math.round(cellPx * 0.62)}px`,
                      lineHeight: 1,
                      color: isClash ? PRINT_PALETTE.vermilion : PRINT_PALETTE.ink,
                      textShadow: '0 1px 0 rgba(255, 255, 255, 0.45)',
                      pointerEvents: 'none',
                    }}
                  >
                    ♛
                  </span>
                )}
                {(val === 1 || val === 3) && !isSolvedNow && (
                  <span
                    aria-hidden="true"
                    style={{
                      fontSize: `${Math.round(cellPx * 0.46)}px`,
                      fontWeight: 700,
                      lineHeight: 1,
                      color:
                        val === 1
                          ? PRINT_PALETTE.vermilion
                          : 'rgba(28, 27, 25, 0.35)',
                      pointerEvents: 'none',
                    }}
                  >
                    ×
                  </span>
                )}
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
