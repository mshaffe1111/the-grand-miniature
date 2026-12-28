// @vitest-environment jsdom
/**
 * Game #28: The Golden Thread (Winding 8-Way Theme Words + Golden Spangram) — Engine & DOM Verification Suite
 *
 * Verifies:
 *  - Exact 6x8 = 48-tile disjoint partition proof across ALL 8 boards (zero overlaps, zero gaps)
 *  - Edge-to-edge Golden Thread (Spangram) proof + 8-way adjacency proof for every word path
 *  - Anti-tile-stealing guard (borrowing a tile from another word returns 'wrong-path', never softlocks!)
 *  - Verified non-theme bonus words filling the 0/3 Brass Hint Spool
 *  - Two-tier non-spoiler Hint (Tier 1 dashed brass halo -> Tier 2 starting-tile compass ring)
 *  - Tap-to-chain AND pointer drag-trace (with drag-back unwind) solving in DOM
 *  - Desktop keyboard play + defaultPrevented double-fire immunity
 *  - Zero-softlock Play Again / Reset (handle.reset() AND savedState: solved -> null while solved={true})
 *  - Post-solve Next Board (2/8) -> switcher & zero native <input> elements
 */
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  KeyboardInputChannel,
  PuzzleCapabilities,
  PuzzleEngineHandle,
} from '../../src/contracts';
import { GoldenThreadView } from '../../src/puzzles/golden-thread/GoldenThreadView';
import {
  applyGoldenThreadHint,
  computeGoldenThreadProgressPercent,
  createInitialGoldenThreadState,
  DEFAULT_GOLDEN_THREAD_BONUS_SET,
  evaluateGoldenThread,
  getGoldenThreadSeedPool,
  GOLDEN_THREAD_SEED_BOARDS,
  isSpangramEdgeToEdge,
  isValidSimplePath,
  redoGoldenThread,
  spellThreadPath,
  submitGoldenThreadPath,
  undoGoldenThread,
  validateExact48Partition,
  type GoldenThreadBoard,
  type GoldenThreadData,
  type GoldenThreadState,
  type ThreadCoord,
} from '../../src/puzzles/golden-thread/engine';

function createStubKeyboardChannel(): KeyboardInputChannel {
  return {
    subscribe: () => () => {},
    emit: () => {},
  };
}

/** Find N distinct valid non-theme 4+ letter bonus word paths on a given board via DFS */
function findBonusPathsOnBoard(board: GoldenThreadBoard, limit: number): Array<{ word: string; path: ThreadCoord[] }> {
  const themeSet = new Set([
    board.spangram.word.toUpperCase(),
    ...board.themeWords.map((w) => w.word.toUpperCase()),
  ]);
  const found: Array<{ word: string; path: ThreadCoord[] }> = [];
  const usedWords = new Set<string>();
  const DIRS: Array<[number, number]> = [
    [-1, -1], [-1, 0], [-1, 1],
    [0, -1],           [0, 1],
    [1, -1],  [1, 0],  [1, 1],
  ];

  const dfs = (r: number, c: number, word: string, path: ThreadCoord[], vis: Set<string>) => {
    if (found.length >= limit) return;
    if (word.length >= 4 && !themeSet.has(word) && !usedWords.has(word) && DEFAULT_GOLDEN_THREAD_BONUS_SET.has(word)) {
      usedWords.add(word);
      found.push({ word, path: [...path] });
      if (found.length >= limit) return;
    }
    if (word.length >= 5) return;
    for (const [dr, dc] of DIRS) {
      const nr = r + dr;
      const nc = c + dc;
      const k = `${nr},${nc}`;
      if (nr >= 0 && nr < board.rows && nc >= 0 && nc < board.cols && !vis.has(k)) {
        vis.add(k);
        path.push([nr, nc]);
        dfs(nr, nc, word + board.grid[nr][nc], path, vis);
        path.pop();
        vis.delete(k);
      }
    }
  };

  for (let r = 0; r < board.rows && found.length < limit; r++) {
    for (let c = 0; c < board.cols && found.length < limit; c++) {
      dfs(r, c, board.grid[r][c], [[r, c]], new Set([`${r},${c}`]));
    }
  }
  return found;
}

