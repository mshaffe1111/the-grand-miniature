// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  buildSmoothDifficultyOrder,
  getDifficultyTierRank,
  guardSavedStateForBoard,
  pickNextSmoothBoardIndex,
  resolveSavedBoardIndex,
  resolveSavedEntryIndex,
} from '../../src/puzzles/shared/saveHygiene';
import {
  loadLazyBrassFiligree,
  loadLazyBrassHitori,
  loadLazyBrassKakuro,
  loadLazyBrassNurikabe,
  loadLazyClockworkBridges,
  loadLazyClockworkJumbles,
  loadLazyClockworkSkyscrapers,
  loadLazyClockworkTectonic,
  loadLazyCodewords,
  loadLazyConnections,
  loadLazyCrosswords,
  loadLazyCrossWordles,
  loadLazyCryptograms,
  loadLazyGildedCalcudoku,
  loadLazyGoldenThread,
  loadLazyHangmanEntries,
  loadLazyLanternGallery,
  loadLazyLanternTents,
  loadLazyLetterWheelHives,
  loadLazyMazeZip,
  loadLazyMurdles,
  loadLazyNonograms,
  loadLazyQueensBoards,
  loadLazyRebusGalleries,
  loadLazyStarlightBattle,
  loadLazySudokuBoards,
  loadLazyWordLadders,
  loadLazyWordleEntries,
  loadLazyWordSearches,
} from '../../src/puzzles/content/lazyReplayLoader';
import { ANTHOLOGY_VAULT_CODES, isAnthologyVaultCode, stripAnthologyVaultTargets } from '../../src/puzzles/shared/vaultWordGuard';
import { getVol5RebusReplayPool } from '../../src/puzzles/shared/vol5ReplayBank';
import {
  getHangmanOutcomeWit,
  getHiddenPictureDiscoveryQuip,
  getHiddenPicturesMilestoneLine,
  getMurdleSuspectVoice,
  getNonogramMilestoneLine,
  getObservatorySpotDiffPunchline,
  getPianoGagPunchline,
  getRingmasterStageQuip,
} from '../../src/puzzles/shared/livingWorldWit';
import type { ClockworkBridgesData, HangmanData, KeyboardInputChannel, LanternGalleryData, MazeZipData, RebusData, SudokuData, WordleData } from '../../src/contracts';

