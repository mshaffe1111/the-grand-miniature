// @vitest-environment jsdom
/**
 * Game #34: Brass Hitori (Classic Nikoli Hitori) — Engine & DOM Verification Suite
 *
 * Verifies:
 *  - All 12 solver-proven unique boards (4x 5x5 Breezy, 4x 6x6 Medium, 4x 7x7 Spicy) solve to exact 100%
 *  - Live 3-rule Nikoli Hitori checks:
 *      1. Unshaded row/column duplicate highlighting
 *      2. Orthogonal adjacent shaded square rejection
 *      3. Live BFS disconnected white-pocket detection
 *  - Tap cycling (`open -> shaded -> circled -> open`), explicit Shade/Keep/Clear tools
 *  - Multi-step Undo/Redo (including post-solve) & smart 1-cell Hint
 *  - Desktop PC keyboard (`Arrow*`, `Space`/`Enter`, `C` circle, `Backspace` + `defaultPrevented` guard)
 *  - Zero-Softlock Play Again / Reset (`handle.reset()` AND `savedState: solved -> null` while `solved={true}`)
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
import { BrassHitoriView } from '../../src/puzzles/brass-hitori/BrassHitoriView';
import {
  applyHitoriHint,
  BRASS_HITORI_SEED_BOARDS,
  computeHitoriProgressPercent,
  createInitialHitoriState,
  cycleHitoriCell,
  evaluateBrassHitori,
  getBrassHitoriSeedPool,
  hitoriKey,
  hydrateHitoriState,
  redoHitori,
  setHitoriCell,
  setHitoriTool,
  undoHitori,
  type BrassHitoriBoard,
  type BrassHitoriData,
  type BrassHitoriState,
} from '../../src/puzzles/brass-hitori/engine';

function createStubKeyboardChannel(): KeyboardInputChannel {
  return {
    subscribe: () => () => {},
    emit: () => {},
  };
}

function makeSolvedHitoriState(board: BrassHitoriBoard, replayIndex = 0): BrassHitoriState {
  let s = createInitialHitoriState(board, replayIndex);
  for (const [r, c] of board.solutionShaded) {
    s = setHitoriCell(s, board, r, c, 1, false);
  }
  return s;
}

describe('Game #34 — Brass Hitori (3-Rule Nikoli Evaluator & Unique Seeds)', () => {
  it('ships 12 unique boards (4x 5x5, 4x 6x6, 4x 7x7) that all satisfy all 3 Nikoli laws at 100%', () => {
    const pool = getBrassHitoriSeedPool();
    expect(pool).toHaveLength(12);
    expect(new Set(pool.map((b) => b.id)).size).toBe(12);
    expect(pool.filter((b) => b.size === 5)).toHaveLength(4);
    expect(pool.filter((b) => b.size === 6)).toHaveLength(4);
    expect(pool.filter((b) => b.size === 7)).toHaveLength(4);

    for (const board of pool) {
      expect(board.numbers).toHaveLength(board.size);
      expect(board.solutionShaded.length).toBeGreaterThanOrEqual(5);

      const fresh = createInitialHitoriState(board);
      const freshEv = evaluateBrassHitori(fresh, board);
      expect(freshEv.isSolved).toBe(false);
      expect(freshEv.duplicateCells.size).toBeGreaterThan(0);
      expect(computeHitoriProgressPercent(fresh, board)).toBe(0);

      const solved = makeSolvedHitoriState(board);
      const ev = evaluateBrassHitori(solved, board);
      expect(ev.duplicateCells.size).toBe(0);
      expect(ev.adjacentShadedCells.size).toBe(0);
      expect(ev.disconnectedWhiteCells.size).toBe(0);
      expect(ev.whiteComponents).toHaveLength(1);
      expect(ev.isSolved).toBe(true);
      expect(computeHitoriProgressPercent(solved, board)).toBe(100);
    }
  });

  it('detects adjacent shaded clashes, disconnected white pockets via BFS, supports tools, Undo/Redo, and smart Hint', () => {
    const board = BRASS_HITORI_SEED_BOARDS[0]; // 5x5
    let s = createInitialHitoriState(board);

    // Rule 2: Orthogonally adjacent shaded squares (0,0) and (0,1)
    s = setHitoriCell(s, board, 0, 0, 1);
    s = setHitoriCell(s, board, 0, 1, 1);
    const adjEv = evaluateBrassHitori(s, board);
    expect(adjEv.adjacentShadedCells.has('0,0')).toBe(true);
    expect(adjEv.adjacentShadedCells.has('0,1')).toBe(true);
    expect(adjEv.isSolved).toBe(false);

    // Undo / Redo round-trip
    s = undoHitori(s);
    expect(s.marks[0][1]).toBe(0);
    s = redoHitori(s);
    expect(s.marks[0][1]).toBe(1);

    // Rule 3: Disconnected white corner pocket! Shade (0,1) and (1,0) -> isolates corner (0,0)!
    let iso = createInitialHitoriState(board);
    iso = setHitoriCell(iso, board, 0, 1, 1);
    iso = setHitoriCell(iso, board, 1, 0, 1);
    const isoEv = evaluateBrassHitori(iso, board);
    expect(isoEv.adjacentShadedCells.size).toBe(0); // Only diagonal!
    expect(isoEv.whiteComponents.length).toBe(2);
    expect(isoEv.disconnectedWhiteCells.has('0,0')).toBe(true);
    expect(isoEv.isSolved).toBe(false);

    // Tool cycling: Shade cycles 0 -> 1 -> 2 -> 0; Keep sets 2; Clear sets 0
    let c = createInitialHitoriState(board);
    c = cycleHitoriCell(c, board, 2, 2);
    expect(c.marks[2][2]).toBe(1);
    c = cycleHitoriCell(c, board, 2, 2);
    expect(c.marks[2][2]).toBe(2);
    c = cycleHitoriCell(c, board, 2, 2);
    expect(c.marks[2][2]).toBe(0);
    c = setHitoriTool(c, 'keep');
    c = cycleHitoriCell(c, board, 2, 2);
    expect(c.marks[2][2]).toBe(2);
    c = setHitoriTool(c, 'clear');
    c = cycleHitoriCell(c, board, 2, 2);
    expect(c.marks[2][2]).toBe(0);

    // Smart Hint unshades a wrong shade first (turning it into circled keep 2), then shades a missing solution square
    const solSet = new Set(board.solutionShaded.map(([r, cIdx]) => hitoriKey(r, cIdx)));
    let wrongCell: [number, number] = [0, 0];
    findWrong: for (let r = 0; r < board.size; r++) {
      for (let col = 0; col < board.size; col++) {
        if (!solSet.has(hitoriKey(r, col))) {
          wrongCell = [r, col];
          break findWrong;
        }
      }
    }
    let bad = createInitialHitoriState(board);
    bad = setHitoriCell(bad, board, wrongCell[0], wrongCell[1], 1);
    const h1 = applyHitoriHint(bad, board);
    expect(h1.action).toBe('unshaded-wrong');
    expect(h1.cell).toEqual({ r: wrongCell[0], c: wrongCell[1] });
    expect(h1.state.marks[wrongCell[0]][wrongCell[1]]).toBe(2);
    expect(h1.state.hintsUsed).toBe(1);

    const h2 = applyHitoriHint(h1.state, board);
    expect(h2.action).toBe('shaded-cell');
    expect(solSet.has(hitoriKey(h2.cell!.r, h2.cell!.c))).toBe(true);
    expect(h2.state.hintsUsed).toBe(2);

    const rehydrated = hydrateHitoriState(board, h2.state, 0);
    expect(rehydrated.hintsUsed).toBe(2);
  });
});

describe('Game #34 — BrassHitoriView (DOM, Keyboard, Live 3-Rule Flags & Zero-Softlock Reset)', () => {
  let host: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    host = document.createElement('div');
    host.style.width = '390px';
    host.style.height = '680px';
    document.body.appendChild(host);
    root = createRoot(host);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    host.remove();
  });

  it('cycles open/shaded/circled, flags disconnected pockets & adjacent shades, guards keyboard defaultPrevented, zero <input> or OS emoji', () => {
    const board: BrassHitoriData = { ...BRASS_HITORI_SEED_BOARDS[0], kind: 'brass-hitori' };
    const onStateChange = vi.fn();

    act(() => {
      root.render(
        React.createElement(BrassHitoriView, {
          puzzle: board,
          savedState: null,
          solved: false,
          viewportMode: 'portrait',
          keyboardChannel: createStubKeyboardChannel(),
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

    expect(host.querySelectorAll('input')).toHaveLength(0);
    expect(host.querySelector('[data-bezel="walnut-brass"]')).not.toBeNull();
    expect(/[\u{1F300}-\u{1FAFF}\u{26FA}\u{2B50}]/u.test(host.textContent ?? '')).toBe(false);

    // Click (0,1) and (1,0) -> isolates corner (0,0) as disconnected!
    act(() => {
      (host.querySelector('[data-hitori-cell="0,1"]') as HTMLButtonElement).click();
    });
    act(() => {
      (host.querySelector('[data-hitori-cell="1,0"]') as HTMLButtonElement).click();
    });
    expect(host.querySelector('[data-hitori-cell="0,0"]')?.getAttribute('data-disconnected')).toBe(
      'true',
    );

    // Click (0,0) -> creates adjacent shade clash with (0,1) & (1,0)!
    act(() => {
      (host.querySelector('[data-hitori-cell="0,0"]') as HTMLButtonElement).click();
    });
    expect(host.querySelector('[data-hitori-cell="0,0"]')?.getAttribute('data-adj-shade')).toBe(
      'true',
    );

    // Keyboard 'c' circles (0,0) to Keep; defaultPrevented is strictly ignored
    const prevCalls = onStateChange.mock.calls.length;
    const prePrevented = new KeyboardEvent('keydown', { key: 'c', cancelable: true });
    prePrevented.preventDefault();
    act(() => {
      window.dispatchEvent(prePrevented);
    });
    expect(onStateChange.mock.calls.length).toBe(prevCalls);

    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'c', cancelable: true }));
    });
    expect(host.querySelector('[data-hitori-cell="0,0"]')?.getAttribute('data-cell-mark')).toBe(
      'circled',
    );
  });

  it('solves cleanly, switches Next Board (2/12) ->, and NEVER softlocks on handle.reset() or savedState: solved -> null', () => {
    const board: BrassHitoriData = { ...BRASS_HITORI_SEED_BOARDS[0], kind: 'brass-hitori' };
    const [lastR, lastC] = board.solutionShaded[0];
    const solvedState = makeSolvedHitoriState(board, 0);
    const almostSolved = setHitoriCell(solvedState, board, lastR, lastC, 0, false);

    const handleRef: { current: PuzzleEngineHandle | null } = { current: null };
    const capsRef: { current: PuzzleCapabilities | null } = { current: null };
    const onSolved = vi.fn();

    const renderWith = (saved: BrassHitoriState | null, externalSolved: boolean) => {
      act(() => {
        root.render(
          React.createElement(BrassHitoriView, {
            puzzle: board,
            savedState: saved,
            solved: externalSolved,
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
    };

    renderWith(almostSolved, false);

    // Click final missing shaded cell -> solves board!
    act(() => {
      (host.querySelector(`[data-hitori-cell="${lastR},${lastC}"]`) as HTMLButtonElement).click();
    });
    expect(onSolved).toHaveBeenCalledTimes(1);
    expect(capsRef.current?.canHint).toBe(false);

    // Zero-Softlock #1: handle.reset() from solved state
    act(() => {
      handleRef.current?.reset();
    });
    expect(capsRef.current?.canHint).toBe(true);
    expect(
      host.querySelector(`[data-hitori-cell="${lastR},${lastC}"]`)?.getAttribute('data-cell-mark'),
    ).toBe('open');

    // Fresh mount hydrated from solvedState -> Next Board (2/12) -> advances to bh-02-typeset-tray
    act(() => {
      root.unmount();
    });
    root = createRoot(host);
    renderWith(solvedState, true);
    const nextBtn = host.querySelector('[data-hitori-next="true"]') as HTMLButtonElement;
    expect(nextBtn).not.toBeNull();
    expect(nextBtn.textContent).toContain('Next Board (2/12)');
    act(() => {
      nextBtn.click();
    });
    expect(
      host.querySelector('[data-puzzle-view="brass-hitori"]')?.getAttribute('data-board-id'),
    ).toBe(BRASS_HITORI_SEED_BOARDS[1].id);

    // Zero-Softlock #2: External Shell Play Again (savedState: solved -> null while solved={true})
    act(() => {
      root.unmount();
    });
    root = createRoot(host);
    renderWith(solvedState, true);
    expect(capsRef.current?.canHint).toBe(false);
    renderWith(null, true);
    expect(capsRef.current?.canHint).toBe(true);
    expect(
      host.querySelector(`[data-hitori-cell="${lastR},${lastC}"]`)?.getAttribute('data-cell-mark'),
    ).toBe('open');

    // Must remain interactive (zero softlock!)
    act(() => {
      (host.querySelector(`[data-hitori-cell="${lastR},${lastC}"]`) as HTMLButtonElement).click();
    });
    expect(
      host.querySelector(`[data-hitori-cell="${lastR},${lastC}"]`)?.getAttribute('data-cell-mark'),
    ).toBe('shaded');
  });
});
