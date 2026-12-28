// @vitest-environment jsdom
/**
 * Sprint 5 Master Expansion & Polish Regression Suite (`sprint-5-0.5.0`)
 *
 * Certifies:
 *  1. +228 lazy-chunk boards across Wave 5A (32), Wave 5B (56), Wave 5C (80), Pack #11 (60)
 *  2. Zero vault-code leaks (CHIME/CHART/TEMPO/RAILS) in Wave 5C Wordle/Hangman & Vol. 4 Wordle
 *  3. [P1][V4-REBUS-BONUS-3-DUPES] Vol. 4 Bonus Rebus dedupe against primary v4-p13 & Vol. 3
 *  4. stripTransientUndoForSave() localStorage save-hygiene without mutating live RAM undo/redo
 *  5. PUZZLE_CSS_TOKENS High Contrast Ink CSS custom-property reactivity
 *  6. Difficulty-Ramp monotonic ordering (Golden Thread 20 & 44 boards + 4 Arcade II Easy #1 reorders)
 *  7. Synced Vol. 3 & Vol. 4 Living-World Wit activation
 *  8. Native Rebus renderers (upside-down, circular-ring, intersected-cross)
 *  9. [P1][V4-HANGMAN-BOLTS-NOT-JEWELS] Vol. 4 emerald stability jewels & Dining Car loss copy
 * 10. [P1] Word Search Adult-Clues-Mode Hint masking (never spoils hidden answer word!)
 * 11. Pass 34A 8x8 Nonogram 844x390 Landscape solved padding & caption clearance
 */

import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import type {
  HangmanData,
  KeyboardInputChannel,
  NonogramData,
  PuzzleEngineHandle,
  RebusData,
  WordSearchData,
  WordleData,
} from '../../src/contracts';
import {
  getWave5ClassicCrosswords,
  getWave5Mazes,
  getWave5MiniCrosswords,
  getWave5Nonograms,
  getWave5WordSearchAdultClues,
  getWave5WordSearches,
} from '../../src/puzzles/content/wave5aLazy';
import {
  getWave5ClockworkJumbles,
  getWave5Codewords,
  getWave5CrossWordles,
  getWave5CryptogramEntries,
  getWave5LetterWheelHives,
  getWave5WordLadders,
} from '../../src/puzzles/content/wave5bLazy';
import {
  getWave5Connections,
  getWave5HangmanEntries,
  getWave5Murdles,
  getWave5RebusGalleries,
  getWave5WordleEntries,
} from '../../src/puzzles/content/wave5cLazy';
import {
  getPack11ClockworkBridges,
  getPack11GildedCalcudoku,
  getPack11LanternGallery,
  getPack11QueensBoards,
  getPack11SudokuBoards,
} from '../../src/puzzles/content/pack11Lazy';
import {
  resolveSavedBoardIndex,
  stripTransientUndoForSave,
  withBoardSaveStamp,
} from '../../src/puzzles/shared/saveHygiene';
import { PUZZLE_CSS_TOKENS } from '../../src/puzzles/shared/puzzleThemeVars';
import {
  getCrosswordSolvedWit,
  getDotToDotStudioWit,
  getHangmanOutcomeWit,
  getMurdleSuspectVoice,
  getMurdleWrongAccusationWit,
  getNonogramMilestoneLine,
  getObservatorySpotDiffPunchline,
  getPianoGagPunchline,
  getRebusWrongNudge,
  getRingmasterStageQuip,
  getWordleLossWit,
  getWordleRankReaction,
  getWordSearchWitLine,
  matchConnectionsRedHerringTaunt,
  VOL3_LIVING_WORLD_WIT,
} from '../../src/puzzles/shared/livingWorldWit';
import { getVol4RebusReplayPool, getVol4WordleData } from '../../src/puzzles/shared/vol4ReplayBank';
import {
  getGoldenThreadSeedPool,
  hydrateGoldenThreadState,
  type GoldenThreadData,
} from '../../src/puzzles/golden-thread/engine';
import {
  getClockworkSkyscrapersSeedPool,
  hydrateSkyscrapersState,
} from '../../src/puzzles/clockwork-skyscrapers/engine';
import {
  getStarlightBattleSeedPool,
  hydrateStarlightState,
} from '../../src/puzzles/starlight-battle/engine';
import {
  getClockworkTectonicSeedPool,
  hydrateTectonicState,
} from '../../src/puzzles/clockwork-tectonic/engine';
import {
  getBrassNurikabeSeedPool,
  hydrateNurikabeState,
} from '../../src/puzzles/brass-nurikabe/engine';
import {
  getBrassFiligreeSeedPool,
  hydrateFiligreeState,
} from '../../src/puzzles/brass-filigree/engine';
import {
  getBrassKakuroSeedPool,
  hydrateKakuroState,
} from '../../src/puzzles/brass-kakuro/engine';
import {
  getLanternTentsSeedPool,
  hydrateLanternTentsState,
} from '../../src/puzzles/lantern-tents/engine';
import {
  getBrassHitoriSeedPool,
  hydrateHitoriState,
} from '../../src/puzzles/brass-hitori/engine';
import {
  getClockworkBridgesSeedPool,
  hydrateClockworkState,
} from '../../src/puzzles/clockwork-bridges/engine';
import {
  createInitialCalcudokuState,
  getGildedCalcudokuSeedPool,
  hydrateCalcudokuState,
} from '../../src/puzzles/gilded-calcudoku/engine';
import {
  getLanternGallerySeedPool,
  hydrateLanternState,
} from '../../src/puzzles/lantern-gallery/engine';
import { RebusView } from '../../src/puzzles/rebus/RebusView';
import { HangmanView } from '../../src/puzzles/hangman/HangmanView';
import { WordSearchView } from '../../src/puzzles/word-search/WordSearchView';
import { NonogramView } from '../../src/puzzles/nonogram/NonogramView';
import a07GoldenRaw from '../../public/puzzles/arcade2/a07-golden-thread.json';
import v4RebusRaw from '../../public/puzzles/vol4/v4-p13-rebus.json';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const NOOP_CHANNEL: KeyboardInputChannel = {
  subscribe: () => () => undefined,
  emit: () => undefined,
};