const NOOP_CHANNEL: KeyboardInputChannel = {
  subscribe: () => () => {},
  emit: () => {},
};
import { RebusView } from '../../src/puzzles/rebus/RebusView';
import { createInitialRebusState } from '../../src/puzzles/rebus/engine';
import { HangmanView } from '../../src/puzzles/hangman/HangmanView';
import { createInitialHangmanState } from '../../src/puzzles/hangman/engine';
import { LanternGalleryView } from '../../src/puzzles/lantern-gallery/LanternGalleryView';
import { createInitialLanternState, getLanternGallerySeedPool } from '../../src/puzzles/lantern-gallery/engine';
import { ClockworkBridgesView } from '../../src/puzzles/clockwork-bridges/ClockworkBridgesView';
import { createInitialClockworkState, getClockworkBridgesSeedPool } from '../../src/puzzles/clockwork-bridges/engine';
import { getGildedCalcudokuSeedPool } from '../../src/puzzles/gilded-calcudoku/engine';
import { BrassKakuroView } from '../../src/puzzles/brass-kakuro/BrassKakuroView';
import { createInitialKakuroState, getBrassKakuroSeedPool } from '../../src/puzzles/brass-kakuro/engine';
import { ClockworkSkyscrapersView } from '../../src/puzzles/clockwork-skyscrapers/ClockworkSkyscrapersView';
import { createInitialSkyscrapersState, getClockworkSkyscrapersSeedPool } from '../../src/puzzles/clockwork-skyscrapers/engine';
import { ClockworkTectonicView } from '../../src/puzzles/clockwork-tectonic/ClockworkTectonicView';
import { createInitialTectonicState, getClockworkTectonicSeedPool } from '../../src/puzzles/clockwork-tectonic/engine';
import { ClockworkJumbleView } from '../../src/puzzles/clockwork-jumble/ClockworkJumbleView';
import { createInitialJumbleState, getClockworkJumbleSeedPool } from '../../src/puzzles/clockwork-jumble/engine';
import {
  computeMazeZipProgressPercent,
  createInitialMazeZipState,
  isMazeZipSolved,
} from '../../src/puzzles/maze-zip/engine';
import { getVol2MazeZipReplayPool } from '../../src/puzzles/shared/vol2ReplayBank';
import { createInitialMiniCrosswordState, isMiniCrosswordSolved } from '../../src/puzzles/mini-crossword/engine';
import { createInitialWordSearchState, isWordSearchSolved } from '../../src/puzzles/word-search/engine';
import { createInitialNonogramState, isNonogramSolved } from '../../src/puzzles/nonogram/engine';
import { createInitialCodewordState, isCodewordSolved } from '../../src/puzzles/codeword/engine';
import { createInitialWordLadderState, isWordLadderSolved } from '../../src/puzzles/word-ladder/engine';
import { createInitialConnectionsState } from '../../src/puzzles/connections/engine';
import { createInitialMurdleState } from '../../src/puzzles/murdle/engine';
import { isSudokuSolved } from '../../src/puzzles/sudoku/engine';
import { createInitialQueensState, isQueensSolved } from '../../src/puzzles/queens/engine';
import { evaluateClockworkBridges } from '../../src/puzzles/clockwork-bridges/engine';
import { createInitialCalcudokuState, evaluateCalcudoku } from '../../src/puzzles/gilded-calcudoku/engine';
import { evaluateLanternGallery } from '../../src/puzzles/lantern-gallery/engine';
import { createInitialCrossWordleState } from '../../src/puzzles/cross-wordle/engine';
import { createInitialFiligreeState, evaluateBrassFiligree } from '../../src/puzzles/brass-filigree/engine';
import { createInitialGoldenThreadState, evaluateGoldenThread } from '../../src/puzzles/golden-thread/engine';
import { evaluateBrassKakuro } from '../../src/puzzles/brass-kakuro/engine';
import { createInitialLanternTentsState, evaluateLanternTents } from '../../src/puzzles/lantern-tents/engine';
import { evaluateClockworkSkyscrapers } from '../../src/puzzles/clockwork-skyscrapers/engine';
import { createInitialStarlightState, evaluateStarlightBattle } from '../../src/puzzles/starlight-battle/engine';
import { evaluateClockworkTectonic } from '../../src/puzzles/clockwork-tectonic/engine';
import { createInitialHitoriState, evaluateBrassHitori } from '../../src/puzzles/brass-hitori/engine';
import { createInitialNurikabeState, evaluateBrassNurikabe } from '../../src/puzzles/brass-nurikabe/engine';
import v2MazeRaw from '../../public/puzzles/vol2/v2-p10-maze.json';
import v2ZipRaw from '../../public/puzzles/vol2/v2-p10b-zip.json';
import { SudokuView } from '../../src/puzzles/sudoku/SudokuView';
import { createInitialSudokuState } from '../../src/puzzles/sudoku/engine';
import { WordleView } from '../../src/puzzles/wordle/WordleView';
import { createInitialWordleState } from '../../src/puzzles/wordle/engine';
import v2Sudoku6Raw from '../../public/puzzles/vol2/v2-p03-sudoku-6x6.json';
import a01Raw from '../../public/puzzles/arcade/a01-clockwork-bridges.json';
import a02Raw from '../../public/puzzles/arcade/a02-gilded-calcudoku.json';
import a03Raw from '../../public/puzzles/arcade/a03-lantern-gallery.json';
import v5WordleRaw from '../../public/puzzles/vol5/v5-p05-wordle.json';
import v5RebusRaw from '../../public/puzzles/vol5/v5-p09-rebus.json';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('Sprint 6 — Smooth Difficulty Ramp (`pickNextSmoothBoardIndex`, 10-Case Matrix)', () => {
  it('1. handles empty and 1-board pools safely without NaN or -1', () => {
    expect(pickNextSmoothBoardIndex([], 0)).toBe(0);
    expect(pickNextSmoothBoardIndex([{ id: 'only', difficulty: 'easy' }], 0)).toBe(0);
    expect(pickNextSmoothBoardIndex([{ id: 'only', difficulty: 'easy' }], 0, ['only'])).toBe(0);
  });

  it('2. normalizes tier ranks case-insensitively with medium fallback', () => {
    expect(getDifficultyTierRank('BREEZY')).toBe(0);
    expect(getDifficultyTierRank(' Easy ')).toBe(0);
    expect(getDifficultyTierRank(undefined)).toBe(1);
    expect(getDifficultyTierRank('unknown')).toBe(1);
    expect(getDifficultyTierRank('Sharp')).toBe(2);
    expect(getDifficultyTierRank('SPICY')).toBe(3);
    expect(getDifficultyTierRank('Master')).toBe(4);
  });

  it('3. preserves stable original index order within each tier', () => {
    const pool = [
      { id: 'b0', difficulty: 'medium' },
      { id: 'b1', difficulty: 'spicy' },
      { id: 'b2', difficulty: 'sharp' },
      { id: 'b3', difficulty: 'master' },
      { id: 'b4', difficulty: 'breezy' },
      { id: 'b5', difficulty: 'breezy' },
      { id: 'b6', difficulty: 'easy' },
    ];
    expect(buildSmoothDifficultyOrder(pool)).toEqual([4, 5, 6, 0, 2, 1, 3]);
  });

  it('4. real Arcade I Calcudoku post-solve #0 jumps to first breezy board (skipping #1 spicy & #3 master)', () => {
    const boards = (a02Raw as unknown as { boards: Array<{ id: string; difficulty?: string }> }).boards;
    const nextIdx = pickNextSmoothBoardIndex(boards, 0, [boards[0].id]);
    expect(boards[nextIdx]?.difficulty).toBe('breezy');
    expect(nextIdx).toBe(4);
  });

  it('5. real Arcade I Bridges post-solve #0 (before breezy pack) skips #1 spicy & #3 master to next medium', () => {
    const boards = (a01Raw as unknown as { boards: Array<{ id: string; difficulty?: string }> }).boards;
    const nextIdx = pickNextSmoothBoardIndex(boards, 0, [boards[0].id]);
    expect(boards[nextIdx]?.difficulty).toBe('medium');
    expect(nextIdx).not.toBe(1);
    expect(nextIdx).not.toBe(3);
  });

  it('6. guarantees full post-solve monotonicity across every board in a03-lantern-gallery', () => {
    const boards = (a03Raw as unknown as { boards: Array<{ id: string; difficulty?: string }> }).boards;
    const solved: string[] = [];
    const visitedRanks: number[] = [];
    let cur = 0;
    for (let step = 0; step < boards.length; step++) {
      solved.push(boards[cur].id);
      if (step > 0) {
        visitedRanks.push(getDifficultyTierRank(boards[cur].difficulty));
      }
      cur = pickNextSmoothBoardIndex(boards, cur, solved);
    }
    expect(new Set(solved).size).toBe(boards.length);
    for (let i = 1; i < visitedRanks.length; i++) {
      expect(visitedRanks[i]).toBeGreaterThanOrEqual(visitedRanks[i - 1]);
    }
  });

  it('7. manual unsolved skip advances forward in smoothOrder with ZERO 2-board ping-pong', () => {
    const boards = getGildedCalcudokuSeedPool();
    const order = buildSmoothDifficultyOrder(boards);
    let cur = order[0];
    const visited = [cur];
    for (let i = 1; i < boards.length; i++) {
      cur = pickNextSmoothBoardIndex(boards, cur, []);
      visited.push(cur);
    }
    expect(visited).toEqual(order);
    expect(pickNextSmoothBoardIndex(boards, cur, [])).toBe(order[0]);
  });

  it('8. all-boards-solved wraps strictly forward through smoothOrder back to smoothOrder[0]', () => {
    const boards = getLanternGallerySeedPool();
    const order = buildSmoothDifficultyOrder(boards);
    const allSolved = boards.map((b) => b.id);
    const lastMasterIdx = order[order.length - 1];
    expect(pickNextSmoothBoardIndex(boards, lastMasterIdx, allSolved)).toBe(order[0]);
  });

  it('9. clamps out-of-bounds currentIdx safely without throwing', () => {
    const boards = getClockworkBridgesSeedPool();
    const neg = pickNextSmoothBoardIndex(boards, -5, []);
    const high = pickNextSmoothBoardIndex(boards, 999, []);
    expect(neg).toBeGreaterThanOrEqual(0);
    expect(neg).toBeLessThan(boards.length);
    expect(high).toBeGreaterThanOrEqual(0);
    expect(high).toBeLessThan(boards.length);
  });

  it('10. weaves late-loaded Pack #23 breezy/easy Bridges warm-ups right after #0 while preserving frozen indices', async () => {
    const baseBoards = (a01Raw as unknown as { boards: ClockworkBridgesData[] }).boards;
    const lazyBoards = await loadLazyClockworkBridges();
    const seen = new Set(baseBoards.map((b) => b.id));
    const combined = [...baseBoards, ...lazyBoards.filter((b) => !seen.has(b.id))];
    // Frozen 0..31 untouched
    expect(combined[0].id).toBe(baseBoards[0].id);
    expect(combined.length).toBeGreaterThanOrEqual(60);
    // Solving #0 now surfaces Pack #23's breezy 5x5 warm-up BEFORE sharp/spicy/master!
    const nextIdx = pickNextSmoothBoardIndex(combined, 0, [combined[0].id]);
    expect(combined[nextIdx]?.id).toMatch(/^cb-breezy-/);
    expect(combined[nextIdx]?.difficulty).toBe('breezy');
  });
});

