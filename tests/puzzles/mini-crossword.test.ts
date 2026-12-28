// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import type { KeyboardInputChannel, MiniCrosswordData, PuzzleEngineHandle } from '../../src/contracts';
import { MiniCrosswordView } from '../../src/puzzles/mini-crossword/MiniCrosswordView';
import {
  applyMiniCrosswordHint,
  backspaceMiniCrossword,
  checkMiniCrosswordEntries,
  computeMiniCrosswordProgress,
  createInitialMiniCrosswordState,
  formatCrosswordContextStrip,
  getClueNumberGrid,
  inputMiniCrosswordChar,
  isMiniCrosswordSolved,
  redoMiniCrossword,
  selectMiniCrosswordCell,
  stepMiniCrosswordClue,
  toggleMiniCrosswordDirection,
  undoMiniCrossword,
} from '../../src/puzzles/mini-crossword/engine';

const SAMPLE_MINI: MiniCrosswordData = {
  id: 'test-mini-5x5',
  kind: 'mini-crossword',
  title: 'Morning Ink',
  authorNote: 'Quick coffee-table warm-up.',
  rows: 3,
  cols: 3,
  solutionGrid: ['CAT', 'ARE', 'TEN'],
  clues: [
    { number: 1, direction: 'across', row: 0, col: 0, answer: 'CAT', clue: 'Purring desk companion' },
    { number: 4, direction: 'across', row: 1, col: 0, answer: 'ARE', clue: 'Plural of is' },
    { number: 5, direction: 'across', row: 2, col: 0, answer: 'TEN', clue: 'Perfect score' },
    { number: 1, direction: 'down', row: 0, col: 0, answer: 'CAT', clue: 'Feline, vertically' },
    { number: 2, direction: 'down', row: 0, col: 1, answer: 'ARE', clue: 'Metric land unit? Wait: plural verb' },
    { number: 3, direction: 'down', row: 0, col: 2, answer: 'TEN', clue: 'Bowling pins count' },
  ],
};

const BLACK_SQUARE_MINI: MiniCrosswordData = {
  id: 'test-mini-black',
  kind: 'mini-crossword',
  title: 'Corner Ink',
  authorNote: 'Includes black squares.',
  rows: 3,
  cols: 3,
  solutionGrid: ['AT#', 'RE#', '##A'],
  clues: [
    { number: 1, direction: 'across', row: 0, col: 0, answer: 'AT', clue: 'Email symbol word' },
    { number: 3, direction: 'across', row: 1, col: 0, answer: 'RE', clue: 'Subject line prefix' },
    { number: 1, direction: 'down', row: 0, col: 0, answer: 'AR', clue: 'Argon symbol' },
    { number: 2, direction: 'down', row: 0, col: 1, answer: 'TE', clue: 'Tellurium symbol' },
  ],
};