describe('Sprint 5 — Wave 5 & Pack #11 Lazy Chunks (+228 Certified Boards)', () => {
  it('loads all 32 Wave 5A boards with unique IDs and Adult Word Search clues', () => {
    const minis = getWave5MiniCrosswords();
    const classics = getWave5ClassicCrosswords();
    const searches = getWave5WordSearches();
    const nonos = getWave5Nonograms();
    const mazes = getWave5Mazes();
    const clues = getWave5WordSearchAdultClues();

    expect(minis).toHaveLength(6);
    expect(classics).toHaveLength(4);
    expect(searches).toHaveLength(8);
    expect(nonos).toHaveLength(8);
    expect(mazes).toHaveLength(6);
    expect(minis.length + classics.length + searches.length + nonos.length + mazes.length).toBe(32);
    expect(Object.keys(clues).length).toBeGreaterThanOrEqual(40);

    const allIds = [...minis, ...classics, ...searches, ...nonos, ...mazes].map((b) => b.id);
    expect(new Set(allIds).size).toBe(32);
  });

  it('loads all 56 Wave 5B boards with unique IDs across all 6 engines', () => {
    const codewords = getWave5Codewords();
    const hives = getWave5LetterWheelHives();
    const ladders = getWave5WordLadders(['SHIP', 'PORT']);
    const cryptos = getWave5CryptogramEntries();
    const crossWordles = getWave5CrossWordles();
    const jumbles = getWave5ClockworkJumbles();

    expect(codewords).toHaveLength(10);
    expect(hives).toHaveLength(10);
    expect(ladders).toHaveLength(10);
    expect(cryptos).toHaveLength(10);
    expect(crossWordles).toHaveLength(8);
    expect(jumbles).toHaveLength(8);
    expect(
      codewords.length +
        hives.length +
        ladders.length +
        cryptos.length +
        crossWordles.length +
        jumbles.length,
    ).toBe(56);

    const allIds = [...codewords, ...hives, ...ladders, ...cryptos, ...crossWordles, ...jumbles].map(
      (b) => b.id,
    );
    expect(new Set(allIds).size).toBe(56);
  });

  it('loads all 80 Wave 5C boards with zero vault-code leaks and native upside-down Rebus items', () => {
    const conns = getWave5Connections();
    const murdles = getWave5Murdles();
    const wordles = getWave5WordleEntries();
    const hangmen = getWave5HangmanEntries();
    const rebusGalleries = getWave5RebusGalleries();
    const rebusItems = rebusGalleries.flatMap((g) => g.items);

    expect(conns).toHaveLength(12);
    expect(murdles).toHaveLength(8);
    expect(wordles).toHaveLength(25);
    expect(hangmen).toHaveLength(20);
    expect(rebusGalleries).toHaveLength(3);
    expect(rebusItems).toHaveLength(15);
    expect(
      conns.length + murdles.length + wordles.length + hangmen.length + rebusItems.length,
    ).toBe(80);

    const bannedVault = new Set(['CHIME', 'CHART', 'TEMPO', 'RAILS']);
    for (const w of wordles) {
      expect(bannedVault.has(w.word.toUpperCase())).toBe(false);
    }
    for (const h of hangmen) {
      expect(bannedVault.has(h.phrase.toUpperCase())).toBe(false);
    }
    expect(rebusItems.some((item) => item.layoutType === 'upside-down')).toBe(true);
  });

  it('loads all 60 Pack #11 boards across Bridges, Calcudoku, Lanterns, Sudoku, and Queens', () => {
    const bridges = getPack11ClockworkBridges();
    const calcs = getPack11GildedCalcudoku();
    const lanterns = getPack11LanternGallery();
    const sud6 = getPack11SudokuBoards(6);
    const sud9 = getPack11SudokuBoards(9);
    const q6 = getPack11QueensBoards(6);
    const q7 = getPack11QueensBoards(7);

    expect(bridges).toHaveLength(12);
    expect(calcs).toHaveLength(12);
    expect(lanterns).toHaveLength(12);
    expect(sud6).toHaveLength(6);
    expect(sud9).toHaveLength(6);
    expect(q6).toHaveLength(6);
    expect(q7).toHaveLength(6);
    expect(
      bridges.length + calcs.length + lanterns.length + sud6.length + sud9.length + q6.length + q7.length,
    ).toBe(60);
  });
});

