// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import type { KeyboardInputChannel, PuzzleEngineHandle } from '../../src/contracts';
import { LanternGalleryView } from '../../src/puzzles/lantern-gallery/LanternGalleryView';
import {
  applyLanternHint,
  computeLanternProgressPercent,
  createInitialLanternState,
  evaluateLanternGallery,
  getLanternGallerySeedPool,
  LANTERN_GALLERY_WIT,
  redoLanternGallery,
  setLanternCellExplicit,
  setLanternTool,
  tapLanternCell,
  undoLanternGallery,
  type LanternGalleryData,
} from '../../src/puzzles/lantern-gallery/engine';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const NOOP_CHANNEL: KeyboardInputChannel = {
  subscribe: () => () => undefined,
  emit: () => undefined,
};

const MINI_LANTERN_BOARD: LanternGalleryData = {
  id: 'test-lg-mini',
  kind: 'lantern-gallery',
  title: 'Mini Vestibule 3x3',
  subtitle: 'Verify light rays, glare beams, and pillar locking.',
  rows: 3,
  cols: 3,
  grid: [
    '...',
    '.2#',
    '...',
  ],
  solutionLanterns: [
    [0, 1],
    [1, 0],
    [2, 2],
  ],
};

describe('Game #23: Lantern Gallery (Brass Akari / Light Up)', () => {
  it('verifies all solver-proven seeded Sprint 3 boards (lg-01..lg-08+) solve cleanly with 0 dark left and 0 glare', () => {
    const pool = getLanternGallerySeedPool();
    expect(pool.length).toBeGreaterThanOrEqual(4);
    expect(pool.slice(0, 4).map((p) => p.id)).toEqual([
      'lg-01-cloister',
      'lg-02-cathedral',
      'lg-03-atrium',
      'lg-04-observatory',
    ]);

    for (const board of pool) {
      let s = createInitialLanternState(board, 0);
      for (const [r, c] of board.solutionLanterns) {
        s = setLanternCellExplicit(s, board, r, c, 'lantern');
      }
      const ev = evaluateLanternGallery(s, board);
      expect(ev.darkLeftCount).toBe(0);
      expect(ev.glarePairs).toHaveLength(0);
      expect(ev.allPillarsSatisfied).toBe(true);
      expect(ev.isSolved).toBe(true);
      expect(computeLanternProgressPercent(s, board)).toBe(100);
    }
  });

  it('casts cardinal light blocked by pillars, detects lantern glare beams, and tracks pillar satisfaction', () => {
    let s = createInitialLanternState(MINI_LANTERN_BOARD);

    // Place lantern at (0,0) -> illuminates row 0 (0,0),(0,1),(0,2) and col 0 (1,0),(2,0); blocked? No pillars in row 0 or col 0!
    s = setLanternCellExplicit(s, MINI_LANTERN_BOARD, 0, 0, 'lantern');
    let ev = evaluateLanternGallery(s, MINI_LANTERN_BOARD);
    expect(ev.litCounts[0][2]).toBe(1);
    expect(ev.litCounts[2][0]).toBe(1);
    expect(ev.litCounts[2][2]).toBe(0); // unlit behind center pillar
    expect(ev.glarePairs).toHaveLength(0);
    expect(ev.pillarByKey['1,1']?.status).toBe('under');

    // Place a second lantern at (0,2) -> stares straight down row 0 at (0,0) -> crimson glare pair!
    s = setLanternCellExplicit(s, MINI_LANTERN_BOARD, 0, 2, 'lantern');
    ev = evaluateLanternGallery(s, MINI_LANTERN_BOARD);
    expect(ev.glarePairs).toHaveLength(1);
    expect(ev.glareLanternKeys.has('0,0')).toBe(true);
    expect(ev.glareLanternKeys.has('0,2')).toBe(true);

    // Clear (0,0) & (0,2); place (0,1) and (1,0) -> pillar '2' at (1,1) locks to satisfied!
    s = createInitialLanternState(MINI_LANTERN_BOARD);
    s = setLanternCellExplicit(s, MINI_LANTERN_BOARD, 0, 1, 'lantern');
    s = setLanternCellExplicit(s, MINI_LANTERN_BOARD, 1, 0, 'lantern');
    ev = evaluateLanternGallery(s, MINI_LANTERN_BOARD);
    expect(ev.pillarByKey['1,1']?.status).toBe('satisfied');
    expect(ev.pillarByKey['1,1']?.adjacentLanterns).toBe(2);

    // Add (2,1) -> pillar '2' at (1,1) becomes overlit ('over')!
    s = setLanternCellExplicit(s, MINI_LANTERN_BOARD, 2, 1, 'lantern');
    ev = evaluateLanternGallery(s, MINI_LANTERN_BOARD);
    expect(ev.pillarByKey['1,1']?.status).toBe('over');
    expect(ev.overlitPillars).toHaveLength(1);
  });

  it('cycles unlit tiles Empty -> Lantern -> Mark × -> Empty, and smart-assists already-lit tiles straight to × first', () => {
    let s = createInitialLanternState(MINI_LANTERN_BOARD);

    // Unlit tile (0,0): empty -> lantern -> mark-dark -> empty
    const t1 = tapLanternCell(s, MINI_LANTERN_BOARD, 0, 0);
    expect(t1.nextValue).toBe('lantern');
    expect(t1.smartAssistedDarkMark).toBe(false);
    s = t1.state;

    // Now (0,2) IS ALREADY LIT by (0,0)! Smart-assist tap 1 drops Graphite × (zero accidental glare!)
    const litTap1 = tapLanternCell(s, MINI_LANTERN_BOARD, 0, 2);
    expect(litTap1.nextValue).toBe('mark-dark');
    expect(litTap1.smartAssistedDarkMark).toBe(true);
    expect(evaluateLanternGallery(litTap1.state, MINI_LANTERN_BOARD).glarePairs).toHaveLength(0);

    // Tap 2 on lit (0,2) explicitly allows placing a lantern (testing glare!)
    const litTap2 = tapLanternCell(litTap1.state, MINI_LANTERN_BOARD, 0, 2);
    expect(litTap2.nextValue).toBe('lantern');
    expect(evaluateLanternGallery(litTap2.state, MINI_LANTERN_BOARD).glarePairs).toHaveLength(1);

    // Tap 3 returns (0,2) cleanly to empty
    const litTap3 = tapLanternCell(litTap2.state, MINI_LANTERN_BOARD, 0, 2);
    expect(litTap3.nextValue).toBe('empty');

    // Dark × mode directly toggles mark-dark <-> empty on unlit cells
    let darkMode = setLanternTool(createInitialLanternState(MINI_LANTERN_BOARD), 'mark-dark');
    const dm1 = tapLanternCell(darkMode, MINI_LANTERN_BOARD, 2, 2);
    expect(dm1.nextValue).toBe('mark-dark');
    const dm2 = tapLanternCell(dm1.state, MINI_LANTERN_BOARD, 2, 2);
    expect(dm2.nextValue).toBe('empty');
  });

  it('supports non-spoiler single-step hints and full multi-step post-solve Undo/Redo', () => {
    const [board] = getLanternGallerySeedPool();
    let s = createInitialLanternState(board);

    // Place a wrong lantern; hint should clear it first without spoiling the whole board
    const wrongCell = [0, 0] as const; // (0,0) is not in lg-01 solutionLanterns
    s = setLanternCellExplicit(s, board, wrongCell[0], wrongCell[1], 'lantern');
    const h1 = applyLanternHint(s, board);
    expect(h1.action).toBe('removed-wrong');
    expect(h1.cell).toEqual({ r: 0, c: 0 });
    expect(h1.state.cells[0][0]).toBe('mark-dark');

    // Next hint places exactly 1 missing lantern
    const h2 = applyLanternHint(h1.state, board);
    expect(h2.action).toBe('placed-lantern');
    expect(evaluateLanternGallery(h2.state, board).lanternCount).toBe(1);

    // Solve MINI_LANTERN_BOARD and test post-solve Undo / Redo
    let m = createInitialLanternState(MINI_LANTERN_BOARD);
    for (const [r, c] of MINI_LANTERN_BOARD.solutionLanterns) {
      m = setLanternCellExplicit(m, MINI_LANTERN_BOARD, r, c, 'lantern');
    }
    expect(evaluateLanternGallery(m, MINI_LANTERN_BOARD).isSolved).toBe(true);

    const undone = undoLanternGallery(m);
    expect(evaluateLanternGallery(undone, MINI_LANTERN_BOARD).isSolved).toBe(false);
    const redone = redoLanternGallery(undone);
    expect(evaluateLanternGallery(redone, MINI_LANTERN_BOARD).isSolved).toBe(true);
  });

  it('LanternGalleryView renders walnut-brass bezel, DARK LEFT counter, crimson glare beam, gold pillar lock, and post-solve Undo/Redo', () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);
    const onKeyboardSpecChange = vi.fn();
    const onSolved = vi.fn();
    let handle: PuzzleEngineHandle | null = null;

    act(() => {
      root.render(
        React.createElement(LanternGalleryView, {
          puzzle: MINI_LANTERN_BOARD,
          savedState: null,
          solved: false,
          viewportMode: 'portrait',
          keyboardChannel: NOOP_CHANNEL,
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
    expect(onKeyboardSpecChange).toHaveBeenCalledWith({ kind: 'none' });
    expect(container.querySelector('[data-dark-left]')?.getAttribute('data-dark-left')).toBe('7');

    // Trigger crimson glare beam: tap (0,0) -> lantern, then tap lit (0,2) twice (smart × -> explicit lantern)
    const c00 = container.querySelector<HTMLButtonElement>('[data-row="0"][data-col="0"]')!;
    const c02 = container.querySelector<HTMLButtonElement>('[data-row="0"][data-col="2"]')!;
    act(() => c00.click());
    act(() => c02.click()); // smart-assist -> mark-dark
    expect(c02.getAttribute('data-cell-state')).toBe('mark-dark');
    act(() => c02.click()); // explicit lantern -> crimson glare!
    expect(container.querySelectorAll('[data-glare-beam]')).toHaveLength(1);
    expect(container.querySelector('[data-lantern-notice="true"]')?.textContent).toBe(
      LANTERN_GALLERY_WIT.glareWarnQuip,
    );

    // Reset via Shell handle, then solve MINI_LANTERN_BOARD cleanly: (0,1), (1,0), (2,2)
    act(() => handle!.reset());
    expect(container.querySelectorAll('[data-glare-beam]')).toHaveLength(0);

    for (const [r, c] of MINI_LANTERN_BOARD.solutionLanterns) {
      const btn = container.querySelector<HTMLButtonElement>(`[data-row="${r}"][data-col="${c}"]`)!;
      act(() => btn.click());
    }

    expect(container.querySelector('[data-dark-left]')?.getAttribute('data-dark-left')).toBe('0');
    expect(container.querySelector('[data-pillar-status="satisfied"]')).not.toBeNull();
    expect(onSolved).toHaveBeenCalledTimes(1);
    expect(container.querySelector('[data-lantern-next="true"]')).not.toBeNull();

    // Post-solve Undo & Redo works seamlessly!
    act(() => handle!.undo());
    expect(container.querySelector('[data-dark-left]')?.getAttribute('data-dark-left')).not.toBe('0');
    act(() => handle!.redo());
    expect(container.querySelector('[data-dark-left]')?.getAttribute('data-dark-left')).toBe('0');

    act(() => root.unmount());
    container.remove();
  });
});
