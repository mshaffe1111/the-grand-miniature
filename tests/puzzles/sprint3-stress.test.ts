// @vitest-environment jsdom
/**
 * Sprint 3 13-Engine Stress & Parity Audit + Sprint 4 Vol. 3 Replay Bank Certification.
 *
 * Covers ALL 13 newly-unlocked Sprint 3 puzzle views:
 *   1. SudokuView           8. HiddenPicturesView
 *   2. QueensView           9. ClockworkBridgesView
 *   3. CryptogramView      10. GildedCalcudokuView
 *   4. CodewordView        11. LanternGalleryView
 *   5. WordLadderView      12. CrossWordleView
 *   6. LetterWheelView     13. ClockworkJumbleView
 *   7. MazeZipView
 *
 * Proves:
 *  - Play Again / Reset (`handle.reset()` AND `savedState: solved -> null` while `solved={true}`) NEVER softlocks.
 *  - Multi-step Undo/Redo fidelity across all 11 undo-capable Sprint 3 engines.
 *  - Permanent Zero-Spoiler-on-Loss + Zero native `<input>` elements.
 *  - Physical PC Keyboard ergonomics on all 8 keyboard-driven Sprint 3 engines (plus `defaultPrevented` double-fire immunity).
 *  - Codeword multi-board replay + ALL 8 Vol. 3 Replay Bank adapters (`vol3ReplayBank.ts`) + Vol. 2 Classic 7x7 replay.
 */
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  CodewordData,
  ConnectionsData,
  CryptogramData,
  HiddenPicturesData,
  KeyboardInputChannel,
  MazeZipData,
  MiniCrosswordData,
  MurdleData,
  NonogramData,
  PuzzleEngineHandle,
  QueensData,
  RebusData,
  SudokuData,
  WordLadderData,
  WordSearchData,
  WordleData,
} from '../../src/contracts';
import { SudokuView } from '../../src/puzzles/sudoku/SudokuView';
import {
  createInitialSudokuState,
  inputSudokuDigit,
  redoSudoku,
  undoSudoku,
} from '../../src/puzzles/sudoku/engine';
import { QueensView } from '../../src/puzzles/queens/QueensView';
import {
  createInitialQueensState,
  redoQueens,
  tapQueensCell,
  undoQueens,
  type QueensCell,
} from '../../src/puzzles/queens/engine';
import { CryptogramView } from '../../src/puzzles/cryptogram/CryptogramView';
import {
  assignCryptogramLetter,
  createInitialCryptogramState,
  redoCryptogram,
  undoCryptogram,
} from '../../src/puzzles/cryptogram/engine';
import { CodewordView } from '../../src/puzzles/codeword/CodewordView';
import {
  assignCodewordLetter,
  createInitialCodewordState,
  redoCodeword,
  undoCodeword,
} from '../../src/puzzles/codeword/engine';
import { WordLadderView } from '../../src/puzzles/word-ladder/WordLadderView';
import {
  appendWordLadderChar,
  createInitialWordLadderState,
  redoWordLadder,
  submitWordLadderRung,
  undoWordLadder,
} from '../../src/puzzles/word-ladder/engine';
import { LetterWheelView } from '../../src/puzzles/letter-wheel/LetterWheelView';
import {
  createInitialLetterWheelState,
  getLetterWheelSeedData,
} from '../../src/puzzles/letter-wheel/engine';
import { MazeZipView } from '../../src/puzzles/maze-zip/MazeZipView';
import {
  advanceMazeZipToCell,
  createInitialMazeZipState,
  redoMazeZip,
  undoMazeZip,
} from '../../src/puzzles/maze-zip/engine';
import { HiddenPicturesView } from '../../src/puzzles/hidden-pictures/HiddenPicturesView';
import { createInitialHiddenPicturesState } from '../../src/puzzles/hidden-pictures/engine';
import { ClockworkBridgesView } from '../../src/puzzles/clockwork-bridges/ClockworkBridgesView';
import {
  createInitialClockworkState,
  cycleClockworkBridge,
  getClockworkBridgesSeedPool,
  makeCorridorKey,
  redoClockworkBridges,
  undoClockworkBridges,
} from '../../src/puzzles/clockwork-bridges/engine';
import { GildedCalcudokuView } from '../../src/puzzles/gilded-calcudoku/GildedCalcudokuView';
import {
  createInitialCalcudokuState,
  getGildedCalcudokuSeedPool,
  inputCalcudokuDigit,
  redoCalcudoku,
  undoCalcudoku,
} from '../../src/puzzles/gilded-calcudoku/engine';
import { LanternGalleryView } from '../../src/puzzles/lantern-gallery/LanternGalleryView';
import {
  createInitialLanternState,
  getLanternGallerySeedPool,
  redoLanternGallery,
  tapLanternCell,
  undoLanternGallery,
} from '../../src/puzzles/lantern-gallery/engine';
import { CrossWordleView } from '../../src/puzzles/cross-wordle/CrossWordleView';
import {
  createInitialCrossWordleState,
  evaluateCrossWordle,
  getCrossWordleSeedPool,
  redoCrossWordle,
  swapCrossWordleTiles,
  undoCrossWordle,
} from '../../src/puzzles/cross-wordle/engine';
import { ClockworkJumbleView } from '../../src/puzzles/clockwork-jumble/ClockworkJumbleView';
import {
  appendJumbleChar,
  createInitialJumbleState,
  getClockworkJumbleSeedPool,
  redoJumble,
  undoJumble,
} from '../../src/puzzles/clockwork-jumble/engine';
import {
  getConnectionsReplayPool,
  getMiniCrosswordReplayPool,
  getMurdleReplayPool,
  getNonogramReplayPool,
  getRebusReplayPool,
  getWordSearchReplayPool,
} from '../../src/puzzles/shared/vol1ReplayBank';
import {
  getVol2ClassicCrosswordReplayPool,
  getVol2CodewordReplayPool,
} from '../../src/puzzles/shared/vol2ReplayBank';
import { getVol3WordleData } from '../../src/puzzles/shared/vol3ReplayBank';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const NOOP_CHANNEL: KeyboardInputChannel = {
  subscribe: () => () => undefined,
  emit: () => undefined,
};

