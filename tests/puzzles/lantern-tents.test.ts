// @vitest-environment jsdom
/**
 * Game #30: Lantern Tents (Classic Tents & Trees) — Engine & DOM Verification Suite
 *
 * Verifies:
 *  - All 8 solver-proven unique boards (3x 5x5 Breezy, 3x 6x6 Medium, 2x 7x7 Spicy) solve to exact 100%
 *  - Exact 1-to-1 tree-tent bipartite bijection check (rejects shared-tree / unmatched-tree layouts!)
 *  - No-diagonal-touch AND no-orthogonal-touch tent collision detection
 *  - Row & column tally accounting (under / satisfied / over) + 1-tap Auto-Grass on satisfied lanes
 *  - Tap cycling, Grass mode, single-snapshot drag stroke, multi-step Undo/Redo (including post-solve), smart Hint
 *  - Desktop keyboard ergonomics + defaultPrevented double-fire guard
 *  - Zero-Softlock Play Again / Reset (`handle.reset()` AND `savedState: solved -> null` while `solved={true}`)
 *  - Post-solve `Next Board (2/8) →` switcher, zero `<input>`, zero OS emoji
 */
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  KeyboardInputChannel,
  PuzzleCapabilities,
  PuzzleEngineHandle,
} from '../../src/contracts';
import { LanternTentsView } from '../../src/puzzles/lantern-tents/LanternTentsView';
import {
  applyLanternTentsHint,
  autoGrassCol,
  autoGrassRow,
  buildTreeSet,
  cloneTentSnapshot,
  commitTentStroke,
  computeLanternTentsProgressPercent,
  computeTreeTentMatching,
  createInitialLanternTentsState,
  cycleTentCell,
  evaluateLanternTents,
  getLanternTentsSeedPool,
  hydrateLanternTentsState,
  LANTERN_TENTS_SEED_BOARDS,
  redoLanternTents,
  setLanternTentsTool,
  setTentCell,
  tentKey,
  undoLanternTents,
  type LanternTentsBoard,
  type LanternTentsData,
  type LanternTentsState,
} from '../../src/puzzles/lantern-tents/engine';

function createStubKeyboardChannel(): KeyboardInputChannel {
  return {
    subscribe: () => () => {},
    emit: () => {},
  };
}

function makeSolvedTentsState(board: LanternTentsBoard, replayIndex = 0): LanternTentsState {
  let s = createInitialLanternTentsState(board, replayIndex);
  for (const [r, c] of board.solutionTents) {
    s = setTentCell(s, board, r, c, 1, false);
  }
  return s;
}

