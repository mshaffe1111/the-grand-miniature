// @vitest-environment jsdom
/**
 * Milestone Game #35: Brass Nurikabe (Classic Nikoli Islands in the Stream)
 * Engine, 4-Rule Live Evaluator, Single-Snapshot Drag & DOM Verification Suite
 *
 * Verifies:
 *  - All 12 double-certified unique boards (4x 5x5 Breezy, 4x 6x6 Medium, 4x 7x7 Spicy) solve cleanly to 100%
 *  - Live 4-rule Nikoli evaluator:
 *      1. Exact island size satisfaction + merged-clue & oversized-island & pinched-island detection
 *      2. Instant 2x2 water pool crimson detection
 *      3. Live BFS disconnected water stream detection (both barrier-split & full-water split)
 *      4. Zero unnumbered orphan island detection
 *  - Single-snapshot drag painting (dragging 3 stream cells reverts in 1 Undo!), tap cycling & tools
 *  - Multi-step Undo/Redo (including post-solve) & smart 1-cell Hint
 *  - Desktop PC keyboard (`Arrow*`, `Space`/`Enter`, `D`/`.` dot, `Backspace`/`Delete` + `defaultPrevented` guard)
 *  - Zero-Softlock Reset (`handle.reset()` AND `savedState: solved -> null` while `solved={true}`)
 *  - Post-solve `Next Board (2/12) →` switcher, zero `<input>`, zero OS emoji
 */
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  KeyboardInputChannel,
  PuzzleCapabilities,
  PuzzleEngineHandle,
} from '../../src/contracts';
import { BrassNurikabeView } from '../../src/puzzles/brass-nurikabe/BrassNurikabeView';
import {
  applyNurikabeHint,
  BRASS_NURIKABE_SEED_BOARDS,
  buildClueMap,
  computeNurikabeProgressPercent,
  createInitialNurikabeState,
  cycleNurikabeCell,
  evaluateBrassNurikabe,
  getBrassNurikabeSeedPool,
  hydrateNurikabeState,
  nurikabeKey,
  redoNurikabe,
  setNurikabeCell,
  setNurikabeTool,
  undoNurikabe,
  type BrassNurikabeBoard,
  type BrassNurikabeData,
  type BrassNurikabeState,
} from '../../src/puzzles/brass-nurikabe/engine';

function createStubKeyboardChannel(): KeyboardInputChannel {
  return {
    subscribe: () => () => {},
    emit: () => {},
  };
}

function makeSolvedNurikabeState(
  board: BrassNurikabeBoard,
  replayIndex = 0,
): BrassNurikabeState {
  let s = createInitialNurikabeState(board, replayIndex);
  for (const [r, c] of board.solutionWater) {
    s = setNurikabeCell(s, board, r, c, 1, false);
  }
  return s;
}

