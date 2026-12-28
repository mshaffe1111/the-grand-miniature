import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PUZZLE_CSS_TOKENS } from '../shared/puzzleThemeVars';
import { useStaleSolvedSelfHeal } from '../shared/useStaleSolvedSelfHeal';
import {
  appendSolvedBoardId,
  formatNextSequentialBoardCta,
  getDifficultyBadgeMeta,
  pickNextSequentialBoardIndex,
  resolveSavedBoardIndex,
  sanitizeBoardTitle,
  withBoardSaveStamp,
} from '../shared/saveHygiene';
import {
  getSolvedBoardIdsForPuzzle,
  notifyBoardSolved,
  publishBoardPoolSummary,
  useBoardSessionBridge,
} from '../shared/boardSessionBridge';
import {
  getCachedLazyClockworkBridges,
  isCampaignPuzzleId,
  loadLazyClockworkBridges,
  useLazyReplayExtras,
} from '../content/lazyReplayLoader';
import {
  PRINT_PALETTE,
  PRINT_TYPOGRAPHY,
  type PuzzlePageProps,
} from '../../contracts';
import {
  applyClockworkDrag,
  applyClockworkHint,
  buildClockworkGraph,
  CLOCKWORK_BRIDGES_WIT,
  computeClockworkProgressPercent,
  createInitialClockworkState,
  cycleClockworkBridge,
  evaluateClockworkBridges,
  findBlockingCrossings,
  getBridgeCount,
  getClockworkBridgesSeedPool,
  hydrateClockworkState,
  makeCorridorKey,
  redoClockworkBridges,
  resolveCardinalDragDirection,
  undoClockworkBridges,
  type CardinalDirection,
  type ClockworkBridgesData,
  type ClockworkBridgesState,
} from './engine';

const GEAR_TEETH_COUNT = 12;

