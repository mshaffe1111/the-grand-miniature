// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import leapSpellPack from '../../content/shared/originals/leap-spell-64pack.json';
import orthoTwinsPack from '../../content/shared/originals/ortho-twins-64pack.json';
import bitCascadePack from '../../content/shared/originals/bit-cascade-64pack.json';
import brassTensionPack from '../../content/shared/originals/brass-tension-64pack.json';
import strideSortPack from '../../content/shared/originals/stride-sort-64pack.json';
import selfCountPack from '../../content/shared/originals/self-count-64pack.json';
import twinPressPack from '../../content/shared/originals/twin-press-64pack.json';
import sumTwinPack from '../../content/shared/originals/sum-twin-64pack.json';
import type {
  OriginalBookStubData,
  PuzzleEngineHandle,
  PuzzleKind,
  PuzzlePageProps,
  PuzzleSolvedPayload,
} from '../../src/contracts';
import { PUZZLE_REGISTRY } from '../../src/puzzles/registry';
import {
  getBoardPoolSummary,
  markBoardIdSolved,
  requestJumpToBoard,
  resetBoardSessionBridgeForTests,
} from '../../src/puzzles/shared/boardSessionBridge';
import {
  formatOriginalDifficulty,
  type BitCascadeBoard,
  type BrassTensionBoard,
  type LeapSpellBoard,
  type OriginalKind,
  type OriginalSavedEnvelope,
  type OrthoTwinsBoard,
  type SelfCountBoard,
  type StrideSortBoard,
  type SumTwinBoard,
  type TwinPressBoard,
} from '../../src/puzzles/originals/shared/types';
import { OriginalRuleDiagram } from '../../src/puzzles/originals/shared/OriginalRuleDiagrams';
import {
  applyLeapSpellJump,
  createInitialLeapSpellState,
  evaluateLeapSpell,
} from '../../src/puzzles/originals/leap-spell/engine';
import {
  createInitialOrthoTwinsState,
  evaluateOrthoTwins,
  stepOrthoTwins,
} from '../../src/puzzles/originals/ortho-twins/engine';
import {
  createInitialBitCascadeState,
  evaluateBitCascade,
  toggleBitCascadeSeed,
} from '../../src/puzzles/originals/bit-cascade/engine';
import {
  createInitialBrassTensionState,
  evaluateBrassTension,
  pressBrassTensionPin,
} from '../../src/puzzles/originals/brass-tension/engine';
import {
  applyStrideSwap,
  createInitialStrideSortState,
  evaluateStrideSort,
  getStrideLegalTargets,
} from '../../src/puzzles/originals/stride-sort/engine';
import {
  createInitialSelfCountState,
  evaluateSelfCount,
  isSelfCountGiven,
  setSelfCountCell,
} from '../../src/puzzles/originals/self-count/engine';
import {
  createInitialTwinPressState,
  evaluateTwinPress,
  toggleTwinPressCell,
} from '../../src/puzzles/originals/twin-press/engine';
import {
  createInitialSumTwinState,
  evaluateSumTwin,
  isTopLetterLegalForColumn,
  setSumTwinTopLetter,
} from '../../src/puzzles/originals/sum-twin/engine';
import { buildBaselineSumTwinLexicon } from '../../src/puzzles/originals/sum-twin/lexicon';
import { LeapSpellBookView } from '../../src/puzzles/originals/leap-spell/LeapSpellBookView';
import {
  BIT_CASCADE_POST_WAVE_GLOW_MS,
  BIT_CASCADE_WAVE_STEP_MS,
  BitCascadeBookView,
} from '../../src/puzzles/originals/bit-cascade/BitCascadeBookView';
import { StrideSortBookView } from '../../src/puzzles/originals/stride-sort/StrideSortBookView';
import { SelfCountBookView } from '../../src/puzzles/originals/self-count/SelfCountBookView';
import { SumTwinBookView } from '../../src/puzzles/originals/sum-twin/SumTwinBookView';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const ALL_ORIGINAL_KINDS: readonly OriginalKind[] = [
  'leap-spell',
  'ortho-twins',
  'bit-cascade',
  'brass-tension',
  'stride-sort',
  'self-count',
  'twin-press',
  'sum-twin',
];