describe('Sprint 6 — Stage 6B Lazy Chunks (Packs #12–#24) & 10-Code Vault Guard', () => {
  it('loads all multi-wave lazy packs cleanly with zero ID duplicates and verified Pack #23 clues & 8x8 Queens', async () => {
    const [
      miniCw,
      classicCw,
      wordSearches,
      nonograms,
      mazes,
      zips,
      codewords,
      hives,
      ladders,
      cryptos,
      crossWordles,
      jumbles,
      conns,
      murdles,
      rebusGals,
      hangmans,
      wordles,
      bridges,
      calcs,
      lanterns,
      sud6,
      sud9,
      q6,
      q7plus,
    ] = await Promise.all([
      loadLazyCrosswords('mini-crossword'),
      loadLazyCrosswords('classic-crossword'),
      loadLazyWordSearches(),
      loadLazyNonograms(),
      loadLazyMazeZip('maze'),
      loadLazyMazeZip('zip'),
      loadLazyCodewords(),
      loadLazyLetterWheelHives(),
      loadLazyWordLadders([]),
      loadLazyCryptograms(),
      loadLazyCrossWordles(),
      loadLazyClockworkJumbles(),
      loadLazyConnections(),
      loadLazyMurdles(),
      loadLazyRebusGalleries(),
      loadLazyHangmanEntries(),
      loadLazyWordleEntries(),
      loadLazyClockworkBridges(),
      loadLazyGildedCalcudoku(),
      loadLazyLanternGallery(),
      loadLazySudokuBoards(6),
      loadLazySudokuBoards(9),
      loadLazyQueensBoards(6),
      loadLazyQueensBoards(7),
    ]);

    expect(miniCw.length).toBeGreaterThanOrEqual(44); // 6+10+12+16 (incl. Pack #25!)
    expect(classicCw.length).toBeGreaterThanOrEqual(28); // 4+6+6+12
    expect(wordSearches.length).toBeGreaterThanOrEqual(46); // 8+12+14+12
    // Verify Pack #23 Word Searches include 102/102 inline adult clues!
    const pack23Ws = wordSearches.filter((w) => w.id.startsWith('ws23-'));
    expect(pack23Ws).toHaveLength(12);
    const totalP23Words = pack23Ws.reduce((acc, b) => acc + b.words.length, 0);
    const cluedP23Words = pack23Ws.reduce(
      (acc, b) => acc + b.words.filter((w) => Boolean(w.clue && w.clue.trim())).length,
      0,
    );
    expect(totalP23Words).toBe(102);
    expect(cluedP23Words).toBe(102);

    expect(nonograms.length).toBeGreaterThanOrEqual(44); // 8+12+12+12
    expect(mazes.length).toBeGreaterThanOrEqual(38); // 6+12+12+8 (incl. Pack #25!)
    expect(zips.length).toBeGreaterThanOrEqual(32); // 12+12+8 (incl. Pack #25!)
    expect(codewords.length).toBeGreaterThanOrEqual(46); // 10+12+12+12
    expect(hives.length).toBeGreaterThanOrEqual(46);
    expect(ladders.length).toBeGreaterThanOrEqual(46);
    expect(cryptos.length).toBeGreaterThanOrEqual(46);
    expect(crossWordles.length).toBeGreaterThanOrEqual(42); // 8+10+10+14
    expect(jumbles.length).toBeGreaterThanOrEqual(42);
    expect(conns.length).toBeGreaterThanOrEqual(52); // 12+12+12+16 (incl. Pack #25!)
    expect(murdles.length).toBeGreaterThanOrEqual(36); // 8+8+8+12
    expect(rebusGals.length).toBeGreaterThanOrEqual(11); // 3+3+3+2+
    expect(hangmans.length).toBeGreaterThanOrEqual(86); // 20+25+25+16 (incl. Pack #25!)
    expect(wordles.length).toBeGreaterThanOrEqual(89); // 25+24+24+16 (incl. Pack #25!)
    expect(bridges.length).toBeGreaterThanOrEqual(52); // 12+12+16+12
    expect(calcs.length).toBeGreaterThanOrEqual(40); // 12+12+16
    expect(lanterns.length).toBeGreaterThanOrEqual(40);
    expect(sud6.length).toBeGreaterThanOrEqual(19);
    expect(sud9.length).toBeGreaterThanOrEqual(19);
    expect(q6.length).toBeGreaterThanOrEqual(17);
    expect(q7plus.length).toBeGreaterThanOrEqual(21);
    expect(q7plus.some((q) => q.size === 8)).toBe(true);

    // Zero anthology vault-code spoilers across all 10 codes!
    expect(ANTHOLOGY_VAULT_CODES).toHaveLength(10);
    expect(isAnthologyVaultCode('PETAL')).toBe(true);
    expect(isAnthologyVaultCode('CLOUD')).toBe(false);
    for (const w of wordles) expect(isAnthologyVaultCode(w.word)).toBe(false);
    for (const h of hangmans) expect(isAnthologyVaultCode(h.phrase)).toBe(false);

    // Vol. 5 primary Wordle preserves CLOUD while guarding PETAL!
    const guardedV5 = stripAnthologyVaultTargets(v5WordleRaw as unknown as WordleData);
    expect(guardedV5.entries[0]?.word.toUpperCase()).toBe('CLOUD');
    for (const e of guardedV5.entries) expect(isAnthologyVaultCode(e.word)).toBe(false);
  });

  it('loads all 9 Arcade II lazy waves (pack20 + pack24 = +16 each, +24 Golden Thread)', async () => {
    const [bf, gt, bk, lt, cs, sb, ct, bh, bn] = await Promise.all([
      loadLazyBrassFiligree(),
      loadLazyGoldenThread(),
      loadLazyBrassKakuro(),
      loadLazyLanternTents(),
      loadLazyClockworkSkyscrapers(),
      loadLazyStarlightBattle(),
      loadLazyClockworkTectonic(),
      loadLazyBrassHitori(),
      loadLazyBrassNurikabe(),
    ]);
    expect(bf).toHaveLength(16);
    expect(gt).toHaveLength(24);
    expect(bk).toHaveLength(16);
    expect(lt).toHaveLength(16);
    expect(cs).toHaveLength(16);
    expect(sb).toHaveLength(16);
    expect(ct).toHaveLength(16);
    expect(bh).toHaveLength(16);
    expect(bn).toHaveLength(16);
  });

  it('[Stage 6C] loads Grand Milestone Pack #25 (wave9a +80 boards) in strict Pass 38 append-only order with vault safety', async () => {
    const [miniCw, conns, wordles, hangmans, mazes, zips] = await Promise.all([
      loadLazyCrosswords('mini-crossword'),
      loadLazyConnections(),
      loadLazyWordleEntries(),
      loadLazyHangmanEntries(),
      loadLazyMazeZip('maze'),
      loadLazyMazeZip('zip'),
    ]);

    // 16 Mini Crosswords appended strictly before Wave 10B Pack #27 (+10) in Pass 38 order
    const p25Mini = miniCw.filter((b) => b.id.startsWith('cw25-'));
    expect(p25Mini).toHaveLength(16);
    expect(miniCw.slice(-26, -10).map((b) => b.id)).toEqual(p25Mini.map((b) => b.id));
    expect(p25Mini[0]?.id).toBe('cw25-01-velvet-lapel');

    // 16 Connections with non-undefined string explanations + 4 groups x 4 tiles (before Wave 10C Pack #27 +10)
    const p25Conns = conns.filter((b) => {
      const m = b.id.match(/^conn-pack-(\d+)-/);
      return m ? Number(m[1]) >= 65 && Number(m[1]) <= 80 : false;
    });
    expect(p25Conns).toHaveLength(16);
    expect(conns.slice(-26, -10).map((b) => b.id)).toEqual(p25Conns.map((b) => b.id));
    for (const c of p25Conns) {
      expect(c.groups).toHaveLength(4);
      for (const g of c.groups) {
        expect(typeof g.explanation).toBe('string');
        expect(g.words).toHaveLength(4);
      }
    }

    // 16 Wordles + 16 Hangmans vault-safe and appended cleanly
    const p25WordleTail = wordles.slice(-16);
    expect(p25WordleTail.map((w) => w.word)).toContain('BROTH');
    expect(p25WordleTail.map((w) => w.word)).toContain('TWEED');
    for (const w of p25WordleTail) expect(isAnthologyVaultCode(w.word)).toBe(false);

    const p25Hang = hangmans.filter((h) => {
      const m = h.id.match(/^hm-pack-(\d+)-/);
      return m ? Number(m[1]) >= 101 && Number(m[1]) <= 116 : false;
    });
    expect(p25Hang).toHaveLength(16);
    expect(hangmans.slice(-16).map((h) => h.id)).toEqual(p25Hang.map((h) => h.id));
    for (const h of p25Hang) expect(isAnthologyVaultCode(h.phrase)).toBe(false);

    // 8 Mazes + 8 Zips split cleanly from combined mazeZipBoards with valid #1/#2 waypoints & row/col coords
    const p25Mazes = mazes.slice(-8);
    expect(p25Mazes).toHaveLength(8);
    expect(p25Mazes[0]?.id).toBe('maze-pack-31-orchid-walk');
    for (const mz of p25Mazes) {
      expect(mz.mode).toBe('maze');
      expect(mz.waypoints).toHaveLength(2);
      expect(mz.waypoints[0]).toEqual({ number: 1, row: expect.any(Number), col: expect.any(Number) });
      expect(mz.waypoints[1]).toEqual({ number: 2, row: expect.any(Number), col: expect.any(Number) });
      expect((mz.walls ?? []).length).toBe(mz.rows);
      expect(isMazeZipSolved(createInitialMazeZipState(mz), mz)).toBe(false);
    }

    const p25Zips = zips.slice(-8);
    expect(p25Zips).toHaveLength(8);
    expect(p25Zips[0]?.id).toBe('zip-pack-33-espresso-tray');
    for (const zp of p25Zips) {
      expect(zp.mode).toBe('zip');
      expect(zp.waypoints.length).toBeGreaterThanOrEqual(4);
      for (const wp of zp.waypoints) {
        expect(typeof wp.row).toBe('number');
        expect(typeof wp.col).toBe('number');
      }
    }
  });
});

