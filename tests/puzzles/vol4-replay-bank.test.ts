/**
 * Sprint 4 Isolated Pre-Stage Tests:
 *  - `src/puzzles/shared/vol4ReplayBank.ts` (`content/vol4/vol4-replay-bank.json`)
 *  - `src/puzzles/shared/arcadeExtraBank.ts` (`content/arcade/arcade-living-wit.json`)
 *
 * Certifies exact structural conversion, unique IDs, non-empty copy, 4x4 Murdle Case #08,
 * 5x5 railway Mini Crosswords, Connections, Rebus sight-puns, 12 Hangman idioms,
 * all 5 Brass Arcade living-wit sets, and +4 extra Cross-Wordle & Clockwork Jumble boards.
 */
import { describe, expect, it } from 'vitest';
import type {
  ClockworkJumbleData,
  ConnectionsData,
  CrossWordleData,
  HangmanData,
  MiniCrosswordData,
  MurdleData,
  RebusData,
} from '../../src/contracts';
import {
  getArcadeBonusClockworkJumbleBoards,
  getArcadeBonusCrossWordleBoards,
  getArcadeExtraClockworkJumblePool,
  getArcadeExtraCrossWordlePool,
  getArcadeLivingWitByType,
  getArcadeLivingWitEntries,
  type ArcadeGameKind,
} from '../../src/puzzles/shared/arcadeExtraBank';
import {
  getVol4BonusConnectionsBoards,
  getVol4BonusHangmanEntries,
  getVol4BonusMiniCrosswords,
  getVol4BonusMurdleCases,
  getVol4BonusRebusItems,
  getVol4ConnectionsReplayPool,
  getVol4HangmanReplayData,
  getVol4MiniCrosswordReplayPool,
  getVol4MurdleReplayPool,
  getVol4RebusReplayPool,
  isVol4Id,
} from '../../src/puzzles/shared/vol4ReplayBank';

