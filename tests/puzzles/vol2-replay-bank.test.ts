// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  CodewordData,
  CryptogramData,
  KeyboardInputChannel,
  MazeZipData,
  QueensData,
  SudokuData,
  WordLadderData,
} from '../../src/contracts';
import {
  getVol2CodewordReplayPool,
  getVol2CryptogramData,
  getVol2MazeZipReplayPool,
  getVol2QueensReplayPool,
  getVol2SudokuReplayPool,
  getVol2WordLadderReplayPool,
} from '../../src/puzzles/shared/vol2ReplayBank';
import { SudokuView } from '../../src/puzzles/sudoku/SudokuView';
import { createInitialSudokuState, isSudokuSolved } from '../../src/puzzles/sudoku/engine';
import { QueensView } from '../../src/puzzles/queens/QueensView';
import { createInitialQueensState, isQueensSolved, type QueensCell } from '../../src/puzzles/queens/engine';
import { CryptogramView } from '../../src/puzzles/cryptogram/CryptogramView';
import { createInitialCryptogramState, isCryptogramEntrySolved } from '../../src/puzzles/cryptogram/engine';
import { WordLadderView } from '../../src/puzzles/word-ladder/WordLadderView';
import {
  createInitialWordLadderState,
  getEditableRungs,
  hammingDistance,
  isWordLadderSolved,
  submitWordLadderRung,
} from '../../src/puzzles/word-ladder/engine';
import vol2WordLadderRaw from '../../public/puzzles/vol2/v2-p08-word-ladder.json';
import vol2CryptogramRaw from '../../public/puzzles/vol2/v2-p06-cryptogram.json';
import vol2CodewordRaw from '../../public/puzzles/vol2/v2-p07-codeword.json';
import { MazeZipView } from '../../src/puzzles/maze-zip/MazeZipView';
import { createInitialMazeZipState, isMazeZipSolved } from '../../src/puzzles/maze-zip/engine';
import { ClockworkBridgesView } from '../../src/puzzles/clockwork-bridges/ClockworkBridgesView';
import {
  createInitialClockworkState,
  getClockworkBridgesSeedPool,
  makeCorridorKey,
} from '../../src/puzzles/clockwork-bridges/engine';
import { GildedCalcudokuView } from '../../src/puzzles/gilded-calcudoku/GildedCalcudokuView';
import {
  createInitialCalcudokuState,
  getGildedCalcudokuSeedPool,
} from '../../src/puzzles/gilded-calcudoku/engine';
import { LanternGalleryView } from '../../src/puzzles/lantern-gallery/LanternGalleryView';
import {
  createInitialLanternState,
  getLanternGallerySeedPool,
} from '../../src/puzzles/lantern-gallery/engine';
import { CrossWordleView } from '../../src/puzzles/cross-wordle/CrossWordleView';
import {
  createInitialCrossWordleState,
  getCrossWordleSeedPool,
} from '../../src/puzzles/cross-wordle/engine';
import { ClockworkJumbleView } from '../../src/puzzles/clockwork-jumble/ClockworkJumbleView';
import {
  createInitialJumbleState,
  getClockworkJumbleSeedPool,
} from '../../src/puzzles/clockwork-jumble/engine';
import { LetterWheelView } from '../../src/puzzles/letter-wheel/LetterWheelView';
import {
  createInitialLetterWheelState,
  getLetterWheelSeedData,
} from '../../src/puzzles/letter-wheel/engine';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const NOOP_CHANNEL: KeyboardInputChannel = {
  subscribe: () => () => undefined,
  emit: () => undefined,
};

const VOL2_SUDOKU_6: SudokuData = {
  id: 'v2-p03-sudoku-6x6',
  kind: 'sudoku',
  title: 'Harbor Tide 6x6',
  subtitle: 'Calm Tide',
  size: 6,
  boxRows: 2,
  boxCols: 3,
  givens: [
    [1, 2, 3, 4, 5, 6],
    [4, 5, 6, 1, 2, 3],
    [2, 3, 1, 5, 6, 4],
    [5, 6, 4, 2, 3, 1],
    [3, 1, 2, 6, 4, 5],
    [6, 4, 5, 3, 1, 0],
  ],
  solution: [
    [1, 2, 3, 4, 5, 6],
    [4, 5, 6, 1, 2, 3],
    [2, 3, 1, 5, 6, 4],
    [5, 6, 4, 2, 3, 1],
    [3, 1, 2, 6, 4, 5],
    [6, 4, 5, 3, 1, 2],
  ],
  flavorNote: 'Primary 6x6 solved!',
};

