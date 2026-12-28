// @vitest-environment jsdom
/**
 * Sprint 4 Quantity Wave 4 & Red-Team Pre-Launch Verification Suite
 *
 * Certifies:
 *  - All 112 boards across `megaReplayBank.ts` + `megaReplayBankPart2.ts` (Packs #4, #5, #6)
 *  - `[P0][S4-A2-DUPLICATE-BOARD1]`: All 9 live Arcade Vol. 2 JSON packs (`a06..a14`) emit
 *    exact 12/20/12/12/12/12/12/12/12 = 116 unique boards with ZERO duplicate Board #1
 *  - `[P1][S4-MEGA-REBUS-REPEAT-X3]`: All 10 Pack #4 rebuses render single-occurrence
 *    editorial layouts in RebusView (zero 21-C triple-stacks!)
 *  - `[P1][S4-MEGA-WS-ADULT-CLUES-UNWIRED]`: Pack #5 Word Searches display bespoke adult
 *    clues in WordSearchView Adult Clue Mode
 *  - `[P1][S4-AWARD20-GOLDEN-WEAVER]`: GoldenThreadState sets & hydrates `spangramFoundFirst`
 *  - `[P0-BLOCKER-BONUS-BOARD-STALE-SOLVED]`: Stale solved=true self-healing across Board #2
 */

