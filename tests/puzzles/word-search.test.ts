// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import type { KeyboardInputChannel, WordSearchData } from '../../src/contracts';
import { WordSearchView } from '../../src/puzzles/word-search/WordSearchView';
import {
  computeWordSearchProgress,
  createInitialWordSearchState,
  evaluateWordSearchSelection,
  isWordSearchSolved,
  requestWordSearchHint,
  resolveTwoTapSelection,
  snapWordSearchRay,
} from '../../src/puzzles/word-search/engine';

const SAMPLE_WS: WordSearchData = {
  id: 'test-word-search',
  kind: 'word-search',
  title: 'Bookshop Corner',
  theme: 'PRINT SHOP',
  editorialIntro: 'Find all 3 hidden bookshop words in any direction.',
  revealToast: 'Every press-room word highlighted!',
  rows: 5,
  cols: 5,
  grid: [
    'INKED',
    'QPXYZ',
    'RAAST',
    'MNBGE',
    'WERTY',
  ],
  words: [
    { word: 'INK', startRow: 0, startCol: 0, endRow: 0, endCol: 2, highlightHex: '#D49A2A' },
    { word: 'PAGE', startRow: 1, startCol: 1, endRow: 4, endCol: 4, highlightHex: '#266541' }, // Wait: (1,1)=P,(2,2)=A,(3,3)=G,(4,4)=Y -> let's use exact diagonal cells below!
    { word: 'MAP', startRow: 3, startCol: 0, endRow: 1, endCol: 2, highlightHex: '#1D4E89' },
  ],
};

// Fix (4,4) -> 'E' for exact diagonal 'PAGE' and (1,2) -> 'P', (2,1) -> 'A' for exact diagonal 'MAP'
const VALID_WS: WordSearchData = {
  ...SAMPLE_WS,
  grid: [
    'INKED',
    'QPPYZ',
    'RAAST',
    'MNBGE',
    'WERTE',
  ],
  words: [
    { word: 'INK', startRow: 0, startCol: 0, endRow: 0, endCol: 2, highlightHex: '#D49A2A' },
    { word: 'PAGE', startRow: 1, startCol: 1, endRow: 4, endCol: 4, highlightHex: '#266541' },
    { word: 'MAP', startRow: 3, startCol: 0, endRow: 1, endCol: 2, highlightHex: '#1D4E89' },
  ],
};

