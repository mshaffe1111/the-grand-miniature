// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import type { KeyboardInputChannel, PuzzleEngineHandle } from '../../src/contracts';
import { LetterWheelView } from '../../src/puzzles/letter-wheel/LetterWheelView';
import {
  appendLetterWheelChar,
  applyLetterWheelHint,
  createInitialLetterWheelState,
  evaluateLetterWheelProgress,
  getLetterWheelSeedData,
  isLetterWheelPangram,
  LETTER_WHEEL_STAMP_SCORE_CAP,
  scoreLetterWheelWord,
  shuffleLetterWheelOuter,
  submitLetterWheelWord,
  type LetterWheelData,
} from '../../src/puzzles/letter-wheel/engine';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const NOOP_CHANNEL: KeyboardInputChannel = {
  subscribe: () => () => undefined,
  emit: () => undefined,
};

const COMPACT_TEST_WHEEL: LetterWheelData = {
  id: 'test-letter-wheel',
  kind: 'letter-wheel',
  title: 'Pocket Astrolabe',
  hives: [
    {
      id: 'lw-test-1',
      title: 'Rainbow Hive',
      center: 'B',
      outer: ['A', 'I', 'N', 'O', 'R', 'W'],
      featuredPangrams: ['RAINBOW'],
      validWords: ['BARN', 'BOAR', 'BRAIN', 'BROWN', 'RAINBOW'],
    },
  ],
};