describe('Mini Crossword Engine', () => {
  it('assigns clue numbers and ignores clicks on black squares', () => {
    const nums = getClueNumberGrid(BLACK_SQUARE_MINI);
    expect(nums[0][0]).toBe(1);
    expect(nums[0][1]).toBe(2);
    expect(nums[1][0]).toBe(3);

    const s0 = createInitialMiniCrosswordState(BLACK_SQUARE_MINI);
    const s1 = selectMiniCrosswordCell(s0, BLACK_SQUARE_MINI, 0, 2);
    expect(s1).toBe(s0);
  });

  it('toggles Across/Down on re-selecting the active cell', () => {
    const s0 = createInitialMiniCrosswordState(SAMPLE_MINI);
    expect(s0.direction).toBe('across');
    const s1 = selectMiniCrosswordCell(s0, SAMPLE_MINI, 0, 0);
    expect(s1.direction).toBe('down');
    const s2 = toggleMiniCrosswordDirection(s1, SAMPLE_MINI);
    expect(s2.direction).toBe('across');
  });

  it('skips filled crossings when typing into empty cells, but advances +1 when overwriting filled cells', () => {
    let s = createInitialMiniCrosswordState(SAMPLE_MINI);
    // Pre-fill crossing middle cell (0,1) = 'A' via Down entry
    s = selectMiniCrosswordCell(s, SAMPLE_MINI, 0, 1);
    s = inputMiniCrosswordChar(s, SAMPLE_MINI, 'A');

    // Return to (0,0) Across and type 'C' into empty cell -> MUST skip filled (0,1) and land on (0,2)
    s = selectMiniCrosswordCell(s, SAMPLE_MINI, 0, 0);
    if (s.direction !== 'across') s = toggleMiniCrosswordDirection(s, SAMPLE_MINI);
    s = inputMiniCrosswordChar(s, SAMPLE_MINI, 'C');
    expect(s.entries[0][0]).toBe('C');
    expect(s.activeRow).toBe(0);
    expect(s.activeCol).toBe(2);

    // Now intentionally overwrite filled cell (0,0) with 'B' -> MUST step strictly +1 to (0,1)
    s = selectMiniCrosswordCell(s, SAMPLE_MINI, 0, 0);
    if (s.direction !== 'across') s = toggleMiniCrosswordDirection(s, SAMPLE_MINI);
    s = inputMiniCrosswordChar(s, SAMPLE_MINI, 'B');
    expect(s.entries[0][0]).toBe('B');
    expect(s.activeRow).toBe(0);
    expect(s.activeCol).toBe(1);
  });

  it('handles Backspace, Undo/Redo, Check mistakes, Hints, and Solve detection cleanly', () => {
    let s = createInitialMiniCrosswordState(SAMPLE_MINI);
    s = inputMiniCrosswordChar(s, SAMPLE_MINI, 'Z'); // wrong letter at (0,0)
    const { state: checked, wrongCount } = checkMiniCrosswordEntries(s, SAMPLE_MINI);
    expect(wrongCount).toBe(1);
    expect(checked.checkedWrong[0][0]).toBe(true);

    // Backspace from empty (0,1) steps back to (0,0) and clears 'Z'
    const backed = backspaceMiniCrossword(checked, SAMPLE_MINI);
    expect(backed.activeRow).toBe(0);
    expect(backed.activeCol).toBe(0);
    expect(backed.entries[0][0]).toBe('');

    // Undo restores 'Z', Redo clears it again
    const undone = undoMiniCrossword(backed);
    expect(undone.entries[0][0]).toBe('Z');
    const redone = redoMiniCrossword(undone);
    expect(redone.entries[0][0]).toBe('');

    // Hint reveals (0,0) = 'C' and protects it from overwrite
    const { state: hinted, hintedCell } = applyMiniCrosswordHint(redone, SAMPLE_MINI);
    expect(hintedCell).toEqual({ row: 0, col: 0 });
    expect(hinted.entries[0][0]).toBe('C');
    expect(hinted.revealed[0][0]).toBe(true);
    expect(hinted.hintsUsed).toBe(1);

    // Solve remaining squares
    let cur = hinted;
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        if (cur.entries[r][c] === '') {
          cur = selectMiniCrosswordCell(cur, SAMPLE_MINI, r, c);
          cur = inputMiniCrosswordChar(cur, SAMPLE_MINI, SAMPLE_MINI.solutionGrid[r][c]);
        }
      }
    }
    expect(isMiniCrosswordSolved(cur, SAMPLE_MINI)).toBe(true);
    expect(computeMiniCrosswordProgress(cur, SAMPLE_MINI).percent).toBe(100);

    const stepped = stepMiniCrosswordClue(cur, SAMPLE_MINI, 1);
    const strip = formatCrosswordContextStrip(stepped, SAMPLE_MINI);
    expect(strip.text.length).toBeLessThanOrEqual(72);
  });

  it('locks EXT-05: Check Mistakes marks wrong cells, counts them, and jumps cursor to first mistake', () => {
    let cur = createInitialMiniCrosswordState(SAMPLE_MINI);
    // Fill entire grid correctly EXCEPT cell (2,1) where solution is 'E' -> put 'Z'
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        cur = selectMiniCrosswordCell(cur, SAMPLE_MINI, r, c);
        const ch = r === 2 && c === 1 ? 'Z' : SAMPLE_MINI.solutionGrid[r][c];
        cur = inputMiniCrosswordChar(cur, SAMPLE_MINI, ch);
      }
    }
    // Move cursor far away to (0,0) before clicking "Almost! Check Mistakes"
    cur = selectMiniCrosswordCell(cur, SAMPLE_MINI, 0, 0);
    expect(isMiniCrosswordSolved(cur, SAMPLE_MINI)).toBe(false);

    const { state: checked, wrongCount, firstWrongCell } = checkMiniCrosswordEntries(cur, SAMPLE_MINI);
    expect(wrongCount).toBe(1);
    expect(firstWrongCell).toEqual({ row: 2, col: 1 });
    expect(checked.checkedWrong[2][1]).toBe(true);
    expect(checked.checkedWrong[0][0]).toBe(false);
    expect(checked.activeRow).toBe(2);
    expect(checked.activeCol).toBe(1);
  });

  it('QA Pass 7: opens optional mobile Clues drawer, lists Across & Down clues, and jumps cleanly on tap', () => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    const noopChannel: KeyboardInputChannel = {
      subscribe: () => () => undefined,
      emit: () => undefined,
    };

    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);
    const onStateChange = vi.fn();

    act(() => {
      root.render(
        React.createElement(MiniCrosswordView, {
          puzzle: SAMPLE_MINI,
          savedState: null,
          solved: false,
          viewportMode: 'portrait',
          keyboardChannel: noopChannel,
          onStateChange,
          onKeyboardSpecChange: vi.fn(),
          onCapabilitiesChange: vi.fn(),
          onContextStripChange: vi.fn(),
          onPlayFoley: vi.fn(),
          onSolved: vi.fn(),
          registerHandle: vi.fn(),
        }),
      );
    });

    const cluesBtn = container.querySelector<HTMLButtonElement>('[data-crossword-clues-toggle="true"]');
    expect(cluesBtn).not.toBeNull();
    act(() => cluesBtn!.click());

    const drawer = container.querySelector('[data-crossword-clues-drawer="true"]');
    expect(drawer).not.toBeNull();
    expect(drawer?.textContent).toContain('ACROSS');
    expect(drawer?.textContent).toContain('DOWN');
    expect(drawer?.textContent).toContain('Bowling pins count');

    const bowlingClueBtn = Array.from(drawer!.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
      b.textContent?.includes('Bowling pins count'),
    );
    expect(bowlingClueBtn).not.toBeUndefined();
    act(() => bowlingClueBtn!.click());

    // Drawer closes cleanly and cursor jumps to 3-Down (row 0, col 2, direction 'down')!
    expect(container.querySelector('[data-crossword-clues-drawer="true"]')).toBeNull();
    const [jumpedState] = onStateChange.mock.calls[onStateChange.mock.calls.length - 1];
    expect(jumpedState.activeRow).toBe(0);
    expect(jumpedState.activeCol).toBe(2);
    expect(jumpedState.direction).toBe('down');

    act(() => root.unmount());
    container.remove();
  });

  it('locks [P0-BLOCKER-P11-SOFTLOCK]: Play Again after solving restores QWERTY keyboard, non-green cells, active clue, and canHint: true', () => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    const noopChannel: KeyboardInputChannel = {
      subscribe: () => () => undefined,
      emit: () => undefined,
    };
    const onKeyboardSpecChange = vi.fn();
    const onCapabilitiesChange = vi.fn();
    const onContextStripChange = vi.fn();
    let handle: PuzzleEngineHandle | null = null;

    const solvedEntries = SAMPLE_MINI.solutionGrid.map((row) =>
      row.split('').map((ch) => (ch === '#' ? '' : ch)),
    );
    const solvedState = {
      ...createInitialMiniCrosswordState(SAMPLE_MINI),
      entries: solvedEntries,
    };

    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    // 1. Mount solved Classic/Mini Crossword -> QWERTY hidden, canHint false, cells green
    act(() => {
      root.render(
        React.createElement(MiniCrosswordView, {
          key: 'cw-softlock-1',
          puzzle: SAMPLE_MINI,
          savedState: solvedState,
          solved: true,
          viewportMode: 'portrait',
          keyboardChannel: noopChannel,
          onStateChange: vi.fn(),
          onKeyboardSpecChange,
          onCapabilitiesChange,
          onContextStripChange,
          onPlayFoley: vi.fn(),
          onSolved: vi.fn(),
          registerHandle: (h) => {
            handle = h;
          },
        }),
      );
    });
    expect(onKeyboardSpecChange.mock.calls.at(-1)?.[0]?.kind).toBe('none');
    expect(onCapabilitiesChange.mock.calls.at(-1)?.[0]?.canHint).toBe(false);

    // 2. Shell triggers Play Again (handle.reset()) while solved prop is STILL true -> ZERO softlock!
    act(() => {
      handle!.reset();
    });
    expect(onKeyboardSpecChange.mock.calls.at(-1)?.[0]?.kind).toBe('qwerty');
    expect(onCapabilitiesChange.mock.calls.at(-1)?.[0]?.canHint).toBe(true);
    expect(onContextStripChange.mock.calls.at(-1)?.[0]?.label).toBe('1A');
    const cellsAfterReset = Array.from(container.querySelectorAll<HTMLButtonElement>('[role="gridcell"]'));
    expect(cellsAfterReset.every((c) => c.style.backgroundColor !== 'rgb(214, 236, 223)')).toBe(true);

    // 3. Also test Shell deleting savedState directly (solved -> null) on a fresh solved mount!
    act(() => {
      root.render(
        React.createElement(MiniCrosswordView, {
          key: 'cw-softlock-2',
          puzzle: SAMPLE_MINI,
          savedState: solvedState,
          solved: true,
          viewportMode: 'portrait',
          keyboardChannel: noopChannel,
          onStateChange: vi.fn(),
          onKeyboardSpecChange,
          onCapabilitiesChange,
          onContextStripChange,
          onPlayFoley: vi.fn(),
          onSolved: vi.fn(),
          registerHandle: (h) => {
            handle = h;
          },
        }),
      );
    });
    expect(onKeyboardSpecChange.mock.calls.at(-1)?.[0]?.kind).toBe('none');
    act(() => {
      root.render(
        React.createElement(MiniCrosswordView, {
          key: 'cw-softlock-2',
          puzzle: SAMPLE_MINI,
          savedState: null,
          solved: true,
          viewportMode: 'portrait',
          keyboardChannel: noopChannel,
          onStateChange: vi.fn(),
          onKeyboardSpecChange,
          onCapabilitiesChange,
          onContextStripChange,
          onPlayFoley: vi.fn(),
          onSolved: vi.fn(),
          registerHandle: (h) => {
            handle = h;
          },
        }),
      );
    });
    expect(onKeyboardSpecChange.mock.calls.at(-1)?.[0]?.kind).toBe('qwerty');
    expect(onCapabilitiesChange.mock.calls.at(-1)?.[0]?.canHint).toBe(true);

    act(() => root.unmount());
    container.remove();
  });

  it('[PASS19-P11-TIGHT] trims vertical spacing on 7x7 Classic Crossword at portrait-tight (360x660) so 44px Clues button clears Undo/Redo cleanly', () => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    const noopChannel: KeyboardInputChannel = {
      subscribe: () => () => undefined,
      emit: () => undefined,
    };
    const CLASSIC_7X7: MiniCrosswordData = {
      id: 'test-classic-7x7',
      kind: 'classic-crossword',
      title: 'Classic 7x7',
      authorNote: 'Tight fit test.',
      rows: 7,
      cols: 7,
      solutionGrid: [
        'ABCDEFG',
        'HIJKLMN',
        'OPQRSTU',
        'VWXYZAB',
        'CDEFGHI',
        'JKLMNOP',
        'QRSTUVW',
      ],
      clues: [
        { number: 1, direction: 'across', row: 0, col: 0, answer: 'ABCDEFG', clue: 'Row 1' },
        { number: 1, direction: 'down', row: 0, col: 0, answer: 'AHOVCJQ', clue: 'Col 1' },
      ],
    };

    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    act(() => {
      root.render(
        React.createElement(MiniCrosswordView, {
          puzzle: CLASSIC_7X7,
          savedState: null,
          solved: false,
          viewportMode: 'portrait-tight',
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

    const outer = container.firstElementChild as HTMLDivElement;
    expect(outer.style.padding).toBe('0px 6px');
    const firstCell = container.querySelector<HTMLButtonElement>('[role="gridcell"]')!;
    expect(parseInt(firstCell.style.height, 10)).toBeLessThanOrEqual(43);
    const cluesBtn = container.querySelector<HTMLButtonElement>('[data-crossword-clues-toggle="true"]')!;
    expect(cluesBtn.style.minHeight).toBe('44px');

    // [P0-VETO4-LANDSCAPE-SOLVED-STAMP-SYSTEMIC]: Solved 7x7 Classic Crossword at 844x390 Landscape
    // moves Play Bonus 7x7 into right side rail (flexDirection: 'row', alignItems: 'flex-start') so Row 1 NEVER clips!
    const vol3Classic: MiniCrosswordData = { ...CLASSIC_7X7, id: 'v3-p10-classic-crossword' };
    const solvedClassicState = {
      ...createInitialMiniCrosswordState(vol3Classic),
      entries: vol3Classic.solutionGrid.map((r) => r.split('')),
    };
    act(() => {
      root.render(
        React.createElement(MiniCrosswordView, {
          key: 'v3-classic-landscape-solved',
          puzzle: vol3Classic,
          savedState: solvedClassicState,
          solved: true,
          viewportMode: 'landscape',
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
    const landStage = container.querySelector('[data-crossword-stage="true"]') as HTMLElement;
    expect(landStage.style.flexDirection).toBe('row');
    expect(landStage.style.alignItems).toBe('flex-start');
    expect(container.querySelector('[data-crossword-landscape-solved-rail="true"]')).not.toBeNull();

    act(() => root.unmount());
    container.remove();
  });
});
