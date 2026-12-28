// @vitest-environment jsdom
/**
 * Game #32: Starlight Battle (Classic Two Not Touch / Star Battle) — Engine & DOM Verification Suite
 *
 * Verifies:
 *  - All 12 solver-proven unique boards (4x 1-star 6x6, 4x 2-star 8x8, 4x 2-star 9x9)
 *    have orthogonally connected regions, zero 8-way star contact, exact K stars per row/col/region,
 *    and solve cleanly to 100%
 *  - Diagonal/orthogonal collision rejection & over-unit detection
 *  - Auto-× 8-way halo + satisfied-unit clearing in ONE Undo snapshot, drag-mark single Undo,
 *    multi-step Undo/Redo (including post-solve), and smart 1-cell Hint
 *  - Accessible `gridcell` `aria-label` explicitly naming star/mark/empty + region, zero `<input>`, zero OS emoji
 *  - Desktop keyboard ergonomics + `defaultPrevented` guard
 *  - Zero-Softlock Play Again / Reset (`handle.reset()` AND `savedState: solved -> null` while `solved={true}`)
 *  - Post-solve `Next Board (2/12) →` switcher + 2-engine Arcade seed-pool dedupe (strictly 8 boards!)
 */
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  ClockworkBridgesData,
  KeyboardInputChannel,
  LanternGalleryData,
  PuzzleCapabilities,
  PuzzleEngineHandle,
} from '../../src/contracts';
import { getClockworkBridgesSeedPool } from '../../src/puzzles/clockwork-bridges/engine';
import { getLanternGallerySeedPool } from '../../src/puzzles/lantern-gallery/engine';
import { StarlightBattleView } from '../../src/puzzles/starlight-battle/StarlightBattleView';
import {
  applyStarlightHint,
  cloneStarSnapshot,
  commitStarStroke,
  computeStarlightProgressPercent,
  createInitialStarlightState,
  cycleStarCell,
  evaluateStarlightBattle,
  getStarlightBattleSeedPool,
  hydrateStarlightState,
  redoStarlight,
  setStarCell,
  setStarTool,
  starKey,
  STARLIGHT_BATTLE_SEED_BOARDS,
  toggleStarAutoCross,
  undoStarlight,
  type StarlightBattleBoard,
  type StarlightBattleData,
  type StarlightBattleState,
} from '../../src/puzzles/starlight-battle/engine';
import a01BridgesRaw from '../../public/puzzles/arcade/a01-clockwork-bridges.json';
import a03LanternRaw from '../../public/puzzles/arcade/a03-lantern-gallery.json';

function createStubKeyboardChannel(): KeyboardInputChannel {
  return {
    subscribe: () => () => {},
    emit: () => {},
  };
}

function makeSolvedStarlightState(
  board: StarlightBattleBoard,
  replayIndex = 0,
): StarlightBattleState {
  let s = createInitialStarlightState(board, replayIndex);
  for (const [r, c] of board.solutionStars) {
    s = setStarCell(s, board, r, c, 1, false, false);
  }
  return s;
}

describe('Arcade Seed-Pool Dedupe Regression (Clockwork Bridges & Lantern Gallery)', () => {
  it('deduplicates cleanly (never +1 duplicate) when primary JSON id differs from boards[0].id', () => {
    const bridgesPool = getClockworkBridgesSeedPool(
      a01BridgesRaw as unknown as ClockworkBridgesData,
    );
    expect(bridgesPool).toHaveLength(a01BridgesRaw.boards.length);
    expect(new Set(bridgesPool.map((b) => b.id)).size).toBe(a01BridgesRaw.boards.length);

    const lanternPool = getLanternGallerySeedPool(
      a03LanternRaw as unknown as LanternGalleryData,
    );
    expect(lanternPool).toHaveLength(a03LanternRaw.boards.length);
    expect(new Set(lanternPool.map((b) => b.id)).size).toBe(a03LanternRaw.boards.length);
  });
});