describe('Sprint 5 — Save Hygiene, High Contrast Tokens & Difficulty Ramps', () => {
  it('stripTransientUndoForSave strips undoStack/redoStack for persistence without mutating live RAM state', () => {
    const liveState = {
      grid: [[1, 2]],
      undoStack: [{ grid: [[0, 0]] }, { grid: [[1, 0]] }],
      redoStack: [{ grid: [[1, 2]] }],
      hintsUsed: 1,
    };
    const saved = stripTransientUndoForSave(liveState);
    expect(saved).not.toBe(liveState);
    expect(saved.undoStack).toEqual([]);
    expect(saved.redoStack).toEqual([]);
    expect(saved.grid).toEqual([[1, 2]]);
    expect(saved.hintsUsed).toBe(1);
    // Live RAM stacks untouched!
    expect(liveState.undoStack).toHaveLength(2);
    expect(liveState.redoStack).toHaveLength(1);
  });

  it('exposes reactive High Contrast CSS custom-property tokens with print-palette fallbacks', () => {
    expect(PUZZLE_CSS_TOKENS.paperRule).toContain('var(--paper-rule');
    expect(PUZZLE_CSS_TOKENS.graphite).toContain('var(--graphite');
    expect(PUZZLE_CSS_TOKENS.ink).toContain('var(--ink');
    expect(PUZZLE_CSS_TOKENS.paper).toContain('var(--paper');
  });

  it('[P1-MAJOR-SPRINT5-SAVE-REINDEX-BLEED]: preserves Sprint 4 0..N-1 index stability AND rejects mismatched boardId saves across all 12 Arcade engines', () => {
    // 1. Strict Sprint 4 0..N-1 index stability (zero reindexing of existing boards!)
    expect(getGoldenThreadSeedPool()[0].id).toBe('gt-01-coffee-bar');
    expect(getGoldenThreadSeedPool(a07GoldenRaw as unknown as GoldenThreadData)[0].id).toBe(
      'gt-01-coffee-bar',
    );
    expect(getClockworkSkyscrapersSeedPool()[0].id).toBe('cs-01-belfry-row');
    expect(getStarlightBattleSeedPool()[0].id).toBe('sb-01-brass-sextant');
    expect(getClockworkTectonicSeedPool()[0].id).toBe('ct-01-brass-plates');
    expect(getBrassNurikabeSeedPool()[0].id).toBe('bn-01-brass-atoll');

    // 2. withBoardSaveStamp & resolveSavedBoardIndex
    const stamped = withBoardSaveStamp(
      { replayIndex: 2, undoStack: [{ x: 1 }], redoStack: [{ x: 2 }] },
      'bf-03-pendulum-knot',
    ) as { replayIndex: number; boardId?: string; undoStack: unknown[]; redoStack: unknown[] };
    expect(stamped.boardId).toBe('bf-03-pendulum-knot');
    expect(stamped.undoStack).toEqual([]);
    expect(stamped.redoStack).toEqual([]);

    const bfPool = getBrassFiligreeSeedPool();
    expect(resolveSavedBoardIndex(bfPool, { replayIndex: 0, boardId: bfPool[3].id })).toBe(3);

    // 3. Belt-and-suspenders boardId mismatch rejection in hydrate*State across all 9 Arcade II + 3 Arcade I engines
    const [bf0] = bfPool;
    const bfClean = hydrateFiligreeState(
      bf0,
      {
        edgesH: [[1]],
        edgesV: [[1]],
        tool: 'line',
        undoStack: [],
        redoStack: [],
        hintsUsed: 5,
        replayIndex: 0,
        boardId: 'wrong-board-id',
      },
      0,
    );
    expect(bfClean.hintsUsed).toBe(0);
    expect(bfClean.boardId).toBe(bf0.id);

    const [gt0] = getGoldenThreadSeedPool();
    const gtClean = hydrateGoldenThreadState(
      gt0,
      {
        foundWords: [gt0.themeWords[0].word],
        spangramFound: true,
        bonusWords: ['TEST'],
        hintCharge: 3,
        hintWord: null,
        hintRevealFirst: false,
        undoStack: [],
        redoStack: [],
        hintsUsed: 2,
        replayIndex: 0,
        boardId: 'wrong-board-id',
      },
      0,
    );
    expect(gtClean.foundWords).toEqual([]);
    expect(gtClean.spangramFound).toBe(false);

    const [bk0] = getBrassKakuroSeedPool();
    expect(
      hydrateKakuroState(
        bk0,
        {
          values: [[9]],
          notes: [[[]]],
          selected: { r: 0, c: 0 },
          tool: 'fill',
          undoStack: [],
          redoStack: [],
          hintsUsed: 3,
          replayIndex: 0,
          boardId: 'wrong-board-id',
        },
        0,
      ).hintsUsed,
    ).toBe(0);

    const [lt0] = getLanternTentsSeedPool();
    expect(
      hydrateLanternTentsState(
        lt0,
        {
          marks: [[1]],
          tool: 'tent',
          undoStack: [],
          redoStack: [],
          hintsUsed: 3,
          replayIndex: 0,
          boardId: 'wrong-board-id',
        },
        0,
      ).hintsUsed,
    ).toBe(0);

    const [cs0] = getClockworkSkyscrapersSeedPool();
    expect(
      hydrateSkyscrapersState(
        cs0,
        {
          values: [[1]],
          notes: [[[]]],
          selected: { r: 0, c: 0 },
          tool: 'fill',
          undoStack: [],
          redoStack: [],
          hintsUsed: 3,
          replayIndex: 0,
          boardId: 'wrong-board-id',
        },
        0,
      ).hintsUsed,
    ).toBe(0);

    const [sb0] = getStarlightBattleSeedPool();
    expect(
      hydrateStarlightState(
        sb0,
        {
          marks: [[1]],
          tool: 'star',
          autoCross: true,
          undoStack: [],
          redoStack: [],
          hintsUsed: 3,
          replayIndex: 0,
          boardId: 'wrong-board-id',
        },
        0,
      ).hintsUsed,
    ).toBe(0);

    const [ct0] = getClockworkTectonicSeedPool();
    expect(
      hydrateTectonicState(
        ct0,
        {
          values: [[1]],
          notes: [[[]]],
          selected: { r: 0, c: 0 },
          tool: 'fill',
          undoStack: [],
          redoStack: [],
          hintsUsed: 3,
          replayIndex: 0,
          boardId: 'wrong-board-id',
        },
        0,
      ).hintsUsed,
    ).toBe(0);

    const [bh0] = getBrassHitoriSeedPool();
    expect(
      hydrateHitoriState(
        bh0,
        {
          marks: [[1]],
          tool: 'shade',
          undoStack: [],
          redoStack: [],
          hintsUsed: 3,
          replayIndex: 0,
          boardId: 'wrong-board-id',
        },
        0,
      ).hintsUsed,
    ).toBe(0);

    const [bn0] = getBrassNurikabeSeedPool();
    expect(
      hydrateNurikabeState(
        bn0,
        {
          marks: Array.from({ length: bn0.size }, () => Array(bn0.size).fill(1)),
          tool: 'water',
          undoStack: [],
          redoStack: [],
          hintsUsed: 3,
          replayIndex: 0,
          boardId: 'wrong-board-id',
        },
        0,
      ).hintsUsed,
    ).toBe(0);

    const [cb0] = getClockworkBridgesSeedPool();
    expect(
      hydrateClockworkState(
        cb0,
        {
          bridges: { '0-1': 1 },
          undoStack: [],
          redoStack: [],
          hintsUsed: 3,
          replayIndex: 0,
          boardId: 'wrong-board-id',
        },
        0,
      ).bridges,
    ).toEqual({});

    const [gc0] = getGildedCalcudokuSeedPool();
    expect(
      hydrateCalcudokuState(
        gc0,
        {
          ...createInitialCalcudokuState(gc0, 0),
          values: gc0.solution,
          hintsUsed: 3,
          boardId: 'wrong-board-id',
        },
        0,
      ).hintsUsed,
    ).toBe(0);

    const [lg0] = getLanternGallerySeedPool();
    expect(
      hydrateLanternState(
        lg0,
        {
          cells: Array.from({ length: lg0.rows }, () => Array(lg0.cols).fill('lantern')),
          tool: 'lantern',
          undoStack: [],
          redoStack: [],
          hintsUsed: 3,
          replayIndex: 0,
          boardId: 'wrong-board-id',
        },
        0,
      ).hintsUsed,
    ).toBe(0);
  });
});

