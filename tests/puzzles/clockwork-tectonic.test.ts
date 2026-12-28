// @vitest-environment jsdom
/**
 * Game #33: Clockwork Tectonic (Classic Suguru / Tectonic) — Engine & DOM Verification Suite
 *
 * Verifies:
 *  - All 12 solver-proven unique boards (4x 5x5 Breezy, 4x 6x6 Medium, 4x 7x7 Spicy)
 *    have orthogonally connected 1..5 chambers, valid 1..K solution per chamber,
 *    zero 8-way touching equal digits, proper non-adjacent chamber coloring, and solve to 100%
 *  - Chamber duplicate & 8-way diagonal neighbor duplicate detection
 *  - Chamber range enforcement (digit <= K), locked given immutability
 *  - Pencil notes + automatic chamber & 8-way neighbor pruning, Undo/Redo, smart 1-cell Hint
 *  - PaperLogicPad spec (`logicMode: 'sudoku-6'`, exact `maxDigit: 5` -> zero dead '6' key!)
 *  - Physical Desktop PC keyboard (`Arrow*`, `1..5`, `Backspace`, `P`/`N` + `defaultPrevented` guard)
 *  - Zero-Softlock Play Again / Reset (`handle.reset()` AND `savedState: solved -> null` while `solved={true}`)
 *  - Post-solve `Next Board (2/12) →` switcher, zero `<input>`, zero OS emoji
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
import { ClockworkTectonicView } from '../../src/puzzles/clockwork-tectonic/ClockworkTectonicView';
import {
  applyTectonicHint,
  buildTectonicIndex,
  CLOCKWORK_TECTONIC_SEED_BOARDS,
  computeTectonicProgressPercent,
  createInitialTectonicState,
  eraseTectonicCell,
  evaluateClockworkTectonic,
  getClockworkTectonicSeedPool,
  hydrateTectonicState,
  inputTectonicDigit,
  moveTectonicSelection,
  redoTectonic,
  selectTectonicCell,
  setTectonicTool,
  tectonicKey,
  undoTectonic,
  type ClockworkTectonicBoard,
  type ClockworkTectonicData,
  type ClockworkTectonicState,
} from '../../src/puzzles/clockwork-tectonic/engine';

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

function makeSolvedTectonicState(
  board: ClockworkTectonicBoard,
  replayIndex = 0,
): ClockworkTectonicState {
  const base = createInitialTectonicState(board, replayIndex);
  return { ...base, values: board.solution.map((r) => [...r]) };
}

describe('Game #33 — Clockwork Tectonic (Suguru Math, Proper Coloring & Engine)', () => {
  it('ships 12 unique boards (4x 5x5, 4x 6x6, 4x 7x7) with connected 1..5 chambers, proper graph-coloring, and 100% solve', () => {
    const pool = getClockworkTectonicSeedPool();
    expect(pool).toHaveLength(12);
    expect(new Set(pool.map((b) => b.id)).size).toBe(12);

    const dims = pool.map((b) => `${b.rows}x${b.cols}`);
    expect(dims.filter((d) => d === '5x5')).toHaveLength(4);
    expect(dims.filter((d) => d === '6x6')).toHaveLength(4);
    expect(dims.filter((d) => d === '7x7')).toHaveLength(4);

    for (const board of pool) {
      expect(board.maxRegionSize).toBe(5);
      const idx = buildTectonicIndex(board);
      expect(idx.chamberCount).toBeGreaterThanOrEqual(5);

      // Every chamber is size 1..5, orthogonally connected, and holds 1..K in solution
      for (let gid = 0; gid < idx.chamberCount; gid++) {
        const cells = idx.chamberCells[gid];
        expect(cells.length).toBeGreaterThanOrEqual(1);
        expect(cells.length).toBeLessThanOrEqual(5);

        const solDigits = cells.map(([r, c]) => board.solution[r][c]).sort((a, b) => a - b);
        expect(solDigits).toEqual(Array.from({ length: cells.length }, (_, i) => i + 1));

        // Connectivity BFS
        const set = new Set(cells.map(([r, c]) => tectonicKey(r, c)));
        const vis = new Set<string>([tectonicKey(cells[0][0], cells[0][1])]);
        const q = [cells[0]];
        while (q.length > 0) {
          const [cr, cc] = q.shift()!;
          for (const [dr, dc] of [
            [-1, 0],
            [1, 0],
            [0, -1],
            [0, 1],
          ]) {
            const nk = tectonicKey(cr + dr, cc + dc);
            if (set.has(nk) && !vis.has(nk)) {
              vis.add(nk);
              q.push([cr + dr, cc + dc]);
            }
          }
        }
        expect(vis.size).toBe(cells.length);
      }

      // Proper graph coloring: NO two orthogonally adjacent chambers share the same swatch index!
      for (let r = 0; r < board.rows; r++) {
        for (let c = 0; c < board.cols; c++) {
          const g1 = board.regions[r][c];
          if (r + 1 < board.rows) {
            const g2 = board.regions[r + 1][c];
            if (g1 !== g2) {
              expect(idx.chamberColorIndex[g1]).not.toBe(idx.chamberColorIndex[g2]);
            }
          }
          if (c + 1 < board.cols) {
            const g2 = board.regions[r][c + 1];
            if (g1 !== g2) {
              expect(idx.chamberColorIndex[g1]).not.toBe(idx.chamberColorIndex[g2]);
            }
          }
        }
      }

      // Fresh board unsolved; exact solution solves cleanly to 100%
      const fresh = createInitialTectonicState(board);
      expect(evaluateClockworkTectonic(fresh, board, idx).isSolved).toBe(false);
      expect(computeTectonicProgressPercent(fresh, board, idx)).toBe(0);

      const solved = makeSolvedTectonicState(board);
      const ev = evaluateClockworkTectonic(solved, board, idx);
      expect(ev.isSolved).toBe(true);
      expect(ev.conflictCells.size).toBe(0);
      expect(ev.satisfiedChamberCount).toBe(idx.chamberCount);
      expect(computeTectonicProgressPercent(solved, board, idx)).toBe(100);
    }
  });

  it('detects chamber duplicates & 8-way diagonal twins, protects locked givens, auto-prunes pencil notes, Undo/Redo, and Hint', () => {
    const board = CLOCKWORK_TECTONIC_SEED_BOARDS[0];
    const idx = buildTectonicIndex(board);

    // Find a chamber with >= 2 open cells
    let openA: readonly [number, number] | null = null;
    let openB: readonly [number, number] | null = null;
    for (let gid = 0; gid < idx.chamberCount; gid++) {
      const opens = idx.chamberCells[gid].filter(([r, c]) => board.givens[r][c] === 0);
      if (opens.length >= 2) {
        openA = opens[0];
        openB = opens[1];
        break;
      }
    }
    expect(openA).not.toBeNull();
    expect(openB).not.toBeNull();

    // 1. Chamber duplicate detection
    let s = createInitialTectonicState(board);
    s = selectTectonicCell(s, board, openA![0], openA![1]);
    s = inputTectonicDigit(s, board, 1, idx);
    s = selectTectonicCell(s, board, openB![0], openB![1]);
    s = inputTectonicDigit(s, board, 1, idx);
    const dupEv = evaluateClockworkTectonic(s, board, idx);
    expect(dupEv.chamberConflictCells.has(tectonicKey(openA![0], openA![1]))).toBe(true);
    expect(dupEv.chamberConflictCells.has(tectonicKey(openB![0], openB![1]))).toBe(true);

    // Undo / Redo round-trip
    s = undoTectonic(s);
    expect(s.values[openB![0]][openB![1]]).toBe(0);
    s = redoTectonic(s);
    expect(s.values[openB![0]][openB![1]]).toBe(1);

    // 2. 8-way diagonal neighbor duplicate detection across distinct chambers
    let diagA: [number, number] | null = null;
    let diagB: [number, number] | null = null;
    findDiag: for (let r = 0; r < board.rows - 1; r++) {
      for (let c = 0; c < board.cols - 1; c++) {
        if (
          board.givens[r][c] === 0 &&
          board.givens[r + 1][c + 1] === 0 &&
          board.regions[r][c] !== board.regions[r + 1][c + 1]
        ) {
          diagA = [r, c];
          diagB = [r + 1, c + 1];
          break findDiag;
        }
      }
    }
    expect(diagA).not.toBeNull();
    let dState = createInitialTectonicState(board);
    dState = selectTectonicCell(dState, board, diagA![0], diagA![1]);
    dState = inputTectonicDigit(dState, board, 1, idx);
    dState = selectTectonicCell(dState, board, diagB![0], diagB![1]);
    dState = inputTectonicDigit(dState, board, 1, idx);
    const diagEv = evaluateClockworkTectonic(dState, board, idx);
    expect(diagEv.neighborConflictCells.has(tectonicKey(diagA![0], diagA![1]))).toBe(true);
    expect(diagEv.neighborConflictCells.has(tectonicKey(diagB![0], diagB![1]))).toBe(true);

    // 3. Pencil notes + automatic 8-way neighbor pruning when ink digit placed!
    let p = createInitialTectonicState(board);
    p = selectTectonicCell(p, board, diagB![0], diagB![1]);
    p = setTectonicTool(p, 'pencil');
    p = inputTectonicDigit(p, board, 1, idx);
    p = inputTectonicDigit(p, board, 2, idx);
    expect(p.notes[diagB![0]][diagB![1]]).toContain(1);
    p = selectTectonicCell(p, board, diagA![0], diagA![1]);
    p = setTectonicTool(p, 'fill');
    p = inputTectonicDigit(p, board, 1, idx);
    expect(p.notes[diagB![0]][diagB![1]]).not.toContain(1);

    // Erase works on open cell, ignores locked given cell!
    p = eraseTectonicCell(p, board);
    expect(p.values[diagA![0]][diagA![1]]).toBe(0);
    let givenCell: [number, number] = [0, 0];
    findGiven: for (let r = 0; r < board.rows; r++) {
      for (let c = 0; c < board.cols; c++) {
        if (board.givens[r][c] > 0) {
          givenCell = [r, c];
          break findGiven;
        }
      }
    }
    const lockedSel = selectTectonicCell(p, board, givenCell[0], givenCell[1]);
    expect(eraseTectonicCell(lockedSel, board)).toBe(lockedSel);

    // 4. Smart Hint fixes wrong cell before filling empty cell
    const solA = board.solution[openA![0]][openA![1]];
    const chamberK = idx.chamberSizes[board.regions[openA![0]][openA![1]]];
    const wrongA = solA === chamberK ? 1 : solA + 1;
    let bad = createInitialTectonicState(board);
    bad = selectTectonicCell(bad, board, openA![0], openA![1]);
    bad = inputTectonicDigit(bad, board, wrongA, idx);
    const h1 = applyTectonicHint(bad, board, idx);
    expect(h1.action).toBe('fixed-wrong');
    expect(h1.digit).toBe(solA);
    expect(h1.state.values[openA![0]][openA![1]]).toBe(solA);
    expect(h1.state.hintsUsed).toBe(1);

    const h2 = applyTectonicHint(h1.state, board, idx);
    expect(h2.action).toBe('placed-digit');
    expect(h2.state.hintsUsed).toBe(2);

    const rehydrated = hydrateTectonicState(board, h2.state, 0);
    expect(rehydrated.values[openA![0]][openA![1]]).toBe(solA);
    const moved = moveTectonicSelection(rehydrated, board, 'right');
    expect(moved.selected).toEqual({
      r: rehydrated.selected.r,
      c: (rehydrated.selected.c + 1) % board.cols,
    });
  });
});

describe('Game #33 — ClockworkTectonicView (maxDigit=5 PaperLogicPad, Keyboard, Zero-Softlock Reset)', () => {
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

  it('publishes sudoku-6 PaperLogicPad with maxDigit=5, handles pad + keyboard (defaultPrevented safe), zero <input> or OS emoji', () => {
    const board: ClockworkTectonicData = {
      ...CLOCKWORK_TECTONIC_SEED_BOARDS[0],
      kind: 'clockwork-tectonic',
    };
    const channel = createLiveKeyboardChannel();
    const kbSpecRef: { current: ShellKeyboardSpec | null } = { current: null };
    const stripRef: { current: { label: string; text: string; counter?: string } | null } = {
      current: null,
    };
    const onStateChange = vi.fn();

    act(() => {
      root.render(
        React.createElement(ClockworkTectonicView, {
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
          onContextStripChange: (strip) => {
            stripRef.current = strip;
          },
          onPlayFoley: vi.fn(),
          onSolved: vi.fn(),
          registerHandle: vi.fn(),
        }),
      );
    });

    expect(host.querySelectorAll('input')).toHaveLength(0);
    expect(host.querySelector('[data-bezel="walnut-brass"]')).not.toBeNull();
    expect(kbSpecRef.current?.kind).toBe('logic-pad');
    expect(kbSpecRef.current?.logicMode).toBe('sudoku-6');
    expect(kbSpecRef.current?.maxDigit).toBe(5);
    // [P1-MAJOR-A2P07-HEADER-RANGE]: Header range derives dynamically from board max chamber size (1-5),
    // never from the initially selected 4-cell chamber!
    expect(stripRef.current?.label).toBe('CHAMBER 1–5 · #1/12');
    expect(stripRef.current?.text).toContain('This chamber: 1–4');
    expect(/[\u{1F300}-\u{1FAFF}\u{26FA}\u{2B50}]/u.test(host.textContent ?? '')).toBe(false);

    // Place digit 1 via PaperLogicPad into initial selected open cell
    const firstOpen = createInitialTectonicState(board).selected;
    act(() => {
      channel.emit({ type: 'logic-digit', value: 1 });
    });
    expect(
      host
        .querySelector(`[data-tectonic-cell="${firstOpen.r},${firstOpen.c}"]`)
        ?.getAttribute('data-cell-value'),
    ).toBe('1');

    // Toggle Pencil mode via keyboard 'p', press '2' -> note appears
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'p', cancelable: true }));
    });
    expect(kbSpecRef.current?.activeLogicTool).toBe('pencil');
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: '2', cancelable: true }));
    });
    expect(
      host.querySelector(`[data-tectonic-cell="${firstOpen.r},${firstOpen.c}"] [data-cell-notes]`)
        ?.textContent,
    ).toContain('2');

    // defaultPrevented event MUST be ignored (double-fire guard)
    const prevCalls = onStateChange.mock.calls.length;
    const prePrevented = new KeyboardEvent('keydown', { key: '1', cancelable: true });
    prePrevented.preventDefault();
    act(() => {
      window.dispatchEvent(prePrevented);
    });
    expect(onStateChange.mock.calls.length).toBe(prevCalls);
  });

  it('solves cleanly, switches Next Board (2/12) ->, and NEVER softlocks on handle.reset() or savedState: solved -> null', () => {
    const board: ClockworkTectonicData = {
      ...CLOCKWORK_TECTONIC_SEED_BOARDS[0],
      kind: 'clockwork-tectonic',
    };
    const openCell = createInitialTectonicState(board).selected;
    const solvedState = makeSolvedTectonicState(board, 0);
    const almostSolved: ClockworkTectonicState = {
      ...solvedState,
      values: solvedState.values.map((row, r) =>
        row.map((v, c) => (r === openCell.r && c === openCell.c ? 0 : v)),
      ),
      selected: openCell,
    };

    const channel = createLiveKeyboardChannel();
    const handleRef: { current: PuzzleEngineHandle | null } = { current: null };
    const capsRef: { current: PuzzleCapabilities | null } = { current: null };
    const onSolved = vi.fn();

    const renderWith = (saved: ClockworkTectonicState | null, externalSolved: boolean) => {
      act(() => {
        root.render(
          React.createElement(ClockworkTectonicView, {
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

    // Enter final missing digit -> solves board!
    act(() => {
      channel.emit({ type: 'logic-digit', value: board.solution[openCell.r][openCell.c] });
    });
    expect(onSolved).toHaveBeenCalledTimes(1);
    expect(capsRef.current?.canHint).toBe(false);

    // Zero-Softlock #1: handle.reset() from solved state
    act(() => {
      handleRef.current?.reset();
    });
    expect(capsRef.current?.canHint).toBe(true);
    expect(
      host
        .querySelector(`[data-tectonic-cell="${openCell.r},${openCell.c}"]`)
        ?.getAttribute('data-cell-value'),
    ).toBe('0');

    // Fresh mount hydrated from solvedState -> Next Board (2/12) -> advances to ct-02-quartz-seams
    act(() => {
      root.unmount();
    });
    root = createRoot(host);
    renderWith(solvedState, true);
    const nextBtn = host.querySelector('[data-tectonic-next="true"]') as HTMLButtonElement;
    expect(nextBtn).not.toBeNull();
    expect(nextBtn.textContent).toContain('Next Board (2/12)');
    act(() => {
      nextBtn.click();
    });
    expect(
      host.querySelector('[data-puzzle-view="clockwork-tectonic"]')?.getAttribute('data-board-id'),
    ).toBe(CLOCKWORK_TECTONIC_SEED_BOARDS[1].id);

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
      host
        .querySelector(`[data-tectonic-cell="${openCell.r},${openCell.c}"]`)
        ?.getAttribute('data-cell-value'),
    ).toBe('0');

    // Must remain interactive (zero softlock!)
    act(() => {
      channel.emit({ type: 'logic-digit', value: 1 });
    });
    expect(
      host
        .querySelector(`[data-tectonic-cell="${openCell.r},${openCell.c}"]`)
        ?.getAttribute('data-cell-value'),
    ).toBe('1');
  });
});
