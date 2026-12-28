// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import type { KeyboardInputChannel, PuzzleEngineHandle } from '../../src/contracts';
import { ClockworkBridgesView } from '../../src/puzzles/clockwork-bridges/ClockworkBridgesView';
import {
  applyClockworkDrag,
  applyClockworkHint,
  buildClockworkGraph,
  CLOCKWORK_BRIDGES_WIT,
  computeClockworkProgressPercent,
  createInitialClockworkState,
  cycleClockworkBridge,
  evaluateClockworkBridges,
  getClockworkBridgesSeedPool,
  makeCorridorKey,
  redoClockworkBridges,
  resolveCardinalDragDirection,
  undoClockworkBridges,
  type ClockworkBridgesData,
} from '../../src/puzzles/clockwork-bridges/engine';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const NOOP_CHANNEL: KeyboardInputChannel = {
  subscribe: () => () => undefined,
  emit: () => undefined,
};

const MINI_CROSS_BOARD: ClockworkBridgesData = {
  id: 'test-cb-cross',
  kind: 'clockwork-bridges',
  title: 'Mini Crossing Test',
  subtitle: '4-hub cross board',
  rows: 3,
  cols: 3,
  islands: [
    { id: 0, r: 0, c: 1, target: 1 }, // N
    { id: 1, r: 1, c: 0, target: 1 }, // W
    { id: 2, r: 1, c: 2, target: 1 }, // E
    { id: 3, r: 2, c: 1, target: 1 }, // S
  ],
  solutionBridges: [
    { from: 0, to: 3, count: 1 },
  ],
};

const DISCONNECTED_TEST_BOARD: ClockworkBridgesData = {
  id: 'test-cb-split',
  kind: 'clockwork-bridges',
  title: 'Disconnected Subcluster Guard',
  subtitle: 'Two 2=2 islands must not solve when disconnected',
  rows: 3,
  cols: 4,
  islands: [
    { id: 0, r: 0, c: 0, target: 2 },
    { id: 1, r: 0, c: 2, target: 2 },
    { id: 2, r: 2, c: 0, target: 2 },
    { id: 3, r: 2, c: 2, target: 2 },
  ],
  solutionBridges: [
    { from: 0, to: 1, count: 1 },
    { from: 0, to: 2, count: 1 },
    { from: 1, to: 3, count: 1 },
    { from: 2, to: 3, count: 1 },
  ],
};