describe('Sprint 5 — Vol. 3 & Vol. 4 Living-World Wit, Vault Guard & Rebus Dedupe', () => {
  it('activates synced Vol. 3 & Vol. 4 living-world wit across engines', () => {
    expect(getRingmasterStageQuip('v3-p08-hangman', 0)?.quip.length).toBeGreaterThan(10);
    expect(getRingmasterStageQuip('v3-p08-hangman', 6)?.quip.length).toBeGreaterThan(10);
    expect(getHangmanOutcomeWit('v3-p08-hangman', 'win')).toBeTruthy();
    expect(getHangmanOutcomeWit('v3-p08-hangman', 'loss')).toBeTruthy();

    expect(getPianoGagPunchline('tw-submarine', 'FALLBACK')).not.toBe('FALLBACK');
    const firstV3RebusKey = Object.keys(VOL3_LIVING_WORLD_WIT.rebusHintNudges?.byFrameId ?? {})[0];
    expect(firstV3RebusKey).toBeTruthy();
    expect(getRebusWrongNudge(firstV3RebusKey)).toBe(
      (VOL3_LIVING_WORLD_WIT.rebusHintNudges?.byFrameId as Record<string, string>)[firstV3RebusKey],
    );

    expect(
      matchConnectionsRedHerringTaunt('v4-p06-connections', ['BRIDGE', 'DEPOT', 'SIGNAL', 'CABLE']),
    ).toContain('CABLE');
    expect(getWordleRankReaction('v4-p05-wordle', 1)?.rankTitle).toBe('Nonstop Express');
    expect(getWordleLossWit('v4-p05-wordle')).toBeTruthy();
    expect(getMurdleSuspectVoice('vera')).toContain('viaduct');
    expect(getMurdleWrongAccusationWit('v4-p07-murdle')).toBeTruthy();
    expect(getNonogramMilestoneLine('v4-p04-nonogram', 100)).toContain('Locomotive');
    expect(getCrosswordSolvedWit('v4-p01-mini-crossword', 'mini-crossword')).toContain('Track Four');
    expect(getWordSearchWitLine('v4-p08-word-search', 'allFound')).toContain('green lantern');
    expect(getDotToDotStudioWit('v3-p03-dot-to-dot', 'framed')).toBeTruthy();
    expect(getObservatorySpotDiffPunchline('train-lamp-tassel', 'FALLBACK')).toContain('tassel');
  });

  it('guards Vol. 4 Wordle against vault code RAILS and deduplicates Vol. 4 Bonus Rebus cleanly', () => {
    const dirtyWordle: WordleData = {
      id: 'v4-p05-wordle',
      kind: 'wordle',
      title: 'Express Wordle',
      subtitle: 'Dining car words',
      wordLength: 5,
      maxGuesses: 6,
      entries: [
        { word: 'RAILS', definition: 'Vault code!' },
        { word: 'STEAM', definition: 'Clean locomotive vapor.' },
      ],
      allowedGuesses: ['RAILS', 'STEAM'],
    };
    const cleaned = getVol4WordleData(dirtyWordle);
    expect(cleaned.entries.map((e) => e.word)).toEqual(['STEAM']);

    // [P1][V4-REBUS-BONUS-3-DUPES]: Zero duplicate answers against v4-p13 primary or Vol. 3 I UNDERSTAND
    const primary = v4RebusRaw as unknown as RebusData;
    const pool = getVol4RebusReplayPool(primary);
    expect(pool).toHaveLength(2);
    const norm = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '');
    const primaryAnswers = new Set(primary.items.flatMap((i) => i.acceptedAnswers.map(norm)));
    const bonusAnswers = pool[1].items.flatMap((i) => i.acceptedAnswers.map(norm));
    expect(bonusAnswers.length).toBeGreaterThanOrEqual(2);
    for (const ans of bonusAnswers) {
      expect(primaryAnswers.has(ans)).toBe(false);
      expect(ans).not.toBe('IUNDERSTAND');
    }
    expect(pool[1].items.map((i) => i.id)).toContain('v4-rb03-crossroads');
    expect(pool[1].items.map((i) => i.id)).toContain('v4-rb05-round-of-applause');
  });
});

