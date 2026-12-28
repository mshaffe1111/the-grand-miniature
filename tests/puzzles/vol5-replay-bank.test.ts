/**
 * Sprint 4 Isolated Pre-Stage Tests: `src/puzzles/shared/vol5ReplayBank.ts`
 * Consumes `content/vol5/vol5-replay-bank.json` (*The Cloud-Top Botanical Observatory*):
 *  - +3 celestial/botanical 5x5 Mini Crosswords
 *  - +3 Observatory Murdles incl. Spicy 4x4 Case #12 The Starlight Dome Conspiracy
 *  - +3 Connections boards
 *  - +5 grayscale-solvable Rebus sight-puns
 *  - +10 fresh sky & observatory Hangman idioms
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
  getVol5BonusConnectionsBoards,
  getVol5BonusHangmanEntries,
  getVol5BonusMiniCrosswords,
  getVol5BonusMurdleCases,
  getVol5BonusRebusItems,
  getVol5ConnectionsReplayPool,
  getVol5HangmanReplayData,
  getVol5MiniCrosswordReplayPool,
  getVol5MurdleReplayPool,
  getVol5RebusReplayPool,
  isVol5Id,
} from '../../src/puzzles/shared/vol5ReplayBank';

describe('Sprint 4 Vol. 5 Replay Bank Adapter (vol5ReplayBank.ts)', () => {
  it('converts all +3 celestial 5x5 Mini Crosswords with verified grid letters and scopes cleanly to v5- IDs', () => {
    const minis = getVol5BonusMiniCrosswords();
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

    expect(isVol5Id('v5-p01-mini')).toBe(true);
    expect(isVol5Id('v4-p01-mini')).toBe(false);
    const v5Stub: MiniCrosswordData = { ...minis[0], id: 'v5-p01-primary' };
    expect(getVol5MiniCrosswordReplayPool(v5Stub)).toHaveLength(4);
    const nonV5Stub: MiniCrosswordData = { ...minis[0], id: 'v3-p01-primary' };
    expect(getVol5MiniCrosswordReplayPool(nonV5Stub)).toHaveLength(1);
  });

  it('converts all +3 Observatory Murdles including Spicy 4x4 Case #12 Starlight Dome Conspiracy', () => {
    const cases = getVol5BonusMurdleCases();
    expect(cases).toHaveLength(3);
    expect(new Set(cases.map((c) => c.id)).size).toBe(3);

    const case12 = cases.find((c) => c.id === 'v5-murdle04-dome-conspiracy-4x4');
    expect(case12).toBeDefined();
    expect(case12!.suspects).toHaveLength(4);
    expect(case12!.items).toHaveLength(4);
    expect(case12!.locations).toHaveLength(4);
    expect(case12!.clues).toHaveLength(5);

    for (const c of cases) {
      expect(c.kind).toBe('murdle');
      expect(c.suspects.length).toBe(c.items.length);
      expect(c.suspects.length).toBe(c.locations.length);
      expect(c.solution[c.culpritSuspectId]).toBeDefined();
      expect(c.epilogue.trim().length).toBeGreaterThan(0);
      for (const s of c.suspects) {
        expect(s.shortLabel.trim().length).toBeGreaterThan(0);
        expect(c.solution[s.id]).toBeDefined();
      }
    }

    const v5Murdle: MurdleData = { ...cases[0], id: 'v5-p10-murdle' };
    expect(getVol5MurdleReplayPool(v5Murdle)).toHaveLength(4);
    const nonV5Murdle: MurdleData = { ...cases[0], id: 'v4-p10-murdle' };
    expect(getVol5MurdleReplayPool(nonV5Murdle)).toHaveLength(1);
  });

  it('converts all +3 Connections boards, +5 Rebus sight-puns, and +10 Hangman idioms with zero malformed entries', () => {
    const conns = getVol5BonusConnectionsBoards();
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
    const v5Conn: ConnectionsData = { ...conns[0], id: 'v5-p08-connections' };
    expect(getVol5ConnectionsReplayPool(v5Conn)).toHaveLength(4);

    const rebuses = getVol5BonusRebusItems();
    expect(rebuses).toHaveLength(5);
    expect(new Set(rebuses.map((r) => r.id)).size).toBe(5);
    for (const item of rebuses) {
      expect(item.primaryText.trim().length).toBeGreaterThan(0);
      expect(item.acceptedAnswers.length).toBeGreaterThanOrEqual(1);
      expect(item.hint.trim().length).toBeGreaterThan(0);
      expect(item.revealNote.trim().length).toBeGreaterThan(0);
    }
    const v5Rebus: RebusData = {
      id: 'v5-p09-rebus',
      kind: 'rebus',
      title: 'Vol 5 Rebus',
      subtitle: 'Primary',
      items: [rebuses[0]],
    };
    const rebusPool = getVol5RebusReplayPool(v5Rebus);
    expect(rebusPool).toHaveLength(2);
    expect(rebusPool[1].items).toHaveLength(5);

    const hangmans = getVol5BonusHangmanEntries();
    expect(hangmans).toHaveLength(10);
    expect(new Set(hangmans.map((h) => h.id)).size).toBe(10);
    for (const h of hangmans) {
      expect(h.phrase).toBe(h.phrase.toUpperCase());
      expect(h.category.trim().length).toBeGreaterThan(0);
      expect(h.hint.trim().length).toBeGreaterThan(0);
      expect(h.flavorNote.trim().length).toBeGreaterThan(0);
    }
    const v5Hangman: HangmanData = {
      id: 'v5-p07-hangman',
      kind: 'hangman',
      title: 'Observatory Hangman',
      subtitle: 'Primary',
      maxWrongGuesses: 6,
      stageImageUrls: [],
      entries: [
        {
          id: 'v5-hm00-seed',
          phrase: 'CLOUD NINE',
          category: 'Sky',
          hint: 'Pure bliss.',
          flavorNote: 'Up above the dome!',
        },
      ],
    };
    expect(getVol5HangmanReplayData(v5Hangman).entries).toHaveLength(11);
    const nonV5Hangman: HangmanData = { ...v5Hangman, id: 'v4-p07-hangman' };
    expect(getVol5HangmanReplayData(nonV5Hangman).entries).toHaveLength(1);
  });
});
