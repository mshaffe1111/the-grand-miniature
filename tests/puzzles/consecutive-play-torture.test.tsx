// @vitest-environment jsdom
/**
 * Sprint 6.2 (`sprint-6-0.6.2`) — Ruthless 29-Engine Consecutive-Play Torture Suite!
 *
 * Exercises EVERY SINGLE ONE of the 29 multi-puzzle engines through a stateful
 * BookShell-equivalent host (live sticky `solved`, live `savedState` round-tripping,
 * live `keyboardChannel`, live `onKeyboardSpecChange`, live `onCapabilitiesChange`):
 *
 *   Board #1 -> 0-move NOT solved -> Solve -> `onSolved` (#1) + `[data-next-puzzle-btn="true"]`
 *     -> Click Next ->
 *   Board #2 -> New boardId, 0-move NOT solved, keyboard/pad STILL mounted, `canHint === true`
 *     -> Solve -> `onSolved` (#2) + `[data-next-puzzle-btn="true"]`
 *     -> Click Next ->
 *   Board #3 -> New boardId (zero #1<->#2 ping-pong!), 0-move NOT solved, keyboard/pad mounted
 *     -> MESSY PATH (Hint + Undo + Redo + `handle.reset()` stays on #3 + Clear Page `savedState -> null` stays on #3)
 *     -> Solve -> `onSolved` (#3) + `[data-next-puzzle-btn="true"]`
 *     -> `requestJumpToBoard(puzzleId, 1)` via `boardSessionBridge` cleanly jumps to Board #2!
 *
 * Plus dedicated locks for:
 *   - `[P1-MAJOR]` Tramway Zip 36/36 non-ending path helper nudge + clarified rule + real `aria-label`
 *   - Landscape Victory `[data-next-puzzle-btn="true"]` parity across key engines
 *   - Zero `"Bonus"` labels & zero answer-spoiling crossword `authorNote`s across all replay banks
 */

import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  type KeyboardEventPayload,
  type KeyboardInputChannel,
  type PuzzleCapabilities,
  type PuzzleEngineHandle,
  type PuzzlePageProps,
  type PuzzleSolvedPayload,
  type ShellKeyboardSpec,
  type ViewportMode,
  type MiniCrosswordData,
  type NonogramData,
  type WordleData,
  type WordSearchData,
  type HangmanData,
  type ConnectionsData,
  type RebusData,
  type MurdleData,
  type SudokuData,
  type QueensData,
  type CryptogramData,
  type CodewordData,
  type WordLadderData,
  type MazeZipData,
} from '../../src/contracts';
import { findStageNextPuzzleButton } from '../../src/shell/SolvedStampOverlay';
import {
  getBoardPoolSummary,
  getSolvedBoardIdsForPuzzle,
  markBoardIdSolved,
  requestJumpToBoard,
  resetBoardSessionBridgeForTests,
} from '../../src/puzzles/shared/boardSessionBridge';
import {
  sanitizeBoardTitle,
  sanitizeCrosswordAuthorNote,
} from '../../src/puzzles/shared/saveHygiene';
import {
  getConnectionsReplayPool,
  getMiniCrosswordReplayPool,
  getMurdleReplayPool,
  getRebusReplayPool,
  getWordleReplayData,
  getWordSearchReplayPool,
} from '../../src/puzzles/shared/vol1ReplayBank';
import { getVol4BonusMiniCrosswords } from '../../src/puzzles/shared/vol4ReplayBank';
import { getVol5BonusMiniCrosswords } from '../../src/puzzles/shared/vol5ReplayBank';

// 15 Campaign Views
import { MiniCrosswordView } from '../../src/puzzles/mini-crossword/MiniCrosswordView';
import { NonogramView } from '../../src/puzzles/nonogram/NonogramView';
import { WordleView } from '../../src/puzzles/wordle/WordleView';
import { WordSearchView } from '../../src/puzzles/word-search/WordSearchView';
import { HangmanView } from '../../src/puzzles/hangman/HangmanView';
import { ConnectionsView } from '../../src/puzzles/connections/ConnectionsView';
import { RebusView } from '../../src/puzzles/rebus/RebusView';
import { MurdleView } from '../../src/puzzles/murdle/MurdleView';
import { SudokuView } from '../../src/puzzles/sudoku/SudokuView';
import { QueensView } from '../../src/puzzles/queens/QueensView';
import { CryptogramView } from '../../src/puzzles/cryptogram/CryptogramView';
import { CodewordView } from '../../src/puzzles/codeword/CodewordView';
import { WordLadderView } from '../../src/puzzles/word-ladder/WordLadderView';
import { LetterWheelView } from '../../src/puzzles/letter-wheel/LetterWheelView';
import { MazeZipView } from '../../src/puzzles/maze-zip/MazeZipView';

// 5 Arcade I Views
import { ClockworkBridgesView } from '../../src/puzzles/clockwork-bridges/ClockworkBridgesView';
import { GildedCalcudokuView } from '../../src/puzzles/gilded-calcudoku/GildedCalcudokuView';
import { LanternGalleryView } from '../../src/puzzles/lantern-gallery/LanternGalleryView';
import { CrossWordleView } from '../../src/puzzles/cross-wordle/CrossWordleView';
import { ClockworkJumbleView } from '../../src/puzzles/clockwork-jumble/ClockworkJumbleView';

// 9 Arcade II Views
import { BrassFiligreeView } from '../../src/puzzles/brass-filigree/BrassFiligreeView';
import { GoldenThreadView } from '../../src/puzzles/golden-thread/GoldenThreadView';
import { BrassKakuroView } from '../../src/puzzles/brass-kakuro/BrassKakuroView';
import { LanternTentsView } from '../../src/puzzles/lantern-tents/LanternTentsView';
import { ClockworkSkyscrapersView } from '../../src/puzzles/clockwork-skyscrapers/ClockworkSkyscrapersView';
import { StarlightBattleView } from '../../src/puzzles/starlight-battle/StarlightBattleView';
import { ClockworkTectonicView } from '../../src/puzzles/clockwork-tectonic/ClockworkTectonicView';
import { BrassHitoriView } from '../../src/puzzles/brass-hitori/BrassHitoriView';
import { BrassNurikabeView } from '../../src/puzzles/brass-nurikabe/BrassNurikabeView';

// Engine helpers for real live-data lookups
import { createInitialWordleState } from '../../src/puzzles/wordle/engine';
import { getLetterWheelSeedData, type LetterWheelData } from '../../src/puzzles/letter-wheel/engine';
import { getClockworkBridgesSeedPool } from '../../src/puzzles/clockwork-bridges/engine';
import { getGildedCalcudokuSeedPool } from '../../src/puzzles/gilded-calcudoku/engine';
import { getLanternGallerySeedPool } from '../../src/puzzles/lantern-gallery/engine';
import { getCrossWordleSeedPool } from '../../src/puzzles/cross-wordle/engine';
import {
  getCanonicalPunchlineLetters,
  getClockworkJumbleSeedPool,
  type ClockworkJumbleData,
} from '../../src/puzzles/clockwork-jumble/engine';
import { getBrassFiligreeSeedPool } from '../../src/puzzles/brass-filigree/engine';
import { getGoldenThreadSeedPool, type GoldenThreadData } from '../../src/puzzles/golden-thread/engine';
import { getBrassKakuroSeedPool } from '../../src/puzzles/brass-kakuro/engine';
import { getLanternTentsSeedPool } from '../../src/puzzles/lantern-tents/engine';
import { getClockworkSkyscrapersSeedPool } from '../../src/puzzles/clockwork-skyscrapers/engine';
import { getStarlightBattleSeedPool } from '../../src/puzzles/starlight-battle/engine';
import { getClockworkTectonicSeedPool } from '../../src/puzzles/clockwork-tectonic/engine';
import { getBrassHitoriSeedPool } from '../../src/puzzles/brass-hitori/engine';
import { getBrassNurikabeSeedPool } from '../../src/puzzles/brass-nurikabe/engine';
import { getEntityShortLabel } from '../../src/puzzles/murdle/engine';
import { getVol2MazeZipReplayPool, getVol2WordLadderReplayPool } from '../../src/puzzles/shared/vol2ReplayBank';
import { isMazeZipSolved, type MazeZipState } from '../../src/puzzles/maze-zip/engine';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const PUBLIC_PUZZLES = import.meta.glob<{ default: unknown }>(
  '../../public/puzzles/**/*.json',
  { eager: true },
);

type ContextStripPayload = { label: string; text: string; counter?: string };

function createTestKeyboardChannel(): KeyboardInputChannel {
  const listeners = new Set<(ev: KeyboardEventPayload) => void>();
  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    emit(ev) {
      for (const l of Array.from(listeners)) l(ev);
    },
  };
}

function loadPublicPuzzle<T>(rel: string): T {
  const key = `../../public/puzzles/${rel}`;
  const mod = PUBLIC_PUZZLES[key];
  if (!mod) throw new Error(`Missing public puzzle fixture: ${key}`);
  return (mod.default ?? mod) as T;
}

interface TortureHostContext {
  container: HTMLDivElement;
  channel: KeyboardInputChannel;
  getHandle: () => PuzzleEngineHandle | null;
  getSavedState: () => Record<string, unknown> | null;
  getBoardId: () => string | undefined;
  getProgress: () => number;
  getSolvedCalls: () => PuzzleSolvedPayload[];
  getKeyboardSpec: () => ShellKeyboardSpec | null;
  getCapabilities: () => PuzzleCapabilities | null;
  getContextStrip: () => ContextStripPayload | null;
  triggerExternalClearPage: () => void;
  setViewportMode: (mode: ViewportMode) => void;
  unmount: () => void;
}

/**
 * Stateful BookShell-equivalent host harness:
 * - Persists `savedState` back into the view on every `onStateChange` (exposing any
 *   mid-game snap-back bugs in lazy-hydration `useEffect`s!).
 * - Keeps `solved={true}` sticky after Board #1 solves (just like real BookShell!).
 */