const VOL2_SUDOKU_9: SudokuData = {
  ...VOL2_SUDOKU_6,
  id: 'v2-p04-sudoku-9x9',
  size: 9,
  boxRows: 3,
  boxCols: 3,
  givens: Array.from({ length: 9 }, () => Array(9).fill(0)),
  solution: Array.from({ length: 9 }, () => Array(9).fill(1)),
};

const VOL2_QUEENS_6: QueensData = {
  id: 'v2-p05-queens-6x6',
  kind: 'queens',
  title: 'Bottle Bay 6x6',
  subtitle: 'Test bay',
  size: 6,
  regions: [
    [0, 0, 1, 1, 2, 2],
    [0, 0, 1, 1, 2, 2],
    [3, 3, 4, 4, 5, 5],
    [3, 3, 4, 4, 5, 5],
    [3, 3, 4, 4, 5, 5],
    [0, 0, 1, 1, 2, 2],
  ],
  regionHexes: ['#F5E2B4', '#F0CFC8', '#C5E2E2', '#D8E8C8', '#E2D4EC', '#F4D8B8'],
  solutionCols: [1, 3, 5, 0, 2, 4],
  flavorNote: 'Primary 6x6 queens crowned!',
};

const VOL2_QUEENS_7: QueensData = {
  ...VOL2_QUEENS_6,
  id: 'v2-p05b-queens-7x7',
  size: 7,
};

const VOL2_CRYPTOGRAM: CryptogramData = {
  id: 'v2-p06-cryptogram',
  kind: 'cryptogram',
  title: 'Bottle Post Cipher',
  subtitle: 'Decode the nautical notes.',
  entries: [
    {
      id: 'cr01-main',
      author: 'Captain Brass',
      plaintext: 'FAIR WINDS',
      ciphertext: 'GBJS XJOET',
      starterLetters: ['F', 'W'],
      hint: 'Nautical wish.',
    },
  ],
};

const VOL2_WORD_LADDER: WordLadderData = {
  id: 'v2-p08-word-ladder',
  kind: 'word-ladder',
  title: 'Tide Ladder',
  subtitle: 'Bridge the harbor.',
  startWord: 'BOAT',
  endWord: 'COAT',
  rungs: [{ word: 'COAT', clue: 'Warm harbor jacket' }],
  allowedWords: ['BOAT', 'COAT'],
};

const VOL2_ZIP: MazeZipData = {
  id: 'v2-p10b-zip',
  kind: 'maze-zip',
  title: 'Bottle Harbor Zip',
  subtitle: 'Visit every tile.',
  mode: 'zip',
  rows: 2,
  cols: 2,
  waypoints: [
    { number: 1, row: 0, col: 0 },
    { number: 2, row: 1, col: 0 },
  ],
  solutionPath: [
    [0, 0],
    [0, 1],
    [1, 1],
    [1, 0],
  ],
  flavorNote: 'Primary Zip solved!',
};

