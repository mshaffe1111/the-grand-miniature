import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useStaleSolvedSelfHeal } from '../shared/useStaleSolvedSelfHeal';
import {
  PRINT_PALETTE,
  PRINT_TYPOGRAPHY,
  type PuzzlePageProps,
} from '../../contracts';
import {
  applyLanternHint,
  computeLanternProgressPercent,
  createInitialLanternState,
  evaluateLanternGallery,
  getLanternGallerySeedPool,
  getPillarTarget,
  hydrateLanternState,
  isPillarChar,
  LANTERN_GALLERY_WIT,
  redoLanternGallery,
  setLanternTool,
  tapLanternCell,
  undoLanternGallery,
  type LanternGalleryData,
  type LanternGalleryState,
} from './engine';

const LONG_PRESS_MS = 380;

export const LanternGalleryView: React.FC<
  PuzzlePageProps<LanternGalleryData, LanternGalleryState>
> = ({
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
  const seedPool = useMemo(() => getLanternGallerySeedPool(puzzle), [puzzle]);
  const [state, setState] = useState<LanternGalleryState>(() => {
    const idx = Math.min(Math.max(0, savedState?.replayIndex ?? 0), Math.max(0, seedPool.length - 1));
    return hydrateLanternState(seedPool[idx] ?? puzzle, savedState, idx);
  });

  const replayIndex = Math.min(Math.max(0, state.replayIndex ?? 0), Math.max(0, seedPool.length - 1));
  const activePuzzle = seedPool[replayIndex] ?? puzzle;
  const evaluation = useMemo(
    () => evaluateLanternGallery(state, activePuzzle),
    [activePuzzle, state],
  );

  const [hintCellKey, setHintCellKey] = useState<string | null>(null);
  const [noticeText, setNoticeText] = useState<string>('');
  const [stageBox, setStageBox] = useState<{ width: number; height: number }>({
    width: 374,
    height: 540,
  });

  const containerRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;
  const activePuzzleRef = useRef(activePuzzle);

  useStaleSolvedSelfHeal({
    externalSolved,
    isSolvedNow: evaluation.isSolved,
    healKey: `${puzzle.id}:${replayIndex}`,
    getEnvelope: () => ({ ...stateRef.current, replayIndex }),
    getProgressPercent: () =>
      computeLanternProgressPercent(stateRef.current, activePuzzleRef.current),
    onStateChange,
  });
  activePuzzleRef.current = activePuzzle;
  const solvedFiredRef = useRef(evaluation.isSolved);
  const halfwayFiredRef = useRef(false);
  const startedAtRef = useRef(Date.now());
  const prevSavedStateRef = useRef<LanternGalleryState | null | undefined>(savedState);
  const timersRef = useRef<number[]>([]);
  const longPressRef = useRef<{ timer: number | null; triggered: boolean }>({
    timer: null,
    triggered: false,
  });

  const clearTimers = useCallback(() => {
    for (const id of timersRef.current) window.clearTimeout(id);
    timersRef.current = [];
    if (longPressRef.current.timer !== null) {
      window.clearTimeout(longPressRef.current.timer);
      longPressRef.current.timer = null;
    }
  }, []);

  const schedule = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  useEffect(() => () => clearTimers(), [clearTimers]);

  // Measure live stage area via ResizeObserver for crisp 44-50px square cells across all viewports
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const measure = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (w > 0 && h > 0) {
        setStageBox((prev) => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
      }
    };
    measure();
    const t = window.setTimeout(measure, 360);
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (entry && entry.contentRect.width > 0 && entry.contentRect.height > 0) {
          const w = Math.round(entry.contentRect.width);
          const h = Math.round(entry.contentRect.height);
          setStageBox((prev) => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
        } else {
          measure();
        }
      });
      ro.observe(el);
      return () => {
        window.clearTimeout(t);
        ro.disconnect();
      };
    }
    return () => window.clearTimeout(t);
  }, []);

  useEffect(() => {
    clearTimers();
    const idx = Math.min(Math.max(0, savedState?.replayIndex ?? 0), Math.max(0, seedPool.length - 1));
    const targetBoard = seedPool[idx] ?? puzzle;
    const next = hydrateLanternState(targetBoard, savedState, idx);
    setState(next);
    stateRef.current = next;
    activePuzzleRef.current = targetBoard;
    setHintCellKey(null);
    setNoticeText('');
    solvedFiredRef.current = evaluateLanternGallery(next, targetBoard).isSolved;
    halfwayFiredRef.current = false;
    startedAtRef.current = Date.now();
    prevSavedStateRef.current = savedState;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [puzzle.id]);

  // Guard against external Shell Clear Page / Play Again deleting savedState directly
  useEffect(() => {
    const prevSaved = prevSavedStateRef.current;
    prevSavedStateRef.current = savedState;
    const puz = activePuzzleRef.current;
    const hasProgress =
      stateRef.current.undoStack.length > 0 ||
      evaluateLanternGallery(stateRef.current, puz).lanternCount > 0 ||
      stateRef.current.replayIndex > 0 ||
      solvedFiredRef.current;
    if (prevSaved != null && savedState == null && hasProgress) {
      clearTimers();
      solvedFiredRef.current = false;
      halfwayFiredRef.current = false;
      setHintCellKey(null);
      setNoticeText('');
      startedAtRef.current = Date.now();
      const firstBoard = seedPool[0] ?? puzzle;
      const fresh = createInitialLanternState(firstBoard, 0);
      stateRef.current = fresh;
      activePuzzleRef.current = firstBoard;
      setState(fresh);
    }
  }, [clearTimers, puzzle, savedState, seedPool]);

  // Direct-grid optical tapping — zero OS or bottom keyboard needed
  useEffect(() => {
    onKeyboardSpecChange({ kind: 'none' });
  }, [onKeyboardSpecChange]);

  const showNotice = useCallback(
    (msg: string, ms = 2200) => {
      setNoticeText(msg);
      schedule(() => {
        setNoticeText((cur) => (cur === msg ? '' : cur));
      }, ms);
    },
    [schedule],
  );

  const persistState = useCallback(
    (next: LanternGalleryState, boardOverride?: LanternGalleryData) => {
      const targetBoard = boardOverride ?? activePuzzleRef.current;
      stateRef.current = next;
      activePuzzleRef.current = targetBoard;
      setState(next);
      onStateChange(next, computeLanternProgressPercent(next, targetBoard));

      const ev = evaluateLanternGallery(next, targetBoard);
      if (ev.isSolved) {
        setNoticeText('');
        if (!solvedFiredRef.current) {
          solvedFiredRef.current = true;
          onPlayFoley('success_chime');
          onSolved({
            puzzleId: puzzle.id,
            elapsedMs: Date.now() - startedAtRef.current,
            hintsUsed: next.hintsUsed,
            summaryLine: targetBoard.revealToast ?? LANTERN_GALLERY_WIT.winQuip,
          });
        }
      } else {
        solvedFiredRef.current = false;
        if (ev.glarePairs.length > 0) {
          showNotice(LANTERN_GALLERY_WIT.glareWarnQuip, 2400);
        } else if (ev.overlitPillars.length > 0) {
          showNotice(LANTERN_GALLERY_WIT.pillarWarnQuip, 2400);
        } else if (
          !halfwayFiredRef.current &&
          ev.litOpenCells >= Math.ceil(ev.totalOpenCells * 0.55) &&
          ev.darkLeftCount > 0
        ) {
          halfwayFiredRef.current = true;
          showNotice(LANTERN_GALLERY_WIT.halfwayQuip, 2200);
        }
      }
    },
    [onPlayFoley, onSolved, onStateChange, puzzle.id, showNotice],
  );

  // Full multi-step Undo & Redo (even post-solve!)
  useEffect(() => {
    onCapabilitiesChange({
      canUndo: state.undoStack.length > 0,
      canRedo: state.redoStack.length > 0,
      canHint: !evaluation.isSolved,
      isZoomed: false,
    });
  }, [evaluation.isSolved, onCapabilitiesChange, state.redoStack.length, state.undoStack.length]);

  useEffect(() => {
    const boardTag = seedPool.length > 1 ? ` · #${replayIndex + 1}/${seedPool.length}` : '';
    if (evaluation.isSolved) {
      onContextStripChange({
        label: `LANTERN GALLERY${boardTag}`,
        text: activePuzzle.revealToast ?? LANTERN_GALLERY_WIT.winQuip,
        counter: '0 DARK',
      });
    } else if (evaluation.glarePairs.length > 0) {
      onContextStripChange({
        label: `LAMP GLARE${boardTag}`,
        text: LANTERN_GALLERY_WIT.glareWarnQuip,
        counter: `${evaluation.darkLeftCount} DARK`,
      });
    } else if (evaluation.overlitPillars.length > 0) {
      onContextStripChange({
        label: `PILLAR COUNT${boardTag}`,
        text: LANTERN_GALLERY_WIT.pillarWarnQuip,
        counter: `${evaluation.darkLeftCount} DARK`,
      });
    } else {
      onContextStripChange({
        label: `GALLERY${boardTag}`,
        text: 'Tap open tiles to light every hall without lamp glare.',
        counter: `${evaluation.darkLeftCount} DARK`,
      });
    }
  }, [
    activePuzzle.revealToast,
    evaluation.darkLeftCount,
    evaluation.glarePairs.length,
    evaluation.isSolved,
    evaluation.overlitPillars.length,
    onContextStripChange,
    replayIndex,
    seedPool.length,
  ]);

  const handlePlayNextHall = useCallback(() => {
    if (seedPool.length <= 1) return;
    const nextIdx = (replayIndex + 1) % seedPool.length;
    const nextBoard = seedPool[nextIdx] ?? puzzle;
    clearTimers();
    solvedFiredRef.current = false;
    halfwayFiredRef.current = false;
    setHintCellKey(null);
    setNoticeText('');
    startedAtRef.current = Date.now();
    onPlayFoley('page_flip');
    persistState(createInitialLanternState(nextBoard, nextIdx), nextBoard);
  }, [clearTimers, onPlayFoley, persistState, puzzle, replayIndex, seedPool]);

  useEffect(() => {
    registerHandle({
      requestHint() {
        const res = applyLanternHint(stateRef.current, activePuzzleRef.current);
        if (res.action === 'already-solved' || !res.cell) return;
        onPlayFoley('hint_rustle');
        setHintCellKey(`${res.cell.r},${res.cell.c}`);
        schedule(() => setHintCellKey(null), 1100);
        showNotice(
          res.action === 'removed-wrong'
            ? 'Hint: Dimmed one misplaced lantern.'
            : 'Hint: Lit one key Tiffany brass lantern.',
          1800,
        );
        persistState(res.state);
      },
      undo() {
        if (stateRef.current.undoStack.length === 0) return;
        onPlayFoley('ui_click');
        persistState(undoLanternGallery(stateRef.current));
      },
      redo() {
        if (stateRef.current.redoStack.length === 0) return;
        onPlayFoley('ui_click');
        persistState(redoLanternGallery(stateRef.current));
      },
      reset() {
        clearTimers();
        solvedFiredRef.current = false;
        halfwayFiredRef.current = false;
        setHintCellKey(null);
        setNoticeText('');
        startedAtRef.current = Date.now();
        onPlayFoley('page_flip');
        persistState(createInitialLanternState(activePuzzleRef.current, replayIndex), activePuzzleRef.current);
      },
      zoomReset() {
        // Fits natively without zoom
      },
    });
    return () => registerHandle(null);
  }, [clearTimers, onPlayFoley, persistState, registerHandle, replayIndex, schedule, showNotice]);

  const handleCellAction = useCallback(
    (r: number, c: number, forceDarkToggle = false) => {
      const res = tapLanternCell(stateRef.current, activePuzzleRef.current, r, c, {
        forceDarkToggle,
      });
      if (!res.changed) return;

      const nextEval = evaluateLanternGallery(res.state, activePuzzleRef.current);
      if (nextEval.glarePairs.length > 0 && res.nextValue === 'lantern') {
        onPlayFoley('error_thud', { volume: 0.7 });
      } else if (res.nextValue === 'lantern') {
        onPlayFoley('reveal_pop', { pitchRate: 1.08 });
      } else if (res.nextValue === 'mark-dark') {
        onPlayFoley('pencil_tap', { volume: 0.55, pitchRate: 0.96 });
      } else {
        onPlayFoley('ui_click');
      }
      persistState(res.state);
    },
    [onPlayFoley, persistState],
  );

  // Responsive board sizing (44-50px square cells on 390x844, split rail on 844x390 Landscape!)
  const isTight = viewportMode === 'portrait-tight';
  const isLandscape = viewportMode === 'landscape';
  const isDesktop = viewportMode === 'desktop';

  const landscapeRailW = 176;
  const isWidePortraitGrid = !isDesktop && !isLandscape && activePuzzle.cols >= 8;
  const bezelPadPx = isTight || isLandscape || isWidePortraitGrid ? 3 : 6;
  const bezelChromePx = bezelPadPx * 2 + 6;
  const sidePadPx = isWidePortraitGrid ? 2 : 6;
  const availW = isLandscape
    ? stageBox.width - landscapeRailW - 22 - bezelChromePx
    : stageBox.width - sidePadPx * 2 - bezelChromePx;
  const availH = isLandscape
    ? stageBox.height - 12 - bezelChromePx
    : stageBox.height - (isTight ? 90 : 104) - bezelChromePx;

  const computedCell = Math.floor(
    Math.min(availW / Math.max(1, activePuzzle.cols), availH / Math.max(1, activePuzzle.rows)),
  );
  const fallbackCell = isDesktop ? 50 : isLandscape ? 38 : isTight ? 41 : 46;
  const cellPx = Math.max(34, Math.min(isDesktop ? 54 : 50, computedCell > 24 ? computedCell : fallbackCell));
  const boardW = cellPx * activePuzzle.cols;
  const boardH = cellPx * activePuzzle.rows;

  return (
    <div
      ref={containerRef}
      style={{
        display: 'flex',
        flexDirection: isLandscape ? 'row' : 'column',
        alignItems: 'center',
        justifyContent: isLandscape ? 'center' : 'flex-start',
        gap: isLandscape ? '14px' : isTight ? '5px' : '8px',
        width: '100%',
        height: '100%',
        paddingTop: isTight ? '2px' : '4px',
        paddingBottom: isTight ? '4px' : '6px',
        paddingLeft: `${sidePadPx}px`,
        paddingRight: `${sidePadPx}px`,
        boxSizing: 'border-box',
        backgroundColor: PRINT_PALETTE.paper,
        color: PRINT_PALETTE.ink,
        fontFamily: PRINT_TYPOGRAPHY.uiFamily,
        userSelect: 'none',
        overflow: 'hidden',
      }}
    >
      <style>{`
        @keyframes fb-lg-glare {
          0%, 100% { opacity: 0.92; }
          50% { opacity: 0.48; }
        }
      `}</style>

      {/* Sculpted Walnut & Burnished-Brass Gallery Frame */}
      <div
        data-bezel="walnut-brass"
        style={{
          position: 'relative',
          padding: `${bezelPadPx}px`,
          background: 'linear-gradient(155deg, #3D2B1F 0%, #2A1D15 55%, #37261A 100%)',
          borderWidth: '2px',
          borderStyle: 'solid',
          borderColor: '#C9A045',
          boxShadow:
            'inset 0 1px 0 rgba(255, 240, 198, 0.28), 0 0 0 1.5px #735318, 0 8px 20px rgba(28, 27, 25, 0.22)',
          flexShrink: 0,
        }}
      >
        {/* Four miniature brass corner rivets */}
        {(
          [
            { top: '2px', left: '2px' },
            { top: '2px', right: '2px' },
            { bottom: '2px', left: '2px' },
            { bottom: '2px', right: '2px' },
          ] as const
        ).map((pos, idx) => (
          <span
            key={idx}
            aria-hidden="true"
            style={{
              position: 'absolute',
              ...pos,
              width: '4px',
              height: '4px',
              borderRadius: '50%',
              backgroundColor: '#EAD07E',
              boxShadow: '0 0 0 0.8px #5A3E10',
              pointerEvents: 'none',
            }}
          />
        ))}

        <div
          role="grid"
          aria-label={`${activePuzzle.title} lantern gallery grid`}
          style={{
            position: 'relative',
            display: 'grid',
            gridTemplateColumns: `repeat(${activePuzzle.cols}, ${cellPx}px)`,
            gridTemplateRows: `repeat(${activePuzzle.rows}, ${cellPx}px)`,
            width: `${boardW}px`,
            height: `${boardH}px`,
            backgroundColor: '#2A1D15',
            borderWidth: '1px',
            borderStyle: 'solid',
            borderColor: '#9B7426',
            boxSizing: 'content-box',
          }}
        >
          {Array.from({ length: activePuzzle.rows }, (_, r) =>
            Array.from({ length: activePuzzle.cols }, (_, c) => {
              const ch = activePuzzle.grid[r]?.[c];
              const key = `${r},${c}`;

              if (isPillarChar(ch)) {
                const target = getPillarTarget(ch);
                const pEval = target !== null ? evaluation.pillarByKey[key] : null;
                const pColor =
                  pEval?.status === 'satisfied'
                    ? '#F0B841'
                    : pEval?.status === 'over'
                      ? PRINT_PALETTE.vermilion
                      : '#F7F3E9';

                return (
                  <div
                    key={key}
                    role="gridcell"
                    data-cell-kind="pillar"
                    data-pillar-status={pEval?.status ?? 'blind'}
                    aria-label={
                      target !== null
                        ? `Pillar requiring ${target} lanterns, currently ${pEval?.adjacentLanterns ?? 0}`
                        : 'Stone gallery pillar'
                    }
                    style={{
                      width: `${cellPx}px`,
                      height: `${cellPx}px`,
                      boxSizing: 'border-box',
                      backgroundColor: '#1C1B19',
                      borderWidth: '0.5px',
                      borderStyle: 'solid',
                      borderColor: pEval?.status === 'satisfied' ? '#9B7426' : '#35302A',
                      boxShadow:
                        pEval?.status === 'satisfied'
                          ? 'inset 0 0 0 1.5px rgba(240, 184, 65, 0.55)'
                          : 'inset 0 1px 0 rgba(255, 255, 255, 0.12)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {target !== null ? (
                      <span
                        style={{
                          fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                          fontSize: `${Math.max(17, Math.min(23, Math.round(cellPx * 0.48)))}px`,
                          fontWeight: 800,
                          lineHeight: 1,
                          color: pColor,
                          transition: 'color 180ms ease',
                        }}
                      >
                        {target}
                      </span>
                    ) : (
                      /* Etched antique-brass 8-point rosette on unnumbered # piers (Pre-Mortem Guard #2) */
                      <svg
                        width={Math.round(cellPx * 0.52)}
                        height={Math.round(cellPx * 0.52)}
                        viewBox="0 0 24 24"
                        aria-hidden="true"
                      >
                        <circle
                          cx="12"
                          cy="12"
                          r="7.5"
                          fill="none"
                          stroke="#7D6229"
                          strokeWidth="1.2"
                          strokeOpacity={0.75}
                        />
                        <path
                          d="M12 4.5 L12 19.5 M4.5 12 L19.5 12 M6.8 6.8 L17.2 17.2 M17.2 6.8 L6.8 17.2"
                          stroke="#8F6E2E"
                          strokeWidth="1.15"
                          strokeOpacity={0.7}
                          strokeLinecap="round"
                        />
                        <circle cx="12" cy="12" r="2.2" fill="#8F6E2E" fillOpacity={0.8} />
                      </svg>
                    )}
                  </div>
                );
              }

              const mark = state.cells[r][c];
              const isLit = evaluation.litCounts[r][c] > 0;
              const isGlaring = evaluation.glareLanternKeys.has(key);
              const isHinted = hintCellKey === key;

              // Warm Sunburst Gold Tiffany light + subtle diagonal sun-ray hatching for monochrome clarity!
              const bgStyle: React.CSSProperties = isGlaring
                ? {
                    backgroundColor: '#FBE0DC',
                    backgroundImage:
                      'repeating-linear-gradient(-45deg, rgba(194, 59, 43, 0.14) 0px, rgba(194, 59, 43, 0.14) 2px, transparent 2px, transparent 8px)',
                  }
                : isLit
                  ? {
                      backgroundColor: '#FBF0C9',
                      backgroundImage:
                        'repeating-linear-gradient(-45deg, rgba(212, 154, 42, 0.16) 0px, rgba(212, 154, 42, 0.16) 2px, transparent 2px, transparent 8px)',
                    }
                  : {
                      backgroundColor: '#EAE2D0',
                      backgroundImage: 'none',
                    };

              return (
                <button
                  key={key}
                  type="button"
                  role="gridcell"
                  data-cell-kind="open"
                  data-row={r}
                  data-col={c}
                  data-cell-state={mark}
                  data-lit={isLit ? 'true' : 'false'}
                  data-glaring={isGlaring ? 'true' : undefined}
                  aria-label={`Row ${r + 1} Col ${c + 1}, ${
                    mark === 'lantern'
                      ? isGlaring
                        ? 'lantern with glare conflict'
                        : 'Tiffany lantern'
                      : mark === 'mark-dark'
                        ? 'marked dark'
                        : isLit
                          ? 'illuminated floor'
                          : 'dark floor'
                  }`}
                  onPointerDown={() => {
                    longPressRef.current.triggered = false;
                    if (longPressRef.current.timer !== null) {
                      window.clearTimeout(longPressRef.current.timer);
                    }
                    longPressRef.current.timer = window.setTimeout(() => {
                      longPressRef.current.triggered = true;
                      longPressRef.current.timer = null;
                      handleCellAction(r, c, true);
                    }, LONG_PRESS_MS);
                  }}
                  onPointerUp={() => {
                    if (longPressRef.current.timer !== null) {
                      window.clearTimeout(longPressRef.current.timer);
                      longPressRef.current.timer = null;
                    }
                  }}
                  onPointerLeave={() => {
                    if (longPressRef.current.timer !== null) {
                      window.clearTimeout(longPressRef.current.timer);
                      longPressRef.current.timer = null;
                    }
                  }}
                  onClick={() => {
                    if (longPressRef.current.triggered) {
                      longPressRef.current.triggered = false;
                      return;
                    }
                    handleCellAction(r, c, false);
                  }}
                  style={{
                    width: `${cellPx}px`,
                    height: `${cellPx}px`,
                    padding: 0,
                    margin: 0,
                    boxSizing: 'border-box',
                    borderWidth: isHinted ? '2px' : '0.5px',
                    borderStyle: 'solid',
                    borderColor: isHinted
                      ? PRINT_PALETTE.cobalt
                      : isGlaring
                        ? PRINT_PALETTE.vermilion
                        : isLit
                          ? '#D5B66E'
                          : '#C9BEA7',
                    ...bgStyle,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    position: 'relative',
                    transition: 'background-color 180ms ease',
                  }}
                >
                  {mark === 'lantern' && (
                    <svg
                      width={Math.round(cellPx * 0.72)}
                      height={Math.round(cellPx * 0.72)}
                      viewBox="0 0 32 32"
                      aria-hidden="true"
                      style={{
                        animation: isGlaring ? 'fb-lg-glare 700ms ease-in-out infinite' : 'none',
                      }}
                    >
                      {/* Warm Tiffany Skylight Halo */}
                      <circle
                        cx="16"
                        cy="16"
                        r="13.5"
                        fill={isGlaring ? 'rgba(194, 59, 43, 0.24)' : 'rgba(240, 184, 65, 0.34)'}
                      />
                      {/* Octagonal Stained-Glass Tiffany Lantern Body */}
                      <polygon
                        points="16,4.5 24,8.5 27.5,16 24,23.5 16,27.5 8,23.5 4.5,16 8,8.5"
                        fill={isGlaring ? PRINT_PALETTE.vermilion : '#F0B841'}
                        stroke={isGlaring ? '#6E140B' : '#5A3E10'}
                        strokeWidth="1.8"
                      />
                      {/* Inner Filigree Ribs & Luminous Core */}
                      <path
                        d="M16 4.5 L16 27.5 M4.5 16 L27.5 16 M8.5 8.5 L23.5 23.5 M23.5 8.5 L8.5 23.5"
                        stroke={isGlaring ? '#7A1910' : '#735318'}
                        strokeWidth="1"
                        strokeOpacity={0.55}
                      />
                      <circle
                        cx="16"
                        cy="16"
                        r="4.5"
                        fill={isGlaring ? '#FFE2DE' : '#FFF7D6'}
                        stroke={isGlaring ? '#8B1E12' : '#8F5E1E'}
                        strokeWidth="1.2"
                      />
                    </svg>
                  )}

                  {mark === 'mark-dark' && (
                    <span
                      aria-hidden="true"
                      style={{
                        fontFamily: PRINT_TYPOGRAPHY.uiFamily,
                        fontSize: `${Math.max(15, Math.round(cellPx * 0.38))}px`,
                        fontWeight: 700,
                        lineHeight: 1,
                        color: isLit ? '#8F6E2E' : '#6A6154',
                      }}
                    >
                      ×
                    </span>
                  )}
                </button>
              );
            }),
          )}

          {/* Crimson Glare-Beam Sightline Overlay (Instant 0.2s conflict readability!) */}
          {evaluation.glarePairs.length > 0 && (
            <svg
              width={boardW}
              height={boardH}
              viewBox={`0 0 ${boardW} ${boardH}`}
              aria-hidden="true"
              style={{
                position: 'absolute',
                inset: 0,
                pointerEvents: 'none',
                zIndex: 4,
              }}
            >
              {evaluation.glarePairs.map((pair) => {
                const x1 = (pair.a.c + 0.5) * cellPx;
                const y1 = (pair.a.r + 0.5) * cellPx;
                const x2 = (pair.b.c + 0.5) * cellPx;
                const y2 = (pair.b.r + 0.5) * cellPx;
                return (
                  <g key={pair.key} data-glare-beam={pair.key}>
                    <line
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke="#FAF6EC"
                      strokeWidth="5"
                      strokeOpacity={0.75}
                    />
                    <line
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke={PRINT_PALETTE.vermilion}
                      strokeWidth="2.8"
                      strokeDasharray="6 4"
                      style={{ animation: 'fb-lg-glare 700ms ease-in-out infinite' }}
                    />
                  </g>
                );
              })}
            </svg>
          )}
        </div>
      </div>

      {/* Sculpted Brass Control Ribbon (Bottom in Portrait/PC · Right Margin in Landscape!) */}
      <div
        style={{
          width: isLandscape ? `${landscapeRailW}px` : `${boardW + bezelPadPx * 2 + 4}px`,
          maxWidth: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '6px',
          flexShrink: 0,
        }}
      >
        {/* Row 1: Monochrome-Safe DARK LEFT Tally + Single Pill-Free Lamp | Dark × Toggle */}
        <div
          style={{
            width: '100%',
            display: 'flex',
            flexDirection: isLandscape ? 'column' : 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px',
            borderTopWidth: '1.5px',
            borderBottomWidth: '1px',
            borderLeftWidth: '0px',
            borderRightWidth: '0px',
            borderStyle: 'solid',
            borderTopColor: '#C9A045',
            borderBottomColor: '#D6C8AC',
            borderLeftColor: 'transparent',
            borderRightColor: 'transparent',
            paddingTop: '4px',
            paddingBottom: '4px',
          }}
        >
          <div
            data-dark-left={evaluation.darkLeftCount}
            aria-live="polite"
            style={{
              fontFamily: PRINT_TYPOGRAPHY.displayFamily,
              fontSize: '13px',
              fontWeight: 800,
              letterSpacing: '0.05em',
              fontVariantNumeric: 'tabular-nums',
              color:
                evaluation.darkLeftCount === 0
                  ? PRINT_PALETTE.pressGreen
                  : evaluation.glarePairs.length > 0
                    ? PRINT_PALETTE.vermilion
                    : '#5A3E10',
              whiteSpace: 'nowrap',
            }}
          >
            {evaluation.darkLeftCount} DARK LEFT
          </div>

          {!evaluation.isSolved && (
            <div
              role="tablist"
              aria-label="Lantern tap mode"
              style={{ display: 'flex', alignItems: 'center', gap: '4px' }}
            >
              {(
                [
                  { id: 'lantern', label: 'Lamp' },
                  { id: 'mark-dark', label: 'Dark ×' },
                ] as const
              ).map((tab) => {
                const active = state.tool === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    data-lantern-tool={tab.id}
                    onClick={() => {
                      onPlayFoley('ui_click');
                      setState((prev) => {
                        const next = setLanternTool(prev, tab.id);
                        stateRef.current = next;
                        return next;
                      });
                    }}
                    style={{
                      minHeight: '44px',
                      padding: '0 12px',
                      borderTopWidth: '1px',
                      borderLeftWidth: '1px',
                      borderRightWidth: '1px',
                      borderBottomWidth: active ? '2.5px' : '1px',
                      borderStyle: 'solid',
                      borderTopColor: active ? '#C9A045' : '#C9BEA7',
                      borderLeftColor: active ? '#C9A045' : '#C9BEA7',
                      borderRightColor: active ? '#C9A045' : '#C9BEA7',
                      borderBottomColor: active ? '#735318' : '#C9BEA7',
                      backgroundColor: active ? '#EFE4CE' : PRINT_PALETTE.paper,
                      color: active ? '#5A3E10' : PRINT_PALETTE.graphite,
                      fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                      fontSize: '12.5px',
                      fontWeight: 800,
                      letterSpacing: '0.04em',
                      whiteSpace: 'nowrap',
                      cursor: 'pointer',
                    }}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Curator Editorial Quip / Glare Alert */}
        <div
          aria-live="polite"
          data-lantern-notice="true"
          style={{
            minHeight: '20px',
            width: '100%',
            textAlign: 'center',
            fontSize: '12px',
            fontWeight: 700,
            lineHeight: 1.25,
            color:
              evaluation.glarePairs.length > 0 || evaluation.overlitPillars.length > 0
                ? PRINT_PALETTE.vermilion
                : '#5A3E10',
          }}
        >
          {noticeText ||
            (evaluation.isSolved
              ? activePuzzle.revealToast ?? LANTERN_GALLERY_WIT.winQuip
              : `${evaluation.lanternCount} lanterns lit · long-press for ×`)}
        </div>

        {/* Post-Solve Next Hall Switcher (steps across all 4 solver-proven boards!) */}
        {evaluation.isSolved && seedPool.length > 1 && (
          <button
            type="button"
            data-lantern-next="true"
            onClick={handlePlayNextHall}
            style={{
              minHeight: '44px',
              padding: '0 16px',
              borderTopWidth: '1.5px',
              borderBottomWidth: '2.5px',
              borderLeftWidth: '0px',
              borderRightWidth: '0px',
              borderStyle: 'solid',
              borderTopColor: '#C9A045',
              borderBottomColor: '#735318',
              borderLeftColor: 'transparent',
              borderRightColor: 'transparent',
              backgroundColor: '#EFE4CE',
              color: PRINT_PALETTE.ink,
              fontFamily: PRINT_TYPOGRAPHY.displayFamily,
              fontSize: '13px',
              fontWeight: 700,
              whiteSpace: 'nowrap',
              cursor: 'pointer',
            }}
          >
            {replayIndex + 1 < seedPool.length
              ? `Next Board (${replayIndex + 2}/${seedPool.length}) →`
              : `Replay Board (1/${seedPool.length}) →`}
          </button>
        )}
      </div>
    </div>
  );
};
