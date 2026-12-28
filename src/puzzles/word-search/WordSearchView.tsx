import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PUZZLE_CSS_TOKENS } from '../shared/puzzleThemeVars';
import { useStaleSolvedSelfHeal } from '../shared/useStaleSolvedSelfHeal';
import {
  CELEBRATION_TIMING,
  PRINT_PALETTE,
  PRINT_TYPOGRAPHY,
  type PuzzlePageProps,
  type WordSearchData,
  type WordSearchWord,
} from '../../contracts';
import wordSearchAdultCluesJson from '../../../content/vol1/word-search-adult-clues.json';
import { getMegaPackWordSearchAdultClues } from '../content/megaReplayBank';
import { getWordSearchWitLine } from '../shared/livingWorldWit';
import { getWordSearchReplayPool } from '../shared/vol1ReplayBank';
import {
  guardSavedStateForBoard,
  isSavedBoardPendingLazy,
  resolveSavedBoardIndex,
  sanitizeBoardTitle,
  withBoardSaveStamp,
} from '../shared/saveHygiene';
import {
  notifyBoardSolved,
  publishBoardPoolSummary,
  useBoardSessionBridge,
} from '../shared/boardSessionBridge';
import {
  getCachedLazyWordSearchAdultClues,
  getCachedLazyWordSearches,
  isCampaignPuzzleId,
  loadLazyWordSearches,
  useLazyReplayExtras,
} from '../content/lazyReplayLoader';
import {
  computeWordSearchProgress,
  createInitialWordSearchState,
  evaluateWordSearchSelection,
  getSpelledLetters,
  hydrateWordSearchState,
  isWordSearchSolved,
  requestWordSearchHint,
  resetWordSearch,
  resolveTwoTapSelection,
  snapWordSearchRay,
  type GridCoord,
  type WordSearchState,
} from './engine';

/** Collector's jewel-tinted translucent highlighter cycle (Emerald / Gold / Sapphire / Ruby lead!) */
const VINTAGE_PENCIL_PALETTE = [
  '#267A4F', // Press Emerald
  '#D99B26', // Burnished Gold
  '#1D5FA7', // Archival Sapphire
  '#C23B2B', // Escapement Ruby
  '#7A468E', // Royal Amethyst
  '#1A8278', // Peacock Teal
  '#D46D2A', // Copper Amber
  '#B84267', // Claret Rose
] as const;

/** Canonical Adult Clue Mode lookup backed directly by content/vol1/word-search-adult-clues.json */
const BOARD_CLUES_BY_ID: Record<string, Record<string, string>> = {};
const FALLBACK_CLUES_BY_WORD: Record<string, string> = {
  // Vol. 3 Brass Gramophone Conservatory & Greenhouse Replay Adult Clues (zero "Starts ..." fallbacks!)
  TRUMPET: 'Bright three-valve brass fanfare horn',
  VIOLIN: 'Four-stringed soprano of the string quartet',
  CYMBAL: 'Clashing spun-brass percussion disc',
  CELLO: 'Deep bowed bass-tenor string played seated',
  BATON: 'Slender wooden wand guiding an orchestra',
  FLUTE: 'Silver woodwind blown across a mouthpiece',
  CHORD: 'Three or more notes sounding in harmony',
  OBOE: 'Double-reed woodwind that tunes the ensemble',
  ORCHID: 'Exotic glasshouse bloom prized by collectors',
  RECORD: 'Grooved black vinyl disc spinning at 33 RPM',
  BONSAI: 'Artfully dwarfed tray-grown miniature tree',
  CACTUS: 'Spiny desert succulent storing rainwater',
  TULIP: 'Cup-shaped spring bulb famed in Holland',
  PEONY: 'Lush ruffled garden blossom of late spring',
  LOTUS: 'Sacred aquatic flower rising above still water',
  FERN: 'Shade-loving woodland plant with unfurling fronds',
  MOSS: 'Velvety green carpet clinging to damp stone',
};
for (const board of wordSearchAdultCluesJson.boards) {
  const byWord: Record<string, string> = {};
  for (const item of board.clues) {
    const key = item.word.toUpperCase();
    byWord[key] = item.clue;
    FALLBACK_CLUES_BY_WORD[key] = item.clue;
  }
  BOARD_CLUES_BY_ID[board.boardId] = byWord;
}

function getWordSearchClue(boardId: string, word: string, inlineClue?: string): string {
  const trimmedInline = inlineClue?.trim();
  if (trimmedInline) {
    return trimmedInline;
  }
  const key = word.toUpperCase();
  const megaClues = getMegaPackWordSearchAdultClues(boardId);
  const wave5Clues = getCachedLazyWordSearchAdultClues();
  return (
    BOARD_CLUES_BY_ID[boardId]?.[key] ??
    megaClues[key] ??
    wave5Clues?.[key] ??
    FALLBACK_CLUES_BY_WORD[key] ??
    `Starts "${key[0]}" (${key.length} letters)`
  );
}

