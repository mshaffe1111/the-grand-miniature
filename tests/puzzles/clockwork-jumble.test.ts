// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import type { KeyboardEventPayload, KeyboardInputChannel, PuzzleEngineHandle } from '../../src/contracts';
import { ClockworkJumbleView } from '../../src/puzzles/clockwork-jumble/ClockworkJumbleView';
import {
  appendJumbleChar,
  applyJumbleHint,
  computeJumbleProgressPercent,
  createInitialJumbleState,
  getCanonicalPunchlineLetters,
  getClockworkJumbleSeedPool,
  getUnlockedCircledGears,
  redoJumble,
  shuffleJumbleBank,
  undoJumble,
} from '../../src/puzzles/clockwork-jumble/engine';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const NOOP_CHANNEL: KeyboardInputChannel = {
  subscribe: () => () => undefined,
  emit: () => undefined,
};

function sortChars(s: string): string {
  return s.toUpperCase().replace(/[^A-Z]/g, '').split('').sort().join('');
}

describe('Game #25: Clockwork Jumble (Brass Gear Anagrams + Pun Riddle)', () => {
  it('verifies all seeded Sprint 3 sets (cj-01..cj-08+) have exact anagram parity, circled-letter punchline parity, and solve to 100%', () => {
    const pool = getClockworkJumbleSeedPool();
    expect(pool.length).toBeGreaterThanOrEqual(4);
    expect(pool.slice(0, 4).map((p) => p.id)).toEqual([
      'cj-01-seconds',
      'cj-02-unwind',
      'cj-03-take-five',
      'cj-04-high-note',
    ]);

    for (const set of pool) {
      let circled = '';
      for (const w of set.words) {
        expect(sortChars(w.scrambled)).toBe(sortChars(w.word));
        for (const ci of w.circledIndices) {
          circled += w.word[ci];
        }
      }
      expect(sortChars(circled)).toBe(sortChars(set.punchlineAnswer));

      // Solve all 4 words + final punchline cleanly
      let s = createInitialJumbleState(set, 0);
      for (const w of set.words) {
        for (const ch of w.word) {
          s = appendJumbleChar(s, set, ch).state;
        }
      }
      expect(s.solvedWordIndices).toHaveLength(set.words.length);
      expect(s.focus.kind).toBe('punchline');

      for (const ch of getCanonicalPunchlineLetters(set)) {
        s = appendJumbleChar(s, set, ch).state;
      }
      expect(s.solved).toBe(true);
      expect(computeJumbleProgressPercent(s, set)).toBe(100);
    }
  });

  it('supports circled-gear unlocking, Shuffle, non-spoiler 1-letter Hint, and post-solve Undo/Redo', () => {
    const [set] = getClockworkJumbleSeedPool(); // cj-01-seconds
    let s = createInitialJumbleState(set, 0);

    // Non-spoiler 1-letter Hint reveals ONLY the first letter 'C' of CAMEL
    const h1 = applyJumbleHint(s, set);
    expect(h1.revealedChar).toBe('C');
    expect(h1.state.wordInputs[0]).toBe('C');
    expect(h1.state.hintsUsed).toBe(1);
    s = h1.state;

    // Complete word 0 ("CAMEL") -> circled letter 'E' unlocks!
    for (const ch of 'AMEL') s = appendJumbleChar(s, set, ch).state;
    expect(s.solvedWordIndices).toEqual([0]);
    const gears = getUnlockedCircledGears(s, set);
    expect(gears.filter((g) => g.unlocked).map((g) => g.letter)).toEqual(['E']);

    // Shuffle visibly reorders bankOrder
    const shuffled = shuffleJumbleBank(s, () => 0.37);
    expect(shuffled.bankOrder).not.toEqual(s.bankOrder);
    expect([...shuffled.bankOrder].sort()).toEqual([...s.bankOrder].sort());

    // Finish remaining 3 words + punchline, then verify post-solve Undo & Redo
    let cur = shuffled;
    for (let i = 1; i < set.words.length; i++) {
      for (const ch of set.words[i].word) cur = appendJumbleChar(cur, set, ch).state;
    }
    for (const ch of getCanonicalPunchlineLetters(set)) {
      cur = appendJumbleChar(cur, set, ch).state;
    }
    expect(cur.solved).toBe(true);

    const undone = undoJumble(cur);
    expect(undone.solved).toBe(false);
    const redone = redoJumble(undone);
    expect(redone.solved).toBe(true);
  });

  it('ZERO-SPOILER LAW: ClockworkJumbleView NEVER leaks unsolved words or punchline on loss and cleanly retries', () => {
    const [set] = getClockworkJumbleSeedPool(); // SECONDS
    const lostState = {
      ...createInitialJumbleState(set, 0),
      status: 'lost' as const,
    };

    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);
    const onStateChange = vi.fn();

    act(() => {
      root.render(
        React.createElement(ClockworkJumbleView, {
          puzzle: set,
          savedState: lostState,
          solved: false,
          viewportMode: 'portrait',
          keyboardChannel: NOOP_CHANNEL,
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

    // Zero answers leaked anywhere in the DOM on loss!
    expect(container.textContent?.toUpperCase()).not.toContain('SECONDS');
    expect(container.textContent?.toUpperCase()).not.toContain('CAMEL');
    expect(container.textContent?.toUpperCase()).not.toContain('SPLINT');

    const retryBtn = container.querySelector<HTMLButtonElement>('[data-jumble-retry="true"]');
    expect(retryBtn).not.toBeNull();
    act(() => retryBtn!.click());
    const [nextState] = onStateChange.mock.calls[onStateChange.mock.calls.length - 1];
    expect(nextState.status).toBe('playing');

    act(() => root.unmount());
    container.remove();
  });

  it('ClockworkJumbleView renders walnut-brass bezel, QWERTY spec, zero <input>, solves via channel, and supports post-solve Undo/Redo', () => {
    const [set] = getClockworkJumbleSeedPool();
    const listeners = new Set<(ev: KeyboardEventPayload) => void>();
    const channel: KeyboardInputChannel = {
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
    const onKeyboardSpecChange = vi.fn();
    const onSolved = vi.fn();
    let handle: PuzzleEngineHandle | null = null;

    act(() => {
      root.render(
        React.createElement(ClockworkJumbleView, {
          puzzle: set,
          savedState: null,
          solved: false,
          viewportMode: 'portrait',
          keyboardChannel: channel,
          onStateChange: vi.fn(),
          onKeyboardSpecChange,
          onCapabilitiesChange: vi.fn(),
          onContextStripChange: vi.fn(),
          onPlayFoley: vi.fn(),
          onSolved,
          registerHandle: (h) => {
            handle = h;
          },
        }),
      );
    });

    expect(container.querySelector('[data-bezel="walnut-brass"]')).not.toBeNull();
    expect(container.querySelector('input')).toBeNull();
    expect(onKeyboardSpecChange).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'qwerty', primaryActionId: 'ENTER' }),
    );

    // Type all 4 words + final pun via Shell QWERTY keyboardChannel
    for (const w of set.words) {
      act(() => {
        for (const ch of w.word) channel.emit({ type: 'char', value: ch });
      });
    }
    act(() => {
      for (const ch of getCanonicalPunchlineLetters(set)) {
        channel.emit({ type: 'char', value: ch });
      }
    });

    expect(onSolved).toHaveBeenCalledTimes(1);
    expect(container.querySelector('[data-jumble-next="true"]')).not.toBeNull();

    // Post-solve Undo & Redo works via Shell handle!
    act(() => handle!.undo());
    expect(container.querySelector('[data-jumble-next="true"]')).toBeNull();
    act(() => handle!.redo());
    expect(container.querySelector('[data-jumble-next="true"]')).not.toBeNull();

    act(() => root.unmount());
    container.remove();
  });
});
