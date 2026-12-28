import { describe, expect, it } from 'vitest';
import type { CryptogramData } from '../../src/contracts';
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
});