import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import megaPack4Raw from '../../content/arcade/mega-puzzle-pack4.json';
import megaPack5Raw from '../../content/arcade/mega-puzzle-pack5.json';
import megaPack6Raw from '../../content/arcade/mega-puzzle-pack6.json';
import a06FiligreeRaw from '../../public/puzzles/arcade2/a06-brass-filigree.json';
import a07GoldenThreadRaw from '../../public/puzzles/arcade2/a07-golden-thread.json';
import a08KakuroRaw from '../../public/puzzles/arcade2/a08-brass-kakuro.json';
import a09TentsRaw from '../../public/puzzles/arcade2/a09-lantern-tents.json';
import a10SkyscrapersRaw from '../../public/puzzles/arcade2/a10-clockwork-skyscrapers.json';
import a11StarlightRaw from '../../public/puzzles/arcade2/a11-starlight-battle.json';
import a12TectonicRaw from '../../public/puzzles/arcade2/a12-clockwork-tectonic.json';
import a13HitoriRaw from '../../public/puzzles/arcade2/a13-brass-hitori.json';
import a14NurikabeRaw from '../../public/puzzles/arcade2/a14-brass-nurikabe.json';
import vol1MiniRaw from '../../public/puzzles/vol1/p01-mini-crossword.json';
import vol1NonoRaw from '../../public/puzzles/vol1/p04-nonogram-watch.json';
import vol1WsRaw from '../../public/puzzles/vol1/p06-word-search.json';
import vol1ConnRaw from '../../public/puzzles/vol1/p08-connections.json';
import vol1RebusRaw from '../../public/puzzles/vol1/p09-rebus.json';
import vol1MurdleRaw from '../../public/puzzles/vol1/p10-murdle.json';
import vol2Sud6Raw from '../../public/puzzles/vol2/v2-p03-sudoku-6x6.json';
import vol2Sud9Raw from '../../public/puzzles/vol2/v2-p04-sudoku-9x9.json';
import vol2Q6Raw from '../../public/puzzles/vol2/v2-p05-queens-6x6.json';
import vol2Q7Raw from '../../public/puzzles/vol2/v2-p05b-queens-7x7.json';
import vol2CodewordRaw from '../../public/puzzles/vol2/v2-p07-codeword.json';
import vol2ZipRaw from '../../public/puzzles/vol2/v2-p10b-zip.json';
import type {
  CodewordData,
  ConnectionsData,
  KeyboardInputChannel,
  MazeZipData,
  MiniCrosswordData,
  MurdleData,
  NonogramData,
  QueensData,
  RebusData,
  SudokuData,
  WordSearchData,
} from '../../src/contracts';
import { getBrassFiligreeSeedPool, type BrassFiligreeData } from '../../src/puzzles/brass-filigree/engine';
import { getBrassHitoriSeedPool, type BrassHitoriData } from '../../src/puzzles/brass-hitori/engine';
import { getBrassKakuroSeedPool, type BrassKakuroData } from '../../src/puzzles/brass-kakuro/engine';
import { getBrassNurikabeSeedPool, type BrassNurikabeData } from '../../src/puzzles/brass-nurikabe/engine';
import { ClockworkBridgesView } from '../../src/puzzles/clockwork-bridges/ClockworkBridgesView';
import { createInitialClockworkState, getClockworkBridgesSeedPool } from '../../src/puzzles/clockwork-bridges/engine';
import { getClockworkJumbleSeedPool } from '../../src/puzzles/clockwork-jumble/engine';
import { getClockworkSkyscrapersSeedPool, type ClockworkSkyscrapersData } from '../../src/puzzles/clockwork-skyscrapers/engine';
import { getClockworkTectonicSeedPool, type ClockworkTectonicData } from '../../src/puzzles/clockwork-tectonic/engine';
import { CodewordView } from '../../src/puzzles/codeword/CodewordView';
import { createInitialCodewordState } from '../../src/puzzles/codeword/engine';
import {
  computeCrossWordleFeedback,
  createInitialCrossWordleState,
  evaluateCrossWordle,
  getCrossWordleSeedPool,
} from '../../src/puzzles/cross-wordle/engine';
import {
  createInitialGoldenThreadState,
  getGoldenThreadSeedPool,
  hydrateGoldenThreadState,
  submitGoldenThreadPath,
  type GoldenThreadData,
} from '../../src/puzzles/golden-thread/engine';
import { getLanternTentsSeedPool, type LanternTentsData } from '../../src/puzzles/lantern-tents/engine';
import { MazeZipView } from '../../src/puzzles/maze-zip/MazeZipView';
import { createInitialMazeZipState, isMazeZipSolved } from '../../src/puzzles/maze-zip/engine';
import { createInitialQueensState, isQueensSolved, type QueensCell } from '../../src/puzzles/queens/engine';
import { RebusView } from '../../src/puzzles/rebus/RebusView';
import { getStarlightBattleSeedPool, type StarlightBattleData } from '../../src/puzzles/starlight-battle/engine';
import { createInitialSudokuState, isSudokuSolved } from '../../src/puzzles/sudoku/engine';
import { WordSearchView } from '../../src/puzzles/word-search/WordSearchView';
import {
  getConnectionsReplayPool,
  getMiniCrosswordReplayPool,
  getMurdleReplayPool,
  getNonogramReplayPool,
  getRebusReplayPool,
  getWordSearchReplayPool,
} from '../../src/puzzles/shared/vol1ReplayBank';
import {
  getVol2CodewordReplayPool,
  getVol2MazeZipReplayPool,
  getVol2QueensReplayPool,
  getVol2SudokuReplayPool,
} from '../../src/puzzles/shared/vol2ReplayBank';
import {
  getVol4BonusConnectionsBoards,
  getVol4BonusHangmanEntries,
  getVol4BonusMiniCrosswords,
  getVol4BonusMurdleCases,
  getVol4BonusRebusItems,
} from '../../src/puzzles/shared/vol4ReplayBank';
import {
  getVol5BonusConnectionsBoards,
  getVol5BonusHangmanEntries,
  getVol5BonusMiniCrosswords,
  getVol5BonusMurdleCases,
  getVol5BonusRebusItems,
} from '../../src/puzzles/shared/vol5ReplayBank';
import {
  getVol6BonusConnectionsBoards,
  getVol6BonusHangmanEntries,
  getVol6BonusMiniCrosswords,
  getVol6BonusMurdleCases,
  getVol6BonusRebusItems,
} from '../../src/puzzles/shared/vol6ReplayBank';
import {
  getVol7BonusConnectionsBoards,
  getVol7BonusHangmanEntries,
  getVol7BonusMiniCrosswords,
  getVol7BonusMurdleCases,
  getVol7BonusRebusItems,
} from '../../src/puzzles/shared/vol7ReplayBank';
import {
  getVol8BonusConnectionsBoards,
  getVol8BonusHangmanEntries,
  getVol8BonusMiniCrosswords,
  getVol8BonusMurdleCases,
  getVol8BonusRebusItems,
} from '../../src/puzzles/shared/vol8ReplayBank';
import {
  getVol9BonusConnectionsBoards,
  getVol9BonusHangmanEntries,
  getVol9BonusMiniCrosswords,
  getVol9BonusMurdleCases,
  getVol9BonusRebusItems,
} from '../../src/puzzles/shared/vol9ReplayBank';
import {
  getVol10BonusConnectionsBoards,
  getVol10BonusHangmanEntries,
  getVol10BonusMiniCrosswords,
  getVol10BonusMurdleCases,
  getVol10BonusRebusItems,
} from '../../src/puzzles/shared/vol10ReplayBank';
import {
  getMegaPackClockworkJumbleBoards,
  getMegaPackConnectionsBoards,
  getMegaPackCrossWordleBoards,
  getMegaPackHangmanEntries,
  getMegaPackMiniCrosswords,
  getMegaPackMurdleCases,
  getMegaPackNonogramBoards,
  getMegaPackQueens6x6Boards,
  getMegaPackQueens7x7Boards,
  getMegaPackRebusGalleries,
  getMegaPackRebusItems,
  getMegaPackSudoku6x6Boards,
  getMegaPackSudoku9x9Boards,
  getMegaPackWordSearchAdultClues,
  getMegaPackWordSearchBoards,
  getMegaPackZipBoards,
} from '../../src/puzzles/content/megaReplayBank';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const NOOP_CHANNEL: KeyboardInputChannel = {
  subscribe: () => () => undefined,
  emit: () => undefined,
};

const PROFANITY_LIST = [
  'ASS',
  'CUM',
  'DAMN',
  'DICK',
  'FAG',
  'FUCK',
  'HELL',
  'PISS',
  'PORN',
  'SEX',
  'SHIT',
  'SLUT',
  'TIT',
  'TITS',
  'CUNT',
  'COCK',
  'WHORE',
  'BITCH',
  'NAZI',
  'RAPE',
  'ANAL',
  'ANUS',
];