describe('Game #21: Clockwork Bridges (Brass Hashiwokakero)', () => {
  it('verifies all solver-proven seeded Sprint 3 boards (cb-01..cb-08+) solve cleanly to 100% single component', () => {
    const pool = getClockworkBridgesSeedPool();
    expect(pool.length).toBeGreaterThanOrEqual(4);
    expect(pool.slice(0, 4).map((p) => p.id)).toEqual([
      'cb-01-escapement',
      'cb-02-pendulum',
      'cb-03-chronometer',
      'cb-04-tourbillon',
    ]);

    for (const board of pool) {
      const graph = buildClockworkGraph(board);
      const bridges: Record<string, 1 | 2> = {};
      for (const sb of board.solutionBridges) {
        const key = makeCorridorKey(sb.from, sb.to);
        expect(graph.corridorByKey.has(key)).toBe(true);
        bridges[key] = sb.count;
      }
      const state = { ...createInitialClockworkState(0), bridges };
      const ev = evaluateClockworkBridges(state, board, graph);
      expect(ev.allDegreesMatch).toBe(true);
      expect(ev.isSingleComponent).toBe(true);
      expect(ev.crossingKeys.size).toBe(0);
      expect(ev.isSolved).toBe(true);
      expect(computeClockworkProgressPercent(state, board, graph)).toBe(100);
    }
  });

  it('enforces strict ±25° cardinal drag snapping and rejects diagonal thumb slop', () => {
    expect(resolveCardinalDragDirection(5, 0, 12)).toBeNull(); // below magnetic threshold
    expect(resolveCardinalDragDirection(30, 0, 12)).toBe('E');
    expect(resolveCardinalDragDirection(30, 10, 12)).toBe('E'); // ~18.4° inside ±25° cone
    expect(resolveCardinalDragDirection(0, 30, 12)).toBe('S');
    expect(resolveCardinalDragDirection(0, -30, 12)).toBe('N');
    expect(resolveCardinalDragDirection(-30, 4, 12)).toBe('W');
    // 45° diagonal drags MUST return null so no wrong neighbor links accidentally!
    expect(resolveCardinalDragDirection(30, 30, 12)).toBeNull();
    expect(resolveCardinalDragDirection(-25, 25, 12)).toBeNull();
  });

  it('cycles 0 -> 1 -> 2 -> 0 struts and rejects perpendicular bridge crossings cleanly', () => {
    const graph = buildClockworkGraph(MINI_CROSS_BOARD);
    let s = createInitialClockworkState();

    // Place vertical bridge 0-3 (count=1)
    const vKey = makeCorridorKey(0, 3);
    const hKey = makeCorridorKey(1, 2);

    const step1 = applyClockworkDrag(s, MINI_CROSS_BOARD, 0, 'S', graph);
    expect(step1.outcome).toEqual({ kind: 'updated', corridorKey: vKey, nextCount: 1 });
    s = step1.state;

    // Attempting horizontal bridge 1-2 MUST be rejected as blocked-crossing without mutating state!
    const blocked = cycleClockworkBridge(s, MINI_CROSS_BOARD, hKey, graph);
    expect(blocked.outcome).toEqual({
      kind: 'blocked-crossing',
      corridorKey: hKey,
      blockingKeys: [vKey],
    });
    expect(blocked.state.bridges).toEqual(s.bridges);

    // Cycle vertical bridge 1 -> 2 -> 0
    const step2 = cycleClockworkBridge(s, MINI_CROSS_BOARD, vKey, graph);
    expect(step2.outcome).toEqual({ kind: 'updated', corridorKey: vKey, nextCount: 2 });
    const step3 = cycleClockworkBridge(step2.state, MINI_CROSS_BOARD, vKey, graph);
    expect(step3.outcome).toEqual({ kind: 'updated', corridorKey: vKey, nextCount: 0 });
    expect(step3.state.bridges[vKey]).toBeUndefined();

    // Now horizontal 1-2 is clear to place!
    const nowClear = cycleClockworkBridge(step3.state, MINI_CROSS_BOARD, hKey, graph);
    expect(nowClear.outcome).toEqual({ kind: 'updated', corridorKey: hKey, nextCount: 1 });
  });

  it('flags disconnected sub-clusters when every spoke matches yet components remain split', () => {
    let s = createInitialClockworkState();
    // Connect 0=1 (double) and 2=3 (double): all 4 targets (2) satisfied, yet 2 separate components!
    s = cycleClockworkBridge(s, DISCONNECTED_TEST_BOARD, makeCorridorKey(0, 1)).state;
    s = cycleClockworkBridge(s, DISCONNECTED_TEST_BOARD, makeCorridorKey(0, 1)).state;
    s = cycleClockworkBridge(s, DISCONNECTED_TEST_BOARD, makeCorridorKey(2, 3)).state;
    s = cycleClockworkBridge(s, DISCONNECTED_TEST_BOARD, makeCorridorKey(2, 3)).state;

    const ev = evaluateClockworkBridges(s, DISCONNECTED_TEST_BOARD);
    expect(ev.allDegreesMatch).toBe(true);
    expect(ev.isSingleComponent).toBe(false);
    expect(ev.isDisconnectedWarning).toBe(true);
    expect(ev.isSolved).toBe(false);
    expect(ev.components).toHaveLength(2);
    expect(ev.isolatedSubclusterIds.size).toBe(2);
  });

  it('supports non-spoiler single-step hints and full multi-step post-solve Undo/Redo', () => {
    const [board] = getClockworkBridgesSeedPool();
    let s = createInitialClockworkState();

    // Hint adds exactly ONE forced strut (never spoils the entire puzzle!)
    const h1 = applyClockworkHint(s, board);
    expect(h1.action).toBe('added');
    expect(Object.keys(h1.state.bridges)).toHaveLength(1);
    expect(h1.state.hintsUsed).toBe(1);

    // Solve the board via undo-tracked move and verify post-solve Undo & Redo!
    const almostSolved: Record<string, 1 | 2> = {};
    for (let i = 0; i < board.solutionBridges.length - 1; i++) {
      const sb = board.solutionBridges[i];
      almostSolved[makeCorridorKey(sb.from, sb.to)] = sb.count;
    }
    const last = board.solutionBridges[board.solutionBridges.length - 1];
    const lastKey = makeCorridorKey(last.from, last.to);

    let solvedState = { ...createInitialClockworkState(), bridges: almostSolved };
    for (let k = 0; k < last.count; k++) {
      solvedState = cycleClockworkBridge(solvedState, board, lastKey).state;
    }
    expect(evaluateClockworkBridges(solvedState, board).isSolved).toBe(true);

    // Post-solve Undo steps back cleanly; Redo restores solved state cleanly!
    const undone = undoClockworkBridges(solvedState);
    expect(evaluateClockworkBridges(undone, board).isSolved).toBe(false);
    const redone = redoClockworkBridges(undone);
    expect(evaluateClockworkBridges(redone, board).isSolved).toBe(true);
  });

  it('ClockworkBridgesView renders walnut-brass bezel, zero <input>, tap-corridor cycling, crossing alert, and post-solve Undo/Redo', () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);
    const onKeyboardSpecChange = vi.fn();
    const onSolved = vi.fn();
    let handle: PuzzleEngineHandle | null = null;

    act(() => {
      root.render(
        React.createElement(ClockworkBridgesView, {
          puzzle: DISCONNECTED_TEST_BOARD,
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

    // Click the 4 solution corridors to solve DISCONNECTED_TEST_BOARD in a single 4-gear cycle!
    for (const key of ['0-1', '0-2', '1-3', '2-3']) {
      const hitLine = container.querySelector<SVGLineElement>(`[data-corridor="${key}"] line`);
      expect(hitLine).not.toBeNull();
      act(() => {
        hitLine!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      });
    }

    expect(onSolved).toHaveBeenCalledTimes(1);
    expect(container.querySelector('[data-clockwork-next="true"]')).not.toBeNull();

    // Post-solve Undo & Redo via Shell handle!
    act(() => {
      handle!.undo();
    });
    expect(container.querySelector('[data-corridor="2-3"]')?.getAttribute('data-bridge-count')).toBe('0');
    act(() => {
      handle!.redo();
    });
    expect(container.querySelector('[data-corridor="2-3"]')?.getAttribute('data-bridge-count')).toBe('1');

    // Verify crossing rejection alert on MINI_CROSS_BOARD
    act(() => {
      root.render(
        React.createElement(ClockworkBridgesView, {
          key: 'cross',
          puzzle: MINI_CROSS_BOARD,
          savedState: null,
          solved: false,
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
    const vertLine = container.querySelector<SVGLineElement>('[data-corridor="0-3"] line');
    const horizLine = container.querySelector<SVGLineElement>('[data-corridor="1-2"] line');
    act(() => {
      vertLine!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    act(() => {
      horizLine!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(container.querySelector('[data-clockwork-notice="true"]')?.textContent).toBe(
      CLOCKWORK_BRIDGES_WIT.crossingWarnQuip,
    );

    act(() => root.unmount());
    container.remove();
  });
});
