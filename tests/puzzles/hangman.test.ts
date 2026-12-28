// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import type { HangmanData, KeyboardInputChannel } from '../../src/contracts';
import { HangmanView } from '../../src/puzzles/hangman/HangmanView';
import {
  advanceHangmanEntry,
  applyHangmanHint,
  computeHangmanKeyboardStates,
  createInitialHangmanState,
  extractPhraseLetters,
  getActiveHangmanEntry,
  getHangmanStageImageIndex,
  guessHangmanLetter,
  tokenizePhraseWords,
} from '../../src/puzzles/hangman/engine';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const NOOP_CHANNEL: KeyboardInputChannel = {
  subscribe: () => () => undefined,
  emit: () => undefined,
};

const SAMPLE_HANGMAN: HangmanData = {
  id: 'test-hangman',
  kind: 'hangman',
  title: "Don't Drop the Ringmaster!",
  subtitle: 'Guess the idiom before the six brass trapdoor bolts unthread.',
  maxWrongGuesses: 6,
  stageImageUrls: [
    './assets/art/ringmaster-0.png',
    './assets/art/ringmaster-1.png',
    './assets/art/ringmaster-2.png',
    './assets/art/ringmaster-3.png',
    './assets/art/ringmaster-4.png',
    './assets/art/ringmaster-5.png',
    './assets/art/ringmaster-6.png',
  ],
  entries: [
    {
      id: 'idiom-1',
      phrase: "DON'T CRY!",
      category: 'IDIOM',
      hint: 'Keep a stiff upper lip.',
      flavorNote: 'A classic calming expression.',
    },
    {
      id: 'idiom-2',
      phrase: 'SILVER LINING',
      category: 'PROVERB',
      hint: 'Every cloud has one.',
      flavorNote: 'Coined by John Milton in 1634.',
    },
    {
      id: 'idiom-3',
      phrase: 'BREAK A LEG',
      category: 'THEATER',
      hint: 'Good luck on opening night.',
      flavorNote: 'Backstage superstition from the 1920s.',
    },
  ],
};