export const WordSearchView: React.FC<PuzzlePageProps<WordSearchData, WordSearchState>> = ({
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
  const baseReplayPool = useMemo(() => getWordSearchReplayPool(puzzle), [puzzle]);
  const { extras: wave5WordSearches, loading: lazyLoading } = useLazyReplayExtras(
    isCampaignPuzzleId(puzzle.id),
    () => getCachedLazyWordSearches(),
    () => loadLazyWordSearches(),
    `ws-lazy:${puzzle.id}`,
  );
  const replayPool = useMemo(() => {
    if (wave5WordSearches.length === 0) return baseReplayPool;
    const seen = new Set(baseReplayPool.map((b) => b.id));
    return [...baseReplayPool, ...wave5WordSearches.filter((b) => !seen.has(b.id))];
  }, [baseReplayPool, wave5WordSearches]);
  const [state, setState] = useState<WordSearchState>(() => {
    const idx = resolveSavedBoardIndex(
      replayPool,
      savedState as (WordSearchState & { boardId?: string }) | null,
    );
    const target = replayPool[idx] ?? puzzle;
    const guarded = guardSavedStateForBoard(savedState, target.id);
    return hydrateWordSearchState(target, guarded ? { ...guarded, replayIndex: idx } : null);
  });
  const replayIndex = Math.min(Math.max(0, state.replayIndex ?? 0), replayPool.length - 1);
  const activePuzzle = replayPool[replayIndex] ?? puzzle;

  const deepWsHydratedForRef = useRef<string | null>(null);
  useEffect(() => {
    if (lazyLoading || deepWsHydratedForRef.current === puzzle.id) return;
    deepWsHydratedForRef.current = puzzle.id;
    const savedIdx = resolveSavedBoardIndex(
      replayPool,
      savedState as (WordSearchState & { boardId?: string }) | null,
    );
    if (savedIdx >= baseReplayPool.length && savedIdx < replayPool.length) {
      const target = replayPool[savedIdx] ?? puzzle;
      const guarded = guardSavedStateForBoard(savedState, target.id);
      const next = hydrateWordSearchState(
        target,
        guarded ? { ...guarded, replayIndex: savedIdx } : null,
      );
      setState(next);
      stateRef.current = next;
      activePuzzleRef.current = target;
      solvedBoardKeyRef.current = isWordSearchSolved(next, target)
        ? `${puzzle.id}::${savedIdx}::${target.id}`
        : null;
    }
  }, [baseReplayPool.length, lazyLoading, puzzle, replayPool, savedState]);

  const [dragCells, setDragCells] = useState<GridCoord[]>([]);
  const [dragPointerPos, setDragPointerPos] = useState<{ x: number; y: number } | null>(null);
  const [tapAnchor, setTapAnchor] = useState<GridCoord | null>(null);
  const [flashMessage, setFlashMessage] = useState<string>('');
  const [celebrating, setCelebrating] = useState(false);
  const [ledgerMode, setLedgerMode] = useState<'words' | 'clues'>('words');
  const ledgerModeRef = useRef<'words' | 'clues'>(ledgerMode);
  ledgerModeRef.current = ledgerMode;
  const [stageBox, setStageBox] = useState<{ width: number; height: number }>({
    width: 374,
    height: 580,
  });

  const containerRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;
  const activePuzzleRef = useRef(activePuzzle);
  activePuzzleRef.current = activePuzzle;
  const gridRef = useRef<HTMLDivElement | null>(null);
  const solvedBoardKeyRef = useRef<string | null>(
    isWordSearchSolved(state, activePuzzle)
      ? `${puzzle.id}::${replayIndex}::${activePuzzle.id}`
      : null,
  );
  const startedAtRef = useRef(Date.now());
  const prevSavedStateRef = useRef<WordSearchState | null | undefined>(savedState);

  // Measure live stage dimensions (immune to 3D page flip!) so 10x10 hits >= 36px at 390x844 & fits 844x390!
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
    window.addEventListener('resize', measure);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener('resize', measure);
    };
  }, []);

  const dragRef = useRef<{
    active: boolean;
    pointerId: number | null;
    anchorRow: number;
    anchorCol: number;
    startClientX: number;
    startClientY: number;
    maxTravel: number;
    rayIndex: number | null;
    cells: GridCoord[];
  }>({
    active: false,
    pointerId: null,
    anchorRow: 0,
    anchorCol: 0,
    startClientX: 0,
    startClientY: 0,
    maxTravel: 0,
    rayIndex: null,
    cells: [],
  });

  const hydratedPuzzleIdRef = useRef<string>(puzzle.id);
  useEffect(() => {
    if (hydratedPuzzleIdRef.current === puzzle.id) return;
    hydratedPuzzleIdRef.current = puzzle.id;
    const idx = resolveSavedBoardIndex(
      replayPool,
      savedState as (WordSearchState & { boardId?: string }) | null,
    );
    const targetPuzzle = replayPool[idx] ?? puzzle;
    const guarded = guardSavedStateForBoard(savedState, targetPuzzle.id);
    const next = hydrateWordSearchState(
      targetPuzzle,
      guarded ? { ...guarded, replayIndex: idx } : null,
    );
    setState(next);
    stateRef.current = next;
    activePuzzleRef.current = targetPuzzle;
    setDragCells([]);
    setDragPointerPos(null);
    setTapAnchor(null);
    setFlashMessage('');
    setCelebrating(false);
    solvedBoardKeyRef.current = isWordSearchSolved(next, targetPuzzle)
      ? `${puzzle.id}::${idx}::${targetPuzzle.id}`
      : null;
    startedAtRef.current = Date.now();
    prevSavedStateRef.current = savedState;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [puzzle.id]);

  // Guard against external Shell Clear Page deleting savedState directly
  useEffect(() => {
    const prevSaved = prevSavedStateRef.current;
    prevSavedStateRef.current = savedState;
    const hasProgress =
      stateRef.current.foundWords.length > 0 || (stateRef.current.replayIndex ?? 0) > 0;
    if (prevSaved != null && savedState == null && (hasProgress || solvedBoardKeyRef.current !== null)) {
      solvedBoardKeyRef.current = null;
      dragRef.current.active = false;
      dragRef.current.pointerId = null;
      dragRef.current.cells = [];
      setDragCells([]);
      setDragPointerPos(null);
      setTapAnchor(null);
      setFlashMessage('');
      setCelebrating(false);
      startedAtRef.current = Date.now();
      const curIdx = Math.min(Math.max(0, stateRef.current.replayIndex ?? 0), Math.max(0, replayPool.length - 1));
      const curBoard = replayPool[curIdx] ?? activePuzzleRef.current ?? puzzle;
      const fresh = resetWordSearch(curIdx);
      stateRef.current = fresh;
      activePuzzleRef.current = curBoard;
      setState(fresh);
    }
  }, [puzzle, replayPool, savedState]);

  const isSolvedNow = isWordSearchSolved(state, activePuzzle);
  // Invariant: whenever the active board is NOT solved, solvedBoardKeyRef MUST be null
  // so completing ANY board (#1, #2, #3, #4...) ALWAYS fires notifyBoardSolved + onSolved!
  if (!isSolvedNow && solvedBoardKeyRef.current !== null) {
    solvedBoardKeyRef.current = null;
  }

  useStaleSolvedSelfHeal({
    externalSolved,
    isSolvedNow,
    healKey: `${puzzle.id}:${replayIndex}`,
    getEnvelope: () =>
      withBoardSaveStamp(
        { ...stateRef.current, replayIndex },
        activePuzzleRef.current.id,
      ),
    getProgressPercent: () =>
      computeWordSearchProgress(stateRef.current, activePuzzleRef.current).percent,
    onStateChange,
    paused: isSavedBoardPendingLazy(
      baseReplayPool,
      savedState as (WordSearchState & { boardId?: string }) | null,
      lazyLoading,
    ),
  });
  const { found, total } = computeWordSearchProgress(state, activePuzzle);

  const commitState = useCallback(
    (next: WordSearchState, targetPuzzleOverride?: WordSearchData) => {
      const targetPuz = targetPuzzleOverride ?? activePuzzleRef.current;
      stateRef.current = next;
      activePuzzleRef.current = targetPuz;
      setState(next);
      const { percent } = computeWordSearchProgress(next, targetPuz);
      onStateChange(withBoardSaveStamp(next, targetPuz.id), percent);
    },
    [onStateChange],
  );

  const handleJumpToSearch = useCallback(
    (targetIdx: number) => {
      if (replayPool.length === 0) return;
      const clampedIdx = Math.min(Math.max(0, targetIdx), replayPool.length - 1);
      const nextPuzzle = replayPool[clampedIdx] ?? puzzle;
      solvedBoardKeyRef.current = null;
      dragRef.current.active = false;
      dragRef.current.pointerId = null;
      dragRef.current.cells = [];
      setDragCells([]);
      setDragPointerPos(null);
      setTapAnchor(null);
      setFlashMessage('');
      setCelebrating(false);
      startedAtRef.current = Date.now();
      onPlayFoley('page_flip');
      commitState(createInitialWordSearchState(clampedIdx), nextPuzzle);
      publishBoardPoolSummary(puzzle.id, {
        currentIndex: clampedIdx,
        total: replayPool.length,
        items: replayPool.map((b, idx) => ({
          index: idx,
          id: b.id,
          title: sanitizeBoardTitle(b.title) || `Word Search #${idx + 1}`,
          difficulty: b.words.length >= 9 ? 'medium' : 'easy',
          solved: false,
        })),
      });
    },
    [commitState, onPlayFoley, puzzle, replayPool],
  );

  const handlePlayBonusSearch = useCallback(() => {
    if (replayPool.length <= 1) return;
    const curIdx = Math.min(Math.max(0, stateRef.current.replayIndex ?? 0), replayPool.length - 1);
    handleJumpToSearch((curIdx + 1) % replayPool.length);
  }, [handleJumpToSearch, replayPool.length]);

  const wsPoolSummaryItems = useMemo(
    () =>
      replayPool.map((b, idx) => ({
        index: idx,
        id: b.id,
        title: sanitizeBoardTitle(b.title) || `Word Search #${idx + 1}`,
        difficulty: b.words.length >= 9 ? 'medium' : 'easy',
        solved: idx === replayIndex && isSolvedNow,
      })),
    [isSolvedNow, replayIndex, replayPool],
  );

  useBoardSessionBridge({
    puzzleId: puzzle.id,
    currentIndex: replayIndex,
    items: wsPoolSummaryItems,
    isCurrentSolved: isSolvedNow,
    lazyLoading,
    onJumpToBoard: handleJumpToSearch,
  });

  // Word Search uses direct grid dragging — no shell keyboard dock
  useEffect(() => {
    onKeyboardSpecChange({ kind: 'none' });
  }, [onKeyboardSpecChange]);

  // Publish Shell capabilities
  useEffect(() => {
    onCapabilitiesChange({
      canUndo: false,
      canRedo: false,
      canHint: !isSolvedNow,
      isZoomed: false,
    });
  }, [isSolvedNow, onCapabilitiesChange]);

  // Crisp <= 60 char Context Strip in Portrait/Desktop; in Landscape fold title+counter into right column ([P1-MAJOR-P06-LANDSCAPE])
  useEffect(() => {
    if (viewportMode === 'landscape') {
      onContextStripChange(null);
      return;
    }
    const label = activePuzzle.theme.trim().toUpperCase();
    if (isSolvedNow) {
      const shortToast =
        activePuzzle.revealToast.trim().length <= 72
          ? activePuzzle.revealToast.trim()
          : `All ${total} hidden words circled cleanly!`;
      onContextStripChange({
        label,
        text: shortToast,
        counter: `${total} / ${total}`,
      });
    } else {
      const shortIntro =
        activePuzzle.editorialIntro.trim().length <= 72
          ? activePuzzle.editorialIntro.trim()
          : `Drag to circle all ${total} hidden words.`;
      onContextStripChange({
        label,
        text: shortIntro,
        counter: `${found} / ${total}`,
      });
    }
  }, [activePuzzle, found, isSolvedNow, onContextStripChange, total, viewportMode]);

  // Register imperative Shell handle
  useEffect(() => {
    registerHandle({
      requestHint() {
        const puz = activePuzzleRef.current;
        if (isWordSearchSolved(stateRef.current, puz)) return;
        const { state: next, word } = requestWordSearchHint(stateRef.current, puz);
        if (word) {
          onPlayFoley('hint_rustle');
          commitState(next, puz);
          // [P1-HINT-ADULT-CLUES-MASK]: Never spoil the hidden word when Adult Clues mode is active!
          setFlashMessage(
            ledgerModeRef.current === 'clues'
              ? 'Glowing letter marks the start of one hidden clue!'
              : `Look for "${word.word}" starting at the glowing letter`,
          );
          window.setTimeout(() => setFlashMessage(''), 2200);
        }
      },
      undo() {
        // Found words stay marked
      },
      redo() {
        // Found words stay marked
      },
      reset() {
        const curIdx = Math.min(Math.max(0, stateRef.current.replayIndex ?? 0), replayPool.length - 1);
        const curPuz = activePuzzleRef.current;
        solvedBoardKeyRef.current = null;
        dragRef.current.active = false;
        dragRef.current.pointerId = null;
        dragRef.current.cells = [];
        setDragCells([]);
        setTapAnchor(null);
        setFlashMessage('');
        setCelebrating(false);
        startedAtRef.current = Date.now();
        onPlayFoley('page_flip');
        commitState(resetWordSearch(curIdx), curPuz);
      },
      zoomReset() {
        // Fits natively without zoom
      },
    });
    return () => registerHandle(null);
  }, [commitState, onPlayFoley, puzzle, registerHandle, replayPool.length]);

  // Responsive sizing: >= 36px cells on 390x844, crisp fit on 360x660, Left-Grid / Right-Wordbank split on 844x390!
  const isTight = viewportMode === 'portrait-tight';
  const isLandscape = viewportMode === 'landscape';
  const isDesktop = viewportMode === 'desktop';

  const maxDim = Math.max(activePuzzle.rows, activePuzzle.cols);
  const bezelPadPx = isLandscape ? 2 : isDesktop ? 7 : 3;
  const bezelChromePx = bezelPadPx * 2 + 6;
  // Pass 14 [P1-P06-LANDSCAPE]: Adapt landscape bank width dynamically so 10x10 cells hit ~31-32px
  // even when Shell's right workbench rail (248px) narrows stageBox.width to ~528px on 844x390!
  const targetLandscapeGridW = activePuzzle.cols * 32 + bezelChromePx;
  const landscapeBankW = isLandscape
    ? Math.max(170, Math.min(236, stageBox.width - targetLandscapeGridW - 16))
    : 236;
  const isCompactLandscapeBank = isLandscape && landscapeBankW <= 198;
  const reservedPortraitBottomH = isTight ? 168 : 186;
  const computedCellSize = isLandscape
    ? Math.min(
        Math.floor((stageBox.width - landscapeBankW - 16 - bezelChromePx) / Math.max(1, activePuzzle.cols)),
        Math.floor((stageBox.height - 6 - bezelChromePx) / Math.max(1, activePuzzle.rows)),
      )
    : isDesktop
      ? Math.min(
          Math.floor((stageBox.width - 20 - bezelChromePx) / Math.max(1, activePuzzle.cols)),
          Math.floor((stageBox.height - 188 - bezelChromePx) / Math.max(1, activePuzzle.rows)),
          38,
        )
      : Math.min(
          Math.floor((stageBox.width - 6 - bezelChromePx) / Math.max(1, activePuzzle.cols)),
          Math.floor((stageBox.height - reservedPortraitBottomH - bezelChromePx) / Math.max(1, activePuzzle.rows)),
        );
  const fallbackCellSize = isDesktop
    ? Math.floor(350 / maxDim)
    : isLandscape
      ? Math.floor(336 / maxDim)
      : isTight
        ? Math.floor(310 / maxDim)
        : Math.floor(362 / maxDim);
  const cellSize = Math.max(
    24,
    Math.min(isDesktop ? 42 : 40, computedCellSize > 20 ? computedCellSize : fallbackCellSize),
  );

  const gridW = cellSize * activePuzzle.cols;
  const gridH = cellSize * activePuzzle.rows;

  const clientToGridCell = useCallback(
    (clientX: number, clientY: number): GridCoord | null => {
      const el = gridRef.current;
      if (!el) return null;
      const puz = activePuzzleRef.current;
      const rect = el.getBoundingClientRect();
      const col = Math.floor(((clientX - rect.left) / rect.width) * puz.cols);
      const row = Math.floor(((clientY - rect.top) / rect.height) * puz.rows);
      if (row < 0 || row >= puz.rows || col < 0 || col >= puz.cols) return null;
      return { row, col };
    },
    [],
  );

  const submitSpan = useCallback(
    (startRow: number, startCol: number, endRow: number, endCol: number) => {
      const puz = activePuzzleRef.current;
      const { state: next, outcome } = evaluateWordSearchSelection(
        stateRef.current,
        puz,
        startRow,
        startCol,
        endRow,
        endCol,
      );

      if (outcome.kind === 'found') {
        commitState(next, puz);
        const isPrimarySearch = (next.replayIndex ?? 0) === 0;
        const halfwayCount = Math.ceil(puz.words.length / 2);

        if (outcome.isNowSolved) {
          // P0-SLOP-P06: Clear final-word toast cleanly on solve so it never lingers on Admire Page!
          setFlashMessage('');
          const boardSolveKey = `${puzzle.id}::${next.replayIndex ?? 0}::${puz.id}`;
          if (solvedBoardKeyRef.current !== boardSolveKey) {
            solvedBoardKeyRef.current = boardSolveKey;
            setCelebrating(true);
            onPlayFoley('success_chime');
            notifyBoardSolved(onSolved, {
              puzzleId: puzzle.id,
              boardId: puz.id,
              difficulty: puz.words.length >= 9 ? 'medium' : 'easy',
              elapsedMs: Date.now() - startedAtRef.current,
              hintsUsed: next.hintsUsed,
              summaryLine:
                (isPrimarySearch ? getWordSearchWitLine(puz.id, 'allFound') : null) ??
                puz.revealToast,
            });
          }
        } else {
          const halfWit =
            isPrimarySearch && next.foundWords.length === halfwayCount
              ? getWordSearchWitLine(puz.id, 'halfway')
              : null;
          const wordFoundWit = isPrimarySearch ? getWordSearchWitLine(puz.id, 'wordFound') : null;
          const foundMsg =
            halfWit ??
            (wordFoundWit
              ? `${outcome.word.word} — ${wordFoundWit}`
              : `Found ${outcome.word.word}!`);
          setFlashMessage(foundMsg);
          window.setTimeout(() => {
            setFlashMessage((cur) => (cur === foundMsg ? '' : cur));
          }, 1800);
          onPlayFoley('reveal_pop', {
            pitchRate: Math.min(1.4, 0.98 + next.foundWords.length * 0.045),
          });
        }
      } else if (outcome.kind === 'already-found') {
        onPlayFoley('ui_click');
      } else {
        onPlayFoley('pencil_tap', { volume: 0.45, pitchRate: 0.85 });
      }
    },
    [commitState, onPlayFoley, onSolved, puzzle.id],
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isSolvedNow) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const cell = clientToGridCell(e.clientX, e.clientY);
    if (!cell) return;

    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);

    const rect = gridRef.current?.getBoundingClientRect();
    if (rect) {
      setDragPointerPos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
    }

    dragRef.current = {
      active: true,
      pointerId: e.pointerId,
      anchorRow: cell.row,
      anchorCol: cell.col,
      startClientX: e.clientX,
      startClientY: e.clientY,
      maxTravel: 0,
      rayIndex: null,
      cells: [cell],
    };
    setDragCells([cell]);
    onPlayFoley('pencil_tap', { volume: 0.4 });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d.active || d.pointerId !== e.pointerId) return;
    const el = gridRef.current;
    if (!el) return;

    const rect = el.getBoundingClientRect();
    setDragPointerPos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
    const puz = activePuzzleRef.current;
    const actualCellW = rect.width / puz.cols;
    const actualCellH = rect.height / puz.rows;
    const anchorCenterX = rect.left + (d.anchorCol + 0.5) * actualCellW;
    const anchorCenterY = rect.top + (d.anchorRow + 0.5) * actualCellH;
    const dxPx = e.clientX - anchorCenterX;
    const dyPx = e.clientY - anchorCenterY;

    d.maxTravel = Math.max(
      d.maxTravel,
      Math.hypot(e.clientX - d.startClientX, e.clientY - d.startClientY),
    );

    const snapped = snapWordSearchRay(
      d.anchorRow,
      d.anchorCol,
      dxPx,
      dyPx,
      (actualCellW + actualCellH) / 2,
      puz.rows,
      puz.cols,
      d.rayIndex,
    );

    const prevLen = d.cells.length;
    const prevEnd = d.cells[prevLen - 1];
    d.rayIndex = snapped.rayIndex;
    d.cells = snapped.cells;

    if (
      snapped.cells.length !== prevLen ||
      prevEnd?.row !== snapped.endRow ||
      prevEnd?.col !== snapped.endCol
    ) {
      setDragCells(snapped.cells);
      onPlayFoley('pencil_stroke', {
        volume: 0.42,
        pitchRate: Math.min(1.4, 0.96 + snapped.cells.length * 0.04),
      });
    }
  };

  const handlePointerUpOrCancel = (e: React.PointerEvent<HTMLDivElement>, cancelled: boolean) => {
    const d = dragRef.current;
    if (!d.active || d.pointerId !== e.pointerId) return;
    d.active = false;
    d.pointerId = null;

    const cells = d.cells;
    const travel = d.maxTravel;
    setDragCells([]);
    setDragPointerPos(null);

    if (cancelled || cells.length === 0) return;

    // 1. Multi-cell drag highlight -> evaluate immediately
    if (cells.length >= 2) {
      setTapAnchor(null);
      const first = cells[0];
      const last = cells[cells.length - 1];
      submitSpan(first.row, first.col, last.row, last.col);
      return;
    }

    // 2. Clean single-cell tap -> Tap-Start / Tap-End accessibility fallback!
    if (travel < 9) {
      const tapped = cells[0];
      if (!tapAnchor) {
        setTapAnchor(tapped);
        onPlayFoley('ui_click');
      } else if (tapAnchor.row === tapped.row && tapAnchor.col === tapped.col) {
        setTapAnchor(null);
      } else {
        const puz = activePuzzleRef.current;
        const line = resolveTwoTapSelection(
          tapAnchor.row,
          tapAnchor.col,
          tapped.row,
          tapped.col,
          puz.rows,
          puz.cols,
        );
        if (line && line.length >= 2) {
          setTapAnchor(null);
          submitSpan(tapAnchor.row, tapAnchor.col, tapped.row, tapped.col);
        } else {
          // Not aligned on an 8-way ray -> cleanly re-anchor on newly tapped letter
          setTapAnchor(tapped);
          onPlayFoley('ui_click');
        }
      }
    }
  };

  const wordColorMap = useMemo(() => {
    const map = new Map<string, string>();
    activePuzzle.words.forEach((w, idx) => {
      const key = w.word.toUpperCase();
      // Cycle rich jewel-tinted highlighters (Emerald / Gold / Sapphire / Ruby lead!)
      const hex = VINTAGE_PENCIL_PALETTE[idx % VINTAGE_PENCIL_PALETTE.length];
      map.set(key, hex);
    });
    return map;
  }, [activePuzzle.words]);

  const activeDragHex =
    VINTAGE_PENCIL_PALETTE[state.foundWords.length % VINTAGE_PENCIL_PALETTE.length];

  const foundSet = useMemo(() => new Set(state.foundWords), [state.foundWords]);
  const foundWordObjs: WordSearchWord[] = useMemo(
    () => activePuzzle.words.filter((w) => foundSet.has(w.word.toUpperCase())),
    [activePuzzle.words, foundSet],
  );
  const hintedWordObj = useMemo(
    () => activePuzzle.words.find((w) => w.word.toUpperCase() === state.hintedWord) ?? null,
    [activePuzzle.words, state.hintedWord],
  );

  const liveSpelled = useMemo(
    () => (dragCells.length > 0 ? getSpelledLetters(activePuzzle, dragCells) : ''),
    [activePuzzle, dragCells],
  );

  const cellCenter = (r: number, c: number) => ({
    x: (c + 0.5) * cellSize,
    y: (r + 0.5) * cellSize,
  });

  // Only use side-by-side layout in Landscape (Desktop BookShell places stage in ~510px left half-page!)
  const horizontalLayout = isLandscape;

  return (
    <div
      ref={containerRef}
      style={{
        display: 'flex',
        flexDirection: horizontalLayout ? 'row' : 'column',
        alignItems: 'center',
        justifyContent: horizontalLayout ? 'center' : 'flex-start',
        gap: isDesktop ? '14px' : isLandscape ? '8px' : '6px',
        width: '100%',
        height: '100%',
        paddingTop: isTight ? '2px' : isLandscape ? '2px' : '4px',
        paddingBottom: isTight ? '2px' : isLandscape ? '2px' : '6px',
        paddingLeft: isTight ? '2px' : isLandscape ? '4px' : '3px',
        paddingRight: isTight ? '2px' : isLandscape ? '4px' : '3px',
        boxSizing: 'border-box',
        backgroundColor: PUZZLE_CSS_TOKENS.paper,
        color: PUZZLE_CSS_TOKENS.ink,
        fontFamily: PRINT_TYPOGRAPHY.uiFamily,
        userSelect: 'none',
        overflow: 'hidden',
      }}
    >
      <style>{`
        @keyframes fb-ws-hint {
          0%, 100% { transform: scale(0.9); opacity: 0.9; }
          50% { transform: scale(1.14); opacity: 0.45; }
        }
      `}</style>

      {/* Left / Top: Compact Status Rule + Sculpted Walnut-Brass Printed Letter Grid */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '3px',
          flexShrink: 0,
        }}
      >
        {/* Slim Status Lane (only claims height when non-empty in Landscape so grid maximizes vertical fit!) */}
        {(!isLandscape || tapAnchor || flashMessage) && (
          <div
            aria-live="polite"
            style={{
              height: '22px',
              minHeight: '22px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {tapAnchor ? (
              <div
                style={{
                  padding: '1px 8px',
                  borderBottomWidth: '1.5px',
                  borderBottomStyle: 'dashed',
                  borderBottomColor: PRINT_PALETTE.cobalt,
                  color: PRINT_PALETTE.cobalt,
                  fontSize: '12px',
                  fontWeight: 700,
                }}
              >
                Start "{activePuzzle.grid[tapAnchor.row]?.[tapAnchor.col]}" — tap end letter
              </div>
            ) : flashMessage ? (
              <div
                style={{
                  padding: '1px 8px',
                  borderBottomWidth: '2px',
                  borderBottomStyle: 'solid',
                  borderBottomColor: PRINT_PALETTE.pressGreen,
                  color: PRINT_PALETTE.pressGreen,
                  fontSize: '12.5px',
                  fontWeight: 700,
                }}
              >
                {flashMessage}
              </div>
            ) : null}
          </div>
        )}

        {/* Sculpted Dark-Walnut & Burnished Antique-Brass Collector's Letter Tray (matches p06.webp!) */}
        <div
          data-bezel="walnut-brass"
          style={{
            paddingTop: `${bezelPadPx}px`,
            paddingBottom: `${bezelPadPx}px`,
            paddingLeft: `${bezelPadPx}px`,
            paddingRight: `${bezelPadPx}px`,
            background: 'linear-gradient(155deg, #3D2B1F 0%, #2A1D15 55%, #37261A 100%)',
            borderWidth: isDesktop ? '2px' : '1.5px',
            borderStyle: 'solid',
            borderColor: '#C9A045',
            boxShadow:
              'inset 0 1px 0 rgba(255, 240, 198, 0.28), 0 0 0 1.5px #735318, 0 8px 20px rgba(28, 27, 25, 0.22)',
          }}
        >
        <div
          ref={gridRef}
          role="grid"
          aria-label={activePuzzle.title}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={(e) => handlePointerUpOrCancel(e, false)}
          onPointerCancel={(e) => handlePointerUpOrCancel(e, true)}
          style={{
            position: 'relative',
            width: `${gridW}px`,
            height: `${gridH}px`,
            display: 'grid',
            gridTemplateColumns: `repeat(${activePuzzle.cols}, ${cellSize}px)`,
            gridTemplateRows: `repeat(${activePuzzle.rows}, ${cellSize}px)`,
            borderWidth: '1.5px',
            borderStyle: 'solid',
            borderColor: '#735318',
            backgroundColor: '#FAF6EC',
            boxShadow: 'inset 0 1px 4px rgba(28, 27, 25, 0.08)',
            touchAction: 'none',
            overscrollBehavior: 'contain',
            cursor: isSolvedNow ? 'default' : 'crosshair',
          }}
        >
          {/* Letters Layer */}
          {activePuzzle.grid.map((rowStr, r) =>
            rowStr.split('').map((ch, c) => {
              const isTapStart = tapAnchor?.row === r && tapAnchor?.col === c;
              const isHintStart =
                hintedWordObj?.startRow === r && hintedWordObj?.startCol === c;
              const delayMs = celebrating ? (r + c) * 26 : 0;

              return (
                <div
                  key={`${r}-${c}`}
                  role="gridcell"
                  style={{
                    position: 'relative',
                    width: `${cellSize}px`,
                    height: `${cellSize}px`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontFamily: PRINT_TYPOGRAPHY.uiFamily,
                    fontSize: `${Math.max(15, Math.round(cellSize * 0.56))}px`,
                    fontWeight: 700,
                    lineHeight: 1,
                    color: PUZZLE_CSS_TOKENS.ink,
                    pointerEvents: 'none',
                    transition: `transform ${CELEBRATION_TIMING.rippleMs / 2}ms ease ${delayMs}ms`,
                    transform: celebrating ? 'scale(1.06)' : 'scale(1)',
                  }}
                >
                  {isTapStart && (
                    <span
                      aria-hidden="true"
                      style={{
                        position: 'absolute',
                        inset: '2px',
                        borderRadius: '50%',
                        border: `2px solid ${PRINT_PALETTE.cobalt}`,
                        backgroundColor: 'rgba(29, 78, 137, 0.14)',
                      }}
                    />
                  )}
                  {isHintStart && (
                    <span
                      aria-hidden="true"
                      style={{
                        position: 'absolute',
                        inset: '1px',
                        borderRadius: '50%',
                        border: `2.5px solid ${PRINT_PALETTE.ochre}`,
                        backgroundColor: 'rgba(212, 154, 42, 0.25)',
                        animation: 'fb-ws-hint 1.2s ease-in-out infinite',
                      }}
                    />
                  )}
                  <span style={{ position: 'relative', zIndex: 2 }}>{ch.toUpperCase()}</span>
                </div>
              );
            }),
          )}

          {/* Multiply-Blended Translucent Colored-Pencil Capsules Overlay */}
          <svg
            width={gridW}
            height={gridH}
            viewBox={`0 0 ${gridW} ${gridH}`}
            style={{
              position: 'absolute',
              inset: 0,
              pointerEvents: 'none',
              mixBlendMode: 'multiply',
              zIndex: 3,
            }}
          >
            {foundWordObjs.map((w) => {
              const a = cellCenter(w.startRow, w.startCol);
              const b = cellCenter(w.endRow, w.endCol);
              const pillHex = wordColorMap.get(w.word.toUpperCase()) ?? VINTAGE_PENCIL_PALETTE[0];
              return (
                <line
                  key={w.word}
                  x1={a.x}
                  y1={a.y}
                  x2={b.x}
                  y2={b.y}
                  stroke={pillHex}
                  strokeOpacity={0.58}
                  strokeWidth={cellSize * 0.72}
                  strokeLinecap="round"
                />
              );
            })}

            {/* Live active drag pill */}
            {dragCells.length >= 1 && (() => {
              const first = cellCenter(dragCells[0].row, dragCells[0].col);
              const last = cellCenter(
                dragCells[dragCells.length - 1].row,
                dragCells[dragCells.length - 1].col,
              );
              return (
                <line
                  x1={first.x}
                  y1={first.y}
                  x2={last.x}
                  y2={last.y}
                  stroke={activeDragHex}
                  strokeOpacity={0.42}
                  strokeWidth={cellSize * 0.76}
                  strokeLinecap="round"
                />
              );
            })()}
          </svg>

          {/* P0-SLOP-P06: Floating Above-Thumb Brass Letter Ribbon while dragging (never obscured by thumb!) */}
          {liveSpelled && dragPointerPos && (
            <div
              data-drag-ribbon="true"
              aria-hidden="true"
              style={{
                position: 'absolute',
                left: `${Math.max(36, Math.min(gridW - 36, dragPointerPos.x))}px`,
                top: `${dragPointerPos.y < 58 ? Math.min(gridH - 26, dragPointerPos.y + 38) : dragPointerPos.y - 52}px`,
                transform: 'translateX(-50%)',
                padding: '4px 12px',
                background: 'linear-gradient(155deg, #3D2B1F 0%, #2A1D15 100%)',
                borderWidth: '1.5px',
                borderStyle: 'solid',
                borderColor: '#EAD07E',
                boxShadow: '0 4px 12px rgba(28, 27, 25, 0.34)',
                color: '#FAF6EC',
                fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                fontSize: '15px',
                fontWeight: 800,
                letterSpacing: '0.18em',
                whiteSpace: 'nowrap',
                pointerEvents: 'none',
                zIndex: 12,
              }}
            >
              {liveSpelled}
            </div>
          )}
        </div>
        </div>
      </div>

      {/* Watchmaker's Apron Ledger with Adult Words | Clues Mode Toggle */}
      <div
        style={{
          width: horizontalLayout ? `${landscapeBankW}px` : `${gridW + bezelPadPx * 2 + 4}px`,
          maxHeight: horizontalLayout ? '100%' : undefined,
          flex: horizontalLayout ? '0 0 auto' : '1 1 0',
          minHeight: 0,
          display: 'flex',
          flexDirection: 'column',
          padding: isTight ? '4px 4px 2px' : '6px 4px 2px',
          boxSizing: 'border-box',
          borderTopWidth: '2px',
          borderTopStyle: 'double',
          borderTopColor: '#735318',
        }}
      >
        {/* Landscape-integrated Title & Found Counter (reclaims floating Shell strip width for >=32px cells!) */}
        {horizontalLayout && (
          <div
            data-ws-landscape-header="true"
            style={{
              display: 'flex',
              alignItems: 'baseline',
              justifyContent: 'space-between',
              gap: '6px',
              paddingBottom: '4px',
              marginBottom: '2px',
              borderBottomWidth: '1px',
              borderBottomStyle: 'solid',
              borderBottomColor: PUZZLE_CSS_TOKENS.paperRule,
              flexShrink: 0,
            }}
          >
            <span
              style={{
                fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                fontSize: '12px',
                fontWeight: 800,
                letterSpacing: '0.05em',
                textTransform: 'uppercase',
                color: '#5A3E10',
                lineHeight: 1.2,
              }}
            >
              {activePuzzle.theme}
            </span>
            <span
              style={{
                fontSize: '12px',
                fontWeight: 800,
                color: '#735318',
                fontVariantNumeric: 'tabular-nums',
                whiteSpace: 'nowrap',
                flexShrink: 0,
              }}
            >
              {found} / {total}
            </span>
          </div>
        )}

        {/* Sculpted Hairline Words | Clues Ledger Header (>= 44px touch targets!) */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            borderBottomWidth: '1px',
            borderBottomStyle: 'solid',
            borderBottomColor: '#C9A045',
            marginBottom: '5px',
            flexShrink: 0,
          }}
        >
          <div role="tablist" aria-label="Word bank mode" style={{ display: 'flex', gap: '4px' }}>
            {(
              [
                {
                  id: 'words',
                  label: 'Words',
                  tooltip: 'Classic list—scan directly for each tool.',
                },
                {
                  id: 'clues',
                  label: 'Clues',
                  tooltip: 'Adult mode—decode brief clues, then hunt.',
                },
              ] as const
            ).map((tab) => {
              const active = ledgerMode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  title={tab.tooltip}
                  data-ws-mode={tab.id}
                  onClick={() => {
                    onPlayFoley('ui_click');
                    setLedgerMode(tab.id);
                  }}
                  style={{
                    minHeight: '44px',
                    padding: '0 10px',
                    borderTopWidth: '0px',
                    borderLeftWidth: '0px',
                    borderRightWidth: '0px',
                    borderBottomWidth: active ? '2.5px' : '0px',
                    borderStyle: 'solid',
                    borderTopColor: 'transparent',
                    borderLeftColor: 'transparent',
                    borderRightColor: 'transparent',
                    borderBottomColor: '#735318',
                    backgroundColor: active ? '#EFE4CE' : 'transparent',
                    color: active ? '#5A3E10' : PUZZLE_CSS_TOKENS.graphite,
                    fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                    fontSize: '12.5px',
                    fontWeight: 800,
                    letterSpacing: '0.06em',
                    textTransform: 'uppercase',
                    cursor: 'pointer',
                  }}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
          {!horizontalLayout && (
            <span
              style={{
                fontSize: '12px',
                fontWeight: 700,
                color: '#5A3E10',
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              {found} / {total}
            </span>
          )}
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns:
              ledgerMode === 'clues'
                ? 'minmax(0, 1fr)'
                : horizontalLayout
                  ? 'repeat(2, minmax(0, 1fr))'
                  : 'repeat(3, minmax(0, 1fr))',
            gap: ledgerMode === 'clues' ? '4px' : isTight || isCompactLandscapeBank ? '3px 5px' : '4px 8px',
            overflowY: 'auto',
            minHeight: 0,
            paddingBottom: '2px',
          }}
        >
          {activePuzzle.words.map((w) => {
            const key = w.word.toUpperCase();
            const isFound = foundSet.has(key);
            const isHinted = state.hintedWord === key;
            const pillHex = wordColorMap.get(key) ?? VINTAGE_PENCIL_PALETTE[0];
            return (
              <div
                key={key}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: isCompactLandscapeBank ? '4px' : '5px',
                  fontSize: isTight || isCompactLandscapeBank ? '12px' : '12.5px',
                  fontWeight: isFound ? 600 : 700,
                  letterSpacing: ledgerMode === 'clues' ? '0.01em' : '0.03em',
                  color: isFound
                    ? PUZZLE_CSS_TOKENS.graphite
                    : isHinted
                      ? PRINT_PALETTE.cobalt
                      : PUZZLE_CSS_TOKENS.ink,
                  opacity: isFound ? 0.76 : 1,
                  whiteSpace: ledgerMode === 'clues' ? 'normal' : 'nowrap',
                  lineHeight: 1.25,
                }}
              >
                <span
                  aria-hidden="true"
                  style={{
                    width: '9px',
                    height: '9px',
                    borderRadius: '50%',
                    flexShrink: 0,
                    backgroundColor: isFound
                      ? pillHex
                      : isHinted
                        ? PRINT_PALETTE.ochre
                        : 'transparent',
                    borderWidth: '1.5px',
                    borderStyle: 'solid',
                    borderColor: isFound ? pillHex : PUZZLE_CSS_TOKENS.paperRule,
                  }}
                />
                <span
                  style={{
                    textDecoration: isFound ? 'line-through' : 'none',
                    borderBottomWidth: '2px',
                    borderBottomStyle: 'solid',
                    borderBottomColor: isFound ? pillHex : 'transparent',
                    paddingBottom: '1px',
                  }}
                >
                  {ledgerMode === 'clues' && !isFound
                    ? `${getWordSearchClue(activePuzzle.id, key, w.clue)} (${key.length})`
                    : key}
                </span>
              </div>
            );
          })}
        </div>

        {/* Post-Solve Next Word Search CTA (retired Back-to-Main replaced by unified Book Picker) */}
        {isSolvedNow && replayPool.length > 1 && (
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'center',
              gap: '8px',
              marginTop: '8px',
            }}
          >
            <button
              type="button"
              data-ws-bonus-btn="true"
              data-next-puzzle-btn="true"
              onClick={handlePlayBonusSearch}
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
              {replayIndex + 1 < replayPool.length
                ? `Next Search (#${replayIndex + 2}/${replayPool.length}) →`
                : `Replay #1/${replayPool.length} →`}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