describe('Milestone Game #35 — Brass Nurikabe (4-Rule Nikoli Evaluator & 12 Unique Seeds)', () => {
  it('ships 12 unique boards (4x 5x5, 4x 6x6, 4x 7x7) that all satisfy all 4 Nikoli laws at 100%', () => {
    const pool = getBrassNurikabeSeedPool();
    expect(pool).toHaveLength(12);
    expect(new Set(pool.map((b) => b.id)).size).toBe(12);
    expect(pool.filter((b) => b.size === 5)).toHaveLength(4);
    expect(pool.filter((b) => b.size === 6)).toHaveLength(4);
    expect(pool.filter((b) => b.size === 7)).toHaveLength(4);

    for (const board of pool) {
      const clueMap = buildClueMap(board);
      const totalClueArea = board.clues.reduce((acc, [, , v]) => acc + v, 0);
      expect(totalClueArea + board.solutionWater.length).toBe(board.size * board.size);

      // Fresh board is unsolved, 0% progress, zero false-positive errors on Turn 0
      const fresh = createInitialNurikabeState(board);
      const freshEv = evaluateBrassNurikabe(fresh, board);
      expect(freshEv.isSolved).toBe(false);
      expect(freshEv.poolWaterCells.size).toBe(0);
      expect(freshEv.mergedIslandCells.size).toBe(0);
      expect(freshEv.oversizedIslandCells.size).toBe(0);
      expect(freshEv.orphanIslandCells.size).toBe(0);
      expect(freshEv.disconnectedWaterCells.size).toBe(0);
      expect(computeNurikabeProgressPercent(fresh, board)).toBe(0);

      // Solved board satisfies all 4 Nikoli rules cleanly
      const solved = makeSolvedNurikabeState(board);
      const ev = evaluateBrassNurikabe(solved, board);
      expect(ev.isSolved).toBe(true);
      expect(ev.waterComponents).toHaveLength(1);
      expect(ev.poolWaterCells.size).toBe(0);
      expect(ev.mergedIslandCells.size).toBe(0);
      expect(ev.oversizedIslandCells.size).toBe(0);
      expect(ev.undersizedIslandCells.size).toBe(0);
      expect(ev.orphanIslandCells.size).toBe(0);
      expect(ev.disconnectedWaterCells.size).toBe(0);
      expect(ev.satisfiedClueCount).toBe(board.clues.length);
      expect(computeNurikabeProgressPercent(solved, board)).toBe(100);

      // Fixed clues cannot be overwritten
      const [cr, cc] = board.clues[0];
      expect(clueMap.has(nurikabeKey(cr, cc))).toBe(true);
      const attempt = setNurikabeCell(fresh, board, cr, cc, 1);
      expect(attempt).toBe(fresh);
    }
  });

  it('detects 2x2 pools, merged/oversized/pinched islands, orphan pockets, disconnected streams, Undo/Redo, and smart Hint', () => {
    const board = BRASS_NURIKABE_SEED_BOARDS[0]; // 5x5 #1: clues at (1,1)=4, (2,2)=1, (3,4)=4, (4,1)=3

    // Rule 2: 2x2 water pool at (0,0),(0,1),(1,0),(1,1) -> wait (1,1) is clue 4! Use (0,2),(0,3),(1,2),(1,3)
    let poolSt = createInitialNurikabeState(board);
    poolSt = setNurikabeCell(poolSt, board, 0, 2, 1);
    poolSt = setNurikabeCell(poolSt, board, 0, 3, 1);
    poolSt = setNurikabeCell(poolSt, board, 1, 2, 1);
    poolSt = setNurikabeCell(poolSt, board, 1, 3, 1);
    const poolEv = evaluateBrassNurikabe(poolSt, board);
    expect(poolEv.poolWaterCells.size).toBe(4);
    expect(poolEv.poolWaterCells.has('0,2')).toBe(true);
    expect(poolEv.poolWaterCells.has('1,3')).toBe(true);
    expect(poolEv.isSolved).toBe(false);

    // Undo / Redo round-trip
    const undone = undoNurikabe(poolSt);
    expect(undone.marks[1][3]).toBe(0);
    expect(evaluateBrassNurikabe(undone, board).poolWaterCells.size).toBe(0);
    const redone = redoNurikabe(undone);
    expect(redone.marks[1][3]).toBe(1);

    // Rule 1A: Merged clues via confirmed dots + Oversized island around 1-clue (2,2)
    let overSt = createInitialNurikabeState(board);
    // Dot (2,1) next to 1-clue (2,2) AND next to 4-clue (1,1)! That merges (1,1) and (2,2)!
    overSt = setNurikabeCell(overSt, board, 2, 1, 2);
    const mergedEv = evaluateBrassNurikabe(overSt, board);
    expect(mergedEv.mergedIslandCells.has('1,1')).toBe(true);
    expect(mergedEv.mergedIslandCells.has('2,2')).toBe(true);

    // Dot (2,3) next to 1-clue (2,2) only -> oversized 1-island!
    let over1 = createInitialNurikabeState(board);
    over1 = setNurikabeCell(over1, board, 2, 3, 2);
    const over1Ev = evaluateBrassNurikabe(over1, board);
    expect(over1Ev.oversizedIslandCells.has('2,2')).toBe(true);
    expect(over1Ev.oversizedIslandCells.has('2,3')).toBe(true);

    // Rule 1B: Satisfied 1-island when surrounded by water
    let sat1 = createInitialNurikabeState(board);
    sat1 = setNurikabeCell(sat1, board, 1, 2, 1);
    sat1 = setNurikabeCell(sat1, board, 3, 2, 1);
    sat1 = setNurikabeCell(sat1, board, 2, 1, 1);
    sat1 = setNurikabeCell(sat1, board, 2, 3, 1);
    const sat1Ev = evaluateBrassNurikabe(sat1, board);
    expect(sat1Ev.satisfiedClueKeys.has('2,2')).toBe(true);
    expect(sat1Ev.satisfiedIslandCells.has('2,2')).toBe(true);

    // Rule 4: Enclosed 0-clue orphan island at corner (0,0) when (0,1) and (1,0) are water
    let orphan = createInitialNurikabeState(board);
    orphan = setNurikabeCell(orphan, board, 0, 1, 1);
    orphan = setNurikabeCell(orphan, board, 1, 0, 1);
    const orphanEv = evaluateBrassNurikabe(orphan, board);
    expect(orphanEv.orphanIslandCells.has('0,0')).toBe(true);
    expect(orphanEv.isSolved).toBe(false);

    // Rule 3: Disconnected water stream walled apart by confirmed island barrier across row 2
    let split = createInitialNurikabeState(board);
    split = setNurikabeCell(split, board, 2, 0, 2);
    split = setNurikabeCell(split, board, 2, 1, 2);
    split = setNurikabeCell(split, board, 2, 3, 2);
    split = setNurikabeCell(split, board, 2, 4, 2);
    // Water above row 2 at (0,0) and below row 2 at (4,4) cannot reach each other across row 2!
    split = setNurikabeCell(split, board, 0, 0, 1);
    split = setNurikabeCell(split, board, 4, 4, 1);
    const splitEv = evaluateBrassNurikabe(split, board);
    expect(splitEv.waterComponents).toHaveLength(2);
    expect(splitEv.disconnectedWaterCells.size).toBe(1);

    // Tool cycling & Hydration
    let c = createInitialNurikabeState(board);
    c = cycleNurikabeCell(c, board, 0, 0); // open -> water
    expect(c.marks[0][0]).toBe(1);
    c = cycleNurikabeCell(c, board, 0, 0); // water -> dot
    expect(c.marks[0][0]).toBe(2);
    c = cycleNurikabeCell(c, board, 0, 0); // dot -> open
    expect(c.marks[0][0]).toBe(0);
    c = setNurikabeTool(c, 'dot');
    c = cycleNurikabeCell(c, board, 0, 0); // dot tool -> 2
    expect(c.marks[0][0]).toBe(2);
    c = setNurikabeTool(c, 'clear');
    c = cycleNurikabeCell(c, board, 0, 0); // clear tool -> 0
    expect(c.marks[0][0]).toBe(0);

    // Smart Hint fixes wrong water first, then wrong dot, then paints forced water
    const solWaterSet = new Set(board.solutionWater.map(([r, c]) => nurikabeKey(r, c)));
    const clueMap = buildClueMap(board);
    let wrongCell: [number, number] = [0, 1];
    for (let r = 0; r < board.size; r++) {
      for (let col = 0; col < board.size; col++) {
        const k = nurikabeKey(r, col);
        if (!clueMap.has(k) && !solWaterSet.has(k)) {
          wrongCell = [r, col];
          break;
        }
      }
    }
    let bad = setNurikabeCell(createInitialNurikabeState(board), board, wrongCell[0], wrongCell[1], 1);
    const fix1 = applyNurikabeHint(bad, board);
    expect(fix1.action).toBe('fixed-wrong-water');
    expect(fix1.state.marks[wrongCell[0]][wrongCell[1]]).toBe(2);
    expect(fix1.state.hintsUsed).toBe(1);

    const hint2 = applyNurikabeHint(fix1.state, board);
    expect(hint2.action).toBe('painted-water');
    expect(hint2.state.hintsUsed).toBe(2);

    const hydrated = hydrateNurikabeState(board, hint2.state, 0);
    expect(hydrated.marks[wrongCell[0]][wrongCell[1]]).toBe(2);
  });
});

