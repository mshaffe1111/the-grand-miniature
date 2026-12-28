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
  getEntityShortLabel,
  getMurdleHeaderLabel,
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

  it('DEFENSE-IN-DEPTH: falls back cleanly when shortLabel is omitted or blank (zero undefined / blank headers or hints)', () => {
    expect(getEntityShortLabel({ shortLabel: 'Coral', name: 'Lady Coral' }, 's1')).toBe('Coral');
    expect(getEntityShortLabel({ shortLabel: '   ', name: 'Countess Vera' }, 'vera')).toBe('Countess Vera');
    expect(getEntityShortLabel({ name: 'Silver Cloche' }, 'cloche')).toBe('Silver Cloche');
    expect(getEntityShortLabel({}, 'fallback-id')).toBe('fallback-id');
    expect(getEntityShortLabel(undefined, 'fallback-id')).toBe('fallback-id');

    // Compact header falls back to full name whenever two sibling nouns would collide
    const collidingItems = [
      { id: 'i1', name: 'Brass Key', shortLabel: '', blurb: 'b' },
      { id: 'i2', name: 'Silver Key', shortLabel: '', blurb: 's' },
    ];
    expect(getMurdleHeaderLabel(collidingItems[0], collidingItems, 'item')).toBe('Brass Key');
    expect(getMurdleHeaderLabel(collidingItems[1], collidingItems, 'item')).toBe('Silver Key');

    // Omitted shortLabel puzzle mimicking anthology Issues 04–10 JSON shape
    const omittedShortLabelPuzzle = {
      ...SAMPLE_MURDLE,
      id: 'v4-p07-murdle-omitted-shortlabel',
      suspects: [
        { id: 'vera', name: 'Countess Vera', blurb: 'Wore velvet gloves.' },
        { id: 'henri', name: 'Chef Henri', blurb: 'Smelled of nutmeg.' },
        { id: 'miles', name: 'Porter Miles', blurb: 'Checked every berth.' },
      ],
      items: [
        { id: 'punch', name: 'Brass Punch', blurb: 'Ticket hole punch.' },
        { id: 'cloche', name: 'Silver Cloche', blurb: 'Polished dome.' },
        { id: 'scarf', name: 'Silk Scarf', blurb: 'Crimson silk.' },
      ],
      locations: [
        { id: 'dining', name: 'Dining Car', blurb: 'White tablecloths.' },
        { id: 'berth', name: 'Sleeper Berth', blurb: 'Lower bunk.' },
        { id: 'deck', name: 'Observation Deck', blurb: 'Breezy railing.' },
      ],
      solution: {
        vera: { itemId: 'punch', locationId: 'dining' },
        henri: { itemId: 'cloche', locationId: 'berth' },
        miles: { itemId: 'scarf', locationId: 'deck' },
      },
      culpritSuspectId: 'vera',
    } as unknown as MurdleData;

    const hint1 = applyMurdleHint(createInitialMurdleState(omittedShortLabelPuzzle), omittedShortLabelPuzzle);
    expect(hint1.message).toBe('Deduction: Countess Vera had Brass Punch.');
    expect(hint1.message).not.toContain('undefined');

    const hint2 = applyMurdleHint(hint1.state, omittedShortLabelPuzzle);
    expect(hint2.message).toBe('Deduction: Countess Vera was in Dining Car.');
    expect(hint2.message).not.toContain('undefined');

    // Render live DOM in portrait and verify matrix headers + accusation buttons have real text & zero "undefined"
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    act(() => {
      root.render(
        React.createElement(MurdleView, {
          puzzle: omittedShortLabelPuzzle,
          savedState: null,
          solved: false,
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

    expect(container.textContent).not.toContain('undefined');
    for (const expectedHeader of ['Vera', 'Henri', 'Miles', 'Punch', 'Cloche', 'Scarf', 'Car', 'Berth', 'Deck']) {
      expect(container.textContent).toContain(expectedHeader);
    }

    // Switch to Accusation tab and confirm every option button renders full non-empty entity name
    const accuseTab = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
      b.textContent?.includes('Make Accusation'),
    );
    expect(accuseTab).toBeDefined();
    act(() => {
      accuseTab!.click();
    });

    expect(container.textContent).not.toContain('undefined');
    for (const fullName of [
      'Countess Vera',
      'Chef Henri',
      'Porter Miles',
      'Brass Punch',
      'Silver Cloche',
      'Silk Scarf',
      'Dining Car',
      'Sleeper Berth',
      'Observation Deck',
    ]) {
      expect(container.textContent).toContain(fullName);
    }

    act(() => root.unmount());
    container.remove();
  });

  it('[P0-VETO4-MURDLE-CLUES-MASHUP-844]: Clues intro & clue buttons lock flexShrink=0 and height=auto in 844x390 Landscape so text NEVER overlaps', () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    act(() => {
      root.render(
        React.createElement(MurdleView, {
          puzzle: SAMPLE_MURDLE,
          savedState: null,
          solved: false,
          viewportMode: 'landscape',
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

    const intro = container.querySelector<HTMLElement>('[data-murdle-intro="true"]');
    expect(intro).not.toBeNull();
    expect(intro!.style.flexShrink).toBe('0');
    expect(intro!.style.height).toBe('auto');

    const clueButtons = Array.from(container.querySelectorAll<HTMLButtonElement>('[data-murdle-clue-item="true"]'));
    expect(clueButtons.length).toBe(SAMPLE_MURDLE.clues.length);
    for (const btn of clueButtons) {
      expect(btn.style.flexShrink).toBe('0');
      expect(btn.style.height).toBe('auto');
    }

    act(() => root.unmount());
    container.remove();
  });
});
