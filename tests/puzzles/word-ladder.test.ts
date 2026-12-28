import { describe, expect, it } from 'vitest';
import type { WordLadderData } from '../../src/contracts';
import {
  appendWordLadderChar,
  applyWordLadderHint,
  backspaceWordLadder,
  computeWordLadderProgressPercent,
  createInitialWordLadderState,
  findChangedLetterIndex,
  isWordLadderSolved,
  redoWordLadder,
  submitWordLadderRung,
  undoWordLadder,
} from '../../src/puzzles/word-ladder/engine';

const SAMPLE_LADDER: WordLadderData = {
  id: 'test-word-ladder',
  kind: 'word-ladder',
  title: 'Warming Up',
  subtitle: 'Turn COLD into WARM one letter at a time.',
  startWord: 'COLD',
  endWord: 'WARM',
  rungs: [
    { word: 'CORD', clue: 'Thick twisted string' },
    { word: 'CARD', clue: 'Greeting folded on thick stock' },
    { word: 'WARD', clue: 'Hospital wing or city district' },
    { word: 'WARM', clue: 'Cozy by the fire' },
  ],
  allowedWords: ['COLD', 'CORD', 'CARD', 'WARD', 'WARM', 'BOLD', 'GOLD'],
};

describe('Word Ladder Engine (1-Letter Step Mutation & Clue Validation)', () => {
  it('enforces exact 1-letter changes and highlights exact changed letter index', () => {
    expect(findChangedLetterIndex('COLD', 'CORD')).toBe(2);
    expect(findChangedLetterIndex('COLD', 'WARM')).toBeNull();

    let s = createInitialWordLadderState();
    // Changing 2 letters ('CARD' from 'COLD') rejects cleanly
    for (const ch of 'CARD') s = appendWordLadderChar(s, SAMPLE_LADDER, ch);
    expect(submitWordLadderRung(s, SAMPLE_LADDER).outcome.kind).toBe('not-one-letter-change');

    // Valid 1-letter word ('BOLD') that doesn't match clue rejects cleanly
    s = backspaceWordLadder(s, true);
    for (const ch of 'BOLD') s = appendWordLadderChar(s, SAMPLE_LADDER, ch);
    expect(submitWordLadderRung(s, SAMPLE_LADDER).outcome.kind).toBe('wrong-clue-word');

    // Exact match 'CORD' locks rung 0 and reports changedIndex === 2
    s = backspaceWordLadder(s, true);
    for (const ch of 'CORD') s = appendWordLadderChar(s, SAMPLE_LADDER, ch);
    const sub1 = submitWordLadderRung(s, SAMPLE_LADDER);
    expect(sub1.outcome).toEqual({
      kind: 'accepted',
      rungIndex: 0,
      changedIndex: 2,
      isNowSolved: false,
    });

    // Undo / Redo works cleanly
    const u = undoWordLadder(sub1.state);
    expect(u.solvedRungs).toEqual([]);
    const r = redoWordLadder(u);
    expect(r.solvedRungs).toEqual(['CORD']);
  });

  it('provides 2-step hints and completes ladder cleanly upon reaching 1 letter from endWord', () => {
    let s = createInitialWordLadderState();
    // Rung 0: 1st hint shows swapped letter #3 = 'R', 2nd hint fills 'CORD'
    const h1 = applyWordLadderHint(s, SAMPLE_LADDER);
    expect(h1.state.hintedPositions[2]).toBe('R');
    s = applyWordLadderHint(h1.state, SAMPLE_LADDER).state;
    expect(s.solvedRungs).toEqual(['CORD']);

    // Fill 'CARD' and 'WARD' (1 letter from locked 'WARM')
    for (const ch of 'CARD') s = appendWordLadderChar(s, SAMPLE_LADDER, ch);
    s = submitWordLadderRung(s, SAMPLE_LADDER).state;
    for (const ch of 'WARD') s = appendWordLadderChar(s, SAMPLE_LADDER, ch);
    const fin = submitWordLadderRung(s, SAMPLE_LADDER);

    expect(fin.outcome.kind).toBe('accepted');
    if (fin.outcome.kind === 'accepted') {
      expect(fin.outcome.isNowSolved).toBe(true);
    }
    expect(isWordLadderSolved(fin.state, SAMPLE_LADDER)).toBe(true);
    expect(computeWordLadderProgressPercent(fin.state, SAMPLE_LADDER)).toBe(100);
  });
});
