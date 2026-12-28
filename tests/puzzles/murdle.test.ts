// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import type { KeyboardInputChannel, MurdleData } from '../../src/contracts';
import { MurdleView } from '../../src/puzzles/murdle/MurdleView';
import {
  applyMurdleDragMarkToBlocks,
  applyMurdleHint,
  commitMurdleBlocks,
  computeMurdleProgressPercent,
  createInitialMurdleState,
  cycleMurdleCell,
  redoMurdle,
  setMurdleAccusationField,
  submitMurdleAccusation,
  toggleMurdleAutoCross,
  toggleMurdleClueCrossed,
  undoMurdle,
} from '../../src/puzzles/murdle/engine';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const NOOP_CHANNEL: KeyboardInputChannel = {
  subscribe: () => () => undefined,
  emit: () => undefined,
};

const SAMPLE_MURDLE: MurdleData = {
  id: 'test-murdle',
  kind: 'murdle',
  title: 'The Missing Press Key',
  caseNumber: '001',
  intro: 'Someone swiped the brass typesetter key before dawn.',
  suspects: [
    { id: 's1', name: 'Lady Coral', shortLabel: 'Coral', blurb: 'Collector of rare type.' },
    { id: 's2', name: 'Dr. Slate', shortLabel: 'Slate', blurb: 'Always carries a loupe.' },
    { id: 's3', name: 'Chef Ochre', shortLabel: 'Ochre', blurb: 'Bakes saffron scones.' },
  ],
  items: [
    { id: 'i1', name: 'Brass Key', shortLabel: 'Key', blurb: 'Heavy and engraved.' },
    { id: 'i2', name: 'Fountain Pen', shortLabel: 'Pen', blurb: 'Filled with cobalt.' },
    { id: 'i3', name: 'Magnifier', shortLabel: 'Loupe', blurb: 'Slightly smudged.' },
  ],
  locations: [
    { id: 'l1', name: 'Bindery', shortLabel: 'Bindery', blurb: 'Smells of linen glue.' },
    { id: 'l2', name: 'Conservatory', shortLabel: 'Garden', blurb: 'Warm and humid.' },
    { id: 'l3', name: 'Reading Room', shortLabel: 'Library', blurb: 'Quiet oak shelves.' },
  ],
  clues: [
    'Lady Coral was in the Bindery.',
    'The culprit carried the Brass Key in the Reading Room.',
    'Chef Ochre held the Fountain Pen.',
  ],
  solution: {
    s1: { itemId: 'i3', locationId: 'l1' },
    s2: { itemId: 'i1', locationId: 'l3' },
    s3: { itemId: 'i2', locationId: 'l2' },
  },
  culpritSuspectId: 's2',
  epilogue: 'Dr. Slate confessed beneath the oak chandelier.',
};

