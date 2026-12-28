import { describe, expect, it } from 'vitest';
import type { CodewordData } from '../../src/contracts';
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
});