describe('Game #32 — Starlight Battle (Two Not Touch Engine & Seed Math)', () => {
  it('ships 12 valid unique boards (4x 1-star 6x6, 4x 2-star 8x8, 4x 2-star 9x9) with connected regions that solve to 100%', () => {
    const pool = getStarlightBattleSeedPool();
    expect(pool).toHaveLength(12);
    expect(new Set(pool.map((b) => b.id)).size).toBe(12);
    expect(pool.filter((b) => b.starsPerUnit === 1 && b.size === 6)).toHaveLength(4);
    expect(pool.filter((b) => b.starsPerUnit === 2 && b.size === 8)).toHaveLength(4);
    expect(pool.filter((b) => b.starsPerUnit === 2 && b.size === 9)).toHaveLength(4);

    for (const board of pool) {
      const n = board.size;
      expect(board.regions).toHaveLength(n);
      expect(board.solutionStars).toHaveLength(n * board.starsPerUnit);

      // Verify all N regions are non-empty & orthogonally connected
      for (let g = 0; g < n; g++) {
        const cells: Array<[number, number]> = [];
        for (let r = 0; r < n; r++) {
          for (let c = 0; c < n; c++) {
            if (board.regions[r][c] === g) cells.push([r, c]);
          }
        }
        expect(cells.length).toBeGreaterThanOrEqual(2);
        const set = new Set(cells.map(([r, c]) => starKey(r, c)));
        const vis = new Set<string>([starKey(cells[0][0], cells[0][1])]);
        const q = [cells[0]];
        while (q.length > 0) {
          const [cr, cc] = q.shift()!;
          for (const [dr, dc] of [
            [-1, 0],
            [1, 0],
            [0, -1],
            [0, 1],
          ]) {
            const nk = starKey(cr + dr, cc + dc);
            if (set.has(nk) && !vis.has(nk)) {
              vis.add(nk);
              q.push([cr + dr, cc + dc]);
            }
          }
        }
        expect(vis.size).toBe(cells.length);
      }

      const fresh = createInitialStarlightState(board);
      expect(evaluateStarlightBattle(fresh, board).isSolved).toBe(false);
      expect(computeStarlightProgressPercent(fresh, board)).toBe(0);

      const solved = makeSolvedStarlightState(board);
      const ev = evaluateStarlightBattle(solved, board);
      expect(ev.isSolved).toBe(true);
      expect(ev.collidingStarKeys.size).toBe(0);
      expect(ev.overUnitStarKeys.size).toBe(0);
      expect(ev.satisfiedUnitCount).toBe(n * 3);
      expect(computeStarlightProgressPercent(solved, board)).toBe(100);
    }
  });

  it('rejects diagonal/orthogonal touching & over-units, runs Auto-× in 1 Undo snapshot, drag strokes, Undo/Redo, and smart Hint', () => {
    const board = STARLIGHT_BATTLE_SEED_BOARDS.find((b) => b.size === 8 && b.starsPerUnit === 2)!; // 8x8 2-star Twilight Orrery
    let s = toggleStarAutoCross(createInitialStarlightState(board)); // Auto-× off for collision test
    expect(s.autoCross).toBe(false);

    // Diagonal touch (0,0) & (1,1) -> colliding!
    s = setStarCell(s, board, 0, 0, 1);
    s = setStarCell(s, board, 1, 1, 1);
    const colEv = evaluateStarlightBattle(s, board);
    expect(colEv.collidingStarKeys.has('0,0')).toBe(true);
    expect(colEv.collidingStarKeys.has('1,1')).toBe(true);
    expect(colEv.isSolved).toBe(false);

    // 3rd star in row 0 -> over-unit!
    let over = toggleStarAutoCross(createInitialStarlightState(board));
    over = setStarCell(over, board, 0, 0, 1);
    over = setStarCell(over, board, 0, 2, 1);
    over = setStarCell(over, board, 0, 4, 1);
    const overEv = evaluateStarlightBattle(over, board);
    expect(overEv.rowStatus[0]).toBe('over');
    expect(overEv.overUnitStarKeys.has('0,0')).toBe(true);

    // Auto-× ON: placing 1 star marks its 8-way halo in ONE Undo entry
    let autoS = createInitialStarlightState(board); // autoCross=true
    autoS = setStarCell(autoS, board, 2, 2, 1);
    expect(autoS.marks[1][1]).toBe(2);
    expect(autoS.marks[2][3]).toBe(2);
    expect(autoS.undoStack).toHaveLength(1);
    // 1 Undo cleanly wipes BOTH star and its auto-× halo!
    const undone = undoStarlight(autoS);
    expect(undone.marks[2][2]).toBe(0);
    expect(undone.marks[1][1]).toBe(0);
    const redone = redoStarlight(undone);
    expect(redone.marks[2][2]).toBe(1);
    expect(redone.marks[1][1]).toBe(2);

    // Multi-cell drag stroke collapses into ONE Undo snapshot
    const clean = createInitialStarlightState(board);
    const beforeSnap = cloneStarSnapshot(clean.marks);
    let stroked = setStarCell(clean, board, 0, 0, 2, false, false);
    stroked = setStarCell(stroked, board, 0, 1, 2, false, false);
    stroked = setStarCell(stroked, board, 0, 2, 2, false, false);
    stroked = commitStarStroke(beforeSnap, stroked);
    expect(stroked.undoStack).toHaveLength(1);

    // Tool cycling
    let cyc = setStarTool(clean, 'mark');
    cyc = cycleStarCell(cyc, board, 3, 3);
    expect(cyc.marks[3][3]).toBe(2);
    cyc = setStarTool(cyc, 'erase');
    cyc = cycleStarCell(cyc, board, 3, 3);
    expect(cyc.marks[3][3]).toBe(0);

    // Smart Hint removes wrong star first, then places a genuine solution star
    const solSet = new Set(board.solutionStars.map(([r, c]) => starKey(r, c)));
    let wrongCell: [number, number] = [0, 0];
    findWrong: for (let r = 0; r < board.size; r++) {
      for (let c = 0; c < board.size; c++) {
        if (!solSet.has(starKey(r, c))) {
          wrongCell = [r, c];
          break findWrong;
        }
      }
    }
    let bad = toggleStarAutoCross(createInitialStarlightState(board));
    bad = setStarCell(bad, board, wrongCell[0], wrongCell[1], 1);
    const h1 = applyStarlightHint(bad, board);
    expect(h1.action).toBe('removed-wrong');
    expect(h1.cell).toEqual({ r: wrongCell[0], c: wrongCell[1] });
    expect(h1.state.marks[wrongCell[0]][wrongCell[1]]).toBe(2);
    expect(h1.state.hintsUsed).toBe(1);

    const h2 = applyStarlightHint(h1.state, board);
    expect(h2.action).toBe('placed-star');
    expect(solSet.has(starKey(h2.cell!.r, h2.cell!.c))).toBe(true);
    expect(h2.state.hintsUsed).toBe(2);

    const rehydrated = hydrateStarlightState(board, h2.state, 0);
    expect(rehydrated.hintsUsed).toBe(2);
  });
});

