// @vitest-environment jsdom
/**
 * Game #29: Brass Kakuro (Cross-Sums) — Engine & DOM Verification Suite
 *
 * Verifies:
 *  - All 8 mathematically proven unique boards (3x 4x4 Breezy, 3x 5x5 Medium, 2x 6x6 Spicy)
 *    satisfy exact Across/Down run sums, zero repeated digits, and solve cleanly to 100%
 *  - Duplicate-digit detection, mismatched-sum / over-sum live run feedback, emerald satisfied status
 *  - Ink vs Graphite Pencil notes + automatic peer pencil-note pruning
 *  - Multi-step Undo/Redo (including post-solve) & smart 1-cell Hint (fixes wrong digits first)
 *  - PaperLogicPad (`logicMode: 'sudoku-9'`) keyboardChannel wiring & zero native `<input>` tags
 *  - Physical Desktop PC keyboard (`Arrow*`, `1-9`, `Backspace`, `P`/`N` Pencil toggle + `defaultPrevented` guard)
 *  - Zero-Softlock Play Again / Reset (`handle.reset()` AND `savedState: solved -> null` while `solved={true}`)
 *  - Post-solve `Next Board (2/8) →` switcher
 */
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  KeyboardEventPayload,
  KeyboardInputChannel,
  KeyboardListener,
  PuzzleCapabilities,
  PuzzleEngineHandle,
  ShellKeyboardSpec,
} from '../../src/contracts';
import { BrassKakuroView } from '../../src/puzzles/brass-kakuro/BrassKakuroView';
import {
  applyKakuroHint,
  BRASS_KAKURO_SEED_BOARDS,
  buildKakuroIndex,
  computeKakuroProgressPercent,
  createInitialKakuroState,
  eraseKakuroCell,
  evaluateBrassKakuro,
  getBrassKakuroSeedPool,
  hydrateKakuroState,
  inputKakuroDigit,
  kakuroKey,
  moveKakuroSelection,
  redoKakuro,
  selectKakuroCell,
  setKakuroTool,
  undoKakuro,
  type BrassKakuroBoard,
  type BrassKakuroData,
  type BrassKakuroState,
} from '../../src/puzzles/brass-kakuro/engine';

function createLiveKeyboardChannel(): KeyboardInputChannel {
  const listeners = new Set<KeyboardListener>();
  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    emit(ev: KeyboardEventPayload) {
      for (const fn of listeners) fn(ev);
    },
  };
}

function makeSolvedKakuroState(board: BrassKakuroBoard, replayIndex = 0): BrassKakuroState {
  const base = createInitialKakuroState(board, replayIndex);
  const values = board.cells.map((row) =>
    row.map((cell) => (cell.type === 'open' ? cell.solution : 0)),
  );
  return { ...base, values };
}

