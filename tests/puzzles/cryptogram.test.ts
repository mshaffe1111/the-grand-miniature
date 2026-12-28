// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import type { CryptogramData, KeyboardInputChannel } from '../../src/contracts';
import { CryptogramView } from '../../src/puzzles/cryptogram/CryptogramView';
import {
  advanceCryptogramEntry,
  applyCryptogramHint,
  assignCryptogramLetter,
  clearActiveCryptogramLetter,
  computeCryptogramKeyboardStates,
  computeCryptogramProgressPercent,
  createInitialCryptogramState,
  findDuplicatePlainMappings,
  isCryptogramEntrySolved,
  redoCryptogram,
  selectCipherLetter,
  undoCryptogram,
} from '../../src/puzzles/cryptogram/engine';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const NOOP_CHANNEL: KeyboardInputChannel = {
  subscribe: () => () => undefined,
  emit: () => undefined,
};

const SAMPLE_CRYPTO: CryptogramData = {
  id: 'test-cryptogram',
  kind: 'cryptogram',
  title: 'Pressman Quotes',
  subtitle: 'Crack the monoalphabetic substitution.',
  entries: [
    {
      id: 'q1',
      author: 'Ada Press',
      plaintext: 'INK ON',
      ciphertext: 'JOL PO', // I->J, N->O, K->L, O->P (0 fixed points!)
      starterLetters: ['I'],
      hint: 'Every book starts with it.',
    },
    {
      id: 'q2',
      author: 'M. Serif',
      plaintext: 'READ',
      ciphertext: 'SFBE',
      starterLetters: ['R'],
      hint: 'Page verb.',
    },
  ],
};

