// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import type { ConnectionsData, KeyboardInputChannel } from '../../src/contracts';
import { ConnectionsView } from '../../src/puzzles/connections/ConnectionsView';
import {
  applyConnectionsHint,
  computeConnectionsProgressPercent,
  createInitialConnectionsState,
  deselectConnectionsWords,
  shuffleConnectionsBoard,
  submitConnectionsSelection,
  toggleConnectionsWord,
} from '../../src/puzzles/connections/engine';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const NOOP_CHANNEL: KeyboardInputChannel = {
  subscribe: () => () => undefined,
  emit: () => undefined,
};

const SAMPLE_CONN: ConnectionsData = {
  id: 'test-connections',
  kind: 'connections',
  title: 'Desk Connections',
  subtitle: 'Group 16 words into 4 sets.',
  maxMistakes: 4,
  groups: [
    {
      id: 'g1',
      difficulty: 1,
      category: 'PAPER TYPES',
      explanation: 'Classic stationery stocks.',
      bandHex: '#F3D27A',
      textHex: '#1C1B19',
      words: ['BOND', 'LINEN', 'VELLUM', 'RAG'],
    },
    {
      id: 'g2',
      difficulty: 2,
      category: 'PRINT INKS',
      explanation: 'Traditional press pigments.',
      bandHex: '#266541',
      textHex: '#FAF7F0',
      words: ['COBALT', 'OCHRE', 'SEPIA', 'UMBER'],
    },
    {
      id: 'g3',
      difficulty: 3,
      category: 'DESK TOOLS',
      explanation: 'Drafting essentials.',
      bandHex: '#1D4E89',
      textHex: '#FAF7F0',
      words: ['RULER', 'KNIFE', 'LOUPE', 'AWL'],
    },
    {
      id: 'g4',
      difficulty: 4,
      category: '___ PEN',
      explanation: 'Words preceding PEN.',
      bandHex: '#7A2E5D',
      textHex: '#FAF7F0',
      words: ['FOUNTAIN', 'QUILL', 'FELT', 'GEL'],
    },
  ],
  initialOrder: [
    'BOND', 'COBALT', 'RULER', 'FOUNTAIN',
    'LINEN', 'OCHRE', 'KNIFE', 'QUILL',
    'VELLUM', 'SEPIA', 'LOUPE', 'FELT',
    'RAG', 'UMBER', 'AWL', 'GEL',
  ],
};

