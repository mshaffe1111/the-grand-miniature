// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import type { CodewordData, KeyboardInputChannel } from '../../src/contracts';
import { CodewordView } from '../../src/puzzles/codeword/CodewordView';
import {
  applyCodewordHint,
  assignCodewordLetter,
  clearActiveCodewordCode,
  computeCodewordKeyboardStates,
  computeCodewordProgressPercent,
  createInitialCodewordState,
  findDuplicateCodewordLetters,
  getCodeGrid,
  isCodewordSolved,
  redoCodeword,
  selectCodewordCell,
  undoCodeword,
} from '../../src/puzzles/codeword/engine';

const SAMPLE_CODEWORD: CodewordData = {
  id: 'test-codeword',
  kind: 'codeword',
  title: 'Press Cipher',
  subtitle: 'Crack every code number 1-26.',
  rows: 3,
  cols: 3,
  solutionGrid: ['CAT', 'A#A', 'TAT'],
  letterToCode: { C: 4, A: 11, T: 19 },
  starterLetters: ['C'],
  flavorNote: 'Clueless crossword decoded!',
};

describe('Codeword Engine (20/20 Master Roster Finale)', () => {
  it('maps solution letters to code numbers, locks starters, and fills all sibling cells simultaneously', () => {
    const grid = getCodeGrid(SAMPLE_CODEWORD);
    expect(grid[0]).toEqual([4, 11, 19]);
    expect(grid[1][1]).toBeNull();

    let s = createInitialCodewordState(SAMPLE_CODEWORD);
    expect(s.assignments[4]).toBe('C');
    expect(s.lockedCodes).toContain(4);
    expect(s.activeCode).toBe(11);

    // Assigning 'A' to code 11 fills all 4 occurrences of code 11 simultaneously and advances to code 19!
    s = assignCodewordLetter(s, SAMPLE_CODEWORD, 'A');
    expect(s.assignments[11]).toBe('A');
    expect(s.activeCode).toBe(19);

    // Assigning duplicate 'A' to code 19 flags 'A' in duplicate conflicts cleanly
    s = assignCodewordLetter(s, SAMPLE_CODEWORD, 'A');
    expect(findDuplicateCodewordLetters(s.assignments).has('A')).toBe(true);
    expect(computeCodewordKeyboardStates(s)['A']).toBe('present');

    // Undo / Redo & Clear active
    const u = undoCodeword(s);
    expect(u.assignments[19]).toBeUndefined();
    const r = redoCodeword(u);
    expect(r.assignments[19]).toBe('A');
    const selected = selectCodewordCell(r, SAMPLE_CODEWORD, 0, 2); // code 19
    const cleared = clearActiveCodewordCode(selected, SAMPLE_CODEWORD);
    expect(cleared.assignments[19]).toBeUndefined();
  });

  it('locks one uncracked number via hint and detects full solve cleanly', () => {
    let s = createInitialCodewordState(SAMPLE_CODEWORD);
    const h1 = applyCodewordHint(s, SAMPLE_CODEWORD);
    expect(h1.revealedCode).toBe(11);
    expect(h1.revealedLetter).toBe('A');
    expect(h1.state.lockedCodes).toContain(11);

    const h2 = applyCodewordHint(h1.state, SAMPLE_CODEWORD);
    expect(h2.revealedCode).toBe(19);
    expect(h2.revealedLetter).toBe('T');
    expect(isCodewordSolved(h2.state, SAMPLE_CODEWORD)).toBe(true);
    expect(computeCodewordProgressPercent(h2.state, SAMPLE_CODEWORD)).toBe(100);
  });

  it('[P0-VETO4-360-CODEWORD] compacts 7x7 cells (33px) & legend chips (34px) on portrait-tight and reports exact 1-N code range', () => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    const NOOP_CHANNEL: KeyboardInputChannel = {
      subscribe: () => () => undefined,
      emit: () => undefined,
    };
    const SEVENTEEN_CODE_7X7: CodewordData = {
      id: 'test-codeword-17',
      kind: 'codeword',
      title: 'Seaport 7x7',
      subtitle: 'Decode 17 letters.',
      rows: 7,
      cols: 7,
      solutionGrid: [
        'ABC#DEF',
        'GHI#JKL',
        'MNOPQAB',
        '##CDE##',
        'FGHIJKL',
        'MNO#PQA',
        'BCD#EFG',
      ],
      letterToCode: {
        A: 1, B: 2, C: 3, D: 4, E: 5, F: 6, G: 7, H: 8, I: 9,
        J: 10, K: 11, L: 12, M: 13, N: 14, O: 15, P: 16, Q: 17,
      },
      starterLetters: ['A', 'E'],
      flavorNote: 'Seventeen codes cracked!',
    };

    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);
    const onContextStripChange = vi.fn();

    const renderView = (viewportMode: 'portrait-tight' | 'portrait') => {
      act(() => {
        root.render(
          React.createElement(CodewordView, {
            puzzle: SEVENTEEN_CODE_7X7,
            savedState: null,
            solved: false,
            viewportMode,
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
    };

    renderView('portrait-tight');
    const lastStrip = onContextStripChange.mock.calls.at(-1)?.[0];
    expect(lastStrip?.text).toBe('Each number 1–17 stands for one unique letter.');
    expect(lastStrip?.text).not.toContain('1–26');

    const tightCell = container.querySelector<HTMLButtonElement>('[role="gridcell"]')!;
    expect(tightCell.style.width).toBe('33px');
    expect(tightCell.style.height).toBe('33px');
    expect(tightCell.style.alignItems).toBe('flex-end');
    const codeBadge = tightCell.querySelector<HTMLSpanElement>('span')!;
    expect(parseFloat(codeBadge.style.top)).toBeGreaterThanOrEqual(2);
    expect(parseFloat(codeBadge.style.left)).toBeGreaterThanOrEqual(3);

    const tightLegendBtn = container.querySelector<HTMLButtonElement>('[aria-label="Cipher number legend"] button')!;
    expect(tightLegendBtn.style.minHeight).toBe('34px');

    // Standard portrait (390x844) retains full 45px cells and 44px legend chips
    renderView('portrait');
    expect(container.querySelector<HTMLButtonElement>('[role="gridcell"]')!.style.width).toBe('45px');
    expect(
      container.querySelector<HTMLButtonElement>('[aria-label="Cipher number legend"] button')!.style.minHeight,
    ).toBe('44px');

    act(() => root.unmount());
    container.remove();
  });
});