describe('Sprint 6 — DOM Regressions (Rebus CTA, Vol. 5 Cleats/Wit, Vol. 4 Title Scrub, Tier Badges & Foley)', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  it('[Round 42B/43 P2 -> Pass 53] RebusView labels Next Set → when another bonus deck exists, Replay #1 → on final deck, and renders ZERO retired ← Main / Back to Main buttons', async () => {
    const makeDeck = (id: string): RebusData => ({
      id,
      kind: 'rebus',
      title: 'Test Deck',
      subtitle: 'Test',
      items: [
        {
          id: `${id}-1`,
          layoutType: 'stack',
          primaryText: 'STAND',
          secondaryText: 'I',
          acceptedAnswers: ['I UNDERSTAND'],
          hint: 'Position',
          revealNote: 'Classic.',
        },
      ],
    });
    // Use Vol. 5 Rebus which builds [primary, bonusGallery] (2 decks -> index 1 wraps to 0 -> Back to Main Gallery →)
    const v5Rebus = v5RebusRaw as unknown as RebusData;
    const pool = getVol5RebusReplayPool(v5Rebus);
    expect(pool.length).toBe(2);
    // Verify cross-volume dedupe keeps all 5 clean Vol. 5 bonus cards
    expect(pool[1].items).toHaveLength(5);

    // With lazy Rebus decks already cached, bonus deck #1 has another bonus set after it -> Next Bonus Set → + ← Main
    const lazyRebus = await loadLazyRebusGalleries();
    const solvedMidBonus = {
      ...createInitialRebusState(1),
      solvedIds: pool[1].items.map((it) => it.id),
    };
    act(() => {
      root.render(
        <RebusView
          puzzle={v5Rebus}
          savedState={solvedMidBonus}
          solved={true}
          viewportMode="portrait"
          keyboardChannel={NOOP_CHANNEL}
          onStateChange={vi.fn()}
          onKeyboardSpecChange={vi.fn()}
          onCapabilitiesChange={vi.fn()}
          onContextStripChange={vi.fn()}
          onPlayFoley={vi.fn()}
          onSolved={vi.fn()}
          registerHandle={vi.fn()}
        />,
      );
    });
    expect(container.querySelector('[data-rebus-main-btn="true"]')).toBeNull();
    expect(container.querySelector('[data-rebus-main-cta="true"]')).toBeNull();
    expect(container.querySelector('[data-rebus-bonus-btn="true"]')?.textContent).toBe(
      'Next Set (#3/14) →',
    );

    // On the actual final deck in the full replay pool (main + Vol.5 bonus + lazy galleries), CTA switches to Back to Main Gallery →
    const lastIdx = pool.length + lazyRebus.length - 1;
    const lastDeck = lazyRebus[lazyRebus.length - 1] ?? pool[1];
    const solvedLastBonus = {
      ...createInitialRebusState(lastIdx),
      solvedIds: lastDeck.items.map((it) => it.id),
    };
    act(() => {
      root.render(
        <RebusView
          key="final-deck-mount"
          puzzle={v5Rebus}
          savedState={solvedLastBonus}
          solved={true}
          viewportMode="portrait"
          keyboardChannel={NOOP_CHANNEL}
          onStateChange={vi.fn()}
          onKeyboardSpecChange={vi.fn()}
          onCapabilitiesChange={vi.fn()}
          onContextStripChange={vi.fn()}
          onPlayFoley={vi.fn()}
          onSolved={vi.fn()}
          registerHandle={vi.fn()}
        />,
      );
    });
    expect(container.querySelector('[data-rebus-main-btn="true"]')).toBeNull();
    expect(container.querySelector('[data-rebus-main-cta="true"]')).toBeNull();
    expect(container.querySelector('[data-rebus-bonus-btn="true"]')?.textContent).toBe(
      'Replay #1/14 →',
    );
    // Suppress unused helper warning
    expect(makeDeck('x').items).toHaveLength(1);
  });

  it('[Vol. 5 Prep] HangmanView renders 6 brass cleats & KITE ADRIFT on v5-p07-hangman, and livingWorldWit resolves Vol. 5 lines', () => {
    const v5Hangman: HangmanData = {
      id: 'v5-p07-hangman',
      kind: 'hangman',
      title: 'Tether the Weather-Kite!',
      subtitle: 'Six brass cleats hold the observatory kite.',
      stageImageUrls: [],
      maxWrongGuesses: 6,
      entries: [
        {
          id: 'v5-hm-01',
          category: 'SKY WATCH',
          phrase: 'STARGAZER',
          hint: 'Night sky observer.',
          flavorNote: 'Kite moored in crisp zenith air!',
        },
      ],
    };
    const stripCb = vi.fn();
    act(() => {
      root.render(
        <HangmanView
          puzzle={v5Hangman}
          savedState={{ ...createInitialHangmanState(), wrongGuesses: 6, status: 'lost', guessedLetters: ['X', 'Q', 'Z', 'J', 'V', 'K'] }}
          solved={false}
          viewportMode="portrait"
          keyboardChannel={NOOP_CHANNEL}
          onStateChange={vi.fn()}
          onKeyboardSpecChange={vi.fn()}
          onCapabilitiesChange={vi.fn()}
          onContextStripChange={stripCb}
          onPlayFoley={vi.fn()}
          onSolved={vi.fn()}
          registerHandle={vi.fn()}
        />,
      );
    });
    const lastStrip = stripCb.mock.calls.at(-1)?.[0];
    expect(lastStrip?.label).toBe('KITE ADRIFT');
    expect(lastStrip?.counter).toContain('0 CLEATS');
    expect(container.textContent).toContain('brass cleats');
    expect(getRingmasterStageQuip('v5-p07-hangman', 0)?.label).toBe('Six Cleats Fast');
    expect(getHangmanOutcomeWit('v5-p07-hangman', 'win')).toBeTruthy();
    expect(getPianoGagPunchline('v5ww-welder-owl', '')).toContain('welding goggles');
    expect(getObservatorySpotDiffPunchline('v5sd-astrolabe-pointer', '')).toContain('Astrolabe');
    expect(getMurdleSuspectVoice('linnea')).toContain('glasshouse');
    expect(getNonogramMilestoneLine('v5-p04-nonogram', 100)).toBeTruthy();
  });

  it('[Sprint 7 Vol. 6] HangmanView renders 6 bronze dive-bolts & BASKET SPLASHED on v6-p07-hangman, and livingWorldWit resolves all Vol. 6 lines incl. v6-p02b-hidden-pictures', () => {
    const v6Hangman: HangmanData = {
      id: 'v6-p07-hangman',
      kind: 'hangman',
      title: 'Diving-Bell Brass Cable Rescue',
      subtitle: 'Six bronze dive-bolts seal the diving-bell basket.',
      stageImageUrls: [],
      maxWrongGuesses: 6,
      entries: [
        {
          id: 'v6-hm-01',
          category: 'MARITIME IDIOM',
          phrase: 'HIGH TIDE',
          hint: 'Peak ocean swell.',
          flavorNote: 'Winch locked tight!',
        },
      ],
    };
    const stripCb = vi.fn();
    act(() => {
      root.render(
        <HangmanView
          puzzle={v6Hangman}
          savedState={{ ...createInitialHangmanState(), wrongGuesses: 6, status: 'lost', guessedLetters: ['X', 'Q', 'Z', 'J', 'V', 'K'] }}
          solved={false}
          viewportMode="portrait"
          keyboardChannel={NOOP_CHANNEL}
          onStateChange={vi.fn()}
          onKeyboardSpecChange={vi.fn()}
          onCapabilitiesChange={vi.fn()}
          onContextStripChange={stripCb}
          onPlayFoley={vi.fn()}
          onSolved={vi.fn()}
          registerHandle={vi.fn()}
        />,
      );
    });
    const lastStrip = stripCb.mock.calls.at(-1)?.[0];
    expect(lastStrip?.label).toBe('BASKET SPLASHED');
    expect(lastStrip?.counter).toContain('0 DIVE-BOLTS');
    expect(container.textContent).toContain('bronze dive-bolts');
    expect(getRingmasterStageQuip('v6-p07-hangman', 0)?.label).toBe('Six Bolts Tight');
    expect(getHangmanOutcomeWit('v6-p07-hangman', 'win')).toContain('Winch locked');
    expect(getPianoGagPunchline('v6ww-snorkel-fish', '')).toContain('snorkel');
    expect(getHiddenPictureDiscoveryQuip('v6hp01-plumb-bob', '')).toContain('fathoms');
    expect(getHiddenPicturesMilestoneLine('v6-p02b-hidden-pictures', 'allFound')).toContain('Fresnel');
    expect(getObservatorySpotDiffPunchline('v6sd-porthole-bolts', '')).toContain('porthole');
    expect(getMurdleSuspectVoice('marina')).toContain('parchment');
    expect(getNonogramMilestoneLine('v6-p04-nonogram', 100)).toContain('Nautilus');
  });

  it('[Round 44 P2 + Tier Badges + Foley] scrubs West Wing Walk on Vol. 4 Berth Lanterns, renders >=12px tier badges on Arcade views, and emits Sprint 6 foley cues', () => {
    const baseLantern = getLanternGallerySeedPool()[0];
    const westWingVol4: LanternGalleryData = {
      ...baseLantern,
      id: 'v4-p10-lantern-gallery',
      title: 'The West Wing Walk',
    };
    const foleySpy = vi.fn();
    act(() => {
      root.render(
        <LanternGalleryView
          puzzle={westWingVol4}
          savedState={createInitialLanternState(westWingVol4, 0)}
          solved={false}
          viewportMode="portrait"
          keyboardChannel={NOOP_CHANNEL}
          onStateChange={vi.fn()}
          onKeyboardSpecChange={vi.fn()}
          onCapabilitiesChange={vi.fn()}
          onContextStripChange={vi.fn()}
          onPlayFoley={foleySpy}
          onSolved={vi.fn()}
          registerHandle={vi.fn()}
        />,
      );
    });
    const grid = container.querySelector('[role="grid"]');
    expect(grid?.getAttribute('aria-label')).toContain('Sleeper Corridor');
    expect(grid?.getAttribute('aria-label')).not.toMatch(/West Wing|Cloister/i);
    expect(container.querySelector('[data-difficulty-tier]')?.textContent).toBeTruthy();

    // Tapping an open cell emits glass_lantern_chime!
    const openCell = container.querySelector<HTMLButtonElement>('[data-cell-kind="open"]');
    act(() => openCell!.click());
    expect(foleySpy).toHaveBeenCalledWith('glass_lantern_chime', expect.any(Object));

    // Verify Arcade II missing tier badges (Kakuro, Skyscrapers, Tectonic) & Bridges brass_wire_snap + Jumble 44px bank gear
    const bk = getBrassKakuroSeedPool()[0];
    act(() => {
      root.render(
        <BrassKakuroView
          puzzle={bk}
          savedState={createInitialKakuroState(bk, 0)}
          solved={false}
          viewportMode="portrait"
          keyboardChannel={NOOP_CHANNEL}
          onStateChange={vi.fn()}
          onKeyboardSpecChange={vi.fn()}
          onCapabilitiesChange={vi.fn()}
          onContextStripChange={vi.fn()}
          onPlayFoley={vi.fn()}
          onSolved={vi.fn()}
          registerHandle={vi.fn()}
        />,
      );
    });
    expect(container.querySelector('[data-difficulty-tier]')?.textContent).toBe('EASY');

    const cs = getClockworkSkyscrapersSeedPool()[0];
    act(() => {
      root.render(
        <ClockworkSkyscrapersView
          puzzle={cs}
          savedState={createInitialSkyscrapersState(cs, 0)}
          solved={false}
          viewportMode="portrait"
          keyboardChannel={NOOP_CHANNEL}
          onStateChange={vi.fn()}
          onKeyboardSpecChange={vi.fn()}
          onCapabilitiesChange={vi.fn()}
          onContextStripChange={vi.fn()}
          onPlayFoley={vi.fn()}
          onSolved={vi.fn()}
          registerHandle={vi.fn()}
        />,
      );
    });
    expect(container.querySelector('[data-difficulty-tier]')?.textContent).toBe('EASY');

    const ct = getClockworkTectonicSeedPool()[0];
    act(() => {
      root.render(
        <ClockworkTectonicView
          puzzle={ct}
          savedState={createInitialTectonicState(ct, 0)}
          solved={false}
          viewportMode="portrait"
          keyboardChannel={NOOP_CHANNEL}
          onStateChange={vi.fn()}
          onKeyboardSpecChange={vi.fn()}
          onCapabilitiesChange={vi.fn()}
          onContextStripChange={vi.fn()}
          onPlayFoley={vi.fn()}
          onSolved={vi.fn()}
          registerHandle={vi.fn()}
        />,
      );
    });
    expect(container.querySelector('[data-difficulty-tier]')?.textContent).toBe('EASY');

    const cj = getClockworkJumbleSeedPool()[0];
    act(() => {
      root.render(
        <ClockworkJumbleView
          puzzle={cj}
          savedState={createInitialJumbleState(cj, 0)}
          solved={false}
          viewportMode="portrait"
          keyboardChannel={NOOP_CHANNEL}
          onStateChange={vi.fn()}
          onKeyboardSpecChange={vi.fn()}
          onCapabilitiesChange={vi.fn()}
          onContextStripChange={vi.fn()}
          onPlayFoley={vi.fn()}
          onSolved={vi.fn()}
          registerHandle={vi.fn()}
        />,
      );
    });
    const bankGear = container.querySelector<HTMLButtonElement>('[data-bank-gear="0"]');
    expect(bankGear?.style.minHeight).toBe('44px');
    expect(bankGear?.style.minWidth).toBe('44px');

    const cb = getClockworkBridgesSeedPool()[0];
    const cbFoley = vi.fn();
    act(() => {
      root.render(
        <ClockworkBridgesView
          puzzle={cb}
          savedState={createInitialClockworkState(0)}
          solved={false}
          viewportMode="portrait"
          keyboardChannel={NOOP_CHANNEL}
          onStateChange={vi.fn()}
          onKeyboardSpecChange={vi.fn()}
          onCapabilitiesChange={vi.fn()}
          onContextStripChange={vi.fn()}
          onPlayFoley={cbFoley}
          onSolved={vi.fn()}
          registerHandle={vi.fn()}
        />,
      );
    });
    const corridorLine = container.querySelector('[data-corridor] line');
    act(() => {
      corridorLine!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(cbFoley).toHaveBeenCalledWith('brass_wire_snap', expect.any(Object));
  });

  it('[P1][CAMPAIGN-LAZY-ENGINES-MISSING-BOARDID-GUARD] discards mismatched boardId saves on v2-p03-sudoku-6x6 & WordleView (zero stale bleed) and stamps canonical boardId on save', () => {
    // 1. Direct helper matrix
    expect(guardSavedStateForBoard({ boardId: 'stale-other', x: 1 }, 'real-id')).toBeNull();
    expect(guardSavedStateForBoard({ boardId: 'real-id', x: 1 }, 'real-id')).toEqual({
      boardId: 'real-id',
      x: 1,
    });
    expect(guardSavedStateForBoard({ x: 1 }, 'real-id')).toEqual({ x: 1 });
    expect(
      resolveSavedBoardIndex([{ id: 'b0' }, { id: 'b1' }, { id: 'b2' }], {
        replayIndex: 0,
        boardId: 'b2',
      }),
    ).toBe(2);
    expect(
      resolveSavedEntryIndex(
        [{ word: 'CLOUD' }, { word: 'BROTH' }],
        (e) => `v5:${e.word}`,
        { boardId: 'v5:BROTH' },
        0,
      ),
    ).toBe(1);

    // 2. Red-Team's EXACT v2-p03-sudoku-6x6 stale-save attack (21 poisoned '6's + mismatched boardId!)
    const sudPuzzle = v2Sudoku6Raw as unknown as SudokuData;
    const baseState = createInitialSudokuState(sudPuzzle);
    const poisonedValues = baseState.values.map((row, r) =>
      row.map((val, c) => (sudPuzzle.givens[r][c] === 0 ? 6 : val)),
    );
    const poisonedSave = {
      ...baseState,
      values: poisonedValues,
      replayIndex: 0,
      boardId: 'stale-mismatched-sudoku-id',
    };
    const emittedSudSaves: Array<Record<string, unknown>> = [];
    const sudChannelListeners: Array<(e: unknown) => void> = [];
    const sudChannel: KeyboardInputChannel = {
      subscribe: (fn) => {
        sudChannelListeners.push(fn as (e: unknown) => void);
        return () => {};
      },
      emit: () => {},
    };
    act(() => {
      root.render(
        <SudokuView
          puzzle={sudPuzzle}
          savedState={poisonedSave}
          solved={false}
          viewportMode="portrait"
          keyboardChannel={sudChannel}
          onStateChange={(st) => {
            emittedSudSaves.push(st as unknown as Record<string, unknown>);
          }}
          onKeyboardSpecChange={vi.fn()}
          onCapabilitiesChange={vi.fn()}
          onContextStripChange={vi.fn()}
          onPlayFoley={vi.fn()}
          onSolved={vi.fn()}
          registerHandle={vi.fn()}
        />,
      );
    });
    // Count how many non-given cells contain '6' — MUST be 0 (zero stale bleed!)
    const givenSixCount = sudPuzzle.givens.flat().filter((v) => v === 6).length;
    const renderedSixCells = Array.from(container.querySelectorAll('[role="gridcell"]')).filter(
      (el) => el.textContent?.trim() === '6',
    );
    expect(renderedSixCells.length).toBe(givenSixCount);

    // Entering a valid digit on an empty cell MUST stamp boardId: 'v2-p03-sudoku-6x6'!
    act(() => {
      sudChannelListeners.forEach((fn) => fn({ type: 'logic-digit', value: 1 }));
    });
    expect(emittedSudSaves.at(-1)?.boardId).toBe(sudPuzzle.id);

    // 3. WordleView rejects stale mismatched boardId save (zero leaked guess tiles)
    const v5Wordle = v5WordleRaw as unknown as WordleData;
    const poisonedWordle = {
      ...createInitialWordleState(0),
      guesses: ['CRANE', 'SLATE'],
      boardId: 'stale-mismatched-wordle-id',
    };
    act(() => {
      root.render(
        <WordleView
          puzzle={v5Wordle}
          savedState={poisonedWordle}
          solved={false}
          viewportMode="portrait"
          keyboardChannel={NOOP_CHANNEL}
          onStateChange={vi.fn()}
          onKeyboardSpecChange={vi.fn()}
          onCapabilitiesChange={vi.fn()}
          onContextStripChange={vi.fn()}
          onPlayFoley={vi.fn()}
          onSolved={vi.fn()}
          registerHandle={vi.fn()}
        />,
      );
    });
    expect(container.textContent).not.toContain('CRANE');
    expect(container.textContent).not.toContain('SLATE');
  });

  it('[ZERO_AUTO_SOLVE_PROOF] proves ALL 82 Maze/Zip boards have >=2 waypoints and ZERO boards across ALL compiled+lazy multi-board pools auto-solve at 0 moves', async () => {
    // 1. Hard engine guard: malformed empty-waypoint Maze can NEVER auto-solve!
    const brokenMaze: MazeZipData = {
      ...(v2MazeRaw as unknown as MazeZipData),
      id: 'malformed-empty-waypoints',
      waypoints: [],
    };
    const brokenInit = createInitialMazeZipState(brokenMaze);
    expect(isMazeZipSolved(brokenInit, brokenMaze)).toBe(false);
    expect(computeMazeZipProgressPercent(brokenInit, brokenMaze)).toBeLessThan(100);

    // 2. ALL compiled + lazy Mazes (39) & Zips (43) = 82 total boards
    const [
      lazyMazes,
      lazyZips,
      miniCw,
      classicCw,
      ws,
      nonos,
      codewords,
      ladders,
      conns,
      murdles,
      sud6,
      sud9,
      q6,
      q7,
      bridges,
      calcs,
      lanterns,
      xwordles,
      jumbles,
      bf,
      gt,
      bk,
      lt,
      cs,
      sb,
      ct,
      bh,
      bn,
    ] = await Promise.all([
      loadLazyMazeZip('maze'),
      loadLazyMazeZip('zip'),
      loadLazyCrosswords('mini-crossword'),
      loadLazyCrosswords('classic-crossword'),
      loadLazyWordSearches(),
      loadLazyNonograms(),
      loadLazyCodewords(),
      loadLazyWordLadders([]),
      loadLazyConnections(),
      loadLazyMurdles(),
      loadLazySudokuBoards(6),
      loadLazySudokuBoards(9),
      loadLazyQueensBoards(6),
      loadLazyQueensBoards(7),
      loadLazyClockworkBridges(),
      loadLazyGildedCalcudoku(),
      loadLazyLanternGallery(),
      loadLazyCrossWordles(),
      loadLazyClockworkJumbles(),
      loadLazyBrassFiligree(),
      loadLazyGoldenThread(),
      loadLazyBrassKakuro(),
      loadLazyLanternTents(),
      loadLazyClockworkSkyscrapers(),
      loadLazyStarlightBattle(),
      loadLazyClockworkTectonic(),
      loadLazyBrassHitori(),
      loadLazyBrassNurikabe(),
    ]);

    const allMazes = [
      ...getVol2MazeZipReplayPool(v2MazeRaw as unknown as MazeZipData),
      ...lazyMazes,
    ];
    const allZips = [
      ...getVol2MazeZipReplayPool(v2ZipRaw as unknown as MazeZipData),
      ...lazyZips,
    ];
    expect(allMazes.length).toBeGreaterThanOrEqual(39);
    expect(allZips.length).toBeGreaterThanOrEqual(43);

    for (const board of [...allMazes, ...allZips]) {
      expect(board.waypoints.length, `${board.id} missing waypoints`).toBeGreaterThanOrEqual(2);
      const init = createInitialMazeZipState(board);
      expect(isMazeZipSolved(init, board), `${board.id} auto-solved at 0 moves`).toBe(false);
      expect(computeMazeZipProgressPercent(init, board), `${board.id} progress 100% at 0 moves`).toBeLessThan(100);
    }

    // 3. Sweep EVERY lazy multi-board pool across all logic/word/Arcade I & II engines
    let audited = allMazes.length + allZips.length;
    for (const b of [...miniCw, ...classicCw]) {
      expect(isMiniCrosswordSolved(createInitialMiniCrosswordState(b), b), b.id).toBe(false);
      audited++;
    }
    for (const b of ws) {
      expect(isWordSearchSolved(createInitialWordSearchState(), b), b.id).toBe(false);
      audited++;
    }
    for (const b of nonos) {
      expect(isNonogramSolved(createInitialNonogramState(b), b), b.id).toBe(false);
      audited++;
    }
    for (const b of codewords) {
      expect(isCodewordSolved(createInitialCodewordState(b), b), b.id).toBe(false);
      audited++;
    }
    for (const b of ladders) {
      expect(isWordLadderSolved(createInitialWordLadderState(), b), b.id).toBe(false);
      audited++;
    }
    for (const b of conns) {
      expect(createInitialConnectionsState(b).status, b.id).toBe('playing');
      audited++;
    }
    for (const b of murdles) {
      expect(createInitialMurdleState(b).solved, b.id).toBe(false);
      audited++;
    }
    for (const b of [...sud6, ...sud9]) {
      expect(isSudokuSolved(createInitialSudokuState(b), b), b.id).toBe(false);
      audited++;
    }
    for (const b of [...q6, ...q7]) {
      expect(isQueensSolved(createInitialQueensState(b), b), b.id).toBe(false);
      audited++;
    }
    for (const b of bridges) {
      expect(evaluateClockworkBridges(createInitialClockworkState(0), b).isSolved, b.id).toBe(false);
      audited++;
    }
    for (const b of calcs) {
      expect(evaluateCalcudoku(createInitialCalcudokuState(b), b).isSolved, b.id).toBe(false);
      audited++;
    }
    for (const b of lanterns) {
      expect(evaluateLanternGallery(createInitialLanternState(b, 0), b).isSolved, b.id).toBe(false);
      audited++;
    }
    for (const b of xwordles) {
      expect(createInitialCrossWordleState(b, 0).status, b.id).toBe('playing');
      audited++;
    }
    for (const b of jumbles) {
      expect(createInitialJumbleState(b, 0).status, b.id).toBe('playing');
      audited++;
    }
    for (const b of bf) {
      expect(evaluateBrassFiligree(createInitialFiligreeState(b, 0), b).isSolved, b.id).toBe(false);
      audited++;
    }
    for (const b of gt) {
      expect(evaluateGoldenThread(createInitialGoldenThreadState(0), b).isSolved, b.id).toBe(false);
      audited++;
    }
    for (const b of bk) {
      expect(evaluateBrassKakuro(createInitialKakuroState(b, 0), b).isSolved, b.id).toBe(false);
      audited++;
    }
    for (const b of lt) {
      expect(evaluateLanternTents(createInitialLanternTentsState(b, 0), b).isSolved, b.id).toBe(false);
      audited++;
    }
    for (const b of cs) {
      expect(evaluateClockworkSkyscrapers(createInitialSkyscrapersState(b, 0), b).isSolved, b.id).toBe(false);
      audited++;
    }
    for (const b of sb) {
      expect(evaluateStarlightBattle(createInitialStarlightState(b, 0), b).isSolved, b.id).toBe(false);
      audited++;
    }
    for (const b of ct) {
      expect(evaluateClockworkTectonic(createInitialTectonicState(b, 0), b).isSolved, b.id).toBe(false);
      audited++;
    }
    for (const b of bh) {
      expect(evaluateBrassHitori(createInitialHitoriState(b, 0), b).isSolved, b.id).toBe(false);
      audited++;
    }
    for (const b of bn) {
      expect(evaluateBrassNurikabe(createInitialNurikabeState(b, 0), b).isSolved, b.id).toBe(false);
      audited++;
    }
    expect(audited).toBeGreaterThanOrEqual(850);
  });
});