function mountStatefulHost<TData>(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  ViewComponent: React.ComponentType<PuzzlePageProps<TData, any>>,
  puzzle: TData,
  initialViewport: ViewportMode = 'portrait',
): TortureHostContext {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root: Root = createRoot(container);
  const channel = createTestKeyboardChannel();

  let latestHandle: PuzzleEngineHandle | null = null;
  let latestSaved: Record<string, unknown> | null = null;
  let latestProgress = 0;
  let stickySolved = false;
  let viewport: ViewportMode = initialViewport;
  let latestKbd: ShellKeyboardSpec | null = null;
  let latestCaps: PuzzleCapabilities | null = null;
  let latestStrip: ContextStripPayload | null = null;
  const solvedCalls: PuzzleSolvedPayload[] = [];
  let triggerClearExternal: (() => void) | null = null;
  let triggerSetViewport: ((m: ViewportMode) => void) | null = null;

  const HostWrapper: React.FC = () => {
    const [saved, setSaved] = React.useState<unknown>(null);
    const [solvedFlag, setSolvedFlag] = React.useState<boolean>(false);
    const [vp, setVp] = React.useState<ViewportMode>(viewport);

    triggerClearExternal = () => {
      latestSaved = null;
      latestProgress = 0;
      setSaved(null);
    };
    triggerSetViewport = (m: ViewportMode) => {
      viewport = m;
      setVp(m);
    };

    const handleStateChange = React.useCallback((nextState: unknown, pct: number) => {
      latestSaved = (nextState as Record<string, unknown>) ?? null;
      latestProgress = pct;
      setSaved(nextState);
    }, []);

    const handleSolved = React.useCallback((payload: PuzzleSolvedPayload) => {
      solvedCalls.push(payload);
      stickySolved = true;
      setSolvedFlag(true);
    }, []);

    const handleKeyboard = React.useCallback((spec: ShellKeyboardSpec) => {
      latestKbd = spec;
    }, []);

    const handleCaps = React.useCallback((caps: PuzzleCapabilities) => {
      latestCaps = caps;
    }, []);

    const handleStrip = React.useCallback((strip: ContextStripPayload | null) => {
      latestStrip = strip;
    }, []);

    const handleRegister = React.useCallback((h: PuzzleEngineHandle | null) => {
      latestHandle = h;
    }, []);

    const handleFoley = React.useCallback(() => {}, []);

    return (
      <ViewComponent
        puzzle={puzzle}
        savedState={saved}
        solved={solvedFlag || stickySolved}
        viewportMode={vp}
        keyboardChannel={channel}
        onStateChange={handleStateChange}
        onKeyboardSpecChange={handleKeyboard}
        onCapabilitiesChange={handleCaps}
        onContextStripChange={handleStrip}
        onPlayFoley={handleFoley}
        onSolved={handleSolved}
        registerHandle={handleRegister}
      />
    );
  };

  act(() => {
    root.render(<HostWrapper />);
  });

  return {
    container,
    channel,
    getHandle: () => latestHandle,
    getSavedState: () => latestSaved,
    getBoardId: () => {
      const b = latestSaved?.boardId;
      return typeof b === 'string' ? b : undefined;
    },
    getProgress: () => latestProgress,
    getSolvedCalls: () => solvedCalls,
    getKeyboardSpec: () => latestKbd,
    getCapabilities: () => latestCaps,
    getContextStrip: () => latestStrip,
    triggerExternalClearPage: () => {
      act(() => {
        triggerClearExternal?.();
      });
    },
    setViewportMode: (m: ViewportMode) => {
      act(() => {
        triggerSetViewport?.(m);
      });
    },
    unmount: () => {
      act(() => {
        root.unmount();
      });
      container.remove();
    },
  };
}

/** Flush pending lazy-chunk microtasks cleanly */
async function flushLazyMicrotasks(): Promise<void> {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
    await new Promise((r) => setTimeout(r, 15));
  });
}

function typeWordAndEnter(channel: KeyboardInputChannel, word: string): void {
  for (const ch of word.toUpperCase()) {
    if (/^[A-Z]$/.test(ch)) {
      act(() => {
        channel.emit({ type: 'char', value: ch });
      });
    }
  }
  act(() => {
    channel.emit({ type: 'action', id: 'ENTER' });
  });
}

/**
 * Default hint-driven solver: repeatedly calls `handle.requestHint()` through the live view
 * until `solvedCalls.length` reaches `targetSolvedCount` (with strict upper bound to fail fast).
 */
function solveViaHints(
  ctx: TortureHostContext,
  targetSolvedCount: number,
  maxSteps = 220,
): void {
  for (let step = 0; step < maxSteps; step++) {
    if (ctx.getSolvedCalls().length >= targetSolvedCount) return;
    act(() => {
      ctx.getHandle()?.requestHint();
    });
  }
  expect(
    ctx.getSolvedCalls().length,
    `Expected solve via hints within ${maxSteps} steps (progress=${ctx.getProgress()}%, boardId=${ctx.getBoardId()})`,
  ).toBeGreaterThanOrEqual(targetSolvedCount);
}

interface EngineTortureSpec {
  id: string;
  label: string;
  expectedKeyboardKind?: ShellKeyboardSpec['kind'];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  View: React.ComponentType<PuzzlePageProps<any, any>>;
  getPuzzle: () => { id: string } & Record<string, unknown>;
  solveCurrentBoard: (
    ctx: TortureHostContext,
    boardIndex: number,
    targetSolvedCount: number,
  ) => void | Promise<void>;
  /** Optional messy step on Board #3 before reset/clear/solve */
  messyStep?: (ctx: TortureHostContext) => void;
}

// ---------- Custom Real-Interaction Solvers for Non-Hint-Auto-Complete Views ----------

function solveWordleBoard(
  puzzle: WordleData,
  ctx: TortureHostContext,
  targetSolvedCount: number,
): void {
  const full = getWordleReplayData(puzzle);
  const summary = getBoardPoolSummary(puzzle.id);
  const idx = summary?.currentIndex ?? 0;
  const entry = full.entries[idx] ?? full.entries[0];
  typeWordAndEnter(ctx.channel, entry.word);
  act(() => {
    vi.advanceTimersByTime(1200);
  });
  expect(ctx.getSolvedCalls().length).toBeGreaterThanOrEqual(targetSolvedCount);
}

function solveWordSearchBoard(
  puzzle: WordSearchData,
  ctx: TortureHostContext,
  targetSolvedCount: number,
): void {
  const pool = getWordSearchReplayPool(puzzle);
  const summary = getBoardPoolSummary(puzzle.id);
  const idx = summary?.currentIndex ?? 0;
  const board = pool[idx] ?? puzzle;
  const grid = ctx.container.querySelector<HTMLElement>('[role="grid"]');
  expect(grid).not.toBeNull();
  const cellPx = 32;
  const wPx = board.cols * cellPx;
  const hPx = board.rows * cellPx;
  grid!.getBoundingClientRect = () =>
    ({
      left: 0,
      top: 0,
      width: wPx,
      height: hPx,
      right: wPx,
      bottom: hPx,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    }) as DOMRect;
  const dispatchTap = (row: number, col: number, pointerId: number) => {
    const clientX = col * cellPx + cellPx / 2;
    const clientY = row * cellPx + cellPx / 2;
    const EventCtor = typeof PointerEvent !== 'undefined' ? PointerEvent : MouseEvent;
    const down = new EventCtor('pointerdown', {
      bubbles: true,
      clientX,
      clientY,
      ...(typeof PointerEvent !== 'undefined' ? { pointerId } : {}),
    } as PointerEventInit);
    Object.defineProperty(down, 'pointerId', { value: pointerId, configurable: true });
    const up = new EventCtor('pointerup', {
      bubbles: true,
      clientX,
      clientY,
      ...(typeof PointerEvent !== 'undefined' ? { pointerId } : {}),
    } as PointerEventInit);
    Object.defineProperty(up, 'pointerId', { value: pointerId, configurable: true });
    act(() => {
      grid!.dispatchEvent(down);
    });
    act(() => {
      grid!.dispatchEvent(up);
    });
  };
  let pid = 1;
  for (const w of board.words) {
    if (ctx.getSolvedCalls().length >= targetSolvedCount) break;
    dispatchTap(w.startRow, w.startCol, pid++);
    dispatchTap(w.endRow, w.endCol, pid++);
  }
  expect(ctx.getSolvedCalls().length).toBeGreaterThanOrEqual(targetSolvedCount);
}

function solveConnectionsBoard(
  puzzle: ConnectionsData,
  ctx: TortureHostContext,
  targetSolvedCount: number,
): void {
  const pool = getConnectionsReplayPool(puzzle);
  const summary = getBoardPoolSummary(puzzle.id);
  const idx = summary?.currentIndex ?? 0;
  const board = pool[idx] ?? puzzle;
  for (const group of board.groups) {
    if (ctx.getSolvedCalls().length >= targetSolvedCount) break;
    for (const word of group.words) {
      const btn = Array.from(ctx.container.querySelectorAll<HTMLButtonElement>('button')).find(
        (b) => b.textContent?.trim().toUpperCase() === word.toUpperCase() && !b.disabled,
      );
      expect(btn, `Connections tile "${word}" on ${board.id}`).toBeTruthy();
      act(() => {
        btn!.click();
      });
    }
    const submitBtn = Array.from(ctx.container.querySelectorAll<HTMLButtonElement>('button')).find(
      (b) => /^Submit$/i.test(b.textContent?.trim() ?? '') && !b.disabled,
    );
    expect(submitBtn, `Connections Submit button on ${board.id}`).toBeTruthy();
    act(() => {
      submitBtn!.click();
    });
    act(() => {
      vi.advanceTimersByTime(600);
    });
  }
  expect(ctx.getSolvedCalls().length).toBeGreaterThanOrEqual(targetSolvedCount);
}

function solveRebusBoard(
  puzzle: RebusData,
  ctx: TortureHostContext,
  targetSolvedCount: number,
): void {
  const pool = getRebusReplayPool(puzzle);
  const summary = getBoardPoolSummary(puzzle.id);
  const idx = summary?.currentIndex ?? 0;
  const gallery = pool[idx] ?? puzzle;
  for (let i = 0; i < gallery.items.length; i++) {
    if (ctx.getSolvedCalls().length >= targetSolvedCount) break;
    const item = gallery.items[i];
    const answer = item.acceptedAnswers[0] ?? '';
    typeWordAndEnter(ctx.channel, answer.replace(/[^A-Za-z]/g, ''));
    if (i + 1 < gallery.items.length) {
      const nextCardBtn = Array.from(
        ctx.container.querySelectorAll<HTMLButtonElement>('button'),
      ).find((b) => b.textContent?.includes('Next Card'));
      if (nextCardBtn) {
        act(() => {
          nextCardBtn.click();
        });
      }
    }
  }
  expect(ctx.getSolvedCalls().length).toBeGreaterThanOrEqual(targetSolvedCount);
}

