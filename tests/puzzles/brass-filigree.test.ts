// @vitest-environment jsdom
/**
 * Game #27: Brass Filigree (Nikoli Slitherlink) — Engine & DOM Verification Suite
 *
 * Verifies:
 *  - All 8 mathematically proven seed boards (3x 4x4 Easy, 3x 5x5 Medium, 2x 6x6 Spicy) solve to exact 100%
 *  - Single closed-loop validation, premature mini-loop rejection, branch-violation detection (degree > 2)
 *  - Clue satisfaction accounting (under / satisfied / over)
 *  - Tap cycling, Cross tool, single-snapshot drag strokes, multi-step Undo/Redo (including post-solve)
 *  - Smart non-spoiler 1-edge Hint (removes erroneous wires before placing forced wires)
 *  - Desktop keyboard ergonomics + defaultPrevented double-fire immunity
 *  - Zero-softlock Play Again / Reset via BOTH handle.reset() AND savedState: solved -> null while solved={true}
 *  - Post-solve Next Board (2/8) -> switcher & zero native <input> elements
 */
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  KeyboardInputChannel,
  PuzzleCapabilities,
  PuzzleEngineHandle,
} from '../../src/contracts';
import { BrassFiligreeView } from '../../src/puzzles/brass-filigree/BrassFiligreeView';
import {
  applyFiligreeHint,
  BRASS_FILIGREE_SEED_BOARDS,
  cloneFiligreeSnapshot,
  commitFiligreeStroke,
  computeFiligreeProgressPercent,
  createInitialFiligreeState,
  cycleFiligreeEdge,
  evaluateBrassFiligree,
  getBrassFiligreeSeedPool,
  hydrateFiligreeState,
  redoFiligree,
  setFiligreeEdge,
  setFiligreeTool,
  undoFiligree,
  type BrassFiligreeBoard,
  type BrassFiligreeData,
  type BrassFiligreeState,
  type FiligreeEdgeMark,
} from '../../src/puzzles/brass-filigree/engine';

function createStubKeyboardChannel(): KeyboardInputChannel {
  return {
    subscribe: () => () => {},
    emit: () => {},
  };
}

function makeSolvedFiligreeState(board: BrassFiligreeBoard, replayIndex = 0): BrassFiligreeState {
  const base = createInitialFiligreeState(board, replayIndex);
  return {
    ...base,
    edgesH: board.solutionH.map((row) => row.map((v) => v as FiligreeEdgeMark)),
    edgesV: board.solutionV.map((row) => row.map((v) => v as FiligreeEdgeMark)),
  };
}

