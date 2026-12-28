// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  ConnectionsData,
  HangmanData,
  KeyboardInputChannel,
  MiniCrosswordData,
  MurdleData,
  NonogramData,
  RebusData,
  WordleData,
  WordSearchData,
} from '../../src/contracts';
import vol1WordleRaw from '../../public/puzzles/vol1/p05-wordle.json';
import { ConnectionsView } from '../../src/puzzles/connections/ConnectionsView';
import { createInitialConnectionsState } from '../../src/puzzles/connections/engine';
import { MiniCrosswordView } from '../../src/puzzles/mini-crossword/MiniCrosswordView';
import { createInitialMiniCrosswordState } from '../../src/puzzles/mini-crossword/engine';
import { MurdleView } from '../../src/puzzles/murdle/MurdleView';
import { createInitialMurdleState, submitMurdleAccusation } from '../../src/puzzles/murdle/engine';
import { NonogramView } from '../../src/puzzles/nonogram/NonogramView';
import { createInitialNonogramState } from '../../src/puzzles/nonogram/engine';
import { RebusView } from '../../src/puzzles/rebus/RebusView';
import { createInitialRebusState } from '../../src/puzzles/rebus/engine';
import { WordSearchView } from '../../src/puzzles/word-search/WordSearchView';
import { createInitialWordSearchState } from '../../src/puzzles/word-search/engine';
import {
  getClassicCrosswordReplayPool,
  getConnectionsReplayPool,
  getHangmanReplayData,
  getMiniCrosswordReplayPool,
  getMurdleReplayPool,
  getNonogramReplayPool,
  getRebusReplayPool,
  getWordleReplayData,
  getWordSearchReplayPool,
} from '../../src/puzzles/shared/vol1ReplayBank';
import { ANTHOLOGY_VAULT_CODES, isAnthologyVaultCode } from '../../src/puzzles/shared/vaultWordGuard';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const NOOP_CHANNEL: KeyboardInputChannel = {
  subscribe: () => () => undefined,
  emit: () => undefined,
};

const VOL1_MINI: MiniCrosswordData = {
  id: 'p01-mini-crossword',
  kind: 'mini-crossword',
  title: 'Morning Press Mini',
  authorNote: 'Primary Mini.',
  rows: 5,
  cols: 5,
  solutionGrid: ['##CAT', '#CARE', 'CLOCK', 'RUSH#', 'YET##'],
  clues: [
    { number: 1, direction: 'across', clue: 'Purring pet', answer: 'CAT', row: 0, col: 2 },
    { number: 4, direction: 'across', clue: 'Tend gently', answer: 'CARE', row: 1, col: 1 },
    { number: 5, direction: 'across', clue: 'Timepiece', answer: 'CLOCK', row: 2, col: 0 },
    { number: 6, direction: 'across', clue: 'Hurry', answer: 'RUSH', row: 3, col: 0 },
    { number: 7, direction: 'across', clue: 'So far', answer: 'YET', row: 4, col: 0 },
    { number: 1, direction: 'down', clue: 'Hinge', answer: 'CROOK', row: 0, col: 2 },
  ],
};

const VOL1_CONNECTIONS: ConnectionsData = {
  id: 'p08-connections',
  kind: 'connections',
  title: 'Vol 1 Connections',
  subtitle: 'Group 16 words.',
  maxMistakes: 4,
  initialOrder: [
    'A1', 'A2', 'A3', 'A4',
    'B1', 'B2', 'B3', 'B4',
    'C1', 'C2', 'C3', 'C4',
    'D1', 'D2', 'D3', 'D4',
  ],
  groups: [
    { id: 'g1', difficulty: 1, category: 'G1', explanation: 'One', bandHex: '#F0B841', textHex: '#1C1B19', words: ['A1', 'A2', 'A3', 'A4'] },
    { id: 'g2', difficulty: 2, category: 'G2', explanation: 'Two', bandHex: '#266541', textHex: '#F7F3E9', words: ['B1', 'B2', 'B3', 'B4'] },
    { id: 'g3', difficulty: 3, category: 'G3', explanation: 'Three', bandHex: '#1D4E89', textHex: '#F7F3E9', words: ['C1', 'C2', 'C3', 'C4'] },
    { id: 'g4', difficulty: 4, category: 'G4', explanation: 'Four', bandHex: '#653C78', textHex: '#F7F3E9', words: ['D1', 'D2', 'D3', 'D4'] },
  ],
};