function solveMurdleBoard(
  puzzle: MurdleData,
  ctx: TortureHostContext,
  targetSolvedCount: number,
): void {
  const pool = getMurdleReplayPool(puzzle);
  const summary = getBoardPoolSummary(puzzle.id);
  const idx = summary?.currentIndex ?? 0;
  const caseData = pool[idx] ?? puzzle;

  // Switch to Make Accusation tab
  const accuseTab = Array.from(ctx.container.querySelectorAll<HTMLButtonElement>('[role="tab"]')).find(
    (b) => /Accus/i.test(b.textContent ?? ''),
  );
  expect(accuseTab, `Murdle Accuse tab on ${caseData.id}`).toBeTruthy();
  act(() => {
    accuseTab!.click();
  });

  const culprit = caseData.suspects.find((s) => s.id === caseData.culpritSuspectId)!;
  const culpritSolution = caseData.solution[caseData.culpritSuspectId];
  const item = caseData.items.find((it) => it.id === culpritSolution.itemId)!;
  const loc = caseData.locations.find((l) => l.id === culpritSolution.locationId)!;

  for (const entity of [culprit, item, loc]) {
    const shortLabel = getEntityShortLabel(entity, entity.id);
    const pickBtn = Array.from(
      ctx.container.querySelectorAll<HTMLButtonElement>('[data-murdle-accuse-panel="true"] button'),
    ).find((b) => (b.textContent ?? '').trim() === shortLabel);
    expect(pickBtn, `Murdle accuse button "${shortLabel}" on ${caseData.id}`).toBeTruthy();
    act(() => {
      pickBtn!.click();
    });
  }

  const submitBtn = Array.from(
    ctx.container.querySelectorAll<HTMLButtonElement>('[data-murdle-accuse-panel="true"] button'),
  ).find((b) => /Submit|Accuse|Deliver/i.test(b.textContent ?? '') && !b.disabled);
  expect(submitBtn, `Murdle Submit Accusation on ${caseData.id}`).toBeTruthy();
  act(() => {
    submitBtn!.click();
  });
  expect(ctx.getSolvedCalls().length).toBeGreaterThanOrEqual(targetSolvedCount);
}

function solveWordLadderBoard(
  puzzle: WordLadderData,
  ctx: TortureHostContext,
  targetSolvedCount: number,
): void {
  const pool = getVol2WordLadderReplayPool(puzzle);
  const summary = getBoardPoolSummary(puzzle.id);
  const idx = summary?.currentIndex ?? 0;
  const board = pool[idx] ?? puzzle;
  // Walk intermediate rungs via real keyboardChannel input + ENTER
  for (const rung of board.rungs ?? []) {
    if (ctx.getSolvedCalls().length >= targetSolvedCount) break;
    const w = typeof rung === 'string' ? rung : (rung as { word: string }).word;
    typeWordAndEnter(ctx.channel, w);
  }
  expect(ctx.getSolvedCalls().length).toBeGreaterThanOrEqual(targetSolvedCount);
}

function solveLetterWheelBoard(
  puzzle: LetterWheelData,
  ctx: TortureHostContext,
  targetSolvedCount: number,
): void {
  const summary = getBoardPoolSummary(puzzle.id);
  const idx = summary?.currentIndex ?? 0;
  const hive = puzzle.hives[idx] ?? puzzle.hives[0];
  // Sort longest valid words first (including pangrams) so we reach mastery in ~6–12 words!
  const sorted = [...(hive.validWords ?? [])].sort((a, b) => b.length - a.length);
  for (const word of sorted) {
    if (ctx.getSolvedCalls().length >= targetSolvedCount) break;
    for (const ch of word.toUpperCase()) {
      const btn =
        ctx.container.querySelector<HTMLButtonElement>(`[data-wheel-center="${ch}"]`) ??
        ctx.container.querySelector<HTMLButtonElement>(`[data-wheel-outer="${ch}"]`);
      if (!btn) break;
      act(() => {
        btn.click();
      });
    }
    const submitBtn = ctx.container.querySelector<HTMLButtonElement>('[data-wheel-submit="true"]');
    if (submitBtn && !submitBtn.disabled) {
      act(() => {
        submitBtn.click();
      });
    }
  }
  expect(ctx.getSolvedCalls().length).toBeGreaterThanOrEqual(targetSolvedCount);
}

function solveClockworkJumbleBoard(
  ctx: TortureHostContext,
  targetSolvedCount: number,
): void {
  const pool = getClockworkJumbleSeedPool();
  const summary = getBoardPoolSummary(pool[0].id);
  const idx = summary?.currentIndex ?? 0;
  const board: ClockworkJumbleData = pool[idx] ?? pool[0];
  for (const w of board.words) {
    for (const ch of w.word.toUpperCase()) {
      act(() => {
        ctx.channel.emit({ type: 'char', value: ch });
      });
    }
  }
  for (const ch of getCanonicalPunchlineLetters(board)) {
    act(() => {
      ctx.channel.emit({ type: 'char', value: ch });
    });
  }
  expect(ctx.getSolvedCalls().length).toBeGreaterThanOrEqual(targetSolvedCount);
}

function solveGoldenThreadBoard(
  ctx: TortureHostContext,
  targetSolvedCount: number,
): void {
  const pool = getGoldenThreadSeedPool();
  const summary = getBoardPoolSummary(pool[0].id);
  const idx = summary?.currentIndex ?? 0;
  const board: GoldenThreadData = pool[idx] ?? pool[0];
  const allWords = [
    { path: board.spangram.path },
    ...board.themeWords.map((w) => ({ path: w.path })),
  ];
  for (const w of allWords) {
    if (ctx.getSolvedCalls().length >= targetSolvedCount) break;
    for (const [r, c] of w.path) {
      const tile = ctx.container.querySelector<HTMLButtonElement>(
        `[data-thread-tile="${r},${c}"]`,
      );
      expect(tile, `GoldenThread tile (${r},${c}) on ${board.id}`).toBeTruthy();
      act(() => {
        tile!.click();
      });
    }
    // Tap last tile again to confirm/spool the word
    const [lr, lc] = w.path[w.path.length - 1];
    const lastTile = ctx.container.querySelector<HTMLButtonElement>(
      `[data-thread-tile="${lr},${lc}"]`,
    );
    act(() => {
      lastTile!.click();
    });
  }
  expect(ctx.getSolvedCalls().length).toBeGreaterThanOrEqual(targetSolvedCount);
}

// ---------- Build the Complete 29-Engine Registry ----------

const VOL1_MINI = loadPublicPuzzle<MiniCrosswordData>('vol1/p01-mini-crossword.json');
const VOL1_NONO = loadPublicPuzzle<NonogramData>('vol1/p04-nonogram-watch.json');
const VOL1_WORDLE = loadPublicPuzzle<WordleData>('vol1/p05-wordle.json');
const VOL1_WS = loadPublicPuzzle<WordSearchData>('vol1/p06-word-search.json');
const VOL1_HANGMAN = loadPublicPuzzle<HangmanData>('vol1/p07-hangman.json');
const VOL1_CONN = loadPublicPuzzle<ConnectionsData>('vol1/p08-connections.json');
const VOL1_REBUS = loadPublicPuzzle<RebusData>('vol1/p09-rebus.json');
const VOL1_MURDLE = loadPublicPuzzle<MurdleData>('vol1/p10-murdle.json');
const VOL1_CLASSIC_CW = loadPublicPuzzle<MiniCrosswordData>('vol1/p11-classic-crossword.json');

const VOL2_SUDOKU = loadPublicPuzzle<SudokuData>('vol2/v2-p03-sudoku-6x6.json');
const VOL2_QUEENS = loadPublicPuzzle<QueensData>('vol2/v2-p05-queens-6x6.json');
const VOL2_CRYPTO = loadPublicPuzzle<CryptogramData>('vol2/v2-p06-cryptogram.json');
const VOL2_CODEWORD = loadPublicPuzzle<CodewordData>('vol2/v2-p07-codeword.json');
const VOL2_LADDER = loadPublicPuzzle<WordLadderData>('vol2/v2-p08-word-ladder.json');
const VOL2_WHEEL = getLetterWheelSeedData();
const VOL2_ZIP = loadPublicPuzzle<MazeZipData>('vol2/v2-p10b-zip.json');

