// @vitest-environment jsdom
/**
 * Game #31: Clockwork Skyscrapers (Tower Sightlines) — Engine & DOM Verification Suite
 *
 * Verifies:
 *  - All 12 solver-proven unique boards (4x 4x4 Breezy, 4x 5x5 Medium, 4x 5x5 Spicy)
 *    are valid Latin squares matching every 4-edge spyglass sightline clue and solve to 100%
 *  - Visibility counter, row/col duplicate detection, violated complete sightline flagging
 *  - Ink vs Pencil notes + automatic row/col peer pruning, Undo/Redo, smart 1-cell Hint
 *  - PaperLogicPad spec (`logicMode: 'sudoku-6'`, exact `maxDigit: activePuzzle.size` -> zero dead keys!)
 *  - Physical Desktop PC keyboard (`Arrow*`, `1..N`, `Backspace`, `P`/`N` + `defaultPrevented` guard)
 *  - Zero-Softlock Play Again / Reset (`handle.reset()` AND `savedState: solved -> null` while `solved={true}`)
 *  - Post-solve `Next Board (2/12) →` switcher, zero `<input>`, zero OS emoji
 */
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  KeyboardEventPayload,
  KeyboardInputChannel,
  KeyboardListener,
  PuzzleCapabilities,
  PuzzleEngineHandle,
  ShellKeyboardSpec,
} from '../../src/contracts';
import { ClockworkSkyscrapersView } from '../../src/puzzles/clockwork-skyscrapers/ClockworkSkyscrapersView';
import {
  applySkyscrapersHint,
  CLOCKWORK_SKYSCRAPERS_SEED_BOARDS,
  computeSkyscrapersProgressPercent,
  countVisibleTowers,
  createInitialSkyscrapersState,
  eraseSkyscrapersCell,
  evaluateClockworkSkyscrapers,
  getClockworkSkyscrapersSeedPool,
  hydrateSkyscrapersState,
  inputSkyscrapersDigit,
  moveSkyscrapersSelection,
  redoSkyscrapers,
  selectSkyscrapersCell,
  setSkyscrapersTool,
  skyKey,
  undoSkyscrapers,
  type ClockworkSkyscrapersBoard,
  type ClockworkSkyscrapersData,
  type ClockworkSkyscrapersState,
} from '../../src/puzzles/clockwork-skyscrapers/engine';

function createLiveKeyboardChannel(): KeyboardInputChannel {
  const listeners = new Set<KeyboardListener>();
  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    emit(ev: KeyboardEventPayload) {
      for (const fn of listeners) fn(ev);
    },
  };
}

function makeSolvedSkyscrapersState(
  board: ClockworkSkyscrapersBoard,
  replayIndex = 0,
): ClockworkSkyscrapersState {
  const base = createInitialSkyscrapersState(board, replayIndex);
  return { ...base, values: board.solution.map((r) => [...r]) };
}