const VOL1_MURDLE: MurdleData = {
  id: 'p10-murdle',
  kind: 'murdle',
  caseNumber: 'CASE #01',
  title: 'The Missing Escapement',
  intro: 'Primary case.',
  epilogue: 'Case #01 cracked!',
  suspects: [
    { id: 's1', name: 'Pip', shortLabel: 'Pip', blurb: 'a' },
    { id: 's2', name: 'Bram', shortLabel: 'Bram', blurb: 'b' },
    { id: 's3', name: 'Nora', shortLabel: 'Nora', blurb: 'c' },
  ],
  items: [
    { id: 'i1', name: 'Key', shortLabel: 'Key', blurb: 'k' },
    { id: 'i2', name: 'Pen', shortLabel: 'Pen', blurb: 'p' },
    { id: 'i3', name: 'Gear', shortLabel: 'Gear', blurb: 'g' },
  ],
  locations: [
    { id: 'l1', name: 'Hall', shortLabel: 'Hall', blurb: 'h' },
    { id: 'l2', name: 'Study', shortLabel: 'Study', blurb: 's' },
    { id: 'l3', name: 'Tower', shortLabel: 'Tower', blurb: 't' },
  ],
  clues: ['Pip had the Key in the Hall.'],
  solution: {
    s1: { itemId: 'i1', locationId: 'l1' },
    s2: { itemId: 'i2', locationId: 'l2' },
    s3: { itemId: 'i3', locationId: 'l3' },
  },
  culpritSuspectId: 's1',
};