describe("Hangman Engine (Don't Drop the Ringmaster)", () => {
  it('normalizes phrases, ignores punctuation in target letter set, and preserves word boundaries', () => {
    const words = tokenizePhraseWords("don't   cry!");
    expect(words).toEqual(["DON'T", 'CRY!']);

    const letters = extractPhraseLetters("don't cry!");
    expect(Array.from(letters).sort()).toEqual(['C', 'D', 'N', 'O', 'R', 'T', 'Y']);
  });

  it('guarantees duplicate-guess immunity and maps PaperKeyboard states accurately', () => {
    let s = createInitialHangmanState(0);

    // Hit 'd' (lowercase normalized)
    const r1 = guessHangmanLetter(s, SAMPLE_HANGMAN, 'd');
    expect(r1.outcome).toEqual({ kind: 'hit', letter: 'D', occurrences: 1, status: 'playing' });
    s = r1.state;

    // Miss 'Z'
    const r2 = guessHangmanLetter(s, SAMPLE_HANGMAN, 'Z');
    expect(r2.outcome).toEqual({ kind: 'miss', letter: 'Z', wrongGuesses: 1, status: 'playing' });
    s = r2.state;

    // Guessing missed 'Z' again MUST NOT add a 2nd wrong guess!
    const dupMiss = guessHangmanLetter(s, SAMPLE_HANGMAN, 'z');
    expect(dupMiss.outcome).toEqual({ kind: 'duplicate', letter: 'Z' });
    expect(dupMiss.state.wrongGuesses).toBe(1);

    // Guessing hit 'D' again MUST be ignored as duplicate
    const dupHit = guessHangmanLetter(s, SAMPLE_HANGMAN, 'D');
    expect(dupHit.outcome).toEqual({ kind: 'duplicate', letter: 'D' });

    const keyStates = computeHangmanKeyboardStates(s, SAMPLE_HANGMAN);
    expect(keyStates.D).toBe('correct');
    expect(keyStates.Z).toBe('absent');
  });

  it('transitions to lost state cleanly on the 6th wrong guess and clamps stage image index 0..6', () => {
    let s = createInitialHangmanState(0);
    const misses = ['Z', 'Q', 'X', 'W', 'V', 'K'];
    for (let i = 0; i < misses.length; i++) {
      const res = guessHangmanLetter(s, SAMPLE_HANGMAN, misses[i]);
      s = res.state;
      expect(s.wrongGuesses).toBe(i + 1);
      expect(getHangmanStageImageIndex(s.wrongGuesses, SAMPLE_HANGMAN.stageImageUrls.length)).toBe(
        i + 1,
      );
    }
    expect(s.status).toBe('lost');
    // Further guesses after loss are cleanly ignored
    expect(guessHangmanLetter(s, SAMPLE_HANGMAN, 'A').outcome.kind).toBe('ignored');
    expect(getHangmanStageImageIndex(99, 7)).toBe(6);
  });

  it('supports non-spoiler hints, winning state, and multi-entry progression across all 3 idioms', () => {
    let s = createInitialHangmanState(0);
    const h = applyHangmanHint(s, SAMPLE_HANGMAN);
    expect(h.revealedLetter).toBe('D');
    expect(h.state.hintRevealed).toBe(true);
    expect(h.state.hintsUsed).toBe(1);
    s = h.state;

    for (const ch of ['O', 'N', 'T', 'C', 'R', 'Y']) {
      s = guessHangmanLetter(s, SAMPLE_HANGMAN, ch).state;
    }
    expect(s.status).toBe('won');
    expect(s.completedEntryIds).toContain('idiom-1');

    // Advance across all 3 idioms cleanly while retaining completedEntryIds
    const s2 = advanceHangmanEntry(s, SAMPLE_HANGMAN);
    expect(s2.entryIndex).toBe(1);
    expect(s2.status).toBe('playing');
    expect(s2.guessedLetters).toEqual([]);
    expect(s2.completedEntryIds).toContain('idiom-1');

    const s3 = advanceHangmanEntry(s2, SAMPLE_HANGMAN);
    expect(s3.entryIndex).toBe(2);
    const wrap = advanceHangmanEntry(s3, SAMPLE_HANGMAN);
    expect(wrap.entryIndex).toBe(0);
  });

  it('[LS-01] uses canonical THE GRAND MINIATURE fallback phrase when entries list is empty', () => {
    const emptyPuzzle: HangmanData = { ...SAMPLE_HANGMAN, entries: [] };
    const fallback = getActiveHangmanEntry(emptyPuzzle, 0);
    expect(fallback.phrase).toBe('THE GRAND MINIATURE');
  });

  it('ZERO-SPOILER LAW: HangmanView NEVER reveals unguessed letters or phrase flavorNote on loss', () => {
    let lostState = createInitialHangmanState(0);
    for (const ch of ['Z', 'Q', 'X', 'W', 'V', 'K']) {
      lostState = guessHangmanLetter(lostState, SAMPLE_HANGMAN, ch).state;
    }
    expect(lostState.status).toBe('lost');

    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);
    const onStateChange = vi.fn();
    const onContextStripChange = vi.fn();

    act(() => {
      root.render(
        React.createElement(HangmanView, {
          puzzle: SAMPLE_HANGMAN,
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

    const phraseEl = container.querySelector('[aria-label="Secret phrase"]');
    expect(phraseEl?.textContent?.replace(/[^A-Z]/g, '')).toBe('');
    expect(container.textContent).not.toContain('classic calming expression');
    for (const call of onContextStripChange.mock.calls) {
      const strip = call[0];
      if (strip) {
        expect(String(strip.text)).not.toContain('classic calming expression');
      }
    }

    // Loss panel secondary CTA reads clean "Next Phrase →" (zero conflicting local denominator!)
    const nextPhraseBtn = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find(
      (b) => b.textContent?.includes('Next Phrase'),
    );
    expect(nextPhraseBtn?.textContent?.trim()).toBe('Next Phrase →');

    // Try Again resets the exact same phrase cleanly without spoiling it
    const retryBtn = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
      b.textContent?.includes('Try Again'),
    );
    expect(retryBtn).not.toBeUndefined();
    act(() => {
      retryBtn!.click();
    });
    const [nextState] = onStateChange.mock.calls[onStateChange.mock.calls.length - 1];
    expect(nextState.status).toBe('playing');
    expect(nextState.wrongGuesses).toBe(0);
    expect(nextState.entryIndex).toBe(0);

    act(() => root.unmount());
    container.remove();
  });

  it('QA Pass 6: renders Vaudeville proscenium bezel and supports Adult Call It! full-phrase solve & 1-bolt miss', () => {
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
    const onSolved = vi.fn();

    act(() => {
      root.render(
        React.createElement(HangmanView, {
          puzzle: SAMPLE_HANGMAN,
          savedState: null,
          solved: false,
          viewportMode: 'portrait',
          keyboardChannel: liveChannel,
          onStateChange,
          onKeyboardSpecChange: vi.fn(),
          onCapabilitiesChange: vi.fn(),
          onContextStripChange: vi.fn(),
          onPlayFoley: vi.fn(),
          onSolved,
          registerHandle: vi.fn(),
        }),
      );
    });

    expect(container.querySelector('[data-bezel="vaudeville-proscenium"]')).not.toBeNull();
    // Zero native <input> elements
    expect(container.querySelector('input')).toBeNull();

    const callItBtn = container.querySelector<HTMLButtonElement>('[data-hangman-call-it="true"]');
    expect(callItBtn).not.toBeNull();
    act(() => {
      callItBtn!.click();
    });

    // Wrong Call It! guess costs exactly 1 bolt without spoiling the phrase
    act(() => {
      for (const ch of 'WRONG') liveChannel.emit({ type: 'char', value: ch });
    });
    act(() => {
      liveChannel.emit({ type: 'action', id: 'ENTER' });
    });
    const [afterMiss] = onStateChange.mock.calls[onStateChange.mock.calls.length - 1];
    expect(afterMiss.wrongGuesses).toBe(1);
    expect(afterMiss.status).toBe('playing');

    // Exact Call It! solve with Backspace typo correction (button + physical key!)
    act(() => {
      callItBtn!.click();
    });
    act(() => {
      for (const ch of 'DONTCRYZQ') liveChannel.emit({ type: 'char', value: ch });
    });
    const backBtn = container.querySelector<HTMLButtonElement>('[data-hangman-callit-backspace="true"]');
    expect(backBtn).not.toBeNull();
    // Click ⌫ button to erase 'Q'
    act(() => {
      backBtn!.click();
    });
    // Press physical Backspace to erase 'Z' -> leaves exact "DONTCRY"
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Backspace' }));
    });
    act(() => {
      liveChannel.emit({ type: 'action', id: 'ENTER' });
    });
    const [afterWin] = onStateChange.mock.calls[onStateChange.mock.calls.length - 1];
    expect(afterWin.status).toBe('won');
    expect(onSolved).toHaveBeenCalledTimes(1);

    // [P1-MAJOR-P07-CALLIT]: Vol. 1 win copy reflects exact remaining bolts (wrongGuesses=1 -> "Five bolts held")
    const vol1Puzzle: HangmanData = { ...SAMPLE_HANGMAN, id: 'p07-hangman-ringmaster' };
    act(() => {
      root.render(
        React.createElement(HangmanView, {
          key: 'vol1-5-bolts',
          puzzle: vol1Puzzle,
          savedState: { ...afterWin, wrongGuesses: 1, status: 'won' },
          solved: true,
          viewportMode: 'portrait',
          keyboardChannel: liveChannel,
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
    expect(container.textContent).toContain('Five bolts held');
    expect(container.textContent).not.toContain('All six bolts held');

    // [P1-MAJOR-V3P08-OCTOPUS-LOSS-COPY] + [P0-VETO4-LANDSCAPE-SOLVED-STAMP-SYSTEMIC] + [P0-VETO4-V3P08-MIDWORD-WRAP-844]:
    // Vol. 3 Hangman loss uses Conservatory copy (zero octopus leak), Landscape renders horizontal row,
    // and long category "IMPROVISATION" NEVER breaks mid-word!
    const vol3Puzzle: HangmanData = {
      ...SAMPLE_HANGMAN,
      id: 'v3-p08-hangman',
      entries: [
        { ...SAMPLE_HANGMAN.entries[0], category: 'IMPROVISATION' },
      ],
    };
    const onVol3Strip = vi.fn();
    act(() => {
      root.render(
        React.createElement(HangmanView, {
          key: 'vol3-loss-landscape',
          puzzle: vol3Puzzle,
          savedState: { ...afterMiss, wrongGuesses: 6, status: 'lost' },
          solved: false,
          viewportMode: 'landscape',
          keyboardChannel: liveChannel,
          onStateChange: vi.fn(),
          onKeyboardSpecChange: vi.fn(),
          onCapabilitiesChange: vi.fn(),
          onContextStripChange: onVol3Strip,
          onPlayFoley: vi.fn(),
          onSolved: vi.fn(),
          registerHandle: vi.fn(),
        }),
      );
    });
    const stage = container.querySelector('[data-hangman-stage="true"]') as HTMLElement;
    expect(stage.style.flexDirection).toBe('row');
    const catEl = container.querySelector('[data-hangman-category="true"]') as HTMLElement;
    expect(catEl.style.whiteSpace).toBe('nowrap');
    expect(catEl.style.wordBreak).toBe('normal');
    expect(container.textContent).toContain('Needle skipped! The brass horn kept the secret');
    expect(container.textContent?.toLowerCase()).not.toContain('octopus');

    // Verify won state maps long "IMPROVISATION" to compact "IMPROV" in Context Strip (zero mid-word wrap)
    act(() => {
      root.render(
        React.createElement(HangmanView, {
          key: 'vol3-won-landscape',
          puzzle: vol3Puzzle,
          savedState: { ...afterWin, status: 'won' },
          solved: true,
          viewportMode: 'landscape',
          keyboardChannel: liveChannel,
          onStateChange: vi.fn(),
          onKeyboardSpecChange: vi.fn(),
          onCapabilitiesChange: vi.fn(),
          onContextStripChange: onVol3Strip,
          onPlayFoley: vi.fn(),
          onSolved: vi.fn(),
          registerHandle: vi.fn(),
        }),
      );
    });
    expect(onVol3Strip.mock.calls.at(-1)?.[0]?.label).toBe('IMPROV');

    act(() => root.unmount());
    container.remove();
  });
});