describe('Mini Murdle Deduction Engine', () => {
  it('cycles Empty -> × -> ✓ -> Empty, propagates Auto-×, and preserves manual × on uncheck', () => {
    let s = createInitialMurdleState(SAMPLE_MURDLE);
    // Tap (0,0) -> manual × (1)
    s = cycleMurdleCell(s, 'suspect-item', 0, 0);
    expect(s.blocks['suspect-item'][0][0]).toBe(1);

    // Tap (0,1) twice -> confirmed ✓ (2) -> auto-crosses (0,2), (1,1), (2,1) as 3 while keeping manual (0,0)=1!
    s = cycleMurdleCell(s, 'suspect-item', 0, 1);
    s = cycleMurdleCell(s, 'suspect-item', 0, 1);
    expect(s.blocks['suspect-item'][0][1]).toBe(2);
    expect(s.blocks['suspect-item'][0][0]).toBe(1); // Manual × preserved!
    expect(s.blocks['suspect-item'][0][2]).toBe(3); // Auto-×
    expect(s.blocks['suspect-item'][1][1]).toBe(3); // Auto-×

    // Unchecking (0,1) clears Auto-× (3 -> 0) while preserving manual × at (0,0)!
    s = cycleMurdleCell(s, 'suspect-item', 0, 1);
    expect(s.blocks['suspect-item'][0][1]).toBe(0);
    expect(s.blocks['suspect-item'][0][0]).toBe(1);
    expect(s.blocks['suspect-item'][0][2]).toBe(0);
  });

  it('supports drag-to-mark × without overwriting confirmed ✓, clue cross-off, Auto-× toggle, Undo/Redo', () => {
    let s = createInitialMurdleState(SAMPLE_MURDLE);
    // Confirm (0,0) = ✓
    s = cycleMurdleCell(s, 'suspect-item', 0, 0);
    s = cycleMurdleCell(s, 'suspect-item', 0, 0);

    // Disable auto-× so (0,1) is empty, then drag × across (0,0) and (0,1)
    s = toggleMurdleAutoCross(s);
    expect(s.autoCrossEnabled).toBe(false);
    const snap = s.blocks;
    const d1 = applyMurdleDragMarkToBlocks(s.blocks, 'suspect-item', 0, 0, 1, false);
    expect(d1.changed).toBe(false); // Confirmed ✓ protected!
    const d2 = applyMurdleDragMarkToBlocks(d1.blocks, 'suspect-item', 0, 1, 1, false);
    expect(d2.changed).toBe(true);
    s = commitMurdleBlocks(s, d2.blocks, snap);
    expect(s.blocks['suspect-item'][0][0]).toBe(2);
    expect(s.blocks['suspect-item'][0][1]).toBe(1);

    // Undo / Redo
    const u = undoMurdle(s);
    expect(u.blocks['suspect-item'][0][1]).toBe(0);
    const r = redoMurdle(u);
    expect(r.blocks['suspect-item'][0][1]).toBe(1);

    // Clue cross-off toggle
    const c1 = toggleMurdleClueCrossed(r, 0);
    expect(c1.crossedClueIndices).toContain(0);
    const c2 = toggleMurdleClueCrossed(c1, 0);
    expect(c2.crossedClueIndices).not.toContain(0);
  });

  it('applies logical hints and verifies wrong vs exact culprit accusation', () => {
    let s = createInitialMurdleState(SAMPLE_MURDLE);
    const h = applyMurdleHint(s, SAMPLE_MURDLE);
    expect(h.message).toContain('Coral');
    expect(h.state.hintsUsed).toBe(1);
    s = h.state;

    // Wrong accusation (s1 + i1 + l3 -> 2/3 match)
    s = setMurdleAccusationField(s, 'suspect', 's1');
    s = setMurdleAccusationField(s, 'item', 'i1');
    s = setMurdleAccusationField(s, 'location', 'l3');
    const wrong = submitMurdleAccusation(s, SAMPLE_MURDLE);
    expect(wrong.result).toEqual({ correct: false, matchedFields: 2 });
    expect(wrong.state.solved).toBe(false);

    // Exact accusation (s2 + i1 + l3 -> SOLVED!)
    let cur = setMurdleAccusationField(wrong.state, 'suspect', 's2');
    const win = submitMurdleAccusation(cur, SAMPLE_MURDLE);
    expect(win.result).toEqual({ correct: true, matchedFields: 3 });
    expect(win.state.solved).toBe(true);
    expect(computeMurdleProgressPercent(win.state, SAMPLE_MURDLE)).toBe(100);
  });

  it('ZERO-SPOILER + [P0-VETO4-ELLIPSIS]: wrong accusation shows full message in Context Strip with zero inline drawer bar and zero quote ellipsis', () => {
    const wrongPrepared = {
      ...createInitialMurdleState(SAMPLE_MURDLE),
      accusedSuspectId: 's1',
      accusedItemId: 'i1',
      accusedLocationId: 'l3',
    };
    const onContextStripChange = vi.fn();
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    act(() => {
      root.render(
        React.createElement(MurdleView, {
          puzzle: SAMPLE_MURDLE,
          savedState: wrongPrepared,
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

    // Switch to Accuse tab and submit wrong accusation
    const accuseTab = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
      b.textContent?.includes('Make Accusation'),
    );
    act(() => {
      accuseTab!.click();
    });
    const submitBtn = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
      b.textContent?.includes('Accuse Culprit!'),
    );
    act(() => {
      submitBtn!.click();
    });

    // Full untruncated feedback goes cleanly to top Shell Context Strip; zero redundant truncated inline bar inside drawer!
    const lastStrip = onContextStripChange.mock.calls.at(-1)?.[0];
    expect(lastStrip?.text).toContain("doesn't hold up");
    expect(container.querySelector('[data-murdle-feedback]')).toBeNull();
    expect(container.textContent).not.toContain('Dr. Slate confessed');
    expect(lastStrip?.text).not.toContain('Dr. Slate confessed');

    // Suspect quote wraps cleanly without ellipsis if rendered
    const voiceEl = container.querySelector<HTMLElement>('[data-murdle-voice]');
    if (voiceEl) {
      expect(voiceEl.style.textOverflow).not.toBe('ellipsis');
      expect(voiceEl.style.whiteSpace).toBe('normal');
    }

    act(() => root.unmount());
    container.remove();
  });
});
