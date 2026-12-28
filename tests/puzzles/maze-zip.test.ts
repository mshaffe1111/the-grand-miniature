// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import type { KeyboardInputChannel, MazeZipData } from '../../src/contracts';
import { MazeZipView } from '../../src/puzzles/maze-zip/MazeZipView';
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

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const NOOP_CHANNEL: KeyboardInputChannel = {
  subscribe: () => () => undefined,
  emit: () => undefined,
};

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

  it('MazeZipView renders Maritime Reef-Chart SVG landmarks, beveled walls, generous >=36px 8x8/9x8 corridors, and legible buttons', () => {
    const maze9x8: MazeZipData = {
      id: 'test-bottle-maze-9x8',
      kind: 'maze-zip',
      title: 'Coral-Arch 9x8',
      subtitle: 'Sail from harbor to lighthouse.',
      mode: 'maze',
      rows: 9,
      cols: 8,
      waypoints: [
        { number: 1, row: 0, col: 0 },
        { number: 2, row: 8, col: 7 },
      ],
      walls: Array.from({ length: 9 }, () => Array.from({ length: 8 }, () => 0)),
      solutionPath: [
        [0, 0],
        [0, 1],
        [8, 7],
      ],
      flavorNote: 'Anchored safely.',
    };

    for (const vp of ['portrait-tight', 'portrait', 'landscape'] as const) {
      const container = document.createElement('div');
      document.body.appendChild(container);
      const root = createRoot(container);
      const onContextStripChange = vi.fn();

      act(() => {
        root.render(
          React.createElement(MazeZipView, {
            puzzle: maze9x8,
            savedState: null,
            solved: false,
            viewportMode: vp,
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

      expect(container.querySelector('[data-maze-theme="maritime-reef-chart"]')).not.toBeNull();
      expect(container.querySelector('[data-maze-walls="beveled-reef"]')).not.toBeNull();
      expect(container.querySelector('[data-maze-landmark="start-harbor"]')).not.toBeNull();
      expect(container.querySelector('[data-maze-landmark="goal-beacon"]')).not.toBeNull();
      // Zero plain "1"/"2" text circles on 2-waypoint maritime maze!
      expect(container.querySelectorAll('svg[data-maze-board] text')).toHaveLength(0);

      const cellPx = Number(container.querySelector('[role="application"]')?.getAttribute('data-cell-px') ?? '0');
      expect(cellPx).toBeGreaterThanOrEqual(38);

      const stepBtn = container.querySelector<HTMLButtonElement>('[data-maze-step-back="true"]')!;
      const clearBtn = container.querySelector<HTMLButtonElement>('[data-maze-clear="true"]')!;
      expect(stepBtn.disabled).toBe(true);
      expect(clearBtn.disabled).toBe(true);
      // High-legibility warm slate disabled contrast (#6E6354 -> rgb(110, 99, 84))
      expect(stepBtn.style.color).toBe('rgb(110, 99, 84)');
      expect(clearBtn.style.color).toBe('rgb(110, 99, 84)');

      if (vp === 'landscape') {
        expect(onContextStripChange).toHaveBeenCalledWith(null);
        expect(container.querySelector('[data-maze-landscape-panel="true"]')).not.toBeNull();
      }

      // Stepping forward with ArrowRight spawns the rotated Miniature Brass Clipper tip & enables Step Back
      act(() => {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
      });
      expect(container.querySelector('[data-maze-ship="true"]')).not.toBeNull();
      expect(stepBtn.disabled).toBe(false);

      act(() => stepBtn.click());
      expect(container.querySelector('[data-maze-ship="true"]')).toBeNull();
      expect(stepBtn.disabled).toBe(true);

      act(() => root.unmount());
      container.remove();
    }
  });

  it('MazeZipView Landscape solved state deduplicates flavorNote, avoids redundant SOLVED counter, and scales cleanly inside a narrowed 528px stage', () => {
    const solvedState = {
      ...createInitialMazeZipState(SAMPLE_MAZE),
      path: SAMPLE_MAZE.solutionPath.map(([row, col]) => ({ row, col })),
    };

    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    act(() => {
      root.render(
        React.createElement(MazeZipView, {
          puzzle: SAMPLE_MAZE,
          savedState: solvedState,
          solved: true,
          viewportMode: 'landscape',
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

    const panel = container.querySelector('[data-maze-landscape-panel="true"]');
    expect(panel).not.toBeNull();
    const text = panel?.textContent ?? '';
    // Pass 17 [P1-MAZE-COPY-COUNTER]: Must show live 100% progress counter instead of misleading 2/2 or "MAZE SOLVED SOLVED"
    expect(text).toContain('100%');
    expect(text).not.toContain('2/2');
    expect(text).not.toMatch(/MAZE SOLVED\s*SOLVED/);
    // Flavor note must appear ONCE, never duplicated verbatim
    const matches = text.match(/Out of the labyrinth\./g) ?? [];
    expect(matches).toHaveLength(1);
    // Active Brass Clipper disappears once solved
    expect(container.querySelector('[data-maze-ship="true"]')).toBeNull();

    act(() => root.unmount());
    container.remove();
  });
});
