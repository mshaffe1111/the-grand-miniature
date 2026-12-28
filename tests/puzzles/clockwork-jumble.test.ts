// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import type { KeyboardEventPayload, KeyboardInputChannel, PuzzleEngineHandle } from '../../src/contracts';
import { ClockworkJumbleView } from '../../src/puzzles/clockwork-jumble/ClockworkJumbleView';
import {
  appendJumbleChar,
  applyJumbleHint,
  backspaceJumble,
  computeJumbleKeyboardStates,
  computeJumbleProgressPercent,
  createInitialJumbleState,
  getCanonicalPunchlineLetters,
  getClockworkJumbleSeedPool,
  getUnlockedCircledGears,
  redoJumble,
  setJumbleFocus,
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
  it('verifies all 32 live sets (cj-01..cj-32) have exact anagram parity, circled-letter punchline parity, and solve to 100%', () => {
    const pool = getClockworkJumbleSeedPool();
    expect(pool).toHaveLength(32);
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

  it('[P0-VETO4-ARC05] locks Hint slots (skipping redundant typed prefix), filters QWERTY keyStates, rejects impossible letters, stacks >=40px tiles, and cleanly resets on Play Again', () => {
    const [set] = getClockworkJumbleSeedPool(); // cj-01-seconds: CAMEL, SCENE, SPLINT, MELODY

    // 1. Engine Hint-lock + redundant prefix skip + Backspace protection + impossible letter rejection
    let s = createInitialJumbleState(set, 0);
    s = setJumbleFocus(s, set, { kind: 'word', wordIndex: 1 }); // SCENE (EENSC)

    // Press Hint -> reveals 'S' at index 0 and locks slot 0
    const hintRes = applyJumbleHint(s, set);
    expect(hintRes.revealedChar).toBe('S');
    expect(hintRes.state.wordInputs[1]).toBe('S');
    expect(hintRes.state.lockedWordSlots[1]).toEqual([0]);
    s = hintRes.state;

    // Backspace MUST NOT erase hint-locked slot 0 ('S')
    const afterBs = backspaceJumble(s, false);
    expect(afterBs.wordInputs[1]).toBe('S');
    expect(backspaceJumble(s, true).wordInputs[1]).toBe('S');

    // Keyboard letter filtering: remaining pool for SCENE after 'S' is {E:2, N:1, C:1}
    const ks = computeJumbleKeyboardStates(s, set);
    expect(ks['E']).toBeUndefined();
    expect(ks['N']).toBeUndefined();
    expect(ks['C']).toBeUndefined();
    expect(ks['S']).toBe('absent'); // Already used in slot 0!
    expect(ks['Z']).toBe('absent');
    expect(ks['Q']).toBe('absent');

    // Impossible letter ('Z') is rejected cleanly without mutating wordInputs
    const badRes = appendJumbleChar(s, set, 'Z');
    expect(badRes.outcome).toEqual({ kind: 'invalid-letter', char: 'Z', target: 1 });
    expect(badRes.state.wordInputs[1]).toBe('S');

    // Typing full 'SCENE' after Hint revealed 'S' skips redundant 'S' and solves SCENE (NEVER 'SSCEN'!)
    for (const ch of 'SCENE') {
      s = appendJumbleChar(s, set, ch).state;
    }
    expect(s.solvedWordIndices).toContain(1);
    expect(s.wordInputs[1]).toBe('SCENE');

    // 2. DOM layout (stacked >=40px tiles on portrait/tight/landscape), Hint-locked gold slot, QWERTY keyStates, and Play Again reset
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
    const onStateChange = vi.fn();
    const onKeyboardSpecChange = vi.fn();
    const onCapabilitiesChange = vi.fn();
    const onSolved = vi.fn();
    let handle: PuzzleEngineHandle | null = null;

    const renderView = (viewportMode: 'portrait' | 'portrait-tight' | 'landscape', saved: typeof s | null, solvedProp = false) => {
      act(() => {
        root.render(
          React.createElement(ClockworkJumbleView, {
            puzzle: set,
            savedState: saved,
            solved: solvedProp,
            viewportMode,
            keyboardChannel: channel,
            onStateChange,
            onKeyboardSpecChange,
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

    renderView('portrait', null);

    // Stacked column stage with vertical scroll safety & zero horizontal overflow
    const stage = container.querySelector<HTMLElement>('[data-jumble-stage="true"]')!;
    expect(stage.style.flexDirection).toBe('column');
    expect(stage.style.overflowY).toBe('auto');
    expect(stage.style.overflowX).toBe('hidden');

    // Row 2 (SPLINT, 6 letters) stacks tiles ABOVE slots with generous >= 40px tap targets
    const row2 = container.querySelector<HTMLElement>('[data-jumble-row="2"]')!;
    expect(row2.style.flexDirection).toBe('column');
    const tile20 = container.querySelector<HTMLButtonElement>('[data-jumble-tile="2:0"]')!;
    expect(parseInt(tile20.style.width, 10)).toBeGreaterThanOrEqual(40);
    expect(parseInt(tile20.style.height, 10)).toBeGreaterThanOrEqual(40);

    // Check portrait-tight & landscape also use column layout with >=40px tile width; portrait-tight compacts vertical tile/slot height cleanly so Row 4 & pun setup + blanks fit above the fold!
    renderView('portrait-tight', null);
    const tightTile = container.querySelector<HTMLButtonElement>('[data-jumble-tile="3:0"]')!;
    expect(parseInt(tightTile.style.width, 10)).toBeGreaterThanOrEqual(40);
    expect(parseInt(tightTile.style.height, 10)).toBeLessThanOrEqual(30);
    const tightSlot = container.querySelector<HTMLElement>('[data-jumble-slot="3:0"]')!;
    expect(parseInt(tightSlot.style.height, 10)).toBeLessThanOrEqual(26);
    const tightPunSlot = container.querySelector<HTMLElement>('[data-jumble-punchline-slots="true"] span')!;
    expect(parseInt(tightPunSlot.style.height, 10)).toBeLessThanOrEqual(24);
    renderView('landscape', null);
    expect(container.querySelector<HTMLElement>('[data-jumble-stage="true"]')!.style.flexDirection).toBe('column');

    // Switch back to portrait, press Hint on word 0 (CAMEL), verify DOM hint-locked gold slot & QWERTY filtering
    renderView('portrait', null);
    act(() => handle!.requestHint());
    const lockedSlot = container.querySelector<HTMLElement>('[data-jumble-slot="0:0"]')!;
    expect(lockedSlot.getAttribute('data-hint-locked')).toBe('true');
    const latestSpec = onKeyboardSpecChange.mock.calls.at(-1)?.[0];
    expect(latestSpec?.keyStates?.['Z']).toBe('absent');
    expect(latestSpec?.keyStates?.['C']).toBe('absent');
    expect(latestSpec?.keyStates?.['A']).toBeUndefined();

    // Typing impossible 'Z' via channel shows notice and does not alter input
    act(() => channel.emit({ type: 'char', value: 'Z' }));
    expect(container.querySelector('[data-jumble-notice="true"]')?.textContent).toContain('"Z"');

    // Complete all 4 words + punchline (retyping 'CAMEL' skips locked 'C'!)
    for (const w of set.words) {
      act(() => {
        for (const ch of w.word) channel.emit({ type: 'char', value: ch });
      });
    }
    act(() => {
      for (const ch of getCanonicalPunchlineLetters(set)) channel.emit({ type: 'char', value: ch });
    });
    expect(onSolved).toHaveBeenCalledTimes(1);
    expect(onCapabilitiesChange.mock.calls.at(-1)?.[0]?.canHint).toBe(false);

    // Play Again via handle.reset() -> completely resets all 4 words + punchline + canHint: true + emits 0%
    act(() => handle!.reset());
    const [resetState, resetPct] = onStateChange.mock.calls.at(-1)!;
    expect(resetPct).toBe(0);
    expect(resetState.solved).toBe(false);
    expect(resetState.solvedWordIndices).toEqual([]);
    expect(resetState.wordInputs).toEqual(['', '', '', '']);
    expect(resetState.punchlineInput).toBe('');
    expect(resetState.lockedWordSlots).toEqual([[], [], [], []]);
    expect(onCapabilitiesChange.mock.calls.at(-1)?.[0]?.canHint).toBe(true);

    // Re-solving after reset fires onSolved a second time (solvedFiredRef was reset!)
    for (const w of set.words) {
      act(() => {
        for (const ch of w.word) channel.emit({ type: 'char', value: ch });
      });
    }
    act(() => {
      for (const ch of getCanonicalPunchlineLetters(set)) channel.emit({ type: 'char', value: ch });
    });
    expect(onSolved).toHaveBeenCalledTimes(2);

    // Also verify savedState: solved -> null cleanly resets and emits 0%
    const solvedPayload = onStateChange.mock.calls.at(-1)![0];
    renderView('portrait', solvedPayload, true);
    renderView('portrait', null, true);
    const [nullResetState, nullResetPct] = onStateChange.mock.calls.at(-1)!;
    expect(nullResetPct).toBe(0);
    expect(nullResetState.solved).toBe(false);
    expect(nullResetState.solvedWordIndices).toEqual([]);
    expect(onCapabilitiesChange.mock.calls.at(-1)?.[0]?.canHint).toBe(true);

    act(() => root.unmount());
    container.remove();
  });

  it('skips redundant Hint-locked prefixes even on duplicate-letter words (PAPER, MEMORY, SCENE×3, SECONDS punchline) while rejecting mid-word invalid letters', () => {
    const pool = getClockworkJumbleSeedPool();
    const setSeconds = pool.find((p) => p.id === 'cj-01-seconds')!; // SCENE, punchline SECONDS
    const setTakeFive = pool.find((p) => p.id === 'cj-03-take-five')!; // PAPER
    const setOvertime = pool.find((p) => p.id === 'cj-05-overtime')!; // MEMORY

    // 1. PAPER (duplicate starting 'P'): Hint locks 'P', typing full 'PAPER' solves cleanly (NEVER 'PPAER')!
    let sPaper = createInitialJumbleState(setTakeFive, 0);
    sPaper = setJumbleFocus(sPaper, setTakeFive, { kind: 'word', wordIndex: 1 }); // PAPER
    sPaper = applyJumbleHint(sPaper, setTakeFive).state;
    expect(sPaper.wordInputs[1]).toBe('P');
    for (const ch of 'PAPER') {
      sPaper = appendJumbleChar(sPaper, setTakeFive, ch).state;
    }
    expect(sPaper.solvedWordIndices).toContain(1);
    expect(sPaper.wordInputs[1]).toBe('PAPER');

    // 1b. PAPER: Hint locks 'P', typing ONLY remaining 'APER' ALSO solves cleanly!
    let sPaperTail = createInitialJumbleState(setTakeFive, 0);
    sPaperTail = setJumbleFocus(sPaperTail, setTakeFive, { kind: 'word', wordIndex: 1 });
    sPaperTail = applyJumbleHint(sPaperTail, setTakeFive).state;
    for (const ch of 'APER') {
      sPaperTail = appendJumbleChar(sPaperTail, setTakeFive, ch).state;
    }
    expect(sPaperTail.solvedWordIndices).toContain(1);

    // 2. MEMORY (duplicate starting 'M'): Hint locks 'M', typing full 'MEMORY' solves cleanly!
    let sMem = createInitialJumbleState(setOvertime, 0);
    sMem = setJumbleFocus(sMem, setOvertime, { kind: 'word', wordIndex: 2 }); // MEMORY
    sMem = applyJumbleHint(sMem, setOvertime).state;
    expect(sMem.wordInputs[2]).toBe('M');
    for (const ch of 'MEMORY') {
      sMem = appendJumbleChar(sMem, setOvertime, ch).state;
    }
    expect(sMem.solvedWordIndices).toContain(2);
    expect(sMem.wordInputs[2]).toBe('MEMORY');

    // 3. SCENE with 3 Hints ('SCE' locked, duplicate 'E'): typing full 'SCENE' solves cleanly (NEVER 'SCEEN')!
    let sScene = createInitialJumbleState(setSeconds, 0);
    sScene = setJumbleFocus(sScene, setSeconds, { kind: 'word', wordIndex: 1 });
    sScene = applyJumbleHint(sScene, setSeconds).state;
    sScene = applyJumbleHint(sScene, setSeconds).state;
    sScene = applyJumbleHint(sScene, setSeconds).state;
    expect(sScene.wordInputs[1]).toBe('SCE');
    for (const ch of 'SCENE') {
      sScene = appendJumbleChar(sScene, setSeconds, ch).state;
    }
    expect(sScene.solvedWordIndices).toContain(1);
    expect(sScene.wordInputs[1]).toBe('SCENE');

    // 4. Mid-word exhausted letter after Hint ('S' locked -> type 'C' -> type 'S' again) rejects as invalid-letter!
    let sMid = createInitialJumbleState(setSeconds, 0);
    sMid = setJumbleFocus(sMid, setSeconds, { kind: 'word', wordIndex: 1 });
    sMid = applyJumbleHint(sMid, setSeconds).state; // 'S' locked
    sMid = appendJumbleChar(sMid, setSeconds, 'C').state; // 'SC'
    const midBad = appendJumbleChar(sMid, setSeconds, 'S');
    expect(midBad.outcome).toEqual({ kind: 'invalid-letter', char: 'S', target: 1 });

    // 5. Punchline SECONDS (duplicate starting 'S'): solve 4 words, Hint locks 'S', typing full 'SECONDS' solves cleanly!
    let sPunch = createInitialJumbleState(setSeconds, 0);
    for (const w of setSeconds.words) {
      for (const ch of w.word) sPunch = appendJumbleChar(sPunch, setSeconds, ch).state;
    }
    expect(sPunch.focus.kind).toBe('punchline');
    sPunch = applyJumbleHint(sPunch, setSeconds).state;
    expect(sPunch.punchlineInput).toBe('S');
    for (const ch of 'SECONDS') {
      sPunch = appendJumbleChar(sPunch, setSeconds, ch).state;
    }
    expect(sPunch.solved).toBe(true);
  });

  it('[P0-VETO4-360-JUMBLE] hides locked ? circled-gear bank tray on portrait-tight while unscrambling words and expands it on punchline focus', () => {
    const [set] = getClockworkJumbleSeedPool();
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    act(() => {
      root.render(
        React.createElement(ClockworkJumbleView, {
          puzzle: set,
          savedState: null,
          solved: false,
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

    // While unscrambling words on 360x660 portrait-tight, the locked '?' bank coins stay hidden (zero bottom clip!)
    expect(container.querySelector('[data-jumble-punchline-card="true"]')).not.toBeNull();
    expect(container.querySelectorAll('[data-bank-gear]')).toHaveLength(0);

    // Tapping the punchline slots focuses the punchline and immediately expands the circled-gear tray!
    const punchSlots = container.querySelector<HTMLDivElement>('[data-jumble-punchline-slots="true"]')!;
    act(() => {
      punchSlots.click();
    });
    expect(container.querySelectorAll('[data-bank-gear]').length).toBeGreaterThan(0);

    act(() => root.unmount());
    container.remove();
  });
});