describe('Game #31 — Clockwork Skyscrapers (Sightline Math & Engine)', () => {
  it('computes visible tower counts accurately and certifies all 12 unique boards (4x 4x4, 8x 5x5) solve to exact 100%', () => {
    expect(countVisibleTowers([1, 2, 3, 4])).toBe(4);
    expect(countVisibleTowers([4, 3, 2, 1])).toBe(1);
    expect(countVisibleTowers([2, 1, 4, 3])).toBe(2);
    expect(countVisibleTowers([2, 4, 1, 5, 3])).toBe(3);

    const pool = getClockworkSkyscrapersSeedPool();
    expect(pool).toHaveLength(12);
    expect(new Set(pool.map((b) => b.id)).size).toBe(12);
    expect(pool.filter((b) => b.size === 4)).toHaveLength(4);
    expect(pool.filter((b) => b.size === 5)).toHaveLength(8);

    for (const board of pool) {
      const n = board.size;
      expect(board.top).toHaveLength(n);
      expect(board.bottom).toHaveLength(n);
      expect(board.left).toHaveLength(n);
      expect(board.right).toHaveLength(n);
      expect(board.solution).toHaveLength(n);

      // Verify solution is a strict Latin square matching all 4 edge clues
      for (let r = 0; r < n; r++) {
        expect(new Set(board.solution[r]).size).toBe(n);
        if (board.left[r] !== null) {
          expect(countVisibleTowers(board.solution[r])).toBe(board.left[r]);
        }
        if (board.right[r] !== null) {
          expect(countVisibleTowers([...board.solution[r]].reverse())).toBe(board.right[r]);
        }
      }
      for (let c = 0; c < n; c++) {
        const col = board.solution.map((row) => row[c]);
        expect(new Set(col).size).toBe(n);
        if (board.top[c] !== null) expect(countVisibleTowers(col)).toBe(board.top[c]);
        if (board.bottom[c] !== null) {
          expect(countVisibleTowers([...col].reverse())).toBe(board.bottom[c]);
        }
      }

      const fresh = createInitialSkyscrapersState(board);
      expect(evaluateClockworkSkyscrapers(fresh, board).isSolved).toBe(false);
      expect(computeSkyscrapersProgressPercent(fresh, board)).toBe(0);

      const solved = makeSolvedSkyscrapersState(board);
      const ev = evaluateClockworkSkyscrapers(solved, board);
      expect(ev.isSolved).toBe(true);
      expect(ev.duplicateCells.size).toBe(0);
      expect(ev.mismatchCount).toBe(0);
      expect(ev.satisfiedClueCount).toBe(ev.totalClueCount);
      expect(computeSkyscrapersProgressPercent(solved, board)).toBe(100);
    }
  });

  it('detects row/col duplicates, violated complete sightlines, supports Pencil pruning, Undo/Redo, and smart Hint', () => {
    const board = CLOCKWORK_SKYSCRAPERS_SEED_BOARDS[0]; // 4x4
    let s = createInitialSkyscrapersState(board);

    // Duplicate detection in row 0
    s = selectSkyscrapersCell(s, board, 0, 0);
    s = inputSkyscrapersDigit(s, board, 3);
    s = selectSkyscrapersCell(s, board, 0, 1);
    s = inputSkyscrapersDigit(s, board, 3);
    const dupEv = evaluateClockworkSkyscrapers(s, board);
    expect(dupEv.duplicateCells.has(skyKey(0, 0))).toBe(true);
    expect(dupEv.duplicateCells.has(skyKey(0, 1))).toBe(true);

    // Undo / Redo round-trip
    s = undoSkyscrapers(s);
    expect(s.values[0][1]).toBe(0);
    s = redoSkyscrapers(s);
    expect(s.values[0][1]).toBe(3);

    // Violated complete sightline: fill a row with a valid permutation that violates its clue
    const clueRow = board.left.findIndex((cl) => cl !== null);
    expect(clueRow).toBeGreaterThanOrEqual(0);
    const targetLeft = board.left[clueRow]!;
    // Pick a permutation whose visible count != targetLeft
    const wrongPerm = targetLeft === 4 ? [4, 3, 2, 1] : [1, 2, 3, 4];
    let badRow = createInitialSkyscrapersState(board);
    for (let c = 0; c < board.size; c++) {
      badRow = selectSkyscrapersCell(badRow, board, clueRow, c);
      badRow = inputSkyscrapersDigit(badRow, board, wrongPerm[c]);
    }
    const misEv = evaluateClockworkSkyscrapers(badRow, board);
    expect(misEv.leftStatus[clueRow]).toBe('mismatch');
    expect(misEv.mismatchCount).toBeGreaterThanOrEqual(1);
    expect(misEv.isSolved).toBe(false);

    // Pencil notes + automatic row/col peer pruning
    let p = createInitialSkyscrapersState(board);
    p = selectSkyscrapersCell(p, board, 0, 2);
    p = setSkyscrapersTool(p, 'pencil');
    p = inputSkyscrapersDigit(p, board, 2);
    p = inputSkyscrapersDigit(p, board, 4);
    expect(p.notes[0][2]).toEqual([2, 4]);
    p = selectSkyscrapersCell(p, board, 0, 0);
    p = setSkyscrapersTool(p, 'fill');
    p = inputSkyscrapersDigit(p, board, 2);
    expect(p.notes[0][2]).toEqual([4]);
    p = eraseSkyscrapersCell(p);
    expect(p.values[0][0]).toBe(0);

    // Smart Hint fixes wrong tower before placing a missing tower
    const sol00 = board.solution[0][0];
    const wrong00 = sol00 === board.size ? 1 : sol00 + 1;
    let w = createInitialSkyscrapersState(board);
    w = inputSkyscrapersDigit(w, board, wrong00);
    const h1 = applySkyscrapersHint(w, board);
    expect(h1.action).toBe('fixed-wrong');
    expect(h1.height).toBe(sol00);
    expect(h1.state.values[0][0]).toBe(sol00);
    expect(h1.state.hintsUsed).toBe(1);

    const h2 = applySkyscrapersHint(h1.state, board);
    expect(h2.action).toBe('placed-tower');
    expect(h2.state.hintsUsed).toBe(2);

    const rehydrated = hydrateSkyscrapersState(board, h2.state, 0);
    expect(rehydrated.values[0][0]).toBe(sol00);
    const moved = moveSkyscrapersSelection(rehydrated, board, 'right');
    expect(moved.selected).toEqual({
      r: rehydrated.selected.r,
      c: (rehydrated.selected.c + 1) % board.size,
    });
  });
});

