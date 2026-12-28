// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import type { KeyboardInputChannel, SudokuData } from '../../src/contracts';
import { SudokuView } from '../../src/puzzles/sudoku/SudokuView';
import {
  applySudokuHint,
  computeRemainingDigitCounts,
  computeSudokuProgressPercent,
  createInitialSudokuState,
  eraseSudokuCell,
  findSudokuConflicts,
  inputSudokuDigit,
  isSudokuSolved,
  redoSudoku,
  selectSudokuCell,
  setSudokuTool,
  toggleSudokuLockedDigit,
  undoSudoku,
} from '../../src/puzzles/sudoku/engine';

const SAMPLE_SUDOKU_6X6: SudokuData = {
  id: 'test-sudoku-6',
  kind: 'sudoku',
  title: 'Pocket 6x6',
  subtitle: 'Cozy 2x3 boxes.',
  size: 6,
  boxRows: 2,
  boxCols: 3,
  givens: [
    [0, 2, 3, 4, 5, 6],
    [4, 5, 6, 1, 2, 3],
    [2, 3, 1, 5, 6, 4],
    [5, 6, 4, 2, 3, 1],
    [3, 1, 2, 6, 4, 5],
    [6, 4, 5, 3, 1, 0],
  ],
  solution: [
    [1, 2, 3, 4, 5, 6],
    [4, 5, 6, 1, 2, 3],
    [2, 3, 1, 5, 6, 4],
    [5, 6, 4, 2, 3, 1],
    [3, 1, 2, 6, 4, 5],
    [6, 4, 5, 3, 1, 2],
  ],
  flavorNote: 'Sixes balanced in ink.',
};

