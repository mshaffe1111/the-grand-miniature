import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PUZZLE_CSS_TOKENS } from '../shared/puzzleThemeVars';
import {
  PRINT_PALETTE,
  PRINT_TYPOGRAPHY,
  type PuzzlePageProps,
} from '../../contracts';
import { useStaleSolvedSelfHeal } from '../shared/useStaleSolvedSelfHeal';
import {
  appendSolvedBoardId,
  getDifficultyBadgeMeta,
  pickNextSequentialBoardIndex,
  resolveSavedBoardIndex,
  sanitizeBoardTitle,
  withBoardSaveStamp,
} from '../shared/saveHygiene';
import {
  clearBoardDraft,
  getSolvedBoardIdsForPuzzle,
  loadBoardDraft,
  notifyBoardSolved,
  publishBoardPoolSummary,
  saveBoardDraft,
  useBoardSessionBridge,
} from '../shared/boardSessionBridge';
import {
  getCachedLazyClockworkJumbles,
  isCampaignPuzzleId,
  loadLazyClockworkJumbles,
  useLazyReplayExtras,
} from '../content/lazyReplayLoader';
import {
  appendJumbleChar,
  applyJumbleHint,
  backspaceJumble,
  CLOCKWORK_JUMBLE_WIT,
  computeJumbleKeyboardStates,
  computeJumbleProgressPercent,
  createInitialJumbleState,
  evaluateFocusedJumbleEntry,
  getCanonicalPunchlineLetters,
  getClockworkJumbleSeedPool,
  getUnlockedCircledGears,
  hydrateJumbleState,
  redoJumble,
  setJumbleFocus,
  shuffleJumbleBank,
  undoJumble,
  type ClockworkJumbleData,
  type ClockworkJumbleState,
  type JumbleSubmitOutcome,
} from './engine';

export const ClockworkJumbleView: React.FC<
  PuzzlePageProps<ClockworkJumbleData, ClockworkJumbleState>