describe('Game #32 — StarlightBattleView (DOM, Accessible gridcell, Keyboard, Zero-Softlock Reset)', () => {
  let host: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    host = document.createElement('div');
    host.style.width = '390px';
    host.style.height = '680px';
    document.body.appendChild(host);
    root = createRoot(host);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    host.remove();
  });

  it('exposes explicit gridcell aria-label with state + region, supports tools/keyboard/defaultPrevented, zero <input> or OS emoji', () => {
    const board: StarlightBattleData = {
      ...STARLIGHT_BATTLE_SEED_BOARDS[0],
      kind: 'starlight-battle',
    };
    const onStateChange = vi.fn();

    act(() => {
      root.render(
        React.createElement(StarlightBattleView, {
          puzzle: board,
          savedState: null,
          solved: false,
          viewportMode: 'portrait',
          keyboardChannel: createStubKeyboardChannel(),
          onStateChange,
          onKeyboardSpecChange: vi.fn(),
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
    // Zero OS emojis (including ⭐ U+2B50!)
    expect(/[\u{1F300}-\u{1FAFF}\u{2B50}]/u.test(host.textContent ?? '')).toBe(false);

    const cell00 = host.querySelector('[data-star-cell="0,0"]') as HTMLButtonElement;
    expect(cell00.getAttribute('role')).toBe('gridcell');
    expect(cell00.getAttribute('aria-label')).toContain('region, empty');

    act(() => {
      cell00.click();
    });
    expect(cell00.getAttribute('data-cell-mark')).toBe('star');
    expect(cell00.getAttribute('aria-label')).toContain('golden star placed');

    act(() => {
      cell00.click();
    });
    expect(cell00.getAttribute('data-cell-mark')).toBe('mark');
    expect(cell00.getAttribute('aria-label')).toContain('crossed out');

    // Erase tool clears cleanly
    act(() => {
      (host.querySelector('[data-star-tool="erase"]') as HTMLButtonElement).click();
    });
    act(() => {
      cell00.click();
    });
    expect(cell00.getAttribute('data-cell-mark')).toBe('empty');

    // Keyboard respects defaultPrevented double-fire guard
    const prevCalls = onStateChange.mock.calls.length;
    const prePrevented = new KeyboardEvent('keydown', { key: ' ', cancelable: true });
    prePrevented.preventDefault();
    act(() => {
      window.dispatchEvent(prePrevented);
    });
    expect(onStateChange.mock.calls.length).toBe(prevCalls);

    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'x', cancelable: true }));
    });
    expect(cell00.getAttribute('data-cell-mark')).toBe('mark');
  });

  it('solves cleanly, switches Next Board (2/12) ->, and NEVER softlocks on handle.reset() or savedState: solved -> null', () => {
    const board: StarlightBattleData = {
      ...STARLIGHT_BATTLE_SEED_BOARDS[0],
      kind: 'starlight-battle',
    };
    const [lastR, lastC] = board.solutionStars[0];
    const solvedState = makeSolvedStarlightState(board, 0);
    const almostSolved = setStarCell(solvedState, board, lastR, lastC, 0, false, false);

    const handleRef: { current: PuzzleEngineHandle | null } = { current: null };
    const capsRef: { current: PuzzleCapabilities | null } = { current: null };
    const onSolved = vi.fn();

    const renderWith = (saved: StarlightBattleState | null, externalSolved: boolean) => {
      act(() => {
        root.render(
          React.createElement(StarlightBattleView, {
            puzzle: board,
            savedState: saved,
            solved: externalSolved,
            viewportMode: 'portrait',
            keyboardChannel: createStubKeyboardChannel(),
            onStateChange: vi.fn(),
            onKeyboardSpecChange: vi.fn(),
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

    renderWith(almostSolved, false);

    // Click final star cell -> solves board!
    const finalCell = host.querySelector(
      `[data-star-cell="${lastR},${lastC}"]`,
    ) as HTMLButtonElement;
    act(() => {
      finalCell.click();
    });
    expect(onSolved).toHaveBeenCalledTimes(1);
    expect(capsRef.current?.canHint).toBe(false);

    // Zero-Softlock #1: handle.reset() from solved state
    act(() => {
      handleRef.current?.reset();
    });
    expect(capsRef.current?.canHint).toBe(true);
    expect(
      host.querySelector(`[data-star-cell="${lastR},${lastC}"]`)?.getAttribute('data-cell-mark'),
    ).toBe('empty');

    // Fresh mount hydrated from solvedState -> Next Board (2/12) -> advances to sb-02-equinox-glass
    act(() => {
      root.unmount();
    });
    root = createRoot(host);
    renderWith(solvedState, true);
    const nextBtn = host.querySelector('[data-starlight-next="true"]') as HTMLButtonElement;
    expect(nextBtn).not.toBeNull();
    expect(nextBtn.textContent).toContain('Next Board (2/12)');
    act(() => {
      nextBtn.click();
    });
    expect(
      host.querySelector('[data-puzzle-view="starlight-battle"]')?.getAttribute('data-board-id'),
    ).toBe(STARLIGHT_BATTLE_SEED_BOARDS[1].id);

    // Zero-Softlock #2: External Shell Play Again (savedState: solved -> null while solved={true})
    act(() => {
      root.unmount();
    });
    root = createRoot(host);
    renderWith(solvedState, true);
    expect(capsRef.current?.canHint).toBe(false);
    renderWith(null, true);
    expect(capsRef.current?.canHint).toBe(true);
    expect(
      host.querySelector(`[data-star-cell="${lastR},${lastC}"]`)?.getAttribute('data-cell-mark'),
    ).toBe('empty');

    // Must remain interactive (zero softlock!)
    const freshBtn = host.querySelector(
      `[data-star-cell="${lastR},${lastC}"]`,
    ) as HTMLButtonElement;
    act(() => {
      freshBtn.click();
    });
    expect(freshBtn.getAttribute('data-cell-mark')).toBe('star');
  });

  it('Landscape 844x390 renders Star/Mark/Erase/Auto-x toolbar in a 2x2 grid with zero horizontal rail overflow', () => {
    const board: StarlightBattleData = {
      ...STARLIGHT_BATTLE_SEED_BOARDS[0],
      kind: 'starlight-battle',
    };
    act(() => {
      root.render(
        React.createElement(StarlightBattleView, {
          puzzle: board,
          savedState: null,
          solved: false,
          viewportMode: 'landscape',
          keyboardChannel: createStubKeyboardChannel(),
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

    const toolbar = host.querySelector('[data-star-tool="star"]')?.parentElement as HTMLDivElement;
    expect(toolbar).not.toBeNull();
    expect(toolbar.style.display).toBe('grid');
    expect(toolbar.style.gridTemplateColumns).toBe('1fr 1fr');
  });
});
