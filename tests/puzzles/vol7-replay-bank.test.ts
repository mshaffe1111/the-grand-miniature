/**
 * Sprint 4 Isolated Pre-Stage Tests: `src/puzzles/shared/vol7ReplayBank.ts`
 * Consumes `content/vol7/vol7-replay-bank.json` (*The Velvet Theater Music Box*):
 *  - +3 theatrical-musical 5x5 Mini Crosswords
 *  - +3 Velvet Theater Murdles incl. Spicy 4x4 Case #20 Opening-Night Playbill Plot
 *  - +3 Connections boards
 *  - +5 grayscale-solvable Rebus sight-puns
 *  - +10 fresh theatrical & musical Hangman idioms
 */
import { describe, expect, it } from 'vitest';
import type {
  ConnectionsData,
  HangmanData,
  MiniCrosswordData,
  MurdleData,
  RebusData,
} from '../../src/contracts';
import {
  getVol7BonusConnectionsBoards,
  getVol7BonusHangmanEntries,
  getVol7BonusMiniCrosswords,
  getVol7BonusMurdleCases,
  getVol7BonusRebusItems,
  getVol7ConnectionsReplayPool,
  getVol7HangmanReplayData,
  getVol7MiniCrosswordReplayPool,
  getVol7MurdleReplayPool,
  getVol7RebusReplayPool,
  isVol7Id,
} from '../../src/puzzles/shared/vol7ReplayBank';