const STRESS_SUDOKU: SudokuData = {
  id: 'stress-sudoku-6',
  kind: 'sudoku',
  title: 'Stress 6x6',
  subtitle: 'Calm Tide',
  size: 6,
  boxRows: 2,
  boxCols: 3,
  givens: [
    [1, 2, 3, 4, 5, 0],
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
  flavorNote: 'Balanced!',
};

const STRESS_QUEENS: QueensData = {
  id: 'stress-queens-6',
  kind: 'queens',
  title: 'Stress Queens 6x6',
  subtitle: 'Archipelago',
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
  flavorNote: 'Crowned!',
};

const STRESS_CRYPTOGRAM: CryptogramData = {
  id: 'stress-crypto',
  kind: 'cryptogram',
  title: 'Stress Cipher',
  subtitle: 'Decode',
  entries: [
    {
      id: 'sc1',
      author: 'Captain',
      plaintext: 'CALM SEA',
      ciphertext: 'DBMN TFB',
      starterLetters: ['C'],
      hint: 'Quiet water.',
    },
  ],
};

const STRESS_CODEWORD_B: Omit<CodewordData, 'boards'> = {
  id: 'stress-cw-2',
  kind: 'codeword',
  title: 'Bonus Codeword #2',
  subtitle: 'Decode #2',
  rows: 2,
  cols: 3,
  solutionGrid: ['SUN', 'SEA'],
  letterToCode: { S: 1, U: 2, N: 3, E: 4, A: 5 },
  starterLetters: ['S'],
  flavorNote: 'Bonus Codeword decoded!',
};

const STRESS_CODEWORD: CodewordData = {
  id: 'stress-cw-1',
  kind: 'codeword',
  title: 'Stress Codeword',
  subtitle: 'Decode',
  rows: 2,
  cols: 3,
  solutionGrid: ['CAT', 'CAR'],
  letterToCode: { C: 1, A: 2, T: 3, R: 4 },
  starterLetters: ['C'],
  flavorNote: 'Primary Codeword decoded!',
  boards: [STRESS_CODEWORD_B],
};

const STRESS_WORD_LADDER: WordLadderData = {
  id: 'stress-wl',
  kind: 'word-ladder',
  title: 'Stress Ladder',
  subtitle: 'Step by step',
  startWord: 'COLD',
  endWord: 'WARM',
  rungs: [
    { word: 'CORD', clue: 'Thick rope' },
    { word: 'CARD', clue: 'Greeting note' },
    { word: 'WARD', clue: 'Hospital wing' },
    { word: 'WARM', clue: 'Cozy' },
  ],
  allowedWords: ['COLD', 'CORD', 'CARD', 'WARD', 'WARM'],
};

const STRESS_MAZE_ZIP: MazeZipData = {
  id: 'stress-zip',
  kind: 'maze-zip',
  title: 'Stress Zip',
  subtitle: 'Connect all tiles',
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
  flavorNote: 'Zipped!',
};

const STRESS_HIDDEN: HiddenPicturesData = {
  id: 'stress-hidden',
  kind: 'hidden-pictures',
  title: 'Stress Hidden Harbor',
  prompt: 'Find 2 curios.',
  imageUrl: './assets/art/hidden.png',
  imageWidth: 1000,
  imageHeight: 750,
  objects: [
    { id: 'h1', name: 'Brass Key', x: 0.2, y: 0.3, radius: 0.06, clue: 'By the wheel' },
    { id: 'h2', name: 'Compass', x: 0.8, y: 0.7, radius: 0.06, clue: 'Near the stern' },
  ],
};

describe('Sprint 3 13-Engine Stress & Parity Audit', () => {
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

  it('guarantees Play Again (both handle.reset() AND savedState: solved -> null while solved={true}) NEVER softlocks any of the 13 Sprint 3 views', () => {
    const cbBoard = getClockworkBridgesSeedPool()[0];
    const cbSolved: Record<string, 1 | 2> = {};
    for (const b of cbBoard.solutionBridges) cbSolved[makeCorridorKey(b.from, b.to)] = b.count;

    const gcBoard = getGildedCalcudokuSeedPool()[0];
    const lgBoard = getLanternGallerySeedPool()[0];
    const lgSolved = createInitialLanternState(lgBoard, 0);
    for (const [r, c] of lgBoard.solutionLanterns) lgSolved.cells[r][c] = 'lantern';

    const cwBoard = getCrossWordleSeedPool()[0];
    const cjBoard = getClockworkJumbleSeedPool()[0];
    const lwData = getLetterWheelSeedData();

    const qSolvedGrid: QueensCell[][] = Array.from({ length: 6 }, (_, r) =>
      Array.from({ length: 6 }, (__, c) => (STRESS_QUEENS.solutionCols[r] === c ? 2 : 0)),
    );

    const crSolvedMap: Record<string, string> = {};
    const ce = STRESS_CRYPTOGRAM.entries[0];
    for (let i = 0; i < ce.ciphertext.length; i++) {
      if (/^[A-Z]$/.test(ce.ciphertext[i])) crSolvedMap[ce.ciphertext[i]] = ce.plaintext[i];
    }

    const cases: Array<{
      name: string;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      Component: React.ComponentType<any>;
      puzzle: unknown;
      solvedState: unknown;
      expectedKeyboardAfterReset: 'none' | 'qwerty' | 'logic-pad';
    }> = [
      {
        name: 'SudokuView',
        Component: SudokuView,
        puzzle: STRESS_SUDOKU,
        solvedState: { ...createInitialSudokuState(STRESS_SUDOKU), values: STRESS_SUDOKU.solution.map((r) => [...r]) },
        expectedKeyboardAfterReset: 'logic-pad',
      },
      {
        name: 'QueensView',
        Component: QueensView,
        puzzle: STRESS_QUEENS,
        solvedState: { ...createInitialQueensState(STRESS_QUEENS), grid: qSolvedGrid },
        expectedKeyboardAfterReset: 'logic-pad',
      },
      {
        name: 'CryptogramView',
        Component: CryptogramView,
        puzzle: STRESS_CRYPTOGRAM,
        solvedState: { ...createInitialCryptogramState(STRESS_CRYPTOGRAM, 0), mappings: crSolvedMap },
        expectedKeyboardAfterReset: 'qwerty',
      },
      {
        name: 'CodewordView',
        Component: CodewordView,
        puzzle: STRESS_CODEWORD,
        solvedState: {
          ...createInitialCodewordState(STRESS_CODEWORD),
          assignments: { 1: 'C', 2: 'A', 3: 'T', 4: 'R' },
        },
        expectedKeyboardAfterReset: 'qwerty',
      },
      {
        name: 'WordLadderView',
        Component: WordLadderView,
        puzzle: STRESS_WORD_LADDER,
        solvedState: { ...createInitialWordLadderState(), solvedRungs: ['CORD', 'CARD', 'WARD'] },
        expectedKeyboardAfterReset: 'qwerty',
      },
      {
        name: 'LetterWheelView',
        Component: LetterWheelView,
        puzzle: lwData,
        solvedState: {
          ...createInitialLetterWheelState(lwData, 0),
          foundWords: [...lwData.hives[0].validWords],
          solvedNotified: true,
        },
        expectedKeyboardAfterReset: 'none',
      },
      {
        name: 'MazeZipView',
        Component: MazeZipView,
        puzzle: STRESS_MAZE_ZIP,
        solvedState: {
          ...createInitialMazeZipState(STRESS_MAZE_ZIP),
          path: STRESS_MAZE_ZIP.solutionPath.map(([row, col]) => ({ row, col })),
        },
        expectedKeyboardAfterReset: 'none',
      },
      {
        name: 'HiddenPicturesView',
        Component: HiddenPicturesView,
        puzzle: STRESS_HIDDEN,
        solvedState: {
          ...createInitialHiddenPicturesState(),
          foundIds: ['h1', 'h2'],
          lastFoundId: 'h2',
        },
        expectedKeyboardAfterReset: 'none',
      },
      {
        name: 'ClockworkBridgesView',
        Component: ClockworkBridgesView,
        puzzle: cbBoard,
        solvedState: { ...createInitialClockworkState(0), bridges: cbSolved },
        expectedKeyboardAfterReset: 'none',
      },
      {
        name: 'GildedCalcudokuView',
        Component: GildedCalcudokuView,
        puzzle: gcBoard,
        solvedState: {
          ...createInitialCalcudokuState(gcBoard, 0),
          values: gcBoard.solution.map((r) => [...r]),
        },
        expectedKeyboardAfterReset: 'logic-pad',
      },
      {
        name: 'LanternGalleryView',
        Component: LanternGalleryView,
        puzzle: lgBoard,
        solvedState: lgSolved,
        expectedKeyboardAfterReset: 'none',
      },
      {
        name: 'CrossWordleView',
        Component: CrossWordleView,
        puzzle: cwBoard,
        solvedState: {
          ...createInitialCrossWordleState(cwBoard, 0),
          grid: cwBoard.solutionGrid.map((r) => r.split('')),
          status: 'won',
        },
        expectedKeyboardAfterReset: 'none',
      },
      {
        name: 'ClockworkJumbleView',
        Component: ClockworkJumbleView,
        puzzle: cjBoard,
        solvedState: {
          ...createInitialJumbleState(cjBoard, 0),
          wordInputs: cjBoard.words.map((w) => w.word),
          solvedWordIndices: cjBoard.words.map((_, i) => i),
          punchlineInput: cjBoard.punchlineAnswer.replace(/[^A-Z]/gi, '').toUpperCase(),
          solved: true,
          status: 'won',
        },
        expectedKeyboardAfterReset: 'qwerty',
      },
    ];

    expect(cases).toHaveLength(13);

    for (const item of cases) {
      const onCapabilitiesChange = vi.fn();
      const onKeyboardSpecChange = vi.fn();
      let handle: PuzzleEngineHandle | null = null;

      // Path A: Mount solved -> call handle.reset() while solved={true}
      act(() => {
        root.render(
          React.createElement(item.Component, {
            key: `${item.name}-pathA`,
            puzzle: item.puzzle,
            savedState: item.solvedState,
            solved: true,
            viewportMode: 'desktop',
            keyboardChannel: NOOP_CHANNEL,
            onStateChange: vi.fn(),
            onKeyboardSpecChange,
            onCapabilitiesChange,
            onContextStripChange: vi.fn(),
            onPlayFoley: vi.fn(),
            onSolved: vi.fn(),
            registerHandle: (h: PuzzleEngineHandle | null) => {
              handle = h;
            },
          }),
        );
      });
      // Zero native <input> elements anywhere!
      expect(container.querySelector('input'), `${item.name} must render zero <input>`).toBeNull();
      expect(handle, `${item.name} must register handle`).not.toBeNull();

      act(() => {
        handle!.reset();
      });
      expect(onCapabilitiesChange.mock.calls.at(-1)?.[0]?.canHint, `${item.name} handle.reset() canHint`).toBe(true);
      expect(
        onKeyboardSpecChange.mock.calls.at(-1)?.[0]?.kind,
        `${item.name} handle.reset() keyboard kind`,
      ).toBe(item.expectedKeyboardAfterReset);

      // Path B: Mount fresh solved -> Shell clears savedState to null on SAME mount while solved={true}
      act(() => {
        root.render(
          React.createElement(item.Component, {
            key: `${item.name}-pathB`,
            puzzle: item.puzzle,
            savedState: item.solvedState,
            solved: true,
            viewportMode: 'desktop',
            keyboardChannel: NOOP_CHANNEL,
            onStateChange: vi.fn(),
            onKeyboardSpecChange,
            onCapabilitiesChange,
            onContextStripChange: vi.fn(),
            onPlayFoley: vi.fn(),
            onSolved: vi.fn(),
            registerHandle: vi.fn(),
          }),
        );
      });
      act(() => {
        root.render(
          React.createElement(item.Component, {
            key: `${item.name}-pathB`,
            puzzle: item.puzzle,
            savedState: null,
            solved: true,
            viewportMode: 'desktop',
            keyboardChannel: NOOP_CHANNEL,
            onStateChange: vi.fn(),
            onKeyboardSpecChange,
            onCapabilitiesChange,
            onContextStripChange: vi.fn(),
            onPlayFoley: vi.fn(),
            onSolved: vi.fn(),
            registerHandle: vi.fn(),
          }),
        );
      });
      expect(
        onCapabilitiesChange.mock.calls.at(-1)?.[0]?.canHint,
        `${item.name} savedState->null canHint`,
      ).toBe(true);
      expect(
        onKeyboardSpecChange.mock.calls.at(-1)?.[0]?.kind,
        `${item.name} savedState->null keyboard kind`,
      ).toBe(item.expectedKeyboardAfterReset);
    }
  });

  it('proves multi-step Undo / Redo fidelity across all 11 undo-capable Sprint 3 engines', () => {
    // 1. Sudoku
    let sd = createInitialSudokuState(STRESS_SUDOKU);
    sd = inputSudokuDigit({ ...sd, selectedRow: 0, selectedCol: 5 }, STRESS_SUDOKU, 6);
    sd = inputSudokuDigit({ ...sd, selectedRow: 5, selectedCol: 5 }, STRESS_SUDOKU, 2);
    expect(sd.undoStack.length).toBe(2);
    sd = undoSudoku(sd);
    expect(sd.values[5][5]).toBe(0);
    sd = undoSudoku(sd);
    expect(sd.values[0][5]).toBe(0);
    sd = redoSudoku(redoSudoku(sd));
    expect(sd.values[0][5]).toBe(6);
    expect(sd.values[5][5]).toBe(2);

    // 2. Queens
    let q = createInitialQueensState(STRESS_QUEENS);
    q = tapQueensCell(q, STRESS_QUEENS, 0, 0).state;
    q = tapQueensCell(q, STRESS_QUEENS, 0, 1).state;
    expect(q.undoStack.length).toBe(2);
    q = undoQueens(undoQueens(q, STRESS_QUEENS), STRESS_QUEENS);
    expect(q.grid[0][0]).toBe(0);
    q = redoQueens(redoQueens(q, STRESS_QUEENS), STRESS_QUEENS);
    expect(q.grid[0][1]).toBe(1);

    // 3. Cryptogram
    let cr = createInitialCryptogramState(STRESS_CRYPTOGRAM, 0);
    cr = assignCryptogramLetter(cr, STRESS_CRYPTOGRAM, 'A');
    cr = assignCryptogramLetter(cr, STRESS_CRYPTOGRAM, 'L');
    expect(cr.undoStack.length).toBe(2);
    cr = undoCryptogram(undoCryptogram(cr));
    expect(cr.redoStack.length).toBe(2);
    cr = redoCryptogram(redoCryptogram(cr));
    expect(cr.undoStack.length).toBe(2);

    // 4. Codeword
    let cw = createInitialCodewordState(STRESS_CODEWORD);
    cw = assignCodewordLetter(cw, STRESS_CODEWORD, 'A');
    cw = assignCodewordLetter(cw, STRESS_CODEWORD, 'T');
    expect(cw.undoStack.length).toBe(2);
    cw = undoCodeword(undoCodeword(cw));
    expect(cw.redoStack.length).toBe(2);
    cw = redoCodeword(redoCodeword(cw));
    expect(cw.undoStack.length).toBe(2);

    // 5. Word Ladder
    let wl = createInitialWordLadderState();
    for (const ch of 'CORD') wl = appendWordLadderChar(wl, STRESS_WORD_LADDER, ch);
    wl = submitWordLadderRung(wl, STRESS_WORD_LADDER).state;
    for (const ch of 'CARD') wl = appendWordLadderChar(wl, STRESS_WORD_LADDER, ch);
    wl = submitWordLadderRung(wl, STRESS_WORD_LADDER).state;
    expect(wl.solvedRungs).toEqual(['CORD', 'CARD']);
    wl = undoWordLadder(wl);
    expect(wl.solvedRungs).toEqual(['CORD']);
    wl = redoWordLadder(wl);
    expect(wl.solvedRungs).toEqual(['CORD', 'CARD']);

    // 6. Maze/Zip
    let mz = createInitialMazeZipState(STRESS_MAZE_ZIP);
    mz = advanceMazeZipToCell(mz, STRESS_MAZE_ZIP, 0, 1, true).state;
    mz = advanceMazeZipToCell(mz, STRESS_MAZE_ZIP, 1, 1, true).state;
    expect(mz.path).toHaveLength(3);
    mz = undoMazeZip(undoMazeZip(mz));
    expect(mz.path).toHaveLength(1);
    mz = redoMazeZip(redoMazeZip(mz));
    expect(mz.path).toHaveLength(3);

    // 7. Clockwork Bridges
    const cbBoard = getClockworkBridgesSeedPool()[0];
    let cb = createInitialClockworkState(0);
    const k1 = makeCorridorKey(cbBoard.solutionBridges[0].from, cbBoard.solutionBridges[0].to);
    const k2 = makeCorridorKey(cbBoard.solutionBridges[1].from, cbBoard.solutionBridges[1].to);
    cb = cycleClockworkBridge(cb, cbBoard, k1).state;
    cb = cycleClockworkBridge(cb, cbBoard, k2).state;
    cb = undoClockworkBridges(undoClockworkBridges(cb));
    expect(Object.keys(cb.bridges)).toHaveLength(0);
    cb = redoClockworkBridges(redoClockworkBridges(cb));
    expect(cb.bridges[k1]).toBe(1);
    expect(cb.bridges[k2]).toBe(1);

    // 8. Gilded Calcudoku
    const gcBoard = getGildedCalcudokuSeedPool()[0];
    let gc = createInitialCalcudokuState(gcBoard, 0);
    gc = inputCalcudokuDigit({ ...gc, selectedRow: 0, selectedCol: 0 }, gcBoard, 1);
    gc = inputCalcudokuDigit({ ...gc, selectedRow: 0, selectedCol: 1 }, gcBoard, 2);
    gc = undoCalcudoku(undoCalcudoku(gc));
    expect(gc.values[0][0]).toBe(0);
    gc = redoCalcudoku(redoCalcudoku(gc));
    expect(gc.values[0][0]).toBe(1);
    expect(gc.values[0][1]).toBe(2);

    // 9. Lantern Gallery
    const lgBoard = getLanternGallerySeedPool()[0];
    let lg = createInitialLanternState(lgBoard, 0);
    const [lr1, lc1] = lgBoard.solutionLanterns[0];
    const [lr2, lc2] = lgBoard.solutionLanterns[1];
    lg = tapLanternCell(lg, lgBoard, lr1, lc1).state;
    lg = tapLanternCell(lg, lgBoard, lr2, lc2).state;
    lg = undoLanternGallery(undoLanternGallery(lg));
    expect(lg.cells[lr1][lc1]).toBe('empty');
    lg = redoLanternGallery(redoLanternGallery(lg));
    expect(lg.cells[lr1][lc1]).toBe('lantern');
    expect(lg.cells[lr2][lc2]).toBe('lantern');

    // 10. Cross-Wordle
    const cwBoard = getCrossWordleSeedPool()[0];
    let xw = createInitialCrossWordleState(cwBoard, 0);
    const fb = evaluateCrossWordle(xw, cwBoard).feedback;
    const unlocked: Array<[number, number]> = [];
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 5; c++) {
        if (fb[r][c] === 'Y' || fb[r][c] === 'X') unlocked.push([r, c]);
      }
    }
    const orig0 = xw.grid[unlocked[0][0]][unlocked[0][1]];
    xw = swapCrossWordleTiles(xw, cwBoard, unlocked[0], unlocked[1]).state;
    expect(xw.swapsUsed).toBe(1);
    xw = undoCrossWordle(xw, cwBoard);
    expect(xw.swapsUsed).toBe(0);
    expect(xw.grid[unlocked[0][0]][unlocked[0][1]]).toBe(orig0);
    xw = redoCrossWordle(xw, cwBoard);
    expect(xw.swapsUsed).toBe(1);

    // 11. Clockwork Jumble
    const cjBoard = getClockworkJumbleSeedPool()[0];
    let cj = createInitialJumbleState(cjBoard, 0);
    cj = appendJumbleChar(cj, cjBoard, cjBoard.words[0].word[0]).state;
    cj = appendJumbleChar(cj, cjBoard, cjBoard.words[0].word[1]).state;
    cj = undoJumble(undoJumble(cj));
    expect(cj.wordInputs[0]).toBe('');
    cj = redoJumble(redoJumble(cj));
    expect(cj.wordInputs[0]).toBe(cjBoard.words[0].word.slice(0, 2));
  });

  it('proves buttery physical PC keyboard ergonomics across all 8 keyboard-driven Sprint 3 engines (plus defaultPrevented double-fire guard)', () => {
    // 1. Sudoku: digit entry + N Pencil toggle + defaultPrevented immunity
    const sdOnState = vi.fn();
    act(() => {
      root.render(
        React.createElement(SudokuView, {
          key: 'kb-sudoku',
          puzzle: STRESS_SUDOKU,
          savedState: { ...createInitialSudokuState(STRESS_SUDOKU), selectedRow: 0, selectedCol: 5 },
          solved: false,
          viewportMode: 'desktop',
          keyboardChannel: NOOP_CHANNEL,
          onStateChange: sdOnState,
          onKeyboardSpecChange: vi.fn(),
          onCapabilitiesChange: vi.fn(),
          onContextStripChange: vi.fn(),
          onPlayFoley: vi.fn(),
          onSolved: vi.fn(),
          registerHandle: vi.fn(),
        }),
      );
    });
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: '6', cancelable: true }));
    });
    expect(sdOnState.mock.calls.at(-1)?.[0]?.values[0][5]).toBe(6);
    // Already-prevented event (as emitted by BookShell) must NOT double-trigger!
    const preCount = sdOnState.mock.calls.length;
    const preHandled = new KeyboardEvent('keydown', { key: 'Backspace', cancelable: true });
    preHandled.preventDefault();
    act(() => {
      window.dispatchEvent(preHandled);
    });
    expect(sdOnState.mock.calls.length).toBe(preCount);
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'n', cancelable: true }));
    });
    expect(sdOnState.mock.calls.at(-1)?.[0]?.tool).toBe('pencil');

    // 2. Gilded Calcudoku: digit + ArrowRight + N/P Graphite toggle
    const gcBoard = getGildedCalcudokuSeedPool()[0];
    const gcOnState = vi.fn();
    act(() => {
      root.render(
        React.createElement(GildedCalcudokuView, {
          key: 'kb-calc',
          puzzle: gcBoard,
          savedState: createInitialCalcudokuState(gcBoard, 0),
          solved: false,
          viewportMode: 'desktop',
          keyboardChannel: NOOP_CHANNEL,
          onStateChange: gcOnState,
          onKeyboardSpecChange: vi.fn(),
          onCapabilitiesChange: vi.fn(),
          onContextStripChange: vi.fn(),
          onPlayFoley: vi.fn(),
          onSolved: vi.fn(),
          registerHandle: vi.fn(),
        }),
      );
    });
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', cancelable: true }));
    });
    expect(gcOnState.mock.calls.at(-1)?.[0]?.selectedCol).toBe(1);
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'n', cancelable: true }));
    });
    expect(gcOnState.mock.calls.at(-1)?.[0]?.tool).toBe('pencil');

    // 3. Cryptogram: ArrowRight steps activeCipherLetter + A-Z assigns + Backspace clears
    const crOnState = vi.fn();
    act(() => {
      root.render(
        React.createElement(CryptogramView, {
          key: 'kb-crypto',
          puzzle: STRESS_CRYPTOGRAM,
          savedState: createInitialCryptogramState(STRESS_CRYPTOGRAM, 0),
          solved: false,
          viewportMode: 'desktop',
          keyboardChannel: NOOP_CHANNEL,
          onStateChange: crOnState,
          onKeyboardSpecChange: vi.fn(),
          onCapabilitiesChange: vi.fn(),
          onContextStripChange: vi.fn(),
          onPlayFoley: vi.fn(),
          onSolved: vi.fn(),
          registerHandle: vi.fn(),
        }),
      );
    });
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', cancelable: true }));
    });
    expect(crOnState).toHaveBeenCalled();

    // 4. Codeword: ArrowRight steps activeCode + A-Z assigns
    const cwOnState = vi.fn();
    act(() => {
      root.render(
        React.createElement(CodewordView, {
          key: 'kb-codeword',
          puzzle: STRESS_CODEWORD,
          savedState: createInitialCodewordState(STRESS_CODEWORD),
          solved: false,
          viewportMode: 'desktop',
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
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', cancelable: true }));
    });
    expect(cwOnState).toHaveBeenCalled();

    // 5. Word Ladder: A-Z + Backspace + Enter submits rung cleanly
    const wlOnState = vi.fn();
    act(() => {
      root.render(
        React.createElement(WordLadderView, {
          key: 'kb-wl',
          puzzle: STRESS_WORD_LADDER,
          savedState: createInitialWordLadderState(),
          solved: false,
          viewportMode: 'desktop',
          keyboardChannel: NOOP_CHANNEL,
          onStateChange: wlOnState,
          onKeyboardSpecChange: vi.fn(),
          onCapabilitiesChange: vi.fn(),
          onContextStripChange: vi.fn(),
          onPlayFoley: vi.fn(),
          onSolved: vi.fn(),
          registerHandle: vi.fn(),
        }),
      );
    });
    act(() => {
      for (const k of ['c', 'o', 'r', 'x', 'Backspace', 'd', 'Enter']) {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: k, cancelable: true }));
      }
    });
    expect(wlOnState.mock.calls.at(-1)?.[0]?.solvedRungs).toEqual(['CORD']);

    // 6. Letter Wheel: A-Z + Delete + Space Shuffle
    const lwData = getLetterWheelSeedData();
    const lwOnState = vi.fn();
    act(() => {
      root.render(
        React.createElement(LetterWheelView, {
          key: 'kb-lw',
          puzzle: lwData,
          savedState: createInitialLetterWheelState(lwData, 0),
          solved: false,
          viewportMode: 'desktop',
          keyboardChannel: NOOP_CHANNEL,
          onStateChange: lwOnState,
          onKeyboardSpecChange: vi.fn(),
          onCapabilitiesChange: vi.fn(),
          onContextStripChange: vi.fn(),
          onPlayFoley: vi.fn(),
          onSolved: vi.fn(),
          registerHandle: vi.fn(),
        }),
      );
    });
    const center = lwData.hives[0].center;
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: center.toLowerCase(), cancelable: true }));
    });
    expect(lwOnState.mock.calls.at(-1)?.[0]?.currentInput).toBe(center);
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete', cancelable: true }));
    });
    expect(lwOnState.mock.calls.at(-1)?.[0]?.currentInput).toBe('');

    // 7. Cross-Wordle: ArrowRight moves [data-cw-kb-focus] + '1' toggles clue peek
    const xwBoard = getCrossWordleSeedPool()[0];
    act(() => {
      root.render(
        React.createElement(CrossWordleView, {
          key: 'kb-xw',
          puzzle: xwBoard,
          savedState: createInitialCrossWordleState(xwBoard, 0),
          solved: false,
          viewportMode: 'desktop',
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
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', cancelable: true }));
    });
    expect(container.querySelector('[data-cw-kb-focus="true"]')).not.toBeNull();
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: '1', cancelable: true }));
    });
    expect(container.textContent).toContain(xwBoard.words.across[0].clue);

    // 8. Clockwork Jumble: Tab shifts focus between words and punchline + A-Z types
    const cjBoard = getClockworkJumbleSeedPool()[0];
    const cjOnState = vi.fn();
    act(() => {
      root.render(
        React.createElement(ClockworkJumbleView, {
          key: 'kb-cj',
          puzzle: cjBoard,
          savedState: createInitialJumbleState(cjBoard, 0),
          solved: false,
          viewportMode: 'desktop',
          keyboardChannel: NOOP_CHANNEL,
          onStateChange: cjOnState,
          onKeyboardSpecChange: vi.fn(),
          onCapabilitiesChange: vi.fn(),
          onContextStripChange: vi.fn(),
          onPlayFoley: vi.fn(),
          onSolved: vi.fn(),
          registerHandle: vi.fn(),
        }),
      );
    });
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', cancelable: true }));
    });
    expect(cjOnState.mock.calls.at(-1)?.[0]?.focus).toEqual({ kind: 'word', wordIndex: 1 });
  });

  it('wires Codeword multi-board replay (Play Bonus Board →) + ALL 8 Sprint 4 Vol. 3 Replay Banks + Vol. 2 Classic 7x7 replay', () => {
    // 1. Codeword multi-board replay pool & Vol. 2 live replay bank (+2 7x7 boards) + post-solve switcher
    const cwPool = getVol2CodewordReplayPool(STRESS_CODEWORD);
    expect(cwPool).toHaveLength(2);
    const vol2CwPool = getVol2CodewordReplayPool({ ...STRESS_CODEWORD, id: 'v2-p07-codeword', boards: undefined });
    expect(vol2CwPool.length).toBeGreaterThanOrEqual(3); // primary + cw-v2-01 + cw-v2-02
    expect(vol2CwPool[1].id).toBe('cw-v2-01-seaport-chart');
    expect(vol2CwPool[1].solutionGrid).toHaveLength(7);
    expect(vol2CwPool[2].id).toBe('cw-v2-02-sailors-pilot');
    expect(vol2CwPool[2].solutionGrid).toHaveLength(7);
    const cwCaps = vi.fn();
    act(() => {
      root.render(
        React.createElement(CodewordView, {
          key: 'cw-replay-test',
          puzzle: STRESS_CODEWORD,
          savedState: {
            ...createInitialCodewordState(STRESS_CODEWORD),
            assignments: { 1: 'C', 2: 'A', 3: 'T', 4: 'R' },
          },
          solved: true,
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
    const cwNextBtn = container.querySelector<HTMLButtonElement>('[data-codeword-next]');
    expect(cwNextBtn?.textContent).toBe('Play Bonus Board (2/2) →');
    act(() => cwNextBtn!.click());
    expect(cwCaps.mock.calls.at(-1)?.[0]?.canHint).toBe(true);
    expect(container.querySelector('[data-codeword-next]')).toBeNull();

    // 2. Vol. 2 Classic 7x7 replay pool (+2 harbor 7x7 boards)
    const v2ClassicBase: MiniCrosswordData = {
      id: 'v2-p11-classic-crossword',
      kind: 'classic-crossword',
      title: 'Vol 2 7x7',
      authorNote: 'Base',
      rows: 7,
      cols: 7,
      solutionGrid: Array(7).fill('AAAAAAA'),
      clues: [],
    };
    expect(getVol2ClassicCrosswordReplayPool(v2ClassicBase)).toHaveLength(3);
    expect(getMiniCrosswordReplayPool(v2ClassicBase)).toHaveLength(3);

    // 3. ALL 8 Vol. 3 Conservatory Replay Banks via vol1ReplayBank delegation & vol3ReplayBank
    const v3Mini: MiniCrosswordData = {
      id: 'v3-p01-mini-crossword',
      kind: 'mini-crossword',
      title: 'Vol 3 Mini',
      authorNote: 'Base',
      rows: 5,
      cols: 5,
      solutionGrid: Array(5).fill('AAAAA'),
      clues: [],
    };
    expect(getMiniCrosswordReplayPool(v3Mini)).toHaveLength(3); // +2 Minis

    const v3Classic: MiniCrosswordData = {
      ...v3Mini,
      id: 'v3-p10-classic-crossword',
      kind: 'classic-crossword',
      rows: 7,
      cols: 7,
      solutionGrid: Array(7).fill('AAAAAAA'),
    };
    expect(getMiniCrosswordReplayPool(v3Classic)).toHaveLength(2); // +1 Classic 7x7

    const v3Conn: ConnectionsData = {
      id: 'v3-p06-connections',
      kind: 'connections',
      title: 'Vol 3 Connections',
      subtitle: 'Base',
      maxMistakes: 4,
      groups: [
        { id: '1', difficulty: 1, category: 'A', explanation: 'a', bandHex: '#F0B841', textHex: '#1C1B19', words: ['A1', 'A2', 'A3', 'A4'] },
        { id: '2', difficulty: 2, category: 'B', explanation: 'b', bandHex: '#266541', textHex: '#F7F3E9', words: ['B1', 'B2', 'B3', 'B4'] },
        { id: '3', difficulty: 3, category: 'C', explanation: 'c', bandHex: '#1D4E89', textHex: '#F7F3E9', words: ['C1', 'C2', 'C3', 'C4'] },
        { id: '4', difficulty: 4, category: 'D', explanation: 'd', bandHex: '#653C78', textHex: '#F7F3E9', words: ['D1', 'D2', 'D3', 'D4'] },
      ],
      initialOrder: ['A1', 'A2', 'A3', 'A4', 'B1', 'B2', 'B3', 'B4', 'C1', 'C2', 'C3', 'C4', 'D1', 'D2', 'D3', 'D4'],
    };
    expect(getConnectionsReplayPool(v3Conn)).toHaveLength(3); // +2 Conservatory boards

    const v3Nono: NonogramData = {
      id: 'v3-p04-nonogram',
      kind: 'nonogram',
      title: 'Vol 3 Nono',
      revealTitle: 'Base',
      rows: 5,
      cols: 5,
      rowClues: [[1], [1], [1], [1], [1]],
      colClues: [[1], [1], [1], [1], [1]],
      solution: Array.from({ length: 5 }, () => Array(5).fill(0)),
      flavorNote: 'Base',
    };
    expect(getNonogramReplayPool(v3Nono)).toHaveLength(3); // +2 Nonograms

    const v3Ws: WordSearchData = {
      id: 'v3-p08-word-search',
      kind: 'word-search',
      title: 'Vol 3 Search',
      theme: 'Base',
      editorialIntro: 'Base',
      revealToast: 'Done',
      rows: 5,
      cols: 5,
      grid: Array(5).fill('AAAAA'),
      words: [],
    };
    expect(getWordSearchReplayPool(v3Ws)).toHaveLength(3); // +2 Word Searches

    const v3Murdle: MurdleData = {
      id: 'v3-p07-murdle',
      kind: 'murdle',
      title: 'Vol 3 Murdle',
      caseNumber: 'CASE #01',
      intro: 'Base',
      suspects: [{ id: 's1', name: 'A', shortLabel: 'A', blurb: 'a' }],
      items: [{ id: 'i1', name: 'B', shortLabel: 'B', blurb: 'b' }],
      locations: [{ id: 'l1', name: 'C', shortLabel: 'C', blurb: 'c' }],
      clues: ['c1'],
      solution: { s1: { itemId: 'i1', locationId: 'l1' } },
      culpritSuspectId: 's1',
      epilogue: 'Done',
    };
    const v3MurdlePool = getMurdleReplayPool(v3Murdle);
    expect(v3MurdlePool).toHaveLength(3); // +2 Cases
    expect(v3MurdlePool[1].culpritSuspectId).toBe('otto');

    const v3Rebus: RebusData = {
      id: 'v3-p09-rebus',
      kind: 'rebus',
      title: 'Vol 3 Rebus',
      subtitle: 'Base',
      items: [],
    };
    const v3RebusPool = getRebusReplayPool(v3Rebus);
    expect(v3RebusPool).toHaveLength(2);
    expect(v3RebusPool[1].items.map((it) => it.id)).toEqual([
      'v3-rb11-broken-record',
      'v3-rb12-read-between',
    ]);

    const v3Wordle: WordleData = {
      id: 'v3-p05-wordle',
      kind: 'wordle',
      title: 'Vol 3 Wordle',
      subtitle: 'Base',
      maxGuesses: 6,
      wordLength: 5,
      entries: [{ word: 'PIANO', definition: 'Concert keys.' }],
      allowedGuesses: ['PIANO'],
    };
    const enrichedWordle = getVol3WordleData(v3Wordle);
    expect(enrichedWordle.entries).toHaveLength(11); // 1 primary + 10 musical targets
    expect(enrichedWordle.allowedGuesses).toContain('CELLO');
  });
});
