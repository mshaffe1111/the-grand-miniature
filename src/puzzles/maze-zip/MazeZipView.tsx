import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  PRINT_PALETTE,
  PRINT_TYPOGRAPHY,
  type MazeZipData,
  type PuzzlePageProps,
} from '../../contracts';
import { getMazeZipSolvedLine, getMazeZipWitLine } from '../shared/livingWorldWit';
import {
  advanceMazeZipToCell,
  applyMazeZipHint,
  commitMazeZipStroke,
  computeMazeZipProgressPercent,
  countReachedWaypoints,
  createInitialMazeZipState,
  getSortedWaypoints,
  hydrateMazeZipState,
  isMazeZipSolved,
  redoMazeZip,
  undoMazeZip,
  type MazeZipState,
  type PathCell,
} from './engine';

const WALL_N = 1;
const WALL_E = 2;
const WALL_S = 4;
const WALL_W = 8;

export const MazeZipView: React.FC<PuzzlePageProps<MazeZipData, MazeZipState>> = ({
  puzzle,
  savedState,
  solved: externalSolved,
  viewportMode,
  onStateChange,
  onKeyboardSpecChange,
  onCapabilitiesChange,
  onContextStripChange,
  onPlayFoley,
  onSolved,
  registerHandle,
}) => {
  const [state, setState] = useState<MazeZipState>(() => hydrateMazeZipState(puzzle, savedState));
  const [livePath, setLivePath] = useState<PathCell[] | null>(null);
  const [celebrating, setCelebrating] = useState(false);

  const stateRef = useRef(state);
  stateRef.current = state;
  const livePathRef = useRef<PathCell[] | null>(null);
  const boardRef = useRef<HTMLDivElement | null>(null);
  const solvedFiredRef = useRef(externalSolved);
  const startedAtRef = useRef(Date.now());
  const dragRef = useRef<{
    active: boolean;
    pointerId: number | null;
    startSnapshot: PathCell[];
  }>({
    active: false,
    pointerId: null,
    startSnapshot: [],
  });

  useEffect(() => {
    const next = hydrateMazeZipState(puzzle, savedState);
    setState(next);
    stateRef.current = next;
    setLivePath(null);
    livePathRef.current = null;
    setCelebrating(false);
    solvedFiredRef.current = externalSolved || isMazeZipSolved(next, puzzle);
    startedAtRef.current = Date.now();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [puzzle.id]);

  const activePath = livePath ?? state.path;
  const isSolvedNow = externalSolved || isMazeZipSolved(state, puzzle);
  const sortedWaypoints = useMemo(() => getSortedWaypoints(puzzle), [puzzle]);
  const reachedWaypoints = useMemo(
    () => countReachedWaypoints(activePath, puzzle),
    [activePath, puzzle],
  );

  const persistState = useCallback(
    (next: MazeZipState) => {
      stateRef.current = next;
      setState(next);
      onStateChange(next, computeMazeZipProgressPercent(next, puzzle));

      if (isMazeZipSolved(next, puzzle)) {
        if (!solvedFiredRef.current) {
          solvedFiredRef.current = true;
          setCelebrating(true);
          onPlayFoley('success_chime');
          onSolved({
            puzzleId: puzzle.id,
            elapsedMs: Date.now() - startedAtRef.current,
            hintsUsed: next.hintsUsed,
            summaryLine: getMazeZipSolvedLine(puzzle.id) ?? puzzle.flavorNote,
          });
        }
      } else {
        solvedFiredRef.current = false;
        setCelebrating(false);
      }
    },
    [onPlayFoley, onSolved, onStateChange, puzzle],
  );

  // Direct finger-drag canvas — no Shell keyboard dock needed
  useEffect(() => {
    onKeyboardSpecChange({ kind: 'none' });
  }, [onKeyboardSpecChange]);

  useEffect(() => {
    onCapabilitiesChange({
      canUndo: state.undoStack.length > 0,
      canRedo: state.redoStack.length > 0,
      canHint: !isSolvedNow,
      isZoomed: false,
    });
  }, [isSolvedNow, onCapabilitiesChange, state.redoStack.length, state.undoStack.length]);

  // Crisp <= 65 char Context Strip (wired with Vol. 2 Bottle-Archipelago wit!)
  useEffect(() => {
    const totalCells = puzzle.rows * puzzle.cols;
    const counter =
      puzzle.mode === 'zip'
        ? `${activePath.length}/${totalCells}`
        : `${reachedWaypoints}/${sortedWaypoints.length}`;
    if (isSolvedNow) {
      onContextStripChange({
        label: puzzle.mode === 'zip' ? 'ZIP COMPLETE' : 'MAZE SOLVED',
        text: getMazeZipSolvedLine(puzzle.id) ?? 'Path connected cleanly from start to finish!',
        counter: 'SOLVED',
      });
    } else if (
      puzzle.mode === 'zip' &&
      reachedWaypoints === sortedWaypoints.length &&
      activePath.length < totalCells
    ) {
      onContextStripChange({
        label: 'ALMOST!',
        text:
          getMazeZipWitLine(puzzle.id, 'missedCellsZip') ??
          'Zip routes must cover every single open tile!',
        counter,
      });
    } else {
      onContextStripChange({
        label: puzzle.mode === 'zip' ? 'ZIP PATH' : 'MAZE',
        text:
          puzzle.mode === 'zip'
            ? `Connect 1→${sortedWaypoints.length} covering every square.`
            : `Draw continuously from 1 to ${sortedWaypoints.length}.`,
        counter,
      });
    }
  }, [
    activePath.length,
    isSolvedNow,
    onContextStripChange,
    puzzle.cols,
    puzzle.id,
    puzzle.mode,
    puzzle.rows,
    reachedWaypoints,
    sortedWaypoints.length,
  ]);

  // PC Arrow / WASD stepping parity
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (solvedFiredRef.current || dragRef.current.active) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const head = stateRef.current.path[stateRef.current.path.length - 1];
      if (!head) return;

      let dr = 0;
      let dc = 0;
      if (e.key === 'ArrowUp' || e.key.toLowerCase() === 'w') dr = -1;
      else if (e.key === 'ArrowDown' || e.key.toLowerCase() === 's') dr = 1;
      else if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') dc = -1;
      else if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') dc = 1;
      else return;

      e.preventDefault();
      const res = advanceMazeZipToCell(
        stateRef.current,
        puzzle,
        head.row + dr,
        head.col + dc,
        true,
      );
      if (res.changed) {
        if (res.waypointReached !== null) {
          onPlayFoley('dot_snap', { pitchRate: res.pitchRate });
        } else {
          onPlayFoley('pencil_stroke', { volume: 0.45 });
        }
        persistState(res.state);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onPlayFoley, persistState, puzzle]);

  useEffect(() => {
    registerHandle({
      requestHint() {
        if (solvedFiredRef.current) return;
        const { state: next, extended } = applyMazeZipHint(stateRef.current, puzzle);
        if (extended) {
          onPlayFoley('hint_rustle');
          persistState(next);
        }
      },
      undo() {
        const next = undoMazeZip(stateRef.current);
        if (next !== stateRef.current) {
          onPlayFoley('pencil_tap');
          persistState(next);
        }
      },
      redo() {
        const next = redoMazeZip(stateRef.current);
        if (next !== stateRef.current) {
          onPlayFoley('pencil_tap');
          persistState(next);
        }
      },
      reset() {
        solvedFiredRef.current = false;
        setCelebrating(false);
        setLivePath(null);
        livePathRef.current = null;
        startedAtRef.current = Date.now();
        onPlayFoley('page_flip');
        persistState(createInitialMazeZipState(puzzle));
      },
      zoomReset() {
        // Fits natively without zoom
      },
    });
    return () => registerHandle(null);
  }, [onPlayFoley, persistState, puzzle, registerHandle]);

  const clientToCell = useCallback(
    (clientX: number, clientY: number): PathCell | null => {
      const el = boardRef.current;
      if (!el) return null;
      const rect = el.getBoundingClientRect();
      const col = Math.floor(((clientX - rect.left) / rect.width) * puzzle.cols);
      const row = Math.floor(((clientY - rect.top) / rect.height) * puzzle.rows);
      if (row < 0 || row >= puzzle.rows || col < 0 || col >= puzzle.cols) return null;
      return { row, col };
    },
    [puzzle.cols, puzzle.rows],
  );

  const applyPointerCell = useCallback(
    (cell: PathCell) => {
      const workingState: MazeZipState = {
        ...stateRef.current,
        path: livePathRef.current ?? stateRef.current.path,
      };
      const res = advanceMazeZipToCell(workingState, puzzle, cell.row, cell.col, false);
      if (res.changed) {
        livePathRef.current = res.state.path;
        setLivePath(res.state.path);
        if (res.waypointReached !== null) {
          onPlayFoley('dot_snap', { pitchRate: res.pitchRate });
        } else if (res.backtracked) {
          onPlayFoley('pencil_tap', { volume: 0.4, pitchRate: 0.88 });
        } else {
          onPlayFoley('pencil_stroke', {
            volume: 0.42,
            pitchRate: Math.min(1.35, 0.96 + (res.state.path.length % 12) * 0.03),
          });
        }
      }
    },
    [onPlayFoley, puzzle],
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isSolvedNow) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const cell = clientToCell(e.clientX, e.clientY);
    if (!cell) return;

    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);

    const startSnap = stateRef.current.path.map((p) => ({ ...p }));
    dragRef.current = {
      active: true,
      pointerId: e.pointerId,
      startSnapshot: startSnap,
    };
    livePathRef.current = startSnap;
    applyPointerCell(cell);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active || dragRef.current.pointerId !== e.pointerId) return;
    const cell = clientToCell(e.clientX, e.clientY);
    if (cell) applyPointerCell(cell);
  };

  const handlePointerUpOrCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active || dragRef.current.pointerId !== e.pointerId) return;
    dragRef.current.active = false;
    dragRef.current.pointerId = null;
    const finalPath = livePathRef.current;
    const startSnap = dragRef.current.startSnapshot;
    livePathRef.current = null;
    setLivePath(null);

    if (finalPath) {
      const committed = commitMazeZipStroke(stateRef.current, finalPath, startSnap);
      persistState(committed);
    }
  };

  const isTight = viewportMode === 'portrait-tight';
  const isLandscape = viewportMode === 'landscape';
  const isDesktop = viewportMode === 'desktop';
  const maxDim = Math.max(puzzle.rows, puzzle.cols);
  const bezelPadPx = isDesktop ? 7 : isTight || isLandscape ? 3 : 5;
  const maxBoardPx = isDesktop ? 378 : isLandscape ? 248 : isTight ? 310 : 348;
  const cellPx = Math.floor(maxBoardPx / Math.max(1, maxDim));
  const boardW = cellPx * puzzle.cols;
  const boardH = cellPx * puzzle.rows;

  const polylinePoints = useMemo(
    () =>
      activePath
        .map((p) => `${(p.col + 0.5) * cellPx},${(p.row + 0.5) * cellPx}`)
        .join(' '),
    [activePath, cellPx],
  );

  const visitedSet = useMemo(
    () => new Set(activePath.map((p) => `${p.row},${p.col}`)),
    [activePath],
  );
  const head = activePath[activePath.length - 1];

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
      {/* Sculpted Collector's Dark-Walnut & Burnished-Brass Maze/Zip Tray */}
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
        ref={boardRef}
        role="application"
        aria-label={puzzle.title}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUpOrCancel}
        onPointerCancel={handlePointerUpOrCancel}
        style={{
          position: 'relative',
          width: `${boardW}px`,
          height: `${boardH}px`,
          display: 'grid',
          gridTemplateColumns: `repeat(${puzzle.cols}, ${cellPx}px)`,
          gridTemplateRows: `repeat(${puzzle.rows}, ${cellPx}px)`,
          borderWidth: '2px',
          borderStyle: 'solid',
          borderColor: PRINT_PALETTE.ink,
          backgroundColor: PRINT_PALETTE.paper,
          touchAction: 'none',
          overscrollBehavior: 'contain',
          cursor: isSolvedNow ? 'default' : 'crosshair',
        }}
      >
        {/* Grid Cells + Maze Wall Bitmasks */}
        {Array.from({ length: puzzle.rows }, (_, r) =>
          Array.from({ length: puzzle.cols }, (_, c) => {
            const mask = puzzle.walls?.[r]?.[c] ?? 0;
            const visited = visitedSet.has(`${r},${c}`);
            const wallN = (mask & WALL_N) !== 0;
            const wallE = (mask & WALL_E) !== 0;
            const wallS = (mask & WALL_S) !== 0;
            const wallW = (mask & WALL_W) !== 0;

            return (
              <div
                key={`${r}-${c}`}
                style={{
                  width: `${cellPx}px`,
                  height: `${cellPx}px`,
                  boxSizing: 'border-box',
                  borderTopWidth: r === 0 ? '0px' : wallN ? '2.5px' : '0.5px',
                  borderRightWidth: c === puzzle.cols - 1 ? '0px' : wallE ? '2.5px' : '0.5px',
                  borderBottomWidth: r === puzzle.rows - 1 ? '0px' : wallS ? '2.5px' : '0.5px',
                  borderLeftWidth: c === 0 ? '0px' : wallW ? '2.5px' : '0.5px',
                  borderStyle: 'solid',
                  borderTopColor: wallN ? PRINT_PALETTE.ink : PRINT_PALETTE.paperRule,
                  borderRightColor: wallE ? PRINT_PALETTE.ink : PRINT_PALETTE.paperRule,
                  borderBottomColor: wallS ? PRINT_PALETTE.ink : PRINT_PALETTE.paperRule,
                  borderLeftColor: wallW ? PRINT_PALETTE.ink : PRINT_PALETTE.paperRule,
                  backgroundColor: celebrating
                    ? '#D6ECDF'
                    : visited
                      ? '#E4EDF5'
                      : PRINT_PALETTE.paper,
                  pointerEvents: 'none',
                }}
              />
            );
          }),
        )}

        {/* Continuous Colored-Pencil Ribbon + Numbered Waypoint Medallions */}
        <svg
          width={boardW}
          height={boardH}
          viewBox={`0 0 ${boardW} ${boardH}`}
          style={{
            position: 'absolute',
            inset: 0,
            pointerEvents: 'none',
            overflow: 'visible',
          }}
        >
          <defs>
            <linearGradient id={`mz-grad-${puzzle.id}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#1D4E89" />
              <stop offset="52%" stopColor="#1A6B6A" />
              <stop offset="100%" stopColor="#DF8234" />
            </linearGradient>
          </defs>

          {activePath.length >= 2 && (
            <polyline
              points={polylinePoints}
              fill="none"
              stroke={isSolvedNow ? PRINT_PALETTE.pressGreen : `url(#mz-grad-${puzzle.id})`}
              strokeWidth={Math.max(8, cellPx * 0.36)}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeOpacity={0.86}
            />
          )}

          {/* Active Pencil Nib Head Ring */}
          {head && !isSolvedNow && (
            <circle
              cx={(head.col + 0.5) * cellPx}
              cy={(head.row + 0.5) * cellPx}
              r={Math.max(8, cellPx * 0.24)}
              fill="none"
              stroke={PRINT_PALETTE.cobalt}
              strokeWidth="2.2"
            />
          )}

          {/* Ordered Numbered Waypoints */}
          {sortedWaypoints.map((wp, idx) => {
            const cx = (wp.col + 0.5) * cellPx;
            const cy = (wp.row + 0.5) * cellPx;
            const isStart = idx === 0;
            const isEnd = idx === sortedWaypoints.length - 1;
            const isReached = idx < reachedWaypoints;
            const r = Math.max(11, Math.min(18, cellPx * 0.34));
            const fill = isStart
              ? PRINT_PALETTE.pressGreen
              : isEnd
                ? isReached
                  ? PRINT_PALETTE.pressGreen
                  : PRINT_PALETTE.vermilion
                : isReached
                  ? PRINT_PALETTE.cobalt
                  : PRINT_PALETTE.paper;
            const fg =
              isStart || isEnd || isReached ? PRINT_PALETTE.inkOnAccent : PRINT_PALETTE.ink;

            return (
              <g key={wp.number}>
                <circle
                  cx={cx}
                  cy={cy}
                  r={r}
                  fill={fill}
                  stroke={PRINT_PALETTE.ink}
                  strokeWidth="1.8"
                />
                <text
                  x={cx}
                  y={cy + 0.5}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill={fg}
                  fontSize={Math.max(12, Math.round(r * 0.92))}
                  fontWeight={800}
                  fontFamily={PRINT_TYPOGRAPHY.uiFamily}
                >
                  {wp.number}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
      </div>

      {/* Hairline-Ruled Utility Strip (>= 44px touch targets, zero boxy buttons!) */}
      {!isSolvedNow ? (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            width: `${boardW}px`,
            borderBottomWidth: '1px',
            borderBottomStyle: 'solid',
            borderBottomColor: PRINT_PALETTE.paperRule,
          }}
        >
          <button
            type="button"
            disabled={activePath.length <= 1}
            onClick={() => {
              if (stateRef.current.path.length <= 1) return;
              const prev = stateRef.current.path[stateRef.current.path.length - 2];
              const res = advanceMazeZipToCell(stateRef.current, puzzle, prev.row, prev.col, true);
              if (res.changed) {
                onPlayFoley('pencil_tap');
                persistState(res.state);
              }
            }}
            style={{
              minHeight: '44px',
              padding: '0 10px',
              border: 'none',
              backgroundColor: 'transparent',
              color: activePath.length <= 1 ? PRINT_PALETTE.paperRule : PRINT_PALETTE.ink,
              fontFamily: PRINT_TYPOGRAPHY.uiFamily,
              fontSize: '13px',
              fontWeight: 700,
              cursor: activePath.length <= 1 ? 'default' : 'pointer',
            }}
          >
            ← Step Back
          </button>

          <span style={{ fontSize: '12px', fontWeight: 600, color: PRINT_PALETTE.graphite }}>
            Drag backward to erase
          </span>

          <button
            type="button"
            disabled={activePath.length <= 1}
            onClick={() => {
              onPlayFoley('page_flip');
              persistState(createInitialMazeZipState(puzzle));
            }}
            style={{
              minHeight: '44px',
              padding: '0 10px',
              border: 'none',
              backgroundColor: 'transparent',
              color: activePath.length <= 1 ? PRINT_PALETTE.paperRule : PRINT_PALETTE.vermilion,
              fontFamily: PRINT_TYPOGRAPHY.uiFamily,
              fontSize: '13px',
              fontWeight: 700,
              cursor: activePath.length <= 1 ? 'default' : 'pointer',
            }}
          >
            Clear
          </button>
        </div>
      ) : (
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