describe('Sprint 4 Vol. 4 Replay Bank Adapter (vol4ReplayBank.ts)', () => {
  it('converts all +4 railway 5x5 Mini Crosswords cleanly with matching clue coordinates and letters', () => {
    const minis = getVol4BonusMiniCrosswords();
    expect(minis).toHaveLength(4);
    expect(new Set(minis.map((m) => m.id)).size).toBe(4);

    for (const mini of minis) {
      expect(mini.kind).toBe('mini-crossword');
      expect(mini.rows).toBe(5);
      expect(mini.cols).toBe(5);
      expect(mini.solutionGrid).toHaveLength(5);
      expect(mini.title.trim().length).toBeGreaterThan(0);
      expect(mini.authorNote.trim().length).toBeGreaterThan(0);
      expect(mini.clues.length).toBeGreaterThanOrEqual(8);

      for (const cl of mini.clues) {
        expect(cl.clue.trim().length).toBeGreaterThan(0);
        expect(cl.answer.length).toBeGreaterThanOrEqual(3);
        let gridWord = '';
        for (let i = 0; i < cl.answer.length; i++) {
          const r = cl.direction === 'across' ? cl.row : cl.row + i;
          const c = cl.direction === 'across' ? cl.col + i : cl.col;
          gridWord += mini.solutionGrid[r][c];
        }
        expect(gridWord).toBe(cl.answer);
      }
    }

    // Pooling applies ONLY to Vol 4 IDs (non-Vol.4 untouched)
    const v4Stub: MiniCrosswordData = { ...minis[0], id: 'v4-p01-primary-mini' };
    expect(getVol4MiniCrosswordReplayPool(v4Stub)).toHaveLength(5);
    const v1Stub: MiniCrosswordData = { ...minis[0], id: 'p01-mini-crossword' };
    expect(getVol4MiniCrosswordReplayPool(v1Stub)).toHaveLength(1);
    expect(isVol4Id('v4-p01')).toBe(true);
    expect(isVol4Id('v3-p01')).toBe(false);
  });

  it('converts all +3 Midnight Express Murdles including Spicy 4x4 Case #08 Sleeper Car Sabotage', () => {
    const cases = getVol4BonusMurdleCases();
    expect(cases).toHaveLength(3);
    expect(new Set(cases.map((c) => c.id)).size).toBe(3);

    const case08 = cases.find((c) => c.id === 'v4-murdle04-sleeper-car-4x4');
    expect(case08).toBeDefined();
    expect(case08!.suspects).toHaveLength(4);
    expect(case08!.items).toHaveLength(4);
    expect(case08!.locations).toHaveLength(4);
    expect(case08!.clues.length).toBe(5);

    for (const c of cases) {
      expect(c.kind).toBe('murdle');
      expect(c.suspects.length).toBe(c.items.length);
      expect(c.suspects.length).toBe(c.locations.length);
      expect(c.culpritSuspectId).toBeTruthy();
      expect(c.solution[c.culpritSuspectId]).toBeDefined();
      expect(c.epilogue.trim().length).toBeGreaterThan(0);
      for (const s of c.suspects) {
        expect(s.shortLabel.trim().length).toBeGreaterThan(0);
        expect(c.solution[s.id]).toBeDefined();
      }
    }

    const primaryMurdle: MurdleData = { ...cases[0], id: 'v4-p10-murdle' };
    expect(getVol4MurdleReplayPool(primaryMurdle)).toHaveLength(4);
    const nonV4Murdle: MurdleData = { ...cases[0], id: 'p10-murdle' };
    expect(getVol4MurdleReplayPool(nonV4Murdle)).toHaveLength(1);
  });

  it('converts all +4 Connections boards, +6 Rebus sight-puns, and +12 Hangman idioms with zero malformed entries', () => {
    const conns = getVol4BonusConnectionsBoards();
    expect(conns).toHaveLength(4);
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
    const v4Conn: ConnectionsData = { ...conns[0], id: 'v4-p08-connections' };
    expect(getVol4ConnectionsReplayPool(v4Conn)).toHaveLength(5);

    const rebuses = getVol4BonusRebusItems();
    expect(rebuses).toHaveLength(6);
    expect(new Set(rebuses.map((r) => r.id)).size).toBe(6);
    for (const item of rebuses) {
      expect(item.primaryText.trim().length).toBeGreaterThan(0);
      expect(item.acceptedAnswers.length).toBeGreaterThanOrEqual(1);
      expect(item.hint.trim().length).toBeGreaterThan(0);
      expect(item.revealNote.trim().length).toBeGreaterThan(0);
    }
    const v4Rebus: RebusData = {
      id: 'v4-p09-rebus',
      kind: 'rebus',
      title: 'Vol 4 Rebus',
      subtitle: 'Primary',
      items: [rebuses[0]],
    };
    const rebusPool = getVol4RebusReplayPool(v4Rebus);
    expect(rebusPool).toHaveLength(2);
    // [P1][V4-REBUS-BONUS-3-DUPES]: Deduplicates against primary items (rebuses[0]) and Vol. 3 I UNDERSTAND
    expect(rebusPool[1].items).toHaveLength(4);
    expect(rebusPool[1].items.some((item) => item.id === rebuses[0].id)).toBe(false);
    expect(
      rebusPool[1].items.some((item) =>
        item.acceptedAnswers.some((a) => a.toUpperCase().replace(/[^A-Z]/g, '') === 'IUNDERSTAND'),
      ),
    ).toBe(false);

    const hangmanEntries = getVol4BonusHangmanEntries();
    expect(hangmanEntries).toHaveLength(12);
    expect(new Set(hangmanEntries.map((h) => h.id)).size).toBe(12);
    for (const h of hangmanEntries) {
      expect(h.phrase).toBe(h.phrase.toUpperCase());
      expect(h.phrase.replace(/[^A-Z]/g, '').length).toBeGreaterThanOrEqual(6);
      expect(h.category.trim().length).toBeGreaterThan(0);
      expect(h.hint.trim().length).toBeGreaterThan(0);
      expect(h.flavorNote.trim().length).toBeGreaterThan(0);
    }
    const v4Hangman: HangmanData = {
      id: 'v4-p07-hangman',
      kind: 'hangman',
      title: 'Express Hangman',
      subtitle: 'Primary',
      maxWrongGuesses: 6,
      stageImageUrls: [],
      entries: [
        {
          id: 'v4-hm00-seed',
          phrase: 'ALL ABOARD',
          category: 'Express',
          hint: 'Conductor call.',
          flavorNote: 'Departure whistle!',
        },
      ],
    };
    const expanded = getVol4HangmanReplayData(v4Hangman);
    expect(expanded.entries).toHaveLength(13);
    const nonV4Hangman: HangmanData = { ...v4Hangman, id: 'p07-hangman' };
    expect(getVol4HangmanReplayData(nonV4Hangman).entries).toHaveLength(1);
  });
});

