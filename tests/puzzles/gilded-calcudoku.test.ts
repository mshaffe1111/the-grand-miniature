// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import type { KeyboardEventPayload, KeyboardInputChannel, PuzzleEngineHandle } from '../../src/contracts';
import { GildedCalcudokuView } from '../../src/puzzles/gilded-calcudoku/GildedCalcudokuView';
import {
  applyCalcudokuHint,
  computeCalcudokuProgressPercent,
  createInitialCalcudokuState,
  eraseCalcudokuCell,
  evaluateCageArithmetic,
  evaluateCalcudoku,
  getGildedCalcudokuSeedPool,
  inputCalcudokuDigit,
  redoCalcudoku,
  selectCalcudokuCell,
  setCalcudokuTool,
  undoCalcudoku,
  type GildedCalcudokuData,
} from '../../src/puzzles/gilded-calcudoku/engine';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const MINI_CALCUDOKU: GildedCalcudokuData = {
  id: 'test-gc-3x3',
  kind: 'gilded-calcudoku',
  title: 'Pocket Ledger 3×3',
  subtitle: 'All four operations on a crisp 3×3 board.',
  size: 3,
  cages: [
    { id: 'c1', op: '÷', target: 2, cells: [[0, 0], [0, 1]] }, // 1, 2
    { id: 'c2', op: '=', target: 3, cells: [[0, 2]] }, // 3
    { id: 'c3', op: '−', target: 1, cells: [[1, 0], [2, 0]] }, // 2, 3
    { id: 'c4', op: '×', target: 3, cells: [[1, 1], [1, 2]] }, // 3, 1
    { id: 'c5', op: '+', target: 3, cells: [[2, 1], [2, 2]] }, // 1, 2
  ],
  solution: [
    [1, 2, 3],
    [2, 3, 1],
    [3, 1, 2],
  ],
};