> = ({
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
  const baseSeedPool = useMemo(() => getClockworkJumbleSeedPool(puzzle), [puzzle]);
  const { extras: wave5Jumbles, loading: lazyLoading } = useLazyReplayExtras(
    isCampaignPuzzleId(puzzle.id),
    () => getCachedLazyClockworkJumbles(),
    () => loadLazyClockworkJumbles(),
    `cj-lazy:${puzzle.id}`,
  );
  const seedPool = useMemo(() => {
    if (wave5Jumbles.length === 0) return baseSeedPool;
    const seen = new Set(baseSeedPool.map((b) => b.id));
    return [...baseSeedPool, ...wave5Jumbles.filter((b) => !seen.has(b.id))];
  }, [baseSeedPool, wave5Jumbles]);
  const [state, setState] = useState<ClockworkJumbleState>(() => {
    const idx = resolveSavedBoardIndex(seedPool, savedState);
    return hydrateJumbleState(seedPool[idx] ?? puzzle, savedState, idx);
  });
  const deepCjHydratedForRef = useRef<string | null>(null);
  useEffect(() => {
    if (lazyLoading || deepCjHydratedForRef.current === puzzle.id) return;
    deepCjHydratedForRef.current = puzzle.id;
    const savedIdx = resolveSavedBoardIndex(seedPool, savedState);
    if (savedIdx >= baseSeedPool.length && savedIdx < seedPool.length) {
      const targetBoard = seedPool[savedIdx] ?? puzzle;
      const next = hydrateJumbleState(targetBoard, savedState, savedIdx);
      setState(next);
      stateRef.current = next;
      activePuzzleRef.current = targetBoard;
      solvedFiredRef.current = next.solved;
    }
  }, [baseSeedPool.length, lazyLoading, puzzle, savedState, seedPool]);

  const replayIndex = Math.min(Math.max(0, state.replayIndex ?? 0), Math.max(0, seedPool.length - 1));
  const activePuzzle = seedPool[replayIndex] ?? puzzle;
  const isSolvedNow = state.solved;
  const isLostNow = !isSolvedNow && state.status === 'lost';
  const allWordsSolved = state.solvedWordIndices.length >= activePuzzle.words.length;

  useStaleSolvedSelfHeal({
    externalSolved,
    isSolvedNow,
    healKey: `${puzzle.id}:${replayIndex}`,
    getEnvelope: () => withBoardSaveStamp({ ...stateRef.current, replayIndex }, activePuzzleRef.current.id),
    getProgressPercent: () => computeJumbleProgressPercent(stateRef.current, activePuzzleRef.current),
    onStateChange,
    paused: lazyLoading && (savedState?.replayIndex ?? 0) >= baseSeedPool.length,
  });

  const [shakingTarget, setShakingTarget] = useState<'punchline' | number | null>(null);
  const [noticeText, setNoticeText] = useState<string>('');

  const stateRef = useRef(state);
  stateRef.current = state;
  const activePuzzleRef = useRef(activePuzzle);
  activePuzzleRef.current = activePuzzle;
  const solvedFiredRef = useRef(isSolvedNow);
  const startedAtRef = useRef(Date.now());
  const prevSavedStateRef = useRef<ClockworkJumbleState | null | undefined>(savedState);
  const timersRef = useRef<number[]>([]);
  const rowRefs = useRef<Array<HTMLDivElement | null>>([]);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const punchlineCardRef = useRef<HTMLDivElement | null>(null);
  const prevFocusKeyRef = useRef<string>('word:0');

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

  const hydratedPuzzleIdRef = useRef<string>(puzzle.id);
  useEffect(() => {
    if (hydratedPuzzleIdRef.current === puzzle.id) return;
    hydratedPuzzleIdRef.current = puzzle.id;
    clearTimers();
    const idx = resolveSavedBoardIndex(seedPool, savedState);
    const targetBoard = seedPool[idx] ?? puzzle;
    const next = hydrateJumbleState(targetBoard, savedState, idx);
    setState(next);
    stateRef.current = next;
    activePuzzleRef.current = targetBoard;
    setShakingTarget(null);
    setNoticeText('');
    solvedFiredRef.current = next.solved;
    startedAtRef.current = Date.now();
    prevSavedStateRef.current = savedState;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [puzzle.id]);

  // Guard against external Shell Clear Page / Play Again deleting savedState directly
  useEffect(() => {
    const prevSaved = prevSavedStateRef.current;
    prevSavedStateRef.current = savedState;
    const hasProgress =
      stateRef.current.solved ||
      stateRef.current.status !== 'playing' ||
      stateRef.current.solvedWordIndices.length > 0 ||
      stateRef.current.wordInputs.some((w) => w.length > 0) ||
      stateRef.current.lockedWordSlots.some((arr) => arr.length > 0) ||
      stateRef.current.punchlineInput.length > 0 ||
      stateRef.current.lockedPunchlineSlots.length > 0 ||
      stateRef.current.hintsUsed > 0 ||
      stateRef.current.undoStack.length > 0 ||
      stateRef.current.replayIndex > 0 ||
      solvedFiredRef.current;
    if (prevSaved != null && savedState == null && hasProgress) {
      clearTimers();
      solvedFiredRef.current = false;
      setShakingTarget(null);
      setNoticeText('');
      startedAtRef.current = Date.now();
      const curIdx = Math.min(Math.max(0, stateRef.current.replayIndex ?? 0), Math.max(0, seedPool.length - 1));
      const curBoard = seedPool[curIdx] ?? activePuzzleRef.current ?? puzzle;
      clearBoardDraft(puzzle.id, curBoard.id);
      const fresh = createInitialJumbleState(curBoard, curIdx);
      stateRef.current = fresh;
      activePuzzleRef.current = curBoard;
      setState(fresh);
      onStateChange(withBoardSaveStamp(fresh, curBoard.id), 0);
    }
  }, [clearTimers, onStateChange, puzzle, savedState, seedPool]);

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
    (next: ClockworkJumbleState, boardOverride?: ClockworkJumbleData) => {
      const targetBoard = boardOverride ?? activePuzzleRef.current;
      const finalState: ClockworkJumbleState = {
        ...(next.solved
          ? { ...next, solvedBoardIds: appendSolvedBoardId(next.solvedBoardIds, targetBoard.id) }
          : next),
        boardId: targetBoard.id,
      };
      stateRef.current = finalState;
      activePuzzleRef.current = targetBoard;
      setState(finalState);
      onStateChange(
        withBoardSaveStamp(finalState, targetBoard.id),
        computeJumbleProgressPercent(finalState, targetBoard),
      );

      if (finalState.solved) {
        clearBoardDraft(puzzle.id, targetBoard.id);
        setNoticeText('');
        if (!solvedFiredRef.current) {
          solvedFiredRef.current = true;
          onPlayFoley('success_chime');
          notifyBoardSolved(onSolved, {
            puzzleId: puzzle.id,
            boardId: targetBoard.id,
            difficulty: targetBoard.difficulty,
            elapsedMs: Date.now() - startedAtRef.current,
            hintsUsed: finalState.hintsUsed,
            summaryLine: targetBoard.revealToast ?? CLOCKWORK_JUMBLE_WIT.winQuip,
          });
        }
      } else {
        solvedFiredRef.current = false;
      }
    },
    [onPlayFoley, onSolved, onStateChange, puzzle.id],
  );

  const processOutcome = useCallback(
    (outcome: JumbleSubmitOutcome | null, nextState: ClockworkJumbleState) => {
      if (!outcome) {
        if (nextState !== stateRef.current) {
          persistState(nextState);
        }
        return;
      }
      if (outcome.kind === 'ignored') {
        if (nextState !== stateRef.current) {
          stateRef.current = nextState;
          setState(nextState);
        }
        return;
      }
      if (outcome.kind === 'invalid-letter') {
        onPlayFoley('error_thud', { volume: 0.55 });
        setShakingTarget(outcome.target);
        schedule(() => setShakingTarget(null), 320);
        showNotice(`"${outcome.char}" isn't in the remaining tiles.`, 1600);
        return;
      }
      if (outcome.kind === 'word-solved') {
        onPlayFoley('reveal_pop', { pitchRate: 1.04 + nextState.solvedWordIndices.length * 0.06 });
        if (outcome.allWordsSolved) {
          showNotice(
            puzzle.id.startsWith('v4-') || activePuzzleRef.current.id.startsWith('v4-')
              ? 'Four courses plated—now unscramble the circled letters for the punchline!'
              : CLOCKWORK_JUMBLE_WIT.halfwayQuip,
            2400,
          );
        }
        persistState(nextState);
        return;
      }
      if (outcome.kind === 'word-wrong') {
        onPlayFoley('error_thud');
        setShakingTarget(outcome.wordIndex);
        schedule(() => setShakingTarget(null), 360);
        showNotice('Not quite that word — tap Backspace or rearrange.', 1800);
        persistState(nextState);
        return;
      }
      if (outcome.kind === 'punchline-solved') {
        persistState(nextState);
        return;
      }
      if (outcome.kind === 'punchline-wrong') {
        onPlayFoley('error_thud');
        setShakingTarget('punchline');
        schedule(() => setShakingTarget(null), 360);
        showNotice(
          puzzle.id.startsWith('v4-') || activePuzzleRef.current.id.startsWith('v4-')
            ? 'Not quite that dining-car pun—shuffle the circled letters and try again.'
            : CLOCKWORK_JUMBLE_WIT.wrongPunchQuip,
          2400,
        );
        persistState(nextState);
        return;
      }
      persistState(nextState);
    },
    [onPlayFoley, persistState, schedule, showNotice],
  );

  const keyStates = useMemo(
    () => computeJumbleKeyboardStates(state, activePuzzle),
    [activePuzzle, state],
  );

  // Publish Shell PaperKeyboard QWERTY spec with live remaining-pool letter filtering (zero native <input>!)
  useEffect(() => {
    onKeyboardSpecChange({
      kind: isSolvedNow || isLostNow ? 'none' : 'qwerty',
      keyStates,
      primaryActionLabel: 'ENTER',
      primaryActionId: 'ENTER',
    });
  }, [activePuzzle.id, isLostNow, isSolvedNow, keyStates, onKeyboardSpecChange, replayIndex]);

  // Full multi-step Undo & Redo (even post-solve!)
  useEffect(() => {
    onCapabilitiesChange({
      canUndo: state.undoStack.length > 0,
      canRedo: state.redoStack.length > 0,
      canHint: !isSolvedNow && !isLostNow,
      isZoomed: false,
    });
  }, [isLostNow, isSolvedNow, onCapabilitiesChange, state.redoStack.length, state.undoStack.length]);

  useEffect(() => {
    const boardTag = '';
    const isVol4Jumble = puzzle.id.startsWith('v4-') || activePuzzle.id.startsWith('v4-');
    if (isSolvedNow) {
      onContextStripChange({
        label: `JUMBLE${boardTag}`,
        text: activePuzzle.revealToast ?? CLOCKWORK_JUMBLE_WIT.winQuip,
        counter: '4/4 + PUN',
      });
    } else if (isLostNow) {
      onContextStripChange({
        label: `TRY AGAIN${boardTag}`,
        text: 'Secret pun stays locked — tap Try Again fresh!',
        counter: `${state.solvedWordIndices.length}/4`,
      });
    } else if (allWordsSolved) {
      onContextStripChange({
        label: `FINAL PUN${boardTag}`,
        text: isVol4Jumble
          ? 'Unscramble the circled dining-car letters for the punchline!'
          : 'Unscramble the circled brass gears for the punchline!',
        counter: '4/4 WORDS',
      });
    } else {
      onContextStripChange({
        label: `JUMBLE${boardTag}`,
        text: isVol4Jumble
          ? 'Unscramble 4 dining-car words to unlock the punchline.'
          : 'Unscramble 4 words to drop circled gears into the pun.',
        counter: `${state.solvedWordIndices.length}/4 WORDS`,
      });
    }
  }, [
    activePuzzle.id,
    activePuzzle.revealToast,
    allWordsSolved,
    isLostNow,
    isSolvedNow,
    onContextStripChange,
    puzzle.id,
    replayIndex,
    seedPool.length,
    state.solvedWordIndices.length,
  ]);

  // Subscribe cleanly to Shell QWERTY keyboardChannel
  useEffect(() => {
    return keyboardChannel.subscribe((ev) => {
      if (stateRef.current.status !== 'playing') return;
      const puz = activePuzzleRef.current;
      if (ev.type === 'char') {
        const { state: next, outcome } = appendJumbleChar(stateRef.current, puz, ev.value);
        if (next !== stateRef.current && outcome?.kind !== 'ignored') {
          onPlayFoley('ivory_tile_clack', { volume: 0.74 });
        }
        processOutcome(outcome, next);
      } else if (ev.type === 'backspace') {
        const next = backspaceJumble(stateRef.current, ev.clearWord);
        if (next !== stateRef.current) {
          onPlayFoley('key_backspace');
          persistState(next);
        }
      } else if (ev.type === 'action' && ev.id === 'ENTER') {
        const { state: next, outcome } = evaluateFocusedJumbleEntry(stateRef.current, puz);
        processOutcome(outcome, next);
      }
    });
  }, [keyboardChannel, onPlayFoley, persistState, processOutcome]);

  // Desktop PC keyboard ergonomics: Tab/Arrows switch Word 1..4 <-> Punchline, Space shuffles bank, A-Z/Backspace/Enter fallback outside BookShell
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
      if (stateRef.current.status !== 'playing') return;
      const puz = activePuzzleRef.current;

      if (e.key === 'Tab' || e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const dir = e.key === 'ArrowUp' || (e.key === 'Tab' && e.shiftKey) ? -1 : 1;
        const targets: Array<{ kind: 'word'; wordIndex: number } | { kind: 'punchline' }> = [
          ...puz.words
            .map((_, idx) => ({ kind: 'word' as const, wordIndex: idx }))
            .filter((t) => !stateRef.current.solvedWordIndices.includes(t.wordIndex)),
          { kind: 'punchline' as const },
        ];
        if (targets.length === 0) return;
        const curIdx = targets.findIndex((t) =>
          t.kind === 'punchline'
            ? stateRef.current.focus.kind === 'punchline'
            : stateRef.current.focus.kind === 'word' &&
              stateRef.current.focus.wordIndex === t.wordIndex,
        );
        const nextFocus = targets[(curIdx + dir + targets.length) % targets.length];
        onPlayFoley('ui_click');
        persistState(setJumbleFocus(stateRef.current, puz, nextFocus));
        return;
      }

      if (e.key === ' ' && stateRef.current.focus.kind === 'punchline') {
        e.preventDefault();
        onPlayFoley('page_flip');
        persistState(shuffleJumbleBank(stateRef.current));
        return;
      }

      if (/^[a-zA-Z]$/.test(e.key)) {
        e.preventDefault();
        const { state: next, outcome } = appendJumbleChar(stateRef.current, puz, e.key);
        if (next !== stateRef.current && outcome?.kind !== 'ignored') {
          onPlayFoley('ivory_tile_clack', { volume: 0.74 });
        }
        processOutcome(outcome, next);
      } else if (e.key === 'Backspace' || e.key === 'Delete') {
        e.preventDefault();
        const next = backspaceJumble(stateRef.current, false);
        if (next !== stateRef.current) {
          onPlayFoley('key_backspace');
          persistState(next);
        }
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const { state: next, outcome } = evaluateFocusedJumbleEntry(stateRef.current, puz);
        processOutcome(outcome, next);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onPlayFoley, persistState, processOutcome]);

  const handleRetrySet = useCallback(() => {
    clearTimers();
    solvedFiredRef.current = false;
    setShakingTarget(null);
    setNoticeText('');
    startedAtRef.current = Date.now();
    onPlayFoley('page_flip');
    const targetBoard = activePuzzleRef.current;
    clearBoardDraft(puzzle.id, targetBoard.id);
    const targetIdx = Math.min(
      Math.max(0, stateRef.current.replayIndex ?? 0),
      Math.max(0, seedPool.length - 1),
    );
    persistState(
      {
        ...createInitialJumbleState(targetBoard, targetIdx),
        ...(stateRef.current.solvedBoardIds?.length ? { solvedBoardIds: stateRef.current.solvedBoardIds } : {}),
      },
      targetBoard,
    );
  }, [clearTimers, onPlayFoley, persistState, seedPool.length]);

  const handleJumpToJumble = useCallback(
    (targetIdx: number) => {
      if (seedPool.length === 0) return;
      const clampedIdx = Math.min(Math.max(0, targetIdx), seedPool.length - 1);
      const curBoard = activePuzzleRef.current;
      const nextBoard = seedPool[clampedIdx] ?? puzzle;

      // Re-entering the exact same in-progress board MUST preserve solved words (never wipe 2/4 -> 0/4!)
      if (
        clampedIdx === (stateRef.current.replayIndex ?? 0) &&
        nextBoard.id === curBoard.id &&
        stateRef.current.status === 'playing' &&
        !stateRef.current.solved
      ) {
        return;
      }

      // Preserve in-progress words on the outgoing board so switching #3 -> #1 -> #3 restores progress!
      const curHasDraftProgress =
        !stateRef.current.solved &&
        stateRef.current.status === 'playing' &&
        (stateRef.current.solvedWordIndices.length > 0 ||
          stateRef.current.wordInputs.some((w) => w.length > 0) ||
          stateRef.current.punchlineInput.length > 0);
      if (curHasDraftProgress && curBoard.id !== nextBoard.id) {
        saveBoardDraft(puzzle.id, curBoard.id, stateRef.current);
      }

      const solvedIds = stateRef.current.solved
        ? appendSolvedBoardId(stateRef.current.solvedBoardIds, curBoard.id)
        : stateRef.current.solvedBoardIds ?? [];
      const restoredDraft = loadBoardDraft<ClockworkJumbleState>(puzzle.id, nextBoard.id);
      const nextState: ClockworkJumbleState = restoredDraft
        ? {
            ...hydrateJumbleState(nextBoard, restoredDraft, clampedIdx),
            replayIndex: clampedIdx,
            solvedBoardIds: solvedIds,
          }
        : { ...createInitialJumbleState(nextBoard, clampedIdx), solvedBoardIds: solvedIds };

      clearTimers();
      solvedFiredRef.current = nextState.solved;
      setShakingTarget(null);
      setNoticeText('');
      startedAtRef.current = Date.now();
      onPlayFoley('page_flip');
      persistState(nextState, nextBoard);
      const solvedSet = new Set(solvedIds);
      if (nextState.solved) solvedSet.add(nextBoard.id);
      publishBoardPoolSummary(puzzle.id, {
        currentIndex: clampedIdx,
        total: seedPool.length,
        items: seedPool.map((b, idx) => ({
          index: idx,
          id: b.id,
          title: sanitizeBoardTitle(b.title) || `Jumble #${idx + 1}`,
          difficulty: b.difficulty,
          solved: solvedSet.has(b.id),
        })),
      });
    },
    [clearTimers, onPlayFoley, persistState, puzzle, seedPool],
  );

  const handlePlayNextJumble = useCallback(() => {
    if (seedPool.length <= 1) return;
    const curIdx = Math.min(Math.max(0, stateRef.current.replayIndex ?? 0), seedPool.length - 1);
    const curBoard = activePuzzleRef.current;
    const mergedSolved = new Set<string>([
      ...(stateRef.current.solvedBoardIds ?? []),
      ...getSolvedBoardIdsForPuzzle(puzzle.id),
    ]);
    if (stateRef.current.solved) mergedSolved.add(curBoard.id);
    const nextIdx = pickNextSequentialBoardIndex(seedPool, curIdx, Array.from(mergedSolved));
    handleJumpToJumble(nextIdx);
  }, [handleJumpToJumble, puzzle.id, seedPool]);

  const mergedSolvedIds = useMemo(() => {
    const solvedSet = new Set<string>([
      ...(state.solvedBoardIds ?? []),
      ...getSolvedBoardIdsForPuzzle(puzzle.id),
    ]);
    if (isSolvedNow) solvedSet.add(activePuzzle.id);
    return Array.from(solvedSet);
  }, [activePuzzle.id, isSolvedNow, puzzle.id, state.solvedBoardIds]);

  const nextSequentialIdx = useMemo(
    () => pickNextSequentialBoardIndex(seedPool, replayIndex, mergedSolvedIds),
    [mergedSolvedIds, replayIndex, seedPool],
  );

  const cjSummaryItems = useMemo(() => {
    const solvedSet = new Set(mergedSolvedIds);
    return seedPool.map((b, idx) => ({
      index: idx,
      id: b.id,
      title: sanitizeBoardTitle(b.title) || `Jumble #${idx + 1}`,
      difficulty: b.difficulty,
      solved: solvedSet.has(b.id),
    }));
  }, [mergedSolvedIds, seedPool]);

  useBoardSessionBridge({
    puzzleId: puzzle.id,
    currentIndex: replayIndex,
    nextIndex: nextSequentialIdx,
    items: cjSummaryItems,
    isCurrentSolved: isSolvedNow,
    lazyLoading,
    onJumpToBoard: handleJumpToJumble,
  });

  useEffect(() => {
    registerHandle({
      requestHint() {
        const { state: next, revealedChar } = applyJumbleHint(
          stateRef.current,
          activePuzzleRef.current,
        );
        if (!revealedChar) return;
        onPlayFoley('hint_rustle');
        showNotice(`Hint: Placed "${revealedChar}" into the active slot.`, 1800);
        persistState(next);
      },
      undo() {
        if (stateRef.current.undoStack.length === 0) return;
        onPlayFoley('ui_click');
        persistState(undoJumble(stateRef.current));
      },
      redo() {
        if (stateRef.current.redoStack.length === 0) return;
        onPlayFoley('ui_click');
        persistState(redoJumble(stateRef.current));
      },
      reset() {
        handleRetrySet();
      },
      zoomReset() {
        // Fits natively
      },
    });
    return () => registerHandle(null);
  }, [handleRetrySet, onPlayFoley, persistState, registerHandle, showNotice]);

  const circledGears = useMemo(
    () => getUnlockedCircledGears(state, activePuzzle),
    [activePuzzle, state],
  );
  const orderedBankGears = useMemo(
    () => state.bankOrder.map((idx) => circledGears[idx]).filter(Boolean),
    [circledGears, state.bankOrder],
  );

  // Track which letters in the bank are already typed into punchlineInput so tapped brass tiles dim cleanly
  const usedBankIndices = useMemo(() => {
    const used = new Set<number>();
    const typed = state.punchlineInput.split('');
    for (const ch of typed) {
      const match = orderedBankGears.find((g) => g.unlocked && g.letter === ch && !used.has(g.bankIdx));
      if (match) used.add(match.bankIdx);
    }
    return used;
  }, [orderedBankGears, state.punchlineInput]);

  // Auto-scroll focused word row or final punchline card into view when focus transitions
  useEffect(() => {
    const focusKey =
      state.focus.kind === 'punchline' ? 'punchline' : `word:${state.focus.wordIndex}`;
    if (focusKey === prevFocusKeyRef.current) return;
    prevFocusKeyRef.current = focusKey;
    const targetEl =
      state.focus.kind === 'punchline'
        ? punchlineCardRef.current
        : rowRefs.current[state.focus.wordIndex] ?? null;
    if (targetEl && typeof targetEl.scrollIntoView === 'function') {
      targetEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [state.focus]);

  // Reset stage scroll back to top on solve / fresh board so the top walnut bezel is never clipped
  useEffect(() => {
    if (
      isSolvedNow ||
      (state.solvedWordIndices.length === 0 &&
        state.focus.kind === 'word' &&
        state.focus.wordIndex === 0)
    ) {
      const stage = stageRef.current;
      if (stage) {
        stage.scrollTop = 0;
      }
    }
  }, [isSolvedNow, replayIndex, state.focus, state.solvedWordIndices.length]);

  const isTight = viewportMode === 'portrait-tight';
  const isLandscape = viewportMode === 'landscape';
  const punchTotalLen = getCanonicalPunchlineLetters(activePuzzle).length;
  const tileSizeW = isTight ? 40 : 44;
  const tileSizeH = isTight ? 28 : 40;
  const slotSizeW = isTight ? 34 : 38;
  const slotSizeH = isTight ? 24 : isLandscape ? 32 : 34;

  return (
    <div
      ref={stageRef}
      data-jumble-stage="true"
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'flex-start',
        gap: isTight ? '3px' : isLandscape ? '6px' : '8px',
        width: '100%',
        height: '100%',
        paddingTop: isTight ? '2px' : isLandscape ? '4px' : '6px',
        paddingBottom: isTight ? '8px' : '12px',
        paddingLeft: isTight ? '5px' : '8px',
        paddingRight: isTight ? '5px' : '8px',
        boxSizing: 'border-box',
        backgroundColor: PUZZLE_CSS_TOKENS.paper,
        color: PUZZLE_CSS_TOKENS.ink,
        fontFamily: PRINT_TYPOGRAPHY.uiFamily,
        userSelect: 'none',
        overflowY: 'auto',
        overflowX: 'hidden',
      }}
    >
      <style>{`
        @keyframes fb-cj-shake {
          0%, 100% { transform: translateX(0); }
          25% { transform: translateX(-6px); }
          50% { transform: translateX(6px); }
          75% { transform: translateX(-4px); }
        }
      `}</style>

      {/* Top: 4 Stacked Scrambled Brass-Gear Word Cards inside Walnut & Brass Collector Tray */}
      <div
        data-bezel="walnut-brass"
        style={{
          width: '100%',
          maxWidth: '420px',
          padding: isTight ? '2px' : isLandscape ? '4px' : '6px',
          boxSizing: 'border-box',
          background: 'linear-gradient(155deg, #3D2B1F 0%, #2A1D15 55%, #37261A 100%)',
          borderWidth: '2px',
          borderStyle: 'solid',
          borderColor: '#C9A045',
          boxShadow:
            'inset 0 1px 0 rgba(255, 240, 198, 0.28), 0 0 0 1.5px #735318, 0 6px 16px rgba(28, 27, 25, 0.2)',
          flexShrink: 0,
        }}
      >
        <div
          style={{
            backgroundColor: '#FAF6EC',
            borderWidth: '1px',
            borderStyle: 'solid',
            borderColor: '#9B7426',
            padding: isTight ? '2px 4px' : isLandscape ? '4px 5px' : '6px 7px',
            boxSizing: 'border-box',
            display: 'flex',
            flexDirection: 'column',
            gap: isTight ? '2px' : isLandscape ? '5px' : '6px',
          }}
        >
          {activePuzzle.words.map((item, wIdx) => {
            const wordSolved = state.solvedWordIndices.includes(wIdx);
            const isActive =
              state.status === 'playing' && state.focus.kind === 'word' && state.focus.wordIndex === wIdx;
            const inputStr = wordSolved ? item.word.toUpperCase() : state.wordInputs[wIdx] ?? '';
            const lockedSlots = state.lockedWordSlots[wIdx] ?? [];
            const isShaking = shakingTarget === wIdx;

            // Compute used letter counts so tapping scrambled brass tiles dims used tiles cleanly
            const usedScramblePositions = new Set<number>();
            if (!wordSolved) {
              const letters = item.scrambled.toUpperCase().split('');
              for (const typedCh of inputStr) {
                const pos = letters.findIndex((c, idx) => c === typedCh && !usedScramblePositions.has(idx));
                if (pos >= 0) usedScramblePositions.add(pos);
              }
            }

            return (
              <div
                key={wIdx}
                ref={(el) => {
                  rowRefs.current[wIdx] = el;
                }}
                data-jumble-row={wIdx}
                data-jumble-word-solved={wordSolved ? 'true' : 'false'}
                onClick={() => {
                  if (!wordSolved && state.status === 'playing') {
                    onPlayFoley('ui_click');
                    persistState(setJumbleFocus(stateRef.current, activePuzzle, { kind: 'word', wordIndex: wIdx }));
                  }
                }}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: isTight ? '2px' : isLandscape ? '4px' : '5px',
                  padding: isTight ? '1.5px 4px' : isLandscape ? '4px 4px' : '5px 6px',
                  boxSizing: 'border-box',
                  width: '100%',
                  backgroundColor: wordSolved
                    ? '#E6F3EB'
                    : isActive
                      ? '#F7ECD1'
                      : 'transparent',
                  borderLeftWidth: '3px',
                  borderLeftStyle: 'solid',
                  borderLeftColor: wordSolved
                    ? PRINT_PALETTE.pressGreen
                    : isActive
                      ? PRINT_PALETTE.cobalt
                      : '#C9BEA7',
                  cursor: wordSolved ? 'default' : 'pointer',
                  animation: isShaking ? 'fb-cj-shake 340ms ease-in-out' : 'none',
                }}
              >
                {/* Line 1: Scrambled Brass Clue Tiles (stacked cleanly ABOVE answer slots — >= 40px finger targets!) */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: isTight ? '4px' : '5px',
                    width: '100%',
                    flexWrap: 'nowrap',
                  }}
                >
                  {item.scrambled.toUpperCase().split('').map((ch, sIdx) => {
                    const consumed = wordSolved || usedScramblePositions.has(sIdx);
                    return (
                      <button
                        key={sIdx}
                        type="button"
                        disabled={consumed || state.status !== 'playing'}
                        data-jumble-tile={`${wIdx}:${sIdx}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (consumed || state.status !== 'playing') return;
                          const focused = setJumbleFocus(stateRef.current, activePuzzle, {
                            kind: 'word',
                            wordIndex: wIdx,
                          });
                          const { state: next, outcome } = appendJumbleChar(focused, activePuzzle, ch, true);
                          if (next !== focused && outcome?.kind !== 'ignored') {
                            onPlayFoley('ivory_tile_clack', { volume: 0.74 });
                          }
                          processOutcome(outcome, next);
                        }}
                        style={{
                          width: `${tileSizeW}px`,
                          minWidth: `${tileSizeW}px`,
                          height: `${tileSizeH}px`,
                          minHeight: `${tileSizeH}px`,
                          padding: 0,
                          boxSizing: 'border-box',
                          borderWidth: '1.5px',
                          borderStyle: 'solid',
                          borderColor: consumed ? '#D4CBB8' : '#9B7426',
                          borderRadius: '3px',
                          backgroundColor: consumed ? '#EFE9DA' : '#F3E4BE',
                          color: consumed ? '#9A9182' : PUZZLE_CSS_TOKENS.ink,
                          fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                          fontSize: isTight ? '14px' : '16px',
                          fontWeight: 800,
                          lineHeight: 1,
                          cursor: consumed ? 'default' : 'pointer',
                        }}
                      >
                        {ch}
                      </button>
                    );
                  })}
                </div>

                {/* Line 2: Engraved Answer Slots with Circled Antique-Brass Gear Rings & Hint-Locked Gold */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: isTight ? '5px' : '6px',
                    width: '100%',
                  }}
                >
                  {Array.from({ length: item.word.length }, (_, cIdx) => {
                    const isCircled = item.circledIndices.includes(cIdx);
                    const ch = inputStr[cIdx] ?? '';
                    const isHintLocked = !wordSolved && lockedSlots.includes(cIdx);
                    const isCaret = isActive && cIdx === inputStr.length;
                    return (
                      <span
                        key={cIdx}
                        data-jumble-slot={`${wIdx}:${cIdx}`}
                        data-circled-slot={isCircled ? 'true' : undefined}
                        data-hint-locked={isHintLocked ? 'true' : undefined}
                        style={{
                          width: `${isCircled ? slotSizeH : slotSizeW}px`,
                          height: `${slotSizeH}px`,
                          boxSizing: 'border-box',
                          borderRadius: isCircled ? '50%' : '3px',
                          borderWidth: isHintLocked || isCircled ? '2px' : '1.5px',
                          borderStyle: 'solid',
                          borderColor: wordSolved
                            ? isCircled
                              ? '#C9A045'
                              : PRINT_PALETTE.pressGreen
                            : isHintLocked
                              ? '#B8860B'
                              : isCaret
                                ? PRINT_PALETTE.cobalt
                                : isCircled
                                  ? '#9B7426'
                                  : '#ACA08C',
                          backgroundColor: wordSolved
                            ? isCircled
                              ? '#F9E7B2'
                              : '#FFFFFF'
                            : isHintLocked
                              ? '#FBF0CC'
                              : isCircled
                                ? '#FBF4E2'
                                : PUZZLE_CSS_TOKENS.paper,
                          boxShadow: isHintLocked ? 'inset 0 0 0 1px #EAD07E' : 'none',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                          fontSize: isTight ? '14px' : '16px',
                          fontWeight: 800,
                          color: wordSolved
                            ? PRINT_PALETTE.pressGreen
                            : isHintLocked
                              ? '#5A3E10'
                              : PUZZLE_CSS_TOKENS.ink,
                        }}
                      >
                        {ch}
                      </span>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom: Witty Pun Riddle Card & Circled Brass Gear Tray */}
      <div
        ref={punchlineCardRef}
        data-jumble-punchline-card="true"
        style={{
          width: '100%',
          maxWidth: '420px',
          padding: isTight ? '3px 6px' : isLandscape ? '6px 8px' : '8px 10px',
          boxSizing: 'border-box',
          backgroundColor: PUZZLE_CSS_TOKENS.paperWarm,
          borderWidth: '1.5px',
          borderStyle: 'solid',
          borderColor: state.focus.kind === 'punchline' && !isSolvedNow ? PRINT_PALETTE.cobalt : '#C9A045',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: isTight ? '2px' : '5px',
          flexShrink: 0,
        }}
      >
        <div
          style={{
            fontFamily: PRINT_TYPOGRAPHY.displayFamily,
            fontSize: isTight ? '12px' : '13px',
            fontStyle: 'italic',
            fontWeight: 600,
            color: PUZZLE_CSS_TOKENS.ink,
            textAlign: 'center',
            lineHeight: isTight ? 1.18 : 1.28,
          }}
        >
          {activePuzzle.riddleSetup}
        </div>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '6px',
            fontSize: '12px',
            fontWeight: 800,
            color: '#5A3E10',
            textAlign: 'center',
            lineHeight: isTight ? 1.15 : 1.25,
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
                  padding: '0px 5px',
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
          <span>{activePuzzle.punchlinePrompt}</span>
        </div>

        {/* Multi-Word Pun Answer Slots (strictly hidden on loss — zero spoilers!) */}
        <div
          data-jumble-punchline-slots="true"
          onClick={() => {
            if (state.status === 'playing') {
              onPlayFoley('ui_click');
              persistState(setJumbleFocus(stateRef.current, activePuzzle, { kind: 'punchline' }));
            }
          }}
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '10px',
            padding: isTight ? '0' : '2px 0',
            cursor: state.status === 'playing' ? 'pointer' : 'default',
            animation: shakingTarget === 'punchline' ? 'fb-cj-shake 340ms ease-in-out' : 'none',
          }}
        >
          {(() => {
            let offset = 0;
            const visibleLetters = isSolvedNow
              ? getCanonicalPunchlineLetters(activePuzzle)
              : isLostNow
                ? ''
                : state.punchlineInput;
            const slotW = punchTotalLen >= 8 ? 28 : 32;
            return activePuzzle.punchlinePattern.map((len, gIdx) => {
              const start = offset;
              offset += len;
              return (
                <div key={gIdx} style={{ display: 'inline-flex', gap: '4px' }}>
                  {Array.from({ length: len }, (_, cIdx) => {
                    const globalIdx = start + cIdx;
                    const ch = visibleLetters[globalIdx] ?? '';
                    const isHintLocked =
                      !isSolvedNow && !isLostNow && state.lockedPunchlineSlots.includes(globalIdx);
                    const isCaret =
                      state.status === 'playing' &&
                      state.focus.kind === 'punchline' &&
                      globalIdx === state.punchlineInput.length;
                    return (
                      <span
                        key={cIdx}
                        data-hint-locked={isHintLocked ? 'true' : undefined}
                        style={{
                          width: `${slotW}px`,
                          height: isTight ? '22px' : '30px',
                          borderBottomWidth: '2.5px',
                          borderBottomStyle: 'solid',
                          borderBottomColor: isSolvedNow
                            ? PRINT_PALETTE.pressGreen
                            : isHintLocked
                              ? '#B8860B'
                              : isCaret
                                ? PRINT_PALETTE.cobalt
                                : '#735318',
                          backgroundColor: isHintLocked ? '#FBF0CC' : 'transparent',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                          fontSize: isTight ? '14px' : '16px',
                          fontWeight: 900,
                          color: isSolvedNow
                            ? PRINT_PALETTE.pressGreen
                            : isHintLocked
                              ? '#5A3E10'
                              : PUZZLE_CSS_TOKENS.ink,
                        }}
                      >
                        {ch}
                      </span>
                    );
                  })}
                </div>
              );
            });
          })()}
        </div>

        {/* Circled Brass Gear Letter Bank + Shuffle Button ([P0-VETO4-360-JUMBLE]: expand on tight phones once words are solved or punchline focused!) */}
        {state.status === 'playing' && (!isTight || allWordsSolved || state.focus.kind === 'punchline') && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexWrap: 'wrap',
              gap: isTight ? '4px' : '5px',
              marginTop: '2px',
            }}
          >
            {orderedBankGears.map((g) => {
              const isUsed = usedBankIndices.has(g.bankIdx);
              return (
                <button
                  key={g.bankIdx}
                  type="button"
                  disabled={!g.unlocked || isUsed}
                  data-bank-gear={g.bankIdx}
                  onClick={() => {
                    if (!g.unlocked || isUsed) return;
                    const focused = setJumbleFocus(stateRef.current, activePuzzle, { kind: 'punchline' });
                    const { state: next, outcome } = appendJumbleChar(focused, activePuzzle, g.letter, true);
                    if (next !== focused && outcome?.kind !== 'ignored') {
                      onPlayFoley('ivory_tile_clack', { volume: 0.74 });
                    }
                    processOutcome(outcome, next);
                  }}
                  style={{
                    minWidth: '44px',
                    minHeight: '44px',
                    borderRadius: '50%',
                    borderWidth: '1.5px',
                    borderStyle: 'solid',
                    borderColor: g.unlocked && !isUsed ? '#9B7426' : '#CFC5B2',
                    backgroundColor: !g.unlocked
                      ? '#ECE5D5'
                      : isUsed
                        ? '#E5DDD0'
                        : '#F9E7B2',
                    color: g.unlocked && !isUsed ? '#5A3E10' : '#9A9182',
                    fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                    fontSize: '15px',
                    fontWeight: 900,
                    cursor: g.unlocked && !isUsed ? 'pointer' : 'default',
                  }}
                >
                  {g.unlocked ? g.letter : '?'}
                </button>
              );
            })}
            <button
              type="button"
              data-jumble-shuffle="true"
              onClick={() => {
                onPlayFoley('page_flip');
                persistState(shuffleJumbleBank(stateRef.current));
              }}
              style={{
                minHeight: '44px',
                padding: '0 10px',
                borderWidth: '1.5px',
                borderStyle: 'solid',
                borderColor: '#9B7426',
                backgroundColor: '#EFE4CE',
                color: '#5A3E10',
                fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                fontSize: '12px',
                fontWeight: 800,
                cursor: 'pointer',
              }}
            >
              Shuffle
            </button>
          </div>
        )}

        {/* Notice / Zero-Spoiler Try Again / Next Jumble */}
        {noticeText && (
          <div
            aria-live="polite"
            data-jumble-notice="true"
            style={{
              fontSize: '12px',
              fontWeight: 700,
              color: PRINT_PALETTE.vermilion,
              textAlign: 'center',
            }}
          >
            {noticeText}
          </div>
        )}

        {(isSolvedNow || isLostNow) && (
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '8px', marginTop: '2px' }}>
            {isLostNow && (
              <button
                type="button"
                data-jumble-retry="true"
                onClick={handleRetrySet}
                style={{
                  minHeight: '44px',
                  padding: '0 16px',
                  borderWidth: '1.5px',
                  borderStyle: 'solid',
                  borderColor: PRINT_PALETTE.vermilion,
                  backgroundColor: PRINT_PALETTE.vermilion,
                  color: PRINT_PALETTE.inkOnAccent,
                  fontFamily: PRINT_TYPOGRAPHY.uiFamily,
                  fontSize: '13px',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                Try Again
              </button>
            )}
            {seedPool.length > 1 && (() => {
              const nextBoard = seedPool[nextSequentialIdx];
              const allSolved = seedPool.every((b) => mergedSolvedIds.includes(b.id));
              return (
                <button
                  type="button"
                  data-jumble-next="true"
                  data-next-puzzle-btn={isSolvedNow ? 'true' : undefined}
                  data-next-board-id={nextBoard?.id}
                  data-next-board-index={nextSequentialIdx}
                  data-next-difficulty={nextBoard?.difficulty ?? 'medium'}
                  onClick={handlePlayNextJumble}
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
                    cursor: 'pointer',
                  }}
                >
                  {isLostNow
                    ? 'Try Another Board →'
                    : allSolved
                      ? 'Replay Jumble (#1) →'
                      : `Next Jumble (#${nextSequentialIdx + 1}) →`}
                </button>
              );
            })()}
          </div>
        )}
      </div>
    </div>
  );
};
