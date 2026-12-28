// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import type { KeyboardInputChannel, PuzzleEngineHandle } from '../../src/contracts';
import { CrossWordleView } from '../../src/puzzles/cross-wordle/CrossWordleView';
import {
  applyCrossWordleHint,
  computeCrossWordleFeedback,
  computeCrossWordleProgressPercent,
  createInitialCrossWordleState,
  CROSS_WORDLE_WIT,
  evaluateCrossWordle,
  getCrossWordleSeedPool,
  redoCrossWordle,
  swapCrossWordleTiles,
  undoCrossWordle,
} from '../../src/puzzles/cross-wordle/engine';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const NOOP_CHANNEL: KeyboardInputChannel = {
  subscribe: () => () => undefined,
  emit: () => undefined,
};

describe('Game #24: Brass Cross-Wordle (Crossword × Wordle Swap Hybrid)', () => {
  it('matches seed initialFeedback 100% cell-for-cell across all 32 live boards (cw24-01..32) and solves cleanly', () => {
    const pool = getCrossWordleSeedPool();
    expect(pool).toHaveLength(32);
    expect(pool.slice(0, 4).map((p) => p.id)).toEqual([
      'cw24-01-comet-press',
      'cw24-02-ridge-lodge',
      'cw24-03-rhino-prose',
      'cw24-04-latte-logic',
    ]);

    for (const board of pool) {
      const startState = createInitialCrossWordleState(board, 0);
      const startFeedback = computeCrossWordleFeedback(startState.grid, board.solutionGrid);
      const renderedRows = startFeedback.map((row) => row.join(''));
      expect(renderedRows).toEqual(board.initialFeedback);

      const solvedState = {
        ...startState,
        grid: board.solutionGrid.map((row) => row.split('')),
        swapsUsed: board.minSwaps,
      };
      const ev = evaluateCrossWordle(solvedState, board);
      expect(ev.isSolved).toBe(true);
      expect(ev.greenCount).toBe(21);
      expect(ev.totalLetterTiles).toBe(21);
      expect(computeCrossWordleProgressPercent(solvedState, board)).toBe(100);
    }
  });

  it('protects locked Emerald tiles, dynamically recalculates feedback on swap, supports Hint and post-solve Undo/Redo', () => {
    const [board] = getCrossWordleSeedPool(); // cw24-01-comet-press
    let s = createInitialCrossWordleState(board, 0);

    // (0,0)='C' is locked Emerald ('G') -> swap MUST be refused as 'locked-tile' without costing a swap!
    const lockedTry = swapCrossWordleTiles(s, board, [0, 0], [0, 1]);
    expect(lockedTry.outcome.kind).toBe('locked-tile');
    expect(lockedTry.state.swapsUsed).toBe(0);

    // Swap two unlocked tiles: (0,1)='M' and (0,2)='G' -> costs 1 swap, recalculates live feedback!
    const sw1 = swapCrossWordleTiles(s, board, [0, 1], [0, 2]);
    expect(sw1.outcome.kind).toBe('swapped');
    expect(sw1.state.swapsUsed).toBe(1);
    expect(evaluateCrossWordle(sw1.state, board).swapsRemaining).toBe(14);
    // (0,2) is now 'M' which matches solutionGrid[0][2]='M' -> locks Emerald ('G') immediately!
    expect(evaluateCrossWordle(sw1.state, board).feedback[0][2]).toBe('G');
    s = sw1.state;

    // Non-spoiler single-swap hint locks at least 1 letter without costing a swap
    const greenBefore = evaluateCrossWordle(s, board).greenCount;
    const h = applyCrossWordleHint(s, board);
    expect(h.swapped).not.toBeNull();
    expect(h.state.swapsUsed).toBe(1);
    expect(h.state.hintsUsed).toBe(1);
    expect(evaluateCrossWordle(h.state, board).greenCount).toBeGreaterThan(greenBefore);

    // Solve by applying hints up to completion, then verify post-solve Undo/Redo!
    let cur = h.state;
    for (let step = 0; step < 20 && !evaluateCrossWordle(cur, board).isSolved; step++) {
      cur = applyCrossWordleHint(cur, board).state;
    }
    expect(evaluateCrossWordle(cur, board).isSolved).toBe(true);

    const undone = undoCrossWordle(cur, board);
    expect(evaluateCrossWordle(undone, board).isSolved).toBe(false);
    const redone = redoCrossWordle(undone, board);
    expect(evaluateCrossWordle(redone, board).isSolved).toBe(true);
  });

  it('ZERO-SPOILER LAW: CrossWordleView NEVER reveals unsolved target words on loss (0 swaps) and cleanly resets via Try Again', () => {
    const [board] = getCrossWordleSeedPool(); // COMET / ENTER / MERGE / CREAM / MOTOR / THREE
    const lostState = {
      ...createInitialCrossWordleState(board, 0),
      swapsUsed: board.parSwaps,
      status: 'lost' as const,
    };

    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);
    const onStateChange = vi.fn();

    act(() => {
      root.render(
        React.createElement(CrossWordleView, {
          puzzle: board,
          savedState: lostState,
          solved: false,
          viewportMode: 'portrait',
          keyboardChannel: NOOP_CHANNEL,
          onStateChange,
          onKeyboardSpecChange: vi.fn(),
          onCapabilitiesChange: vi.fn(),
          onContextStripChange: vi.fn(),
          onPlayFoley: vi.fn(),
          onSolved: vi.fn(),
          registerHandle: vi.fn(),
        }),
      );
    });

    expect(container.querySelector('[data-swaps-left]')?.getAttribute('data-swaps-left')).toBe('0');
    expect(container.querySelector('[data-cw-notice="true"]')?.textContent).toBe(
      CROSS_WORDLE_WIT.outOfSwapsQuip,
    );
    // ZERO solution words leaked anywhere in DOM!
    for (const secret of ['COMET', 'ENTER', 'MERGE', 'CREAM', 'MOTOR', 'THREE']) {
      expect(container.textContent).not.toContain(secret);
    }

    // Try Again resets swaps cleanly to 0 used / 15 left
    const retryBtn = container.querySelector<HTMLButtonElement>('[data-cw-retry="true"]');
    expect(retryBtn).not.toBeNull();
    act(() => retryBtn!.click());

    expect(container.querySelector('[data-swaps-left]')?.getAttribute('data-swaps-left')).toBe('15');
    const [nextState] = onStateChange.mock.calls[onStateChange.mock.calls.length - 1];
    expect(nextState.swapsUsed).toBe(0);
    expect(nextState.status).toBe('playing');

    act(() => root.unmount());
    container.remove();
  });

  it('CrossWordleView renders walnut-brass bezel, 4 watch-screw corners, clue peek, 2-tap swap, and post-solve Undo/Redo', () => {
    const [board] = getCrossWordleSeedPool();
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);
    const onKeyboardSpecChange = vi.fn();
    const onSolved = vi.fn();
    let handle: PuzzleEngineHandle | null = null;

    // Start 1 swap away from solving cw24-01-comet-press: swap (0,1)='O' & (0,2)='M' -> swapped!
    const almostGrid = board.solutionGrid.map((r) => r.split(''));
    almostGrid[0][1] = 'M';
    almostGrid[0][2] = 'O';
    const oneSwapAway = {
      ...createInitialCrossWordleState(board, 0),
      grid: almostGrid,
      swapsUsed: 9,
    };

    act(() => {
      root.render(
        React.createElement(CrossWordleView, {
          puzzle: board,
          savedState: oneSwapAway,
          solved: false,
          viewportMode: 'portrait',
          keyboardChannel: NOOP_CHANNEL,
          onStateChange: vi.fn(),
          onKeyboardSpecChange,
          onCapabilitiesChange: vi.fn(),
          onContextStripChange: vi.fn(),
          onPlayFoley: vi.fn(),
          onSolved,
          registerHandle: (h) => {
            handle = h;
          },
        }),
      );
    });

    expect(container.querySelector('[data-bezel="walnut-brass"]')).not.toBeNull();
    expect(container.querySelectorAll('[data-screw-cell]')).toHaveLength(4);
    expect(container.querySelector('input')).toBeNull();
    expect(onKeyboardSpecChange).toHaveBeenCalledWith({ kind: 'none' });

    // Subtle crossword clue peek (1A -> COMET clue)
    const clueBtn1A = container.querySelector<HTMLButtonElement>('[data-cw-clue-btn="A0"]')!;
    act(() => clueBtn1A.click());
    expect(container.querySelector('[data-cw-clue-text="true"]')?.textContent).toContain(
      'Icy traveler trailing a bright tail',
    );

    // 1-tap tile (0,1) -> 1-tap tile (0,2) solves the entire 6-word board in 10 swaps (minSwaps)!
    const t01 = container.querySelector<HTMLButtonElement>('[data-cw-tile="0,1"]')!;
    const t02 = container.querySelector<HTMLButtonElement>('[data-cw-tile="0,2"]')!;
    act(() => t01.click());
    expect(t01.getAttribute('aria-pressed')).toBe('true');
    act(() => t02.click());

    expect(onSolved).toHaveBeenCalledTimes(1);
    expect(container.querySelector('[data-cw-next="true"]')).not.toBeNull();

    // Once solved (status !== 'playing'), handle.undo() is disabled so solved state stays locked
    act(() => handle!.undo());
    expect(container.querySelector('[data-cw-tile="0,1"]')?.getAttribute('data-cw-feedback')).toBe('G');

    act(() => root.unmount());
    container.remove();
  });

  it('[Pass 51B P1-STATE] Hint -> Undo clears hint banner cleanly, and Loss screen disables Undo (canUndo: false), blocks zombie revival on handle.undo(), and requires clean Try Again', () => {
    const [board] = getCrossWordleSeedPool();
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);
    const onCapabilitiesChange = vi.fn();
    let handle: PuzzleEngineHandle | null = null;

    // 1. Fresh board: Hint shows notice -> Undo clears notice cleanly!
    act(() => {
      root.render(
        React.createElement(CrossWordleView, {
          puzzle: board,
          savedState: null,
          solved: false,
          viewportMode: 'portrait',
          keyboardChannel: NOOP_CHANNEL,
          onStateChange: vi.fn(),
          onKeyboardSpecChange: vi.fn(),
          onCapabilitiesChange,
          onContextStripChange: vi.fn(),
          onPlayFoley: vi.fn(),
          onSolved: vi.fn(),
          registerHandle: (h) => {
            handle = h;
          },
        }),
      );
    });
    act(() => handle!.requestHint());
    expect(container.textContent).toContain('Hint:');
    act(() => handle!.undo());
    expect(container.textContent).not.toContain('Hint:');

    act(() => root.unmount());
    const root2 = createRoot(container);

    // 2. Start 1 swap from losing, perform 1 wrong swap to hit 0 SWAPS LEFT (status === 'lost')
    const nearLoss = {
      ...createInitialCrossWordleState(board, 0),
      swapsUsed: board.parSwaps - 1,
    };

    act(() => {
      root2.render(
        React.createElement(CrossWordleView, {
          puzzle: board,
          savedState: nearLoss,
          solved: false,
          viewportMode: 'portrait',
          keyboardChannel: NOOP_CHANNEL,
          onStateChange: vi.fn(),
          onKeyboardSpecChange: vi.fn(),
          onCapabilitiesChange,
          onContextStripChange: vi.fn(),
          onPlayFoley: vi.fn(),
          onSolved: vi.fn(),
          registerHandle: (h) => {
            handle = h;
          },
        }),
      );
    });

    // Find two unlocked tiles (feedback !== 'G') and swap them to burn the final swap
    const unlockedTiles = Array.from(
      container.querySelectorAll<HTMLButtonElement>('[data-cw-tile]'),
    ).filter((btn) => btn.getAttribute('data-cw-feedback') !== 'G');
    expect(unlockedTiles.length).toBeGreaterThanOrEqual(2);
    act(() => unlockedTiles[0].click());
    act(() => unlockedTiles[1].click());

    expect(container.querySelector('[data-swaps-left]')?.getAttribute('data-swaps-left')).toBe('0');
    expect(onCapabilitiesChange.mock.calls.at(-1)?.[0]?.canUndo).toBe(false);
    expect(onCapabilitiesChange.mock.calls.at(-1)?.[0]?.canRedo).toBe(false);

    // Calling handle.undo() on loss MUST NOT revive 1 SWAPS LEFT or leave a zombie banner!
    act(() => handle!.undo());
    expect(container.querySelector('[data-swaps-left]')?.getAttribute('data-swaps-left')).toBe('0');

    act(() => root2.unmount());
    container.remove();
  });

  it('[P0-BLOCKER-ARC04-RESET & P1-3] handle.reset() and savedState->null completely un-solve board with full maxSwaps, canHint: true, onStateChange(0), and content-box inner grid', () => {
    const [board] = getCrossWordleSeedPool();
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);
    const onStateChange = vi.fn();
    const onCapabilitiesChange = vi.fn();
    const onSolved = vi.fn();
    let handle: PuzzleEngineHandle | null = null;

    const solvedSaved = {
      ...createInitialCrossWordleState(board, 0),
      grid: board.solutionGrid.map((r) => r.split('')),
      swapsUsed: board.minSwaps,
      status: 'won' as const,
    };

    const renderView = (
      saved: typeof solvedSaved | null,
      solvedProp: boolean,
      viewportMode: 'portrait' | 'portrait-tight' | 'landscape' | 'desktop' = 'portrait',
      mountKey = 'pathA',
    ) => {
      act(() => {
        root.render(
          React.createElement(CrossWordleView, {
            key: mountKey,
            puzzle: board,
            savedState: saved,
            solved: solvedProp,
            viewportMode,
            keyboardChannel: NOOP_CHANNEL,
            onStateChange,
            onKeyboardSpecChange: vi.fn(),
            onCapabilitiesChange,
            onContextStripChange: vi.fn(),
            onPlayFoley: vi.fn(),
            onSolved,
            registerHandle: (h) => {
              handle = h;
            },
          }),
        );
      });
    };

    // 1. Verify [P1-3] content-box inner grid across all 4 viewports so Col 5 / Row 5 never overlap border
    for (const vp of ['portrait-tight', 'portrait', 'landscape', 'desktop'] as const) {
      renderView(solvedSaved, true, vp);
      const gridEl = container.querySelector<HTMLElement>('[role="grid"]')!;
      expect(gridEl.style.boxSizing).toBe('content-box');
    }

    expect(onCapabilitiesChange.mock.calls.at(-1)?.[0]?.canHint).toBe(false);
    expect(container.querySelector('[data-cw-next="true"]')).not.toBeNull();

    // 2. Solved -> handle.reset() -> unsolved with full parSwaps (15), canHint: true, onStateChange(initialState, 0)
    act(() => handle!.reset());
    const [resetState, resetPct] = onStateChange.mock.calls.at(-1)!;
    expect(resetPct).toBe(0);
    expect(resetState.swapsUsed).toBe(0);
    expect(resetState.status).toBe('playing');
    expect(resetState.grid).toEqual(board.startGrid.map((r) => r.split('')));
    expect(container.querySelector('[data-swaps-left]')?.getAttribute('data-swaps-left')).toBe(
      String(board.parSwaps),
    );
    expect(container.querySelector('[data-cw-next="true"]')).toBeNull();
    expect(onCapabilitiesChange.mock.calls.at(-1)?.[0]?.canHint).toBe(true);

    // 3. Solved -> savedState: null while solved={true} -> completely un-solves with full swaps and emits 0%
    renderView(solvedSaved, true, 'portrait', 'pathB');
    expect(onCapabilitiesChange.mock.calls.at(-1)?.[0]?.canHint).toBe(false);
    renderView(null, true, 'portrait', 'pathB');
    const [nullResetState, nullResetPct] = onStateChange.mock.calls.at(-1)!;
    expect(nullResetPct).toBe(0);
    expect(nullResetState.swapsUsed).toBe(0);
    expect(nullResetState.status).toBe('playing');
    expect(container.querySelector('[data-swaps-left]')?.getAttribute('data-swaps-left')).toBe(
      String(board.parSwaps),
    );
    expect(onCapabilitiesChange.mock.calls.at(-1)?.[0]?.canHint).toBe(true);

    act(() => root.unmount());
    container.remove();
  });
});