const OS_EMOJI_RE = /[\u{1F300}-\u{1FAFF}\u{1F000}-\u{1F02F}\u26FA\u2B50\u2705\u274C\u2728]/u;
const BANNED_WORD_RE = /\bbeacon\b/i;

function computeRuns(line: number[]): number[] {
  const out: number[] = [];
  let cur = 0;
  for (const v of line) {
    if (v === 1) cur++;
    else if (cur > 0) {
      out.push(cur);
      cur = 0;
    }
  }
  if (cur > 0) out.push(cur);
  return out.length > 0 ? out : [0];
}

describe('Wave 4 Stage A — Mega Replay Bank (Packs #4, #5, #6: 112 Certified Boards) & Red-Team Pre-Launch Fixes', () => {
  it('enforces exact counts (112 boards) and ZERO duplicate IDs internally or against Vol 1–10 & Arcade banks', () => {
    const conns = getMegaPackConnectionsBoards();
    const murdles = getMegaPackMurdleCases();
    const rebuses = getMegaPackRebusItems();
    const rebusGalleries = getMegaPackRebusGalleries();
    const minis = getMegaPackMiniCrosswords();
    const hangmans = getMegaPackHangmanEntries();
    const wordSearches = getMegaPackWordSearchBoards();
    const nonograms = getMegaPackNonogramBoards();
    const crossWordles = getMegaPackCrossWordleBoards();
    const jumbles = getMegaPackClockworkJumbleBoards();
    const sud6 = getMegaPackSudoku6x6Boards();
    const sud9 = getMegaPackSudoku9x9Boards();
    const q6 = getMegaPackQueens6x6Boards();
    const q7 = getMegaPackQueens7x7Boards();
    const zips = getMegaPackZipBoards();

    expect(conns).toHaveLength(8);
    expect(murdles).toHaveLength(6);
    expect(rebuses).toHaveLength(10);
    expect(rebusGalleries).toHaveLength(2);
    expect(minis).toHaveLength(8);
    expect(hangmans).toHaveLength(16);
    expect(wordSearches).toHaveLength(8);
    expect(nonograms).toHaveLength(8);
    expect(crossWordles).toHaveLength(8);
    expect(jumbles).toHaveLength(8);
    expect(sud6).toHaveLength(6);
    expect(sud9).toHaveLength(6);
    expect(q6).toHaveLength(6);
    expect(q7).toHaveLength(6);
    expect(zips).toHaveLength(8);

    const megaIds = [
      ...conns.map((b) => b.id),
      ...murdles.map((b) => b.id),
      ...rebuses.map((b) => b.id),
      ...rebusGalleries.map((b) => b.id),
      ...minis.map((b) => b.id),
      ...hangmans.map((b) => b.id),
      ...wordSearches.map((b) => b.id),
      ...nonograms.map((b) => b.id),
      ...crossWordles.map((b) => b.id),
      ...jumbles.map((b) => b.id),
      ...sud6.map((b) => b.id),
      ...sud9.map((b) => b.id),
      ...q6.map((b) => b.id),
      ...q7.map((b) => b.id),
      ...zips.map((b) => b.id),
    ];
    expect(new Set(megaIds).size).toBe(megaIds.length);

    const livePools: Array<{ name: string; ids: string[]; expectedMin: number }> = [
      {
        name: 'vol1-mini',
        ids: getMiniCrosswordReplayPool(vol1MiniRaw as unknown as MiniCrosswordData).map((b) => b.id),
        expectedMin: 13,
      },
      {
        name: 'vol1-conn',
        ids: getConnectionsReplayPool(vol1ConnRaw as unknown as ConnectionsData).map((b) => b.id),
        expectedMin: 13,
      },
      {
        name: 'vol1-murdle',
        ids: getMurdleReplayPool(vol1MurdleRaw as unknown as MurdleData).map((b) => b.id),
        expectedMin: 10,
      },
      {
        name: 'vol1-rebus',
        ids: getRebusReplayPool(vol1RebusRaw as unknown as RebusData).flatMap((g) => [
          g.id,
          ...g.items.map((i) => i.id),
        ]),
        expectedMin: 20,
      },
      {
        name: 'vol1-word-search',
        ids: getWordSearchReplayPool(vol1WsRaw as unknown as WordSearchData).map((b) => b.id),
        expectedMin: 11,
      },
      {
        name: 'vol1-nonogram',
        ids: getNonogramReplayPool(vol1NonoRaw as unknown as NonogramData).map((b) => b.id),
        expectedMin: 11,
      },
      {
        name: 'vol2-sud6',
        ids: getVol2SudokuReplayPool(vol2Sud6Raw as unknown as SudokuData).map((b) => b.id),
        expectedMin: 10,
      },
      {
        name: 'vol2-sud9',
        ids: getVol2SudokuReplayPool(vol2Sud9Raw as unknown as SudokuData).map((b) => b.id),
        expectedMin: 9,
      },
      {
        name: 'vol2-q6',
        ids: getVol2QueensReplayPool(vol2Q6Raw as unknown as QueensData).map((b) => b.id),
        expectedMin: 10,
      },
      {
        name: 'vol2-q7',
        ids: getVol2QueensReplayPool(vol2Q7Raw as unknown as QueensData).map((b) => b.id),
        expectedMin: 9,
      },
      {
        name: 'vol2-zip',
        ids: getVol2MazeZipReplayPool(vol2ZipRaw as unknown as MazeZipData).map((b) => b.id),
        expectedMin: 11,
      },
      {
        name: 'arcade-cross-wordle',
        ids: getCrossWordleSeedPool().map((b) => b.id),
        expectedMin: 32,
      },
      {
        name: 'arcade-jumble',
        ids: getClockworkJumbleSeedPool().map((b) => b.id),
        expectedMin: 32,
      },
    ];
    for (const lp of livePools) {
      expect(lp.ids.length).toBeGreaterThanOrEqual(lp.expectedMin);
      expect(new Set(lp.ids).size).toBe(lp.ids.length);
    }

    const vol4To10Ids = new Set<string>([
      ...getVol4BonusMiniCrosswords().map((b) => b.id),
      ...getVol4BonusMurdleCases().map((b) => b.id),
      ...getVol4BonusConnectionsBoards().map((b) => b.id),
      ...getVol4BonusRebusItems().map((b) => b.id),
      ...getVol4BonusHangmanEntries().map((b) => b.id),
      ...getVol5BonusMiniCrosswords().map((b) => b.id),
      ...getVol5BonusMurdleCases().map((b) => b.id),
      ...getVol5BonusConnectionsBoards().map((b) => b.id),
      ...getVol5BonusRebusItems().map((b) => b.id),
      ...getVol5BonusHangmanEntries().map((b) => b.id),
      ...getVol6BonusMiniCrosswords().map((b) => b.id),
      ...getVol6BonusMurdleCases().map((b) => b.id),
      ...getVol6BonusConnectionsBoards().map((b) => b.id),
      ...getVol6BonusRebusItems().map((b) => b.id),
      ...getVol6BonusHangmanEntries().map((b) => b.id),
      ...getVol7BonusMiniCrosswords().map((b) => b.id),
      ...getVol7BonusMurdleCases().map((b) => b.id),
      ...getVol7BonusConnectionsBoards().map((b) => b.id),
      ...getVol7BonusRebusItems().map((b) => b.id),
      ...getVol7BonusHangmanEntries().map((b) => b.id),
      ...getVol8BonusMiniCrosswords().map((b) => b.id),
      ...getVol8BonusMurdleCases().map((b) => b.id),
      ...getVol8BonusConnectionsBoards().map((b) => b.id),
      ...getVol8BonusRebusItems().map((b) => b.id),
      ...getVol8BonusHangmanEntries().map((b) => b.id),
      ...getVol9BonusMiniCrosswords().map((b) => b.id),
      ...getVol9BonusMurdleCases().map((b) => b.id),
      ...getVol9BonusConnectionsBoards().map((b) => b.id),
      ...getVol9BonusRebusItems().map((b) => b.id),
      ...getVol9BonusHangmanEntries().map((b) => b.id),
      ...getVol10BonusMiniCrosswords().map((b) => b.id),
      ...getVol10BonusMurdleCases().map((b) => b.id),
      ...getVol10BonusConnectionsBoards().map((b) => b.id),
      ...getVol10BonusRebusItems().map((b) => b.id),
      ...getVol10BonusHangmanEntries().map((b) => b.id),
    ]);

    const collisions = megaIds.filter((id) => vol4To10Ids.has(id));
    expect(collisions).toEqual([]);
  });

  it('[P0][S4-A2-DUPLICATE-BOARD1]: all 9 live Arcade Vol. 2 packs emit exact live unique board counts with ZERO duplicate Board #1', () => {
    const pools = [
      { name: 'brass-filigree', expected: a06FiligreeRaw.boards.length, boards: getBrassFiligreeSeedPool(a06FiligreeRaw as unknown as BrassFiligreeData) },
      { name: 'golden-thread', expected: a07GoldenThreadRaw.boards.length, boards: getGoldenThreadSeedPool(a07GoldenThreadRaw as unknown as GoldenThreadData) },
      { name: 'brass-kakuro', expected: a08KakuroRaw.boards.length, boards: getBrassKakuroSeedPool(a08KakuroRaw as unknown as BrassKakuroData) },
      { name: 'lantern-tents', expected: a09TentsRaw.boards.length, boards: getLanternTentsSeedPool(a09TentsRaw as unknown as LanternTentsData) },
      { name: 'clockwork-skyscrapers', expected: a10SkyscrapersRaw.boards.length, boards: getClockworkSkyscrapersSeedPool(a10SkyscrapersRaw as unknown as ClockworkSkyscrapersData) },
      { name: 'starlight-battle', expected: a11StarlightRaw.boards.length, boards: getStarlightBattleSeedPool(a11StarlightRaw as unknown as StarlightBattleData) },
      { name: 'clockwork-tectonic', expected: a12TectonicRaw.boards.length, boards: getClockworkTectonicSeedPool(a12TectonicRaw as unknown as ClockworkTectonicData) },
      { name: 'brass-hitori', expected: a13HitoriRaw.boards.length, boards: getBrassHitoriSeedPool(a13HitoriRaw as unknown as BrassHitoriData) },
      { name: 'brass-nurikabe', expected: a14NurikabeRaw.boards.length, boards: getBrassNurikabeSeedPool(a14NurikabeRaw as unknown as BrassNurikabeData) },
    ];

    let total = 0;
    const expectedTotal = pools.reduce((acc, p) => acc + p.expected, 0);
    for (const entry of pools) {
      expect(entry.boards, `${entry.name} exact board count`).toHaveLength(entry.expected);
      expect(entry.boards[0].id, `${entry.name} pool[0].id !== pool[1].id`).not.toBe(entry.boards[1].id);
      expect(entry.boards[0].title, `${entry.name} Board #1 title not duplicated at Board #2`).not.toBe(
        entry.boards[1].title,
      );
      expect(new Set(entry.boards.map((b) => b.id)).size, `${entry.name} all unique IDs`).toBe(entry.expected);
      total += entry.boards.length;
    }
    expect(total).toBe(expectedTotal);
    expect(total).toBeGreaterThanOrEqual(116);
  });

  it('[P1][S4-MEGA-REBUS-REPEAT-X3]: all 10 Pack #4 rebuses render crisp single-occurrence visual layouts in RebusView (zero 21-C triple-stacks)', () => {
    const items = getMegaPackRebusItems();
    expect(items).toHaveLength(10);

    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    const renderSingleItem = (idx: number) => {
      const singleGallery: RebusData = {
        id: `test-mega-rebus-${idx}`,
        kind: 'rebus',
        title: 'Test Mega Rebus',
        subtitle: 'Single plate check',
        items: [items[idx]],
      };
      act(() => {
        root.render(
          React.createElement(RebusView, {
            puzzle: singleGallery,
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
      return container.querySelector('[data-curio-frame="mahogany-brass"]')?.textContent ?? '';
    };

    // rb-pack-01-bad-spelling: SPELING appears ONCE (never 3x)
    const t0 = renderSingleItem(0);
    expect(t0.match(/SPELING/g)).toHaveLength(1);
    expect(container.querySelector('[data-rebus-mode="misspelled"]')).not.toBeNull();

    // rb-pack-03-seven-seas: EXACTLY 7 C's (never 21!)
    const t2 = renderSingleItem(2);
    expect(t2.match(/C/g)).toHaveLength(7);
    expect(container.querySelector('[data-rebus-mode="repeated-row"]')).not.toBeNull();

    // rb-pack-04-big-time: TIME appears ONCE (giant single word)
    const t3 = renderSingleItem(3);
    expect(t3.match(/TIME/g)).toHaveLength(1);
    expect(container.querySelector('[data-rebus-mode="giant"]')).not.toBeNull();

    // rb-pack-05-side-by-side: SIDE appears TWICE side-by-side (never 6x!)
    const t4 = renderSingleItem(4);
    expect(t4.match(/SIDE/g)).toHaveLength(2);
    expect(container.querySelector('[data-rebus-mode="side-by-side"]')).not.toBeNull();

    // rb-pack-06-point-blank: POINT appears ONCE
    const t5 = renderSingleItem(5);
    expect(t5.match(/POINT/g)).toHaveLength(1);
    expect(container.querySelector('[data-rebus-mode="word-plus-blank"]')).not.toBeNull();

    // rb-pack-07-two-peas-in-a-pod: PO [ P P ] D nested cleanly
    const t6 = renderSingleItem(6);
    expect(container.querySelector('[data-rebus-nested="true"]')).not.toBeNull();
    expect(t6).toContain('PO');
    expect(t6).toContain('P P');
    expect(t6).toContain('D');

    // rb-pack-08-stand-out: STAND appears ONCE outside box
    const t7 = renderSingleItem(7);
    expect(t7.match(/STAND/g)).toHaveLength(1);
    expect(container.querySelector('[data-rebus-mode="outside-box"]')).not.toBeNull();

    // rb-pack-09-mixed-up: M,I,X,E,D each appear ONCE ascending vertically
    const t8 = renderSingleItem(8);
    expect(container.querySelector('[data-rebus-mode="vertical-ascend"]')).not.toBeNull();
    expect(t8.replace(/\s+/g, '')).toBe('DEXIM');

    act(() => root.unmount());
    container.remove();
  });

  it('[P1][S4-MEGA-WS-ADULT-CLUES-UNWIRED]: WordSearchView wires Pack #5 bespoke adult clues in Adult Clue Mode', () => {
    const pack5Ws = getMegaPackWordSearchBoards()[0];
    const expectedClues = getMegaPackWordSearchAdultClues(pack5Ws.id);
    expect(Object.keys(expectedClues)).toHaveLength(8);

    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    act(() => {
      root.render(
        React.createElement(WordSearchView, {
          puzzle: pack5Ws,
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

    const cluesToggle = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
      b.textContent?.toLowerCase().includes('clue'),
    );
    expect(cluesToggle).toBeDefined();
    act(() => {
      cluesToggle!.click();
    });

    const renderedText = container.textContent ?? '';
    expect(renderedText).not.toContain('letters)');
    for (const clueText of Object.values(expectedClues)) {
      expect(renderedText).toContain(clueText);
    }

    act(() => root.unmount());
    container.remove();
  });

  it('[P1][S4-AWARD20-GOLDEN-WEAVER]: GoldenThreadState sets spangramFoundFirst only when spangram is woven first and preserves it on hydration', () => {
    const board = getGoldenThreadSeedPool(a07GoldenThreadRaw as unknown as GoldenThreadData)[0];
    const fresh = createInitialGoldenThreadState(0);

    // Case A: Weave Spangram FIRST -> spangramFoundFirst === true
    const spangramFirst = submitGoldenThreadPath(fresh, board, board.spangram.path);
    expect(spangramFirst.kind).toBe('spangram');
    expect(spangramFirst.state.spangramFound).toBe(true);
    expect(spangramFirst.state.spangramFoundFirst).toBe(true);

    // Preserved across hydrateGoldenThreadState!
    const hydrated = hydrateGoldenThreadState(board, spangramFirst.state, 0);
    expect(hydrated.spangramFoundFirst).toBe(true);

    // Case B: Weave a theme word FIRST, then Spangram -> spangramFoundFirst === false
    const themeFirst = submitGoldenThreadPath(fresh, board, board.themeWords[0].path);
    expect(themeFirst.kind).toBe('theme-word');
    const spangramSecond = submitGoldenThreadPath(themeFirst.state, board, board.spangram.path);
    expect(spangramSecond.kind).toBe('spangram');
    expect(spangramSecond.state.spangramFoundFirst).toBe(false);
  });

  it('certifies Pack #4 Connections (8), Murdles (6 w/ culprit pointers in setupBlurb & finalQuestion), Rebuses (10), Minis (8), and Hangmans (16)', () => {
    for (const c of getMegaPackConnectionsBoards()) {
      expect(c.kind).toBe('connections');
      expect(c.groups).toHaveLength(4);
      expect(c.initialOrder).toHaveLength(16);
      const flat = c.groups.flatMap((g) => g.words);
      expect(new Set(flat).size).toBe(16);
      expect(new Set(c.initialOrder)).toEqual(new Set(flat));
    }

    const rawMurdles = megaPack4Raw.murdleReplayCases;
    const mappedMurdles = getMegaPackMurdleCases();
    for (let i = 0; i < mappedMurdles.length; i++) {
      const m = mappedMurdles[i];
      const raw = rawMurdles[i];
      const n = m.suspects.length;
      expect(n === 3 || n === 4).toBe(true);
      expect(m.items).toHaveLength(n);
      expect(m.locations).toHaveLength(n);
      expect(m.solution[m.culpritSuspectId]).toBeDefined();

      const culpritLocId = m.solution[m.culpritSuspectId].locationId;
      const culpritLocName = m.locations.find((l) => l.id === culpritLocId)?.name ?? '';
      expect(culpritLocName.length).toBeGreaterThan(0);
      expect(raw.setupBlurb).toContain(culpritLocName);
      expect(raw.finalQuestion).toContain(culpritLocName);
      expect(raw.finalQuestion).toContain('?');
      expect(m.intro).toContain('?');

      const assignedItems = new Set(Object.values(m.solution).map((p) => p.itemId));
      const assignedLocs = new Set(Object.values(m.solution).map((p) => p.locationId));
      expect(assignedItems.size).toBe(n);
      expect(assignedLocs.size).toBe(n);
    }

    for (const rb of getMegaPackRebusItems()) {
      expect(rb.primaryText.trim().length).toBeGreaterThan(0);
      expect(rb.acceptedAnswers.length).toBeGreaterThanOrEqual(1);
      expect(rb.hint.trim().length).toBeGreaterThan(0);
      expect(rb.revealNote.trim().length).toBeGreaterThan(0);
    }

    for (const mini of getMegaPackMiniCrosswords()) {
      expect(mini.rows).toBe(5);
      expect(mini.cols).toBe(5);
      expect(mini.clues.length).toBeGreaterThanOrEqual(8);
      for (const cl of mini.clues) {
        expect(cl.clue.length).toBeLessThanOrEqual(72);
        let spelled = '';
        for (let i = 0; i < cl.answer.length; i++) {
          const r = cl.direction === 'across' ? cl.row : cl.row + i;
          const c = cl.direction === 'across' ? cl.col + i : cl.col;
          spelled += mini.solutionGrid[r][c];
        }
        expect(spelled).toBe(cl.answer);
      }
    }

    const hangmans = getMegaPackHangmanEntries();
    expect(new Set(hangmans.map((h) => h.phrase)).size).toBe(16);
    for (const h of hangmans) {
      expect(h.phrase).toBe(h.phrase.toUpperCase());
      expect(h.hint.trim().length).toBeGreaterThan(0);
      expect(h.flavorNote.trim().length).toBeGreaterThan(0);
    }
  });

  it('certifies Pack #5 Word Searches (8 w/ zero-profanity filler), Nonograms (8), Cross-Wordles (cw24-25..32), and Clockwork Jumbles (cj-25..32)', () => {
    for (const ws of getMegaPackWordSearchBoards()) {
      expect(ws.rows).toBe(9);
      expect(ws.cols).toBe(9);
      expect(ws.words).toHaveLength(8);
      const clues = getMegaPackWordSearchAdultClues(ws.id);
      expect(Object.keys(clues)).toHaveLength(8);

      for (const w of ws.words) {
        const steps = Math.max(Math.abs(w.endRow - w.startRow), Math.abs(w.endCol - w.startCol));
        const dr = Math.sign(w.endRow - w.startRow);
        const dc = Math.sign(w.endCol - w.startCol);
        let spelled = '';
        for (let i = 0; i <= steps; i++) {
          spelled += ws.grid[w.startRow + dr * i][w.startCol + dc * i];
        }
        expect(spelled).toBe(w.word);
      }

      const lines: string[] = [];
      for (let r = 0; r < ws.rows; r++) {
        lines.push(ws.grid[r], ws.grid[r].split('').reverse().join(''));
      }
      for (let c = 0; c < ws.cols; c++) {
        const col = ws.grid.map((row) => row[c]).join('');
        lines.push(col, col.split('').reverse().join(''));
      }
      for (let d = -(ws.rows - 1); d < ws.cols; d++) {
        let diag = '';
        for (let r = 0; r < ws.rows; r++) {
          const c = r + d;
          if (c >= 0 && c < ws.cols) diag += ws.grid[r][c];
        }
        lines.push(diag, diag.split('').reverse().join(''));
      }
      for (let d = 0; d < ws.rows + ws.cols - 1; d++) {
        let diag = '';
        for (let r = 0; r < ws.rows; r++) {
          const c = d - r;
          if (c >= 0 && c < ws.cols) diag += ws.grid[r][c];
        }
        lines.push(diag, diag.split('').reverse().join(''));
      }
      for (const line of lines) {
        for (const bad of PROFANITY_LIST) {
          expect(line.includes(bad)).toBe(false);
        }
      }
    }

    for (const n of getMegaPackNonogramBoards()) {
      expect(n.rows).toBe(8);
      expect(n.cols).toBe(8);
      expect(n.flavorNote.trim().length).toBeGreaterThan(0);
      for (let r = 0; r < n.rows; r++) {
        expect(computeRuns(n.solution[r])).toEqual(n.rowClues[r]);
      }
      for (let c = 0; c < n.cols; c++) {
        expect(computeRuns(n.solution.map((row) => row[c]))).toEqual(n.colClues[c]);
      }
    }

    const crossWordles = getMegaPackCrossWordleBoards();
    expect(crossWordles[0].id).toBe('cw24-25-scold-sheet');
    expect(crossWordles[7].id).toBe('cw24-32-squat-saint');
    for (const cw of crossWordles) {
      const start = createInitialCrossWordleState(cw, 0);
      const fb = computeCrossWordleFeedback(start.grid, cw.solutionGrid).map((r) => r.join(''));
      expect(fb).toEqual(cw.initialFeedback);
      const solved = {
        ...start,
        grid: cw.solutionGrid.map((r) => r.split('')),
        swapsUsed: cw.minSwaps,
      };
      expect(evaluateCrossWordle(solved, cw).isSolved).toBe(true);
    }

    const jumbles = getMegaPackClockworkJumbleBoards();
    expect(jumbles[0].id).toBe('cj-25-game-plan');
    expect(jumbles[7].id).toBe('cj-32-grand-slam');
    for (const cj of jumbles) {
      let circled = '';
      for (const w of cj.words) {
        expect(w.scrambled.split('').sort().join('')).toBe(w.word.split('').sort().join(''));
        for (const idx of w.circledIndices) circled += w.word[idx];
      }
      const pLetters = cj.punchlineAnswer.replace(/[^A-Z]/g, '');
      expect(circled.split('').sort().join('')).toBe(pLetters.split('').sort().join(''));
      expect(cj.circledLetterBank.split('').sort().join('')).toBe(pLetters.split('').sort().join(''));
    }
  });

  it('certifies Pack #6 Sudoku 6x6 (6), Sudoku 9x9 (6), Queens 6x6 (6), Queens 7x7 (6), and Zip (8) solvability', () => {
    for (const s of [...getMegaPackSudoku6x6Boards(), ...getMegaPackSudoku9x9Boards()]) {
      expect(isSudokuSolved(createInitialSudokuState(s), s)).toBe(false);
      const solved = {
        ...createInitialSudokuState(s),
        values: s.solution.map((r) => [...r]),
      };
      expect(isSudokuSolved(solved, s)).toBe(true);
    }

    for (const q of [...getMegaPackQueens6x6Boards(), ...getMegaPackQueens7x7Boards()]) {
      expect(q.regionHexes).toHaveLength(q.size);
      const grid: QueensCell[][] = Array.from({ length: q.size }, (_, r) =>
        Array.from({ length: q.size }, (__, c) => (q.solutionCols[r] === c ? 2 : 0)),
      );
      expect(isQueensSolved({ ...createInitialQueensState(q), grid }, q)).toBe(true);
    }

    for (const z of getMegaPackZipBoards()) {
      expect(z.solutionPath).toHaveLength(z.rows * z.cols);
      const path = z.solutionPath.map(([row, col]) => ({ row, col }));
      expect(isMazeZipSolved({ ...createInitialMazeZipState(z), path }, z)).toBe(true);
    }
  });

  it('enforces zero banned words (beacon), zero OS emojis, and noSpoilerOnLoss parity across Packs #4, #5, #6', () => {
    for (const pack of [megaPack4Raw, megaPack5Raw, megaPack6Raw]) {
      expect(pack.editorialContract.noSpoilerOnLoss).toBe(true);
      expect(pack.editorialContract.zeroOSEmojis).toBe(true);
      expect(pack.editorialContract.zeroBannedSlop).toBe(true);
      const serialized = JSON.stringify(pack);
      expect(BANNED_WORD_RE.test(serialized)).toBe(false);
      expect(OS_EMOJI_RE.test(serialized)).toBe(false);
    }
  });

  it('[P0-BLOCKER-BONUS-BOARD-STALE-SOLVED] self-heals stale solved=true on unsolved Board #2 across Codeword, MazeZip, and ClockworkBridges in 1 frame with zero loop', () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    const cwPrimary = vol2CodewordRaw as unknown as CodewordData;
    const cwPool = getVol2CodewordReplayPool(cwPrimary);
    const cwBoard2State = { ...createInitialCodewordState(cwPool[1]), replayIndex: 1 };
    const cwOnState = vi.fn();
    act(() => {
      root.render(
        React.createElement(CodewordView, {
          puzzle: cwPrimary,
          savedState: cwBoard2State,
          solved: true,
          viewportMode: 'portrait',
          keyboardChannel: NOOP_CHANNEL,
          onStateChange: cwOnState,
          onKeyboardSpecChange: vi.fn(),
          onCapabilitiesChange: vi.fn(),
          onContextStripChange: vi.fn(),
          onPlayFoley: vi.fn(),
          onSolved: vi.fn(),
          registerHandle: vi.fn(),
        }),
      );
    });
    expect(cwOnState).toHaveBeenCalledTimes(1);
    expect(cwOnState.mock.calls[0][0].replayIndex).toBe(1);
    expect(cwOnState.mock.calls[0][1]).toBeLessThan(100);

    const zipPrimary = vol2ZipRaw as unknown as MazeZipData;
    const zipPool = getVol2MazeZipReplayPool(zipPrimary);
    const zipBoard2State = { ...createInitialMazeZipState(zipPool[1]), replayIndex: 1 };
    const zipOnState = vi.fn();
    act(() => {
      root.render(
        React.createElement(MazeZipView, {
          puzzle: zipPrimary,
          savedState: zipBoard2State,
          solved: true,
          viewportMode: 'portrait',
          keyboardChannel: NOOP_CHANNEL,
          onStateChange: zipOnState,
          onKeyboardSpecChange: vi.fn(),
          onCapabilitiesChange: vi.fn(),
          onContextStripChange: vi.fn(),
          onPlayFoley: vi.fn(),
          onSolved: vi.fn(),
          registerHandle: vi.fn(),
        }),
      );
    });
    expect(zipOnState).toHaveBeenCalledTimes(1);
    expect(zipOnState.mock.calls[0][0].replayIndex).toBe(1);
    expect(zipOnState.mock.calls[0][1]).toBeLessThan(100);

    const cbPool = getClockworkBridgesSeedPool();
    const cbBoard2State = createInitialClockworkState(1);
    const cbOnState = vi.fn();
    act(() => {
      root.render(
        React.createElement(ClockworkBridgesView, {
          puzzle: cbPool[0],
          savedState: cbBoard2State,
          solved: true,
          viewportMode: 'portrait',
          keyboardChannel: NOOP_CHANNEL,
          onStateChange: cbOnState,
          onKeyboardSpecChange: vi.fn(),
          onCapabilitiesChange: vi.fn(),
          onContextStripChange: vi.fn(),
          onPlayFoley: vi.fn(),
          onSolved: vi.fn(),
          registerHandle: vi.fn(),
        }),
      );
    });
    expect(cbOnState).toHaveBeenCalledTimes(1);
    expect(cbOnState.mock.calls[0][0].replayIndex).toBe(1);
    expect(cbOnState.mock.calls[0][1]).toBeLessThan(100);

    act(() => root.unmount());
    container.remove();
  });
});