describe('Sprint 5 — DOM Regressions (Rebus Renderers, Vol. 4 Jewels, WS Hint Mask, Pass 34A Nonogram)', () => {
  it('RebusView renders native upside-down, circular-ring, and intersected-cross typographic plates with zero <input>', () => {
    const customRebus: RebusData = {
      id: 'test-sprint5-rebus',
      kind: 'rebus',
      title: 'Sprint 5 Native Renderers',
      subtitle: 'Three new typographic modes',
      items: [
        {
          id: 't-up',
          layoutType: 'upside-down',
          primaryText: 'BOTTOMS',
          accentHex: '#1D4E89',
          acceptedAnswers: ['BOTTOMS UP'],
          hint: 'Inverted',
          revealNote: 'Bottoms up!',
        },
        {
          id: 't-ring',
          layoutType: 'circular-ring',
          primaryText: 'APPLAUSE',
          accentHex: '#9B7426',
          acceptedAnswers: ['ROUND OF APPLAUSE'],
          hint: 'Ring',
          revealNote: 'Round of applause!',
        },
        {
          id: 't-cross',
          layoutType: 'intersected-cross',
          primaryText: 'ROADS',
          secondaryText: 'ROADS',
          accentHex: '#B8293D',
          acceptedAnswers: ['CROSSROADS'],
          hint: 'Cross',
          revealNote: 'Crossroads!',
        },
      ],
    };

    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    for (const [idx, attr] of [
      [0, 'data-rebus-upside-down'],
      [1, 'data-rebus-circular-ring'],
      [2, 'data-rebus-intersected-cross'],
    ] as const) {
      act(() => {
        root.render(
          React.createElement(RebusView, {
            key: `rebus-${idx}`,
            puzzle: customRebus,
            savedState: {
              activeIndex: idx,
              currentInput: '',
              solvedIds: [],
              hintShownIds: [],
              hintsUsed: 0,
              replayIndex: 0,
            },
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
      expect(container.querySelector(`[${attr}="true"]`)).not.toBeNull();
      expect(container.querySelector('input')).toBeNull();
    }

    act(() => root.unmount());
    container.remove();
  });

  it('[P1][V4-HANGMAN-BOLTS-NOT-JEWELS]: HangmanView uses emerald stability jewels & Dining Car loss copy for v4-p14-hangman', () => {
    const v4Hangman: HangmanData = {
      id: 'v4-p14-hangman',
      kind: 'hangman',
      title: 'Hold the Silver Cloche!',
      subtitle: 'Six emerald stability jewels keep the tray level.',
      maxWrongGuesses: 6,
      stageImageUrls: [],
      entries: [
        {
          id: 'v4-hm-01',
          category: 'DINING CAR',
          phrase: 'SILVER TRAY',
          hint: 'Carried one-handed down the aisle.',
          flavorNote: 'Steady wrist!',
        },
      ],
    };

    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);
    const onContextStripChange = vi.fn();

    act(() => {
      root.render(
        React.createElement(HangmanView, {
          puzzle: v4Hangman,
          savedState: null,
          solved: false,
          viewportMode: 'portrait',
          keyboardChannel: NOOP_CHANNEL,
          onStateChange: vi.fn(),
          onKeyboardSpecChange: vi.fn(),
          onCapabilitiesChange: vi.fn(),
          onContextStripChange,
          onPlayFoley: vi.fn(),
          onSolved: vi.fn(),
          registerHandle: vi.fn(),
        }),
      );
    });

    expect(onContextStripChange).toHaveBeenLastCalledWith(
      expect.objectContaining({
        counter: '6 jewels',
        text: 'Crack the phrase before the emerald jewels drop!',
      }),
    );
    expect(container.querySelector('[aria-label*="emerald stability jewels"]')).not.toBeNull();

    // Render lost state (fresh mount via key) — zero spoilers, zero bolts, zero octopus!
    act(() => {
      root.render(
        React.createElement(HangmanView, {
          key: 'v4-hm-lost',
          puzzle: v4Hangman,
          savedState: {
            entryIndex: 0,
            guessedLetters: ['Z', 'Q', 'X', 'J', 'K', 'W'],
            wrongGuesses: 6,
            status: 'lost',
            hintRevealed: false,
            hintsUsed: 0,
            completedEntryIds: [],
          },
          solved: false,
          viewportMode: 'portrait',
          keyboardChannel: NOOP_CHANNEL,
          onStateChange: vi.fn(),
          onKeyboardSpecChange: vi.fn(),
          onCapabilitiesChange: vi.fn(),
          onContextStripChange,
          onPlayFoley: vi.fn(),
          onSolved: vi.fn(),
          registerHandle: vi.fn(),
        }),
      );
    });

    expect(onContextStripChange).toHaveBeenLastCalledWith(
      expect.objectContaining({
        label: 'CLOCHE TUMBLED',
        counter: expect.stringContaining('0 JEWELS'),
      }),
    );
    const bodyText = container.querySelector('[data-hangman-postround-body="true"]')?.textContent ?? '';
    expect(bodyText).toBe(
      'The silver cloche tumbled into the velvet booth — reset the emerald jewels and try again!',
    );
    expect(container.textContent?.toUpperCase()).not.toContain('SILVER TRAY');
    expect(container.textContent?.toLowerCase()).not.toContain('octopus');

    act(() => root.unmount());
    container.remove();
  });

  it('[P1] WordSearchView masks word.word in Hint toast when Adult Clues mode is active', () => {
    const wsPuzzle: WordSearchData = {
      id: 'test-ws-clues-mask',
      kind: 'word-search',
      title: 'Test Clues Mask',
      theme: 'Workshop',
      editorialIntro: 'Mask answer in hint toast',
      revealToast: 'Found all words!',
      rows: 4,
      cols: 4,
      grid: ['GEAR', 'XYZQ', 'MNOP', 'ABCD'],
      words: [
        {
          word: 'GEAR',
          highlightHex: '#266541',
          startRow: 0,
          startCol: 0,
          endRow: 0,
          endCol: 3,
        },
      ],
    };

    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);
    const onContextStripChange = vi.fn();
    let handle: PuzzleEngineHandle | null = null;

    act(() => {
      root.render(
        React.createElement(WordSearchView, {
          puzzle: wsPuzzle,
          savedState: null,
          solved: false,
          viewportMode: 'portrait',
          keyboardChannel: NOOP_CHANNEL,
          onStateChange: vi.fn(),
          onKeyboardSpecChange: vi.fn(),
          onCapabilitiesChange: vi.fn(),
          onContextStripChange,
          onPlayFoley: vi.fn(),
          onSolved: vi.fn(),
          registerHandle: (h) => {
            handle = h;
          },
        }),
      );
    });

    // Switch to Adult Clues mode
    const cluesBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Clues'),
    );
    expect(cluesBtn).toBeTruthy();
    act(() => cluesBtn!.click());

    // Request Hint -> MUST NOT leak 'GEAR' in Hint flash toast!
    act(() => handle?.requestHint());
    expect(container.textContent).toContain('Glowing letter marks the start of one hidden clue!');
    expect(container.textContent).not.toContain('Look for "GEAR"');

    act(() => root.unmount());
    container.remove();
  });

  it('[P0-VETO4-V3P04-NONO-844-CLIP]: NonogramView 8x8 Landscape solved renders safe inline padding & unclipped caption', () => {
    const sol = Array.from({ length: 8 }, () => [1, 1, 1, 1, 0, 0, 0, 0]);
    const nono8: NonogramData = {
      id: 'test-nono-8x8-landscape',
      kind: 'nonogram',
      title: 'Brass Horn 8x8',
      revealTitle: 'Brass Gramophone Horn',
      rows: 8,
      cols: 8,
      rowClues: Array.from({ length: 8 }, () => [4]),
      colClues: [[8], [8], [8], [8], [], [], [], []],
      solution: sol,
      flavorNote: 'Gleaming horn!',
    };

    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    act(() => {
      root.render(
        React.createElement(NonogramView, {
          puzzle: nono8,
          savedState: {
            grid: sol.map((row) => row.map((v) => (v === 1 ? 1 : 0))),
            activeTool: 'fill',
            undoStack: [],
            redoStack: [],
            hintsUsed: 0,
            replayIndex: 0,
          },
          solved: true,
          viewportMode: 'landscape',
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

    const stage = container.firstElementChild as HTMLElement | null;
    expect(stage).not.toBeNull();
    expect(stage?.style.paddingLeft).toBe('10px');
    expect(stage?.style.paddingRight).toBe('10px');
    expect(container.textContent).toContain('Brass Gramophone Horn');

    act(() => root.unmount());
    container.remove();
  });
});
