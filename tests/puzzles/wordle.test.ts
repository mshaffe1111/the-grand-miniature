// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import type { KeyboardInputChannel, WordleData } from '../../src/contracts';
import { WordleView } from '../../src/puzzles/wordle/WordleView';
import {
  appendWordleChar,
  applyWordleHint,
  backspaceWordle,
  computeWordleKeyboardStates,
  computeWordleProgress,
  createInitialWordleState,
  evaluateWordleGuess,
  getActiveWordleEntry,
  getWordleTileAccessibility,
  submitWordleGuess,
} from '../../src/puzzles/wordle/engine';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const NOOP_CHANNEL: KeyboardInputChannel = {
  subscribe: () => () => undefined,
  emit: () => undefined,
};

const SAMPLE_WORDLE: WordleData = {
  id: 'test-wordle',
  kind: 'wordle',
  title: 'Five-Letter Press',
  subtitle: 'Deduce the hidden 5-letter print word in 6 tries.',
  maxGuesses: 6,
  wordLength: 5,
  entries: [
    { word: 'CREEP', definition: 'To inch quietly across the page margin.' },
    { word: 'QUILL', definition: 'A feather sharpened into a classic writing nib.' },
  ],
  allowedGuesses: ['GEESE', 'SPEED', 'CRANE', 'CREEP', 'STEEL', 'EERIE', 'SLATE', 'AUDIO'],
};

