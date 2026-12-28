import { describe, expect, it } from 'vitest';
import type { NonogramData } from '../../src/contracts';
import {
  applyNonogramHint,
  beginNonogramStroke,
  commitNonogramStroke,
  computeNonogramProgress,
  createInitialNonogramState,
  evaluateLineClues,
  extendNonogramStroke,
  hydrateNonogramState,
  isNonogramSolved,
  redoNonogram,
  setNonogramTool,
  undoNonogram,
} from '../../src/puzzles/nonogram/engine';

const SAMPLE_NONOGRAM: NonogramData = {
  id: 'test-nono-4x4',
  kind: 'nonogram',
  title: 'Tiny Cup',
  revealTitle: 'Espresso Mug',
  rows: 4,
  cols: 4,
  rowClues: [[2], [2, 1], [2], [0]],
  colClues: [[3], [3], [0], [1]],
  solution: [
    [1, 1, 0, 0],
    [1, 1, 0, 1],
    [1, 1, 0, 0],
    [0, 0, 0, 0],
  ],
  flavorNote: 'Fresh roast on cotton rag stock.',
};

describe('Nonogram Engine', () => {
  it('evaluates full, empty [0], and edge-bounded partial clue runs accurately', () => {
    expect(evaluateLineClues([0, 0, 0, 0], [0]).lineSatisfied).toBe(true);
    expect(evaluateLineClues([1, 1, 2, 1], [2, 1])).toEqual({
      lineSatisfied: true,
      matchedClueIndices: [true, true],
    });
    // Left run bounded by '×' dims clue #0, while right run is still empty
    const partial = evaluateLineClues([1, 1, 2, 0], [2, 1]);
    expect(partial.lineSatisfied).toBe(false);
    expect(partial.matchedClueIndices).toEqual([true, false]);
  });

  it('hard-locks ROW/COL drag axis so sideways thumb drift never bleeds into neighbor rows', () => {
    const s0 = createInitialNonogramState(SAMPLE_NONOGRAM);
    // Start Fill drag at (0,0) -> drag right to (0,1) locking ROW -> thumb drifts down to (2,3)
    const start = beginNonogramStroke(s0, 0, 0, 'fill');
    const step1 = extendNonogramStroke(start.nextGrid, start.stroke, 0, 1);
    expect(step1.stroke.axis).toBe('row');

    const step2 = extendNonogramStroke(step1.nextGrid, step1.stroke, 2, 3);
    expect(step2.projectedRow).toBe(0); // Locked strictly to row 0!
    expect(step2.projectedCol).toBe(3);
    expect(step2.nextGrid[0]).toEqual([1, 1, 1, 1]);
    expect(step2.nextGrid[1]).toEqual([0, 0, 0, 0]);
    expect(step2.nextGrid[2]).toEqual([0, 0, 0, 0]);
  });

  it('preserves existing × marks during empty-start Fill sweeps and commits 1 Undo step per stroke', () => {
    let s = createInitialNonogramState(SAMPLE_NONOGRAM);
    // Place '×' at (1,2)
    const m = beginNonogramStroke(s, 1, 2, 'mark');
    s = commitNonogramStroke(s, m.nextGrid, m.stroke.startSnapshot);
    expect(s.grid[1][2]).toBe(2);

    // Drag Fill across row 1 from empty (1,0) to (1,3) -> MUST skip (1,2) '×'!
    const f = beginNonogramStroke(s, 1, 0, 'fill');
    const fExt = extendNonogramStroke(f.nextGrid, f.stroke, 1, 3);
    s = commitNonogramStroke(s, fExt.nextGrid, f.stroke.startSnapshot);
    expect(s.grid[1]).toEqual([1, 1, 2, 1]);

    // Single Undo reverts the entire row sweep in 1 step
    const undone = undoNonogram(s);
    expect(undone.grid[1]).toEqual([0, 0, 2, 0]);
    const redone = redoNonogram(undone);
    expect(redone.grid[1]).toEqual([1, 1, 2, 1]);
  });

  it('fixes contradictions via hints and verifies unique win state', () => {
    let s = createInitialNonogramState(SAMPLE_NONOGRAM);
    // Introduce a wrong fill at (3,0) where solution is 0
    const bad = beginNonogramStroke(s, 3, 0, 'fill');
    s = commitNonogramStroke(s, bad.nextGrid, bad.stroke.startSnapshot);
    const h = applyNonogramHint(s, SAMPLE_NONOGRAM);
    expect(h.hintedCell).toEqual({ row: 3, col: 0, value: 2 });
    s = h.state;

    // Fill exact solution
    const solvedGrid = SAMPLE_NONOGRAM.solution.map((row) =>
      row.map((v) => (v === 1 ? 1 : 0) as 0 | 1 | 2),
    );
    s = commitNonogramStroke(s, solvedGrid, s.grid);
    expect(isNonogramSolved(s, SAMPLE_NONOGRAM)).toBe(true);
    expect(computeNonogramProgress(s, SAMPLE_NONOGRAM).percent).toBe(100);
  });

  it('locks P0-PASS4: Erase tool activates cleanly, persists across hydration, and wipes both ■ and × cells to 0', () => {
    let s = createInitialNonogramState(SAMPLE_NONOGRAM);
    // Stamp filled tile at (0,0) and '×' mark at (0,1)
    const f = beginNonogramStroke(s, 0, 0, 'fill');
    s = commitNonogramStroke(s, f.nextGrid, f.stroke.startSnapshot);
    const m = beginNonogramStroke(s, 0, 1, 'mark');
    s = commitNonogramStroke(s, m.nextGrid, m.stroke.startSnapshot);
    expect(s.grid[0][0]).toBe(1);
    expect(s.grid[0][1]).toBe(2);

    // Switch activeTool to 'erase'
    s = setNonogramTool(s, 'erase');
    expect(s.activeTool).toBe('erase');
    expect(hydrateNonogramState(SAMPLE_NONOGRAM, s).activeTool).toBe('erase');

    // Drag across row 0 from (0,0) to (0,1) with activeTool === 'erase' -> BOTH cells clear to 0!
    const eStart = beginNonogramStroke(s, 0, 0);
    expect(eStart.stroke.paintValue).toBe(0);
    const eExt = extendNonogramStroke(eStart.nextGrid, eStart.stroke, 0, 1);
    s = commitNonogramStroke(s, eExt.nextGrid, eStart.stroke.startSnapshot);
    expect(s.grid[0][0]).toBe(0);
    expect(s.grid[0][1]).toBe(0);
  });
});