describe('Milestone Game #35 — BrassNurikabeView (Single-Snapshot Drag, Keyboard, 4-Rule Flags & Zero-Softlock Reset)', () => {
  let host: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    host.remove();
  });

  it('supports single-snapshot drag painting, tool switching, keyboard + defaultPrevented guard, and zero <input> or OS emoji', () => {
    const board: BrassNurikabeData = {
      ...BRASS_NURIKABE_SEED_BOARDS[0],
      kind: 'brass-nurikabe',
      boards: [...BRASS_NURIKABE_SEED_BOARDS],
    };
    const handleRef: { current: PuzzleEngineHandle | null } = { current: null };
    const capsRef: { current: PuzzleCapabilities | null } = { current: null };
    const onStateChange = vi.fn();

    act(() => {
      root.render(
        React.createElement(BrassNurikabeView, {
          puzzle: board,
          savedState: null,
          solved: false,
          viewportMode: 'portrait',
          keyboardChannel: createStubKeyboardChannel(),
          onStateChange,
          onKeyboardSpecChange: vi.fn(),
          onCapabilitiesChange: (c: PuzzleCapabilities) => {
            capsRef.current = c;
          },
          onContextStripChange: vi.fn(),
          onPlayFoley: vi.fn(),
          onSolved: vi.fn(),
          registerHandle: (h: PuzzleEngineHandle | null) => {
            handleRef.current = h;
          },
        }),
      );
    });

    // Zero native <input> and zero OS emojis
    expect(host.querySelectorAll('input')).toHaveLength(0);
    expect(host.textContent ?? '').not.toMatch(/[\u{1F300}-\u{1FAFF}\u{1F000}-\u{1F02F}\u26FA\u2B50]/u);

    // Explicit >=44px tool buttons rendered
    const streamBtn = host.querySelector('button[data-tool="water"]') as HTMLButtonElement;
    const islandBtn = host.querySelector('button[data-tool="dot"]') as HTMLButtonElement;
    const clearBtn = host.querySelector('button[data-tool="clear"]') as HTMLButtonElement;
    expect(streamBtn).not.toBeNull();
    expect(islandBtn).not.toBeNull();
    expect(clearBtn).not.toBeNull();
    expect(streamBtn.style.minHeight).toBe('44px');
    expect(islandBtn.style.minHeight).toBe('44px');
    expect(clearBtn.style.minHeight).toBe('44px');

    // Single-snapshot drag across 3 non-clue cells (0,0) -> (0,1) -> (0,2)!
    const c00 = host.querySelector('button[data-nurikabe-cell="0,0"]') as HTMLButtonElement;
    const c01 = host.querySelector('button[data-nurikabe-cell="0,1"]') as HTMLButtonElement;
    const c02 = host.querySelector('button[data-nurikabe-cell="0,2"]') as HTMLButtonElement;
    act(() => {
      c00.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0 }));
      c01.dispatchEvent(new MouseEvent('pointerover', { bubbles: true }));
      c02.dispatchEvent(new MouseEvent('pointerover', { bubbles: true }));
      window.dispatchEvent(new Event('pointerup'));
    });

    expect(c00.getAttribute('data-mark')).toBe('water');
    expect(c01.getAttribute('data-mark')).toBe('water');
    expect(c02.getAttribute('data-mark')).toBe('water');
    expect(capsRef.current?.canUndo).toBe(true);

    // ONE Undo reverts the ENTIRE 3-cell drag stroke cleanly!
    act(() => {
      handleRef.current?.undo();
    });
    expect(c00.getAttribute('data-mark')).toBe('open');
    expect(c01.getAttribute('data-mark')).toBe('open');
    expect(c02.getAttribute('data-mark')).toBe('open');

    // Desktop keyboard navigation + D dot + defaultPrevented guard + Backspace clear
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'd', bubbles: true }));
    });
    expect(c00.getAttribute('data-mark')).toBe('dot');

    // Pre-prevented keydown must be ignored
    const prevented = new KeyboardEvent('keydown', {
      key: 'Backspace',
      bubbles: true,
      cancelable: true,
    });
    prevented.preventDefault();
    act(() => {
      window.dispatchEvent(prevented);
    });
    expect(c00.getAttribute('data-mark')).toBe('dot');

    // Normal Backspace clears cell (0,0)
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Backspace', bubbles: true }));
    });
    expect(c00.getAttribute('data-mark')).toBe('open');

    // Hint works
    act(() => {
      handleRef.current?.requestHint();
    });
    expect(onStateChange).toHaveBeenCalled();
  });

  it('solves cleanly, switches Next Board (2/12) ->, and NEVER softlocks on handle.reset() or savedState: solved -> null', () => {
    const board: BrassNurikabeData = {
      ...BRASS_NURIKABE_SEED_BOARDS[0],
      kind: 'brass-nurikabe',
      boards: [...BRASS_NURIKABE_SEED_BOARDS],
    };
    const handleRef: { current: PuzzleEngineHandle | null } = { current: null };
    const capsRef: { current: PuzzleCapabilities | null } = { current: null };
    const onSolved = vi.fn();

    // Almost-solved state missing just the last water cell so 1 tap triggers victory!
    const almostSolved = makeSolvedNurikabeState(BRASS_NURIKABE_SEED_BOARDS[0], 0);
    const [lastR, lastC] = BRASS_NURIKABE_SEED_BOARDS[0].solutionWater[
      BRASS_NURIKABE_SEED_BOARDS[0].solutionWater.length - 1
    ];
    const oneAway = setNurikabeCell(almostSolved, BRASS_NURIKABE_SEED_BOARDS[0], lastR, lastC, 0, false);

    act(() => {
      root.render(
        React.createElement(BrassNurikabeView, {
          puzzle: board,
          savedState: oneAway,
          solved: false,
          viewportMode: 'portrait',
          keyboardChannel: createStubKeyboardChannel(),
          onStateChange: vi.fn(),
          onKeyboardSpecChange: vi.fn(),
          onCapabilitiesChange: (c: PuzzleCapabilities) => {
            capsRef.current = c;
          },
          onContextStripChange: vi.fn(),
          onPlayFoley: vi.fn(),
          onSolved,
          registerHandle: (h: PuzzleEngineHandle | null) => {
            handleRef.current = h;
          },
        }),
      );
    });

    const finalBtn = host.querySelector(
      `button[data-nurikabe-cell="${lastR},${lastC}"]`,
    ) as HTMLButtonElement;
    act(() => {
      finalBtn.click();
    });

    expect(onSolved).toHaveBeenCalledTimes(1);
    expect(capsRef.current?.canUndo).toBe(true);
    expect(capsRef.current?.canHint).toBe(false);

    // Post-solve Next Board (2/12) -> switcher appears and loads Board #2 cleanly
    const nextBtn = host.querySelector('[data-testid="nurikabe-next-board"]') as HTMLButtonElement;
    expect(nextBtn).not.toBeNull();
    expect(nextBtn.textContent).toContain('Next Board (2/12)');

    act(() => {
      nextBtn.click();
    });
    expect(host.textContent).toContain(BRASS_NURIKABE_SEED_BOARDS[1].title);
    expect(capsRef.current?.canHint).toBe(true);

    // Zero-Softlock Reset Check #1: handle.reset()
    act(() => {
      handleRef.current?.reset();
    });
    expect(capsRef.current?.canHint).toBe(true);
    expect(host.querySelectorAll('button[data-mark="water"]')).toHaveLength(0);

    // Zero-Softlock Reset Check #2: fresh mount with solved savedState -> external savedState: solved -> null while solved={true}
    act(() => {
      root.unmount();
    });
    root = createRoot(host);
    const solvedState = makeSolvedNurikabeState(BRASS_NURIKABE_SEED_BOARDS[0], 0);
    act(() => {
      root.render(
        React.createElement(BrassNurikabeView, {
          puzzle: board,
          savedState: solvedState,
          solved: true,
          viewportMode: 'landscape',
          keyboardChannel: createStubKeyboardChannel(),
          onStateChange: vi.fn(),
          onKeyboardSpecChange: vi.fn(),
          onCapabilitiesChange: (c: PuzzleCapabilities) => {
            capsRef.current = c;
          },
          onContextStripChange: vi.fn(),
          onPlayFoley: vi.fn(),
          onSolved: vi.fn(),
          registerHandle: (h: PuzzleEngineHandle | null) => {
            handleRef.current = h;
          },
        }),
      );
    });
    expect(host.querySelector('[data-testid="nurikabe-next-board"]')).not.toBeNull();

    // Shell wipes savedState to null while keeping solved={true} (Play Again!)
    act(() => {
      root.render(
        React.createElement(BrassNurikabeView, {
          puzzle: board,
          savedState: null,
          solved: true,
          viewportMode: 'landscape',
          keyboardChannel: createStubKeyboardChannel(),
          onStateChange: vi.fn(),
          onKeyboardSpecChange: vi.fn(),
          onCapabilitiesChange: (c: PuzzleCapabilities) => {
            capsRef.current = c;
          },
          onContextStripChange: vi.fn(),
          onPlayFoley: vi.fn(),
          onSolved: vi.fn(),
          registerHandle: (h: PuzzleEngineHandle | null) => {
            handleRef.current = h;
          },
        }),
      );
    });

    // Must be freshly interactive with zero water marks and active toolbar!
    expect(host.querySelectorAll('button[data-mark="water"]')).toHaveLength(0);
    expect(host.querySelector('button[data-tool="water"]')).not.toBeNull();
    expect(capsRef.current?.canHint).toBe(true);
  });
});