describe('Game #22: Gilded Calcudoku (Brass-Caged KenKen)', () => {
  it('verifies all solver-proven seeded Sprint 3 boards (gc-01..gc-08+) solve cleanly to 100%', () => {
    const pool = getGildedCalcudokuSeedPool();
    expect(pool.length).toBeGreaterThanOrEqual(4);
    expect(pool.slice(0, 4).map((p) => p.id)).toEqual([
      'gc-01-brass-ledger',
      'gc-02-royal-mint',
      'gc-03-horologist',
      'gc-04-treasury',
    ]);

    for (const board of pool) {
      const solvedState = {
        ...createInitialCalcudokuState(board, 0),
        values: board.solution.map((r) => [...r]),
      };
      const ev = evaluateCalcudoku(solvedState, board);
      expect(ev.duplicateCells.size).toBe(0);
      expect(ev.mismatchedCageIds).toHaveLength(0);
      expect(ev.satisfiedCageCount).toBe(board.cages.length);
      expect(ev.isSolved).toBe(true);
      expect(computeCalcudokuProgressPercent(solvedState, board)).toBe(100);
    }
  });

  it('evaluates order-independent − and ÷, row/col duplicates, Graphite pencil auto-prune, Hint, and post-solve Undo/Redo', () => {
    // Order-independent subtraction & division
    expect(evaluateCageArithmetic({ id: 'a', op: '−', target: 2, cells: [[0, 0], [0, 1]] }, [[1, 3]])).toBe('satisfied');
    expect(evaluateCageArithmetic({ id: 'b', op: '−', target: 2, cells: [[0, 0], [0, 1]] }, [[3, 1]])).toBe('satisfied');
    expect(evaluateCageArithmetic({ id: 'c', op: '÷', target: 2, cells: [[0, 0], [0, 1]] }, [[2, 4]])).toBe('satisfied');
    expect(evaluateCageArithmetic({ id: 'd', op: '÷', target: 2, cells: [[0, 0], [0, 1]] }, [[4, 2]])).toBe('satisfied');
    expect(evaluateCageArithmetic({ id: 'e', op: '÷', target: 2, cells: [[0, 0], [0, 1]] }, [[2, 3]])).toBe('mismatch');

    let s = createInitialCalcudokuState(MINI_CALCUDOKU);
    // Add pencil note '1' in (0,1), then enter firm '1' in (0,0) -> auto-prunes '1' from (0,1) notes!
    s = selectCalcudokuCell(s, MINI_CALCUDOKU, 0, 1);
    s = setCalcudokuTool(s, 'pencil');
    s = inputCalcudokuDigit(s, MINI_CALCUDOKU, 1);
    s = inputCalcudokuDigit(s, MINI_CALCUDOKU, 2);
    expect(s.notes[0][1]).toEqual([1, 2]);

    s = selectCalcudokuCell(s, MINI_CALCUDOKU, 0, 0);
    s = setCalcudokuTool(s, 'fill');
    s = inputCalcudokuDigit(s, MINI_CALCUDOKU, 1);
    expect(s.values[0][0]).toBe(1);
    expect(s.notes[0][1]).toEqual([2]); // '1' auto-pruned cleanly!

    // Duplicate detection in row 0
    s = selectCalcudokuCell(s, MINI_CALCUDOKU, 0, 1);
    s = inputCalcudokuDigit(s, MINI_CALCUDOKU, 1);
    let ev = evaluateCalcudoku(s, MINI_CALCUDOKU);
    expect(ev.duplicateCells.has('0,0')).toBe(true);
    expect(ev.duplicateCells.has('0,1')).toBe(true);
    expect(ev.mismatchedCageIds).toContain('c1');

    // Hint fixes wrong (0,1) first instead of spoiling empty cells!
    const h = applyCalcudokuHint(s, MINI_CALCUDOKU);
    expect(h.fixedWrong).toBe(true);
    expect(h.cell).toEqual({ r: 0, c: 1 });
    expect(h.state.values[0][1]).toBe(2);

    // Solve completely and verify post-solve Undo/Redo
    let cur = h.state;
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        if (cur.values[r][c] === 0) {
          cur = selectCalcudokuCell(cur, MINI_CALCUDOKU, r, c);
          cur = inputCalcudokuDigit(cur, MINI_CALCUDOKU, MINI_CALCUDOKU.solution[r][c]);
        }
      }
    }
    expect(evaluateCalcudoku(cur, MINI_CALCUDOKU).isSolved).toBe(true);

    const undone = undoCalcudoku(cur);
    expect(evaluateCalcudoku(undone, MINI_CALCUDOKU).isSolved).toBe(false);
    const redone = redoCalcudoku(undone);
    expect(evaluateCalcudoku(redone, MINI_CALCUDOKU).isSolved).toBe(true);

    // Erase works cleanly
    const erased = eraseCalcudokuCell(redone);
    expect(erased.values[redone.selectedRow][redone.selectedCol]).toBe(0);
  });

  it('GildedCalcudokuView renders walnut-brass bezel, logic-pad contract, cage labels, Graphite notes, and post-solve Undo/Redo', () => {
    const listeners = new Set<(ev: KeyboardEventPayload) => void>();
    const channel: KeyboardInputChannel = {
      subscribe: (fn) => {
        listeners.add(fn);
        return () => listeners.delete(fn);
      },
      emit: (ev) => {
        for (const fn of listeners) fn(ev);
      },
    };

    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);
    const onKeyboardSpecChange = vi.fn();
    const onSolved = vi.fn();
    let handle: PuzzleEngineHandle | null = null;

    act(() => {
      root.render(
        React.createElement(GildedCalcudokuView, {
          puzzle: MINI_CALCUDOKU,
          savedState: null,
          solved: false,
          viewportMode: 'portrait',
          keyboardChannel: channel,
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
    expect(container.querySelector('input')).toBeNull();
    expect(onKeyboardSpecChange).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'logic-pad', logicMode: 'sudoku-6' }),
    );
    expect(container.querySelector('[data-cage-label="c1"]')?.textContent).toBe('2÷');
    expect(container.querySelector('[data-cage-label="c2"]')?.textContent).toBe('3');

    // Toggle pencil via Shell channel and add note '2'
    act(() => {
      channel.emit({ type: 'logic-tool', tool: 'pencil' });
    });
    act(() => {
      channel.emit({ type: 'logic-digit', value: 2 });
    });
    expect(container.querySelector('[data-pencil-notes="2"]')).not.toBeNull();

    // Switch back to fill and solve every cell via cell tap + logic-digit!
    act(() => {
      channel.emit({ type: 'logic-tool', tool: 'fill' });
    });
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        const cellBtn = container.querySelector<HTMLButtonElement>(`[data-calc-cell="${r},${c}"]`)!;
        act(() => cellBtn.click());
        act(() => channel.emit({ type: 'logic-digit', value: MINI_CALCUDOKU.solution[r][c] }));
      }
    }

    expect(onSolved).toHaveBeenCalledTimes(1);
    expect(container.querySelector('[data-calc-next="true"]')).not.toBeNull();

    // Post-solve Undo/Redo via Shell handle!
    act(() => handle!.undo());
    expect(container.querySelector('[data-calc-cell="2,2"]')?.textContent).not.toContain('2');
    act(() => handle!.redo());
    expect(container.querySelector('[data-calc-cell="2,2"]')?.textContent).toContain('2');

    act(() => root.unmount());
    container.remove();
  });

  it('[P1-MAJOR-NUMPAD] publishes exact maxDigit matching board size (5 for 5×5, 6 for 6×6) so 5×5 renders zero dead 6 key', () => {
    const pool = getGildedCalcudokuSeedPool();
    const board5 = pool.find((b) => b.size === 5)!;
    const board6 = pool.find((b) => b.size === 6)!;
    expect(board5).toBeDefined();
    expect(board6).toBeDefined();

    const channel: KeyboardInputChannel = {
      subscribe: () => () => undefined,
      emit: () => undefined,
    };

    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);
    const onKeyboardSpecChange = vi.fn();

    act(() => {
      root.render(
        React.createElement(GildedCalcudokuView, {
          puzzle: board5,
          savedState: null,
          solved: false,
          viewportMode: 'portrait',
          keyboardChannel: channel,
          onStateChange: vi.fn(),
          onKeyboardSpecChange,
          onCapabilitiesChange: vi.fn(),
          onContextStripChange: vi.fn(),
          onPlayFoley: vi.fn(),
          onSolved: vi.fn(),
          registerHandle: vi.fn(),
        }),
      );
    });

    expect(onKeyboardSpecChange.mock.calls.at(-1)?.[0]).toEqual(
      expect.objectContaining({ kind: 'logic-pad', logicMode: 'sudoku-6', maxDigit: 5 }),
    );

    act(() => {
      root.render(
        React.createElement(GildedCalcudokuView, {
          puzzle: board6,
          savedState: null,
          solved: false,
          viewportMode: 'portrait',
          keyboardChannel: channel,
          onStateChange: vi.fn(),
          onKeyboardSpecChange,
          onCapabilitiesChange: vi.fn(),
          onContextStripChange: vi.fn(),
          onPlayFoley: vi.fn(),
          onSolved: vi.fn(),
          registerHandle: vi.fn(),
        }),
      );
    });

    expect(onKeyboardSpecChange.mock.calls.at(-1)?.[0]).toEqual(
      expect.objectContaining({ kind: 'logic-pad', logicMode: 'sudoku-6', maxDigit: 6 }),
    );

    act(() => root.unmount());
    container.remove();
  });
});