function createStubPageProps<TInner>(
  kind: OriginalKind,
  puzzleId: string,
  overrides: Partial<PuzzlePageProps<OriginalBookStubData, OriginalSavedEnvelope<TInner>>> = {},
): {
  props: PuzzlePageProps<OriginalBookStubData, OriginalSavedEnvelope<TInner>>;
  onSolved: ReturnType<typeof vi.fn<(payload: PuzzleSolvedPayload) => void>>;
  onStateChange: ReturnType<typeof vi.fn>;
  onContextStripChange: ReturnType<typeof vi.fn>;
  getHandle: () => PuzzleEngineHandle | null;
} {
  let latestHandle: PuzzleEngineHandle | null = null;
  const onSolved = vi.fn<(payload: PuzzleSolvedPayload) => void>();
  const onStateChange = vi.fn();
  const onContextStripChange = vi.fn();
  const props: PuzzlePageProps<OriginalBookStubData, OriginalSavedEnvelope<TInner>> = {
    puzzle: {
      id: puzzleId,
      kind,
      title: kind,
      subtitle: 'Flagship Original',
      packSize: 64,
    },
    savedState: null,
    solved: false,
    viewportMode: 'portrait',
    keyboardChannel: {
      subscribe: () => () => {},
      emit: () => {},
    },
    onStateChange,
    onKeyboardSpecChange: vi.fn(),
    onCapabilitiesChange: vi.fn(),
    onContextStripChange,
    onPlayFoley: vi.fn(),
    onSolved,
    registerHandle: (h) => {
      latestHandle = h;
    },
    ...overrides,
  };
  return { props, onSolved, onStateChange, onContextStripChange, getHandle: () => latestHandle };
}

function hasOsEmoji(text: string): boolean {
  for (const ch of text) {
    const cp = ch.codePointAt(0) ?? 0;
    if (cp >= 0x1f300 && cp <= 0x1faff) return true;
  }
  return false;
}