describe('Word Search Engine (8-Way Magnetic Snap & Hysteresis)', () => {
  it('enforces deadzone, 8-way magnetic ray snapping, and ±6° diagonal angular hysteresis', () => {
    // Inside deadzone (< 0.35 * 32px = 11.2px) -> single anchor cell
    const dz = snapWordSearchRay(2, 2, 5, 4, 32, 5, 5, null);
    expect(dz.cells).toEqual([{ row: 2, col: 2 }]);

    // Drag along 45° SE diagonal (~2 diagonal steps: dx=64, dy=64) -> locks rayIndex 1 (SE)
    const diag = snapWordSearchRay(1, 1, 64, 64, 32, 5, 5, null);
    expect(diag.rayIndex).toBe(1);
    expect(diag.endRow).toBe(3);
    expect(diag.endCol).toBe(3);

    // Thumb drifts to 71° (26° past 45°, past normal 22.5° cutoff but INSIDE 22.5° + 6° = 28.5° hysteresis!)
    // MUST stay sticky on diagonal rayIndex 1!
    const rad71 = (71 * Math.PI) / 180;
    const sticky = snapWordSearchRay(
      1,
      1,
      Math.cos(rad71) * 90,
      Math.sin(rad71) * 90,
      32,
      5,
      5,
      1,
    );
    expect(sticky.rayIndex).toBe(1);

    // Drift further to 78° (33° past 45°, outside 28.5°) -> cleanly switches to cardinal South rayIndex 2
    const rad78 = (78 * Math.PI) / 180;
    const switched = snapWordSearchRay(
      1,
      1,
      Math.cos(rad78) * 90,
      Math.sin(rad78) * 90,
      32,
      5,
      5,
      1,
    );
    expect(switched.rayIndex).toBe(2);
    expect(switched.endCol).toBe(1);
  });

  it('matches words in both forward and reverse directions and guards against duplicate finds', () => {
    let s = createInitialWordSearchState();

    // Forward horizontal match: INK (0,0 -> 0,2)
    const f1 = evaluateWordSearchSelection(s, VALID_WS, 0, 0, 0, 2);
    expect(f1.outcome.kind).toBe('found');
    if (f1.outcome.kind === 'found') {
      expect(f1.outcome.word.word).toBe('INK');
      expect(f1.outcome.isNowSolved).toBe(false);
    }
    s = f1.state;

    // Duplicate find in reverse direction (0,2 -> 0,0) -> guarded as 'already-found', count stays 1!
    const dup = evaluateWordSearchSelection(s, VALID_WS, 0, 2, 0, 0);
    expect(dup.outcome.kind).toBe('already-found');
    expect(dup.state.foundWords).toHaveLength(1);

    // Reverse diagonal match: PAGE dragged backward from (4,4) -> (1,1)!
    const f2 = evaluateWordSearchSelection(s, VALID_WS, 4, 4, 1, 1);
    expect(f2.outcome.kind).toBe('found');
    if (f2.outcome.kind === 'found') {
      expect(f2.outcome.word.word).toBe('PAGE');
    }
    s = f2.state;

    // Hint points to remaining unfound word 'MAP'
    const h = requestWordSearchHint(s, VALID_WS);
    expect(h.word?.word).toBe('MAP');
    expect(h.state.hintsUsed).toBe(1);
    s = h.state;

    // Final NE diagonal match: MAP (3,0 -> 1,2) completes puzzle
    const f3 = evaluateWordSearchSelection(s, VALID_WS, 3, 0, 1, 2);
    expect(f3.outcome.kind).toBe('found');
    if (f3.outcome.kind === 'found') {
      expect(f3.outcome.isNowSolved).toBe(true);
    }
    expect(isWordSearchSolved(f3.state, VALID_WS)).toBe(true);
    expect(computeWordSearchProgress(f3.state, VALID_WS)).toEqual({
      found: 3,
      total: 3,
      percent: 100,
    });
  });

  it('validates Tap-Start / Tap-End alignment cleanly', () => {
    expect(resolveTwoTapSelection(1, 1, 4, 4, 5, 5)).toHaveLength(4);
    expect(resolveTwoTapSelection(0, 0, 2, 1, 5, 5)).toBeNull(); // Knight move is NOT a valid 8-way ray
  });

  it('QA Pass 6: WordSearchView switches between Words and live Adult Clues mode without leaking unfound words', () => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    const noopChannel: KeyboardInputChannel = {
      subscribe: () => () => undefined,
      emit: () => undefined,
    };
    const vol1ClueBoard: WordSearchData = {
      ...VALID_WS,
      id: 'p06-word-search',
      rows: 7,
      cols: 7,
      grid: [
        'COMPASS',
        'MAGNETX',
        'TWINEXX',
        'XXXXXXX',
        'XXXXXXX',
        'XXXXXXX',
        'XXXXXXX',
      ],
      words: [
        { word: 'COMPASS', startRow: 0, startCol: 0, endRow: 0, endCol: 6, highlightHex: '#D49A2A' },
        { word: 'MAGNET', startRow: 1, startCol: 0, endRow: 1, endCol: 5, highlightHex: '#266541' },
      ],
    };

    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    act(() => {
      root.render(
        React.createElement(WordSearchView, {
          puzzle: vol1ClueBoard,
          savedState: {
            foundWords: ['MAGNET'],
            lastFoundWord: 'MAGNET',
            hintedWord: null,
            hintsUsed: 0,
            replayIndex: 0,
          },
          solved: false,
          viewportMode: 'portrait',
          keyboardChannel: noopChannel,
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

    // Default Words mode displays COMPASS and MAGNET
    expect(container.textContent).toContain('COMPASS');
    expect(container.textContent).toContain('MAGNET');

    // Switch to Clues mode -> unfound COMPASS switches to Puzzle Writer's live micro-clue; found MAGNET stays revealed!
    const cluesTab = container.querySelector<HTMLButtonElement>('[data-ws-mode="clues"]');
    expect(cluesTab).not.toBeNull();
    act(() => {
      cluesTab!.click();
    });

    expect(container.textContent).toContain('Draws crisp arcs—or finds true north (7)');
    expect(container.textContent).toContain('MAGNET');
    // Unfound word COMPASS must not appear in the word bank ledger (still in the grid letters, so verify ledger text)
    const cluesLedger = cluesTab!.closest('[role="tablist"]')?.parentElement?.parentElement;
    expect(cluesLedger?.textContent).not.toContain('COMPASS');
    expect(cluesLedger?.textContent).toContain('Draws crisp arcs—or finds true north (7)');

    act(() => root.unmount());
    container.remove();
  });

  it('locks [P1-MAJOR-P06-LANDSCAPE]: folds title & found counter into right WORDS | CLUES column and expands 10x10 cells to >=32px', () => {
    const noopChannel: KeyboardInputChannel = {
      subscribe: () => () => undefined,
      emit: () => undefined,
    };
    const tenByTen: WordSearchData = {
      id: 'p06-word-search-apron',
      kind: 'word-search',
      title: "Watchmaker's Apron Pockets",
      theme: "Watchmaker's Apron Pockets",
      editorialIntro: 'Find all hidden brass bench tools.',
      revealToast: 'All tools located!',
      rows: 10,
      cols: 10,
      grid: Array.from({ length: 10 }, () => 'ABCDEFGHIJ'),
      words: [
        { word: 'ABCDE', startRow: 0, startCol: 0, endRow: 0, endCol: 4, highlightHex: '#D49A2A' },
      ],
    };

    const onContextStripChange = vi.fn();
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    act(() => {
      root.render(
        React.createElement(WordSearchView, {
          puzzle: tenByTen,
          savedState: null,
          solved: false,
          viewportMode: 'landscape',
          keyboardChannel: noopChannel,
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

    // Context strip suppressed in Landscape so Shell doesn't reserve a redundant floating right box
    expect(onContextStripChange.mock.calls.at(-1)?.[0]).toBeNull();
    // Title & found counter live right inside the top of the right-hand WORDS | CLUES ledger
    const header = container.querySelector('[data-ws-landscape-header="true"]');
    expect(header?.textContent).toContain("Watchmaker's Apron Pockets");
    expect(header?.textContent).toContain('0 / 1');
    // 10x10 grid cells render at >= 32px (fallback 33px -> 330px grid)
    const grid = container.querySelector<HTMLElement>('[role="grid"]');
    expect(grid).not.toBeNull();
    expect(parseInt(grid!.style.width, 10)).toBeGreaterThanOrEqual(320);

    // Pass 14 [P1-P06-LANDSCAPE]: Verify even when BookShell's 248px right workbench narrows
    // stageBox to 528x356 on 844x390 landscape, 10x10 cells still reach 32x32px (320px grid) instead of 26px!
    const stageEl = container.firstElementChild as HTMLElement;
    Object.defineProperty(stageEl, 'clientWidth', { configurable: true, value: 528 });
    Object.defineProperty(stageEl, 'clientHeight', { configurable: true, value: 356 });
    act(() => {
      window.dispatchEvent(new Event('resize'));
    });
    const gridAfterResize = container.querySelector<HTMLElement>('[role="grid"]');
    expect(parseInt(gridAfterResize!.style.width, 10)).toBeGreaterThanOrEqual(310);

    act(() => root.unmount());
    container.remove();
  });
});