describe('Sprint 4 Vol. 7 Replay Bank Adapter (vol7ReplayBank.ts)', () => {
  it('converts all +3 theatrical-musical 5x5 Mini Crosswords with exact grid letters and scopes cleanly to v7- IDs', () => {
    const minis = getVol7BonusMiniCrosswords();
    expect(minis).toHaveLength(3);
    expect(new Set(minis.map((m) => m.id)).size).toBe(3);

    for (const mini of minis) {
      expect(mini.kind).toBe('mini-crossword');
      expect(mini.rows).toBe(5);
      expect(mini.cols).toBe(5);
      expect(mini.solutionGrid).toHaveLength(5);
      expect(mini.clues.length).toBeGreaterThanOrEqual(8);
      for (const cl of mini.clues) {
        expect(cl.clue.trim().length).toBeGreaterThan(0);
        let gridWord = '';
        for (let i = 0; i < cl.answer.length; i++) {
          const r = cl.direction === 'across' ? cl.row : cl.row + i;
          const c = cl.direction === 'across' ? cl.col + i : cl.col;
          gridWord += mini.solutionGrid[r][c];
        }
        expect(gridWord).toBe(cl.answer);
      }
    }

    expect(isVol7Id('v7-p01-mini')).toBe(true);
    expect(isVol7Id('v6-p01-mini')).toBe(false);
    const v7Stub: MiniCrosswordData = { ...minis[0], id: 'v7-p01-primary' };
    expect(getVol7MiniCrosswordReplayPool(v7Stub)).toHaveLength(4);
    const nonV7Stub: MiniCrosswordData = { ...minis[0], id: 'v6-p01-primary' };
    expect(getVol7MiniCrosswordReplayPool(nonV7Stub)).toHaveLength(1);
  });

  it('converts all +3 Velvet Theater Murdles including Spicy 4x4 Case #20 Opening-Night Playbill Plot', () => {
    const cases = getVol7BonusMurdleCases();
    expect(cases).toHaveLength(3);
    expect(new Set(cases.map((c) => c.id)).size).toBe(3);

    const case20 = cases.find((c) => c.id === 'v7-murdle04-opening-night-4x4');
    expect(case20).toBeDefined();
    expect(case20!.suspects).toHaveLength(4);
    expect(case20!.items).toHaveLength(4);
    expect(case20!.locations).toHaveLength(4);
    expect(case20!.clues).toHaveLength(5);

    for (const c of cases) {
      expect(c.kind).toBe('murdle');
      expect(c.suspects.length).toBe(c.items.length);
      expect(c.suspects.length).toBe(c.locations.length);
      expect(c.solution[c.culpritSuspectId]).toBeDefined();
      expect(c.intro).toContain('?');
      expect(c.epilogue.trim().length).toBeGreaterThan(0);
      for (const s of c.suspects) {
        expect(s.shortLabel.trim().length).toBeGreaterThan(0);
        expect(c.solution[s.id]).toBeDefined();
      }
    }

    const v7Murdle: MurdleData = { ...cases[0], id: 'v7-p10-murdle' };
    expect(getVol7MurdleReplayPool(v7Murdle)).toHaveLength(4);
    const nonV7Murdle: MurdleData = { ...cases[0], id: 'v6-p10-murdle' };
    expect(getVol7MurdleReplayPool(nonV7Murdle)).toHaveLength(1);
  });

  it('converts all +3 Connections boards, +5 Rebus sight-puns, and +10 Hangman idioms with zero malformed entries', () => {
    const conns = getVol7BonusConnectionsBoards();
    expect(conns).toHaveLength(3);
    for (const board of conns) {
      expect(board.kind).toBe('connections');
      expect(board.groups).toHaveLength(4);
      expect(board.initialOrder).toHaveLength(16);
      const groupWords = new Set(board.groups.flatMap((g) => g.words));
      expect(groupWords.size).toBe(16);
      for (const w of board.initialOrder) {
        expect(groupWords.has(w)).toBe(true);
      }
    }
    const v7Conn: ConnectionsData = { ...conns[0], id: 'v7-p08-connections' };
    expect(getVol7ConnectionsReplayPool(v7Conn)).toHaveLength(4);
    const nonV7Conn: ConnectionsData = { ...conns[0], id: 'v6-p08-connections' };
    expect(getVol7ConnectionsReplayPool(nonV7Conn)).toHaveLength(1);

    const rebuses = getVol7BonusRebusItems();
    expect(rebuses).toHaveLength(5);
    expect(new Set(rebuses.map((r) => r.id)).size).toBe(5);
    for (const item of rebuses) {
      expect(item.primaryText.trim().length).toBeGreaterThan(0);
      expect(item.acceptedAnswers.length).toBeGreaterThanOrEqual(1);
      expect(item.hint.trim().length).toBeGreaterThan(0);
      expect(item.revealNote.trim().length).toBeGreaterThan(0);
    }
    const v7Rebus: RebusData = {
      id: 'v7-p09-rebus',
      kind: 'rebus',
      title: 'Vol 7 Rebus',
      subtitle: 'Primary',
      items: [rebuses[0]],
    };
    const rebusPool = getVol7RebusReplayPool(v7Rebus);
    expect(rebusPool).toHaveLength(2);
    expect(rebusPool[1].items).toHaveLength(5);
    const nonV7Rebus: RebusData = { ...v7Rebus, id: 'v6-p09-rebus' };
    expect(getVol7RebusReplayPool(nonV7Rebus)).toHaveLength(1);

    const hangmans = getVol7BonusHangmanEntries();
    expect(hangmans).toHaveLength(10);
    expect(new Set(hangmans.map((h) => h.id)).size).toBe(10);
    for (const h of hangmans) {
      expect(h.phrase).toBe(h.phrase.toUpperCase());
      expect(h.category.trim().length).toBeGreaterThan(0);
      expect(h.hint.trim().length).toBeGreaterThan(0);
      expect(h.flavorNote.trim().length).toBeGreaterThan(0);
    }
    const v7Hangman: HangmanData = {
      id: 'v7-p07-hangman',
      kind: 'hangman',
      title: 'Velvet Theater Hangman',
      subtitle: 'Primary',
      maxWrongGuesses: 6,
      stageImageUrls: [],
      entries: [
        {
          id: 'v7-hm00-seed',
          phrase: 'CURTAIN CALL',
          category: 'Encore',
          hint: 'Take a bow before the footlights.',
          flavorNote: 'Velvet applause across the balcony!',
        },
      ],
    };
    expect(getVol7HangmanReplayData(v7Hangman).entries).toHaveLength(11);
    const nonV7Hangman: HangmanData = { ...v7Hangman, id: 'v6-p07-hangman' };
    expect(getVol7HangmanReplayData(nonV7Hangman).entries).toHaveLength(1);
  });
});