describe('Vol. 1 Replay Bank Adapter & Bonus Board Switchers', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
  });

  it('loads Vol 1 + Mega Pack #4/#5 bonus Minis (13), Classics (6), Connections (13), and Murdle cases (10) and gracefully no-ops for other puzzles', () => {
    const miniPool = getMiniCrosswordReplayPool(VOL1_MINI);
    expect(miniPool).toHaveLength(13);
    expect(miniPool.slice(1).every((m) => m.rows === 5 && m.cols === 5 && m.clues.length >= 8)).toBe(true);
    expect(getMiniCrosswordReplayPool({ ...VOL1_MINI, id: 'custom-mini' })).toHaveLength(1);

    const classicPool = getClassicCrosswordReplayPool({
      ...VOL1_MINI,
      id: 'p11-classic-crossword',
      kind: 'classic-crossword',
    });
    expect(classicPool).toHaveLength(6);
    expect(classicPool[1].id).toBe('p11b-classic-encores');
    expect(classicPool[1].rows).toBe(7);
    expect(classicPool[1].cols).toBe(7);
    expect(classicPool[1].clues).toHaveLength(14);
    expect(classicPool.slice(2).map((b) => b.id)).toEqual([
      'ccw-pack-01-closest-nasal',
      'ccw-pack-02-trident-radar',
      'ccw-pack-03-seabird-tuber',
      'ccw-pack-04-topsail-aisle',
    ]);
    for (const cw of classicPool.slice(1)) {
      expect(cw.rows).toBe(7);
      expect(cw.cols).toBe(7);
      expect(cw.clues.length).toBeGreaterThanOrEqual(12);
    }

    const connPool = getConnectionsReplayPool(VOL1_CONNECTIONS);
    expect(connPool).toHaveLength(13);
    expect(connPool.slice(1).every((c) => c.groups.length === 4 && c.initialOrder.length === 16)).toBe(true);
    expect(getConnectionsReplayPool({ ...VOL1_CONNECTIONS, id: 'custom-conn' })).toHaveLength(1);

    const murdlePool = getMurdleReplayPool(VOL1_MURDLE);
    expect(murdlePool).toHaveLength(10);
    expect(murdlePool[1].suspects).toHaveLength(3);
    expect(murdlePool[1].culpritSuspectId).toBe('gideon');
    expect(murdlePool[2].suspects).toHaveLength(3);
    expect(murdlePool[2].culpritSuspectId).toBe('margo');
    expect(murdlePool[3].id).toBe('murdle04-grand-chime-4x4');
    expect(murdlePool[3].suspects).toHaveLength(4);
    expect(murdlePool[3].items).toHaveLength(4);
    expect(murdlePool[3].locations).toHaveLength(4);
    expect(murdlePool[3].clues).toHaveLength(5);
    expect(murdlePool[3].culpritSuspectId).toBe('pippa');
    expect(getMurdleReplayPool({ ...VOL1_MURDLE, id: 'custom-murdle' })).toHaveLength(1);
  });

  it('MiniCrosswordView shows Next Mini → strictly after solving and cleanly resets board + onStateChange(0)', () => {
    const onStateChange = vi.fn();
    const solvedEntries = VOL1_MINI.solutionGrid.map((row) =>
      row.split('').map((ch) => (ch === '#' ? '' : ch)),
    );
    const solvedState = {
      ...createInitialMiniCrosswordState(VOL1_MINI),
      entries: solvedEntries,
    };

    act(() => {
      root.render(
        React.createElement(MiniCrosswordView, {
          puzzle: VOL1_MINI,
          savedState: solvedState,
          solved: true,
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

    const nextBtn = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
      b.textContent?.includes('Next Crossword'),
    );
    expect(nextBtn).not.toBeUndefined();

    act(() => {
      nextBtn!.click();
    });

    expect(onStateChange).toHaveBeenCalled();
    const [nextState, nextPct] = onStateChange.mock.calls[onStateChange.mock.calls.length - 1];
    expect(nextPct).toBe(0);
    expect(nextState.replayIndex).toBe(1);
    expect(nextState.undoStack).toEqual([]);
    // Zero clutter while actively playing Board #2 -> Next Crossword button disappears until solved!
    expect(container.textContent).not.toContain('Next Crossword');
    expect(container.querySelector('[role="grid"]')?.getAttribute('aria-label')).toContain('Express Line');
  });

  it('ConnectionsView shows Next Board → on win or loss and switches cleanly to Watchmaker Sort', () => {
    const onStateChange = vi.fn();
    const lostState = {
      ...createInitialConnectionsState(VOL1_CONNECTIONS),
      mistakesMade: 4,
      status: 'lost' as const,
    };

    act(() => {
      root.render(
        React.createElement(ConnectionsView, {
          puzzle: VOL1_CONNECTIONS,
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

    expect(container.textContent).toContain('Try Again');
    const nextBtn = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
      b.textContent?.includes('Next Board'),
    );
    expect(nextBtn).not.toBeUndefined();

    act(() => {
      nextBtn!.click();
    });

    const [nextState, nextPct] = onStateChange.mock.calls[onStateChange.mock.calls.length - 1];
    expect(nextPct).toBe(0);
    expect(nextState.replayIndex).toBe(1);
    expect(nextState.status).toBe('playing');
    expect(container.querySelector('[role="grid"]')?.getAttribute('aria-label')).toContain(
      "Watchmaker's Bench",
    );
  });

  it('MurdleView shows Next Case → after solving Case #01 and loads Case #02 cleanly', () => {
    const onStateChange = vi.fn();
    const m0 = {
      ...createInitialMurdleState(VOL1_MURDLE),
      accusedSuspectId: 's1',
      accusedItemId: 'i1',
      accusedLocationId: 'l1',
    };
    const solvedCase1 = submitMurdleAccusation(m0, VOL1_MURDLE).state;

    act(() => {
      root.render(
        React.createElement(MurdleView, {
          puzzle: VOL1_MURDLE,
          savedState: solvedCase1,
          solved: true,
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

    const nextCaseBtn = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find(
      (b) => b.textContent?.includes('Next Case'),
    );
    expect(nextCaseBtn).not.toBeUndefined();

    act(() => {
      nextCaseBtn!.click();
    });

    const [nextState, nextPct] = onStateChange.mock.calls[onStateChange.mock.calls.length - 1];
    expect(nextPct).toBe(0);
    expect(nextState.replayIndex).toBe(1);
    expect(nextState.solved).toBe(false);
    expect(nextState.undoStack).toEqual([]);
    expect(container.textContent).toContain('Gideon');
    // UI-MRD-01: Vertical newspaper logic-grid headers prevent mid-word breaks ("Spygl / ass")
    const verticalSpans = Array.from(container.querySelectorAll<HTMLSpanElement>('span')).filter(
      (sp) => sp.style.writingMode === 'vertical-rl' && sp.style.whiteSpace === 'nowrap',
    );
    expect(verticalSpans.length).toBeGreaterThanOrEqual(6);
  });

  it('RebusView frames cards in mahogany & brass and switches cleanly to +2 Bonus Sight-Puns (rb06, rb07)', () => {
    const primaryRebus: RebusData = {
      id: 'p09-rebus',
      kind: 'rebus',
      title: 'Rebus Curio',
      subtitle: 'Primary',
      items: [
        {
          id: 'rb01-demo',
          layoutType: 'stack',
          primaryText: 'STAND',
          secondaryText: 'I',
          acceptedAnswers: ['I UNDERSTAND'],
          hint: 'Under',
          revealNote: 'I under STAND!',
        },
      ],
    };
    const pool = getRebusReplayPool(primaryRebus);
    expect(pool).toHaveLength(4);
    expect(pool[1].items.map((it) => it.id)).toEqual(['rb06-second-hand', 'rb07-between-us']);
    expect(pool[2].id).toBe('mega-rebus-encore-1');
    expect(pool[3].id).toBe('mega-rebus-encore-2');
    expect(getRebusReplayPool({ ...primaryRebus, id: 'custom-rebus' })).toHaveLength(1);

    const onStateChange = vi.fn();
    const solvedState = {
      ...createInitialRebusState(0),
      solvedIds: ['rb01-demo'],
    };

    act(() => {
      root.render(
        React.createElement(RebusView, {
          puzzle: primaryRebus,
          savedState: solvedState,
          solved: true,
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

    expect(container.querySelector('[data-curio-frame="mahogany-brass"]')).not.toBeNull();
    const bonusBtn = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
      b.textContent?.includes('Next Set (#2/'),
    );
    expect(bonusBtn).not.toBeUndefined();

    act(() => {
      bonusBtn!.click();
    });

    const [nextState, nextPct] = onStateChange.mock.calls[onStateChange.mock.calls.length - 1];
    expect(nextPct).toBe(0);
    expect(nextState.replayIndex).toBe(1);
    expect(container.textContent).toContain('HAND');
  });

  it('WordSearchView validates +2 bonus 9x9 placements deterministically and switches via Play Bonus Search →', () => {
    const primaryWS: WordSearchData = {
      id: 'p06-word-search',
      kind: 'word-search',
      title: 'Apron Pockets',
      theme: 'Pockets',
      editorialIntro: 'Find the word.',
      revealToast: 'Found all!',
      rows: 4,
      cols: 4,
      grid: ['GEAR', 'XXXX', 'YYYY', 'ZZZZ'],
      words: [{ word: 'GEAR', startRow: 0, startCol: 0, endRow: 0, endCol: 3, highlightHex: '#267A4F' }],
    };

    const pool = getWordSearchReplayPool(primaryWS);
    expect(pool).toHaveLength(11);
    expect(pool[1].id).toBe('ws02-vaudeville');
    expect(pool[2].id).toBe('ws03-stained-glass');
    // Deterministically verify every single bonus word placement spells its exact word on the 9x9 matrix!
    for (const board of pool.slice(1)) {
      expect(board.rows).toBe(9);
      expect(board.cols).toBe(9);
      for (const w of board.words) {
        const steps = Math.max(Math.abs(w.endRow - w.startRow), Math.abs(w.endCol - w.startCol));
        const dr = Math.sign(w.endRow - w.startRow);
        const dc = Math.sign(w.endCol - w.startCol);
        let spelled = '';
        for (let i = 0; i <= steps; i++) {
          spelled += board.grid[w.startRow + dr * i][w.startCol + dc * i];
        }
        expect(spelled).toBe(w.word);
      }
    }

    const onStateChange = vi.fn();
    const solvedWS = { ...createInitialWordSearchState(0), foundWords: ['GEAR'] };

    act(() => {
      root.render(
        React.createElement(WordSearchView, {
          puzzle: primaryWS,
          savedState: solvedWS,
          solved: true,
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

    expect(container.querySelector('[data-bezel="walnut-brass"]')).not.toBeNull();
    const bonusBtn = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
      b.textContent?.includes('Next Search (#2/'),
    );
    expect(bonusBtn).not.toBeUndefined();

    act(() => {
      bonusBtn!.click();
    });

    const [nextState, nextPct] = onStateChange.mock.calls[onStateChange.mock.calls.length - 1];
    expect(nextPct).toBe(0);
    expect(nextState.replayIndex).toBe(1);
    expect(container.querySelector('[role="grid"]')?.getAttribute('aria-label')).toContain('Vaudeville');
  });

  it('NonogramView wires +2 bonus 8x8 Nonograms (nono02-loupe, nono03-tophat) via Play Bonus Watch → on solve', () => {
    const primaryNono: NonogramData = {
      id: 'p04-nonogram-watch',
      kind: 'nonogram',
      title: 'Grand Watch',
      revealTitle: 'Grand Pocket Watch',
      rows: 2,
      cols: 2,
      rowClues: [[2], [0]],
      colClues: [[1], [1]],
      solution: [
        [1, 1],
        [0, 0],
      ],
      flavorNote: 'Ticking!',
    };
    const pool = getNonogramReplayPool(primaryNono);
    expect(pool).toHaveLength(11);
    expect(pool[1].id).toBe('nono02-loupe');
    expect(pool[2].id).toBe('nono03-tophat');
    expect(getNonogramReplayPool({ ...primaryNono, id: 'custom-nono' })).toHaveLength(1);

    const onStateChange = vi.fn();
    const solvedNono = {
      ...createInitialNonogramState(primaryNono, 0),
      grid: [
        [1, 1],
        [0, 0],
      ] as (0 | 1 | 2)[][],
    };

    act(() => {
      root.render(
        React.createElement(NonogramView, {
          puzzle: primaryNono,
          savedState: solvedNono,
          solved: true,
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

    const bonusBtn = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
      b.textContent?.includes('Next Nonogram (#2/'),
    );
    expect(bonusBtn).not.toBeUndefined();

    act(() => {
      bonusBtn!.click();
    });

    const [nextState, nextPct] = onStateChange.mock.calls[onStateChange.mock.calls.length - 1];
    expect(nextPct).toBe(0);
    expect(nextState.replayIndex).toBe(1);
    expect(nextState.grid).toHaveLength(8);
    expect(container.textContent).not.toContain('Next Nonogram');
  });

  it('delegates v4-..v10- IDs seamlessly across Mini Crossword, Connections, Murdle, Rebus, and unified Hangman replay banks, and scales Vol 1 Wordle to 70 curated targets', () => {
    const baseRebus: RebusData = {
      id: 'p09-rebus',
      kind: 'rebus',
      title: 'Primary Rebus',
      subtitle: 'Primary',
      items: [
        {
          id: 'rb-base',
          layoutType: 'stack',
          primaryText: 'STAND',
          secondaryText: 'I',
          acceptedAnswers: ['I UNDERSTAND'],
          hint: 'Under',
          revealNote: 'I under STAND!',
        },
      ],
    };
    const baseHangman: HangmanData = {
      id: 'p12-hangman',
      kind: 'hangman',
      title: 'Primary Hangman',
      subtitle: 'Primary',
      maxWrongGuesses: 6,
      stageImageUrls: [],
      entries: [
        {
          id: 'hm-base',
          phrase: 'CLOCKWORK',
          category: 'Workshop',
          hint: 'Gears',
          flavorNote: 'Ticking.',
        },
      ],
    };

    for (const prefix of ['v4-', 'v5-', 'v6-', 'v7-', 'v8-', 'v9-', 'v10-'] as const) {
      const miniPool = getMiniCrosswordReplayPool({ ...VOL1_MINI, id: `${prefix}p01-mini-crossword` });
      expect(miniPool.length).toBeGreaterThan(1);

      const connPool = getConnectionsReplayPool({ ...VOL1_CONNECTIONS, id: `${prefix}p08-connections` });
      expect(connPool.length).toBeGreaterThan(1);

      const murdlePool = getMurdleReplayPool({ ...VOL1_MURDLE, id: `${prefix}p10-murdle` });
      expect(murdlePool.length).toBeGreaterThan(1);

      const rebusPool = getRebusReplayPool({ ...baseRebus, id: `${prefix}p09-rebus` });
      expect(rebusPool).toHaveLength(2);
      expect(rebusPool[1].items.length).toBeGreaterThanOrEqual(4);

      const hangmanMerged = getHangmanReplayData({ ...baseHangman, id: `${prefix}p12-hangman` });
      expect(hangmanMerged.entries.length).toBeGreaterThan(baseHangman.entries.length);
    }

    // Vol. 1 Wordle appends +40 curated Mega Pack #3 targets and strips all 10 anthology vault codes
    const vol1PrimaryNonVaultCount = (vol1WordleRaw as unknown as WordleData).entries.filter(
      (e) => !isAnthologyVaultCode(e.word),
    ).length;
    const liveWordle = getWordleReplayData(vol1WordleRaw as unknown as WordleData);
    expect(liveWordle.entries).toHaveLength(vol1PrimaryNonVaultCount + 40);
    expect(liveWordle.entries.length).toBeGreaterThanOrEqual(68);
    expect(new Set(liveWordle.entries.map((e) => e.word.toUpperCase())).size).toBe(liveWordle.entries.length);
    const allowedSet = new Set(liveWordle.allowedGuesses.map((w) => w.toUpperCase()));
    for (const entry of liveWordle.entries) {
      expect(entry.word).toHaveLength(5);
      expect(isAnthologyVaultCode(entry.word)).toBe(false);
      expect(allowedSet.has(entry.word.toUpperCase())).toBe(true);
    }
    // Vault codes remain valid player guesses even though stripped from secret target entries
    for (const vaultCode of ANTHOLOGY_VAULT_CODES) {
      expect(allowedSet.has(vaultCode)).toBe(true);
    }

    // Non-volume fixtures remain completely unexpanded (while still vault-code guarded)
    expect(getHangmanReplayData({ ...baseHangman, id: 'custom-hangman' })).toEqual({
      ...baseHangman,
      id: 'custom-hangman',
    });
    expect(
      getWordleReplayData({ ...(vol1WordleRaw as unknown as WordleData), id: 'custom-wordle' }).entries,
    ).toHaveLength(vol1PrimaryNonVaultCount);
  });
});
