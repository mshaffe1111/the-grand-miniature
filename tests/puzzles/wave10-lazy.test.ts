import { describe, expect, it } from 'vitest';
import {
  getWave10aClockworkBridges,
  getWave10aClockworkJumbles,
  getWave10aCrossWordles,
  getWave10aGildedCalcudoku,
  getWave10aLanternGallery,
} from '../../src/puzzles/content/wave10aLazy';
import {
  getWave10bMiniCrosswords,
  getWave10bNonograms,
  getWave10bQueens7Plus,
  getWave10bSudoku9,
} from '../../src/puzzles/content/wave10bLazy';
import {
  getWave10cConnections,
  getWave10cMurdles,
} from '../../src/puzzles/content/wave10cLazy';
import {
  loadLazyClockworkBridges,
  loadLazyClockworkJumbles,
  loadLazyConnections,
  loadLazyCrosswords,
  loadLazyCrossWordles,
  loadLazyGildedCalcudoku,
  loadLazyLanternGallery,
  loadLazyMurdles,
  loadLazyNonograms,
  loadLazyQueensBoards,
  loadLazySudokuBoards,
} from '../../src/puzzles/content/lazyReplayLoader';
import {
  createInitialClockworkState,
  evaluateClockworkBridges,
  getClockworkBridgesSeedPool,
} from '../../src/puzzles/clockwork-bridges/engine';
import {
  createInitialCalcudokuState,
  evaluateCalcudoku,
  getGildedCalcudokuSeedPool,
} from '../../src/puzzles/gilded-calcudoku/engine';
import {
  createInitialLanternState,
  evaluateLanternGallery,
  getLanternGallerySeedPool,
} from '../../src/puzzles/lantern-gallery/engine';
import {
  createInitialCrossWordleState,
  getCrossWordleSeedPool,
} from '../../src/puzzles/cross-wordle/engine';
import {
  createInitialJumbleState,
  getClockworkJumbleSeedPool,
} from '../../src/puzzles/clockwork-jumble/engine';
import {
  createInitialMiniCrosswordState,
  isMiniCrosswordSolved,
} from '../../src/puzzles/mini-crossword/engine';
import { createInitialSudokuState, isSudokuSolved } from '../../src/puzzles/sudoku/engine';
import { createInitialQueensState, isQueensSolved } from '../../src/puzzles/queens/engine';
import { createInitialNonogramState, isNonogramSolved } from '../../src/puzzles/nonogram/engine';
import { createInitialMurdleState } from '../../src/puzzles/murdle/engine';
import { createInitialConnectionsState } from '../../src/puzzles/connections/engine';
import lazyLoaderSourceRaw from '../../src/puzzles/content/lazyReplayLoader.ts?raw';