describe('Game #27 — Brass Filigree (Engine & Seed Math)', () => {
  it('ships 12 mathematically valid unique boards (4x 4x4, 4x 5x5, 4x 6x6) that all solve to exact 100%', () => {
    const pool = getBrassFiligreeSeedPool();
    expect(pool).toHaveLength(12);
    expect(new Set(pool.map((b) => b.id)).size).toBe(12);

    const dims = pool.map((b) => `${b.rows}x${b.cols}`);
    expect(dims.filter((d) => d === '4x4')).toHaveLength(4);
    expect(dims.filter((d) => d === '5x5')).toHaveLength(4);
    expect(dims.filter((d) => d === '6x6')).toHaveLength(4);

    for (const board of pool) {
      expect(board.clues).toHaveLength(board.rows);
      expect(board.solutionH).toHaveLength(board.rows + 1);
      expect(board.solutionV).toHaveLength(board.rows);

      // Fresh board is not solved
      const fresh = createInitialFiligreeState(board);
      const freshEv = evaluateBrassFiligree(fresh, board);
      expect(freshEv.isSolved).toBe(false);
      expect(computeFiligreeProgressPercent(fresh, board)).toBe(0);

      // Exact solution solves cleanly to 100% with zero branches and zero premature loops
      const solved = makeSolvedFiligreeState(board);
      const ev = evaluateBrassFiligree(solved, board);
      expect(ev.allCluesSatisfied).toBe(true);
      expect(ev.isSingleClosedLoop).toBe(true);
      expect(ev.isSolved).toBe(true);
      expect(ev.branchVertices).toHaveLength(0);
      expect(ev.openEndVertices).toHaveLength(0);
      expect(ev.prematureLoopEdges.size).toBe(0);
      expect(ev.components).toHaveLength(1);
      expect(computeFiligreeProgressPercent(solved, board)).toBe(100);
    }
  });

  it('rejects premature closed mini-loops, disjoint dual loops, and branching forks (degree > 2)', () => {
    const board = BRASS_FILIGREE_SEED_BOARDS[0]; // 4x4 Escapement Ring
    // 1. Premature 1x1 mini-loop around cell (0,0) while clues remain unsolved
    let s = createInitialFiligreeState(board);
    s = setFiligreeEdge(s, board, 'h', 0, 0, 1);
    s = setFiligreeEdge(s, board, 'h', 1, 0, 1);
    s = setFiligreeEdge(s, board, 'v', 0, 0, 1);
    s = setFiligreeEdge(s, board, 'v', 0, 1, 1);

    const miniEv = evaluateBrassFiligree(s, board);
    expect(miniEv.isSolved).toBe(false);
    expect(miniEv.prematureLoopEdges.size).toBe(4);
    expect(miniEv.components).toHaveLength(1);
    expect(miniEv.components[0].isClosedLoop).toBe(true);

    // 2. Add a 2nd disjoint 1x1 loop at (3,3) -> must fail isSingleClosedLoop
    s = setFiligreeEdge(s, board, 'h', 3, 3, 1);
    s = setFiligreeEdge(s, board, 'h', 4, 3, 1);
    s = setFiligreeEdge(s, board, 'v', 3, 3, 1);
    s = setFiligreeEdge(s, board, 'v', 3, 4, 1);
    const dualEv = evaluateBrassFiligree(s, board);
    expect(dualEv.components).toHaveLength(2);
    expect(dualEv.isSingleClosedLoop).toBe(false);
    expect(dualEv.isSolved).toBe(false);
    expect(dualEv.prematureLoopEdges.size).toBe(8);

    // 3. Branch violation: 3 edges meeting at vertex (1,1)
    let b = createInitialFiligreeState(board);
    b = setFiligreeEdge(b, board, 'h', 1, 0, 1);
    b = setFiligreeEdge(b, board, 'h', 1, 1, 1);
    b = setFiligreeEdge(b, board, 'v', 1, 1, 1);
    const branchEv = evaluateBrassFiligree(b, board);
    expect(branchEv.branchVertices).toEqual([[1, 1]]);
    expect(branchEv.isSingleClosedLoop).toBe(false);
    expect(branchEv.isSolved).toBe(false);
  });

  it('supports tactile edge cycling, Cross mode, single-snapshot drag strokes, Undo/Redo, and smart Hint', () => {
    const board = BRASS_FILIGREE_SEED_BOARDS[0];
    let s = createInitialFiligreeState(board);

    // Line mode cycles 0 -> 1 -> 2 -> 0
    s = cycleFiligreeEdge(s, board, 'h', 0, 1);
    expect(s.edgesH[0][1]).toBe(1);
    s = cycleFiligreeEdge(s, board, 'h', 0, 1);
    expect(s.edgesH[0][1]).toBe(2);
    s = cycleFiligreeEdge(s, board, 'h', 0, 1);
    expect(s.edgesH[0][1]).toBe(0);

    // Undo / Redo round-trip
    s = undoFiligree(s);
    expect(s.edgesH[0][1]).toBe(2);
    s = undoFiligree(s);
    expect(s.edgesH[0][1]).toBe(1);
    s = redoFiligree(s);
    expect(s.edgesH[0][1]).toBe(2);

    // Cross mode toggles 0/1 -> 2 -> 0
    s = setFiligreeTool(s, 'cross');
    s = cycleFiligreeEdge(s, board, 'h', 0, 1);
    expect(s.edgesH[0][1]).toBe(0);
    s = cycleFiligreeEdge(s, board, 'h', 0, 1);
    expect(s.edgesH[0][1]).toBe(2);

    // Multi-edge drag stroke commits as ONE single Undo snapshot
    const clean = createInitialFiligreeState(board);
    const beforeSnap = cloneFiligreeSnapshot({ edgesH: clean.edgesH, edgesV: clean.edgesV });
    let stroked = setFiligreeEdge(clean, board, 'h', 0, 1, 1, false);
    stroked = setFiligreeEdge(stroked, board, 'h', 0, 2, 1, false);
    stroked = setFiligreeEdge(stroked, board, 'h', 0, 3, 1, false);
    stroked = commitFiligreeStroke(beforeSnap, stroked);
    expect(stroked.undoStack).toHaveLength(1);
    const undone = undoFiligree(stroked);
    expect(undone.edgesH[0][1]).toBe(0);
    expect(undone.edgesH[0][2]).toBe(0);
    expect(undone.edgesH[0][3]).toBe(0);

    // Smart Hint removes an erroneous wire BEFORE placing a missing solution wire
    let wrongState = createInitialFiligreeState(board);
    // (0,0) top horizontal is 0 in bf-01 solutionH
    expect(board.solutionH[0][0]).toBe(0);
    wrongState = setFiligreeEdge(wrongState, board, 'h', 0, 0, 1);
    const hint1 = applyFiligreeHint(wrongState, board);
    expect(hint1.action).toBe('removed-wrong');
    expect(hint1.edgeKey).toBe('h:0:0');
    expect(hint1.state.edgesH[0][0]).toBe(2);
    expect(hint1.state.hintsUsed).toBe(1);

    // Next hint places a genuine solution edge
    const hint2 = applyFiligreeHint(hint1.state, board);
    expect(hint2.action).toBe('placed-wire');
    expect(hint2.edgeRef).not.toBeNull();
    const { orientation, r, c } = hint2.edgeRef!;
    const expectedSol = orientation === 'h' ? board.solutionH[r][c] : board.solutionV[r][c];
    expect(expectedSol).toBe(1);
    expect(hint2.state.hintsUsed).toBe(2);

    // Hydration preserves valid state cleanly
    const rehydrated = hydrateFiligreeState(board, hint2.state, 0);
    expect(rehydrated.hintsUsed).toBe(2);
  });
});