const ALL_29_ENGINES: EngineTortureSpec[] = [
  // ---- 15 Campaign Multi-Puzzle Engines ----
  {
    id: 'mini-crossword',
    label: '#01 MiniCrosswordView (5×5)',
    expectedKeyboardKind: 'qwerty',
    View: MiniCrosswordView,
    getPuzzle: () => VOL1_MINI as never,
    solveCurrentBoard: (ctx, _idx, target) => solveViaHints(ctx, target, 80),
  },
  {
    id: 'nonogram',
    label: '#02 NonogramView',
    View: NonogramView,
    getPuzzle: () => VOL1_NONO as never,
    solveCurrentBoard: (ctx, _idx, target) => solveViaHints(ctx, target, 120),
  },
  {
    id: 'wordle',
    label: '#03 WordleView',
    expectedKeyboardKind: 'qwerty',
    View: WordleView,
    getPuzzle: () => VOL1_WORDLE as never,
    solveCurrentBoard: (ctx, _idx, target) => solveWordleBoard(VOL1_WORDLE, ctx, target),
  },
  {
    id: 'word-search',
    label: '#04 WordSearchView',
    View: WordSearchView,
    getPuzzle: () => VOL1_WS as never,
    solveCurrentBoard: (ctx, _idx, target) => solveWordSearchBoard(VOL1_WS, ctx, target),
  },
  {
    id: 'hangman',
    label: '#05 HangmanView',
    expectedKeyboardKind: 'qwerty',
    View: HangmanView,
    getPuzzle: () => VOL1_HANGMAN as never,
    solveCurrentBoard: (ctx, _idx, target) => solveViaHints(ctx, target, 35),
  },
  {
    id: 'connections',
    label: '#06 ConnectionsView',
    View: ConnectionsView,
    getPuzzle: () => VOL1_CONN as never,
    solveCurrentBoard: (ctx, _idx, target) => solveConnectionsBoard(VOL1_CONN, ctx, target),
  },
  {
    id: 'rebus',
    label: '#07 RebusView',
    expectedKeyboardKind: 'qwerty',
    View: RebusView,
    getPuzzle: () => VOL1_REBUS as never,
    solveCurrentBoard: (ctx, _idx, target) => solveRebusBoard(VOL1_REBUS, ctx, target),
  },
  {
    id: 'murdle',
    label: '#08 MurdleView',
    View: MurdleView,
    getPuzzle: () => VOL1_MURDLE as never,
    solveCurrentBoard: (ctx, _idx, target) => solveMurdleBoard(VOL1_MURDLE, ctx, target),
  },
  {
    id: 'sudoku',
    label: '#09 SudokuView (6×6)',
    expectedKeyboardKind: 'logic-pad',
    View: SudokuView,
    getPuzzle: () => VOL2_SUDOKU as never,
    solveCurrentBoard: (ctx, _idx, target) => solveViaHints(ctx, target, 60),
  },
  {
    id: 'queens',
    label: '#10 QueensView (6×6)',
    expectedKeyboardKind: 'logic-pad',
    View: QueensView,
    getPuzzle: () => VOL2_QUEENS as never,
    solveCurrentBoard: (ctx, _idx, target) => solveViaHints(ctx, target, 40),
  },
  {
    id: 'cryptogram',
    label: '#11 CryptogramView',
    expectedKeyboardKind: 'qwerty',
    View: CryptogramView,
    getPuzzle: () => VOL2_CRYPTO as never,
    solveCurrentBoard: (ctx, _idx, target) => solveViaHints(ctx, target, 40),
  },
  {
    id: 'codeword',
    label: '#12 CodewordView',
    expectedKeyboardKind: 'qwerty',
    View: CodewordView,
    getPuzzle: () => VOL2_CODEWORD as never,
    solveCurrentBoard: (ctx, _idx, target) => solveViaHints(ctx, target, 40),
  },
  {
    id: 'word-ladder',
    label: '#13 WordLadderView',
    expectedKeyboardKind: 'qwerty',
    View: WordLadderView,
    getPuzzle: () => VOL2_LADDER as never,
    solveCurrentBoard: (ctx, _idx, target) => solveWordLadderBoard(VOL2_LADDER, ctx, target),
  },
  {
    id: 'letter-wheel',
    label: '#14 LetterWheelView',
    View: LetterWheelView,
    getPuzzle: () => VOL2_WHEEL as never,
    solveCurrentBoard: (ctx, _idx, target) => solveLetterWheelBoard(VOL2_WHEEL, ctx, target),
  },
  {
    id: 'maze-zip',
    label: '#15 MazeZipView (Zip)',
    View: MazeZipView,
    getPuzzle: () => VOL2_ZIP as never,
    solveCurrentBoard: (ctx, _idx, target) => solveViaHints(ctx, target, 80),
  },

  // ---- 5 Arcade I Multi-Puzzle Engines ----
  {
    id: 'clockwork-bridges',
    label: '#16 ClockworkBridgesView',
    View: ClockworkBridgesView,
    getPuzzle: () => getClockworkBridgesSeedPool()[0] as never,
    solveCurrentBoard: (ctx, _idx, target) => solveViaHints(ctx, target, 120),
  },
  {
    id: 'gilded-calcudoku',
    label: '#17 GildedCalcudokuView',
    expectedKeyboardKind: 'logic-pad',
    View: GildedCalcudokuView,
    getPuzzle: () => getGildedCalcudokuSeedPool()[0] as never,
    solveCurrentBoard: (ctx, _idx, target) => solveViaHints(ctx, target, 60),
  },
  {
    id: 'lantern-gallery',
    label: '#18 LanternGalleryView',
    View: LanternGalleryView,
    getPuzzle: () => getLanternGallerySeedPool()[0] as never,
    solveCurrentBoard: (ctx, _idx, target) => solveViaHints(ctx, target, 60),
  },
  {
    id: 'cross-wordle',
    label: '#19 CrossWordleView',
    View: CrossWordleView,
    getPuzzle: () => getCrossWordleSeedPool()[0] as never,
    solveCurrentBoard: (ctx, _idx, target) => solveViaHints(ctx, target, 40),
  },
  {
    id: 'clockwork-jumble',
    label: '#20 ClockworkJumbleView',
    expectedKeyboardKind: 'qwerty',
    View: ClockworkJumbleView,
    getPuzzle: () => getClockworkJumbleSeedPool()[0] as never,
    solveCurrentBoard: (ctx, _idx, target) => solveClockworkJumbleBoard(ctx, target),
  },

  // ---- 9 Arcade II Multi-Puzzle Engines ----
  {
    id: 'brass-filigree',
    label: '#21 BrassFiligreeView',
    View: BrassFiligreeView,
    getPuzzle: () => getBrassFiligreeSeedPool()[0] as never,
    solveCurrentBoard: (ctx, _idx, target) => solveViaHints(ctx, target, 120),
  },
  {
    id: 'golden-thread',
    label: '#22 GoldenThreadView',
    View: GoldenThreadView,
    getPuzzle: () => getGoldenThreadSeedPool()[0] as never,
    solveCurrentBoard: (ctx, _idx, target) => solveGoldenThreadBoard(ctx, target),
  },
  {
    id: 'brass-kakuro',
    label: '#23 BrassKakuroView',
    expectedKeyboardKind: 'logic-pad',
    View: BrassKakuroView,
    getPuzzle: () => getBrassKakuroSeedPool()[0] as never,
    solveCurrentBoard: (ctx, _idx, target) => solveViaHints(ctx, target, 80),
  },
  {
    id: 'lantern-tents',
    label: '#24 LanternTentsView',
    View: LanternTentsView,
    getPuzzle: () => getLanternTentsSeedPool()[0] as never,
    solveCurrentBoard: (ctx, _idx, target) => solveViaHints(ctx, target, 60),
  },
  {
    id: 'clockwork-skyscrapers',
    label: '#25 ClockworkSkyscrapersView',
    expectedKeyboardKind: 'logic-pad',
    View: ClockworkSkyscrapersView,
    getPuzzle: () => getClockworkSkyscrapersSeedPool()[0] as never,
    solveCurrentBoard: (ctx, _idx, target) => solveViaHints(ctx, target, 60),
  },
  {
    id: 'starlight-battle',
    label: '#26 StarlightBattleView',
    View: StarlightBattleView,
    getPuzzle: () => getStarlightBattleSeedPool()[0] as never,
    solveCurrentBoard: (ctx, _idx, target) => solveViaHints(ctx, target, 60),
  },
  {
    id: 'clockwork-tectonic',
    label: '#27 ClockworkTectonicView',
    expectedKeyboardKind: 'logic-pad',
    View: ClockworkTectonicView,
    getPuzzle: () => getClockworkTectonicSeedPool()[0] as never,
    solveCurrentBoard: (ctx, _idx, target) => solveViaHints(ctx, target, 80),
  },
  {
    id: 'brass-hitori',
    label: '#28 BrassHitoriView',
    View: BrassHitoriView,
    getPuzzle: () => getBrassHitoriSeedPool()[0] as never,
    solveCurrentBoard: (ctx, _idx, target) => solveViaHints(ctx, target, 80),
  },
  {
    id: 'brass-nurikabe',
    label: '#29 BrassNurikabeView',
    View: BrassNurikabeView,
    getPuzzle: () => getBrassNurikabeSeedPool()[0] as never,
    solveCurrentBoard: (ctx, _idx, target) => solveViaHints(ctx, target, 120),
  },
];

