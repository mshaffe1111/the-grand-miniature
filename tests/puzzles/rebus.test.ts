// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import type { KeyboardInputChannel, RebusData } from '../../src/contracts';
import { RebusView } from '../../src/puzzles/rebus/RebusView';
import {
  appendRebusChar,
  applyRebusHint,
  backspaceRebus,
  computeRebusProgressPercent,
  createInitialRebusState,
  isRebusAnswerMatch,
  isRebusGallerySolved,
  normalizeRebusAnswer,
  resolveRebusCrossedPhrase,
  selectRebusCard,
  submitRebusGuess,
} from '../../src/puzzles/rebus/engine';

const SAMPLE_REBUS: RebusData = {
  id: 'test-rebus',
  kind: 'rebus',
  title: 'Pocket Rebus',
  subtitle: 'Decode the visual wordplay.',
  items: [
    {
      id: 'r1',
      layoutType: 'stack',
      primaryText: 'STAND',
      secondaryText: 'I',
      accentHex: '#1D4E89',
      acceptedAnswers: ['I UNDERSTAND', 'UNDERSTAND'],
      hint: 'Look at what is beneath STAND.',
      revealNote: 'I sits right under STAND!',
    },
    {
      id: 'r2',
      layoutType: 'color-word',
      primaryText: 'MOOD',
      accentHex: '#1D4E89',
      acceptedAnswers: ["IN A BLUE MOOD", 'BLUE MOOD'],
      hint: 'Notice the ink color.',
      revealNote: 'Printed strictly in cobalt blue.',
    },
  ],
};

