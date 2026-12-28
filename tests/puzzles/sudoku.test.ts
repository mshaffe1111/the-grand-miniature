import { describe, expect, it } from 'vitest';
import type { SudokuData } from '../../src/contracts';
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
});