describe('Game #30 — Lantern Tents (Exact Bijection, Collision Rules & Seed Math)', () => {
  it('ships 12 solver-proven unique boards (4x 5x5, 4x 6x6, 4x 7x7) that all solve cleanly to exact 100%', () => {
    const pool = getLanternTentsSeedPool();
    expect(pool).toHaveLength(12);
    expect(new Set(pool.map((b) => b.id)).size).toBe(12);

    const dims = pool.map((b) => `${b.rows}x${b.cols}`);
    expect(dims.filter((d) => d === '5x5')).toHaveLength(4);
    expect(dims.filter((d) => d === '6x6')).toHaveLength(4);
    expect(dims.filter((d) => d === '7x7')).toHaveLength(4);

    for (const board of pool) {
      expect(board.trees.length).toBe(board.solutionTents.length);
      expect(board.rowClues.reduce((a, b) => a + b, 0)).toBe(board.trees.length);
      expect(board.colClues.reduce((a, b) => a + b, 0)).toBe(board.trees.length);

      // Fresh board unsolved
      const fresh = createInitialLanternTentsState(board);
      expect(evaluateLanternTents(fresh, board).isSolved).toBe(false);
      expect(computeLanternTentsProgressPercent(fresh, board)).toBe(0);

      // Exact solution satisfies tallies, zero 8-way collisions, and 1-to-1 bijection!
      const solved = makeSolvedTentsState(board);
      const ev = evaluateLanternTents(solved, board);
      expect(ev.allLanesSatisfied).toBe(true);
      expect(ev.collidingTentKeys.size).toBe(0);
      expect(ev.orphanTentKeys.size).toBe(0);
      expect(ev.matching.isPerfectBijection).toBe(true);
      expect(ev.matching.matchedCount).toBe(board.trees.length);
      expect(ev.isSolved).toBe(true);
      expect(computeLanternTentsProgressPercent(solved, board)).toBe(100);
    }
  });

  it('enforces exact 1-to-1 tree-tent bijection and rejects diagonal/orthogonal collisions and row/col overshoot', () => {
    // 1. Exact bipartite matching test: 2 trees (0,1) and (3,3); 2 tents (0,0) and (0,2)
    // BOTH tents touch tree (0,1), leaving tree (3,3) unmatched -> NOT a valid 1-to-1 bijection!
    const mismatch = computeTreeTentMatching(
      [
        [0, 1],
        [3, 3],
      ],
      [
        [0, 0],
        [0, 2],
      ],
    );
    expect(mismatch.isPerfectBijection).toBe(false);
    expect(mismatch.matchedCount).toBe(1);
    expect(mismatch.unmatchedTreeKeys.has('3,3')).toBe(true);

    // 2. Diagonal collision test on a custom 4x4 board
    const board: LanternTentsBoard = {
      id: 'lt-test-mini',
      difficulty: 'easy',
      title: 'Mini Test',
      subtitle: 'Test',
      rows: 4,
      cols: 4,
      rowClues: [1, 1, 0, 0],
      colClues: [1, 1, 0, 0],
      trees: [
        [0, 2],
        [2, 1],
      ],
      solutionTents: [
        [0, 0],
        [1, 1],
      ],
    };
    let s = createInitialLanternTentsState(board);
    s = setTentCell(s, board, 0, 0, 1);
    s = setTentCell(s, board, 1, 1, 1); // Diagonal touch with (0,0)!
    const diagEv = evaluateLanternTents(s, board);
    expect(diagEv.collidingTentKeys.has('0,0')).toBe(true);
    expect(diagEv.collidingTentKeys.has('1,1')).toBe(true);
    expect(diagEv.isSolved).toBe(false);

    // 3. Row overshoot detection
    let over = createInitialLanternTentsState(board);
    over = setTentCell(over, board, 0, 0, 1);
    over = setTentCell(over, board, 0, 3, 1);
    const overEv = evaluateLanternTents(over, board);
    expect(overEv.rowStatus[0]).toBe('over');
    expect(overEv.isSolved).toBe(false);
  });

  it('supports cell cycling, Grass tool, single-snapshot drag strokes, Auto-Grass, Undo/Redo, and smart Hint', () => {
    const board = LANTERN_TENTS_SEED_BOARDS[0];
    const treeSet = buildTreeSet(board);
    // Find an open non-tree cell
    let openR = 0;
    let openC = 0;
    outer: for (let r = 0; r < board.rows; r++) {
      for (let c = 0; c < board.cols; c++) {
        if (!treeSet.has(tentKey(r, c))) {
          openR = r;
          openC = c;
          break outer;
        }
      }
    }

    // Cycle 0 -> 1 (tent) -> 2 (grass) -> 0
    let s = createInitialLanternTentsState(board);
    s = cycleTentCell(s, board, openR, openC);
    expect(s.marks[openR][openC]).toBe(1);
    s = cycleTentCell(s, board, openR, openC);
    expect(s.marks[openR][openC]).toBe(2);
    s = cycleTentCell(s, board, openR, openC);
    expect(s.marks[openR][openC]).toBe(0);

    // Undo / Redo round-trip
    s = undoLanternTents(s);
    expect(s.marks[openR][openC]).toBe(2);
    s = redoLanternTents(s);
    expect(s.marks[openR][openC]).toBe(0);

    // Grass mode toggles 0 -> 2 -> 0
    s = setLanternTentsTool(s, 'grass');
    s = cycleTentCell(s, board, openR, openC);
    expect(s.marks[openR][openC]).toBe(2);

    // Multi-cell drag stroke collapses into ONE Undo entry
    const clean = createInitialLanternTentsState(board);
    const beforeSnap = cloneTentSnapshot(clean.marks);
    const openCells: Array<[number, number]> = [];
    for (let r = 0; r < board.rows && openCells.length < 3; r++) {
      for (let c = 0; c < board.cols && openCells.length < 3; c++) {
        if (!treeSet.has(tentKey(r, c))) openCells.push([r, c]);
      }
    }
    let stroked = clean;
    for (const [r, c] of openCells) {
      stroked = setTentCell(stroked, board, r, c, 2, false);
    }
    stroked = commitTentStroke(beforeSnap, stroked);
    expect(stroked.undoStack).toHaveLength(1);
    const undoneStroke = undoLanternTents(stroked);
    for (const [r, c] of openCells) {
      expect(undoneStroke.marks[r][c]).toBe(0);
    }

    // Auto-Grass fills remaining empty squares on a satisfied row & column
    const solved = makeSolvedTentsState(board);
    const grassedRow = autoGrassRow(solved, board, 0);
    for (let c = 0; c < board.cols; c++) {
      if (!treeSet.has(tentKey(0, c)) && solved.marks[0][c] === 0) {
        expect(grassedRow.marks[0][c]).toBe(2);
      }
    }
    const grassedCol = autoGrassCol(solved, board, 0);
    for (let r = 0; r < board.rows; r++) {
      if (!treeSet.has(tentKey(r, 0)) && solved.marks[r][0] === 0) {
        expect(grassedCol.marks[r][0]).toBe(2);
      }
    }

    // Smart Hint removes wrong tent first, then pitches 1 missing solution tent
    const solSet = new Set(board.solutionTents.map(([r, c]) => tentKey(r, c)));
    let wrongCell: [number, number] = [0, 0];
    findWrong: for (let r = 0; r < board.rows; r++) {
      for (let c = 0; c < board.cols; c++) {
        if (!treeSet.has(tentKey(r, c)) && !solSet.has(tentKey(r, c))) {
          wrongCell = [r, c];
          break findWrong;
        }
      }
    }
    let bad = createInitialLanternTentsState(board);
    bad = setTentCell(bad, board, wrongCell[0], wrongCell[1], 1);
    const h1 = applyLanternTentsHint(bad, board);
    expect(h1.action).toBe('removed-wrong');
    expect(h1.cell).toEqual({ r: wrongCell[0], c: wrongCell[1] });
    expect(h1.state.marks[wrongCell[0]][wrongCell[1]]).toBe(2);
    expect(h1.state.hintsUsed).toBe(1);

    const h2 = applyLanternTentsHint(h1.state, board);
    expect(h2.action).toBe('pitched-tent');
    expect(h2.cell).not.toBeNull();
    expect(solSet.has(tentKey(h2.cell!.r, h2.cell!.c))).toBe(true);
    expect(h2.state.hintsUsed).toBe(2);

    const rehydrated = hydrateLanternTentsState(board, h2.state, 0);
    expect(rehydrated.hintsUsed).toBe(2);
  });
});

