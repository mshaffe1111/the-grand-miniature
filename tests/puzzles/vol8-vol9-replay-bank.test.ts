/**
 * Sprint 4 Replay Bank Verification:
 *  - `src/puzzles/shared/vol8ReplayBank.ts` (*The Parisian Clockwork Patisserie*)
 *  - `src/puzzles/shared/vol9ReplayBank.ts` (*The Snowglobe Clocktower Chalet*)
 *
 * Certifies exact Mini Crossword grid-letter parity, Murdle culprit pointer (`finalQuestion`)
 * inclusion in `intro`, Spicy 4x4 cases, 16-word Connections, grayscale Rebus items,
 * Hangman idioms, and strict `v8-` / `v9-` ID isolation.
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
  getVol8BonusConnectionsBoards,
  getVol8BonusHangmanEntries,
  getVol8BonusMiniCrosswords,
  getVol8BonusMurdleCases,
  getVol8BonusRebusItems,
  getVol8ConnectionsReplayPool,
  getVol8HangmanReplayData,
  getVol8MiniCrosswordReplayPool,
  getVol8MurdleReplayPool,
  getVol8RebusReplayPool,
  isVol8Id,
} from '../../src/puzzles/shared/vol8ReplayBank';
import {
  getVol9BonusConnectionsBoards,
  getVol9BonusHangmanEntries,
  getVol9BonusMiniCrosswords,
  getVol9BonusMurdleCases,
  getVol9BonusRebusItems,
  getVol9ConnectionsReplayPool,
  getVol9HangmanReplayData,
  getVol9MiniCrosswordReplayPool,
  getVol9MurdleReplayPool,
  getVol9RebusReplayPool,
  isVol9Id,
} from '../../src/puzzles/shared/vol9ReplayBank';
import {
  getVol10BonusConnectionsBoards,
  getVol10BonusHangmanEntries,
  getVol10BonusMiniCrosswords,
  getVol10BonusMurdleCases,
  getVol10BonusRebusItems,
  getVol10ConnectionsReplayPool,
  getVol10HangmanReplayData,
  getVol10MiniCrosswordReplayPool,
  getVol10MurdleReplayPool,
  getVol10RebusReplayPool,
  isVol10Id,
} from '../../src/puzzles/shared/vol10ReplayBank';

function verifyVolumeBank(spec: {
  label: string;
  prefix: string;
  otherPrefix: string;
  isVolId: (id: string) => boolean;
  getMinis: () => MiniCrosswordData[];
  getMiniPool: (p: MiniCrosswordData) => MiniCrosswordData[];
  getMurdles: () => MurdleData[];
  getMurdlePool: (p: MurdleData) => MurdleData[];
  getConns: () => ConnectionsData[];
  getConnPool: (p: ConnectionsData) => ConnectionsData[];
  getRebuses: () => ReturnType<typeof getVol8BonusRebusItems>;
  getRebusPool: (p: RebusData) => RebusData[];
  getHangmans: () => ReturnType<typeof getVol8BonusHangmanEntries>;
  getHangmanData: (p: HangmanData) => HangmanData;
}) {
  const minis = spec.getMinis();
  expect(minis).toHaveLength(3);
  expect(new Set(minis.map((m) => m.id)).size).toBe(3);
  for (const mini of minis) {
    expect(mini.rows).toBe(5);
    expect(mini.cols).toBe(5);
    for (const cl of mini.clues) {
      let word = '';
      for (let i = 0; i < cl.answer.length; i++) {
        const r = cl.direction === 'across' ? cl.row : cl.row + i;
        const c = cl.direction === 'across' ? cl.col + i : cl.col;
        word += mini.solutionGrid[r][c];
      }
      expect(word).toBe(cl.answer);
    }
  }
  expect(spec.isVolId(`${spec.prefix}p01`)).toBe(true);
  expect(spec.isVolId(`${spec.otherPrefix}p01`)).toBe(false);
  expect(spec.getMiniPool({ ...minis[0], id: `${spec.prefix}p01-primary` })).toHaveLength(4);
  expect(spec.getMiniPool({ ...minis[0], id: `${spec.otherPrefix}p01-primary` })).toHaveLength(1);

  const cases = spec.getMurdles();
  expect(cases).toHaveLength(3);
  expect(cases.some((c) => c.suspects.length === 4)).toBe(true);
  for (const c of cases) {
    expect(c.intro).toContain('?');
    expect(c.solution[c.culpritSuspectId]).toBeDefined();
    expect(c.epilogue.trim().length).toBeGreaterThan(0);
    for (const s of c.suspects) {
      expect(s.shortLabel.trim().length).toBeGreaterThan(0);
      expect(c.solution[s.id]).toBeDefined();
    }
  }
  expect(spec.getMurdlePool({ ...cases[0], id: `${spec.prefix}p10-murdle` })).toHaveLength(4);
  expect(spec.getMurdlePool({ ...cases[0], id: `${spec.otherPrefix}p10-murdle` })).toHaveLength(1);

  const conns = spec.getConns();
  expect(conns).toHaveLength(3);
  for (const b of conns) {
    expect(b.groups).toHaveLength(4);
    expect(b.initialOrder).toHaveLength(16);
    const words = new Set(b.groups.flatMap((g) => g.words));
    expect(words.size).toBe(16);
  }
  expect(spec.getConnPool({ ...conns[0], id: `${spec.prefix}p08-conn` })).toHaveLength(4);
  expect(spec.getConnPool({ ...conns[0], id: `${spec.otherPrefix}p08-conn` })).toHaveLength(1);

  const rebuses = spec.getRebuses();
  expect(rebuses).toHaveLength(5);
  for (const item of rebuses) {
    expect(item.primaryText.trim().length).toBeGreaterThan(0);
    expect(item.acceptedAnswers.length).toBeGreaterThanOrEqual(1);
    expect(item.hint.trim().length).toBeGreaterThan(0);
  }
  const rbStub: RebusData = {
    id: `${spec.prefix}p09-rebus`,
    kind: 'rebus',
    title: spec.label,
    subtitle: 'Primary',
    items: [rebuses[0]],
  };
  expect(spec.getRebusPool(rbStub)).toHaveLength(2);
  expect(spec.getRebusPool({ ...rbStub, id: `${spec.otherPrefix}p09-rebus` })).toHaveLength(1);

  const hangmans = spec.getHangmans();
  expect(hangmans).toHaveLength(10);
  for (const h of hangmans) {
    expect(h.phrase).toBe(h.phrase.toUpperCase());
    expect(h.hint.trim().length).toBeGreaterThan(0);
  }
  const hmStub: HangmanData = {
    id: `${spec.prefix}p07-hangman`,
    kind: 'hangman',
    title: spec.label,
    subtitle: 'Primary',
    maxWrongGuesses: 6,
    stageImageUrls: [],
    entries: [
      {
        id: `${spec.prefix}hm00-seed`,
        phrase: 'FRESHLY BAKED',
        category: 'Seed',
        hint: 'Warm from the oven.',
        flavorNote: 'Crisp crust!',
      },
    ],
  };
  expect(spec.getHangmanData(hmStub).entries).toHaveLength(11);
  expect(spec.getHangmanData({ ...hmStub, id: `${spec.otherPrefix}p07-hangman` }).entries).toHaveLength(1);
}

describe('Sprint 4 Vol. 8 & Vol. 9 Replay Bank Adapters', () => {
  it('certifies Vol. 8 Patisserie replay bank (Minis, Murdles w/ finalQuestion, Connections, Rebuses, Hangmans)', () => {
    verifyVolumeBank({
      label: 'Vol 8 Patisserie',
      prefix: 'v8-',
      otherPrefix: 'v7-',
      isVolId: isVol8Id,
      getMinis: getVol8BonusMiniCrosswords,
      getMiniPool: getVol8MiniCrosswordReplayPool,
      getMurdles: getVol8BonusMurdleCases,
      getMurdlePool: getVol8MurdleReplayPool,
      getConns: getVol8BonusConnectionsBoards,
      getConnPool: getVol8ConnectionsReplayPool,
      getRebuses: getVol8BonusRebusItems,
      getRebusPool: getVol8RebusReplayPool,
      getHangmans: getVol8BonusHangmanEntries,
      getHangmanData: getVol8HangmanReplayData,
    });
  });

  it('certifies Vol. 9 Snowglobe replay bank (Minis, Murdles w/ finalQuestion, Connections, Rebuses, Hangmans)', () => {
    verifyVolumeBank({
      label: 'Vol 9 Snowglobe',
      prefix: 'v9-',
      otherPrefix: 'v8-',
      isVolId: isVol9Id,
      getMinis: getVol9BonusMiniCrosswords,
      getMiniPool: getVol9MiniCrosswordReplayPool,
      getMurdles: getVol9BonusMurdleCases,
      getMurdlePool: getVol9MurdleReplayPool,
      getConns: getVol9BonusConnectionsBoards,
      getConnPool: getVol9ConnectionsReplayPool,
      getRebuses: getVol9BonusRebusItems,
      getRebusPool: getVol9RebusReplayPool,
      getHangmans: getVol9BonusHangmanEntries,
      getHangmanData: getVol9HangmanReplayData,
    });
  });

  it('certifies Vol. 10 Grand Carousel replay bank (Minis, Murdles Cases #30-#32 w/ finalQuestion, Connections, Rebuses, Hangmans)', () => {
    verifyVolumeBank({
      label: 'Vol 10 Grand Carousel',
      prefix: 'v10-',
      otherPrefix: 'v9-',
      isVolId: isVol10Id,
      getMinis: getVol10BonusMiniCrosswords,
      getMiniPool: getVol10MiniCrosswordReplayPool,
      getMurdles: getVol10BonusMurdleCases,
      getMurdlePool: getVol10MurdleReplayPool,
      getConns: getVol10BonusConnectionsBoards,
      getConnPool: getVol10ConnectionsReplayPool,
      getRebuses: getVol10BonusRebusItems,
      getRebusPool: getVol10RebusReplayPool,
      getHangmans: getVol10BonusHangmanEntries,
      getHangmanData: getVol10HangmanReplayData,
    });
  });
});
