// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import type { KeyboardInputChannel, PuzzleEngineHandle, QueensData } from '../../src/contracts';
import { QueensView } from '../../src/puzzles/queens/QueensView';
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
  type QueensState,
} from '../../src/puzzles/queens/engine';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const NOOP_CHANNEL: KeyboardInputChannel = {
  subscribe: () => () => undefined,
  emit: () => undefined,
};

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

  it('[P1-MAJOR-V2P05] exposes explicit placed state in gridcell aria-label and distinct hue/pattern separation for pink vs peach regions', () => {
    const SIX_REGION_QUEENS: QueensData = {
      id: 'test-queens-6-regions',
      kind: 'queens',
      title: 'Six-Isle Atoll',
      subtitle: 'Place 1 crown per row, col, and color.',
      size: 6,
      regions: [
        [0, 0, 1, 1, 2, 2],
        [0, 0, 1, 1, 2, 2],
        [3, 3, 4, 4, 5, 5],
        [3, 3, 4, 4, 5, 5],
        [3, 3, 4, 4, 5, 5],
        [0, 0, 1, 1, 2, 2],
      ],
      regionHexes: ['#F6E3B4', '#CEE6D7', '#CBE4E4', '#F3D3CE', '#E0D4EA', '#F8DEC9'],
      solutionCols: [1, 3, 5, 0, 2, 4],
      flavorNote: 'Crowned!',
    };

    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    act(() => {
      root.render(
        React.createElement(QueensView, {
          puzzle: SIX_REGION_QUEENS,
          savedState: null,
          solved: false,
          viewportMode: 'portrait',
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

    const cell00 = container.querySelector<HTMLButtonElement>('[data-queens-cell="0:0"]')!;
    expect(cell00.getAttribute('aria-label')).toContain(', empty');

    // Tap 1 (pointerdown + pointerup) -> marked X
    act(() => {
      cell00.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0 }));
      window.dispatchEvent(new MouseEvent('pointerup', { bubbles: true }));
    });
    expect(cell00.getAttribute('aria-label')).toContain(', marked X');

    // Tap 2 -> crown placed
    act(() => {
      cell00.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0 }));
      window.dispatchEvent(new MouseEvent('pointerup', { bubbles: true }));
    });
    expect(cell00.getAttribute('aria-label')).toContain(', crown placed');

    // Pink (region 3) vs Peach (region 5) have clearly distinct background colors AND distinct engraving patterns!
    const pinkCell = container.querySelector<HTMLButtonElement>('[data-queens-region="3"]')!;
    const peachCell = container.querySelector<HTMLButtonElement>('[data-queens-region="5"]')!;
    expect(pinkCell.style.backgroundColor).not.toBe(peachCell.style.backgroundColor);
    expect(pinkCell.style.backgroundImage).not.toBe('none');
    expect(peachCell.style.backgroundImage).not.toBe('none');
    expect(pinkCell.style.backgroundImage).not.toBe(peachCell.style.backgroundImage);

    act(() => root.unmount());
    container.remove();
  });

  it('always persists explicit replayIndex: 0 on Board #1 and cleanly resets state on handle.reset() and savedState -> null', () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);
    const onStateChange = vi.fn();
    const handleRef: { current: PuzzleEngineHandle | null } = { current: null };

    const renderView = (saved: QueensState | null, isSolved: boolean) => {
      act(() => {
        root.render(
          React.createElement(QueensView, {
            puzzle: SAMPLE_QUEENS,
            savedState: saved,
            solved: isSolved,
            viewportMode: 'portrait',
            keyboardChannel: NOOP_CHANNEL,
            onStateChange,
            onKeyboardSpecChange: vi.fn(),
            onCapabilitiesChange: vi.fn(),
            onContextStripChange: vi.fn(),
            onPlayFoley: vi.fn(),
            onSolved: vi.fn(),
            registerHandle: (h: PuzzleEngineHandle | null) => {
              handleRef.current = h;
            },
          }),
        );
      });
    };

    renderView(null, false);
    const cell01 = container.querySelector<HTMLButtonElement>('[data-queens-cell="0:1"]')!;
    act(() => {
      cell01.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0 }));
      window.dispatchEvent(new MouseEvent('pointerup', { bubbles: true }));
    });
    expect(onStateChange).toHaveBeenCalled();
    const [persistedState] = onStateChange.mock.calls[onStateChange.mock.calls.length - 1];
    expect(persistedState.replayIndex).toBe(0);

    // handle.reset() cleanly wipes marks and emits explicit replayIndex: 0
    act(() => {
      handleRef.current?.reset();
    });
    const [resetState, resetPct] = onStateChange.mock.calls[onStateChange.mock.calls.length - 1];
    expect(resetPct).toBe(0);
    expect(resetState.replayIndex).toBe(0);
    expect(cell01.getAttribute('aria-label')).toContain(', empty');

    // External savedState -> null cleanly resets too
    renderView(persistedState, true);
    renderView(null, true);
    expect(
      container.querySelector<HTMLButtonElement>('[data-queens-cell="0:1"]')!.getAttribute('aria-label'),
    ).toContain(', empty');

    act(() => root.unmount());
    container.remove();
  });
});