describe('Rebus Gallery Engine', () => {
  it('matches answers case-, punctuation-, and space-insensitively for mobile PaperKeyboard compatibility', () => {
    expect(normalizeRebusAnswer("  In a Blue-Mood! ")).toBe('INABLUEMOOD');
    // Mobile PaperKeyboard has no spacebar -> 'IUNDERSTAND' MUST match 'I UNDERSTAND'!
    expect(isRebusAnswerMatch('iunderstand', SAMPLE_REBUS.items[0])).toBe(true);
    expect(isRebusAnswerMatch('I UNDERSTAND!', SAMPLE_REBUS.items[0])).toBe(true);
    expect(isRebusAnswerMatch('blue mood', SAMPLE_REBUS.items[1])).toBe(true);
    expect(isRebusAnswerMatch('red mood', SAMPLE_REBUS.items[1])).toBe(false);
  });

  it('tracks input, backspace, hints, per-card solve progress, and gallery completion', () => {
    let s = createInitialRebusState();
    for (const ch of 'WRONG') s = appendRebusChar(s, SAMPLE_REBUS, ch);
    expect(submitRebusGuess(s, SAMPLE_REBUS).outcome.kind).toBe('wrong');

    s = backspaceRebus(s, true);
    expect(s.currentInput).toBe('');

    const h = applyRebusHint(s, SAMPLE_REBUS);
    expect(h.hintText).toBe('Look at what is beneath STAND.');
    expect(h.state.hintsUsed).toBe(1);
    s = h.state;

    for (const ch of 'IUNDERSTAND') s = appendRebusChar(s, SAMPLE_REBUS, ch);
    const res1 = submitRebusGuess(s, SAMPLE_REBUS);
    expect(res1.outcome.kind).toBe('correct');
    if (res1.outcome.kind === 'correct') {
      expect(res1.outcome.isAllSolved).toBe(false);
      expect(res1.outcome.nextUnsolvedIndex).toBe(1);
    }
    s = res1.state;
    expect(computeRebusProgressPercent(s, SAMPLE_REBUS)).toBe(50);

    // Switch to card #2 and solve gallery
    s = selectRebusCard(s, SAMPLE_REBUS, 1);
    for (const ch of 'BLUEMOOD') s = appendRebusChar(s, SAMPLE_REBUS, ch);
    const res2 = submitRebusGuess(s, SAMPLE_REBUS);
    expect(res2.outcome.kind).toBe('correct');
    if (res2.outcome.kind === 'correct') {
      expect(res2.outcome.isAllSolved).toBe(true);
    }
    expect(isRebusGallerySolved(res2.state, SAMPLE_REBUS)).toBe(true);
    expect(computeRebusProgressPercent(res2.state, SAMPLE_REBUS)).toBe(100);
  });

  it('resolves crossed / shears Rebus phrases regardless of primaryText vs secondaryText dash order', () => {
    // Live p09-rebus.json schema: primaryText holds the phrase, secondaryText holds em-dashes
    expect(
      resolveRebusCrossedPhrase({
        primaryText: 'THE CHASE',
        secondaryText: '\u2014 \u2014 \u2014',
      }),
    ).toBe('THE CHASE');
    // Legacy schema: primaryText holds scissors + dashes, secondaryText holds the phrase
    expect(
      resolveRebusCrossedPhrase({
        primaryText: `${String.fromCodePoint(0x2702)} ---`,
        secondaryText: 'THE CHASE',
      }),
    ).toBe('THE CHASE');
  });

  it('QA Pass 7: renders grayscale-safe botanical sprout on GREEN THUMB, 1st/2nd clock tick on SECOND HAND, and tactile word-length blank slots', () => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    const noopChannel: KeyboardInputChannel = {
      subscribe: () => () => undefined,
      emit: () => undefined,
    };
    const pass7Rebus: RebusData = {
      id: 'p09-pass7-test',
      kind: 'rebus',
      title: 'Pass 7 Rebus Verification',
      subtitle: 'Colorblind & word-slots test',
      items: [
        {
          id: 'rb04-green-thumb',
          layoutType: 'color-word',
          primaryText: 'THUMB',
          accentHex: '#266541',
          acceptedAnswers: ['GREEN THUMB'],
          hint: 'Good with plants.',
          revealNote: 'A gardener’s hallmark.',
        },
        {
          id: 'rb06-second-hand',
          layoutType: 'repeat',
          primaryText: 'HAND',
          secondaryText: 'HAND',
          accentHex: '#C23B2B',
          acceptedAnswers: ['SECOND HAND'],
          hint: 'Not brand new.',
          revealNote: 'The second HAND on display.',
        },
      ],
    };

    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    act(() => {
      root.render(
        React.createElement(RebusView, {
          puzzle: pass7Rebus,
          savedState: null,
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

    // Card 1 (GREEN THUMB): botanical leaf/vine SVG present for grayscale/colorblind solvability!
    expect(container.querySelector('[data-botanical-sprout="true"]')).not.toBeNull();
    // Tactile word-length blank slots for "GREEN THUMB" -> 2 word groups (5 · 5)
    expect(container.querySelectorAll('[data-rebus-word-group]')).toHaveLength(2);
    expect(container.textContent).toContain('2 words (5 · 5)');

    // Switch to Card 2 (SECOND HAND): unambiguous 1st + 2nd ordinal cue present!
    const card2Tab = Array.from(container.querySelectorAll<HTMLButtonElement>('[role="tab"]'))[1];
    act(() => card2Tab.click());
    expect(container.querySelector('[data-rebus-second-hand="true"]')?.textContent).toContain('1st');
    expect(container.querySelector('[data-rebus-second-hand="true"]')?.textContent).toContain('2nd');

    act(() => root.unmount());
    container.remove();
  });

  it('[P2-POLISH-V3P09-REBUS-DUPE-BONUS]: Vol. 3 Rebus bonus pool deduplicates BROKEN RECORD against primary cards and keeps 2 unseen cards', async () => {
    const { getVol3RebusReplayPool } = await import('../../src/puzzles/shared/vol3ReplayBank');
    const primaryVol3: RebusData = {
      id: 'v3-p09-rebus',
      kind: 'rebus',
      title: 'Conservatory Sight-Puns',
      subtitle: 'Issue 3 primary rebus',
      items: [
        {
          id: 'v3-rb01-broken-record',
          layoutType: 'split',
          primaryText: 'REC',
          secondaryText: 'ORD',
          accentHex: '#1C1B19',
          acceptedAnswers: ['BROKEN RECORD', 'A BROKEN RECORD'],
          hint: 'Scratched 78 RPM disc.',
          revealNote: 'Split in two.',
        },
      ],
    };
    const pool = getVol3RebusReplayPool(primaryVol3);
    expect(pool.length).toBeGreaterThanOrEqual(2);
    const bonusAnswers = pool[1].items.flatMap((it) => it.acceptedAnswers.map((a) => a.toUpperCase()));
    expect(pool[1].items).toHaveLength(2);
    expect(bonusAnswers).not.toContain('BROKEN RECORD');
    expect(bonusAnswers).toContain('READ BETWEEN THE LINES');
    expect(bonusAnswers).toContain('BROKEN HEART');
  });
});
