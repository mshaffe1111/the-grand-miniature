// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import type { KeyboardInputChannel, WordLadderData } from '../../src/contracts';
import { WordLadderView } from '../../src/puzzles/word-ladder/WordLadderView';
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

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const NOOP_CHANNEL: KeyboardInputChannel = {
  subscribe: () => () => undefined,
  emit: () => undefined,
};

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

  it('[P1-MAJOR-V2P09] scales 4×5 Word Ladder tiles generously on 390×844 portrait without overflowing 360×660 or 844×390', () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    const renderMode = (viewportMode: 'portrait' | 'portrait-tight' | 'landscape' | 'desktop') => {
      act(() => {
        root.render(
          React.createElement(WordLadderView, {
            puzzle: SAMPLE_LADDER,
            savedState: null,
            solved: false,
            viewportMode,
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
    };

    // Portrait (390x844): generous scaled-up 62px tall tiles filling empty vertical space
    renderMode('portrait');
    const portraitTile = container.querySelector<HTMLElement>('[data-word-ladder-tile="true"]')!;
    expect(parseInt(portraitTile.style.height, 10)).toBeGreaterThanOrEqual(60);
    expect(parseInt(portraitTile.style.width, 10)).toBeGreaterThanOrEqual(62);
    expect(parseInt(portraitTile.style.fontSize, 10)).toBeGreaterThanOrEqual(30);

    // Portrait-tight (360x660): compact enough for zero vertical/horizontal overflow
    renderMode('portrait-tight');
    const tightTile = container.querySelector<HTMLElement>('[data-word-ladder-tile="true"]')!;
    expect(parseInt(tightTile.style.height, 10)).toBeLessThanOrEqual(48);
    expect(parseInt(tightTile.style.height, 10)).toBeGreaterThanOrEqual(44);

    // Landscape (844x390): compact enough for zero vertical overflow inside 378px stage
    renderMode('landscape');
    const landTile = container.querySelector<HTMLElement>('[data-word-ladder-tile="true"]')!;
    expect(parseInt(landTile.style.height, 10)).toBeLessThanOrEqual(44);
    expect(parseInt(landTile.style.height, 10)).toBeGreaterThanOrEqual(40);

    // 7-row replay ladder (6 rungs = 5 editable + start + end) fits cleanly within stage height on all 3 mobile viewports!
    const SEVEN_ROW_LADDER: WordLadderData = {
      ...SAMPLE_LADDER,
      id: 'test-7-row-ladder',
      startWord: 'SAIL',
      endWord: 'PORT',
      rungs: [
        { word: 'PAIL', clue: '1' },
        { word: 'PALE', clue: '2' },
        { word: 'PARE', clue: '3' },
        { word: 'PART', clue: '4' },
        { word: 'PORE', clue: '5' },
        { word: 'PORT', clue: '6' },
      ],
    };

    const renderLong = (viewportMode: 'portrait' | 'portrait-tight' | 'landscape') => {
      act(() => {
        root.render(
          React.createElement(WordLadderView, {
            puzzle: SEVEN_ROW_LADDER,
            savedState: null,
            solved: false,
            viewportMode,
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
      return parseInt(container.querySelector<HTMLElement>('[data-word-ladder-tile="true"]')!.style.height, 10);
    };

    // 7 rows + 6 gaps + chrome MUST fit inside 351px (tight), 525px (portrait), and 374px (landscape)!
    expect(7 * renderLong('portrait-tight') + 6 * 5 + 64).toBeLessThanOrEqual(351);
    expect(7 * renderLong('portrait') + 6 * 7 + 89).toBeLessThanOrEqual(525);
    expect(7 * renderLong('landscape') + 6 * 5 + 72).toBeLessThanOrEqual(374);

    act(() => root.unmount());
    container.remove();
  });
});