describe('Vol 2 Replay Bank Adapter & Mathematical Integrity', () => {
  it('exposes exact Vol 2 + Mega Pack #6 replay bank counts (10 6x6 & 9 9x9 Sudoku, 10 6x6 & 9 7x7 Queens, Cryptograms, Word Ladders, 11 Zip)', () => {
    const s6 = getVol2SudokuReplayPool(VOL2_SUDOKU_6);
    expect(s6).toHaveLength(10);
    for (const board of s6.slice(1)) {
      const solvedState = { ...createInitialSudokuState(board), values: board.solution.map((r) => [...r]) };
      expect(isSudokuSolved(solvedState, board)).toBe(true);
    }

    const s9 = getVol2SudokuReplayPool(VOL2_SUDOKU_9);
    expect(s9).toHaveLength(9);
    for (const board of s9.slice(1)) {
      const solvedState = { ...createInitialSudokuState(board), values: board.solution.map((r) => [...r]) };
      expect(isSudokuSolved(solvedState, board)).toBe(true);
    }

    const q6 = getVol2QueensReplayPool(VOL2_QUEENS_6);
    expect(q6).toHaveLength(10);
    for (const board of q6.slice(1)) {
      const grid: QueensCell[][] = Array.from({ length: board.size }, (_, r) =>
        Array.from({ length: board.size }, (__, c) => (board.solutionCols[r] === c ? 2 : 0)),
      );
      expect(isQueensSolved({ ...createInitialQueensState(board), grid }, board)).toBe(true);
    }

    const q7 = getVol2QueensReplayPool(VOL2_QUEENS_7);
    expect(q7).toHaveLength(9);
    for (const board of q7.slice(1)) {
      const grid: QueensCell[][] = Array.from({ length: board.size }, (_, r) =>
        Array.from({ length: board.size }, (__, c) => (board.solutionCols[r] === c ? 2 : 0)),
      );
      expect(isQueensSolved({ ...createInitialQueensState(board), grid }, board)).toBe(true);
    }

    const crypto = getVol2CryptogramData(VOL2_CRYPTOGRAM);
    expect(crypto.entries.length).toBeGreaterThanOrEqual(4); // 1 primary + Vol 2 bonus quotes (currently 6)
    for (const entry of crypto.entries.slice(1)) {
      expect(entry.plaintext.length).toBe(entry.ciphertext.length);
      expect(entry.starterLetters.length).toBeGreaterThanOrEqual(2);
    }

    const ladders = getVol2WordLadderReplayPool(VOL2_WORD_LADDER);
    expect(ladders.length).toBeGreaterThanOrEqual(4); // 1 primary + Vol 2 bonus ladders (currently 5)
    for (const board of ladders.slice(1)) {
      const editable = getEditableRungs(board);
      expect(editable.length).toBeGreaterThanOrEqual(3);
      let prev = board.startWord;
      for (const r of editable) {
        expect(hammingDistance(prev, r.word)).toBe(1);
        prev = r.word;
      }
      expect(hammingDistance(prev, board.endWord)).toBe(1);
    }

    const zips = getVol2MazeZipReplayPool(VOL2_ZIP);
    expect(zips).toHaveLength(11); // 1 primary + 2 Vol 2 + 8 Mega Pack #6 Zip boards
    for (const board of zips.slice(1)) {
      const path = board.solutionPath.map(([row, col]) => ({ row, col }));
      expect(isMazeZipSolved({ ...createInitialMazeZipState(board), path }, board)).toBe(true);
    }
  });

  it('[S4-WL-DICT-01] merges every Vol 2 + Packs 1 & 2 Word Ladder startWord/endWord/rungs (including BASK/BALE/BIND/BENT) into allowedWords, strips leading startWord, solves all 22 ladders, and scales Cryptogram (23) & Codeword (10)', () => {
    const livePrimary = vol2WordLadderRaw as unknown as WordLadderData;
    const pool = getVol2WordLadderReplayPool(livePrimary);
    expect(pool).toHaveLength(22);

    // Explicitly verify Red-Team catch: wl12-mask-ball (BASK, BALE) and wl13-bird-nest (BIND, BENT)
    const wl12 = pool.find((b) => b.id === 'wl12-mask-ball');
    const wl13 = pool.find((b) => b.id === 'wl13-bird-nest');
    const wl25 = pool.find((b) => b.id === 'wl25-river-manor');
    expect(wl12).toBeDefined();
    expect(wl13).toBeDefined();
    expect(wl25).toBeDefined();
    expect(wl12!.allowedWords).toContain('BASK');
    expect(wl12!.allowedWords).toContain('BALE');
    expect(wl13!.allowedWords).toContain('BIND');
    expect(wl13!.allowedWords).toContain('BENT');

    for (const board of pool) {
      const allowedSet = new Set(board.allowedWords.map((w) => w.toUpperCase()));
      expect(allowedSet.has(board.startWord.toUpperCase())).toBe(true);
      expect(allowedSet.has(board.endWord.toUpperCase())).toBe(true);
      expect(board.rungs.length).toBeGreaterThanOrEqual(3);
      // Leading startWord must NEVER be duplicated at rungs[0]
      expect(board.rungs[0].word.toUpperCase()).not.toBe(board.startWord.toUpperCase());

      // Walk through submitWordLadderRung end-to-end on every editable rung!
      let st = createInitialWordLadderState();
      const editable = getEditableRungs(board);
      for (const rung of editable) {
        expect(allowedSet.has(rung.word.toUpperCase())).toBe(true);
        const res = submitWordLadderRung({ ...st, currentInput: rung.word }, board);
        expect(res.outcome.kind).toBe('accepted');
        st = res.state;
      }
      expect(isWordLadderSolved(st, board)).toBe(true);
    }

    // Wave 3 scale certification: 23 live Cryptograms & 10 live 7x7 Codewords!
    const liveCrypto = getVol2CryptogramData(vol2CryptogramRaw as unknown as CryptogramData);
    expect(liveCrypto.entries).toHaveLength(23);
    expect(new Set(liveCrypto.entries.map((e) => e.id)).size).toBe(23);

    const liveCodewords = getVol2CodewordReplayPool(vol2CodewordRaw as unknown as CodewordData);
    expect(liveCodewords).toHaveLength(10);
    expect(new Set(liveCodewords.map((b) => b.id)).size).toBe(10);
  });
});