function buildGearPath(cx: number, cy: number, outerR: number, innerR: number): string {
  const pts: string[] = [];
  const step = (Math.PI * 2) / (GEAR_TEETH_COUNT * 2);
  for (let i = 0; i < GEAR_TEETH_COUNT * 2; i++) {
    const angle = i * step - Math.PI / 2;
    const r = i % 2 === 0 ? outerR : innerR;
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;
    pts.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(2)} ${y.toFixed(2)}`);
  }
  pts.push('Z');
  return pts.join(' ');
}

const VOL4_VIADUCT_WIT = {
  startQuip: 'Thirteen alpine viaduct piers wait—brace the railway spans.',
  halfwayQuip: 'Half the viaduct is braced—mind those crossing tracks.',
  crossingWarnQuip: 'Viaduct spans cannot cross—reroute around the main track.',
  islandSplitQuip: 'Every pier count matches, yet two railway spans sit split apart.',
  winQuip: 'All alpine viaduct piers braced solid—full steam across the gorge!',
};

function getClockworkBoardWit(boardId: string) {
  return boardId.startsWith('v4-') ? VOL4_VIADUCT_WIT : CLOCKWORK_BRIDGES_WIT;
}

/** [P1-MAJOR-VOL04-WORLD-COPY-BLEED] & Round 44 P2: Scrub Vol. 1 watchmaker/gear/arcade titles on bonus boards played inside Vol. 4 or Vol. 5! */
function formatBridgesTitleForVol(title: string, isVol4: boolean, isVol5 = false): string {
  if (!isVol4 && !isVol5) return title;
  if (isVol5) {
    return title.replace(
      /\b(Escapement|Clockwork|Horology|Watchmaker|Detent|Sprocket|Gear|Gallery|Vault|Tower|Wing)\b/gi,
      'Sky-Walk',
    );
  }
  return title
    .replace(/\b(East Cloister|West Wing|Cloister|Gallery|Rotunda|Tower|Vault|Wing)\b/gi, 'Alpine Viaduct')
    .replace(/\b(Escapement|Clockwork|Horology|Watchmaker|Detent|Sprocket|Gear)\b/gi, 'Viaduct');
}

function formatBridgesSolvedToast(board: ClockworkBridgesData, isVol4: boolean): string {
  if (!isVol4) return board.revealToast ?? CLOCKWORK_BRIDGES_WIT.winQuip;
  if (board.id.startsWith('v4-')) return board.revealToast ?? VOL4_VIADUCT_WIT.winQuip;
  const raw = board.revealToast ?? VOL4_VIADUCT_WIT.winQuip;
  if (/pocket[- ]watch|watchmaker|horolog|clockwork/i.test(raw)) {
    return VOL4_VIADUCT_WIT.winQuip;
  }
  return raw
    .replace(/\bgears\b/gi, 'piers')
    .replace(/\bgear\b/gi, 'pier')
    .replace(/\bstruts\b/gi, 'spans')
    .replace(/\bstrut\b/gi, 'span')
    .replace(/\bescapement\b/gi, 'viaduct');
}

export const ClockworkBridgesView: React.FC<
  PuzzlePageProps<ClockworkBridgesData, ClockworkBridgesState>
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
  const baseSeedPool = useMemo(() => getClockworkBridgesSeedPool(puzzle), [puzzle]);
  const { extras: pack11Boards, loading: lazyLoading } = useLazyReplayExtras(
    isCampaignPuzzleId(puzzle.id),
    () => getCachedLazyClockworkBridges(),
    () => loadLazyClockworkBridges(),
    `cb-lazy:${puzzle.id}`,
  );
  const seedPool = useMemo(() => {
    if (pack11Boards.length === 0) return baseSeedPool;
    const seen = new Set(baseSeedPool.map((b) => b.id));
    return [...baseSeedPool, ...pack11Boards.filter((b) => !seen.has(b.id))];
  }, [baseSeedPool, pack11Boards]);
  const [state, setState] = useState<ClockworkBridgesState>(() => {
    const idx = resolveSavedBoardIndex(seedPool, savedState);
    return hydrateClockworkState(seedPool[idx] ?? puzzle, savedState, idx);
  });
  const deepCbHydratedForRef = useRef<string | null>(null);
  useEffect(() => {
    if (lazyLoading || deepCbHydratedForRef.current === puzzle.id) return;
    deepCbHydratedForRef.current = puzzle.id;
    const savedIdx = resolveSavedBoardIndex(seedPool, savedState);
    if (savedIdx >= baseSeedPool.length && savedIdx < seedPool.length) {
      const targetBoard = seedPool[savedIdx] ?? puzzle;
      const next = hydrateClockworkState(targetBoard, savedState, savedIdx);
      setState(next);
      stateRef.current = next;
      activePuzzleRef.current = targetBoard;
      graphRef.current = buildClockworkGraph(targetBoard);
      solvedFiredRef.current = evaluateClockworkBridges(next, targetBoard).isSolved;
    }
  }, [baseSeedPool.length, lazyLoading, puzzle, savedState, seedPool]);

  const replayIndex = Math.min(Math.max(0, state.replayIndex ?? 0), Math.max(0, seedPool.length - 1));
  const activePuzzle = seedPool[replayIndex] ?? puzzle;
  const graph = useMemo(() => buildClockworkGraph(activePuzzle), [activePuzzle]);
  const evaluation = useMemo(
    () => evaluateClockworkBridges(state, activePuzzle, graph),
    [activePuzzle, graph, state],
  );

  const [selectedIslandId, setSelectedIslandId] = useState<number | null>(null);
  const selectedIslandIdRef = useRef<number | null>(selectedIslandId);
  selectedIslandIdRef.current = selectedIslandId;
  const [dragPreview, setDragPreview] = useState<{
    fromId: number;
    direction: CardinalDirection;
    corridorKey: string;
    blocked: boolean;
  } | null>(null);
  const [blockedFlashKeys, setBlockedFlashKeys] = useState<string[]>([]);
  const [hintPulseKey, setHintPulseKey] = useState<string | null>(null);
  const [noticeText, setNoticeText] = useState<string>('');
  const [stageBox, setStageBox] = useState<{ width: number; height: number }>({
    width: 374,
    height: 540,
  });

  const containerRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;
  const activePuzzleRef = useRef(activePuzzle);
  activePuzzleRef.current = activePuzzle;
  const graphRef = useRef(graph);

  useStaleSolvedSelfHeal({
    externalSolved,
    isSolvedNow: evaluation.isSolved,
    healKey: `${puzzle.id}:${replayIndex}`,
    getEnvelope: () => withBoardSaveStamp({ ...stateRef.current, replayIndex }, activePuzzleRef.current.id),
    getProgressPercent: () =>
      computeClockworkProgressPercent(
        { ...stateRef.current, replayIndex },
        activePuzzleRef.current,
        graphRef.current,
      ),
    onStateChange,
    paused: lazyLoading && (savedState?.replayIndex ?? 0) >= baseSeedPool.length,
  });
  graphRef.current = graph;
  const solvedFiredRef = useRef(evaluation.isSolved);
  const halfwayFiredRef = useRef(false);
  const startedAtRef = useRef(Date.now());
  const prevSavedStateRef = useRef<ClockworkBridgesState | null | undefined>(savedState);
  const timersRef = useRef<number[]>([]);

  const dragRef = useRef<{
    active: boolean;
    pointerId: number | null;
    fromId: number;
    startX: number;
    startY: number;
    direction: CardinalDirection | null;
    moved: boolean;
  }>({
    active: false,
    pointerId: null,
    fromId: -1,
    startX: 0,
    startY: 0,
    direction: null,
    moved: false,
  });

  const clearTimers = useCallback(() => {
    for (const id of timersRef.current) window.clearTimeout(id);
    timersRef.current = [];
  }, []);

  const schedule = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  useEffect(() => () => clearTimers(), [clearTimers]);

  // Measure untransformed stage size via ResizeObserver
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

  const hydratedPuzzleIdRef = useRef<string>(puzzle.id);
  useEffect(() => {
    if (hydratedPuzzleIdRef.current === puzzle.id) return;
    hydratedPuzzleIdRef.current = puzzle.id;
    clearTimers();
    const idx = resolveSavedBoardIndex(seedPool, savedState);
    const targetBoard = seedPool[idx] ?? puzzle;
    const next = hydrateClockworkState(targetBoard, savedState, idx);
    setState(next);
    stateRef.current = next;
    activePuzzleRef.current = targetBoard;
    setSelectedIslandId(null);
    setDragPreview(null);
    setBlockedFlashKeys([]);
    setHintPulseKey(null);
    setNoticeText('');
    solvedFiredRef.current = evaluateClockworkBridges(next, targetBoard).isSolved;
    halfwayFiredRef.current = false;
    startedAtRef.current = Date.now();
    prevSavedStateRef.current = savedState;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [puzzle.id]);

  // Guard against external Shell Clear Page / Play Again deleting savedState directly
  useEffect(() => {
    const prevSaved = prevSavedStateRef.current;
    prevSavedStateRef.current = savedState;
    const hasProgress =
      Object.keys(stateRef.current.bridges).length > 0 ||
      stateRef.current.undoStack.length > 0 ||
      stateRef.current.replayIndex > 0 ||
      solvedFiredRef.current;
    if (prevSaved != null && savedState == null && hasProgress) {
      clearTimers();
      solvedFiredRef.current = false;
      halfwayFiredRef.current = false;
      setSelectedIslandId(null);
      setDragPreview(null);
      setBlockedFlashKeys([]);
      setHintPulseKey(null);
      setNoticeText('');
      startedAtRef.current = Date.now();
      const curIdx = Math.min(Math.max(0, stateRef.current.replayIndex ?? 0), Math.max(0, seedPool.length - 1));
      const curBoard = seedPool[curIdx] ?? activePuzzleRef.current ?? puzzle;
      const fresh = createInitialClockworkState(curIdx);
      stateRef.current = fresh;
      activePuzzleRef.current = curBoard;
      graphRef.current = buildClockworkGraph(curBoard);
      setState(fresh);
    }
  }, [clearTimers, puzzle, savedState, seedPool]);

  // Direct-grid manipulation — zero OS or bottom keyboard needed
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
    (next: ClockworkBridgesState, boardOverride?: ClockworkBridgesData) => {
      const targetBoard = boardOverride ?? activePuzzleRef.current;
      const targetGraph = buildClockworkGraph(targetBoard);
      const ev = evaluateClockworkBridges(next, targetBoard, targetGraph);
      const envelope: ClockworkBridgesState = {
        ...next,
        replayIndex: typeof next.replayIndex === 'number' ? next.replayIndex : (stateRef.current.replayIndex ?? 0),
        ...(ev.isSolved
          ? { solvedBoardIds: appendSolvedBoardId(next.solvedBoardIds, targetBoard.id) }
          : next.solvedBoardIds?.length
            ? { solvedBoardIds: next.solvedBoardIds }
            : {}),
      };
      stateRef.current = envelope;
      activePuzzleRef.current = targetBoard;
      graphRef.current = targetGraph;
      setState(envelope);
      onStateChange(
        withBoardSaveStamp(envelope, targetBoard.id),
        computeClockworkProgressPercent(envelope, targetBoard, targetGraph),
      );

      const targetWit = getClockworkBoardWit(targetBoard.id);
      if (ev.isSolved) {
        setSelectedIslandId(null);
        setNoticeText('');
        if (!solvedFiredRef.current) {
          solvedFiredRef.current = true;
          onPlayFoley('success_chime');
          notifyBoardSolved(onSolved, {
            puzzleId: puzzle.id,
            boardId: targetBoard.id,
            difficulty: targetBoard.difficulty,
            elapsedMs: Date.now() - startedAtRef.current,
            hintsUsed: envelope.hintsUsed,
            summaryLine: formatBridgesSolvedToast(targetBoard, puzzle.id.startsWith('v4-') || targetBoard.id.startsWith('v4-')),
          });
        }
      } else {
        solvedFiredRef.current = false;
        if (ev.isDisconnectedWarning) {
          showNotice(targetWit.islandSplitQuip, 2800);
        } else if (
          !halfwayFiredRef.current &&
          ev.satisfiedCount >= Math.ceil(ev.totalIslands / 2) &&
          ev.overfilledIds.length === 0
        ) {
          halfwayFiredRef.current = true;
          showNotice(targetWit.halfwayQuip, 2200);
        }
      }
    },
    [onPlayFoley, onSolved, onStateChange, puzzle.id, showNotice],
  );

  // Full multi-step Undo/Redo (even post-solve!)
  useEffect(() => {
    onCapabilitiesChange({
      canUndo: state.undoStack.length > 0,
      canRedo: state.redoStack.length > 0,
      canHint: !evaluation.isSolved,
      isZoomed: false,
    });
  }, [evaluation.isSolved, onCapabilitiesChange, state.redoStack.length, state.undoStack.length]);

  const isVol4Viaduct = puzzle.id.startsWith('v4-') || activePuzzle.id.startsWith('v4-');
  const activeWit = getClockworkBoardWit(isVol4Viaduct ? 'v4-viaduct' : activePuzzle.id);

  useEffect(() => {
    const boardTag = '';
    if (evaluation.isSolved) {
      onContextStripChange({
        label: isVol4Viaduct ? `VIADUCT BRIDGES${boardTag}` : `CLOCKWORK BRIDGES${boardTag}`,
        text: isVol4Viaduct
          ? 'All alpine viaduct piers braced solid!'
          : 'One unified brass web — all hubs linked!',
        counter: `${evaluation.satisfiedCount}/${evaluation.totalIslands}`,
      });
    } else if (evaluation.isDisconnectedWarning) {
      onContextStripChange({
        label: isVol4Viaduct ? `SPLIT SPANS${boardTag}` : `SPLIT CLUSTERS${boardTag}`,
        text: activeWit.islandSplitQuip,
        counter: `${evaluation.components.length} GROUPS`,
      });
    } else if (evaluation.overfilledIds.length > 0) {
      onContextStripChange({
        label: isVol4Viaduct ? `OVERLOADED PIER${boardTag}` : `TOO MANY SPOKES${boardTag}`,
        text: isVol4Viaduct
          ? 'One viaduct pier has extra spans—tap a span to clear it.'
          : 'One brass gear has extra struts—tap a strut to clear it.',
        counter: `${evaluation.satisfiedCount}/${evaluation.totalIslands}`,
      });
    } else {
      onContextStripChange({
        label: isVol4Viaduct ? `VIADUCT${boardTag}` : `GEARS${boardTag}`,
        text: isVol4Viaduct
          ? 'Drag between railway piers (or tap spans) to brace the viaduct.'
          : 'Drag between brass gears (or tap tracks) to link all hubs.',
        counter: `${evaluation.satisfiedCount}/${evaluation.totalIslands}`,
      });
    }
  }, [
    activePuzzle.revealToast,
    activeWit.islandSplitQuip,
    activeWit.winQuip,
    evaluation.components.length,
    evaluation.isDisconnectedWarning,
    evaluation.isSolved,
    evaluation.overfilledIds.length,
    evaluation.satisfiedCount,
    evaluation.totalIslands,
    isVol4Viaduct,
    onContextStripChange,
    replayIndex,
    seedPool.length,
  ]);

  const handleJumpToBoard = useCallback(
    (targetIdx: number) => {
      if (seedPool.length === 0) return;
      const clampedIdx = Math.min(Math.max(0, targetIdx), seedPool.length - 1);
      const curBoard = activePuzzleRef.current;
      const curSolved = evaluateClockworkBridges(stateRef.current, curBoard, graphRef.current).isSolved;
      const solvedIds = curSolved
        ? appendSolvedBoardId(stateRef.current.solvedBoardIds, curBoard.id)
        : stateRef.current.solvedBoardIds ?? [];
      const nextBoard = seedPool[clampedIdx] ?? puzzle;
      clearTimers();
      solvedFiredRef.current = false;
      halfwayFiredRef.current = false;
      setSelectedIslandId(null);
      setDragPreview(null);
      setBlockedFlashKeys([]);
      setHintPulseKey(null);
      setNoticeText('');
      startedAtRef.current = Date.now();
      onPlayFoley('page_flip');
      persistState(
        { ...createInitialClockworkState(clampedIdx), solvedBoardIds: solvedIds },
        nextBoard,
      );
      publishBoardPoolSummary(puzzle.id, {
        currentIndex: clampedIdx,
        total: seedPool.length,
        items: seedPool.map((b, idx) => ({
          index: idx,
          id: b.id,
          title: sanitizeBoardTitle(b.title) || `Bridges #${idx + 1}`,
          difficulty: b.difficulty,
          solved: solvedIds.includes(b.id),
        })),
      });
    },
    [clearTimers, onPlayFoley, persistState, puzzle, seedPool],
  );

  const handlePlayNextBoard = useCallback(() => {
    if (seedPool.length <= 1) return;
    const curIdx = Math.min(Math.max(0, stateRef.current.replayIndex ?? 0), seedPool.length - 1);
    const curBoard = activePuzzleRef.current;
    const curSolved = evaluateClockworkBridges(stateRef.current, curBoard, graphRef.current).isSolved;
    const mergedSolved = new Set<string>([
      ...(stateRef.current.solvedBoardIds ?? []),
      ...getSolvedBoardIdsForPuzzle(puzzle.id),
    ]);
    if (curSolved) mergedSolved.add(curBoard.id);
    const nextIdx = pickNextSequentialBoardIndex(seedPool, curIdx, Array.from(mergedSolved));
    handleJumpToBoard(nextIdx);
  }, [handleJumpToBoard, puzzle.id, seedPool]);

  const mergedSolvedIds = useMemo(() => {
    const solvedSet = new Set<string>([
      ...(state.solvedBoardIds ?? []),
      ...getSolvedBoardIdsForPuzzle(puzzle.id),
    ]);
    if (evaluation.isSolved) solvedSet.add(activePuzzle.id);
    return Array.from(solvedSet);
  }, [activePuzzle.id, evaluation.isSolved, puzzle.id, state.solvedBoardIds]);

  const nextSequentialIdx = useMemo(
    () => pickNextSequentialBoardIndex(seedPool, replayIndex, mergedSolvedIds),
    [mergedSolvedIds, replayIndex, seedPool],
  );

  const cbSummaryItems = useMemo(() => {
    const solvedSet = new Set(mergedSolvedIds);
    return seedPool.map((b, idx) => ({
      index: idx,
      id: b.id,
      title: sanitizeBoardTitle(b.title) || `Bridges #${idx + 1}`,
      difficulty: b.difficulty,
      solved: solvedSet.has(b.id),
    }));
  }, [mergedSolvedIds, seedPool]);

  useBoardSessionBridge({
    puzzleId: puzzle.id,
    currentIndex: replayIndex,
    nextIndex: nextSequentialIdx,
    items: cbSummaryItems,
    isCurrentSolved: evaluation.isSolved,
    lazyLoading,
    onJumpToBoard: handleJumpToBoard,
  });

  useEffect(() => {
    registerHandle({
      requestHint() {
        const res = applyClockworkHint(stateRef.current, activePuzzleRef.current, graphRef.current);
        if (res.action === 'already-solved' || !res.corridorKey) return;
        onPlayFoley('hint_rustle');
        setHintPulseKey(res.corridorKey);
        schedule(() => setHintPulseKey(null), 1100);
        const isV4 = activePuzzleRef.current.id.startsWith('v4-');
        showNotice(
          res.action === 'fixed-wrong'
            ? isV4
              ? 'Hint: Cleared one misplaced viaduct span.'
              : 'Hint: Cleared one misplaced brass strut.'
            : isV4
              ? 'Hint: Locked one forced viaduct span.'
              : 'Hint: Locked one forced brass strut.',
          1800,
        );
        persistState(res.state);
      },
      undo() {
        if (stateRef.current.undoStack.length === 0) return;
        onPlayFoley('ui_click');
        persistState(undoClockworkBridges(stateRef.current));
      },
      redo() {
        if (stateRef.current.redoStack.length === 0) return;
        onPlayFoley('ui_click');
        persistState(redoClockworkBridges(stateRef.current));
      },
      reset() {
        clearTimers();
        solvedFiredRef.current = false;
        halfwayFiredRef.current = false;
        setSelectedIslandId(null);
        setDragPreview(null);
        setBlockedFlashKeys([]);
        setHintPulseKey(null);
        setNoticeText('');
        startedAtRef.current = Date.now();
        onPlayFoley('page_flip');
        persistState(createInitialClockworkState(replayIndex), activePuzzleRef.current);
      },
      zoomReset() {
        // Fits natively without zoom
      },
    });
    return () => registerHandle(null);
  }, [clearTimers, onPlayFoley, persistState, registerHandle, replayIndex, schedule, showNotice]);

  const handleCycleResult = useCallback(
    (res: ReturnType<typeof cycleClockworkBridge>) => {
      if (res.outcome.kind === 'blocked-crossing') {
        onPlayFoley('error_thud', { volume: 0.72 });
        setBlockedFlashKeys([res.outcome.corridorKey, ...res.outcome.blockingKeys]);
        schedule(() => setBlockedFlashKeys([]), 680);
        showNotice(getClockworkBoardWit(activePuzzleRef.current.id).crossingWarnQuip, 2300);
        return;
      }
      if (res.outcome.kind === 'updated') {
        if (res.outcome.nextCount > 0) {
          onPlayFoley('brass_wire_snap', {
            volume: 0.78,
            pitchRate: res.outcome.nextCount === 2 ? 1.16 : 1.0,
          });
        } else {
          onPlayFoley('ui_click', { volume: 0.65, pitchRate: 0.88 });
        }
        persistState(res.state);
      }
    },
    [onPlayFoley, persistState, schedule, showNotice],
  );

  // Desktop keyboard play: Arrow keys hop islands; Shift+Arrow or WASD cycles orthogonal bridge struts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || solvedFiredRef.current) return;
      const puz = activePuzzleRef.current;
      const graph = graphRef.current;
      if (!puz.islands.length) return;

      if (e.key === 'Escape') {
        if (selectedIslandIdRef.current !== null) {
          e.preventDefault();
          setSelectedIslandId(null);
        }
        return;
      }

      const lower = e.key.toLowerCase();
      let dr = 0;
      let dc = 0;
      let cycleMode = e.shiftKey;
      if (e.key === 'ArrowUp' || lower === 'w') {
        dr = -1;
        if (lower === 'w') cycleMode = true;
      } else if (e.key === 'ArrowDown' || lower === 's') {
        dr = 1;
        if (lower === 's') cycleMode = true;
      } else if (e.key === 'ArrowLeft' || lower === 'a') {
        dc = -1;
        if (lower === 'a') cycleMode = true;
      } else if (e.key === 'ArrowRight' || lower === 'd') {
        dc = 1;
        if (lower === 'd') cycleMode = true;
      } else {
        return;
      }

      e.preventDefault();
      const curId = selectedIslandIdRef.current;
      if (curId === null) {
        onPlayFoley('ui_click');
        setSelectedIslandId(puz.islands[0].id);
        return;
      }
      const curIsl = puz.islands.find((isl) => isl.id === curId) ?? puz.islands[0];
      // Find direct orthogonal corridor neighbor in requested direction
      let orthoNeighborId: number | null = null;
      let orthoCorridorKey: string | null = null;
      for (const cor of graph.corridors) {
        const otherId = cor.from === curIsl.id ? cor.to : cor.to === curIsl.id ? cor.from : -1;
        if (otherId < 0) continue;
        const other = puz.islands.find((isl) => isl.id === otherId);
        if (!other) continue;
        const sdr = Math.sign(other.r - curIsl.r);
        const sdc = Math.sign(other.c - curIsl.c);
        if (sdr === dr && sdc === dc) {
          orthoNeighborId = other.id;
          orthoCorridorKey = cor.key;
          break;
        }
      }

      if (cycleMode) {
        if (orthoCorridorKey !== null) {
          const res = cycleClockworkBridge(stateRef.current, puz, orthoCorridorKey, graph);
          handleCycleResult(res);
        }
        return;
      }

      if (orthoNeighborId !== null) {
        onPlayFoley('ui_click');
        setSelectedIslandId(orthoNeighborId);
        return;
      }

      // Fallback: jump to nearest island in the requested directional half-plane
      let bestId: number | null = null;
      let bestScore = Number.POSITIVE_INFINITY;
      for (const cand of puz.islands) {
        if (cand.id === curIsl.id) continue;
        const dRow = cand.r - curIsl.r;
        const dCol = cand.c - curIsl.c;
        const primary = dr !== 0 ? dRow * dr : dCol * dc;
        if (primary <= 0) continue;
        const cross = dr !== 0 ? Math.abs(dCol) : Math.abs(dRow);
        const score = primary * 10 + cross * 16;
        if (score < bestScore) {
          bestScore = score;
          bestId = cand.id;
        }
      }
      if (bestId !== null) {
        onPlayFoley('ui_click');
        setSelectedIslandId(bestId);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleCycleResult, onPlayFoley]);

  // Responsive board sizing (Portrait FIRST -> Landscape -> PC)
  const isTight = viewportMode === 'portrait-tight';
  const isLandscape = viewportMode === 'landscape';
  const isDesktop = viewportMode === 'desktop';

  const landscapeRailW = 172;
  const isSolvedWithNext = evaluation.isSolved && seedPool.length > 1;
  const bezelPadPx = isTight || isLandscape ? 4 : 6;
  const bezelChromePx = bezelPadPx * 2 + 8;
  const availW = isLandscape ? stageBox.width - landscapeRailW - 22 - bezelChromePx : stageBox.width - 12 - bezelChromePx;
  const portraitReservePx = isSolvedWithNext ? (isTight ? 98 : 116) : (isTight ? 62 : 76);
  const availH = isLandscape ? stageBox.height - 12 - bezelChromePx : stageBox.height - portraitReservePx - bezelChromePx;

  const computedPitch = Math.floor(Math.min(availW / Math.max(1, activePuzzle.cols), availH / Math.max(1, activePuzzle.rows)));
  const minPitch = isTight || isLandscape ? 28 : 34;
  const fallbackPitch = isDesktop ? 52 : isLandscape ? 34 : isTight ? (isSolvedWithNext ? 34 : 40) : 45;
  const cellPitch = Math.max(minPitch, Math.min(isDesktop ? 56 : 52, computedPitch > 22 ? computedPitch : fallbackPitch));

  const boardW = cellPitch * activePuzzle.cols;
  const boardH = cellPitch * activePuzzle.rows;
  const hubOuterR = Math.max(14, Math.min(22, Math.floor(cellPitch * 0.44)));
  const hubInnerR = Math.round(hubOuterR * 0.84);
  const dragThresholdPx = Math.max(11, cellPitch * 0.3);

  const hubCenter = (r: number, c: number) => ({
    x: (c + 0.5) * cellPitch,
    y: (r + 0.5) * cellPitch,
  });

  const handleIslandPointerDown = (e: React.PointerEvent<SVGGElement>, islandId: number) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // jsdom does not implement setPointerCapture
    }
    dragRef.current = {
      active: true,
      pointerId: e.pointerId,
      fromId: islandId,
      startX: e.clientX,
      startY: e.clientY,
      direction: null,
      moved: false,
    };
    setDragPreview(null);
  };

  const handleIslandPointerMove = (e: React.PointerEvent<SVGGElement>) => {
    const d = dragRef.current;
    if (!d.active || d.pointerId !== e.pointerId) return;
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    if (Math.hypot(dx, dy) > 8) d.moved = true;

    const dir = resolveCardinalDragDirection(dx, dy, dragThresholdPx);
    d.direction = dir;
    if (!dir) {
      setDragPreview(null);
      return;
    }
    const cor = graphRef.current.neighborsByIsland.get(d.fromId)?.[dir];
    if (!cor) {
      setDragPreview(null);
      return;
    }
    const blocked =
      getBridgeCount(stateRef.current.bridges, cor.key) === 0 &&
      findBlockingCrossings(cor.key, stateRef.current.bridges, graphRef.current).length > 0;
    setDragPreview({ fromId: d.fromId, direction: dir, corridorKey: cor.key, blocked });
  };

  const handleIslandPointerUp = (e: React.PointerEvent<SVGGElement>, cancelled: boolean) => {
    const d = dragRef.current;
    if (!d.active || d.pointerId !== e.pointerId) return;
    d.active = false;
    d.pointerId = null;
    setDragPreview(null);

    if (cancelled) return;

    if (d.direction) {
      setSelectedIslandId(null);
      const res = applyClockworkDrag(
        stateRef.current,
        activePuzzleRef.current,
        d.fromId,
        d.direction,
        graphRef.current,
      );
      handleCycleResult(res);
      return;
    }

    // Clean single tap on a gear-hub: tap-A -> tap-B accessibility fallback!
    if (!d.moved) {
      if (selectedIslandId === null) {
        setSelectedIslandId(d.fromId);
        onPlayFoley('ui_click');
      } else if (selectedIslandId === d.fromId) {
        setSelectedIslandId(null);
      } else {
        const key = makeCorridorKey(selectedIslandId, d.fromId);
        if (graphRef.current.corridorByKey.has(key)) {
          setSelectedIslandId(null);
          handleCycleResult(
            cycleClockworkBridge(stateRef.current, activePuzzleRef.current, key, graphRef.current),
          );
        } else {
          setSelectedIslandId(d.fromId);
          onPlayFoley('ui_click');
        }
      }
    }
  };

  const handleCorridorTap = (corridorKey: string) => {
    setSelectedIslandId(null);
    handleCycleResult(
      cycleClockworkBridge(stateRef.current, activePuzzleRef.current, corridorKey, graphRef.current),
    );
  };

  const activeBridgeTotal = Object.values(state.bridges).reduce((acc, v) => acc + v, 0);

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
        paddingLeft: '6px',
        paddingRight: '6px',
        boxSizing: 'border-box',
        backgroundColor: PUZZLE_CSS_TOKENS.paper,
        color: PUZZLE_CSS_TOKENS.ink,
        fontFamily: PRINT_TYPOGRAPHY.uiFamily,
        userSelect: 'none',
        overflow: 'hidden',
      }}
    >
      {/* Sculpted Walnut & Burnished-Brass Drafting Tray Bezel */}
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
          style={{
            position: 'relative',
            width: `${boardW}px`,
            height: `${boardH}px`,
            backgroundColor: '#F7F3E9',
            borderWidth: '1px',
            borderStyle: 'solid',
            borderColor: '#9B7426',
            boxShadow: 'inset 0 2px 6px rgba(28, 27, 25, 0.08)',
            touchAction: 'none',
          }}
        >
          <svg
            width={boardW}
            height={boardH}
            viewBox={`0 0 ${boardW} ${boardH}`}
            role="application"
            aria-label={
              isVol4Viaduct
                ? `${formatBridgesTitleForVol(activePuzzle.title, true)} alpine viaduct bridge grid`
                : `${activePuzzle.title} clockwork bridge grid`
            }
            style={{ display: 'block', touchAction: 'none', overflow: 'visible' }}
          >
            {/* Subtle Architectural Drafting Hairline Grid */}
            {Array.from({ length: activePuzzle.rows }, (_, r) => {
              const y = (r + 0.5) * cellPitch;
              return (
                <line
                  key={`hr-${r}`}
                  x1={cellPitch * 0.5}
                  y1={y}
                  x2={boardW - cellPitch * 0.5}
                  y2={y}
                  stroke="#DDD3BE"
                  strokeWidth="1"
                  strokeDasharray="2 4"
                />
              );
            })}
            {Array.from({ length: activePuzzle.cols }, (_, c) => {
              const x = (c + 0.5) * cellPitch;
              return (
                <line
                  key={`vc-${c}`}
                  x1={x}
                  y1={cellPitch * 0.5}
                  x2={x}
                  y2={boardH - cellPitch * 0.5}
                  stroke="#DDD3BE"
                  strokeWidth="1"
                  strokeDasharray="2 4"
                />
              );
            })}

            {/* Interactive Tap-Corridor Tracks & Rendered Brass Struts (0 / 1 / 2) */}
            {graph.corridors.map((cor) => {
              const p1 = hubCenter(cor.r1, cor.c1);
              const p2 = hubCenter(cor.r2, cor.c2);
              const count = getBridgeCount(state.bridges, cor.key);
              const isFlashing = blockedFlashKeys.includes(cor.key);
              const isHinted = hintPulseKey === cor.key;
              const isPreview = dragPreview?.corridorKey === cor.key;
              const perpX = cor.orientation === 'horizontal' ? 0 : 3.6;
              const perpY = cor.orientation === 'horizontal' ? 3.6 : 0;

              return (
                <g key={cor.key} data-corridor={cor.key} data-bridge-count={count}>
                  {/* Generous invisible corridor tap target (Tap-Corridor one-handed fallback!) */}
                  <line
                    x1={p1.x}
                    y1={p1.y}
                    x2={p2.x}
                    y2={p2.y}
                    stroke="transparent"
                    strokeWidth={Math.max(24, Math.round(cellPitch * 0.56))}
                    style={{ cursor: 'pointer' }}
                    onClick={() => handleCorridorTap(cor.key)}
                  />

                  {/* Live Drag Ghost Preview Rod */}
                  {isPreview && (
                    <line
                      x1={p1.x}
                      y1={p1.y}
                      x2={p2.x}
                      y2={p2.y}
                      stroke={dragPreview.blocked ? PRINT_PALETTE.vermilion : '#C9A045'}
                      strokeWidth="5"
                      strokeDasharray="7 5"
                      strokeOpacity={0.85}
                      pointerEvents="none"
                    />
                  )}

                  {/* Single Brass Strut: centered 3.5px Burnished Brass with specular gold core */}
                  {count === 1 && (
                    <g pointerEvents="none">
                      <line
                        x1={p1.x}
                        y1={p1.y}
                        x2={p2.x}
                        y2={p2.y}
                        stroke={isFlashing ? PRINT_PALETTE.vermilion : isHinted ? '#266541' : '#8F5E1E'}
                        strokeWidth="4.2"
                        strokeLinecap="round"
                      />
                      <line
                        x1={p1.x}
                        y1={p1.y}
                        x2={p2.x}
                        y2={p2.y}
                        stroke={isFlashing ? '#FAD4D0' : '#EAD07E'}
                        strokeWidth="1.2"
                        strokeLinecap="round"
                      />
                    </g>
                  )}

                  {/* Double Brass Strut: Twin parallel Press Charcoal + Gold rails separated by crisp parchment gap! */}
                  {count === 2 && (
                    <g pointerEvents="none">
                      <line
                        x1={p1.x - perpX}
                        y1={p1.y - perpY}
                        x2={p2.x - perpX}
                        y2={p2.y - perpY}
                        stroke={isFlashing ? PRINT_PALETTE.vermilion : isHinted ? '#266541' : '#2A1D15'}
                        strokeWidth="3.2"
                        strokeLinecap="round"
                      />
                      <line
                        x1={p1.x - perpX}
                        y1={p1.y - perpY}
                        x2={p2.x - perpX}
                        y2={p2.y - perpY}
                        stroke={isFlashing ? '#FAD4D0' : '#D9AE4E'}
                        strokeWidth="1.2"
                        strokeLinecap="round"
                      />
                      <line
                        x1={p1.x + perpX}
                        y1={p1.y + perpY}
                        x2={p2.x + perpX}
                        y2={p2.y + perpY}
                        stroke={isFlashing ? PRINT_PALETTE.vermilion : isHinted ? '#266541' : '#2A1D15'}
                        strokeWidth="3.2"
                        strokeLinecap="round"
                      />
                      <line
                        x1={p1.x + perpX}
                        y1={p1.y + perpY}
                        x2={p2.x + perpX}
                        y2={p2.y + perpY}
                        stroke={isFlashing ? '#FAD4D0' : '#D9AE4E'}
                        strokeWidth="1.2"
                        strokeLinecap="round"
                      />
                    </g>
                  )}

                  {/* Dashed Crimson Crossing-Rejection Flash */}
                  {isFlashing && count === 0 && (
                    <line
                      x1={p1.x}
                      y1={p1.y}
                      x2={p2.x}
                      y2={p2.y}
                      stroke={PRINT_PALETTE.vermilion}
                      strokeWidth="3.5"
                      strokeDasharray="6 4"
                      pointerEvents="none"
                    />
                  )}
                </g>
              );
            })}

            {/* Engraved Brass Gear-Hub Islands (1-8 spokes) */}
            {activePuzzle.islands.map((isl) => {
              const center = hubCenter(isl.r, isl.c);
              const status = evaluation.islandStatus[isl.id] ?? 'under';
              const isIsolated = evaluation.isolatedSubclusterIds.has(isl.id);
              const isSelected = selectedIslandId === isl.id;
              const solvedAngle = evaluation.isSolved
                ? (isl.r + isl.c) % 2 === 0
                  ? 30
                  : -30
                : 0;

              const rimStroke =
                status === 'over'
                  ? PRINT_PALETTE.vermilion
                  : isIsolated
                    ? '#E8833A'
                    : status === 'satisfied'
                      ? PRINT_PALETTE.pressGreen
                      : isSelected
                        ? PRINT_PALETTE.cobalt
                        : '#8F5E1E';

              const gearFill =
                status === 'over'
                  ? '#FDEAE7'
                  : isIsolated
                    ? '#FEF2E4'
                    : status === 'satisfied'
                      ? '#E5F2EA'
                      : isSelected
                        ? '#E5EEF8'
                        : '#F3E7CC';

              const coreFill =
                status === 'over'
                  ? '#FFF6F4'
                  : status === 'satisfied'
                    ? '#F2FAF5'
                    : '#FAF6EC';

              const numeralColor =
                status === 'over'
                  ? PRINT_PALETTE.vermilion
                  : status === 'satisfied'
                    ? PRINT_PALETTE.pressGreen
                    : PUZZLE_CSS_TOKENS.ink;

              return (
                <g
                  key={isl.id}
                  data-island-id={isl.id}
                  data-island-status={status}
                  role="button"
                  tabIndex={0}
                  aria-label={
                    isVol4Viaduct
                      ? `Viaduct pier target ${isl.target}, linked ${evaluation.degreeByIsland[isl.id] ?? 0}`
                      : `Gear hub target ${isl.target}, linked ${evaluation.degreeByIsland[isl.id] ?? 0}`
                  }
                  style={{ cursor: 'grab', outline: 'none' }}
                  onPointerDown={(e) => handleIslandPointerDown(e, isl.id)}
                  onPointerMove={handleIslandPointerMove}
                  onPointerUp={(e) => handleIslandPointerUp(e, false)}
                  onPointerCancel={(e) => handleIslandPointerUp(e, true)}
                >
                  {/* Generous >= 44px touch target ring */}
                  <circle
                    cx={center.x}
                    cy={center.y}
                    r={Math.max(22, hubOuterR + 2)}
                    fill="transparent"
                  />

                  {/* Rotating Engraved Brass Gear Teeth */}
                  <g
                    style={{
                      transformOrigin: `${center.x}px ${center.y}px`,
                      transform: `rotate(${solvedAngle}deg)`,
                      transition: 'transform 520ms cubic-bezier(0.34, 1.56, 0.64, 1)',
                    }}
                  >
                    <path
                      d={buildGearPath(center.x, center.y, hubOuterR, hubInnerR)}
                      fill={gearFill}
                      stroke={rimStroke}
                      strokeWidth={isSelected || status !== 'under' ? '2.1' : '1.6'}
                      strokeLinejoin="round"
                    />
                  </g>

                  {/* Inner Engraved Dial Plate */}
                  <circle
                    cx={center.x}
                    cy={center.y}
                    r={Math.max(10, hubInnerR - 2.5)}
                    fill={coreFill}
                    stroke={rimStroke}
                    strokeWidth="1.2"
                  />

                  {/* Bold Fraunces Spoke Numeral (>= 14px) */}
                  <text
                    x={center.x}
                    y={center.y}
                    textAnchor="middle"
                    dominantBaseline="central"
                    style={{
                      fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                      fontSize: `${Math.max(14, Math.min(19, Math.round(cellPitch * 0.38)))}px`,
                      fontWeight: 800,
                      fill: numeralColor,
                      pointerEvents: 'none',
                    }}
                  >
                    {isl.target}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* Editorial Footer / Landscape Right Rail */}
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
        {/* Reserved Notice / Status Hairline */}
        <div
          aria-live="polite"
          style={{
            minHeight: '24px',
            width: '100%',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '6px',
            textAlign: 'center',
            fontSize: '12px',
            fontWeight: 700,
            lineHeight: 1.25,
            color:
              blockedFlashKeys.length > 0 || evaluation.overfilledIds.length > 0
                ? PRINT_PALETTE.vermilion
                : evaluation.isDisconnectedWarning
                  ? '#B05A16'
                  : '#5A3E10',
          }}
        >
          {(() => {
            const tierMeta = getDifficultyBadgeMeta(activePuzzle.difficulty);
            return (
              <span
                data-difficulty-tier={tierMeta.label.toLowerCase()}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  padding: '1px 5px',
                  borderTop: `1px solid ${tierMeta.borderColor}`,
                  borderBottom: `1.5px solid ${tierMeta.borderColor}`,
                  backgroundColor: tierMeta.bgColor,
                  color: tierMeta.inkColor,
                  fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                  fontSize: '12px',
                  fontWeight: 800,
                  letterSpacing: '0.06em',
                  lineHeight: 1.1,
                  flexShrink: 0,
                }}
              >
                {tierMeta.label}
              </span>
            );
          })()}
          <span data-clockwork-notice="true">
            {noticeText ||
              (evaluation.isSolved
                ? formatBridgesSolvedToast(activePuzzle, isVol4Viaduct)
                : isVol4Viaduct
                  ? `${evaluation.satisfiedCount}/${evaluation.totalIslands} piers braced · ${activeBridgeTotal} spans`
                  : `${evaluation.satisfiedCount}/${evaluation.totalIslands} gears matched · ${activeBridgeTotal} struts`)}
          </span>
        </div>

        {/* Post-Solve Next Seed Board Switcher (steps smoothly across tier-ordered solver-proven boards!) */}
        {evaluation.isSolved && seedPool.length > 1 && (() => {
          const nextBoard = seedPool[nextSequentialIdx];
          const allSolved = seedPool.every((b) => mergedSolvedIds.includes(b.id));
          return (
            <button
              type="button"
              data-clockwork-next="true"
              data-next-puzzle-btn="true"
              data-next-board-id={nextBoard?.id}
              data-next-board-index={nextSequentialIdx}
              data-next-difficulty={nextBoard?.difficulty ?? 'medium'}
              onClick={handlePlayNextBoard}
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
                color: PUZZLE_CSS_TOKENS.ink,
                fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                fontSize: '13px',
                fontWeight: 700,
                whiteSpace: 'nowrap',
                cursor: 'pointer',
              }}
            >
              {formatNextSequentialBoardCta(seedPool.length, nextSequentialIdx, allSolved)}
            </button>
          );
        })()}
      </div>
    </div>
  );
};