describe('Wordle Engine (2-Pass Duplicate Fairness & Keyboard Sync)', () => {
  it('handles double and triple duplicate letters with exact 2-pass Wordle fairness', () => {
    // Target CREEP has two E's (positions 2 & 3). Guess GEESE has three E's (positions 1, 2, 4).
    // Position 2 is exact ('correct'), Position 1 claims the remaining E ('present'), Position 4 MUST be 'absent'!
    expect(evaluateWordleGuess('GEESE', 'CREEP')).toEqual([
      'absent',
      'present',
      'correct',
      'absent',
      'absent',
    ]);

    // Target ABIDE has ONE E (pos 4). Guess SPEED has two E's (pos 2 & 3).
    // First misplaced E (pos 2) gets 'present', second E (pos 3) MUST be 'absent'!
    expect(evaluateWordleGuess('SPEED', 'ABIDE')).toEqual([
      'absent',
      'absent',
      'present',
      'absent',
      'present',
    ]);

    // Target STEEL has two E's (pos 2 & 3). Guess EERIE has three E's (pos 0, 1, 4).
    expect(evaluateWordleGuess('EERIE', 'STEEL')).toEqual([
      'present',
      'present',
      'absent',
      'absent',
      'absent',
    ]);

    // Target MADAM has two M's (pos 0 & 4). Guess MUMMY has three M's (pos 0, 2, 3).
    expect(evaluateWordleGuess('MUMMY', 'MADAM')).toEqual([
      'correct',
      'absent',
      'present',
      'absent',
      'absent',
    ]);

    expect(evaluateWordleGuess('CREEP', 'CREEP')).toEqual([
      'correct',
      'correct',
      'correct',
      'correct',
      'correct',
    ]);
  });

  it('rejects too-short and non-dictionary guesses without consuming a turn', () => {
    let s = createInitialWordleState(0);
    s = appendWordleChar(s, SAMPLE_WORDLE, 'C');
    s = appendWordleChar(s, SAMPLE_WORDLE, 'R');
    expect(submitWordleGuess(s, SAMPLE_WORDLE).outcome.kind).toBe('too-short');

    s = appendWordleChar(s, SAMPLE_WORDLE, 'X');
    s = appendWordleChar(s, SAMPLE_WORDLE, 'X');
    s = appendWordleChar(s, SAMPLE_WORDLE, 'X');
    const invalid = submitWordleGuess(s, SAMPLE_WORDLE);
    expect(invalid.outcome.kind).toBe('invalid-word');
    expect(invalid.state.guesses).toHaveLength(0);

    // Backspace deletes cleanly
    const back = backspaceWordle(s);
    expect(back.currentInput).toBe('CRXX');
  });

  it('gates keyboard state updates by revealedRowCount and preserves monotonic priority (correct > present > absent)', () => {
    let s = createInitialWordleState(0);
    for (const ch of 'CRANE') s = appendWordleChar(s, SAMPLE_WORDLE, ch);
    const sub1 = submitWordleGuess(s, SAMPLE_WORDLE);
    expect(sub1.outcome.kind).toBe('accepted');
    s = sub1.state;

    // While row 0 is still flipping (revealedRowCount = 0), keyboard MUST NOT spoil any colors!
    expect(computeWordleKeyboardStates(s, 0)).toEqual({});

    // Once tile #5 finishes flipping (revealedRowCount = 1), C/R are green, E is yellow, A/N are absent
    const ks1 = computeWordleKeyboardStates(s, 1);
    expect(ks1.C).toBe('correct');
    expect(ks1.R).toBe('correct');
    expect(ks1.E).toBe('present');
    expect(ks1.A).toBe('absent');

    // Second guess GEESE has E at pos 2 (correct) and pos 4 (absent) -> E MUST upgrade to 'correct' and NEVER downgrade!
    for (const ch of 'GEESE') s = appendWordleChar(s, SAMPLE_WORDLE, ch);
    s = submitWordleGuess(s, SAMPLE_WORDLE).state;
    const ks2 = computeWordleKeyboardStates(s, 2);
    expect(ks2.E).toBe('correct');
    expect(ks2.C).toBe('correct');
  });

  it('reveals one unfound green letter on hint and transitions to won/lost cleanly', () => {
    let s = createInitialWordleState(0);
    for (const ch of 'CRANE') s = appendWordleChar(s, SAMPLE_WORDLE, ch);
    s = submitWordleGuess(s, SAMPLE_WORDLE).state;

    // C(0) and R(1) are already green -> hint must reveal index 2 ('E')!
    const h = applyWordleHint(s, SAMPLE_WORDLE);
    expect(h.revealedPosition).toBe(2);
    expect(h.revealedLetter).toBe('E');
    expect(h.state.hintsUsed).toBe(1);

    // Winning guess CREEP
    let cur = h.state;
    for (const ch of 'CREEP') cur = appendWordleChar(cur, SAMPLE_WORDLE, ch);
    const win = submitWordleGuess(cur, SAMPLE_WORDLE);
    expect(win.outcome.kind).toBe('accepted');
    if (win.outcome.kind === 'accepted') {
      expect(win.outcome.status).toBe('won');
    }
    expect(win.state.status).toBe('won');

    // Exhausting maxGuesses without target transitions to 'lost' and NEVER reports 100% progress (EXT-03)
    let loser = createInitialWordleState(0);
    for (let i = 0; i < SAMPLE_WORDLE.maxGuesses; i++) {
      for (const ch of 'AUDIO') loser = appendWordleChar(loser, SAMPLE_WORDLE, ch);
      loser = submitWordleGuess(loser, SAMPLE_WORDLE).state;
    }
    expect(loser.status).toBe('lost');
    expect(computeWordleProgress(loser, SAMPLE_WORDLE)).toBeLessThan(100);
    expect(computeWordleProgress(loser, SAMPLE_WORDLE)).toBe(0);
    expect(computeWordleProgress(win.state, SAMPLE_WORDLE)).toBe(100);
  });

  it('locks EXT-02/EXT-03/EXT-04: clean Round 2 reset, zero fake win on loss, and colorblind tile glyphs', () => {
    // Round 2 starts completely fresh on entryIndex 1 (QUILL) with 0% progress
    let round2 = createInitialWordleState(1);
    expect(getActiveWordleEntry(SAMPLE_WORDLE, round2.entryIndex).word).toBe('QUILL');
    expect(round2.status).toBe('playing');
    expect(round2.guesses).toHaveLength(0);
    expect(computeWordleProgress(round2, SAMPLE_WORDLE)).toBe(0);

    // 6 wrong guesses on Round 2 MUST lose cleanly (never 'won', never 100%!)
    for (let i = 0; i < SAMPLE_WORDLE.maxGuesses; i++) {
      for (const ch of 'CRANE') round2 = appendWordleChar(round2, SAMPLE_WORDLE, ch);
      round2 = submitWordleGuess(round2, SAMPLE_WORDLE).state;
    }
    expect(round2.status).toBe('lost');
    expect(computeWordleProgress(round2, SAMPLE_WORDLE)).toBe(0);

    // Clear Page reset returns to clean row 0 playing state with 0% progress
    const cleared = createInitialWordleState(0);
    expect(cleared.guesses).toHaveLength(0);
    expect(cleared.status).toBe('playing');
    expect(computeWordleProgress(cleared, SAMPLE_WORDLE)).toBe(0);

    // EXT-04: Colorblind-safe engraved corner glyphs & screen-reader descriptions
    expect(getWordleTileAccessibility('c', 'correct')).toEqual({
      glyph: '✓',
      ariaLabel: 'C, correct spot',
    });
    expect(getWordleTileAccessibility('r', 'present')).toEqual({
      glyph: '◆',
      ariaLabel: 'R, in word wrong spot',
    });
    expect(getWordleTileAccessibility('z', 'absent')).toEqual({
      glyph: '×',
      ariaLabel: 'Z, not in word',
    });
  });

  it('ZERO-SPOILER LAW: WordleView NEVER leaks secret target word or definition on loss and cleanly retries', () => {
    let lostState = createInitialWordleState(0);
    for (let i = 0; i < SAMPLE_WORDLE.maxGuesses; i++) {
      for (const ch of 'AUDIO') lostState = appendWordleChar(lostState, SAMPLE_WORDLE, ch);
      lostState = submitWordleGuess(lostState, SAMPLE_WORDLE).state;
    }
    expect(lostState.status).toBe('lost');

    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);
    const onStateChange = vi.fn();
    const onContextStripChange = vi.fn();

    act(() => {
      root.render(
        React.createElement(WordleView, {
          puzzle: SAMPLE_WORDLE,
          savedState: lostState,
          solved: false,
          viewportMode: 'portrait',
          keyboardChannel: NOOP_CHANNEL,
          onStateChange,
          onKeyboardSpecChange: vi.fn(),
          onCapabilitiesChange: vi.fn(),
          onContextStripChange,
          onPlayFoley: vi.fn(),
          onSolved: vi.fn(),
          registerHandle: vi.fn(),
        }),
      );
    });

    // Secret target word "CREEP" and its definition MUST NOT leak anywhere on loss!
    expect(container.textContent?.toUpperCase()).not.toContain('CREEP');
    expect(container.textContent).not.toContain('inch quietly');
    for (const call of onContextStripChange.mock.calls) {
      const strip = call[0];
      if (strip) {
        expect(String(strip.text).toUpperCase()).not.toContain('CREEP');
      }
    }

    // Try Again retries exact same word cleanly
    const retryBtn = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
      b.textContent?.includes('Try Again'),
    );
    expect(retryBtn).not.toBeUndefined();
    act(() => {
      retryBtn!.click();
    });
    const [nextState, nextPct] = onStateChange.mock.calls[onStateChange.mock.calls.length - 1];
    expect(nextState.status).toBe('playing');
    expect(nextState.entryIndex).toBe(0);
    expect(nextPct).toBe(0);

    act(() => root.unmount());
    container.remove();
  });

  it('[P1-MAJOR-P05-KEYDROP]: fast typists NEVER drop char/backspace keystrokes during row-flip reveal animation', () => {
    const listeners = new Set<(ev: import('../../src/contracts').KeyboardEventPayload) => void>();
    const liveChannel: KeyboardInputChannel = {
      subscribe: (fn) => {
        listeners.add(fn);
        return () => listeners.delete(fn);
      },
      emit: (ev) => {
        for (const fn of listeners) fn(ev);
      },
    };

    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);
    const onStateChange = vi.fn();

    act(() => {
      root.render(
        React.createElement(WordleView, {
          puzzle: SAMPLE_WORDLE,
          savedState: null,
          solved: false,
          viewportMode: 'portrait',
          keyboardChannel: liveChannel,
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

    // Submit row 0 ("AUDIO") -> row-flip animation starts immediately!
    act(() => {
      for (const ch of 'AUDIO') liveChannel.emit({ type: 'char', value: ch });
    });
    act(() => {
      liveChannel.emit({ type: 'action', id: 'ENTER' });
    });

    // Immediately type "CRA" + backspace while row 0 is STILL mid-flip!
    act(() => {
      for (const ch of 'CRA') liveChannel.emit({ type: 'char', value: ch });
      liveChannel.emit({ type: 'backspace' });
    });

    const [latest] = onStateChange.mock.calls[onStateChange.mock.calls.length - 1];
    expect(latest.guesses).toHaveLength(1);
    expect(latest.currentInput).toBe('CR');

    act(() => root.unmount());
    container.remove();
  });

  it('[P0-VETO4-V3P05-WORDLE-STAMP-360-844]: Solved state pins top toast safely with zero top clip on 360x660 and 844x390', () => {
    let wonState = createInitialWordleState(0);
    for (const ch of 'CREEP') wonState = appendWordleChar(wonState, SAMPLE_WORDLE, ch);
    wonState = submitWordleGuess(wonState, SAMPLE_WORDLE).state;
    expect(wonState.status).toBe('won');

    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    // 1. portrait-tight (360x660) solved -> flex-start pinning + compact 20px toast lane
    act(() => {
      root.render(
        React.createElement(WordleView, {
          puzzle: SAMPLE_WORDLE,
          savedState: wonState,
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
    const stageTight = container.querySelector('[data-wordle-stage="true"]') as HTMLElement;
    const toastLaneTight = container.querySelector('[data-wordle-toast-lane="true"]') as HTMLElement;
    expect(stageTight.style.justifyContent).toBe('flex-start');
    expect(toastLaneTight.style.height).toBe('20px');

    // 2. landscape (844x390) solved -> row layout with safe flex-start + auto vertical margins
    act(() => {
      root.render(
        React.createElement(WordleView, {
          puzzle: SAMPLE_WORDLE,
          savedState: wonState,
          solved: true,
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
    const stageLand = container.querySelector('[data-wordle-stage="true"]') as HTMLElement;
    expect(stageLand.style.flexDirection).toBe('row');
    expect(stageLand.style.alignItems).toBe('flex-start');

    act(() => root.unmount());
    container.remove();
  });
});