describe('Volume 2 Game: Letter Wheel / Beehive', () => {
  it('verifies all 17 official hives (Vol 2 + replay bank + newer-games packs 1 & 2) have valid letter constraints and real 7-letter Pangrams', () => {
    const data = getLetterWheelSeedData();
    expect(data.hives).toHaveLength(17);

    for (const hive of data.hives) {
      expect(hive.center).toHaveLength(1);
      expect(hive.outer).toHaveLength(6);
      expect(hive.validWords.length).toBeGreaterThanOrEqual(20);
      const allowed = new Set([hive.center, ...hive.outer]);

      for (const word of hive.validWords) {
        expect(word.length).toBeGreaterThanOrEqual(4);
        expect(word).toContain(hive.center);
        for (const ch of word) {
          expect(allowed.has(ch)).toBe(true);
        }
      }

      expect(hive.featuredPangrams.length).toBeGreaterThanOrEqual(1);
      for (const pan of hive.featuredPangrams) {
        expect(hive.validWords).toContain(pan);
        expect(isLetterWheelPangram(pan, hive)).toBe(true);
        expect(scoreLetterWheelWord(pan, hive)).toBe(pan.length + 7);
      }
    }
  });

  it('enforces center-letter requirement, >=4 length, duplicate rejection, Pangram bonus, 4-tier ranks, Shuffle, and non-spoiler Hint', () => {
    let s = createInitialLetterWheelState(COMPACT_TEST_WHEEL, 0);

    // Too short (< 4)
    for (const ch of 'BAR') s = appendLetterWheelChar(s, COMPACT_TEST_WHEEL, ch);
    const shortRes = submitLetterWheelWord(s, COMPACT_TEST_WHEEL);
    expect(shortRes.outcome.kind).toBe('too-short');
    s = shortRes.state;

    // Missing center letter 'B' ("RAIN")
    for (const ch of 'RAIN') s = appendLetterWheelChar(s, COMPACT_TEST_WHEEL, ch);
    const noCenter = submitLetterWheelWord(s, COMPACT_TEST_WHEEL);
    expect(noCenter.outcome.kind).toBe('missing-center');
    s = noCenter.state;

    // Valid 4-letter word ("BARN" = 1 pt)
    for (const ch of 'BARN') s = appendLetterWheelChar(s, COMPACT_TEST_WHEEL, ch);
    const barnRes = submitLetterWheelWord(s, COMPACT_TEST_WHEEL);
    expect(barnRes.outcome).toEqual({
      kind: 'accepted',
      word: 'BARN',
      points: 1,
      isPangram: false,
      reachedMasterRank: false,
    });
    s = barnRes.state;

    // Duplicate word rejected cleanly
    for (const ch of 'BARN') s = appendLetterWheelChar(s, COMPACT_TEST_WHEEL, ch);
    const dupRes = submitLetterWheelWord(s, COMPACT_TEST_WHEEL);
    expect(dupRes.outcome.kind).toBe('already-found');
    s = dupRes.state;

    // Non-spoiler Hint prioritizes unfound Pangram without revealing full word!
    const h = applyLetterWheelHint(s, COMPACT_TEST_WHEEL);
    expect(h.hintMessage).toContain('Pangram');
    expect(h.hintMessage).toContain('RA…');
    expect(h.hintMessage).not.toContain('RAINBOW');
    s = h.state;

    // Pangram ("RAINBOW" = 7 + 7 = 14 pts) + "BRAIN" (5 pts) reaches Watchmaker rank!
    for (const ch of 'RAINBOW') s = appendLetterWheelChar(s, COMPACT_TEST_WHEEL, ch);
    const panRes = submitLetterWheelWord(s, COMPACT_TEST_WHEEL);
    expect(panRes.outcome.kind).toBe('accepted');
    if (panRes.outcome.kind === 'accepted') {
      expect(panRes.outcome.isPangram).toBe(true);
      expect(panRes.outcome.points).toBe(14);
    }
    s = panRes.state;

    for (const ch of 'BRAIN') s = appendLetterWheelChar(s, COMPACT_TEST_WHEEL, ch);
    const brainRes = submitLetterWheelWord(s, COMPACT_TEST_WHEEL);
    expect(brainRes.outcome.kind).toBe('accepted');
    const prog = evaluateLetterWheelProgress(brainRes.state, COMPACT_TEST_WHEEL);
    expect(prog.isMastered).toBe(true);
    expect(prog.rank.label).toBe('Watchmaker');

    // Shuffle visibly reorders outer petals
    const shuffled = shuffleLetterWheelOuter(brainRes.state, () => 0.42);
    expect(shuffled.outerOrder).not.toEqual(brainRes.state.outerOrder);
    expect([...shuffled.outerOrder].sort()).toEqual([...brainRes.state.outerOrder].sort());
  });

  it('LetterWheelView renders walnut-brass hexagonal wheel, zero <input>, Pangram chime, rank progression, and Shuffle', () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);
    const onKeyboardSpecChange = vi.fn();
    const onPlayFoley = vi.fn();
    const onSolved = vi.fn();
    let handle: PuzzleEngineHandle | null = null;

    act(() => {
      root.render(
        React.createElement(LetterWheelView, {
          puzzle: COMPACT_TEST_WHEEL,
          savedState: null,
          solved: false,
          viewportMode: 'portrait',
          keyboardChannel: NOOP_CHANNEL,
          onStateChange: vi.fn(),
          onKeyboardSpecChange,
          onCapabilitiesChange: vi.fn(),
          onContextStripChange: vi.fn(),
          onPlayFoley,
          onSolved,
          registerHandle: (h) => {
            handle = h;
          },
        }),
      );
    });

    expect(container.querySelector('[data-bezel="walnut-brass"]')).not.toBeNull();
    expect(container.querySelector('input')).toBeNull();
    expect(onKeyboardSpecChange).toHaveBeenCalledWith({ kind: 'none' });
    expect(container.querySelector('[data-wheel-center="B"]')).not.toBeNull();
    expect(container.querySelectorAll('[data-wheel-outer]')).toHaveLength(6);

    const clickLetter = (ch: string) => {
      const btn =
        container.querySelector<HTMLButtonElement>(`[data-wheel-center="${ch}"]`) ??
        container.querySelector<HTMLButtonElement>(`[data-wheel-outer="${ch}"]`);
      expect(btn).not.toBeNull();
      act(() => btn!.click());
    };
    const submitBtn = () => container.querySelector<HTMLButtonElement>('[data-wheel-submit="true"]')!;

    // Portrait renders crisp editorial "Found Words (0)" collector header strip below rank bar
    const foundHeader = container.querySelector('[data-wheel-found-header="true"]');
    expect(foundHeader).not.toBeNull();
    expect(foundHeader?.textContent).toContain('Found Words (0)');

    // Tap RAINBOW -> Pangram celebration + success_chime + Found Words (1)!
    for (const ch of 'RAINBOW') clickLetter(ch);
    act(() => submitBtn().click());
    expect(container.querySelector('[data-wheel-found-header="true"]')?.textContent).toContain('Found Words (1)');
    expect(container.querySelector('[data-pangram-chip="true"]')?.textContent).toContain('RAINBOW');
    expect(onPlayFoley).toHaveBeenCalledWith('success_chime');

    // Tap BRAIN + BROWN -> crosses Watchmaker rank & triggers onSolved!
    for (const ch of 'BRAIN') clickLetter(ch);
    act(() => submitBtn().click());
    for (const ch of 'BROWN') clickLetter(ch);
    act(() => submitBtn().click());

    expect(onSolved).toHaveBeenCalledTimes(1);
    expect(container.querySelector('[data-wheel-rank]')?.getAttribute('data-wheel-rank')).toBe('Watchmaker');

    // Shuffle button works cleanly
    const beforeOuter = Array.from(container.querySelectorAll('[data-wheel-outer]')).map((el) =>
      el.getAttribute('data-wheel-outer'),
    );
    act(() => container.querySelector<HTMLButtonElement>('[data-wheel-shuffle="true"]')!.click());
    const afterOuter = Array.from(container.querySelectorAll('[data-wheel-outer]')).map((el) =>
      el.getAttribute('data-wheel-outer'),
    );
    expect(afterOuter).not.toEqual(beforeOuter);

    // Non-spoiler Hint works cleanly via Shell handle
    act(() => handle!.requestHint());
    expect(container.querySelector('[data-wheel-toast="true"]')?.textContent).toContain('Hint:');

    act(() => root.unmount());
    container.remove();
  });

  it('LetterWheelView Landscape integrates rank/hive progress header into the right-hand panel and suppresses detached context strip', () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);
    const onContextStripChange = vi.fn();
    const vol2Data = getLetterWheelSeedData();

    act(() => {
      root.render(
        React.createElement(LetterWheelView, {
          puzzle: vol2Data,
          savedState: null,
          solved: false,
          viewportMode: 'landscape',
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

    try {
      // Detached Shell context strip MUST be suppressed in Landscape
      expect(onContextStripChange).toHaveBeenCalledWith(null);
      // Integrated rank/progress header lives cleanly inside the right-hand workbench panel
      // without duplicating the top Book Pack Pill (#1 of N) board index.
      const panel = container.querySelector('[data-wheel-workbench-panel="true"]');
      expect(panel).not.toBeNull();
      const header = panel?.querySelector('[data-wheel-landscape-header="true"]');
      expect(header).not.toBeNull();
      expect(header?.textContent).toContain('NOVICE');
      expect(header?.textContent).not.toContain(`#1/${vol2Data.hives.length}`);
      expect(panel?.querySelector('[data-wheel-found-header="true"]')?.textContent).toContain('Found Words (0)');
    } finally {
      act(() => root.unmount());
      container.remove();
    }
  });

  it('LetterWheelView Portrait-Tight mastered state compacts wheel while keeping >=44px tap targets, renders Next Hive, and avoids duplicate word-count tallies', () => {
    const vol2Data = getLetterWheelSeedData();
    const hive0 = vol2Data.hives[0];
    const masteredState = {
      hiveIndex: 0,
      outerOrder: [...hive0.outer],
      currentInput: '',
      foundWords: [...hive0.validWords].slice(0, 140),
      hintsUsed: 0,
      solvedNotified: true,
    };

    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    act(() => {
      root.render(
        React.createElement(LetterWheelView, {
          puzzle: vol2Data,
          savedState: masteredState,
          solved: true,
          viewportMode: 'portrait-tight',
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

    const centerBtn = container.querySelector<HTMLButtonElement>('[data-wheel-center]')!;
    expect(parseInt(centerBtn.style.width, 10)).toBeGreaterThanOrEqual(44);
    expect(parseInt(centerBtn.style.height, 10)).toBeGreaterThanOrEqual(44);
    expect(container.querySelector('[data-wheel-next="true"]')?.textContent).toContain('Next Hive (#2/');
    expect(container.querySelector('[data-wheel-rank]')?.textContent).toContain('pangrams');
    expect(container.querySelector('[data-wheel-found-header="true"]')?.textContent).toContain(
      `Found Words (${masteredState.foundWords.length})`,
    );

    act(() => root.unmount());
    container.remove();
  });

  it('[P1-MAJOR-V2P10-GRIND]: caps Page-Stamp & Next Hive unlock threshold to <= 90 pts across ALL 17 official hives (including 230+ word hives) while preserving optional prestige ranks', () => {
    const vol2Data = getLetterWheelSeedData();
    expect(vol2Data.hives).toHaveLength(17);

    // Every single official hive must be stampable within <= 100 pts (capped at 90 pts)
    for (let idx = 0; idx < vol2Data.hives.length; idx++) {
      const init = createInitialLetterWheelState(vol2Data, idx);
      const prog = evaluateLetterWheelProgress(init, vol2Data);
      expect(prog.masterScoreTarget).toBeLessThanOrEqual(LETTER_WHEEL_STAMP_SCORE_CAP);
      expect(prog.masterScoreTarget).toBeLessThanOrEqual(100);
      expect(prog.masterScoreTarget).toBeGreaterThanOrEqual(10);
    }

    // Build a synthetic 231-word hive (like Vol. 2 Hive #1/17) with maxScore > 1,500 pts
    const hugeWords = Array.from({ length: 231 }, (_, i) => {
      const base = ['G', 'A', 'D', 'E', 'I', 'N', 'R'];
      const suffix = [
        base[i % 7],
        base[Math.floor(i / 7) % 7],
        base[Math.floor(i / 49) % 7],
      ].join('');
      return `GARDEN${suffix}`;
    });
    const hugeHivePuzzle: LetterWheelData = {
      id: 'v2-p09-letter-wheel-huge',
      kind: 'letter-wheel',
      title: 'The Brass Astrolabe Wheel',
      ranks: [
        { id: 'apprentice', label: 'Apprentice', thresholdRatio: 0 },
        { id: 'cartographer', label: 'Cartographer', thresholdRatio: 0.12 },
        { id: 'clockmaster', label: 'Clockmaster', thresholdRatio: 0.3 },
        { id: 'grand-architect', label: 'Grand Architect', thresholdRatio: 0.5 },
      ],
      hives: [
        {
          id: 'lw-huge-1',
          title: 'Charts & Compass',
          center: 'G',
          outer: ['A', 'D', 'E', 'I', 'N', 'R'],
          featuredPangrams: ['GARDENING'],
          validWords: ['GARDENING', ...hugeWords],
        },
        vol2Data.hives[1],
      ],
    };

    const startProg = evaluateLetterWheelProgress(
      createInitialLetterWheelState(hugeHivePuzzle, 0),
      hugeHivePuzzle,
    );
    expect(startProg.maxScore).toBeGreaterThan(1500);
    expect(startProg.masterScoreTarget).toBe(90);
    expect(startProg.masterScoreTarget).toBeLessThanOrEqual(100);
    expect(startProg.pointsToNextRank).toBeLessThanOrEqual(30);

    // Finding ~10 words (~100 pts) crosses the 90-pt Stamp threshold and unlocks Next Hive!
    const stampedState = {
      ...createInitialLetterWheelState(hugeHivePuzzle, 0),
      foundWords: ['GARDENING', ...hugeWords.slice(0, 8)],
    };
    const stampedProg = evaluateLetterWheelProgress(stampedState, hugeHivePuzzle);
    expect(stampedProg.score).toBeGreaterThanOrEqual(90);
    expect(stampedProg.score).toBeLessThan(200);
    expect(stampedProg.isMastered).toBe(true);
    expect(stampedProg.percentToMaster).toBe(100);
    expect(stampedProg.rank.label).toBe('Grand Architect');
    expect(stampedProg.prestigeNextRank?.label).toBe('Grand Master');

    // Continuing past 200 pts awards optional Grand Master prestige rank while chasing Queen Bee
    const prestigeState = {
      ...createInitialLetterWheelState(hugeHivePuzzle, 0),
      foundWords: ['GARDENING', ...hugeWords.slice(0, 25)],
    };
    const prestigeProg = evaluateLetterWheelProgress(prestigeState, hugeHivePuzzle);
    expect(prestigeProg.isMastered).toBe(true);
    expect(prestigeProg.rank.label).toBe('Grand Master');
    expect(prestigeProg.prestigeNextRank?.label).toBe('Queen Bee');

    // Render LetterWheelView at ~96 pts on 232-word hive and confirm Next Hive (2/2) unlocks immediately!
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);
    act(() => {
      root.render(
        React.createElement(LetterWheelView, {
          puzzle: hugeHivePuzzle,
          savedState: stampedState,
          solved: true,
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
    const nextBtn = container.querySelector<HTMLButtonElement>('[data-wheel-next="true"]');
    expect(nextBtn).not.toBeNull();
    expect(nextBtn?.textContent).toContain('Next Hive (#2/');
    act(() => root.unmount());
    container.remove();
  });
});