describe('Sudoku Engine (6x6 & 9x9, Notes, Conflicts & Teaching Hints)', () => {
  it('supports pencil notes, undo-safe auto-pruning, and non-spoiler conflict highlights', () => {
    let s = createInitialSudokuState(SAMPLE_SUDOKU_6X6);
    expect(s.selectedRow).toBe(0);
    expect(s.selectedCol).toBe(0);

    // Add pencil note '2' into (5,5) AND (0,0)
    s = setSudokuTool(s, 'pencil');
    s = inputSudokuDigit(s, SAMPLE_SUDOKU_6X6, 2);
    s = selectSudokuCell(s, SAMPLE_SUDOKU_6X6, 5, 5);
    s = inputSudokuDigit(s, SAMPLE_SUDOKU_6X6, 2);
    expect(s.notes[0][0]).toEqual([2]);
    expect(s.notes[5][5]).toEqual([2]);

    // Switch to Ink and place conflicting '2' at (0,0) -> flags row/box conflict with (0,1)=2
    s = setSudokuTool(s, 'fill');
    s = selectSudokuCell(s, SAMPLE_SUDOKU_6X6, 0, 0);
    s = inputSudokuDigit(s, SAMPLE_SUDOKU_6X6, 2);
    const conflicts = findSudokuConflicts(s.values, SAMPLE_SUDOKU_6X6);
    expect(conflicts.has('0,0')).toBe(true);
    expect(conflicts.has('0,1')).toBe(true);

    // Undo cleanly restores prior value AND notes
    const undone = undoSudoku(s);
    expect(undone.values[0][0]).toBe(0);
    expect(undone.notes[0][0]).toEqual([2]);
    const redone = redoSudoku(undone);
    expect(redone.values[0][0]).toBe(2);

    // Erase clears editable cell but protects givens
    const erased = eraseSudokuCell(redone, SAMPLE_SUDOKU_6X6);
    expect(erased.values[0][0]).toBe(0);
    const givenAttempt = eraseSudokuCell(
      selectSudokuCell(erased, SAMPLE_SUDOKU_6X6, 0, 1),
      SAMPLE_SUDOKU_6X6,
    );
    expect(givenAttempt.values[0][1]).toBe(2);
  });

  it('supports Digit-First pinning, teaching-style Naked Single hints, and win verification', () => {
    let s = createInitialSudokuState(SAMPLE_SUDOKU_6X6);
    // Teaching hint detects Naked Single at (0,0) -> 1
    const h = applySudokuHint(s, SAMPLE_SUDOKU_6X6);
    expect(h.cell).toEqual({ row: 0, col: 0, digit: 1 });
    expect(h.explanation).toContain('Only 1 fits');
    s = h.state;

    // Pin digit 2 (Digit-First mode) -> tapping (5,5) stamps 2 immediately & solves board!
    s = toggleSudokuLockedDigit(s, SAMPLE_SUDOKU_6X6, 2);
    expect(s.lockedDigit).toBe(2);
    s = selectSudokuCell(s, SAMPLE_SUDOKU_6X6, 5, 5);
    expect(s.values[5][5]).toBe(2);
    expect(isSudokuSolved(s, SAMPLE_SUDOKU_6X6)).toBe(true);
    expect(computeSudokuProgressPercent(s, SAMPLE_SUDOKU_6X6)).toBe(100);
    expect(computeRemainingDigitCounts(s.values, SAMPLE_SUDOKU_6X6)[2]).toBe(0);
  });

  it('[P0-VETO4-360-SUDOKU] hides top Pin 1-9 bar on portrait-tight 9x9 (34px cells) while keeping it on portrait 9x9 (40px) and portrait-tight 6x6 (45px)', () => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    const NOOP_CHANNEL: KeyboardInputChannel = {
      subscribe: () => () => undefined,
      emit: () => undefined,
    };
    const SAMPLE_SUDOKU_9X9: SudokuData = {
      id: 'test-sudoku-9',
      kind: 'sudoku',
      title: 'Classic 9x9',
      subtitle: 'Nine-box grid.',
      size: 9,
      boxRows: 3,
      boxCols: 3,
      givens: [
        [0, 3, 4, 6, 7, 8, 9, 1, 2],
        [6, 7, 2, 1, 9, 5, 3, 4, 8],
        [1, 9, 8, 3, 4, 2, 5, 6, 7],
        [8, 5, 9, 7, 6, 1, 4, 2, 3],
        [4, 2, 6, 8, 5, 3, 7, 9, 1],
        [7, 1, 3, 9, 2, 4, 8, 5, 6],
        [9, 6, 1, 5, 3, 7, 2, 8, 4],
        [2, 8, 7, 4, 1, 9, 6, 3, 5],
        [3, 4, 5, 2, 8, 6, 1, 7, 0],
      ],
      solution: [
        [5, 3, 4, 6, 7, 8, 9, 1, 2],
        [6, 7, 2, 1, 9, 5, 3, 4, 8],
        [1, 9, 8, 3, 4, 2, 5, 6, 7],
        [8, 5, 9, 7, 6, 1, 4, 2, 3],
        [4, 2, 6, 8, 5, 3, 7, 9, 1],
        [7, 1, 3, 9, 2, 4, 8, 5, 6],
        [9, 6, 1, 5, 3, 7, 2, 8, 4],
        [2, 8, 7, 4, 1, 9, 6, 3, 5],
        [3, 4, 5, 2, 8, 6, 1, 7, 9],
      ],
      flavorNote: 'Nine boxes balanced cleanly.',
    };

    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    const renderView = (puzzle: SudokuData, viewportMode: 'portrait-tight' | 'portrait' | 'landscape') => {
      act(() => {
        root.render(
          React.createElement(SudokuView, {
            puzzle,
            savedState: null,
            solved: false,
            viewportMode,
            keyboardChannel: NOOP_CHANNEL,
            onStateChange: vi.fn(),
            onKeyboardSpecChange: vi.fn(),
            onCapabilitiesChange: vi.fn(),
            onContextStripChange: vi.fn(),
            onPlayFoley: vi.fn(),
            onSolved: vi.fn(),
            registerHandle: vi.fn(),
          }),
        );
      });
    };

    // 9x9 on portrait-tight (360x660): Pin strip hidden, 34px cells
    renderView(SAMPLE_SUDOKU_9X9, 'portrait-tight');
    expect(container.querySelector('[aria-label="Pin digit for fast entry"]')).toBeNull();
    expect(container.querySelector<HTMLButtonElement>('[role="gridcell"]')!.style.width).toBe('34px');

    // 9x9 on standard portrait (390x844): Pin strip visible, 40px cells
    renderView(SAMPLE_SUDOKU_9X9, 'portrait');
    expect(container.querySelector('[aria-label="Pin digit for fast entry"]')).not.toBeNull();
    expect(container.querySelector<HTMLButtonElement>('[role="gridcell"]')!.style.width).toBe('40px');

    // 9x9 on landscape (844x390): Pin strip hidden, 32x32px square cells (total height 290px <= 292px so scale=1.0 & BOTH width/height >= 32px!)
    renderView(SAMPLE_SUDOKU_9X9, 'landscape');
    expect(container.querySelector('[aria-label="Pin digit for fast entry"]')).toBeNull();
    const landscapeCell = container.querySelector<HTMLButtonElement>('[role="gridcell"]')!;
    expect(parseInt(landscapeCell.style.width, 10)).toBeGreaterThanOrEqual(32);
    expect(parseInt(landscapeCell.style.height, 10)).toBeGreaterThanOrEqual(32);

    // 6x6 on portrait-tight (360x660): Pin strip stays visible, 45px cells fit unclipped
    renderView(SAMPLE_SUDOKU_6X6, 'portrait-tight');
    expect(container.querySelector('[aria-label="Pin digit for fast entry"]')).not.toBeNull();
    expect(container.querySelector<HTMLButtonElement>('[role="gridcell"]')!.style.width).toBe('45px');

    // Pinning a digit on 9x9 portrait (390x844) then switching to portrait-tight (360x660) MUST clear lockedDigit so user is never trapped!
    const onContextStripChange = vi.fn();
    act(() => {
      root.render(
        React.createElement(SudokuView, {
          puzzle: SAMPLE_SUDOKU_9X9,
          savedState: null,
          solved: false,
          viewportMode: 'portrait',
          keyboardChannel: NOOP_CHANNEL,
          onStateChange: vi.fn(),
          onKeyboardSpecChange: vi.fn(),
          onCapabilitiesChange: vi.fn(),
          onContextStripChange,
          onPlayFoley: vi.fn(),
          onSolved: vi.fn(),
          registerHandle: vi.fn(),
        }),
      );
    });
    const pin5 = container.querySelector<HTMLButtonElement>('[aria-label^="Pin 5,"]')!;
    act(() => pin5.click());
    expect(onContextStripChange.mock.calls.at(-1)?.[0]?.label).toBe('PINNED #5');

    // Switch to portrait-tight (where Pin bar hides) -> lockedDigit auto-clears cleanly
    act(() => {
      root.render(
        React.createElement(SudokuView, {
          puzzle: SAMPLE_SUDOKU_9X9,
          savedState: null,
          solved: false,
          viewportMode: 'portrait-tight',
          keyboardChannel: NOOP_CHANNEL,
          onStateChange: vi.fn(),
          onKeyboardSpecChange: vi.fn(),
          onCapabilitiesChange: vi.fn(),
          onContextStripChange,
          onPlayFoley: vi.fn(),
          onSolved: vi.fn(),
          registerHandle: vi.fn(),
        }),
      );
    });
    expect(container.querySelector('[aria-label="Pin digit for fast entry"]')).toBeNull();
    expect(onContextStripChange.mock.calls.at(-1)?.[0]?.label).not.toContain('PINNED');
    // Compact 34px cells clip overflow so 3x3 pencil notes never spill past cell borders
    expect(container.querySelector<HTMLButtonElement>('[role="gridcell"]')!.style.overflow).toBe('hidden');

    act(() => root.unmount());
    container.remove();
  });
});