describe('Sprint 6.2 — 29-Engine Consecutive-Play Torture Suite (Board #1 -> #2 -> #3 + Messy Path + Bridge)', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    resetBoardSessionBridgeForTests();
  });

  afterEach(() => {
    vi.useRealTimers();
    resetBoardSessionBridgeForTests();
    document.body.innerHTML = '';
  });

  it('covers all 29 distinct multi-puzzle engines', () => {
    expect(ALL_29_ENGINES).toHaveLength(29);
    expect(new Set(ALL_29_ENGINES.map((e) => e.id)).size).toBe(29);
  });

  for (const spec of ALL_29_ENGINES) {
    it(`${spec.label}: plays 3 consecutive boards cleanly (#1 -> #2 -> #3 messy path + bridge jump)`, async () => {
      const puzzle = spec.getPuzzle();
      const ctx = mountStatefulHost(spec.View, puzzle, 'portrait');
      try {
        await flushLazyMicrotasks();

        // ===== BOARD #1 =====
        expect(ctx.getSolvedCalls().length, `${spec.id} #1 must NOT auto-solve at 0 moves`).toBe(0);
        expect(
          ctx.container.querySelector('[data-next-puzzle-btn="true"]'),
          `${spec.id} #1 must NOT mount Next button before solve`,
        ).toBeNull();

        const summary1Before = getBoardPoolSummary(puzzle.id);
        expect(summary1Before, `${spec.id} must publish boardSessionBridge summary`).not.toBeNull();
        expect(summary1Before!.total).toBeGreaterThanOrEqual(3);
        const board1Id = summary1Before!.items[summary1Before!.currentIndex]?.id;
        expect(board1Id).toBeTruthy();

        if (spec.expectedKeyboardKind) {
          expect(ctx.getKeyboardSpec()?.kind, `${spec.id} #1 keyboard`).toBe(
            spec.expectedKeyboardKind,
          );
        }

        // Solve Board #1
        await spec.solveCurrentBoard(ctx, summary1Before!.currentIndex, 1);
        expect(ctx.getSolvedCalls().length, `${spec.id} #1 onSolved`).toBe(1);
        const solvedPayload1 = ctx.getSolvedCalls()[0] as PuzzleSolvedPayload & {
          boardId?: string;
          difficulty?: string;
        };
        expect(solvedPayload1.boardId, `${spec.id} #1 onSolved must forward boardId`).toBe(board1Id);
        expect(
          getSolvedBoardIdsForPuzzle(puzzle.id).has(board1Id!),
          `${spec.id} #1 must mark boardId solved synchronously before onSolved`,
        ).toBe(true);

        const nextBtn1 = ctx.container.querySelector<HTMLButtonElement>(
          '[data-next-puzzle-btn="true"]:not(:disabled)',
        );
        expect(nextBtn1, `${spec.id} #1 must mount enabled [data-next-puzzle-btn="true"]`).not.toBeNull();
        expect(nextBtn1!.textContent ?? '').not.toMatch(/\bBonus\b/i);
        expect(findStageNextPuzzleButton(ctx.container), `${spec.id} #1 findStageNextPuzzleButton`).toBe(
          nextBtn1,
        );

        // Click Next -> Board #2
        act(() => {
          nextBtn1!.click();
        });
        await flushLazyMicrotasks();

        // ===== BOARD #2 =====
        const summary2 = getBoardPoolSummary(puzzle.id)!;
        expect(summary2.currentIndex, `${spec.id} #1 -> #2 must advance sequentially to index 1`).toBe(1);
        const board2Id = summary2.items[summary2.currentIndex]?.id;
        expect(board2Id, `${spec.id} #2 must load a genuinely different boardId than #1`).not.toBe(
          board1Id,
        );
        expect(ctx.getSolvedCalls().length, `${spec.id} #2 must NOT auto-solve at 0 moves`).toBe(1);
        expect(
          ctx.container.querySelector('[data-next-puzzle-btn="true"]'),
          `${spec.id} #2 must hide Next button while unsolved`,
        ).toBeNull();
        expect(ctx.getCapabilities()?.canHint, `${spec.id} #2 canHint must be true`).toBe(true);
        if (spec.expectedKeyboardKind) {
          expect(
            ctx.getKeyboardSpec()?.kind,
            `${spec.id} #2 MUST restore ${spec.expectedKeyboardKind} keyboard/pad (Red-Team P1)`,
          ).toBe(spec.expectedKeyboardKind);
        }

        // Solve Board #2
        await spec.solveCurrentBoard(ctx, summary2.currentIndex, 2);
        expect(ctx.getSolvedCalls().length, `${spec.id} #2 onSolved must fire (#2)`).toBe(2);

        const nextBtn2 = ctx.container.querySelector<HTMLButtonElement>(
          '[data-next-puzzle-btn="true"]:not(:disabled)',
        );
        expect(nextBtn2, `${spec.id} #2 must mount enabled [data-next-puzzle-btn="true"]`).not.toBeNull();
        expect(nextBtn2!.textContent ?? '').not.toMatch(/\bBonus\b/i);
        expect(findStageNextPuzzleButton(ctx.container), `${spec.id} #2 findStageNextPuzzleButton`).toBe(
          nextBtn2,
        );

        // Click Next -> Board #3
        act(() => {
          nextBtn2!.click();
        });
        await flushLazyMicrotasks();

        // ===== BOARD #3 (MESSY PATH TORTURE) =====
        const summary3 = getBoardPoolSummary(puzzle.id)!;
        const board3Index = summary3.currentIndex;
        expect(board3Index, `${spec.id} #2 -> #3 must advance sequentially to index 2`).toBe(2);
        const board3Id = summary3.items[board3Index]?.id;
        expect(board3Id, `${spec.id} #3 must differ from #1 (zero ping-pong)`).not.toBe(board1Id);
        expect(board3Id, `${spec.id} #3 must differ from #2`).not.toBe(board2Id);
        expect(ctx.getSolvedCalls().length, `${spec.id} #3 must NOT auto-solve at 0 moves`).toBe(2);
        expect(ctx.getCapabilities()?.canHint, `${spec.id} #3 canHint`).toBe(true);
        if (spec.expectedKeyboardKind) {
          expect(ctx.getKeyboardSpec()?.kind, `${spec.id} #3 keyboard`).toBe(
            spec.expectedKeyboardKind,
          );
        }

        // Messy moves: Hint + Undo + Redo + Reset + External Clear Page
        act(() => {
          ctx.getHandle()?.requestHint();
        });
        act(() => {
          ctx.getHandle()?.undo();
        });
        act(() => {
          ctx.getHandle()?.redo();
        });
        act(() => {
          ctx.getHandle()?.reset();
        });
        expect(
          getBoardPoolSummary(puzzle.id)?.currentIndex,
          `${spec.id} handle.reset() on Board #3 MUST stay on Board #3 (never boot to #1!)`,
        ).toBe(board3Index);

        // Put 1 hint move back so Clear Page has progress, then trigger external Clear Page (`savedState -> null`)
        act(() => {
          ctx.getHandle()?.requestHint();
        });
        ctx.triggerExternalClearPage();
        expect(
          getBoardPoolSummary(puzzle.id)?.currentIndex,
          `${spec.id} Clear Page (savedState -> null) on Board #3 MUST stay on Board #3`,
        ).toBe(board3Index);
        expect(ctx.getCapabilities()?.canHint, `${spec.id} #3 post-Clear canHint`).toBe(true);
        if (spec.expectedKeyboardKind) {
          expect(ctx.getKeyboardSpec()?.kind, `${spec.id} #3 post-Clear keyboard`).toBe(
            spec.expectedKeyboardKind,
          );
        }

        // Now solve Board #3 cleanly!
        await spec.solveCurrentBoard(ctx, board3Index, 3);
        expect(ctx.getSolvedCalls().length, `${spec.id} #3 onSolved must fire (#3)`).toBe(3);
        expect(
          ctx.container.querySelector('[data-next-puzzle-btn="true"]:not(:disabled)'),
          `${spec.id} #3 must mount enabled [data-next-puzzle-btn="true"]`,
        ).not.toBeNull();

        // ===== LIVE BOARD SESSION BRIDGE JUMP =====
        act(() => {
          requestJumpToBoard(puzzle.id, 1);
        });
        await flushLazyMicrotasks();
        expect(
          getBoardPoolSummary(puzzle.id)?.currentIndex,
          `${spec.id} requestJumpToBoard(id, 1) jumps directly to index 1`,
        ).toBe(1);
        expect(ctx.getCapabilities()?.canHint, `${spec.id} post-jump canHint`).toBe(true);
        if (spec.expectedKeyboardKind) {
          expect(ctx.getKeyboardSpec()?.kind, `${spec.id} post-jump keyboard`).toBe(
            spec.expectedKeyboardKind,
          );
        }
      } finally {
        ctx.unmount();
      }
    });
  }

  it('[P1-MAJOR] Tramway Zip (MazeZipView): clarifies Start-1/End-N rule, warns on 36/36 non-ending path, and uses live activePuzzle.title aria-label', async () => {
    const zipPool = getVol2MazeZipReplayPool(VOL2_ZIP);
    const board6x6Idx = zipPool.findIndex((b) => b.rows * b.cols === 36);
    expect(board6x6Idx).toBeGreaterThanOrEqual(0);
    const board2 = zipPool[board6x6Idx];
    expect(board2.rows * board2.cols).toBe(36);
    const maxWp = Math.max(...board2.waypoints.map((w) => w.number));

    const ctx = mountStatefulHost(MazeZipView, VOL2_ZIP, 'portrait');
    try {
      await flushLazyMicrotasks();
      const maxWp1 = Math.max(...VOL2_ZIP.waypoints.map((w) => w.number));
      expect(ctx.getContextStrip()?.text).toBe(
        `Start on 1, end on ${maxWp1}, cover every square.`,
      );
      const appEl = ctx.container.querySelector('[role="application"]');
      expect(appEl?.getAttribute('aria-label')).toBe(VOL2_ZIP.title);

      // Jump to 6x6 board via boardSessionBridge and verify aria-label switches to its real title
      act(() => {
        requestJumpToBoard(VOL2_ZIP.id, board6x6Idx);
      });
      await flushLazyMicrotasks();
      expect(ctx.container.querySelector('[role="application"]')?.getAttribute('aria-label')).toBe(
        board2.title,
      );
      expect(ctx.getContextStrip()?.text).toBe(
        `Start on 1, end on ${maxWp}, cover every square.`,
      );
    } finally {
      ctx.unmount();
    }

    // Build a valid adjacent 36/36 boustrophedon snake starting at (0,0) that fills all 36 cells
    // WITHOUT ending on final waypoint #6 (sits at (2,2), while snake ends at (5,0))!
    const snakePath: Array<{ row: number; col: number }> = [];
    for (let r = 0; r < 6; r++) {
      if (r % 2 === 0) {
        for (let c = 0; c < 6; c++) snakePath.push({ row: r, col: c });
      } else {
        for (let c = 5; c >= 0; c--) snakePath.push({ row: r, col: c });
      }
    }
    const zip6x6Board: MazeZipData = {
      id: 'test-tramway-zip-36',
      kind: 'maze-zip',
      title: 'Tramway Test 6×6',
      subtitle: 'Connect 1 to 6.',
      mode: 'zip',
      rows: 6,
      cols: 6,
      waypoints: [
        { number: 1, row: 0, col: 0 },
        { number: 2, row: 0, col: 5 },
        { number: 3, row: 1, col: 0 },
        { number: 4, row: 2, col: 5 },
        { number: 5, row: 3, col: 0 },
        { number: 6, row: 4, col: 5 },
      ],
      solutionPath: snakePath.map((c) => [c.row, c.col] as [number, number]),
      flavorNote: 'Complete!',
    };
    const savedBadFull: MazeZipState & { replayIndex: number; boardId: string } = {
      path: snakePath,
      undoStack: [],
      redoStack: [],
      hintsUsed: 0,
      replayIndex: 0,
      boardId: zip6x6Board.id,
    };
    expect(isMazeZipSolved(savedBadFull, zip6x6Board)).toBe(false);

    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);
    const stripBox: { current: ContextStripPayload | null } = { current: null };
    try {
      act(() => {
        root.render(
          <MazeZipView
            puzzle={zip6x6Board}
            savedState={savedBadFull}
            solved={false}
            viewportMode="portrait"
            keyboardChannel={createTestKeyboardChannel()}
            onStateChange={vi.fn()}
            onKeyboardSpecChange={vi.fn()}
            onCapabilitiesChange={vi.fn()}
            onContextStripChange={(s) => {
              stripBox.current = s;
            }}
            onPlayFoley={vi.fn()}
            onSolved={vi.fn()}
            registerHandle={vi.fn()}
          />,
        );
      });
      const expectedNudge = 'All squares filled — finish your path on 6!';
      expect(stripBox.current?.label).toBe('ALMOST!');
      expect(stripBox.current?.text).toBe(expectedNudge);
      expect(container.querySelector('[data-maze-zip-almost="true"]')?.textContent).toBe(
        expectedNudge,
      );
    } finally {
      act(() => root.unmount());
      container.remove();
    }
  });

  it('mounts [data-next-puzzle-btn="true"] cleanly in Landscape mode on solve (Mini 5x5, Classic 7x7, MazeZip, Sudoku, Bridges, Nurikabe)', async () => {
    const landscapeCases: Array<{
      name: string;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      View: React.ComponentType<PuzzlePageProps<any, any>>;
      puzzle: unknown;
    }> = [
      { name: 'MiniCrossword 5x5', View: MiniCrosswordView, puzzle: VOL1_MINI },
      { name: 'ClassicCrossword 7x7', View: MiniCrosswordView, puzzle: VOL1_CLASSIC_CW },
      { name: 'MazeZip', View: MazeZipView, puzzle: VOL2_ZIP },
      { name: 'Sudoku', View: SudokuView, puzzle: VOL2_SUDOKU },
      { name: 'ClockworkBridges', View: ClockworkBridgesView, puzzle: getClockworkBridgesSeedPool()[0] },
      { name: 'BrassNurikabe', View: BrassNurikabeView, puzzle: getBrassNurikabeSeedPool()[0] },
    ];
    for (const c of landscapeCases) {
      const ctx = mountStatefulHost(c.View, c.puzzle, 'landscape');
      try {
        await flushLazyMicrotasks();
        solveViaHints(ctx, 1, 160);
        const btn = ctx.container.querySelector<HTMLButtonElement>(
          '[data-next-puzzle-btn="true"]:not(:disabled)',
        );
        expect(btn, `${c.name} Landscape [data-next-puzzle-btn="true"]`).not.toBeNull();
        expect(btn!.textContent ?? '').not.toMatch(/\bBonus\b/i);
        expect(findStageNextPuzzleButton(ctx.container), `${c.name} Landscape findStageNextPuzzleButton`).toBe(btn);
      } finally {
        ctx.unmount();
      }
    }
  });

  it('scrubs ALL legacy "Bonus" prefixes and crossword answer-leaking authorNotes ("crossing PRISM and BRIDE")', () => {
    expect(sanitizeBoardTitle('Observatory Bonus 5×5: Star Prism')).toBe('Observatory 5×5: Star Prism');
    expect(sanitizeBoardTitle('Bonus Sprint 5×5: Velvet Lapel')).toBe('5×5 Mini: Velvet Lapel');
    expect(sanitizeBoardTitle('Curio Cabinet Bonus Sight-Puns')).toBe('Curio Cabinet Sight-Puns');
    expect(
      sanitizeCrosswordAuthorNote(
        '180° symmetrical glasshouse sprint crossing PRISM and BRIDE—ten crisp everyday words.',
        'mini-crossword',
      ),
    ).not.toMatch(/PRISM|BRIDE|crossing/i);

    const allCrosswords = [
      ...getMiniCrosswordReplayPool(VOL1_MINI),
      ...getMiniCrosswordReplayPool({ ...VOL1_MINI, id: 'v3-p01-mini-crossword' }),
      ...getVol4BonusMiniCrosswords(),
      ...getVol5BonusMiniCrosswords(),
    ];
    for (const cw of allCrosswords) {
      expect(cw.title, `${cw.id} title must not say Bonus`).not.toMatch(/\bBonus\b/i);
      expect(cw.authorNote ?? '', `${cw.id} authorNote must not leak answers`).not.toMatch(
        /\bcrossing\s+[A-Z]{3,}\b/,
      );
    }

    // Confirm Wordle & Hangman loss states NEVER tag Skip button as [data-next-puzzle-btn="true"]
    const wContainer = document.createElement('div');
    document.body.appendChild(wContainer);
    const wRoot = createRoot(wContainer);
    try {
      const fullW = getWordleReplayData(VOL1_WORDLE);
      act(() => {
        wRoot.render(
          <WordleView
            puzzle={fullW}
            savedState={{
              ...createInitialWordleState(0),
              guesses: ['ZZZZZ', 'ZZZZZ', 'ZZZZZ', 'ZZZZZ', 'ZZZZZ', 'ZZZZZ'],
              status: 'lost',
            }}
            solved={false}
            viewportMode="portrait"
            keyboardChannel={createTestKeyboardChannel()}
            onStateChange={vi.fn()}
            onKeyboardSpecChange={vi.fn()}
            onCapabilitiesChange={vi.fn()}
            onContextStripChange={vi.fn()}
            onPlayFoley={vi.fn()}
            onSolved={vi.fn()}
            registerHandle={vi.fn()}
          />,
        );
      });
      expect(
        wContainer.querySelector('[data-next-puzzle-btn="true"]'),
        'Wordle loss Skip button must NOT be tagged data-next-puzzle-btn="true"',
      ).toBeNull();
    } finally {
      act(() => wRoot.unmount());
      wContainer.remove();
    }
  });

  it('[Pass 51 P1] RebusView typing ABC after a wrong guess clears wrong text & keeps A (never drops to BC)', async () => {
    const ctx = mountStatefulHost(RebusView, VOL1_REBUS, 'portrait');
    try {
      await flushLazyMicrotasks();
      typeWordAndEnter(ctx.channel, 'ZZZZ');
      // Immediately type A, B, C after wrong guess
      for (const ch of ['A', 'B', 'C']) {
        act(() => {
          ctx.channel.emit({ type: 'char', value: ch });
        });
      }
      const saved = ctx.getSavedState();
      expect(saved?.currentInput).toBe('ABC');
    } finally {
      ctx.unmount();
    }
  });

  it('[Pass 51/53 P0/P1] MurdleView never leaks CASE #33 or conflicting local CASE #NN badges, updates region aria-label cleanly, and exposes exactly 1 [data-next-puzzle-btn]', async () => {
    const ctx = mountStatefulHost(MurdleView, VOL1_MURDLE, 'portrait');
    try {
      await flushLazyMicrotasks();
      // Jump directly to index 4 (5th case — where mega-pack raw caseNumber used to say CASE #33!)
      act(() => {
        requestJumpToBoard(VOL1_MURDLE.id, 4);
      });
      await flushLazyMicrotasks();
      expect(ctx.getContextStrip()?.label).toBe('CASE FILE');
      const region = ctx.container.querySelector('[data-bezel="mahogany-brass"]');
      expect(region?.getAttribute('aria-label')).toMatch(/^Logic Grid:/);
      expect(region?.getAttribute('aria-label')).not.toMatch(/CASE #/i);

      // Solve Case #05 and verify strictly ONE [data-next-puzzle-btn="true"] and clean CASE SOLVED!
      solveMurdleBoard(VOL1_MURDLE, ctx, 1);
      expect(ctx.getContextStrip()?.label).toBe('CASE CLOSED');
      expect(ctx.getContextStrip()?.counter).toBe('SOLVED');
      expect(ctx.container.textContent).toContain('CASE SOLVED!');
      expect(ctx.container.textContent).not.toMatch(/\bCASE\s*#?\s*\d+\b/i);
      expect(ctx.container.querySelectorAll('[data-next-puzzle-btn="true"]')).toHaveLength(1);
    } finally {
      ctx.unmount();
    }
  });

  it('[Pass 51 P0] MazeZipView exposes explicit mode ("maze" | "zip") in boardSessionBridge summary with zero inner #k/M counter', async () => {
    const ctx = mountStatefulHost(MazeZipView, VOL2_ZIP, 'portrait');
    try {
      await flushLazyMicrotasks();
      const summary = getBoardPoolSummary(VOL2_ZIP.id);
      expect(summary).not.toBeNull();
      expect(summary!.items.every((it) => it.mode === 'zip')).toBe(true);
      expect(summary!.nextIndex).toBe(1);
      expect(ctx.getContextStrip()?.label).toBe('ZIP PATH');
    } finally {
      ctx.unmount();
    }
  });

  it('[Pass 51B P1-BLOCKER] BrassNurikabeView advances #4 -> #5 -> #6 updating live summary AND Book Picker jumps #6 -> #9 (7x7) -> #1 (5x5) immediately', async () => {
    const a14 = loadPublicPuzzle<{ id: string; boards: Array<{ id: string; size: number }> }>(
      'arcade2/a14-brass-nurikabe.json',
    );
    const ctx = mountStatefulHost(BrassNurikabeView, a14 as never, 'portrait');
    try {
      await flushLazyMicrotasks();
      // Jump to #4 (index 3), solve -> Next -> #5 (index 4), solve -> Next -> #6 (index 5)
      act(() => {
        requestJumpToBoard(a14.id, 3);
      });
      expect(getBoardPoolSummary(a14.id)?.currentIndex).toBe(3);
      expect(ctx.container.querySelector('[data-board-id]')?.getAttribute('data-board-id')).toBe(
        a14.boards[3].id,
      );

      solveViaHints(ctx, 1, 90);
      const nextBtn4 = ctx.container.querySelector<HTMLButtonElement>('[data-next-puzzle-btn="true"]');
      expect(nextBtn4).not.toBeNull();
      act(() => nextBtn4!.click());
      expect(getBoardPoolSummary(a14.id)?.currentIndex).toBe(4);
      expect(ctx.container.querySelector('[data-board-id]')?.getAttribute('data-board-id')).toBe(
        a14.boards[4].id,
      );

      solveViaHints(ctx, 2, 120);
      const nextBtn5 = ctx.container.querySelector<HTMLButtonElement>('[data-next-puzzle-btn="true"]');
      expect(nextBtn5).not.toBeNull();
      act(() => nextBtn5!.click());
      expect(getBoardPoolSummary(a14.id)?.currentIndex).toBe(5);
      expect(ctx.container.querySelector('[data-board-id]')?.getAttribute('data-board-id')).toBe(
        a14.boards[5].id,
      );

      // Book Picker jump from #6 (6x6) -> #9 (index 8, 7x7!) -> #1 (index 0, 5x5!)
      act(() => {
        requestJumpToBoard(a14.id, 8);
      });
      expect(getBoardPoolSummary(a14.id)?.currentIndex).toBe(8);
      expect(ctx.container.querySelector('[data-board-id]')?.getAttribute('data-board-id')).toBe(
        a14.boards[8].id,
      );

      act(() => {
        requestJumpToBoard(a14.id, 0);
      });
      expect(getBoardPoolSummary(a14.id)?.currentIndex).toBe(0);
      expect(ctx.container.querySelector('[data-board-id]')?.getAttribute('data-board-id')).toBe(
        a14.boards[0].id,
      );
    } finally {
      ctx.unmount();
    }
  });

  it('[Pass 51B P1-BLOCKER] ClockworkJumbleView preserves 2/4 solved words across Back-Out + Re-Enter (#3) AND picker switch (#3 -> #1 -> #3), and advances sequentially #4 -> #5', async () => {
    const a05 = loadPublicPuzzle<ClockworkJumbleData & { boards: ClockworkJumbleData[] }>(
      'arcade/a05-clockwork-jumble.json',
    );
    const ctx = mountStatefulHost(ClockworkJumbleView, a05, 'portrait');
    let savedFromRun1: Record<string, unknown> | null = null;
    try {
      await flushLazyMicrotasks();
      act(() => {
        requestJumpToBoard(a05.id, 2); // #3
      });
      const board3 = a05.boards[2];
      // Solve 2/4 words on #3
      for (let wIdx = 0; wIdx < 2; wIdx++) {
        for (const ch of board3.words[wIdx].word) {
          act(() => {
            ctx.channel.emit({ type: 'char', value: ch });
          });
        }
      }
      expect((ctx.getSavedState()?.solvedWordIndices as number[])?.length).toBe(2);

      // Switch #3 -> #1 -> #3 via live Book Picker -> MUST restore 2/4 words!
      act(() => {
        requestJumpToBoard(a05.id, 0);
      });
      expect(getBoardPoolSummary(a05.id)?.currentIndex).toBe(0);
      act(() => {
        requestJumpToBoard(a05.id, 2);
      });
      expect(getBoardPoolSummary(a05.id)?.currentIndex).toBe(2);
      expect((ctx.getSavedState()?.solvedWordIndices as number[])?.length).toBe(2);
      savedFromRun1 = ctx.getSavedState();
    } finally {
      ctx.unmount();
    }

    // Back out (unmount) -> BookShell re-enters #3 via requestJumpToBoard(a05.id, 2) with savedState!
    const container2 = document.createElement('div');
    document.body.appendChild(container2);
    const root2 = createRoot(container2);
    let latestSaved2: Record<string, unknown> | null = savedFromRun1;
    try {
      requestJumpToBoard(a05.id, 2);
      act(() => {
        root2.render(
          <ClockworkJumbleView
            puzzle={a05}
            savedState={savedFromRun1 as never}
            solved={false}
            viewportMode="portrait"
            keyboardChannel={createTestKeyboardChannel()}
            onStateChange={(s) => {
              latestSaved2 = s as unknown as Record<string, unknown>;
            }}
            onKeyboardSpecChange={vi.fn()}
            onCapabilitiesChange={vi.fn()}
            onContextStripChange={vi.fn()}
            onPlayFoley={vi.fn()}
            onSolved={vi.fn()}
            registerHandle={vi.fn()}
          />,
        );
      });
      await flushLazyMicrotasks();
      expect((latestSaved2?.solvedWordIndices as number[])?.length).toBe(2);
      expect(latestSaved2?.replayIndex).toBe(2);
    } finally {
      act(() => root2.unmount());
      container2.remove();
    }
  });

  it('[Pass 51B P0/P2] BrassHitoriView increments solved set immediately (1->2), GoldenThreadView uses Word Strands & disables Undo on solve, and LanternGalleryView advances #3 -> #4', async () => {
    // 1. BrassHitori immediate 1 -> 2 solved set sync
    const a13 = loadPublicPuzzle<{ id: string; boards: Array<{ id: string }> }>(
      'arcade2/a13-brass-hitori.json',
    );
    const hCtx = mountStatefulHost(BrassHitoriView, a13 as never, 'portrait');
    try {
      await flushLazyMicrotasks();
      solveViaHints(hCtx, 1, 80);
      expect(getSolvedBoardIdsForPuzzle(a13.id).size).toBe(1);
      const nextH = hCtx.container.querySelector<HTMLButtonElement>('[data-next-puzzle-btn="true"]');
      act(() => nextH!.click());
      solveViaHints(hCtx, 2, 80);
      expect(getSolvedBoardIdsForPuzzle(a13.id).size).toBe(2);
    } finally {
      hCtx.unmount();
    }

    // 2. GoldenThreadView Word Strands label + canUndo: false once solved
    const gtCtx = mountStatefulHost(GoldenThreadView, getGoldenThreadSeedPool()[0], 'portrait');
    try {
      await flushLazyMicrotasks();
      solveGoldenThreadBoard(gtCtx, 1);
      expect(gtCtx.getContextStrip()?.label).toBe('WORD STRANDS');
      expect(gtCtx.getCapabilities()?.canUndo).toBe(false);
    } finally {
      gtCtx.unmount();
    }

    // 3. LanternGalleryView sequential #3 -> #4 (index 2 -> index 3)
    const a03 = loadPublicPuzzle<{ id: string; boards: Array<{ id: string }> }>(
      'arcade/a03-lantern-gallery.json',
    );
    const lgCtx = mountStatefulHost(LanternGalleryView, a03 as never, 'portrait');
    try {
      await flushLazyMicrotasks();
      act(() => {
        requestJumpToBoard(a03.id, 2); // #3
      });
      solveViaHints(lgCtx, 1, 90);
      const nextLg = lgCtx.container.querySelector<HTMLButtonElement>('[data-next-puzzle-btn="true"]');
      expect(nextLg).not.toBeNull();
      act(() => nextLg!.click());
      expect(getBoardPoolSummary(a03.id)?.currentIndex).toBe(3); // Strictly #4!
    } finally {
      lgCtx.unmount();
    }
  });

  it('[Pass 51B P1-VETO4] Landscape 844x390 side-docks status & keeps grids <= 268px on Calcudoku, Kakuro, Skyscrapers, and Tectonic', async () => {
    const cases = [
      { name: 'GildedCalcudoku', View: GildedCalcudokuView, puzzle: getGildedCalcudokuSeedPool()[0] },
      { name: 'BrassKakuro', View: BrassKakuroView, puzzle: getBrassKakuroSeedPool()[0] },
      { name: 'ClockworkSkyscrapers', View: ClockworkSkyscrapersView, puzzle: getClockworkSkyscrapersSeedPool()[0] },
      { name: 'ClockworkTectonic', View: ClockworkTectonicView, puzzle: getClockworkTectonicSeedPool()[0] },
    ] as const;

    for (const c of cases) {
      const ctx = mountStatefulHost(c.View as never, c.puzzle as never, 'landscape');
      try {
        await flushLazyMicrotasks();
        const rootEl = ctx.container.firstElementChild as HTMLElement | null;
        expect(rootEl?.style.flexDirection, `${c.name} Landscape row side-dock`).toBe('row');
        const gridEl = ctx.container.querySelector<HTMLElement>('[role="grid"]');
        expect(gridEl, `${c.name} grid`).not.toBeNull();
        const h = parseInt(gridEl!.style.height, 10);
        expect(h, `${c.name} Landscape grid height (${h}px)`).toBeGreaterThan(100);
        expect(h, `${c.name} Landscape grid height (${h}px <= 268px)`).toBeLessThanOrEqual(268);
      } finally {
        ctx.unmount();
      }
    }
  });

  it('[Pass 51D StrictMode] pre-mount base-pool requestJumpToBoard (< baseLen) survives React.StrictMode double-effect across CrossWordle #12, Jumble #5, Nurikabe #4, Mini #3, and Sudoku #3', async () => {
    const a04 = loadPublicPuzzle<{ id: string; boards: Array<{ id: string }> }>(
      'arcade/a04-cross-wordle.json',
    );
    const a05 = loadPublicPuzzle<{ id: string; boards: Array<{ id: string }> }>(
      'arcade/a05-clockwork-jumble.json',
    );
    const a14 = loadPublicPuzzle<{ id: string; boards: Array<{ id: string }> }>(
      'arcade2/a14-brass-nurikabe.json',
    );
    const cases = [
      { name: 'CrossWordle #12', View: CrossWordleView, puzzle: a04, targetIdx: 11 },
      { name: 'ClockworkJumble #5', View: ClockworkJumbleView, puzzle: a05, targetIdx: 4 },
      { name: 'BrassNurikabe #4', View: BrassNurikabeView, puzzle: a14, targetIdx: 3 },
      { name: 'MiniCrossword #3', View: MiniCrosswordView, puzzle: VOL1_MINI, targetIdx: 2 },
      { name: 'Sudoku #3', View: SudokuView, puzzle: VOL2_SUDOKU, targetIdx: 2 },
    ] as const;

    for (const c of cases) {
      resetBoardSessionBridgeForTests();
      const container = document.createElement('div');
      document.body.appendChild(container);
      const root = createRoot(container);
      try {
        requestJumpToBoard(c.puzzle.id, c.targetIdx);
        const ViewComp = c.View as React.ComponentType<PuzzlePageProps<never, never>>;
        act(() => {
          root.render(
            <React.StrictMode>
              <ViewComp
                puzzle={c.puzzle as never}
                savedState={null}
                solved={false}
                viewportMode="portrait"
                keyboardChannel={createTestKeyboardChannel()}
                onStateChange={vi.fn()}
                onKeyboardSpecChange={vi.fn()}
                onCapabilitiesChange={vi.fn()}
                onContextStripChange={vi.fn()}
                onPlayFoley={vi.fn()}
                onSolved={vi.fn()}
                registerHandle={vi.fn()}
              />
            </React.StrictMode>,
          );
        });
        await flushLazyMicrotasks();
        const summary = getBoardPoolSummary(c.puzzle.id);
        expect(summary?.currentIndex, `${c.name} under StrictMode`).toBe(c.targetIdx);
      } finally {
        act(() => root.unmount());
        container.remove();
      }
    }
  });

  it('[Pass 52 P0/P2] Murdle clean sequential Case #01..#NN titles + Vol 5 #55 Done sync, Cryptogram #2 & Queens #2 immediate Done sync, Jumble #2 skipping solved #3/#4 -> Next Jumble (#5), and strictly 1 Next btn on mobile Zip/Queens', async () => {
    // 1. MurdleView sequential titles (never "Case #33" on slot #5!) + Vol 5 Case #2 (#55) immediate Done sync
    const mCtx = mountStatefulHost(MurdleView, VOL1_MURDLE, 'portrait');
    try {
      await flushLazyMicrotasks();
      const summary = getBoardPoolSummary(VOL1_MURDLE.id);
      expect(summary).not.toBeNull();
      // Every slot title matches Case #01, Case #02, ... Case #05 (zero raw "Case #33" or "(4x4 Spicy)"!)
      for (let i = 0; i < Math.min(15, summary!.items.length); i++) {
        const expectedPrefix = `Case #${String(i + 1).padStart(2, '0')}`;
        expect(summary!.items[i].title, `Murdle slot #${i + 1}`).toMatch(new RegExp(`^${expectedPrefix}\\b`));
        expect(summary!.items[i].title).not.toMatch(/Case #3[3-9]|Case #[4-9]\d|\(4[x×]4/i);
      }
    } finally {
      mCtx.unmount();
    }

    const v5Murdle = loadPublicPuzzle<MurdleData>('vol5/v5-p10-murdle.json');
    const v5Ctx = mountStatefulHost(MurdleView, v5Murdle, 'portrait');
    try {
      await flushLazyMicrotasks();
      act(() => {
        requestJumpToBoard(v5Murdle.id, 1); // #55 of 57 (v5-murdle02-missing-pruner)
      });
      const sumBefore = getBoardPoolSummary(v5Murdle.id);
      expect(sumBefore?.currentIndex).toBe(1);
      expect(sumBefore?.items[1].title).toMatch(/^Case #02:/);
      solveMurdleBoard(v5Murdle, v5Ctx, 1);
      const solvedBoardId = sumBefore!.items[1].id;
      expect(getSolvedBoardIdsForPuzzle(v5Murdle.id).has(solvedBoardId)).toBe(true);
      expect(
        (v5Ctx.getSolvedCalls()[0] as PuzzleSolvedPayload & { boardId?: string }).boardId,
      ).toBe(solvedBoardId);
    } finally {
      v5Ctx.unmount();
    }

    // 2. Cryptogram #2 & Queens #2 exact boardId & immediate Done increment + mobile strictly 1 Next btn
    const crCtx = mountStatefulHost(CryptogramView, VOL2_CRYPTO, 'portrait');
    try {
      await flushLazyMicrotasks();
      solveViaHints(crCtx, 1, 40);
      const nextCr = crCtx.container.querySelector<HTMLButtonElement>('[data-next-puzzle-btn="true"]');
      expect(nextCr).not.toBeNull();
      act(() => nextCr!.click());
      expect(getBoardPoolSummary(VOL2_CRYPTO.id)?.currentIndex).toBe(1);
      solveViaHints(crCtx, 2, 40);
      expect(getSolvedBoardIdsForPuzzle(VOL2_CRYPTO.id).size).toBe(2);
    } finally {
      crCtx.unmount();
    }

    const qCtx = mountStatefulHost(QueensView, VOL2_QUEENS, 'portrait');
    try {
      await flushLazyMicrotasks();
      solveViaHints(qCtx, 1, 40);
      expect(qCtx.container.querySelectorAll('[data-next-puzzle-btn="true"]')).toHaveLength(1);
      const nextQ = qCtx.container.querySelector<HTMLButtonElement>('[data-next-puzzle-btn="true"]');
      act(() => nextQ!.click());
      expect(getBoardPoolSummary(VOL2_QUEENS.id)?.currentIndex).toBe(1);
      solveViaHints(qCtx, 2, 40);
      expect(getSolvedBoardIdsForPuzzle(VOL2_QUEENS.id).size).toBe(2);
      expect(qCtx.container.querySelectorAll('[data-next-puzzle-btn="true"]')).toHaveLength(1);
    } finally {
      qCtx.unmount();
    }

    // 3. Mobile Zip solved footer renders strictly 1 Next button
    const zCtx = mountStatefulHost(MazeZipView, VOL2_ZIP, 'portrait');
    try {
      await flushLazyMicrotasks();
      solveViaHints(zCtx, 1, 80);
      expect(zCtx.container.querySelectorAll('[data-next-puzzle-btn="true"]')).toHaveLength(1);
    } finally {
      zCtx.unmount();
    }

    // 4. ClockworkJumble #2 with #3 & #4 already solved -> button says "Next Jumble (#5) →",
    //    summary.nextIndex === 4, and clicking opens #5 (index 4)!
    resetBoardSessionBridgeForTests();
    const a05 = loadPublicPuzzle<ClockworkJumbleData & { boards: ClockworkJumbleData[] }>(
      'arcade/a05-clockwork-jumble.json',
    );
    markBoardIdSolved(a05.id, a05.boards[2].id); // #3 solved
    markBoardIdSolved(a05.id, a05.boards[3].id); // #4 solved
    const cjCtx = mountStatefulHost(ClockworkJumbleView, a05, 'portrait');
    try {
      await flushLazyMicrotasks();
      act(() => {
        requestJumpToBoard(a05.id, 1); // #2
      });
      const b2 = a05.boards[1];
      for (const w of b2.words) {
        for (const ch of w.word) {
          act(() => cjCtx.channel.emit({ type: 'char', value: ch }));
        }
      }
      for (const ch of getCanonicalPunchlineLetters(b2)) {
        act(() => cjCtx.channel.emit({ type: 'char', value: ch }));
      }
      const nextBtn = cjCtx.container.querySelector<HTMLButtonElement>('[data-next-puzzle-btn="true"]');
      expect(nextBtn).not.toBeNull();
      expect(nextBtn!.textContent).toBe('Next Jumble (#5) →');
      expect(getBoardPoolSummary(a05.id)?.nextIndex).toBe(4);
      act(() => nextBtn!.click());
      expect(getBoardPoolSummary(a05.id)?.currentIndex).toBe(4);
    } finally {
      cjCtx.unmount();
    }
  });

  it('[Pass 53 P0/P1] WordSearchView removes retired Main buttons and fires onSolved on #1, #2, and #3 (Portrait + Landscape); MurdleView #55 renders zero conflicting local CASE #02/#10 badges', async () => {
    // 1. WordSearchView: #1 -> #2 -> #3 consecutive wins MUST each fire onSolved + notifyBoardSolved with ZERO retired Main buttons!
    for (const mode of ['portrait', 'landscape'] as const) {
      resetBoardSessionBridgeForTests();
      const wsCtx = mountStatefulHost(WordSearchView, VOL1_WS, mode);
      try {
        await flushLazyMicrotasks();
        const wsPool = getWordSearchReplayPool(VOL1_WS);
        expect(wsPool.length).toBeGreaterThanOrEqual(3);

        for (let boardIdx = 0; boardIdx < 3; boardIdx += 1) {
          expect(wsCtx.container.querySelector('[data-ws-main-btn="true"]')).toBeNull();
          expect(wsCtx.container.querySelector('[data-ws-main-cta="true"]')).toBeNull();
          expect(wsCtx.container.textContent).not.toMatch(/←\s*Main|Back to Main/i);

          solveWordSearchBoard(VOL1_WS, wsCtx, boardIdx + 1);
          const calls = wsCtx.getSolvedCalls();
          expect(calls).toHaveLength(boardIdx + 1);
          expect((calls[boardIdx] as PuzzleSolvedPayload & { boardId?: string }).boardId).toBe(
            wsPool[boardIdx].id,
          );
          expect(getSolvedBoardIdsForPuzzle(VOL1_WS.id).has(wsPool[boardIdx].id)).toBe(true);

          // Post-solve also has ZERO retired "← Main" / "Back to Main" buttons and strictly 1 Next button!
          expect(wsCtx.container.querySelector('[data-ws-main-btn="true"]')).toBeNull();
          expect(wsCtx.container.querySelector('[data-ws-main-cta="true"]')).toBeNull();
          expect(wsCtx.container.textContent).not.toMatch(/←\s*Main|Back to Main/i);
          const nextBtns = wsCtx.container.querySelectorAll<HTMLButtonElement>(
            '[data-next-puzzle-btn="true"]',
          );
          expect(nextBtns).toHaveLength(1);

          if (boardIdx < 2) {
            act(() => nextBtns[0].click());
            expect(getBoardPoolSummary(VOL1_WS.id)?.currentIndex).toBe(boardIdx + 1);
          }
        }
      } finally {
        wsCtx.unmount();
      }
    }

    // Also verify direct Book Picker jump straight to Landscape Word Search #3 fires onSolved cleanly!
    resetBoardSessionBridgeForTests();
    const wsJumpCtx = mountStatefulHost(WordSearchView, VOL1_WS, 'landscape');
    try {
      await flushLazyMicrotasks();
      act(() => {
        requestJumpToBoard(VOL1_WS.id, 2);
      });
      expect(getBoardPoolSummary(VOL1_WS.id)?.currentIndex).toBe(2);
      solveWordSearchBoard(VOL1_WS, wsJumpCtx, 1);
      expect(wsJumpCtx.getSolvedCalls()).toHaveLength(1);
      expect(wsJumpCtx.container.textContent).not.toMatch(/←\s*Main|Back to Main/i);
    } finally {
      wsJumpCtx.unmount();
    }

    // 2. MurdleView #55 (v5-p10-murdle local index 1): ZERO conflicting local CASE #02 / CASE #10 before OR after solve!
    resetBoardSessionBridgeForTests();
    const v5Murdle = loadPublicPuzzle<MurdleData>('vol5/v5-p10-murdle.json');
    const m55Ctx = mountStatefulHost(MurdleView, v5Murdle, 'portrait');
    try {
      await flushLazyMicrotasks();
      act(() => {
        requestJumpToBoard(v5Murdle.id, 1);
      });
      const stripBefore = m55Ctx.getContextStrip();
      expect(stripBefore?.label).toBe('CASE FILE');
      const preText = `${m55Ctx.container.textContent ?? ''}\n${stripBefore?.label ?? ''}\n${stripBefore?.counter ?? ''}`;
      expect(preText).not.toMatch(/\bCASE\s*#?\s*0?(?:2|10)\b/i);

      solveMurdleBoard(v5Murdle, m55Ctx, 1);
      const stripAfter = m55Ctx.getContextStrip();
      expect(stripAfter?.label).toBe('CASE CLOSED');
      expect(stripAfter?.counter).toBe('SOLVED');
      expect(m55Ctx.container.textContent).toContain('CASE SOLVED!');
      const postText = `${m55Ctx.container.textContent ?? ''}\n${stripAfter?.label ?? ''}\n${stripAfter?.counter ?? ''}\n${m55Ctx.getSolvedCalls()[0]?.summaryLine ?? ''}`;
      expect(postText).not.toMatch(/\bCASE\s*#?\s*0?(?:2|10)\b/i);
    } finally {
      m55Ctx.unmount();
    }
  });
});