describe('Connections Engine', () => {
  it('enforces max 4 selection, shuffle, and deselect cleanly', () => {
    let s = createInitialConnectionsState(SAMPLE_CONN);
    for (const w of ['BOND', 'LINEN', 'VELLUM', 'RAG']) {
      const r = toggleConnectionsWord(s, w);
      expect(r.outcome).toBe('selected');
      s = r.state;
    }
    const fifth = toggleConnectionsWord(s, 'COBALT');
    expect(fifth.outcome).toBe('max-selected');
    expect(fifth.state.selectedWords).toHaveLength(4);

    const shuffled = shuffleConnectionsBoard(s, () => 0.42);
    expect(shuffled.boardOrder).not.toEqual(s.boardOrder);
    expect([...shuffled.boardOrder].sort()).toEqual([...s.boardOrder].sort());

    const cleared = deselectConnectionsWords(shuffled);
    expect(cleared.selectedWords).toEqual([]);
  });

  it('detects One Away and grants duplicate-guess grace with zero mistake penalty', () => {
    let s = createInitialConnectionsState(SAMPLE_CONN);
    // 3 from PAPER TYPES + 1 wrong ('COBALT') => One away!
    for (const w of ['BOND', 'LINEN', 'VELLUM', 'COBALT']) {
      s = toggleConnectionsWord(s, w).state;
    }
    const sub1 = submitConnectionsSelection(s, SAMPLE_CONN);
    expect(sub1.outcome).toEqual({
      kind: 'wrong',
      oneAway: true,
      mistakesRemaining: 3,
      isNowLost: false,
    });
    s = sub1.state;

    // Re-submitting the EXACT same 4 words in different order MUST be duplicate (zero extra mistake!)
    s = deselectConnectionsWords(s);
    for (const w of ['COBALT', 'RAG', 'BOND', 'LINEN']) {
      s = toggleConnectionsWord(s, w).state;
    }
    // First test exact duplicate of ['BOND','LINEN','VELLUM','COBALT']
    let dupState = deselectConnectionsWords(s);
    for (const w of ['COBALT', 'VELLUM', 'LINEN', 'BOND']) {
      dupState = toggleConnectionsWord(dupState, w).state;
    }
    const dupRes = submitConnectionsSelection(dupState, SAMPLE_CONN);
    expect(dupRes.outcome.kind).toBe('duplicate');
    expect(dupRes.state.mistakesMade).toBe(1);
  });

  it('provides non-spoiler pair hints, merges solved groups, and reaches win/loss states', () => {
    let s = createInitialConnectionsState(SAMPLE_CONN);
    const h = applyConnectionsHint(s, SAMPLE_CONN);
    expect(h.hintedGroup?.id).toBe('g1');
    expect(h.hintedPair).toHaveLength(2);
    s = deselectConnectionsWords(h.state);

    // Solve all 4 groups
    for (let i = 0; i < SAMPLE_CONN.groups.length; i++) {
      const g = SAMPLE_CONN.groups[i];
      for (const w of g.words) s = toggleConnectionsWord(s, w).state;
      const res = submitConnectionsSelection(s, SAMPLE_CONN);
      expect(res.outcome.kind).toBe('correct');
      if (res.outcome.kind === 'correct') {
        expect(res.outcome.isNowSolved).toBe(i === 3);
      }
      s = res.state;
    }
    expect(s.status).toBe('won');
    expect(computeConnectionsProgressPercent(s, SAMPLE_CONN)).toBe(100);

    // Exhausting 4 unique wrong guesses triggers loss
    let loser = createInitialConnectionsState(SAMPLE_CONN);
    const badCombos = [
      ['BOND', 'COBALT', 'RULER', 'FOUNTAIN'],
      ['LINEN', 'OCHRE', 'KNIFE', 'QUILL'],
      ['VELLUM', 'SEPIA', 'LOUPE', 'FELT'],
      ['RAG', 'UMBER', 'AWL', 'GEL'],
    ];
    for (const combo of badCombos) {
      loser = deselectConnectionsWords(loser);
      for (const w of combo) loser = toggleConnectionsWord(loser, w).state;
      loser = submitConnectionsSelection(loser, SAMPLE_CONN).state;
    }
    expect(loser.status).toBe('lost');
    expect(loser.mistakesMade).toBe(4);
    expect(computeConnectionsProgressPercent(loser, SAMPLE_CONN)).toBe(0);
    expect(
      computeConnectionsProgressPercent({ ...loser, solvedGroupIds: ['g1', 'g2'] }, SAMPLE_CONN),
    ).toBe(50);
  });

  it('ZERO-SPOILER LAW: ConnectionsView NEVER auto-reveals unsolved category names or answers on loss', () => {
    const lostState = {
      ...createInitialConnectionsState(SAMPLE_CONN),
      mistakesMade: 4,
      status: 'lost' as const,
    };

    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);
    const onStateChange = vi.fn();

    act(() => {
      root.render(
        React.createElement(ConnectionsView, {
          puzzle: SAMPLE_CONN,
          savedState: lostState,
          solved: false,
          viewportMode: 'portrait',
          keyboardChannel: NOOP_CHANNEL,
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

    // Zero unsolved category titles or explanations leaked!
    expect(container.textContent).not.toContain('PAPER TYPES');
    expect(container.textContent).not.toContain('PRINT INKS');
    expect(container.textContent).not.toContain('DESK TOOLS');
    expect(container.textContent).not.toContain('___ PEN');
    expect(container.textContent).toContain('Try Again');

    const retryBtn = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
      b.textContent?.includes('Try Again'),
    );
    act(() => {
      retryBtn!.click();
    });
    const [nextState] = onStateChange.mock.calls[onStateChange.mock.calls.length - 1];
    expect(nextState.status).toBe('playing');
    expect(nextState.mistakesMade).toBe(0);

    act(() => root.unmount());
    container.remove();
  });

  it('QA Pass 6: renders engraved tier emblems, hides Mistakes left on win, and supports 1-tap Brass Pin mode', () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    // 1. Active play: toggle Brass Pin mode and pin a decoy word without selecting it
    act(() => {
      root.render(
        React.createElement(ConnectionsView, {
          puzzle: SAMPLE_CONN,
          savedState: null,
          solved: false,
          viewportMode: 'portrait',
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

    const pinToggle = container.querySelector<HTMLButtonElement>('[data-conn-pin-toggle="true"]');
    expect(pinToggle).not.toBeNull();
    act(() => {
      pinToggle!.click();
    });
    expect(pinToggle?.getAttribute('aria-pressed')).toBe('true');
    expect(container.querySelector('[data-conn-pin-banner="true"]')?.textContent).toContain('Pin Mode');

    const bondTile = Array.from(container.querySelectorAll<HTMLButtonElement>('[role="gridcell"]')).find(
      (b) => b.textContent?.includes('BOND'),
    );
    expect(bondTile).not.toBeUndefined();
    act(() => {
      bondTile!.click();
    });
    expect(bondTile?.getAttribute('data-pinned')).toBe('true');
    expect(bondTile?.getAttribute('aria-pressed')).toBe('false');

    // [P1-MAJOR-P08-PIN-SYM]: Shuffle keeps pinned tiles locked at the front while shuffling unpinned tiles!
    const shuffleBtn = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find(
      (b) => b.textContent?.trim() === 'Shuffle',
    );
    expect(shuffleBtn).not.toBeUndefined();
    act(() => {
      shuffleBtn!.click();
    });
    const tilesAfterShuffle = Array.from(container.querySelectorAll<HTMLButtonElement>('[role="gridcell"]'));
    expect(tilesAfterShuffle[0]?.textContent).toContain('BOND');
    expect(tilesAfterShuffle[0]?.getAttribute('data-pinned')).toBe('true');

    // 2. Solved state: mount fresh with wonState -> 4 distinct grayscale Tier Emblems (I ●, II ✦, III ◆, IV ★)
    const wonState = {
      ...createInitialConnectionsState(SAMPLE_CONN),
      solvedGroupIds: ['g1', 'g2', 'g3', 'g4'],
      boardOrder: [],
      status: 'won' as const,
    };
    act(() => {
      root.render(
        React.createElement(ConnectionsView, {
          key: 'won-board',
          puzzle: SAMPLE_CONN,
          savedState: wonState,
          solved: true,
          viewportMode: 'portrait',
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

    expect(container.querySelector('[data-tier-emblem="1"]')?.textContent).toBe('I●');
    expect(container.querySelector('[data-tier-emblem="2"]')?.textContent).toBe('II✦');
    expect(container.querySelector('[data-tier-emblem="3"]')?.textContent).toBe('III◆');
    expect(container.querySelector('[data-tier-emblem="4"]')?.textContent).toBe('IV★');
    expect(container.textContent).not.toContain('Mistakes left');

    act(() => root.unmount());
    container.remove();
  });
});
