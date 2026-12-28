// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { KeyboardInputChannel, PuzzleEngineHandle, WhatsWrongData } from '../../src/contracts';
import { WhatsWrongView } from '../../src/puzzles/whats-wrong/WhatsWrongView';
import {
  buildHandDrawnCirclePath,
  clampOverlayCircle,
  computeWhatsWrongProgress,
  createInitialWhatsWrongState,
  evaluateWhatsWrongTap,
  isWhatsWrongSolved,
  requestWhatsWrongHint,
  WHATS_WRONG_ANTI_MASH,
} from '../../src/puzzles/whats-wrong/engine';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const NOOP_CHANNEL: KeyboardInputChannel = {
  subscribe: () => () => undefined,
  emit: () => undefined,
};

const SAMPLE_SCENE: WhatsWrongData = {
  id: 'test-whats-wrong',
  kind: 'whats-wrong',
  title: 'Sunday Brunch Gone Sideways',
  prompt: 'Spot 2 impossible absurdities in the kitchen.',
  imageUrl: './assets/art/test.png',
  imageWidth: 1000,
  imageHeight: 1000,
  targets: [
    {
      id: 'toaster-ice',
      x: 0.25,
      y: 0.3,
      radius: 0.02, // Tiny 7.2px on a 360px phone -> MUST expand to >= 22px radius (44px Ø)!
      label: 'Icy Toaster',
      caption: 'Toasting ice cubes on dark-crust setting.',
    },
    {
      id: 'upside-clock',
      x: 0.78,
      y: 0.72,
      radius: 0.05,
      label: 'Backward Clock',
      caption: 'A clock running strictly counterclockwise since 1994.',
    },
  ],
};

describe("What's Wrong With This Picture Engine", () => {
  it('enforces >= 44px minimum screen-space forgiving hit radius on tight mobile viewports', () => {
    const s0 = createInitialWhatsWrongState();
    // On a 360x360 rendered stage, target radius 0.02 = 7.2px, but forgiving radius = 22px.
    // Tap 18px to the right of (0.25, 0.30) -> dx = 18/360 = 0.05 -> should STILL HIT!
    const res = evaluateWhatsWrongTap(s0, SAMPLE_SCENE, 0.25 + 18 / 360, 0.3, 360, 360, 1000);
    expect(res.outcome.kind).toBe('found');
    if (res.outcome.kind === 'found') {
      expect(res.outcome.target.id).toBe('toaster-ice');
      expect(res.outcome.isNowSolved).toBe(false);
    }
    expect(computeWhatsWrongProgress(res.state, SAMPLE_SCENE)).toEqual({
      found: 1,
      total: 2,
      percent: 50,
    });
  });

  it('never penalizes tapping an already-found circle and re-surfaces its caption', () => {
    const s0 = createInitialWhatsWrongState();
    const hit = evaluateWhatsWrongTap(s0, SAMPLE_SCENE, 0.25, 0.3, 360, 360, 1000);
    const repeat = evaluateWhatsWrongTap(hit.state, SAMPLE_SCENE, 0.25, 0.3, 360, 360, 1200);
    expect(repeat.outcome.kind).toBe('already-found');
    expect(repeat.state.missTimestampsMs).toHaveLength(0);
  });

  it('applies sliding-window anti-mashing grace (misses 1-2 free, 3 warning, 4 -> 1.8s cooldown)', () => {
    let s = createInitialWhatsWrongState();
    // Miss 1 -> grace
    let r = evaluateWhatsWrongTap(s, SAMPLE_SCENE, 0.5, 0.5, 400, 400, 1000);
    expect(r.outcome.kind).toBe('miss-grace');
    s = r.state;

    // Miss 2 -> grace
    r = evaluateWhatsWrongTap(s, SAMPLE_SCENE, 0.5, 0.5, 400, 400, 1400);
    expect(r.outcome.kind).toBe('miss-grace');
    s = r.state;

    // Miss 3 -> warning
    r = evaluateWhatsWrongTap(s, SAMPLE_SCENE, 0.5, 0.5, 400, 400, 1800);
    expect(r.outcome.kind).toBe('miss-warning');
    s = r.state;

    // Miss 4 within 3.5s -> triggers 1.8s cooldown
    r = evaluateWhatsWrongTap(s, SAMPLE_SCENE, 0.5, 0.5, 400, 400, 2200);
    expect(r.outcome.kind).toBe('miss-cooldown');
    if (r.outcome.kind === 'miss-cooldown') {
      expect(r.outcome.cooldownMs).toBe(WHATS_WRONG_ANTI_MASH.cooldownDurationMs);
    }
    s = r.state;

    // Tap during cooldown (even on valid target!) is throttled cleanly
    r = evaluateWhatsWrongTap(s, SAMPLE_SCENE, 0.78, 0.72, 400, 400, 2600);
    expect(r.outcome.kind).toBe('cooldown');

    // Once 1800ms elapses, tapping the target succeeds immediately
    r = evaluateWhatsWrongTap(s, SAMPLE_SCENE, 0.78, 0.72, 400, 400, 4100);
    expect(r.outcome.kind).toBe('found');
    expect(r.state.missTimestampsMs).toHaveLength(0);
  });

  it('provides hints for unfound targets, solves cleanly, and builds deterministic circle paths', () => {
    let s = createInitialWhatsWrongState();
    const h = requestWhatsWrongHint(s, SAMPLE_SCENE);
    expect(h.target?.id).toBe('toaster-ice');
    expect(h.state.hintsUsed).toBe(1);
    s = h.state;

    s = evaluateWhatsWrongTap(s, SAMPLE_SCENE, 0.25, 0.3, 400, 400, 5000).state;
    const finalRes = evaluateWhatsWrongTap(s, SAMPLE_SCENE, 0.78, 0.72, 400, 400, 5600);
    expect(finalRes.outcome.kind).toBe('found');
    if (finalRes.outcome.kind === 'found') {
      expect(finalRes.outcome.isNowSolved).toBe(true);
    }
    expect(isWhatsWrongSolved(finalRes.state, SAMPLE_SCENE)).toBe(true);

    const p1 = buildHandDrawnCirclePath(250, 300, 60, 'toaster-ice');
    const p2 = buildHandDrawnCirclePath(250, 300, 60, 'toaster-ice');
    expect(p1).toBe(p2);
    expect(p1.startsWith('M ')).toBe(true);
  });

  it('locks EXT-06: clamps near-edge found & hint overlay circles strictly inside [0.02..0.98] frame bounds', () => {
    const vbW = 864;
    const vbH = 1152;
    // Near right edge (0.94, 0.05) with oversized hint radius 180px -> MUST stay strictly inside [0.02..0.98]!
    const edge = clampOverlayCircle(0.94, 0.05, 180, vbW, vbH);
    expect(edge.cx - edge.r).toBeGreaterThanOrEqual(vbW * 0.02 - 0.01);
    expect(edge.cx + edge.r).toBeLessThanOrEqual(vbW * 0.98 + 0.01);
    expect(edge.cy - edge.r).toBeGreaterThanOrEqual(vbH * 0.02 - 0.01);
    expect(edge.cy + edge.r).toBeLessThanOrEqual(vbH * 0.98 + 0.01);
  });
});