describe('Sprint 7.3 Flagship Standalone Originals (8 Books × 64 Boards = 512 Certified Puzzles)', () => {
  let container: HTMLDivElement;
  let root: Root | null = null;

  beforeEach(() => {
    resetBoardSessionBridgeForTests();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    vi.useRealTimers();
    if (root) {
      act(() => {
        root?.unmount();
      });
      root = null;
    }
    container.remove();
  });

  it('1. deterministically proves ALL 512 / 512 permanent boards across all 8 64-board packs via pure TypeScript engines', () => {
    const lsBoards = leapSpellPack.boards as unknown as LeapSpellBoard[];
    const otBoards = orthoTwinsPack.boards as unknown as OrthoTwinsBoard[];
    const bcBoards = bitCascadePack.boards as unknown as BitCascadeBoard[];
    const btBoards = brassTensionPack.boards as unknown as BrassTensionBoard[];
    const ssBoards = strideSortPack.boards as unknown as StrideSortBoard[];
    const scBoards = selfCountPack.boards as unknown as SelfCountBoard[];
    const tpBoards = twinPressPack.boards as unknown as TwinPressBoard[];
    const stBoards = sumTwinPack.boards as unknown as SumTwinBoard[];

    const packs = [
      lsBoards,
      otBoards,
      bcBoards,
      btBoards,
      ssBoards,
      scBoards,
      tpBoards,
      stBoards,
    ];
    let totalVerified = 0;
    for (const pack of packs) {
      expect(pack).toHaveLength(64);
      const ids = new Set(pack.map((b) => b.id));
      expect(ids.size).toBe(64);
      for (const b of pack) {
        const diffLabel = formatOriginalDifficulty(b.difficulty);
        expect(['Easy', 'Medium', 'Spicy']).toContain(diffLabel);
        expect(diffLabel).not.toBe('Spcy');
      }
    }

    // 1. Leap-Spell (64/64)
    for (const board of lsBoards) {
      let s = createInitialLeapSpellState(board);
      for (const j of board.solutionJumps) {
        const res = applyLeapSpellJump(s, j.from[0], j.from[1], j.to[0], j.to[1]);
        expect(res.accepted, board.id).toBe(true);
        s = res.state;
      }
      const ev = evaluateLeapSpell(s, board);
      expect(ev.isSolved, board.id).toBe(true);
      expect(ev.assembledWord, board.id).toBe(board.targetWord);
      totalVerified++;
    }

    // 2. Ortho-Twins (64/64)
    for (const board of otBoards) {
      let s = createInitialOrthoTwinsState(board);
      for (const dir of board.optimalDirections) {
        const res = stepOrthoTwins(s, board, dir);
        expect(res.accepted, board.id).toBe(true);
        s = res.state;
      }
      const ev = evaluateOrthoTwins(s, board);
      expect(ev.isSolved, board.id).toBe(true);
      expect(ev.hitPar, board.id).toBe(true);
      totalVerified++;
    }

    // 3. Bit-Cascade (64/64)
    for (const board of bcBoards) {
      let s = createInitialBitCascadeState(board);
      for (const [r, c] of board.solutionSeeds) {
        const res = toggleBitCascadeSeed(s, board, r, c);
        expect(res.accepted, board.id).toBe(true);
        s = res.state;
      }
      const ev = evaluateBitCascade(s, board);
      expect(ev.isSolved, board.id).toBe(true);
      expect(ev.isGuardOverload, board.id).toBe(false);
      expect(ev.waveCount, board.id).toBeGreaterThanOrEqual(1);
      totalVerified++;
    }

    // 4. Brass Tension (64/64)
    for (const board of btBoards) {
      let s = createInitialBrassTensionState(board);
      for (const pinId of board.solutionOrder) {
        const res = pressBrassTensionPin(s, board, pinId);
        expect(res.accepted, `${board.id}:${pinId}`).toBe(true);
        s = res.state;
      }
      const ev = evaluateBrassTension(s, board);
      expect(ev.isSolved, board.id).toBe(true);
      totalVerified++;
    }

    // 5. Stride-Sort (64/64)
    for (const board of ssBoards) {
      let s = createInitialStrideSortState(board);
      for (const [i, j] of board.optimalMoves) {
        const res = applyStrideSwap(s, i, j);
        expect(res.accepted, board.id).toBe(true);
        s = res.state;
      }
      const ev = evaluateStrideSort(s, board);
      expect(ev.isSolved, board.id).toBe(true);
      expect(ev.hitPar, board.id).toBe(true);
      totalVerified++;
    }

    // 6. Self-Count (64/64)
    for (const board of scBoards) {
      let s = createInitialSelfCountState(board);
      for (let r = 0; r < board.size; r++) {
        for (let c = 0; c < board.size; c++) {
          if (!isSelfCountGiven(board, r, c)) {
            s = setSelfCountCell(s, board, r, c, board.solution[r][c]);
          }
        }
      }
      const ev = evaluateSelfCount(s, board);
      expect(ev.isSolved, board.id).toBe(true);
      totalVerified++;
    }

    // 7. Twin-Press (64/64)
    for (const board of tpBoards) {
      let s = createInitialTwinPressState(board);
      for (let r = 0; r < board.size; r++) {
        for (let c = 0; c < board.size; c++) {
          if (board.solution[r][c] === 1) {
            s = toggleTwinPressCell(s, r, c);
          }
        }
      }
      const ev = evaluateTwinPress(s, board);
      expect(ev.isSolved, board.id).toBe(true);
      totalVerified++;
    }

    // 8. Sum-Twin (64/64)
    for (const board of stBoards) {
      let s = createInitialSumTwinState(board);
      for (let i = 0; i < board.wordLength; i++) {
        const res = setSumTwinTopLetter(s, board, i, board.topWord[i]);
        expect(res.accepted, board.id).toBe(true);
        s = res.state;
      }
      const ev = evaluateSumTwin(s, board, buildBaselineSumTwinLexicon(board));
      expect(ev.isSolved, board.id).toBe(true);
      expect(ev.bottomWord, board.id).toBe(board.bottomWord);
      totalVerified++;
    }

    expect(totalVerified).toBe(512);
  });

  it('2. [Audit 58 Polish] Bit-Cascade visibly lights every Gold Target green (1 ◎) for ~280ms BEFORE firing onSolved', () => {
    vi.useFakeTimers();
    const board = (bitCascadePack.boards as unknown as BitCascadeBoard[])[0];
    const { props, onSolved } = createStubPageProps<never>('bit-cascade', 'o03-bit-cascade');

    act(() => {
      root?.render(<BitCascadeBookView {...props} />);
    });

    // Plant all winning seeds
    for (const [r, c] of board.solutionSeeds) {
      const btn = container.querySelector(
        `[data-bit-cell="${r}:${c}"]`,
      ) as HTMLButtonElement | null;
      expect(btn).not.toBeNull();
      act(() => {
        btn?.click();
      });
    }

    // Compute exact expected wave duration
    let sim = createInitialBitCascadeState(board);
    for (const [r, c] of board.solutionSeeds) {
      sim = toggleBitCascadeSeed(sim, board, r, c).state;
    }
    const expectedWaves = evaluateBitCascade(sim, board).waveCount;
    expect(expectedWaves).toBeGreaterThanOrEqual(1);

    // At t = 0: wave has NOT finished and onSolved MUST NOT have fired yet!
    expect(onSolved).not.toHaveBeenCalled();

    // Advance to the exact moment the final wave hits the Gold Targets (`waveCount * 160ms`):
    act(() => {
      vi.advanceTimersByTime(expectedWaves * BIT_CASCADE_WAVE_STEP_MS);
    });

    // Every Gold Target MUST now be visually lit green (`1 ◎`), while Victory ribbon (`onSolved`) STILL waits ~280ms!
    const targets = Array.from(container.querySelectorAll('[data-bit-kind="target"]'));
    expect(targets.length).toBe(board.targets.length);
    for (const t of targets) {
      expect(t.getAttribute('data-bit-visually-lit')).toBe('true');
      expect(t.textContent).toContain('1');
      expect(t.textContent).toContain('◎');
    }
    expect(onSolved).not.toHaveBeenCalled();

    // Advance by +270ms (still 10ms shy of 280ms): STILL holding unobstructed lit board!
    act(() => {
      vi.advanceTimersByTime(BIT_CASCADE_POST_WAVE_GLOW_MS - 10);
    });
    expect(onSolved).not.toHaveBeenCalled();

    // Advance the final +10ms: Victory ribbon fires cleanly ONCE with spoiler-free shareText!
    act(() => {
      vi.advanceTimersByTime(10);
    });
    expect(onSolved).toHaveBeenCalledTimes(1);
    const payload = onSolved.mock.calls[0][0];
    expect(payload.hintsUsed).toBe(0);
    expect(payload.boardId).toBe(board.id);
    expect(payload.shareText).toContain('The Grand Miniature · Bit-Cascade #1 ·');
    expect(payload.shareText).toContain('0 Guards Hit');
  });

  it('3. [Audit 58 Polish] Stride-Sort executes 1-tap auto-leap on single-partner tiles and highlights both glowing targets on twin-partner tiles', () => {
    const boards = strideSortPack.boards as unknown as StrideSortBoard[];
    // Board #1 has both 1-partner and 2-partner tiles (verify dynamically)
    const board = boards[0];
    const singleIdx = board.start.findIndex(
      (_, i) => getStrideLegalTargets(board.start, i).length === 1,
    );
    expect(singleIdx).toBeGreaterThanOrEqual(0);
    const expectedPartner = getStrideLegalTargets(board.start, singleIdx)[0];
    const valAtSingle = board.start[singleIdx];
    const valAtPartner = board.start[expectedPartner];

    const { props, getHandle } = createStubPageProps<never>('stride-sort', 'o05-stride-sort');
    act(() => {
      root?.render(<StrideSortBookView {...props} />);
    });

    // DEF-S7-10B: Zero redundant in-board Undo/Reset bar during normal play (BookShell owns Undo/Redo/Play Again!)
    expect(container.querySelector('[data-stride-undo="true"]')).toBeNull();
    expect(container.querySelector('[data-stride-reset="true"]')).toBeNull();

    // 1. Tap single-partner tile ONCE -> immediate 1-tap leap-swap!
    const singleBtn = container.querySelector(
      `[data-stride-slot="${singleIdx}"]`,
    ) as HTMLButtonElement | null;
    expect(singleBtn).not.toBeNull();
    act(() => {
      singleBtn?.click();
    });

    expect(container.querySelector('[data-stride-moves="true"]')?.textContent).toContain('Moves: 1');
    expect(
      container.querySelector(`[data-stride-slot="${singleIdx}"]`)?.getAttribute('data-stride-value'),
    ).toBe(String(valAtPartner));
    expect(
      container
        .querySelector(`[data-stride-slot="${expectedPartner}"]`)
        ?.getAttribute('data-stride-value'),
    ).toBe(String(valAtSingle));

    // 2. BookShell bottom-bar Undo & Redo work cleanly!
    act(() => {
      getHandle()?.undo();
    });
    expect(container.querySelector('[data-stride-moves="true"]')?.textContent).toContain('Moves: 0');
    act(() => {
      getHandle()?.redo();
    });
    expect(container.querySelector('[data-stride-moves="true"]')?.textContent).toContain('Moves: 1');
    act(() => {
      getHandle()?.undo();
    });
    expect(container.querySelector('[data-stride-moves="true"]')?.textContent).toContain('Moves: 0');

    const twinIdx = board.start.findIndex(
      (_, i) => getStrideLegalTargets(board.start, i).length === 2,
    );
    if (twinIdx >= 0) {
      const twinBtn = container.querySelector(
        `[data-stride-slot="${twinIdx}"]`,
      ) as HTMLButtonElement | null;
      act(() => {
        twinBtn?.click();
      });
      // Still 0 moves — waiting for player to choose left or right partner!
      expect(container.querySelector('[data-stride-moves="true"]')?.textContent).toContain('Moves: 0');
      expect(twinBtn?.getAttribute('data-stride-selected')).toBe('true');
      const glowingTargets = container.querySelectorAll('[data-stride-target="true"]');
      expect(glowingTargets.length).toBe(2);
    }
  });

  it('4. [Real-User Playtest Catch #1] Sum-Twin Undo AND Backspace automatically snap activeCol & brass ruler back to the reverted column (zero <input>)', () => {
    const board = (sumTwinPack.boards as unknown as SumTwinBoard[])[0];
    const { props, getHandle } = createStubPageProps<never>('sum-twin', 'o08-sum-twin');

    act(() => {
      root?.render(<SumTwinBookView {...props} />);
    });

    // Zero native OS keyboard <input>/<textarea> tags + DEF-S7-10B zero redundant in-board Undo/Reset bar!
    expect(container.querySelectorAll('input, textarea')).toHaveLength(0);
    expect(container.querySelector('[data-sumtwin-undo="true"]')).toBeNull();
    expect(container.querySelector('[data-sumtwin-reset="true"]')).toBeNull();
    // In-keyboard Backspace key MUST stay intact!
    expect(container.querySelector('[data-sumtwin-key="BACK"]')).not.toBeNull();

    const stage = () => container.querySelector('[data-original-stage="sum-twin"]');
    const ruler = () => container.querySelector('[data-sumtwin-ruler="true"]');
    expect(stage()?.getAttribute('data-active-col')).toBe('0');

    // Type a valid letter in Column 0 -> cursor auto-advances to Column 1
    const legalCol0 = board.topWord[0];
    const altLegalCol0 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
      .split('')
      .find((ch) => ch !== legalCol0 && isTopLetterLegalForColumn(ch, board.columnSums[0]))!;
    expect(altLegalCol0).toBeTruthy();

    act(() => {
      (
        container.querySelector(`[data-sumtwin-key="${legalCol0}"]`) as HTMLButtonElement | null
      )?.click();
    });
    expect(stage()?.getAttribute('data-active-col')).toBe('1');
    expect(ruler()?.getAttribute('data-ruler-col')).toBe('1');

    // Trigger BookShell bottom-bar Undo -> reverts Column 0 AND snaps activeCol + ruler straight back to Column 0!
    act(() => {
      getHandle()?.undo();
    });
    expect(stage()?.getAttribute('data-active-col')).toBe('0');
    expect(ruler()?.getAttribute('data-ruler-col')).toBe('0');
    expect(
      container.querySelector('[data-sumtwin-top="0"]')?.getAttribute('data-sumtwin-active'),
    ).toBe('true');

    // Typing replacement letter immediately populates Column 0 with ZERO extra taps!
    act(() => {
      (
        container.querySelector(`[data-sumtwin-key="${altLegalCol0}"]`) as HTMLButtonElement | null
      )?.click();
    });
    expect(container.querySelector('[data-sumtwin-top="0"]')?.textContent).toContain(altLegalCol0);
    expect(stage()?.getAttribute('data-active-col')).toBe('1');

    // Verify BookShell Undo -> Redo -> Undo cycle cleanly restores and snaps back to Column 0!
    act(() => {
      getHandle()?.undo();
    });
    expect(stage()?.getAttribute('data-active-col')).toBe('0');
    act(() => {
      getHandle()?.redo();
    });
    expect(container.querySelector('[data-sumtwin-top="0"]')?.textContent).toContain(altLegalCol0);
    act(() => {
      getHandle()?.undo();
    });
    expect(stage()?.getAttribute('data-active-col')).toBe('0');

    // Type Column 0 again (cursor advances to empty Column 1) -> tap Backspace ⌫ -> clears Col 0 AND snaps activeCol to 0!
    act(() => {
      (
        container.querySelector(`[data-sumtwin-key="${legalCol0}"]`) as HTMLButtonElement | null
      )?.click();
    });
    expect(stage()?.getAttribute('data-active-col')).toBe('1');
    act(() => {
      (container.querySelector('[data-sumtwin-key="BACK"]') as HTMLButtonElement | null)?.click();
    });
    expect(stage()?.getAttribute('data-active-col')).toBe('0');
    expect(ruler()?.getAttribute('data-ruler-col')).toBe('0');
    expect(container.querySelector('[data-sumtwin-top="0"]')?.textContent).toContain('_');
  });

  it('5. [Real-User Playtest Catch #2] Self-Count Undo snaps cell focus straight back to the exact (r, c) cell reverted (zero <input>)', () => {
    const board = (selfCountPack.boards as unknown as SelfCountBoard[])[0];
    const editableCells: Array<{ r: number; c: number }> = [];
    for (let r = 0; r < board.size; r++) {
      for (let c = 0; c < board.size; c++) {
        if (!isSelfCountGiven(board, r, c)) editableCells.push({ r, c });
      }
    }
    expect(editableCells.length).toBeGreaterThanOrEqual(2);
    const cellA = editableCells[0];
    const cellB = editableCells[1];

    const { props, getHandle } = createStubPageProps<never>('self-count', 'o06-self-count');
    act(() => {
      root?.render(<SelfCountBookView {...props} />);
    });

    expect(container.querySelectorAll('input, textarea')).toHaveLength(0);
    // DEF-S7-10B: Zero redundant in-board Undo/Reset bar during normal play!
    expect(container.querySelector('[data-selfcount-undo="true"]')).toBeNull();
    expect(container.querySelector('[data-selfcount-reset="true"]')).toBeNull();

    // Tap cellA, enter digit 1, then move focus to cellB
    act(() => {
      (
        container.querySelector(
          `[data-selfcount-cell="${cellA.r}:${cellA.c}"]`,
        ) as HTMLButtonElement | null
      )?.click();
    });
    act(() => {
      (container.querySelector('[data-selfcount-key="1"]') as HTMLButtonElement | null)?.click();
    });
    act(() => {
      (
        container.querySelector(
          `[data-selfcount-cell="${cellB.r}:${cellB.c}"]`,
        ) as HTMLButtonElement | null
      )?.click();
    });
    expect(
      container.querySelector('[data-original-stage="self-count"]')?.getAttribute('data-selected-cell'),
    ).toBe(`${cellB.r}:${cellB.c}`);

    // Trigger BookShell bottom-bar Undo -> reverts cellA AND snaps focus straight back to cellA!
    act(() => {
      getHandle()?.undo();
    });
    expect(
      container.querySelector('[data-original-stage="self-count"]')?.getAttribute('data-selected-cell'),
    ).toBe(`${cellA.r}:${cellA.c}`);
    expect(
      container
        .querySelector(`[data-selfcount-cell="${cellA.r}:${cellA.c}"]`)
        ?.getAttribute('data-selfcount-selected'),
    ).toBe('true');

    // Verify Redo restores digit 1 and second Undo snaps focus straight back to cellA again!
    act(() => {
      getHandle()?.redo();
    });
    expect(
      container.querySelector(`[data-selfcount-cell="${cellA.r}:${cellA.c}"]`)?.textContent,
    ).toContain('1');
    act(() => {
      (
        container.querySelector(
          `[data-selfcount-cell="${cellB.r}:${cellB.c}"]`,
        ) as HTMLButtonElement | null
      )?.click();
    });
    act(() => {
      getHandle()?.undo();
    });
    expect(
      container.querySelector('[data-original-stage="self-count"]')?.getAttribute('data-selected-cell'),
    ).toBe(`${cellA.r}:${cellA.c}`);
  });

  it('6. verifies all 8 OriginalRuleDiagram SVGs, DEF-S7-05 #1 -> #2 zero false-solve, spoiler-free shareText, zero OS emojis, and 43/43 PUZZLE_REGISTRY', () => {
    // 1. All 43 PuzzleKinds registered in PUZZLE_REGISTRY (incl. all 8 promoted Originals)
    expect(Object.keys(PUZZLE_REGISTRY)).toHaveLength(43);
    for (const kind of ALL_ORIGINAL_KINDS) {
      expect(PUZZLE_REGISTRY[kind]).toBeDefined();
    }

    // 2. All 8 <svg data-rule-diagram={kind}> render cleanly with 0 OS emojis; non-original returns null
    for (const kind of ALL_ORIGINAL_KINDS) {
      act(() => {
        root?.render(<OriginalRuleDiagram kind={kind} />);
      });
      const svg = container.querySelector(`svg[data-rule-diagram="${kind}"]`);
      expect(svg, `Missing SVG diagram for ${kind}`).not.toBeNull();
      expect(svg?.getAttribute('viewBox')).toBeTruthy();
      expect(hasOsEmoji(svg?.textContent ?? '')).toBe(false);
    }
    act(() => {
      root?.render(<OriginalRuleDiagram kind={'sudoku' as PuzzleKind} />);
    });
    expect(container.querySelector('svg')).toBeNull();

    // 3. DEF-S7-05: Solve Leap-Spell #1 -> onSolved fires ONCE with spoiler-free shareText (ZERO targetWord leak!),
    //    then clicking Next Board (#2) jumps cleanly to Board #2 with ZERO false-solve!
    const lsBoard1 = (leapSpellPack.boards as unknown as LeapSpellBoard[])[0];
    const { props, onSolved } = createStubPageProps<never>('leap-spell', 'o01-leap-spell');
    act(() => {
      root?.render(<LeapSpellBookView {...props} />);
    });

    for (const jump of lsBoard1.solutionJumps) {
      act(() => {
        (
          container.querySelector(
            `[data-leap-cell="${jump.from[0]}:${jump.from[1]}"]`,
          ) as HTMLButtonElement | null
        )?.click();
      });
      act(() => {
        (
          container.querySelector(
            `[data-leap-cell="${jump.to[0]}:${jump.to[1]}"]`,
          ) as HTMLButtonElement | null
        )?.click();
      });
    }

    expect(onSolved).toHaveBeenCalledTimes(1);
    const solvePayload = onSolved.mock.calls[0][0];
    expect(solvePayload.hintsUsed).toBe(0);
    expect(solvePayload.shareText).toContain('The Grand Miniature · Leap-Spell #1 ·');
    expect(solvePayload.shareText?.toUpperCase()).not.toContain(lsBoard1.targetWord.toUpperCase());

    // DEF-S7-10B: Zero redundant in-board green solved banner or embedded Replay button (BookShell owns CelebrationRibbon!)
    expect(container.querySelector('[data-original-solved="true"]')).toBeNull();
    expect(container.querySelector('[data-leap-step-back="true"]')).toBeNull();

    // Advance to Board #2 -> MUST NOT fire false-solve!
    const nextBtn = container.querySelector(
      '[data-next-puzzle-btn="true"]',
    ) as HTMLButtonElement | null;
    expect(nextBtn).not.toBeNull();
    act(() => {
      nextBtn?.click();
    });
    expect(
      container.querySelector('[data-original-book-page="leap-spell"]')?.getAttribute('data-board-number'),
    ).toBe('2');
    expect(onSolved).toHaveBeenCalledTimes(1);

    // 4. [DEF-S7-08] Leap-Spell Mobile Landscape (844x390) horizontal containment & compact cell/rail sizing on BOTH 4x4 and 5x5
    const ls5x5Index = (leapSpellPack.boards as unknown as LeapSpellBoard[]).findIndex(
      (b) => b.size >= 5,
    );
    expect(ls5x5Index).toBeGreaterThanOrEqual(0);
    for (const boardIdx of [0, ls5x5Index]) {
      const targetBoard = (leapSpellPack.boards as unknown as LeapSpellBoard[])[boardIdx];
      const { props: lsLandProps } = createStubPageProps<never>('leap-spell', `o01-land-${boardIdx}`, {
        viewportMode: 'landscape',
        savedState: {
          boardId: targetBoard.id,
          replayIndex: boardIdx,
          inner: createInitialLeapSpellState(targetBoard) as never,
        },
      });
      act(() => {
        root?.render(<LeapSpellBookView key={targetBoard.id} {...lsLandProps} />);
      });
      const lsStage = container.querySelector(
        '[data-original-stage="leap-spell"]',
      ) as HTMLElement | null;
      expect(lsStage).not.toBeNull();
      expect(lsStage?.style.maxWidth).toBe('100%');
      expect(lsStage?.style.overflow).toBe('hidden');
      const pegBtn = container.querySelector('[data-leap-cell="0:0"]') as HTMLElement | null;
      expect(pegBtn?.style.width).toBe(targetBoard.size >= 5 ? '44px' : '46px');
      expect(pegBtn?.style.minWidth).toBe('44px');
      const wordRail = container.querySelector('[data-leap-word-rail="true"]') as HTMLElement | null;
      expect(['0', '0px']).toContain(wordRail?.style.minWidth);
      expect(wordRail?.style.maxWidth).toBe('100%');
    }
  });

  it('7. [DEF-S7-11 & DEF-S7-12A] Solve -> Admire -> Undo -> Re-Solve cleanly re-fires onSolved on Sum-Twin, Bit-Cascade, and Leap-Spell; Next CTA & bridge jump skip solved #2 straight to #3', () => {
    // A. Sum-Twin #1: Solve (WAVE/SAIL) -> Undo -> Re-solve same word -> Undo 4x -> Re-solve swapped pair (SAIL/WAVE)
    const stBoard1 = (sumTwinPack.boards as unknown as SumTwinBoard[])[0];
    const stStub = createStubPageProps<never>('sum-twin', 'o08-sum-twin');
    act(() => {
      root?.render(<SumTwinBookView key="st-resolve" {...stStub.props} />);
    });

    const tapKey = (k: string) => {
      act(() => {
        (container.querySelector(`[data-sumtwin-key="${k}"]`) as HTMLButtonElement | null)?.click();
      });
    };
    for (const ch of stBoard1.topWord) tapKey(ch);
    expect(stStub.onSolved).toHaveBeenCalledTimes(1);
    expect(container.querySelector('[data-sumtwin-keyboard="true"]')).toBeNull();

    // Simulate Admire Page -> BookShell ↶ Undo -> keyboard returns on last column!
    act(() => {
      stStub.getHandle()?.undo();
    });
    expect(container.querySelector('[data-sumtwin-keyboard="true"]')).not.toBeNull();
    expect(
      container.querySelector('[data-original-stage="sum-twin"]')?.getAttribute('data-active-col'),
    ).toBe(String(stBoard1.wordLength - 1));

    // Re-enter final letter -> onSolved MUST re-fire fresh (count === 2)!
    tapKey(stBoard1.topWord[stBoard1.wordLength - 1]);
    expect(stStub.onSolved).toHaveBeenCalledTimes(2);

    // Undo all 4 letters and enter the swapped twin word (bottomWord on top -> topWord on bottom!)
    for (let i = 0; i < stBoard1.wordLength; i++) {
      act(() => {
        stStub.getHandle()?.undo();
      });
    }
    for (const ch of stBoard1.bottomWord) tapKey(ch);
    expect(stStub.onSolved).toHaveBeenCalledTimes(3);

    // B. Bit-Cascade #1 (delayed wave settle): Solve -> Undo -> Re-plant -> re-fires onSolved after 280ms glow!
    vi.useFakeTimers();
    const bcBoard1 = (bitCascadePack.boards as unknown as BitCascadeBoard[])[0];
    const bcStub = createStubPageProps<never>('bit-cascade', 'o03-bit-cascade');
    act(() => {
      root?.render(<BitCascadeBookView key="bc-resolve" {...bcStub.props} />);
    });
    let sim = createInitialBitCascadeState(bcBoard1);
    for (const [r, c] of bcBoard1.solutionSeeds) {
      sim = toggleBitCascadeSeed(sim, bcBoard1, r, c).state;
      act(() => {
        (container.querySelector(`[data-bit-cell="${r}:${c}"]`) as HTMLButtonElement | null)?.click();
      });
    }
    const waveDelay =
      evaluateBitCascade(sim, bcBoard1).waveCount * BIT_CASCADE_WAVE_STEP_MS +
      BIT_CASCADE_POST_WAVE_GLOW_MS;
    act(() => {
      vi.advanceTimersByTime(waveDelay);
    });
    expect(bcStub.onSolved).toHaveBeenCalledTimes(1);

    // Undo last seed, re-plant it, and verify onSolved fires fresh after full wave + 280ms glow!
    act(() => {
      bcStub.getHandle()?.undo();
    });
    const lastSeed = bcBoard1.solutionSeeds[bcBoard1.solutionSeeds.length - 1];
    act(() => {
      (
        container.querySelector(
          `[data-bit-cell="${lastSeed[0]}:${lastSeed[1]}"]`,
        ) as HTMLButtonElement | null
      )?.click();
    });
    expect(bcStub.onSolved).toHaveBeenCalledTimes(1);
    act(() => {
      vi.advanceTimersByTime(waveDelay);
    });
    expect(bcStub.onSolved).toHaveBeenCalledTimes(2);
    vi.useRealTimers();

    // C. Leap-Spell: Solve #1 -> Undo -> Re-solve (2x) + DEF-S7-12A Next CTA skips already-solved #2 straight to #3!
    const lsBoards = leapSpellPack.boards as unknown as LeapSpellBoard[];
    markBoardIdSolved('o01-leap-spell', lsBoards[1].id);
    const lsStub = createStubPageProps<never>('leap-spell', 'o01-leap-spell');
    act(() => {
      root?.render(<LeapSpellBookView key="ls-resolve-next" {...lsStub.props} />);
    });
    const playLeapJump = (j: { from: [number, number]; to: [number, number] }) => {
      act(() => {
        (
          container.querySelector(
            `[data-leap-cell="${j.from[0]}:${j.from[1]}"]`,
          ) as HTMLButtonElement | null
        )?.click();
      });
      act(() => {
        (
          container.querySelector(
            `[data-leap-cell="${j.to[0]}:${j.to[1]}"]`,
          ) as HTMLButtonElement | null
        )?.click();
      });
    };
    for (const j of lsBoards[0].solutionJumps) playLeapJump(j);
    expect(lsStub.onSolved).toHaveBeenCalledTimes(1);

    // Undo final leap -> re-execute -> re-fires onSolved!
    act(() => {
      lsStub.getHandle()?.undo();
    });
    playLeapJump(lsBoards[0].solutionJumps[lsBoards[0].solutionJumps.length - 1]);
    expect(lsStub.onSolved).toHaveBeenCalledTimes(2);

    // Because Board #2 is already solved, summary.nextIndex MUST be 2 (Board #3) & Next CTA MUST read "#3"!
    expect(getBoardPoolSummary('o01-leap-spell')?.nextIndex).toBe(2);
    const nextBtn = container.querySelector(
      '[data-next-puzzle-btn="true"]',
    ) as HTMLButtonElement | null;
    expect(nextBtn?.textContent).toContain('Next Leap-Spell (#3)');
    act(() => {
      nextBtn?.click();
    });
    expect(
      container.querySelector('[data-original-book-page="leap-spell"]')?.getAttribute('data-board-number'),
    ).toBe('3');
    expect(
      container.querySelector('[data-original-book-page="leap-spell"]')?.getAttribute('data-board-id'),
    ).toBe(lsBoards[2].id);
    expect(lsStub.onSolved).toHaveBeenCalledTimes(2);

    // Bridge requestJumpToBoard(#1 -> #3) lands cleanly with zero false-solve!
    act(() => {
      requestJumpToBoard('o01-leap-spell', 0);
    });
    expect(
      container.querySelector('[data-original-book-page="leap-spell"]')?.getAttribute('data-board-number'),
    ).toBe('1');
    act(() => {
      requestJumpToBoard('o01-leap-spell', 2);
    });
    expect(
      container.querySelector('[data-original-book-page="leap-spell"]')?.getAttribute('data-board-number'),
    ).toBe('3');
    expect(lsStub.onSolved).toHaveBeenCalledTimes(2);
  });
});
