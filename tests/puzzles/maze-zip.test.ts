import { describe, expect, it } from 'vitest';
import type { MazeZipData } from '../../src/contracts';
import {
  advanceMazeZipToCell,
  applyMazeZipHint,
  canStepBetween,
  computeMazeZipProgressPercent,
  createInitialMazeZipState,
  isMazeZipSolved,
  redoMazeZip,
  undoMazeZip,
} from '../../src/puzzles/maze-zip/engine';

// 2x3 Zip puzzle: 1 at (0,0), 2 at (1,1), 3 at (0,2), covering all 6 cells
const SAMPLE_ZIP: MazeZipData = {
  id: 'test-zip',
  kind: 'maze-zip',
  title: 'Pocket Zip',
  subtitle: 'Connect 1 -> 2 -> 3 across every cell.',
  mode: 'zip',
  rows: 2,
  cols: 3,
  waypoints: [
    { number: 1, row: 0, col: 0 },
    { number: 2, row: 1, col: 1 },
    { number: 3, row: 0, col: 2 },
  ],
  solutionPath: [
    [0, 0],
    [1, 0],
    [1, 1],
    [1, 2],
    [0, 2],
    [0, 1], // Wait: let's end on waypoint 3! Put 3 at (0,1)!
  ],
  flavorNote: 'Single unbroken ribbon.',
};

const VALID_ZIP: MazeZipData = {
  ...SAMPLE_ZIP,
  waypoints: [
    { number: 1, row: 0, col: 0 },
    { number: 2, row: 1, col: 1 },
    { number: 3, row: 0, col: 1 },
  ],
  solutionPath: [
    [0, 0],
    [1, 0],
    [1, 1],
    [1, 2],
    [0, 2],
    [0, 1],
  ],
};

// 2x2 Maze with East wall between (0,0) and (0,1) forcing route (0,0) -> (1,0) -> (1,1) -> (0,1)
const SAMPLE_MAZE: MazeZipData = {
  id: 'test-maze',
  kind: 'maze-zip',
  title: 'Tiny Hedge Maze',
  subtitle: 'Find the open corridor.',
  mode: 'maze',
  rows: 2,
  cols: 2,
  waypoints: [
    { number: 1, row: 0, col: 0 },
    { number: 2, row: 0, col: 1 },
  ],
  walls: [
    [2, 8], // Wall E on (0,0) and W on (0,1)
    [0, 0],
  ],
  solutionPath: [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
  ],
  flavorNote: 'Out of the labyrinth.',
};

describe('Maze & Zip Engine (Walls, Diagonal L-Elbow Assist, Backtrack & Waypoint Order)', () => {
  it('enforces maze wall bitmasks, diagonal L-elbow corner routing, and backward drag-to-erase', () => {
    expect(canStepBetween(SAMPLE_MAZE, 0, 0, 0, 1)).toBe(false); // Blocked by East/West wall!
    expect(canStepBetween(SAMPLE_MAZE, 0, 0, 1, 0)).toBe(true);

    let s = createInitialMazeZipState(SAMPLE_MAZE);
    // Blocked move straight East does not change path
    expect(advanceMazeZipToCell(s, SAMPLE_MAZE, 0, 1, true).changed).toBe(false);

    // Diagonal thumb corner-cut from (0,0) to (1,1) auto-routes smoothly via open elbow (1,0)!
    const elbow = advanceMazeZipToCell(s, SAMPLE_MAZE, 1, 1, true);
    expect(elbow.changed).toBe(true);
    expect(elbow.state.path).toEqual([
      { row: 0, col: 0 },
      { row: 1, col: 0 },
      { row: 1, col: 1 },
    ]);

    // Backward drag-to-erase onto (1,0) rewinds cleanly
    const back = advanceMazeZipToCell(elbow.state, SAMPLE_MAZE, 1, 0, true);
    expect(back.backtracked).toBe(true);
    expect(back.state.path).toEqual([
      { row: 0, col: 0 },
      { row: 1, col: 0 },
    ]);

    // Undo / Redo
    const u = undoMazeZip(back.state);
    expect(u.path).toHaveLength(3);
    const re = redoMazeZip(u);
    expect(re.path).toHaveLength(2);

    // Complete maze via (1,1) -> (0,1)
    s = advanceMazeZipToCell(re, SAMPLE_MAZE, 1, 1, true).state;
    const fin = advanceMazeZipToCell(s, SAMPLE_MAZE, 0, 1, true);
    expect(fin.waypointReached).toBe(2);
    expect(fin.pitchRate).toBe(1.5);
    expect(fin.isNowSolved).toBe(true);
    expect(isMazeZipSolved(fin.state, SAMPLE_MAZE)).toBe(true);
  });

  it('enforces strict waypoint order and full Hamiltonian coverage in Zip mode + Hints', () => {
    let s = createInitialMazeZipState(VALID_ZIP);
    // Stepping directly from #1 (0,0) to #3 (0,1) skipping #2 MUST be rejected!
    expect(advanceMazeZipToCell(s, VALID_ZIP, 0, 1, true).changed).toBe(false);

    // Follow hints cleanly all the way to full 6/6 Hamiltonian Zip solve
    s = applyMazeZipHint(s, VALID_ZIP).state; // 3 cells
    expect(s.path).toHaveLength(3);
    s = applyMazeZipHint(s, VALID_ZIP).state; // 5 cells
    s = applyMazeZipHint(s, VALID_ZIP).state; // 6 cells -> SOLVED!
    expect(isMazeZipSolved(s, VALID_ZIP)).toBe(true);
    expect(computeMazeZipProgressPercent(s, VALID_ZIP)).toBe(100);
  });
});