describe("WhatsWrongView Round 9 Regression Locks ([P0-BLOCKER-P02-HINTLOCK] & [P1-MAJOR-P02-HINTOFFSET])", () => {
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

  it('restores canHint: true immediately after Play Again (handle.reset() and savedState: null)', () => {
    const onCapabilitiesChange = vi.fn();
    let handle: PuzzleEngineHandle | null = null;
    const solvedState = {
      ...createInitialWhatsWrongState(),
      foundIds: ['toaster-ice', 'upside-clock'],
      lastFoundId: 'upside-clock',
    };

    const renderView = (savedState: typeof solvedState | null, solved: boolean, key = 'p02-run-1') => {
      act(() => {
        root.render(
          React.createElement(WhatsWrongView, {
            key,
            puzzle: SAMPLE_SCENE,
            savedState,
            solved,
            viewportMode: 'portrait',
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
    };

    // 1. Mount already solved -> canHint should be false
    renderView(solvedState, true, 'p02-run-1');
    const initialCaps = onCapabilitiesChange.mock.calls.at(-1)?.[0];
    expect(initialCaps?.canHint).toBe(false);

    // 2. Shell calls Play Again (handle.reset()) -> canHint immediately flips back to true even while solved prop is true!
    act(() => {
      handle!.reset();
    });
    const afterResetCaps = onCapabilitiesChange.mock.calls.at(-1)?.[0];
    expect(afterResetCaps?.canHint).toBe(true);

    // 3. Fresh mount with solvedState -> canHint false, then Shell clears savedState to null on SAME mount -> canHint flips back to true!
    renderView(solvedState, true, 'p02-run-2');
    expect(onCapabilitiesChange.mock.calls.at(-1)?.[0]?.canHint).toBe(false);
    renderView(null, false, 'p02-run-2');
    expect(onCapabilitiesChange.mock.calls.at(-1)?.[0]?.canHint).toBe(true);

    // 4. Requesting a Hint now succeeds cleanly and triggers hint_rustle
    const onPlayFoley = vi.fn();
    act(() => {
      root.render(
        React.createElement(WhatsWrongView, {
          key: 'p02-run-2',
          puzzle: SAMPLE_SCENE,
          savedState: null,
          solved: false,
          viewportMode: 'portrait',
          keyboardChannel: NOOP_CHANNEL,
          onStateChange: vi.fn(),
          onKeyboardSpecChange: vi.fn(),
          onCapabilitiesChange,
          onContextStripChange: vi.fn(),
          onPlayFoley,
          onSolved: vi.fn(),
          registerHandle: (h) => {
            handle = h;
          },
        }),
      );
    });
    act(() => {
      handle!.requestHint();
    });
    expect(onPlayFoley).toHaveBeenCalledWith('hint_rustle');
  });
});
