// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { KeyboardInputChannel, PuzzleEngineHandle, SpotDiffData } from '../../src/contracts';
import { SpotDiffView } from '../../src/puzzles/spot-the-difference/SpotDiffView';
import {
  clampTwinCamera,
  computeSpotDiffProgress,
  computeTwinPlateGeometry,
  createInitialSpotDiffState,
  evaluateSpotDiffTap,
  isSpotDiffSolved,
  redoSpotDiff,
  requestSpotDiffHint,
  undoSpotDiff,
} from '../../src/puzzles/spot-the-difference/engine';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const NOOP_CHANNEL: KeyboardInputChannel = {
  subscribe: () => () => undefined,
  emit: () => undefined,
};

const SAMPLE_SPOT_DIFF: SpotDiffData = {
  id: 'test-spot-diff',
  kind: 'spot-the-difference',
  title: 'Greenhouse Tea Table',
  prompt: 'Compare both plates and tap all 2 differences.',
  imageAUrl: './assets/art/diff-a.png',
  imageBUrl: './assets/art/diff-b.png',
  imageWidth: 1000,
  imageHeight: 750,
  targets: [
    {
      id: 'd1',
      x: 0.25,
      y: 0.4,
      radius: 0.02, // Expands to >= 44px screen Ø
      label: 'Missing Sugar Spoon',
      caption: 'The silver spoon vanished from Plate B.',
    },
    {
      id: 'd2',
      x: 0.78,
      y: 0.65,
      radius: 0.05,
      label: 'Blue Teacup Stripe',
      caption: 'The gold band turned cobalt blue.',
    },
  ],
};

describe('Spot the Difference Engine (Lockstep Twin Camera & Anti-Mash)', () => {
  it('clamps twin-camera zoom and center cleanly and computes matching plate geometry', () => {
    const cam = clampTwinCamera({ scale: 5.0, centerNx: -0.4, centerNy: 1.8 }, 3.2);
    expect(cam.scale).toBe(3.2);
    expect(cam.centerNx).toBeGreaterThan(0);
    expect(cam.centerNy).toBeLessThan(1);

    const g1 = computeTwinPlateGeometry(360, 240, 1000, 750, cam);
    const g2 = computeTwinPlateGeometry(360, 240, 1000, 750, cam);
    expect(g1).toEqual(g2);
    expect(g1.contentCssWidth).toBeCloseTo(g1.fitWidth * 3.2, 2);
  });

  it('enforces forgiving >= 44px hit radius, anti-mashing grace, hints, and solve completion', () => {
    let s = createInitialSpotDiffState();

    // Misses 1 & 2 free, 3 warning, 4 -> 1.8s cooldown
    s = evaluateSpotDiffTap(s, SAMPLE_SPOT_DIFF, 0.5, 0.5, 360, 270, 1000).state;
    s = evaluateSpotDiffTap(s, SAMPLE_SPOT_DIFF, 0.5, 0.5, 360, 270, 1300).state;
    const warn = evaluateSpotDiffTap(s, SAMPLE_SPOT_DIFF, 0.5, 0.5, 360, 270, 1600);
    expect(warn.outcome.kind).toBe('miss-warning');
    const cool = evaluateSpotDiffTap(warn.state, SAMPLE_SPOT_DIFF, 0.5, 0.5, 360, 270, 1900);
    expect(cool.outcome.kind).toBe('miss-cooldown');
    expect(evaluateSpotDiffTap(cool.state, SAMPLE_SPOT_DIFF, 0.25, 0.4, 360, 270, 2400).outcome.kind).toBe('cooldown');

    // After cooldown expires, forgiving hit 18px away from tiny target d1 succeeds!
    const hit1 = evaluateSpotDiffTap(cool.state, SAMPLE_SPOT_DIFF, 0.25 + 18 / 360, 0.4, 360, 270, 4000);
    expect(hit1.outcome.kind).toBe('found');
    s = hit1.state;

    // Hint points to remaining unfound difference d2
    const h = requestSpotDiffHint(s, SAMPLE_SPOT_DIFF);
    expect(h.target?.id).toBe('d2');
    s = h.state;

    // Already-found tap incurs zero miss
    expect(evaluateSpotDiffTap(s, SAMPLE_SPOT_DIFF, 0.25, 0.4, 360, 270, 4400).outcome.kind).toBe('already-found');

    // Finding d2 solves the puzzle
    const hit2 = evaluateSpotDiffTap(s, SAMPLE_SPOT_DIFF, 0.78, 0.65, 360, 270, 4800);
    expect(hit2.outcome.kind).toBe('found');
    if (hit2.outcome.kind === 'found') {
      expect(hit2.outcome.isNowSolved).toBe(true);
    }
    expect(isSpotDiffSolved(hit2.state, SAMPLE_SPOT_DIFF)).toBe(true);
    expect(computeSpotDiffProgress(hit2.state, SAMPLE_SPOT_DIFF)).toEqual({
      found: 2,
      total: 2,
      percent: 100,
    });

    // Post-solve Undo & Redo step cleanly backward and forward
    const undone = undoSpotDiff(hit2.state);
    expect(undone.foundIds).toEqual(['d1']);
    expect(undone.redoIds).toEqual(['d2']);
    expect(isSpotDiffSolved(undone, SAMPLE_SPOT_DIFF)).toBe(false);
    const redone = redoSpotDiff(undone);
    expect(redone.foundIds).toEqual(['d1', 'd2']);
    expect(redone.redoIds).toEqual([]);
    expect(isSpotDiffSolved(redone, SAMPLE_SPOT_DIFF)).toBe(true);
  });
});