describe('Sprint 7 Live Wave 10 Lazy Chunks (Packs #26 & #27: +136 Certified Boards)', () => {
  it('wires wave10a/b/c strictly via dynamic import() in lazyReplayLoader.ts (+0.00 kB initial boot)', () => {
    expect(lazyLoaderSourceRaw).toContain("import('./wave10aLazy')");
    expect(lazyLoaderSourceRaw).toContain("import('./wave10bLazy')");
    expect(lazyLoaderSourceRaw).toContain("import('./wave10cLazy')");
    expect(lazyLoaderSourceRaw).not.toMatch(/^\s*import\s+[^t].*wave10[abc]Lazy/m);
  });

  it('wires all +76 Pack #26 Arcade I boards cleanly into live loadLazy* pools with zero duplicates and zero 0-move auto-solves', async () => {
    const bridges = getWave10aClockworkBridges();
    const calcs = getWave10aGildedCalcudoku();
    const lanterns = getWave10aLanternGallery();
    const xwordles = getWave10aCrossWordles();
    const jumbles = getWave10aClockworkJumbles();

    expect(bridges).toHaveLength(16);
    expect(calcs).toHaveLength(16);
    expect(lanterns).toHaveLength(16);
    expect(xwordles).toHaveLength(14);
    expect(jumbles).toHaveLength(14);

    const [liveCb, liveGc, liveLg, liveXw, liveCj] = await Promise.all([
      loadLazyClockworkBridges(),
      loadLazyGildedCalcudoku(),
      loadLazyLanternGallery(),
      loadLazyCrossWordles(),
      loadLazyClockworkJumbles(),
    ]);

    const seedIds = new Set<string>([
      ...getClockworkBridgesSeedPool().map((b) => b.id),
      ...getGildedCalcudokuSeedPool().map((b) => b.id),
      ...getLanternGallerySeedPool().map((b) => b.id),
      ...getCrossWordleSeedPool().map((b) => b.id),
      ...getClockworkJumbleSeedPool().map((b) => b.id),
    ]);
    const liveIds = new Set<string>([
      ...liveCb.map((b) => b.id),
      ...liveGc.map((b) => b.id),
      ...liveLg.map((b) => b.id),
      ...liveXw.map((b) => b.id),
      ...liveCj.map((b) => b.id),
    ]);

    const allP26Ids = [
      ...bridges.map((b) => b.id),
      ...calcs.map((b) => b.id),
      ...lanterns.map((b) => b.id),
      ...xwordles.map((b) => b.id),
      ...jumbles.map((b) => b.id),
    ];
    expect(new Set(allP26Ids).size).toBe(76);
    for (const id of allP26Ids) {
      expect(seedIds.has(id), `Pack #26 seed ID collision: ${id}`).toBe(false);
      expect(liveIds.has(id), `Pack #26 board wired into live loader: ${id}`).toBe(true);
    }
    // Live pools strictly unique (no duplicates!)
    expect(new Set(liveCb.map((b) => b.id)).size).toBe(liveCb.length);
    expect(new Set(liveGc.map((b) => b.id)).size).toBe(liveGc.length);
    expect(new Set(liveLg.map((b) => b.id)).size).toBe(liveLg.length);
    expect(new Set(liveXw.map((b) => b.id)).size).toBe(liveXw.length);
    expect(new Set(liveCj.map((b) => b.id)).size).toBe(liveCj.length);

    // Zero 0-move auto-solves across all 76 Pack #26 boards
    for (const b of bridges) {
      expect(evaluateClockworkBridges(createInitialClockworkState(0), b).isSolved, b.id).toBe(false);
    }
    for (const b of calcs) {
      expect(evaluateCalcudoku(createInitialCalcudokuState(b), b).isSolved, b.id).toBe(false);
    }
    for (const b of lanterns) {
      expect(evaluateLanternGallery(createInitialLanternState(b, 0), b).isSolved, b.id).toBe(false);
    }
    for (const b of xwordles) {
      expect(createInitialCrossWordleState(b, 0).status, b.id).toBe('playing');
    }
    for (const b of jumbles) {
      expect(createInitialJumbleState(b, 0).status, b.id).toBe('playing');
    }
  });

  it('maps all +60 Pack #27 Gold-Medallion Spicy/Master boards across wave10b + wave10c with zero ID collisions and zero 0-move auto-solves', async () => {
    const minis = getWave10bMiniCrosswords();
    const sud9 = getWave10bSudoku9();
    const q7plus = getWave10bQueens7Plus();
    const nonos = getWave10bNonograms();
    const murdles = getWave10cMurdles();
    const conns = getWave10cConnections();

    expect(minis).toHaveLength(10);
    expect(sud9).toHaveLength(10);
    expect(q7plus).toHaveLength(10);
    expect(q7plus.filter((q) => q.size === 7)).toHaveLength(5);
    expect(q7plus.filter((q) => q.size === 8)).toHaveLength(5);
    expect(nonos).toHaveLength(10);
    expect(murdles).toHaveLength(10);
    expect(conns).toHaveLength(10);

    const [liveMini, liveSud9, liveQ7, liveNono, liveMurdle, liveConn] = await Promise.all([
      loadLazyCrosswords('mini-crossword'),
      loadLazySudokuBoards(9),
      loadLazyQueensBoards(7),
      loadLazyNonograms(),
      loadLazyMurdles(),
      loadLazyConnections(),
    ]);

    const liveIds = new Set<string>([
      ...liveMini.map((b) => b.id),
      ...liveSud9.map((b) => b.id),
      ...liveQ7.map((b) => b.id),
      ...liveNono.map((b) => b.id),
      ...liveMurdle.map((b) => b.id),
      ...liveConn.map((b) => b.id),
    ]);

    const allP27Ids = [
      ...minis.map((b) => b.id),
      ...sud9.map((b) => b.id),
      ...q7plus.map((b) => b.id),
      ...nonos.map((b) => b.id),
      ...murdles.map((b) => b.id),
      ...conns.map((b) => b.id),
    ];
    expect(new Set(allP27Ids).size).toBe(60);
    for (const id of allP27Ids) {
      expect(liveIds.has(id), `Pack #27 board wired into live loader: ${id}`).toBe(true);
    }
    expect(liveMini).toHaveLength(54);
    expect(liveSud9).toHaveLength(29);
    expect(liveQ7).toHaveLength(31);
    expect(liveNono).toHaveLength(54);
    expect(liveMurdle).toHaveLength(46);
    expect(liveConn).toHaveLength(62);

    // Zero 0-move auto-solves across all 60 Pack #27 boards
    for (const b of minis) {
      expect(isMiniCrosswordSolved(createInitialMiniCrosswordState(b), b), b.id).toBe(false);
    }
    for (const b of sud9) {
      expect(isSudokuSolved(createInitialSudokuState(b), b), b.id).toBe(false);
    }
    for (const b of q7plus) {
      expect(isQueensSolved(createInitialQueensState(b), b), b.id).toBe(false);
    }
    for (const b of nonos) {
      expect(isNonogramSolved(createInitialNonogramState(b), b), b.id).toBe(false);
    }
    for (const b of murdles) {
      expect(createInitialMurdleState(b).solved, b.id).toBe(false);
      expect(b.suspects.length).toBe(4);
    }
    for (const b of conns) {
      expect(createInitialConnectionsState(b).status, b.id).toBe('playing');
      expect(b.groups).toHaveLength(4);
      for (const g of b.groups) {
        expect(typeof g.explanation).toBe('string');
        expect(g.words).toHaveLength(4);
      }
    }
  });
});