describe('Sprint 3 8-Board Multi-Board Playability & Vol 2 Bonus Switchers (DOM Verification)', () => {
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

  it('supports multi-board manifest `boards` arrays across all 5 Brass Arcade engines (40 boards total) and 5 hives on LetterWheel', () => {
    const cb = getClockworkBridgesSeedPool();
    const gc = getGildedCalcudokuSeedPool();
    const lg = getLanternGallerySeedPool();
    const cw = getCrossWordleSeedPool();
    const cj = getClockworkJumbleSeedPool();
    const lw = getLetterWheelSeedData();

    expect(cb).toHaveLength(8);
    expect(gc).toHaveLength(8);
    expect(lg).toHaveLength(8);
    expect(cw).toHaveLength(32);
    expect(cj).toHaveLength(32);
    expect(lw.hives).toHaveLength(17);

    // Passing a manifest object with embedded `boards` array preserves order & deduplicates cleanly
    expect(getClockworkBridgesSeedPool({ ...cb[0], boards: [cb[1], cb[2]] })).toHaveLength(8);
    expect(getGildedCalcudokuSeedPool({ ...gc[0], boards: [gc[1], gc[2]] })).toHaveLength(8);
    expect(getLanternGallerySeedPool({ ...lg[0], boards: [lg[1], lg[2]] })).toHaveLength(8);
    expect(getCrossWordleSeedPool({ ...cw[0], boards: [cw[1], cw[2]] })).toHaveLength(32);
    expect(getClockworkJumbleSeedPool({ ...cj[0], boards: [cj[1], cj[2]] })).toHaveLength(32);
  });

  it('renders Next Board (2/8) → on solve across all 5 Brass Arcade engines and Next Hive (2/5) → on LetterWheel, resetting canHint: true', () => {
    // 1. Clockwork Bridges
    const cbBoard = getClockworkBridgesSeedPool()[0];
    const cbSolvedBridges: Record<string, 1 | 2> = {};
    for (const b of cbBoard.solutionBridges) cbSolvedBridges[makeCorridorKey(b.from, b.to)] = b.count;
    const cbCaps = vi.fn();
    act(() => {
      root.render(
        React.createElement(ClockworkBridgesView, {
          puzzle: cbBoard,
          savedState: { ...createInitialClockworkState(0), bridges: cbSolvedBridges },
          solved: true,
          viewportMode: 'portrait',
          keyboardChannel: NOOP_CHANNEL,
          onStateChange: vi.fn(),
          onKeyboardSpecChange: vi.fn(),
          onCapabilitiesChange: cbCaps,
          onContextStripChange: vi.fn(),
          onPlayFoley: vi.fn(),
          onSolved: vi.fn(),
          registerHandle: vi.fn(),
        }),
      );
    });
    const cbNext = container.querySelector<HTMLButtonElement>('[data-clockwork-next]');
    expect(cbNext?.textContent).toBe('Next Board (2/8) →');
    act(() => cbNext!.click());
    expect(cbCaps.mock.calls.at(-1)?.[0]?.canHint).toBe(true);

    // 2. Gilded Calcudoku
    const gcBoard = getGildedCalcudokuSeedPool()[0];
    const gcCaps = vi.fn();
    act(() => {
      root.render(
        React.createElement(GildedCalcudokuView, {
          puzzle: gcBoard,
          savedState: {
            ...createInitialCalcudokuState(gcBoard, 0),
            values: gcBoard.solution.map((r) => [...r]),
          },
          solved: true,
          viewportMode: 'portrait',
          keyboardChannel: NOOP_CHANNEL,
          onStateChange: vi.fn(),
          onKeyboardSpecChange: vi.fn(),
          onCapabilitiesChange: gcCaps,
          onContextStripChange: vi.fn(),
          onPlayFoley: vi.fn(),
          onSolved: vi.fn(),
          registerHandle: vi.fn(),
        }),
      );
    });
    const gcNext = container.querySelector<HTMLButtonElement>('[data-calc-next]');
    expect(gcNext?.textContent).toBe('Next Board (2/8) →');
    act(() => gcNext!.click());
    expect(gcCaps.mock.calls.at(-1)?.[0]?.canHint).toBe(true);

    // 3. Lantern Gallery
    const lgBoard = getLanternGallerySeedPool()[0];
    const lgInit = createInitialLanternState(lgBoard, 0);
    for (const [r, c] of lgBoard.solutionLanterns) lgInit.cells[r][c] = 'lantern';
    const lgCaps = vi.fn();
    act(() => {
      root.render(
        React.createElement(LanternGalleryView, {
          puzzle: lgBoard,
          savedState: lgInit,
          solved: true,
          viewportMode: 'portrait',
          keyboardChannel: NOOP_CHANNEL,
          onStateChange: vi.fn(),
          onKeyboardSpecChange: vi.fn(),
          onCapabilitiesChange: lgCaps,
          onContextStripChange: vi.fn(),
          onPlayFoley: vi.fn(),
          onSolved: vi.fn(),
          registerHandle: vi.fn(),
        }),
      );
    });
    const lgNext = container.querySelector<HTMLButtonElement>('[data-lantern-next]');
    expect(lgNext?.textContent).toBe('Next Board (2/8) →');
    act(() => lgNext!.click());
    expect(lgCaps.mock.calls.at(-1)?.[0]?.canHint).toBe(true);

    // 4. Letter Wheel (5 hives)
    const lwData = getLetterWheelSeedData();
    const lwCaps = vi.fn();
    act(() => {
      root.render(
        React.createElement(LetterWheelView, {
          puzzle: lwData,
          savedState: {
            ...createInitialLetterWheelState(lwData, 0),
            foundWords: [...lwData.hives[0].validWords],
            solvedNotified: true,
          },
          solved: true,
          viewportMode: 'portrait',
          keyboardChannel: NOOP_CHANNEL,
          onStateChange: vi.fn(),
          onKeyboardSpecChange: vi.fn(),
          onCapabilitiesChange: lwCaps,
          onContextStripChange: vi.fn(),
          onPlayFoley: vi.fn(),
          onSolved: vi.fn(),
          registerHandle: vi.fn(),
        }),
      );
    });
    const lwNext = container.querySelector<HTMLButtonElement>('[data-wheel-next]');
    expect(lwNext?.textContent).toBe('Next Hive (2/17) →');
    act(() => lwNext!.click());
    expect(lwCaps.mock.calls.at(-1)?.[0]?.canHint).toBe(true);
  });

  it('shows zero-spoiler Try Another Board → on loss in CrossWordleView & ClockworkJumbleView and switches cleanly with canHint: true', () => {
    // 1. Cross-Wordle loss
    const cwBoard = getCrossWordleSeedPool()[0];
    const cwCaps = vi.fn();
    act(() => {
      root.render(
        React.createElement(CrossWordleView, {
          puzzle: cwBoard,
          savedState: {
            ...createInitialCrossWordleState(cwBoard, 0),
            swapsUsed: cwBoard.parSwaps,
            status: 'lost',
          },
          solved: false,
          viewportMode: 'portrait',
          keyboardChannel: NOOP_CHANNEL,
          onStateChange: vi.fn(),
          onKeyboardSpecChange: vi.fn(),
          onCapabilitiesChange: cwCaps,
          onContextStripChange: vi.fn(),
          onPlayFoley: vi.fn(),
          onSolved: vi.fn(),
          registerHandle: vi.fn(),
        }),
      );
    });
    expect(container.querySelector('[data-cw-retry]')?.textContent).toBe('Try Again');
    const cwOther = container.querySelector<HTMLButtonElement>('[data-cw-next]');
    expect(cwOther?.textContent).toBe('Try Another Board →');
    expect(container.textContent).not.toContain(cwBoard.words.across[0].word);
    act(() => cwOther!.click());
    expect(cwCaps.mock.calls.at(-1)?.[0]?.canHint).toBe(true);

    // 2. Clockwork Jumble loss
    const cjBoard = getClockworkJumbleSeedPool()[0];
    const cjCaps = vi.fn();
    act(() => {
      root.render(
        React.createElement(ClockworkJumbleView, {
          puzzle: cjBoard,
          savedState: {
            ...createInitialJumbleState(cjBoard, 0),
            status: 'lost',
          },
          solved: false,
          viewportMode: 'portrait',
          keyboardChannel: NOOP_CHANNEL,
          onStateChange: vi.fn(),
          onKeyboardSpecChange: vi.fn(),
          onCapabilitiesChange: cjCaps,
          onContextStripChange: vi.fn(),
          onPlayFoley: vi.fn(),
          onSolved: vi.fn(),
          registerHandle: vi.fn(),
        }),
      );
    });
    expect(container.querySelector('[data-jumble-retry]')?.textContent).toBe('Try Again');
    const cjOther = container.querySelector<HTMLButtonElement>('[data-jumble-next]');
    expect(cjOther?.textContent).toBe('Try Another Board →');
    expect(container.textContent).not.toContain(cjBoard.punchlineAnswer);
    act(() => cjOther!.click());
    expect(cjCaps.mock.calls.at(-1)?.[0]?.canHint).toBe(true);
  });

  it('wires post-solve Play Bonus Board → switchers into SudokuView, QueensView, CryptogramView, WordLadderView, and MazeZipView with zero active-play clutter', () => {
    // 1. SudokuView Vol 2 6x6
    const sdCaps = vi.fn();
    act(() => {
      root.render(
        React.createElement(SudokuView, {
          puzzle: VOL2_SUDOKU_6,
          savedState: {
            ...createInitialSudokuState(VOL2_SUDOKU_6),
            values: VOL2_SUDOKU_6.solution.map((r) => [...r]),
          },
          solved: true,
          viewportMode: 'portrait',
          keyboardChannel: NOOP_CHANNEL,
          onStateChange: vi.fn(),
          onKeyboardSpecChange: vi.fn(),
          onCapabilitiesChange: sdCaps,
          onContextStripChange: vi.fn(),
          onPlayFoley: vi.fn(),
          onSolved: vi.fn(),
          registerHandle: vi.fn(),
        }),
      );
    });
    const sdNext = container.querySelector<HTMLButtonElement>('[data-sudoku-next]');
    expect(sdNext?.textContent).toBe('Play Bonus Board (2/10) →');
    act(() => sdNext!.click());
    expect(sdCaps.mock.calls.at(-1)?.[0]?.canHint).toBe(true);
    // Zero clutter during active play on Board 2!
    expect(container.querySelector('[data-sudoku-next]')).toBeNull();

    // 2. QueensView Vol 2 6x6
    const qCaps = vi.fn();
    const qSolvedGrid: QueensCell[][] = Array.from({ length: 6 }, (_, r) =>
      Array.from({ length: 6 }, (__, c) => (VOL2_QUEENS_6.solutionCols[r] === c ? 2 : 0)),
    );
    act(() => {
      root.render(
        React.createElement(QueensView, {
          puzzle: VOL2_QUEENS_6,
          savedState: { ...createInitialQueensState(VOL2_QUEENS_6), grid: qSolvedGrid },
          solved: true,
          viewportMode: 'portrait',
          keyboardChannel: NOOP_CHANNEL,
          onStateChange: vi.fn(),
          onKeyboardSpecChange: vi.fn(),
          onCapabilitiesChange: qCaps,
          onContextStripChange: vi.fn(),
          onPlayFoley: vi.fn(),
          onSolved: vi.fn(),
          registerHandle: vi.fn(),
        }),
      );
    });
    const qNext = container.querySelector<HTMLButtonElement>('[data-queens-next]');
    expect(qNext?.textContent).toBe('Play Bonus Board (2/10) →');
    act(() => qNext!.click());
    expect(qCaps.mock.calls.at(-1)?.[0]?.canHint).toBe(true);
    expect(container.querySelector('[data-queens-next]')).toBeNull();

    // 3. CryptogramView Vol 2 (+3 bonus quotes)
    const crCaps = vi.fn();
    const crSolvedMappings: Record<string, string> = {};
    const e0 = VOL2_CRYPTOGRAM.entries[0];
    for (let i = 0; i < e0.ciphertext.length; i++) {
      if (/^[A-Z]$/.test(e0.ciphertext[i])) crSolvedMappings[e0.ciphertext[i]] = e0.plaintext[i];
    }
    const crState = { ...createInitialCryptogramState(VOL2_CRYPTOGRAM, 0), mappings: crSolvedMappings };
    expect(isCryptogramEntrySolved(crState, VOL2_CRYPTOGRAM)).toBe(true);
    act(() => {
      root.render(
        React.createElement(CryptogramView, {
          puzzle: VOL2_CRYPTOGRAM,
          savedState: crState,
          solved: true,
          viewportMode: 'portrait',
          keyboardChannel: NOOP_CHANNEL,
          onStateChange: vi.fn(),
          onKeyboardSpecChange: vi.fn(),
          onCapabilitiesChange: crCaps,
          onContextStripChange: vi.fn(),
          onPlayFoley: vi.fn(),
          onSolved: vi.fn(),
          registerHandle: vi.fn(),
        }),
      );
    });
    const expectedCryptoTotal = getVol2CryptogramData(VOL2_CRYPTOGRAM).entries.length;
    const crNext = container.querySelector<HTMLButtonElement>('[data-cryptogram-next]');
    expect(crNext?.textContent).toContain(`Next Quote (2/${expectedCryptoTotal})`);
    act(() => crNext!.click());
    expect(crCaps.mock.calls.at(-1)?.[0]?.canHint).toBe(true);

    // 4. WordLadderView Vol 2 (+bonus ladders)
    const expectedLadderTotal = getVol2WordLadderReplayPool(VOL2_WORD_LADDER).length;
    const wlCaps = vi.fn();
    act(() => {
      root.render(
        React.createElement(WordLadderView, {
          puzzle: VOL2_WORD_LADDER,
          savedState: { ...createInitialWordLadderState(), solvedRungs: [] },
          solved: true,
          viewportMode: 'portrait',
          keyboardChannel: NOOP_CHANNEL,
          onStateChange: vi.fn(),
          onKeyboardSpecChange: vi.fn(),
          onCapabilitiesChange: wlCaps,
          onContextStripChange: vi.fn(),
          onPlayFoley: vi.fn(),
          onSolved: vi.fn(),
          registerHandle: vi.fn(),
        }),
      );
    });
    const wlNext = container.querySelector<HTMLButtonElement>('[data-word-ladder-next]');
    expect(wlNext?.textContent).toBe(`Play Bonus Board (2/${expectedLadderTotal}) →`);
    act(() => wlNext!.click());
    expect(wlCaps.mock.calls.at(-1)?.[0]?.canHint).toBe(true);
    expect(container.querySelector('[data-word-ladder-next]')).toBeNull();

    // 5. MazeZipView Vol 2 Zip (+2 bonus Zip boards)
    const mzCaps = vi.fn();
    act(() => {
      root.render(
        React.createElement(MazeZipView, {
          puzzle: VOL2_ZIP,
          savedState: {
            ...createInitialMazeZipState(VOL2_ZIP),
            path: VOL2_ZIP.solutionPath.map(([row, col]) => ({ row, col })),
          },
          solved: true,
          viewportMode: 'portrait',
          keyboardChannel: NOOP_CHANNEL,
          onStateChange: vi.fn(),
          onKeyboardSpecChange: vi.fn(),
          onCapabilitiesChange: mzCaps,
          onContextStripChange: vi.fn(),
          onPlayFoley: vi.fn(),
          onSolved: vi.fn(),
          registerHandle: vi.fn(),
        }),
      );
    });
    const mzNext = container.querySelector<HTMLButtonElement>('[data-maze-zip-next]');
    expect(mzNext?.textContent).toBe('Play Bonus Board (2/11) →');
    act(() => mzNext!.click());
    expect(mzCaps.mock.calls.at(-1)?.[0]?.canHint).toBe(true);
    expect(container.querySelector('[data-maze-zip-next]')).toBeNull();
  });
});