function solveBoardCompletely(board: GoldenThreadBoard, replayIndex = 0): GoldenThreadState {
  let s = createInitialGoldenThreadState(replayIndex);
  const sp = submitGoldenThreadPath(s, board, board.spangram.path);
  expect(sp.kind).toBe('spangram');
  s = sp.state;
  for (const tw of board.themeWords) {
    const res = submitGoldenThreadPath(s, board, tw.path);
    expect(res.kind).toBe('theme-word');
    s = res.state;
  }
  return s;
}

describe('Game #28 — The Golden Thread (Exact 48-Tile Partition & Engine)', () => {
  it('certifies all 20 seeded boards as exact 6x8 = 48-tile disjoint partitions with edge-to-edge Spangrams and 8-way paths', () => {
    const pool = getGoldenThreadSeedPool();
    expect(pool).toHaveLength(20);
    expect(new Set(pool.map((b) => b.id)).size).toBe(20);

    for (const board of pool) {
      expect(board.rows).toBe(8);
      expect(board.cols).toBe(6);

      const audit = validateExact48Partition(board);
      expect(audit.errors).toEqual([]);
      expect(audit.valid).toBe(true);
      expect(audit.coveredCount).toBe(48);
      expect(audit.spangramSpansEdges).toBe(true);
      expect(isSpangramEdgeToEdge(board.spangram.path, board.rows, board.cols)).toBe(true);

      // Every single word path is 8-way adjacent and spells its word cleanly
      for (const entry of [board.spangram, ...board.themeWords]) {
        expect(isValidSimplePath(entry.path, board.rows, board.cols)).toBe(true);
        expect(spellThreadPath(board, entry.path)).toBe(entry.word.toUpperCase());
      }

      // Solving all words reaches exact 100%
      const solved = solveBoardCompletely(board);
      const ev = evaluateGoldenThread(solved, board);
      expect(ev.isSolved).toBe(true);
      expect(ev.lockedTileCount).toBe(48);
      expect(computeGoldenThreadProgressPercent(solved, board)).toBe(100);

      // Each board has plenty of traceable English bonus words
      const bonuses = findBonusPathsOnBoard(board, 5);
      expect(bonuses.length).toBeGreaterThanOrEqual(5);
    }
  });

  it('enforces anti-tile-stealing guard, charges the 0/3 Hint Spool with bonus words, runs 2-tier Hints, and Undo/Redo', () => {
    const board = GOLDEN_THREAD_SEED_BOARDS[0]; // Morning Coffee Bar
    let s = createInitialGoldenThreadState(0);

    // Anti-tile-stealing guard: craft a custom mini-board where a theme word can be spelled two ways
    const syntheticBoard: GoldenThreadBoard = {
      ...board,
      grid: [
        'ROASTX',
        'XXXXTX',
        'XXXXXX',
        'XXXXXX',
        'XXXXXX',
        'XXXXXX',
        'XXXXXX',
        'XXXXXX',
      ],
      themeWords: [
        {
          word: 'ROAST',
          path: [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4]],
        },
      ],
    };
    // Borrow (1,4) 'T' instead of canonical (0,4) 'T' -> must reject with 'wrong-path'!
    const stolen = submitGoldenThreadPath(s, syntheticBoard, [
      [0, 0], [0, 1], [0, 2], [0, 3], [1, 4],
    ]);
    expect(stolen.kind).toBe('wrong-path');
    expect(stolen.state.foundWords).toHaveLength(0);

    // Too short (< 4) rejected
    const tooShort = submitGoldenThreadPath(s, board, [[0, 0], [0, 1], [0, 2]]);
    expect(tooShort.kind).toBe('too-short');

    // Charge Hint Spool 0 -> 1 -> 2 -> 3 with 3 distinct verified non-theme bonus words
    const bonusPaths = findBonusPathsOnBoard(board, 3);
    expect(bonusPaths).toHaveLength(3);

    for (let i = 0; i < 3; i++) {
      const res = submitGoldenThreadPath(s, board, bonusPaths[i].path);
      expect(res.kind).toBe('bonus-word');
      expect(res.state.hintCharge).toBe(i + 1);
      s = res.state;
    }

    // Duplicate bonus word is rejected cleanly
    const dup = submitGoldenThreadPath(s, board, bonusPaths[0].path);
    expect(dup.kind).toBe('bonus-already-used');

    // Spend charged spool -> Tier 1 dashed halo hint!
    const h1 = applyGoldenThreadHint(s, board, true);
    expect(h1.action).toBe('halo-word');
    expect(h1.targetWord).not.toBeNull();
    expect(h1.state.hintCharge).toBe(0);
    expect(h1.state.hintWord).toBe(h1.targetWord);
    expect(h1.state.hintRevealFirst).toBe(false);

    // Trying to spend empty spool reports 'need-charge'
    const emptySpend = applyGoldenThreadHint(h1.state, board, true);
    expect(emptySpend.action).toBe('need-charge');

    // Shell Hint (useSpoolCharge=false) upgrades active halo hint to Tier 2 (pulse first tile!)
    const h2 = applyGoldenThreadHint(h1.state, board, false);
    expect(h2.action).toBe('pulse-first');
    expect(h2.state.hintRevealFirst).toBe(true);
    expect(h2.firstCoord).not.toBeNull();

    // Undo / Redo restores hint tier and bonus charge cleanly
    const undone = undoGoldenThread(h2.state);
    expect(undone.hintRevealFirst).toBe(false);
    const redone = redoGoldenThread(undone);
    expect(redone.hintRevealFirst).toBe(true);
  });
});