describe('SpotDiffView AAA Observatory Twin-Plate UI & Interactions', () => {
  let container: HTMLDivElement;
  let root: Root;

  const OBSERVATORY_PUZZLE: SpotDiffData = {
    id: 'p13-spot-diff-observatory',
    kind: 'spot-the-difference',
    title: "The Watchmaker's Observatory Desk",
    prompt: 'Compare Plate A and Plate B to spot all 2 subtle desk tweaks.',
    imageAUrl: './assets/art/p13-a.webp',
    imageBUrl: './assets/art/p13-b.webp',
    imageWidth: 1600,
    imageHeight: 1200,
    targets: [
      {
        id: 'obs-clock-hands',
        x: 0.25,
        y: 0.35,
        radius: 0.06,
        label: 'Clock Hands',
        caption: 'Fallback caption.',
      },
      {
        id: 'obs-brass-owl',
        x: 0.72,
        y: 0.68,
        radius: 0.06,
        label: 'Brass Owl',
        caption: 'Fallback owl caption.',
      },
    ],
  };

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

  it('renders sculpted Plate A/B frames, lockstep zoom, dual-plate golden-emerald rings, Observatory wit, Hint auto-pan >=1.8x, and Undo/Redo', () => {
    const onStateChange = vi.fn();
    const onContextStripChange = vi.fn();
    const onCapabilitiesChange = vi.fn();
    const onPlayFoley = vi.fn();
    const onSolved = vi.fn();
    let handle: PuzzleEngineHandle | null = null;

    const initialFound = {
      ...createInitialSpotDiffState(),
      foundIds: ['obs-clock-hands'],
      lastFoundId: 'obs-clock-hands',
    };

    act(() => {
      root.render(
        React.createElement(SpotDiffView, {
          puzzle: OBSERVATORY_PUZZLE,
          savedState: initialFound,
          solved: false,
          viewportMode: 'portrait',
          keyboardChannel: NOOP_CHANNEL,
          onStateChange,
          onKeyboardSpecChange: vi.fn(),
          onCapabilitiesChange,
          onContextStripChange,
          onPlayFoley,
          onSolved,
          registerHandle: (h) => {
            handle = h;
          },
        }),
      );
    });

    // 1. Both sculpted Plate A & Plate B frames present with hairline brass headers strictly outside plates
    expect(container.querySelector('[data-plate-frame="A"]')?.textContent).toContain('Plate A');
    expect(container.querySelector('[data-plate-frame="B"]')?.textContent).toContain('Plate B');
    // [P13-LAYOUT-01]: Portrait top-right dogear clearance (36px) on Plate A header; 6px on Plate B
    expect(container.querySelector<HTMLElement>('[data-plate-header="A"]')?.style.paddingRight).toBe('36px');
    expect(container.querySelector<HTMLElement>('[data-plate-header="B"]')?.style.paddingRight).toBe('6px');
    expect(container.querySelectorAll('[data-aspect-fitted]')).toHaveLength(2);

    // 2. Simultaneous dual-plate golden-emerald circles for found target (1 on Plate A + 1 on Plate B = 2!)
    expect(container.querySelectorAll('[data-diff-ring="obs-clock-hands"]')).toHaveLength(2);

    // 3. New Yorker Observatory punchline wired into contextStrip
    const lastStrip = onContextStripChange.mock.calls[onContextStripChange.mock.calls.length - 1]?.[0];
    expect(lastStrip.label).toBe('SHIFTED DIAL HANDS');
    expect(lastStrip.text).toContain('Three hours and thirty minutes lost');

    // 4. Lockstep Zoom In button updates BOTH plates in sync
    const zoomInBtn = container.querySelector<HTMLButtonElement>('button[aria-label="Zoom in"]');
    expect(zoomInBtn).not.toBeNull();
    act(() => {
      zoomInBtn!.click();
    });
    const plateWrappers = Array.from(container.querySelectorAll<HTMLDivElement>('[data-plate] > div'));
    expect(plateWrappers).toHaveLength(2);
    expect(plateWrappers[0].style.transform).toContain('scale(1.55)');
    expect(plateWrappers[1].style.transform).toBe(plateWrappers[0].style.transform);

    // 5. Hint auto-pans BOTH plates smoothly to >= 1.8x centered on remaining unfound target
    act(() => {
      handle!.requestHint();
    });
    const afterHintWrappers = Array.from(container.querySelectorAll<HTMLDivElement>('[data-plate] > div'));
    expect(afterHintWrappers[0].style.transform).toContain('scale(1.85)');
    expect(afterHintWrappers[1].style.transform).toBe(afterHintWrappers[0].style.transform);

    // 6. Undo & Redo work cleanly via Shell handle
    act(() => {
      handle!.undo();
    });
    expect(container.querySelectorAll('[data-diff-ring="obs-clock-hands"]')).toHaveLength(0);
    act(() => {
      handle!.redo();
    });
    expect(container.querySelectorAll('[data-diff-ring="obs-clock-hands"]')).toHaveLength(2);
    expect(onPlayFoley).toHaveBeenCalledWith('dot_snap');
  });

  it('locks Round 9 fixes: zero duplicate Play Again button, live center zoom readout, unclipped Desktop plates, and Play Again Hint unlock', () => {
    const onCapabilitiesChange = vi.fn();
    let handle: PuzzleEngineHandle | null = null;
    const solvedState = {
      ...createInitialSpotDiffState(),
      foundIds: ['obs-clock-hands', 'obs-brass-owl'],
      lastFoundId: 'obs-brass-owl',
    };

    act(() => {
      root.render(
        React.createElement(SpotDiffView, {
          puzzle: OBSERVATORY_PUZZLE,
          savedState: solvedState,
          solved: true,
          viewportMode: 'desktop',
          keyboardChannel: NOOP_CHANNEL,
          onStateChange: vi.fn(),
          onKeyboardSpecChange: vi.fn(),
          onCapabilitiesChange,
          onContextStripChange: vi.fn(),
          onPlayFoley: vi.fn(),
          onSolved: vi.fn(),
          registerHandle: (h) => {
            handle = h;
          },
        }),
      );
    });

    // [P0-VETO4-P13-COLLISION]: No duplicate Play Again button in the bottom zoom bar
    const buttons = Array.from(container.querySelectorAll('button'));
    expect(buttons.some((b) => /play again/i.test(b.textContent ?? ''))).toBe(false);

    // [P1-MAJOR-P13-DESKTOP]: Desktop twin-plate container overrides CSS 332px max-height clamp
    const twinEl = container.querySelector<HTMLElement>('.fb-spot-diff-twin');
    expect(twinEl).not.toBeNull();
    expect(twinEl!.style.maxHeight).toBe('none');
    expect(twinEl!.style.height).toBe('100%');

    // [P1-MAJOR-ZOOM-STALE]: Center zoom indicator reflects live scale and resets to 1.0x when tapped
    const liveZoomBtn = container.querySelector<HTMLButtonElement>('button[data-live-zoom]');
    const zoomInBtn = container.querySelector<HTMLButtonElement>('button[aria-label="Zoom in"]');
    expect(liveZoomBtn?.textContent).toBe('1.0×');
    expect(liveZoomBtn?.disabled).toBe(true);

    act(() => {
      zoomInBtn!.click();
    });
    expect(liveZoomBtn?.textContent).toBe('1.6×');
    expect(liveZoomBtn?.disabled).toBe(false);

    act(() => {
      liveZoomBtn!.click();
    });
    expect(liveZoomBtn?.textContent).toBe('1.0×');
    expect(liveZoomBtn?.disabled).toBe(true);

    // Play Again (handle.reset()) unlocks canHint: true immediately even if solved prop hasn't flipped yet
    expect(onCapabilitiesChange.mock.calls.at(-1)?.[0]?.canHint).toBe(false);
    act(() => {
      handle!.reset();
    });
    expect(onCapabilitiesChange.mock.calls.at(-1)?.[0]?.canHint).toBe(true);
  });

  it('[P0-BLOCKER-V1P13-RELOAD] never leaks externalSolved when live foundIds < total, and cleanly emits progressPercent: 0 with empty foundIds on handle.reset() and savedState->null', () => {
    const onStateChange = vi.fn();
    const onCapabilitiesChange = vi.fn();
    const onSolved = vi.fn();
    let handle: PuzzleEngineHandle | null = null;

    // Simulate reload after Play Again -> spot 1 difference, even if stale externalSolved=true was passed!
    const partialState = {
      ...createInitialSpotDiffState(),
      foundIds: ['obs-clock-hands'],
      lastFoundId: 'obs-clock-hands',
    };

    const renderView = (saved: typeof partialState | null, externalSolved: boolean, mountKey = 'pathA') => {
      act(() => {
        root.render(
          React.createElement(SpotDiffView, {
            key: mountKey,
            puzzle: OBSERVATORY_PUZZLE,
            savedState: saved,
            solved: externalSolved,
            viewportMode: 'portrait',
            keyboardChannel: NOOP_CHANNEL,
            onStateChange,
            onKeyboardSpecChange: vi.fn(),
            onCapabilitiesChange,
            onContextStripChange: vi.fn(),
            onPlayFoley: vi.fn(),
            onSolved,
            registerHandle: (h) => {
              handle = h;
            },
          }),
        );
      });
    };

    renderView(partialState, true);

    // Must NOT treat partial 1/2 state as solved!
    expect(onCapabilitiesChange.mock.calls.at(-1)?.[0]?.canHint).toBe(true);
    expect(container.textContent).toContain('1 / 2 Spotted');
    expect(container.textContent).not.toContain('2 / 2 Spotted');

    // handle.reset() emits progressPercent: 0 with empty foundIds
    act(() => handle!.reset());
    const [resetState, resetPct] = onStateChange.mock.calls.at(-1)!;
    expect(resetPct).toBe(0);
    expect(resetState.foundIds).toEqual([]);
    expect(container.querySelectorAll('[data-diff-ring]')).toHaveLength(0);

    // savedState: solved -> null while solved={true} also resets and emits progressPercent: 0 with empty foundIds
    const solvedState = {
      ...createInitialSpotDiffState(),
      foundIds: ['obs-clock-hands', 'obs-brass-owl'],
      lastFoundId: 'obs-brass-owl',
    };
    renderView(solvedState, true, 'pathB');
    expect(onCapabilitiesChange.mock.calls.at(-1)?.[0]?.canHint).toBe(false);

    renderView(null, true, 'pathB');
    const [nullResetState, nullResetPct] = onStateChange.mock.calls.at(-1)!;
    expect(nullResetPct).toBe(0);
    expect(nullResetState.foundIds).toEqual([]);
    expect(onCapabilitiesChange.mock.calls.at(-1)?.[0]?.canHint).toBe(true);
    expect(container.querySelectorAll('[data-diff-ring]')).toHaveLength(0);
  });
});