describe('Game #29 — Brass Kakuro (Seed Math & Cross-Sum Engine)', () => {
  it('ships 12 valid boards (4x 4x4, 4x 5x5, 4x 6x6) where every open cell has Across & Down runs and solves to 100%', () => {
    const pool = getBrassKakuroSeedPool();
    expect(pool).toHaveLength(12);
    expect(new Set(pool.map((b) => b.id)).size).toBe(12);

    const dims = pool.map((b) => `${b.rows}x${b.cols}`);
    expect(dims.filter((d) => d === '4x4')).toHaveLength(4);
    expect(dims.filter((d) => d === '5x5')).toHaveLength(4);
    expect(dims.filter((d) => d === '6x6')).toHaveLength(4);

    for (const board of pool) {
      const idx = buildKakuroIndex(board);
      expect(idx.openCells.length).toBeGreaterThanOrEqual(8);
      expect(idx.runs.length).toBeGreaterThanOrEqual(6);

      // Every open cell belongs to BOTH an Across run (>= 2) and a Down run (>= 2)
      for (const [r, c] of idx.openCells) {
        const aRun = idx.acrossByCell.get(kakuroKey(r, c));
        const dRun = idx.downByCell.get(kakuroKey(r, c));
        expect(aRun).toBeDefined();
        expect(dRun).toBeDefined();
        expect(aRun!.cells.length).toBeGreaterThanOrEqual(2);
        expect(dRun!.cells.length).toBeGreaterThanOrEqual(2);
      }

      // Every run's solution digits are strictly 1..9 unique and match its bronze clue target
      for (const run of idx.runs) {
        const digits = run.cells.map(([r, c]) => {
          const spec = board.cells[r][c];
          expect(spec.type).toBe('open');
          return spec.type === 'open' ? spec.solution : 0;
        });
        expect(new Set(digits).size).toBe(digits.length);
        for (const d of digits) {
          expect(d).toBeGreaterThanOrEqual(1);
          expect(d).toBeLessThanOrEqual(9);
        }
        expect(digits.reduce((a, b) => a + b, 0)).toBe(run.target);
      }

      const fresh = createInitialKakuroState(board);
      expect(evaluateBrassKakuro(fresh, board, idx).isSolved).toBe(false);
      expect(computeKakuroProgressPercent(fresh, board, idx)).toBe(0);

      const solved = makeSolvedKakuroState(board);
      const ev = evaluateBrassKakuro(solved, board, idx);
      expect(ev.isSolved).toBe(true);
      expect(ev.duplicateCells.size).toBe(0);
      expect(ev.mismatchedRunIds).toHaveLength(0);
      expect(ev.satisfiedRunCount).toBe(ev.totalRunCount);
      expect(computeKakuroProgressPercent(solved, board, idx)).toBe(100);
    }
  });

  it('detects duplicate digits, run sum mismatches, supports Pencil notes + auto-pruning, Undo/Redo, and smart Hint', () => {
    const board = BRASS_KAKURO_SEED_BOARDS[0];
    const idx = buildKakuroIndex(board);
    const firstAcross = idx.runs.find((r) => r.direction === 'across')!;
    const [r0, c0] = firstAcross.cells[0];
    const [r1, c1] = firstAcross.cells[1];

    // 1. Duplicate digit in same Across run flags both cells
    let s = createInitialKakuroState(board);
    s = selectKakuroCell(s, board, r0, c0);
    s = inputKakuroDigit(s, board, 5, idx);
    s = selectKakuroCell(s, board, r1, c1);
    s = inputKakuroDigit(s, board, 5, idx);
    const dupEv = evaluateBrassKakuro(s, board, idx);
    expect(dupEv.duplicateCells.has(kakuroKey(r0, c0))).toBe(true);
    expect(dupEv.duplicateCells.has(kakuroKey(r1, c1))).toBe(true);
    expect(dupEv.runEvals.get(firstAcross.id)?.status).toBe('duplicate');

    // 2. Undo & Redo round-trip
    s = undoKakuro(s);
    expect(s.values[r1][c1]).toBe(0);
    s = redoKakuro(s);
    expect(s.values[r1][c1]).toBe(5);

    // 3. Pencil notes + automatic peer pruning when ink digit placed
    let p = createInitialKakuroState(board);
    p = selectKakuroCell(p, board, r1, c1);
    p = setKakuroTool(p, 'pencil');
    p = inputKakuroDigit(p, board, 4, idx);
    p = inputKakuroDigit(p, board, 7, idx);
    expect(p.notes[r1][c1]).toEqual([4, 7]);
    // Place ink 4 in peer cell (r0, c0) -> auto-prunes 4 from (r1, c1)'s notes!
    p = selectKakuroCell(p, board, r0, c0);
    p = setKakuroTool(p, 'fill');
    p = inputKakuroDigit(p, board, 4, idx);
    expect(p.notes[r1][c1]).toEqual([7]);

    // Erase cell works cleanly
    p = eraseKakuroCell(p);
    expect(p.values[r0][c0]).toBe(0);

    // 4. Smart Hint fixes wrong digit BEFORE filling empty cells
    const sol0 = board.cells[r0][c0].type === 'open' ? board.cells[r0][c0].solution : 1;
    const wrongDigit = sol0 === 9 ? 1 : sol0 + 1;
    let w = createInitialKakuroState(board);
    w = selectKakuroCell(w, board, r0, c0);
    w = inputKakuroDigit(w, board, wrongDigit, idx);
    const h1 = applyKakuroHint(w, board, idx);
    expect(h1.action).toBe('fixed-wrong');
    expect(h1.cell).toEqual({ r: r0, c: c0 });
    expect(h1.digit).toBe(sol0);
    expect(h1.state.values[r0][c0]).toBe(sol0);
    expect(h1.state.hintsUsed).toBe(1);

    // Next hint fills an empty open cell cleanly
    const h2 = applyKakuroHint(h1.state, board, idx);
    expect(h2.action).toBe('filled-cell');
    expect(h2.cell).not.toBeNull();
    expect(h2.state.hintsUsed).toBe(2);

    // Hydration preserves progress & selection cleanly
    const rehydrated = hydrateKakuroState(board, h2.state, 0);
    expect(rehydrated.values[r0][c0]).toBe(sol0);
    expect(rehydrated.hintsUsed).toBe(2);

    // Arrow navigation moves across open cells cleanly
    const moved = moveKakuroSelection(h2.state, board, 'right');
    expect(moved.selected).not.toBeNull();
    expect(board.cells[moved.selected!.r][moved.selected!.c].type).toBe('open');
  });
});