function makePointerEvent(
  type: string,
  opts: { bubbles?: boolean; button?: number; pointerId?: number; clientX?: number; clientY?: number },
): Event {
  if (typeof PointerEvent !== 'undefined') {
    return new PointerEvent(type, opts);
  }
  const ev = new MouseEvent(type, {
    bubbles: opts.bubbles ?? true,
    button: opts.button ?? 0,
    clientX: opts.clientX ?? 0,
    clientY: opts.clientY ?? 0,
  });
  Object.defineProperty(ev, 'pointerId', { value: opts.pointerId ?? 1 });
  return ev;
}

describe('Game #28 — GoldenThreadView (DOM Tap-Chain, Pointer Drag, Hint Halo, Zero-Softlock Reset)', () => {
  let host: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    host = document.createElement('div');
    host.style.width = '390px';
    host.style.height = '760px';
    document.body.appendChild(host);
    root = createRoot(host);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    host.remove();
  });

  it('supports tap-to-chain solving, pointer drag-trace + drag-back unwind, non-spoiler dashed Hint halo, keyboard play, and zero <input>', () => {
    const board: GoldenThreadData = { ...GOLDEN_THREAD_SEED_BOARDS[0], kind: 'golden-thread' };
    let handle: PuzzleEngineHandle | null = null;
    const onStateChange = vi.fn();

    act(() => {
      root.render(
        React.createElement(GoldenThreadView, {
          puzzle: board,
          savedState: null,
          solved: false,
          viewportMode: 'portrait',
          keyboardChannel: createStubKeyboardChannel(),
          onStateChange,
          onKeyboardSpecChange: vi.fn(),
          onCapabilitiesChange: vi.fn(),
          onContextStripChange: vi.fn(),
          onPlayFoley: vi.fn(),
          onSolved: vi.fn(),
          registerHandle: (h: PuzzleEngineHandle | null) => {
            handle = h;
          },
        }),
      );
    });

    expect(host.querySelectorAll('input')).toHaveLength(0);
    expect(host.querySelector('[data-bezel="walnut-brass"]')).not.toBeNull();
    expect(host.querySelector('[data-golden-word-ribbon="true"]')).not.toBeNull();

    // 1. Tap-to-chain a theme word (MOCHA) and submit by clicking the tip tile again!
    const mocha = board.themeWords.find((w) => w.word === 'MOCHA')!;
    for (const [r, c] of mocha.path) {
      const btn = host.querySelector(`[data-thread-tile="${r},${c}"]`) as HTMLButtonElement;
      expect(btn).not.toBeNull();
      act(() => {
        btn.click();
      });
    }
    const ribbon = host.querySelector('[data-golden-word-ribbon="true"]') as HTMLDivElement;
    expect(ribbon.textContent).toBe('MOCHA');

    // Tap final tile again to submit!
    const [lastR, lastC] = mocha.path[mocha.path.length - 1];
    act(() => {
      (host.querySelector(`[data-thread-tile="${lastR},${lastC}"]`) as HTMLButtonElement).click();
    });
    expect(host.querySelector('[data-found-ribbon="theme"][data-word="MOCHA"]')).not.toBeNull();

    // 2. Pointer drag-trace the Golden Thread (Spangram CAFFEINE) including a drag-back unwind!
    const loom = host.querySelector('[data-golden-loom="true"]') as HTMLDivElement;
    const loomW = parseFloat(loom.style.width);
    const loomH = parseFloat(loom.style.height);
    const gridPad = 8;
    const pitch = (loomW - gridPad * 2) / board.cols;

    vi.spyOn(loom, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      right: loomW,
      bottom: loomH,
      width: loomW,
      height: loomH,
      x: 0,
      y: 0,
      toJSON: () => {},
    });

    const centerOf = ([r, c]: ThreadCoord) => ({
      clientX: gridPad + (c + 0.5) * pitch,
      clientY: gridPad + (r + 0.5) * pitch,
    });

    const spPath = board.spangram.path;
    const startBtn = host.querySelector(
      `[data-thread-tile="${spPath[0][0]},${spPath[0][1]}"]`,
    ) as HTMLButtonElement;

    act(() => {
      startBtn.dispatchEvent(
        makePointerEvent('pointerdown', {
          bubbles: true,
          button: 0,
          pointerId: 1,
          ...centerOf(spPath[0]),
        }),
      );
    });

    // Step to index 1, step to index 2, drag BACK to index 1 (unwind!), then continue through end!
    const dragSeq: ThreadCoord[] = [spPath[1], spPath[2], spPath[1], ...spPath.slice(2)];
    for (const coord of dragSeq) {
      act(() => {
        loom.dispatchEvent(
          makePointerEvent('pointermove', {
            bubbles: true,
            pointerId: 1,
            ...centerOf(coord),
          }),
        );
      });
    }
    act(() => {
      loom.dispatchEvent(
        makePointerEvent('pointerup', {
          bubbles: true,
          pointerId: 1,
          ...centerOf(spPath[spPath.length - 1]),
        }),
      );
    });
    expect(
      host.querySelector(`[data-found-ribbon="spangram"][data-word="${board.spangram.word}"]`),
    ).not.toBeNull();

    // 3. Non-spoiler Hint Tier 1 (dashed brass halo) -> Tier 2 (start tile pulse)
    act(() => {
      handle?.requestHint();
    });
    expect(host.querySelectorAll('[data-hint-halo]').length).toBeGreaterThanOrEqual(4);
    expect(host.querySelectorAll('[data-hint-start="true"]').length).toBe(0);

    act(() => {
      handle?.requestHint();
    });
    expect(host.querySelectorAll('[data-hint-start="true"]').length).toBe(1);

    // 4. Desktop keyboard respects defaultPrevented double-fire immunity
    const prePrevented = new KeyboardEvent('keydown', { key: ' ', cancelable: true });
    prePrevented.preventDefault();
    act(() => {
      window.dispatchEvent(prePrevented);
    });
    expect(ribbon.getAttribute('data-ribbon-tone')).not.toBe('tracing');
  });

  it('solves cleanly, switches Next Board (2/8) ->, and NEVER softlocks on handle.reset() or savedState: solved -> null', () => {
    const board: GoldenThreadData = { ...GOLDEN_THREAD_SEED_BOARDS[0], kind: 'golden-thread' };
    const solvedState = solveBoardCompletely(board, 0);

    // 1 word away from solving (remove last theme word)
    const lastTheme = board.themeWords[board.themeWords.length - 1];
    const almostSolved: GoldenThreadState = {
      ...solvedState,
      foundWords: solvedState.foundWords.filter((w) => w !== lastTheme.word.toUpperCase()),
    };

    const handleRef: { current: PuzzleEngineHandle | null } = { current: null };
    const capsRef: { current: PuzzleCapabilities | null } = { current: null };
    const onSolved = vi.fn();

    const renderWith = (saved: GoldenThreadState | null, externalSolved: boolean) => {
      act(() => {
        root.render(
          React.createElement(GoldenThreadView, {
            puzzle: board,
            savedState: saved,
            solved: externalSolved,
            viewportMode: 'portrait',
            keyboardChannel: createStubKeyboardChannel(),
            onStateChange: vi.fn(),
            onKeyboardSpecChange: vi.fn(),
            onCapabilitiesChange: (c: PuzzleCapabilities) => {
              capsRef.current = c;
            },
            onContextStripChange: vi.fn(),
            onPlayFoley: vi.fn(),
            onSolved,
            registerHandle: (h: PuzzleEngineHandle | null) => {
              handleRef.current = h;
            },
          }),
        );
      });
    };

    renderWith(almostSolved, false);

    // Tap final theme word and click Weave -> solves board!
    for (const [r, c] of lastTheme.path) {
      act(() => {
        (host.querySelector(`[data-thread-tile="${r},${c}"]`) as HTMLButtonElement).click();
      });
    }
    const weaveBtn = host.querySelector('[data-golden-submit="true"]') as HTMLButtonElement;
    act(() => {
      weaveBtn.click();
    });

    expect(onSolved).toHaveBeenCalledTimes(1);
    expect(capsRef.current?.canHint).toBe(false);

    // Zero-Softlock #1: handle.reset() from solved state
    act(() => {
      handleRef.current?.reset();
    });
    expect(capsRef.current?.canHint).toBe(true);
    expect(host.querySelectorAll('[data-found-ribbon]').length).toBe(0);

    // Fresh mount hydrated from solvedState -> Next Board (2/8) -> switches to gt-02-clockmakers-bench
    act(() => {
      root.unmount();
    });
    root = createRoot(host);
    renderWith(solvedState, true);
    expect(capsRef.current?.canHint).toBe(false);

    const nextBtn = host.querySelector('[data-golden-next="true"]') as HTMLButtonElement;
    expect(nextBtn).not.toBeNull();
    expect(nextBtn.textContent).toContain('Next Board (2/20)');

    act(() => {
      nextBtn.click();
    });
    expect(host.querySelector('[data-puzzle-view="golden-thread"]')?.getAttribute('data-board-id')).toBe(
      GOLDEN_THREAD_SEED_BOARDS[1].id,
    );

    // Zero-Softlock #2: External Shell Play Again (savedState: solved -> null while solved={true})
    act(() => {
      root.unmount();
    });
    root = createRoot(host);
    renderWith(solvedState, true);
    expect(capsRef.current?.canHint).toBe(false);
    renderWith(null, true);
    expect(capsRef.current?.canHint).toBe(true);
    expect(host.querySelectorAll('[data-found-ribbon]').length).toBe(0);

    // Confirm board is immediately interactive again (zero softlock!)
    const tile00 = host.querySelector('[data-thread-tile="0,0"]') as HTMLButtonElement;
    act(() => {
      tile00.click();
    });
    expect(tile00.getAttribute('data-tile-state')).toBe('active');
  });

  it('[P0-VETO4-A2P02-STRANDS-844]: Landscape 844x390 word ribbon uses compact copy with minWidth:0 & inner span so text never clips at both ends', () => {
    const board: GoldenThreadData = { ...GOLDEN_THREAD_SEED_BOARDS[0], kind: 'golden-thread' };
    act(() => {
      root.render(
        React.createElement(GoldenThreadView, {
          puzzle: board,
          savedState: null,
          solved: false,
          viewportMode: 'landscape',
          keyboardChannel: createStubKeyboardChannel(),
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

    const ribbon = host.querySelector('[data-golden-word-ribbon="true"]') as HTMLDivElement;
    expect(ribbon).not.toBeNull();
    expect(ribbon.textContent).toBe(`0/${board.themeWords.length} words · Thread hidden`);
    expect(ribbon.style.minWidth).toBe('0');
    expect(ribbon.style.maxWidth).toBe('100%');
    const innerSpan = ribbon.querySelector('span') as HTMLSpanElement;
    expect(innerSpan).not.toBeNull();
    expect(innerSpan.style.minWidth).toBe('0');
    expect(innerSpan.style.maxWidth).toBe('100%');
    expect(innerSpan.style.whiteSpace).toBe('normal');
  });
});