describe('Game #27 — BrassFiligreeView (DOM, Keyboard, Zero-Softlock Reset & Board Switcher)', () => {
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

  it('cycles edges via click/tool toggle, detects branch pin, supports keyboard with defaultPrevented guard, and renders zero <input>', () => {
    const board: BrassFiligreeData = { ...BRASS_FILIGREE_SEED_BOARDS[0], kind: 'brass-filigree' };
    let latestState: BrassFiligreeState | null = null;
    const onStateChange = vi.fn((next: BrassFiligreeState) => {
      latestState = next;
    });

    act(() => {
      root.render(
        React.createElement(BrassFiligreeView, {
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

    // Click edge h:0:1 three times -> wire -> cross -> empty
    const edgeEl = host.querySelector('[data-filigree-edge="h:0:1"]') as SVGGElement;
    expect(edgeEl).not.toBeNull();
    expect(edgeEl.getAttribute('data-edge-state')).toBe('empty');

    act(() => {
      edgeEl.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(edgeEl.getAttribute('data-edge-state')).toBe('wire');

    act(() => {
      edgeEl.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(edgeEl.getAttribute('data-edge-state')).toBe('cross');

    act(() => {
      edgeEl.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(edgeEl.getAttribute('data-edge-state')).toBe('empty');

    // Switch to Cross tool and click h:0:2 -> direct cross!
    const crossBtn = host.querySelector('[data-filigree-tool="cross"]') as HTMLButtonElement;
    act(() => {
      crossBtn.click();
    });
    const edge2 = host.querySelector('[data-filigree-edge="h:0:2"]') as SVGGElement;
    act(() => {
      edge2.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(edge2.getAttribute('data-edge-state')).toBe('cross');

    // Switch back to Brass Wire and build a 3-way branch at vertex (1,1)
    const lineBtn = host.querySelector('[data-filigree-tool="line"]') as HTMLButtonElement;
    act(() => {
      lineBtn.click();
    });
    for (const ek of ['h:1:0', 'h:1:1', 'v:1:1']) {
      const el = host.querySelector(`[data-filigree-edge="${ek}"]`) as SVGGElement;
      act(() => {
        el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      });
    }
    const pin11 = host.querySelector('[data-filigree-pin="1,1"]');
    expect(pin11?.getAttribute('data-pin-branch')).toBe('true');

    // Desktop keyboard: Space cycles focused edge; defaultPrevented event is strictly ignored
    const prevCalls = onStateChange.mock.calls.length;
    const prePrevented = new KeyboardEvent('keydown', { key: ' ', cancelable: true });
    prePrevented.preventDefault();
    act(() => {
      window.dispatchEvent(prePrevented);
    });
    expect(onStateChange.mock.calls.length).toBe(prevCalls);

    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', cancelable: true }));
    });
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'x', cancelable: true }));
    });
    expect(onStateChange.mock.calls.length).toBeGreaterThan(prevCalls);
    expect(latestState).not.toBeNull();
  });

  it('solves cleanly, switches Next Board (2/12) ->, and NEVER softlocks on handle.reset() or savedState: solved -> null', () => {
    const board: BrassFiligreeData = { ...BRASS_FILIGREE_SEED_BOARDS[0], kind: 'brass-filigree' };
    const solvedState = makeSolvedFiligreeState(board, 0);

    // Create a 1-edge-away state so clicking the final edge triggers onSolved live
    const almostSolved = setFiligreeEdge(solvedState, board, 'h', 0, 1, 0, false);
    const handleRef: { current: PuzzleEngineHandle | null } = { current: null };
    const capsRef: { current: PuzzleCapabilities | null } = { current: null };
    const onSolved = vi.fn();

    const renderWith = (saved: BrassFiligreeState | null, externalSolved: boolean) => {
      act(() => {
        root.render(
          React.createElement(BrassFiligreeView, {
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

    // Click final missing edge h:0:1 -> solves board!
    const finalEdge = host.querySelector('[data-filigree-edge="h:0:1"]') as SVGGElement;
    act(() => {
      finalEdge.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(onSolved).toHaveBeenCalledTimes(1);
    expect(capsRef.current?.canHint).toBe(false);

    // Test Zero-Softlock #1: handle.reset() from solved state
    act(() => {
      handleRef.current?.reset();
    });
    expect(capsRef.current?.canHint).toBe(true);
    expect(host.querySelector('[data-filigree-edge="h:0:1"]')?.getAttribute('data-edge-state')).toBe(
      'empty',
    );

    // Fresh mount hydrated directly from solvedState (with solved={true})
    act(() => {
      root.unmount();
    });
    root = createRoot(host);
    renderWith(solvedState, true);
    expect(capsRef.current?.canHint).toBe(false);

    // Next Board (2/8) -> button appears and switches to bf-02-brass-locket
    const nextBtn = host.querySelector('[data-filigree-next="true"]') as HTMLButtonElement;
    expect(nextBtn).not.toBeNull();
    expect(nextBtn.textContent).toContain('Next Board (2/12)');

    act(() => {
      nextBtn.click();
    });
    expect(host.querySelector('[data-puzzle-view="brass-filigree"]')?.getAttribute('data-board-id')).toBe(
      BRASS_FILIGREE_SEED_BOARDS[1].id,
    );

    // Test Zero-Softlock #2: External Shell Play Again (savedState: solved -> null while solved={true})
    act(() => {
      root.unmount();
    });
    root = createRoot(host);
    renderWith(solvedState, true);
    expect(capsRef.current?.canHint).toBe(false);
    renderWith(null, true);
    expect(capsRef.current?.canHint).toBe(true);
    expect(host.querySelector('[data-filigree-edge="h:0:1"]')?.getAttribute('data-edge-state')).toBe(
      'empty',
    );
    // Must remain interactive (zero softlock!)
    const freshEdge = host.querySelector('[data-filigree-edge="h:0:1"]') as SVGGElement;
    act(() => {
      freshEdge.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(freshEdge.getAttribute('data-edge-state')).toBe('wire');
  });
});
