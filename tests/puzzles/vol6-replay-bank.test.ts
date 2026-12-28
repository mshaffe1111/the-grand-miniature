/**
 * Sprint 4 Isolated Pre-Stage Tests: `src/puzzles/shared/vol6ReplayBank.ts`
 * Consumes `content/vol6/vol6-replay-bank.json` (*The Sunken Lighthouse Library*):
 *  - +3 maritime-library 5x5 Mini Crosswords
 *  - +3 Sunken Lighthouse Murdles incl. Spicy 4x4 Case #16 Abyssal Study Conspiracy
 *  - +3 Connections boards
 *  - +5 grayscale-solvable Rebus sight-puns
 *  - +10 fresh maritime & bookish Hangman idioms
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
  getVol6BonusConnectionsBoards,
  getVol6BonusHangmanEntries,
  getVol6BonusMiniCrosswords,
  getVol6BonusMurdleCases,
  getVol6BonusRebusItems,
  getVol6ConnectionsReplayPool,
  getVol6HangmanReplayData,
  getVol6MiniCrosswordReplayPool,
  getVol6MurdleReplayPool,
  getVol6RebusReplayPool,
  isVol6Id,
} from '../../src/puzzles/shared/vol6ReplayBank';

describe('Sprint 4 Vol. 6 Replay Bank Adapter (vol6ReplayBank.ts)', () => {
  it('converts all +3 maritime-library 5x5 Mini Crosswords with exact grid letters and scopes cleanly to v6- IDs', () => {
    const minis = getVol6BonusMiniCrosswords();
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

    expect(isVol6Id('v6-p01-mini')).toBe(true);
    expect(isVol6Id('v5-p01-mini')).toBe(false);
    const v6Stub: MiniCrosswordData = { ...minis[0], id: 'v6-p01-primary' };
    expect(getVol6MiniCrosswordReplayPool(v6Stub)).toHaveLength(4);
    const nonV6Stub: MiniCrosswordData = { ...minis[0], id: 'v5-p01-primary' };
    expect(getVol6MiniCrosswordReplayPool(nonV6Stub)).toHaveLength(1);
  });

  it('converts all +3 Sunken Lighthouse Murdles including Spicy 4x4 Case #16 Abyssal Study Conspiracy', () => {
    const cases = getVol6BonusMurdleCases();
    expect(cases).toHaveLength(3);
    expect(new Set(cases.map((c) => c.id)).size).toBe(3);

    const case16 = cases.find((c) => c.id === 'v6-murdle04-abyssal-vault-4x4');
    expect(case16).toBeDefined();
    expect(case16!.suspects).toHaveLength(4);
    expect(case16!.items).toHaveLength(4);
    expect(case16!.locations).toHaveLength(4);
    expect(case16!.clues).toHaveLength(5);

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

    const v6Murdle: MurdleData = { ...cases[0], id: 'v6-p10-murdle' };
    expect(getVol6MurdleReplayPool(v6Murdle)).toHaveLength(4);
    const nonV6Murdle: MurdleData = { ...cases[0], id: 'v5-p10-murdle' };
    expect(getVol6MurdleReplayPool(nonV6Murdle)).toHaveLength(1);
  });

  it('converts all +3 Connections boards, +5 Rebus sight-puns, and +10 Hangman idioms with zero malformed entries', () => {
    const conns = getVol6BonusConnectionsBoards();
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
    const v6Conn: ConnectionsData = { ...conns[0], id: 'v6-p08-connections' };
    expect(getVol6ConnectionsReplayPool(v6Conn)).toHaveLength(4);

    const rebuses = getVol6BonusRebusItems();
    expect(rebuses).toHaveLength(5);
    expect(new Set(rebuses.map((r) => r.id)).size).toBe(5);
    for (const item of rebuses) {
      expect(item.primaryText.trim().length).toBeGreaterThan(0);
      expect(item.acceptedAnswers.length).toBeGreaterThanOrEqual(1);
      expect(item.hint.trim().length).toBeGreaterThan(0);
      expect(item.revealNote.trim().length).toBeGreaterThan(0);
    }
    const v6Rebus: RebusData = {
      id: 'v6-p09-rebus',
      kind: 'rebus',
      title: 'Vol 6 Rebus',
      subtitle: 'Primary',
      items: [rebuses[0]],
    };
    const rebusPool = getVol6RebusReplayPool(v6Rebus);
    expect(rebusPool).toHaveLength(2);
    expect(rebusPool[1].items).toHaveLength(5);

    const hangmans = getVol6BonusHangmanEntries();
    expect(hangmans).toHaveLength(10);
    expect(new Set(hangmans.map((h) => h.id)).size).toBe(10);
    for (const h of hangmans) {
      expect(h.phrase).toBe(h.phrase.toUpperCase());
      expect(h.category.trim().length).toBeGreaterThan(0);
      expect(h.hint.trim().length).toBeGreaterThan(0);
      expect(h.flavorNote.trim().length).toBeGreaterThan(0);
    }
    const v6Hangman: HangmanData = {
      id: 'v6-p07-hangman',
      kind: 'hangman',
      title: 'Lighthouse Hangman',
      subtitle: 'Primary',
      maxWrongGuesses: 6,
      stageImageUrls: [],
      entries: [
        {
          id: 'v6-hm00-seed',
          phrase: 'STEADY AS SHE GOES',
          category: 'Helm',
          hint: 'Hold the course.',
          flavorNote: 'Calm helm in deep fog!',
        },
      ],
    };
    expect(getVol6HangmanReplayData(v6Hangman).entries).toHaveLength(11);
    const nonV6Hangman: HangmanData = { ...v6Hangman, id: 'v5-p07-hangman' };
    expect(getVol6HangmanReplayData(nonV6Hangman).entries).toHaveLength(1);
  });
});