describe('Cryptogram Engine (Simultaneous Decode & Duplicate Conflicts)', () => {
  it('pre-reveals starter letters, locks them, and fills every matching cipher occurrence simultaneously', () => {
    let s = createInitialCryptogramState(SAMPLE_CRYPTO, 0);
    // Starter 'I' revealed cipher 'J' -> 'I' and locked 'J'
    expect(s.mappings['J']).toBe('I');
    expect(s.lockedCipherLetters).toContain('J');
    expect(s.activeCipherLetter).toBe('O'); // Next open cipher letter ('N')

    // Assigning 'N' to cipher 'O' decodes BOTH occurrences of 'O' simultaneously and auto-advances to 'L'!
    s = assignCryptogramLetter(s, SAMPLE_CRYPTO, 'N');
    expect(s.mappings['O']).toBe('N');
    expect(s.activeCipherLetter).toBe('L');

    // Assigning duplicate 'N' to 'L' flags 'N' in duplicate conflicts without crashing
    s = assignCryptogramLetter(s, SAMPLE_CRYPTO, 'N');
    expect(findDuplicatePlainMappings(s.mappings).has('N')).toBe(true);
    expect(computeCryptogramKeyboardStates(s)['N']).toBe('present');

    // Undo / Redo & Clear active
    const u = undoCryptogram(s);
    expect(u.mappings['L']).toBeUndefined();
    const r = redoCryptogram(u);
    expect(r.mappings['L']).toBe('N');
    const cleared = clearActiveCryptogramLetter(selectCipherLetter(r, SAMPLE_CRYPTO, 'L'), SAMPLE_CRYPTO);
    expect(cleared.mappings['L']).toBeUndefined();
  });

  it('solves via hints/entries and advances cleanly across multiple quotes', () => {
    let s = createInitialCryptogramState(SAMPLE_CRYPTO, 0);
    s = applyCryptogramHint(s, SAMPLE_CRYPTO).state; // O -> N
    s = applyCryptogramHint(s, SAMPLE_CRYPTO).state; // L -> K
    s = applyCryptogramHint(s, SAMPLE_CRYPTO).state; // P -> O
    expect(isCryptogramEntrySolved(s, SAMPLE_CRYPTO)).toBe(true);
    expect(computeCryptogramProgressPercent(s, SAMPLE_CRYPTO)).toBe(100);
    expect(s.solvedEntryIds).toContain('q1');

    const s2 = advanceCryptogramEntry(s, SAMPLE_CRYPTO);
    expect(s2.entryIndex).toBe(1);
    expect(s2.mappings['S']).toBe('R');
    expect(s2.solvedEntryIds).toContain('q1');
  });

  it('[P0-VETO4-V2P07-CLIP] supports Smart Backspace (steps back from empty auto-advanced cell and erases previous filled cell), flex-start scroll alignment, and >=30px tiles', () => {
    // 1. Smart Backspace engine test
    let s = createInitialCryptogramState(SAMPLE_CRYPTO, 0);
    // Starter 'J' -> 'I' is locked; activeCipherLetter is 'O'
    expect(s.activeCipherLetter).toBe('O');
    // Assign 'N' to 'O' -> auto-advances to empty 'L'
    s = assignCryptogramLetter(s, SAMPLE_CRYPTO, 'N');
    expect(s.mappings['O']).toBe('N');
    expect(s.activeCipherLetter).toBe('L');
    expect(s.mappings['L']).toBeUndefined();

    // Pressing Backspace ONCE on empty 'L' steps back to 'O' AND erases 'O' immediately!
    const afterSmartBs = clearActiveCryptogramLetter(s, SAMPLE_CRYPTO);
    expect(afterSmartBs.activeCipherLetter).toBe('O');
    expect(afterSmartBs.mappings['O']).toBeUndefined();
    // Locked starter 'J' is NEVER erased by subsequent Backspace
    const afterSecondBs = clearActiveCryptogramLetter(afterSmartBs, SAMPLE_CRYPTO);
    expect(afterSecondBs.mappings['J']).toBe('I');

    // 2. CryptogramView DOM test across portrait, portrait-tight, and landscape
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    const renderMode = (viewportMode: 'portrait' | 'portrait-tight' | 'landscape') => {
      act(() => {
        root.render(
          React.createElement(CryptogramView, {
            puzzle: SAMPLE_CRYPTO,
            savedState: null,
            solved: false,
            viewportMode,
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
    };

    for (const mode of ['portrait', 'portrait-tight', 'landscape'] as const) {
      renderMode(mode);
      const scrollEl = container.querySelector<HTMLElement>('[data-cryptogram-scroll="true"]')!;
      // NEVER justifyContent: 'center' on overflow-y: auto container (prevents top-line negative y clipping!)
      expect(scrollEl.style.justifyContent).toBe('flex-start');
      expect(scrollEl.style.overflowY).toBe('auto');

      const tile = container.querySelector<HTMLButtonElement>('[data-cryptogram-tile]')!;
      expect(parseInt(tile.style.width, 10)).toBeGreaterThanOrEqual(30);
    }

    act(() => root.unmount());
    container.remove();
  });

  it('fits long 10-letter punctuated and 11-letter words strictly inside inner tray budget on 360×660 and 390×844 without horizontal overflow', () => {
    const LONG_WORD_CRYPTO: CryptogramData = {
      id: 'test-long-crypto',
      kind: 'cryptogram',
      title: 'Long Word Cipher',
      subtitle: 'Verify zero horizontal overflow on 10–11 letter words.',
      entries: [
        {
          id: 'long-1',
          author: 'Watchmaker',
          plaintext: 'SUNGLASSES. CLOCKTOWERS',
          ciphertext: 'KVZBUWKKDK. ABQOFEBZNHL',
          starterLetters: ['E'],
          hint: 'Long words stay inside tray.',
        },
      ],
    };

    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    const checkFit = (viewportMode: 'portrait-tight' | 'portrait', maxInnerPx: number) => {
      act(() => {
        root.render(
          React.createElement(CryptogramView, {
            puzzle: LONG_WORD_CRYPTO,
            savedState: null,
            solved: false,
            viewportMode,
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
      const tile = container.querySelector<HTMLButtonElement>('[data-cryptogram-tile]')!;
      const w = parseInt(tile.style.width, 10);
      // 11-letter word + 10*2px gaps MUST fit strictly inside tray budget!
      expect(11 * w + 10 * 2).toBeLessThanOrEqual(maxInnerPx);
      // 10-letter + punctuation (~12px) + 10*2px gaps MUST fit strictly inside tray budget!
      expect(10 * w + 10 * 2 + 12).toBeLessThanOrEqual(maxInnerPx);
    };

    checkFit('portrait-tight', 298);
    checkFit('portrait', 315);

    act(() => root.unmount());
    container.remove();
  });
});