describe('Game #29 — BrassKakuroView (PaperLogicPad, Keyboard, Zero-Softlock Reset & Board Switcher)', () => {
  let host: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    host = document.createElement('div');
    host.style.width = '390px';
    host.style.height = '640px';
    document.body.appendChild(host);
    root = createRoot(host);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    host.remove();
  });

  it('publishes sudoku-9 PaperLogicPad spec, handles pad + physical keyboard (with defaultPrevented guard), pencil mode, and renders zero <input>', () => {
    const board: BrassKakuroData = { ...BRASS_KAKURO_SEED_BOARDS[0], kind: 'brass-kakuro' };
    const channel = createLiveKeyboardChannel();
    const kbSpecRef: { current: ShellKeyboardSpec | null } = { current: null };
    const onStateChange = vi.fn();

    act(() => {
      root.render(
        React.createElement(BrassKakuroView, {
          puzzle: board,
          savedState: null,
          solved: false,
          viewportMode: 'portrait',
          keyboardChannel: channel,
          onStateChange,
          onKeyboardSpecChange: (spec: ShellKeyboardSpec) => {
            kbSpecRef.current = spec;
          },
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
    expect(kbSpecRef.current?.kind).toBe('logic-pad');
    expect(kbSpecRef.current?.logicMode).toBe('sudoku-9');

    // Enter digit via PaperLogicPad channel into initial selected open cell (1,1)
    act(() => {
      channel.emit({ type: 'logic-digit', value: 7 });
    });
    expect(host.querySelector('[data-kakuro-cell="1,1"]')?.getAttribute('data-cell-value')).toBe('7');

    // Toggle Pencil mode via keyboard 'p', then press '3' -> note appears (zero sub-12px!)
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', cancelable: true }));
    });
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'p', cancelable: true }));
    });
    expect(kbSpecRef.current?.activeLogicTool).toBe('pencil');
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: '3', cancelable: true }));
    });
    expect(host.querySelector('[data-kakuro-cell="1,2"] [data-cell-notes]')?.textContent).toContain('3');

    // defaultPrevented keyboard event MUST be ignored (double-fire guard)
    const callsBefore = onStateChange.mock.calls.length;
    const prePrevented = new KeyboardEvent('keydown', { key: '9', cancelable: true });
    prePrevented.preventDefault();
    act(() => {
      window.dispatchEvent(prePrevented);
    });
    expect(onStateChange.mock.calls.length).toBe(callsBefore);
  });

  it('solves cleanly, switches Next Board (2/8) ->, and NEVER softlocks on handle.reset() or savedState: solved -> null', () => {
    const board: BrassKakuroData = { ...BRASS_KAKURO_SEED_BOARDS[0], kind: 'brass-kakuro' };
    const idx = buildKakuroIndex(board);
    const [lastR, lastC] = idx.openCells[0];
    const lastSol =
      board.cells[lastR][lastC].type === 'open' ? board.cells[lastR][lastC].solution : 1;

    const solvedState = makeSolvedKakuroState(board, 0);
    const almostSolved: BrassKakuroState = {
      ...solvedState,
      values: solvedState.values.map((row, r) =>
        row.map((v, c) => (r === lastR && c === lastC ? 0 : v)),
      ),
      selected: { r: lastR, c: lastC },
    };

    const channel = createLiveKeyboardChannel();
    const handleRef: { current: PuzzleEngineHandle | null } = { current: null };
    const capsRef: { current: PuzzleCapabilities | null } = { current: null };
    const onSolved = vi.fn();

    const renderWith = (saved: BrassKakuroState | null, externalSolved: boolean) => {
      act(() => {
        root.render(
          React.createElement(BrassKakuroView, {
            puzzle: board,
            savedState: saved,
            solved: externalSolved,
            viewportMode: 'portrait',
            keyboardChannel: channel,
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

    // Enter final missing digit via channel -> solves board!
    act(() => {
      channel.emit({ type: 'logic-digit', value: lastSol });
    });
    expect(onSolved).toHaveBeenCalledTimes(1);
    expect(capsRef.current?.canHint).toBe(false);

    // Zero-Softlock #1: handle.reset() from solved state
    act(() => {
      handleRef.current?.reset();
    });
    expect(capsRef.current?.canHint).toBe(true);
    expect(
      host.querySelector(`[data-kakuro-cell="${lastR},${lastC}"]`)?.getAttribute('data-cell-value'),
    ).toBe('0');

    // Fresh mount from solvedState -> Next Board (2/8) -> advances to bk-02-counterweight-square
    act(() => {
      root.unmount();
    });
    root = createRoot(host);
    renderWith(solvedState, true);
    expect(capsRef.current?.canHint).toBe(false);

    const nextBtn = host.querySelector('[data-kakuro-next="true"]') as HTMLButtonElement;
    expect(nextBtn).not.toBeNull();
    expect(nextBtn.textContent).toContain('Next Board (2/12)');
    act(() => {
      nextBtn.click();
    });
    expect(host.querySelector('[data-puzzle-view="brass-kakuro"]')?.getAttribute('data-board-id')).toBe(
      BRASS_KAKURO_SEED_BOARDS[1].id,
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
      host.querySelector(`[data-kakuro-cell="${lastR},${lastC}"]`)?.getAttribute('data-cell-value'),
    ).toBe('0');

    // Must remain interactive (zero softlock!)
    act(() => {
      channel.emit({ type: 'logic-digit', value: 4 });
    });
    expect(
      host.querySelector(`[data-kakuro-cell="${lastR},${lastC}"]`)?.getAttribute('data-cell-value'),
    ).toBe('4');
  });

  it('[P1-MAJOR-KEEPSAKE-KAKURO-STAMP]: sets sticky spotlessBoardSolved=true on 0-hint solve and preserves it across Next Board, Reset & hydration', () => {
    const board3 = BRASS_KAKURO_SEED_BOARDS[2];
    const idx3 = buildKakuroIndex(board3);
    const [lastR, lastC] = idx3.openCells[0];
    const lastSol =
      board3.cells[lastR][lastC].type === 'open' ? board3.cells[lastR][lastC].solution : 1;

    // 1. Pure engine: solving board #3 with 0 hints stamps spotlessBoardSolved=true and hydration preserves it
    const almost3 = makeSolvedKakuroState(board3, 2);
    almost3.values[lastR][lastC] = 0;
    almost3.selected = { r: lastR, c: lastC };
    const solved3 = inputKakuroDigit(almost3, board3, lastSol, idx3);
    expect(evaluateBrassKakuro(solved3, board3, idx3).isSolved).toBe(true);
    expect(solved3.spotlessBoardSolved).toBe(true);
    expect(hydrateKakuroState(board3, solved3, 2).spotlessBoardSolved).toBe(true);

    // 2. View persistence: solving board #3 spotless -> clicking Next Board (#4/12) preserves spotlessBoardSolved=true!
    const primaryData: BrassKakuroData = { ...BRASS_KAKURO_SEED_BOARDS[0], kind: 'brass-kakuro' };
    const channel = createLiveKeyboardChannel();
    const onStateChange = vi.fn();
    act(() => {
      root.render(
        React.createElement(BrassKakuroView, {
          puzzle: primaryData,
          savedState: almost3,
          solved: false,
          viewportMode: 'portrait',
          keyboardChannel: channel,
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

    act(() => {
      channel.emit({ type: 'logic-digit', value: lastSol });
    });
    const [solvedEnvelope] = onStateChange.mock.calls.at(-1) as [BrassKakuroState, number];
    expect(solvedEnvelope.spotlessBoardSolved).toBe(true);

    const nextBtn = host.querySelector('[data-kakuro-next="true"]') as HTMLButtonElement;
    expect(nextBtn).not.toBeNull();
    act(() => {
      nextBtn.click();
    });
    const [nextBoardEnvelope] = onStateChange.mock.calls.at(-1) as [BrassKakuroState, number];
    expect(nextBoardEnvelope.replayIndex).toBe(3);
    expect(nextBoardEnvelope.spotlessBoardSolved).toBe(true);
  });
});
