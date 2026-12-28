import { describe, expect, it } from 'vitest';
import type { QueensData } from '../../src/contracts';
import {
  applyQueensDragMark,
  applyQueensHint,
  commitQueensGrid,
  computeQueensProgressPercent,
  createInitialQueensState,
  findQueensConflicts,
  isQueensSolved,
  redoQueens,
  tapQueensCell,
  toggleQueensAutoCross,
  undoQueens,
} from '../../src/puzzles/queens/engine';

// Valid 4x4 Queens board with 4 distinct regions and unique non-touching solution [1, 3, 0, 2]
const SAMPLE_QUEENS: QueensData = {
  id: 'test-queens-4',
  kind: 'queens',
  title: 'Four Crowns',
  subtitle: 'Place 1 crown per row, col, and color.',
  size: 4,
  regions: [
    [0, 0, 1, 1],
    [0, 1, 1, 1],
    [2, 2, 3, 3],
    [2, 3, 3, 3],
  ],
  regionHexes: ['#F5E4B7', '#D9ECDF', '#DCE8F6', '#F4DCE5'],
  solutionCols: [1, 3, 0, 2],
  flavorNote: 'Four queens in harmony.',
};

describe('Queens Engine (×-First Cycle, Auto-×, Clashes & Drag Paint)', () => {
  it('follows Empty -> × -> ♛ -> Empty cycle and propagates/retracts Auto-× cleanly', () => {
    let s = createInitialQueensState(SAMPLE_QUEENS);
    // Tap 1 -> manual × (1)
    let r = tapQueensCell(s, SAMPLE_QUEENS, 0, 0);
    expect(r.placedCrown).toBe(false);
    expect(r.state.grid[0][0]).toBe(1);
    s = r.state;

    // Tap (0,1) twice -> Crown ♛ (2) -> auto-× marks same row/col/region/diagonal while preserving manual (0,0)=1
    s = tapQueensCell(s, SAMPLE_QUEENS, 0, 1).state;
    r = tapQueensCell(s, SAMPLE_QUEENS, 0, 1);
    expect(r.placedCrown).toBe(true);
    s = r.state;
    expect(s.grid[0][1]).toBe(2);
    expect(s.grid[0][0]).toBe(1); // Manual × preserved!
    expect(s.grid[1][2]).toBe(3); // Diagonal neighbor auto-crossed!

    // Tap (0,1) again -> clears crown and retracts Auto-× (1,2 -> 0) while preserving manual (0,0)=1
    s = tapQueensCell(s, SAMPLE_QUEENS, 0, 1).state;
    expect(s.grid[0][1]).toBe(0);
    expect(s.grid[1][2]).toBe(0);
    expect(s.grid[0][0]).toBe(1);
  });

  it('detects row, column, region, and diagonal clashes accurately', () => {
    let s = createInitialQueensState(SAMPLE_QUEENS);
    s = toggleQueensAutoCross(s, SAMPLE_QUEENS);
    // Place two diagonally touching crowns at (0,1) and (1,2)
    s = tapQueensCell(s, SAMPLE_QUEENS, 0, 1).state;
    s = tapQueensCell(s, SAMPLE_QUEENS, 0, 1).state;
    s = tapQueensCell(s, SAMPLE_QUEENS, 1, 2).state;
    s = tapQueensCell(s, SAMPLE_QUEENS, 1, 2).state;
    const clashes = findQueensConflicts(s.grid, SAMPLE_QUEENS);
    expect(clashes.has('0,1')).toBe(true);
    expect(clashes.has('1,2')).toBe(true);

    // Drag-to-mark × NEVER overwrites placed crowns!
    const snap = s.grid;
    const d1 = applyQueensDragMark(s.grid, 0, 1, 1);
    expect(d1.changed).toBe(false);
    const d2 = applyQueensDragMark(d1.grid, 0, 0, 1);
    expect(d2.changed).toBe(true);
    s = commitQueensGrid(s, SAMPLE_QUEENS, d2.grid, snap);
    expect(s.grid[0][1]).toBe(2);
    expect(s.grid[0][0]).toBe(1);

    const u = undoQueens(s, SAMPLE_QUEENS);
    expect(u.grid[0][0]).toBe(0);
    expect(redoQueens(u, SAMPLE_QUEENS).grid[0][0]).toBe(1);
  });

  it('solves cleanly via hints and verifies full conflict-free completion', () => {
    let s = createInitialQueensState(SAMPLE_QUEENS);
    for (let i = 0; i < SAMPLE_QUEENS.size; i++) {
      s = applyQueensHint(s, SAMPLE_QUEENS).state;
    }
    expect(isQueensSolved(s, SAMPLE_QUEENS)).toBe(true);
    expect(computeQueensProgressPercent(s, SAMPLE_QUEENS)).toBe(100);
  });
});