describe('Game #31 — ClockworkSkyscrapersView (maxDigit PaperLogicPad, Keyboard, Zero-Softlock Reset)', () => {
  let host: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    host = document.createElement('div');
    host.style.width = '390px';
    host.style.height = '640px';
    document.body.appendChild(host);
    root = createRoot(host);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    host.remove();
  });

  it('publishes exact maxDigit (4 on 4x4), renders height-pip plinths, guards defaultPrevented keyboard, and renders zero <input>', () => {
    const board: ClockworkSkyscrapersData = {
      ...CLOCKWORK_SKYSCRAPERS_SEED_BOARDS[0],
      kind: 'clockwork-skyscrapers',
    };
    const channel = createLiveKeyboardChannel();
    const kbSpecRef: { current: ShellKeyboardSpec | null } = { current: null };
    const onStateChange = vi.fn();

    act(() => {
      root.render(
        React.createElement(ClockworkSkyscrapersView, {
          puzzle: board,
          savedState: null,
          solved: false,
          viewportMode: 'portrait',
          keyboardChannel: channel,
          onStateChange,
          onKeyboardSpecChange: (spec: ShellKeyboardSpec) => {
            kbSpecRef.current = spec;
          },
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
    expect(kbSpecRef.current?.kind).toBe('logic-pad');
    expect(kbSpecRef.current?.logicMode).toBe('sudoku-6');
    expect(kbSpecRef.current?.maxDigit).toBe(4);

    // Place tower height 4 via PaperLogicPad -> renders architectural height plinth!
    act(() => {
      channel.emit({ type: 'logic-digit', value: 4 });
    });
    expect(host.querySelector('[data-sky-cell="0,0"]')?.getAttribute('data-tower-height')).toBe('4');
    expect(host.querySelector('[data-sky-cell="0,0"] [data-height-plinth="4"]')).not.toBeNull();

    // Move right via keyboard, toggle Pencil ('p'), enter '2'
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', cancelable: true }));
    });
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'p', cancelable: true }));
    });
    expect(kbSpecRef.current?.activeLogicTool).toBe('pencil');
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: '2', cancelable: true }));
    });
    expect(host.querySelector('[data-sky-cell="0,1"] [data-cell-notes]')?.textContent).toContain('2');

    // defaultPrevented event MUST be ignored (double-fire guard)
    const callsBefore = onStateChange.mock.calls.length;
    const prePrevented = new KeyboardEvent('keydown', { key: '3', cancelable: true });
    prePrevented.preventDefault();
    act(() => {
      window.dispatchEvent(prePrevented);
    });
    expect(onStateChange.mock.calls.length).toBe(callsBefore);
  });

  it('solves cleanly, switches Next Board (2/12) ->, scales maxDigit to 5 on 5x5, and NEVER softlocks on Reset', () => {
    const board: ClockworkSkyscrapersData = {
      ...CLOCKWORK_SKYSCRAPERS_SEED_BOARDS[0],
      kind: 'clockwork-skyscrapers',
    };
    const solvedState = makeSolvedSkyscrapersState(board, 0);
    const almostSolved: ClockworkSkyscrapersState = {
      ...solvedState,
      values: solvedState.values.map((row, r) => row.map((v, c) => (r === 0 && c === 0 ? 0 : v))),
      selected: { r: 0, c: 0 },
    };

    const channel = createLiveKeyboardChannel();
    const handleRef: { current: PuzzleEngineHandle | null } = { current: null };
    const capsRef: { current: PuzzleCapabilities | null } = { current: null };
    const kbSpecRef: { current: ShellKeyboardSpec | null } = { current: null };
    const onSolved = vi.fn();

    const renderWith = (
      targetBoard: ClockworkSkyscrapersData,
      saved: ClockworkSkyscrapersState | null,
      externalSolved: boolean,
    ) => {
      act(() => {
        root.render(
          React.createElement(ClockworkSkyscrapersView, {
            puzzle: targetBoard,
            savedState: saved,
            solved: externalSolved,
            viewportMode: 'portrait',
            keyboardChannel: channel,
            onStateChange: vi.fn(),
            onKeyboardSpecChange: (spec: ShellKeyboardSpec) => {
              kbSpecRef.current = spec;
            },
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

    renderWith(board, almostSolved, false);

    // Enter final missing tower height -> solves board!
    act(() => {
      channel.emit({ type: 'logic-digit', value: board.solution[0][0] });
    });
    expect(onSolved).toHaveBeenCalledTimes(1);
    expect(capsRef.current?.canHint).toBe(false);

    // Zero-Softlock #1: handle.reset() from solved state
    act(() => {
      handleRef.current?.reset();
    });
    expect(capsRef.current?.canHint).toBe(true);
    expect(host.querySelector('[data-sky-cell="0,0"]')?.getAttribute('data-tower-height')).toBe('0');

    // Fresh mount hydrated from solvedState -> Next Board (2/12) -> advances to cs-02
    act(() => {
      root.unmount();
    });
    root = createRoot(host);
    renderWith(board, solvedState, true);
    const nextBtn = host.querySelector('[data-skyscrapers-next="true"]') as HTMLButtonElement;
    expect(nextBtn).not.toBeNull();
    expect(nextBtn.textContent).toContain('Next Board (2/12)');
    act(() => {
      nextBtn.click();
    });
    expect(
      host.querySelector('[data-puzzle-view="clockwork-skyscrapers"]')?.getAttribute('data-board-id'),
    ).toBe(CLOCKWORK_SKYSCRAPERS_SEED_BOARDS[1].id);

    // Zero-Softlock #2: External Shell Play Again (savedState: solved -> null while solved={true})
    act(() => {
      root.unmount();
    });
    root = createRoot(host);
    renderWith(board, solvedState, true);
    expect(capsRef.current?.canHint).toBe(false);
    renderWith(board, null, true);
    expect(capsRef.current?.canHint).toBe(true);
    expect(host.querySelector('[data-sky-cell="0,0"]')?.getAttribute('data-tower-height')).toBe('0');

    // Confirm 5x5 board publishes maxDigit: 5!
    const board5: ClockworkSkyscrapersData = {
      ...CLOCKWORK_SKYSCRAPERS_SEED_BOARDS.find((b) => b.size === 5)!,
      kind: 'clockwork-skyscrapers',
    };
    act(() => {
      root.unmount();
    });
    root = createRoot(host);
    renderWith(board5, null, false);
    expect(kbSpecRef.current?.maxDigit).toBe(5);
  });
});