describe('Sprint 4 Brass Arcade Living-Wit & Extra Bank Adapter (arcadeExtraBank.ts)', () => {
  it('exposes all 5 Brass Arcade living-wit sets with complete non-empty editorial voice fields', () => {
    const entries = getArcadeLivingWitEntries();
    expect(entries).toHaveLength(5);

    const expectedKinds: ArcadeGameKind[] = [
      'clockwork-bridges',
      'gilded-calcudoku',
      'lantern-gallery',
      'cross-wordle',
      'clockwork-jumble',
    ];
    for (const kind of expectedKinds) {
      const entry = getArcadeLivingWitByType(kind);
      expect(entry).not.toBeNull();
      expect(entry!.stampLabel.length).toBeGreaterThan(0);
      expect(entry!.stampLabel.length).toBeLessThanOrEqual(12);
      expect(entry!.primaryMarginReaction.trim().length).toBeGreaterThan(0);
      expect(entry!.tieredSolveReactions.fastSolve.trim().length).toBeGreaterThan(0);
      expect(entry!.tieredSolveReactions.cleanSolve.trim().length).toBeGreaterThan(0);
      expect(entry!.tieredSolveReactions.grittySolve.trim().length).toBeGreaterThan(0);
      expect(entry!.nonSpoilerRetryLine.trim().length).toBeGreaterThan(0);
      expect(entry!.streakQuips.streak3.trim().length).toBeGreaterThan(0);
      expect(entry!.streakQuips.streak5.trim().length).toBeGreaterThan(0);
      expect(entry!.idleDeskNudge.trim().length).toBeGreaterThan(0);
    }
  });

  it('converts +24 extra Cross-Wordle boards (cw24-09..32) and +24 extra Clockwork Jumble boards (cj-09..32) with valid math', () => {
    const cwBoards = getArcadeBonusCrossWordleBoards();
    expect(cwBoards).toHaveLength(24);
    expect(new Set(cwBoards.map((b) => b.id)).size).toBe(24);
    expect(cwBoards.slice(0, 8).map((b) => b.id)).toEqual([
      'cw24-09-atlas-acorn',
      'cw24-10-brave-north',
      'cw24-11-craft-cabin',
      'cw24-12-spark-drive',
      'cw24-13-score-slice',
      'cw24-14-broil-bring',
      'cw24-15-heart-hello',
      'cw24-16-blond-donut',
    ]);
    expect(cwBoards[8].id).toBe('cw24-17-latch-larva');
    expect(cwBoards[15].id).toBe('cw24-24-froth-finch');
    expect(cwBoards[16].id).toBe('cw24-25-scold-sheet');
    expect(cwBoards[23].id).toBe('cw24-32-squat-saint');

    for (const b of cwBoards) {
      expect(b.kind).toBe('cross-wordle');
      expect(b.rows).toBe(5);
      expect(b.cols).toBe(5);
      expect(b.startGrid).toHaveLength(5);
      expect(b.solutionGrid).toHaveLength(5);
      expect(b.parSwaps).toBeGreaterThanOrEqual(b.minSwaps);
      // Verify startGrid and solutionGrid contain identical letter multisets!
      const startLetters = b.startGrid.join('').replace(/#/g, '').split('').sort().join('');
      const solLetters = b.solutionGrid.join('').replace(/#/g, '').split('').sort().join('');
      expect(startLetters).toBe(solLetters);
      expect(startLetters).toHaveLength(21);

      // Verify every across & down word matches solutionGrid
      for (const a of b.words.across) {
        expect(b.solutionGrid[a.row!]).toBe(a.word);
      }
      for (const d of b.words.down) {
        const colWord = b.solutionGrid.map((row) => row[d.col!]).join('');
        expect(colWord).toBe(d.word);
      }
    }

    const cwPool = getArcadeExtraCrossWordlePool({ ...cwBoards[0], id: 'cw24-01-primary' } as CrossWordleData);
    expect(cwPool).toHaveLength(25);

    const cjBoards = getArcadeBonusClockworkJumbleBoards();
    expect(cjBoards).toHaveLength(24);
    expect(new Set(cjBoards.map((b) => b.id)).size).toBe(24);
    expect(cjBoards.slice(0, 8).map((b) => b.id)).toEqual([
      'cj-09-wind-up',
      'cj-10-all-set',
      'cj-11-on-a-roll',
      'cj-12-top-notch',
      'cj-13-sweet-spot',
      'cj-14-half-baked',
      'cj-15-well-bred',
      'cj-16-high-time',
    ]);
    expect(cjBoards[8].id).toBe('cj-17-fair-play');
    expect(cjBoards[15].id).toBe('cj-24-last-laugh');
    expect(cjBoards[16].id).toBe('cj-25-game-plan');
    expect(cjBoards[23].id).toBe('cj-32-grand-slam');

    for (const b of cjBoards) {
      expect(b.kind).toBe('clockwork-jumble');
      expect(b.words).toHaveLength(4);
      let circled = '';
      for (const w of b.words) {
        // Scramble must be exact anagram of word
        expect(w.scrambled.split('').sort().join('')).toBe(w.word.split('').sort().join(''));
        for (const idx of w.circledIndices) {
          circled += w.word[idx];
        }
      }
      // Circled letters must exactly anagram to punchline letters!
      const punchLetters = b.punchlineAnswer.replace(/[^A-Z]/g, '');
      expect(circled.split('').sort().join('')).toBe(punchLetters.split('').sort().join(''));
      expect(b.circledLetterBank.split('').sort().join('')).toBe(
        punchLetters.split('').sort().join(''),
      );
      expect(b.punchlinePattern.reduce((acc, n) => acc + n, 0)).toBe(punchLetters.length);
    }

    const cjPool = getArcadeExtraClockworkJumblePool({ ...cjBoards[0], id: 'cj-01-primary' } as ClockworkJumbleData);
    expect(cjPool).toHaveLength(25);
  });
});