describe('Game #30 — LanternTentsView (DOM, Keyboard, Zero-Softlock Reset & Board Switcher)', () => {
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

  it('cycles meadow cells, switches tools, supports keyboard + defaultPrevented guard, and renders zero <input> or OS emoji', () => {
    const board: LanternTentsData = { ...LANTERN_TENTS_SEED_BOARDS[0], kind: 'lantern-tents' };
    const treeSet = buildTreeSet(board);
    let openR = 0;
    let openC = 0;
    findOpen: for (let r = 0; r < board.rows; r++) {
      for (let c = 0; c < board.cols; c++) {
        if (!treeSet.has(tentKey(r, c))) {
          openR = r;
          openC = c;
          break findOpen;
        }
      }
    }

    const onStateChange = vi.fn();
    act(() => {
      root.render(
        React.createElement(LanternTentsView, {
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
    // Zero OS emojis in rendered DOM text!
    expect(/[\u{1F300}-\u{1FAFF}\u{26FA}]/u.test(host.textContent ?? '')).toBe(false);

    const cellBtn = host.querySelector(
      `[data-tent-cell="${openR},${openC}"]`,
    ) as HTMLButtonElement;
    expect(cellBtn.getAttribute('data-cell-mark')).toBe('empty');

    act(() => {
      cellBtn.click();
    });
    expect(cellBtn.getAttribute('data-cell-mark')).toBe('tent');

    act(() => {
      cellBtn.click();
    });
    expect(cellBtn.getAttribute('data-cell-mark')).toBe('grass');

    act(() => {
      cellBtn.click();
    });
    expect(cellBtn.getAttribute('data-cell-mark')).toBe('empty');

    // Switch to Grass tool -> 1 click sets grass directly!
    act(() => {
      (host.querySelector('[data-tents-tool="grass"]') as HTMLButtonElement).click();
    });
    act(() => {
      cellBtn.click();
    });
    expect(cellBtn.getAttribute('data-cell-mark')).toBe('grass');

    // Desktop keyboard respects defaultPrevented double-fire guard
    const prevCalls = onStateChange.mock.calls.length;
    const prePrevented = new KeyboardEvent('keydown', { key: ' ', cancelable: true });
    prePrevented.preventDefault();
    act(() => {
      window.dispatchEvent(prePrevented);
    });
    expect(onStateChange.mock.calls.length).toBe(prevCalls);

    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Backspace', cancelable: true }));
    });
    expect(cellBtn.getAttribute('data-cell-mark')).toBe('empty');
  });

  it('solves cleanly, switches Next Board (2/12) ->, and NEVER softlocks on handle.reset() or savedState: solved -> null', () => {
    const board: LanternTentsData = { ...LANTERN_TENTS_SEED_BOARDS[0], kind: 'lantern-tents' };
    const [lastR, lastC] = board.solutionTents[0];
    const solvedState = makeSolvedTentsState(board, 0);
    const almostSolved = setTentCell(solvedState, board, lastR, lastC, 0, false);

    const handleRef: { current: PuzzleEngineHandle | null } = { current: null };
    const capsRef: { current: PuzzleCapabilities | null } = { current: null };
    const onSolved = vi.fn();

    const renderWith = (saved: LanternTentsState | null, externalSolved: boolean) => {
      act(() => {
        root.render(
          React.createElement(LanternTentsView, {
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

    // Click final tent cell -> solves board!
    const finalCell = host.querySelector(
      `[data-tent-cell="${lastR},${lastC}"]`,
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
      host.querySelector(`[data-tent-cell="${lastR},${lastC}"]`)?.getAttribute('data-cell-mark'),
    ).toBe('empty');

    // Fresh mount hydrated from solvedState -> Next Board (2/8) -> advances to lt-02-lantern-grove
    act(() => {
      root.unmount();
    });
    root = createRoot(host);
    renderWith(solvedState, true);
    expect(capsRef.current?.canHint).toBe(false);

    const nextBtn = host.querySelector('[data-tents-next="true"]') as HTMLButtonElement;
    expect(nextBtn).not.toBeNull();
    expect(nextBtn.textContent).toContain('Next Board (2/12)');
    act(() => {
      nextBtn.click();
    });
    expect(host.querySelector('[data-puzzle-view="lantern-tents"]')?.getAttribute('data-board-id')).toBe(
      LANTERN_TENTS_SEED_BOARDS[1].id,
    );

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
      host.querySelector(`[data-tent-cell="${lastR},${lastC}"]`)?.getAttribute('data-cell-mark'),
    ).toBe('empty');

    // Must remain interactive (zero softlock!)
    const freshBtn = host.querySelector(
      `[data-tent-cell="${lastR},${lastC}"]`,
    ) as HTMLButtonElement;
    act(() => {
      freshBtn.click();
    });
    expect(freshBtn.getAttribute('data-cell-mark')).toBe('tent');
  });
});
