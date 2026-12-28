import { describe, expect, it } from 'vitest';
import type {
  ConnectionsData,
  HangmanData,
  MiniCrosswordData,
  MurdleData,
  NonogramData,
  RebusData,
  WordleData,
  WordSearchData,
} from '../../src/contracts';
import vol1WordleRaw from '../../public/puzzles/vol1/p05-wordle.json';
import v3MiniRaw from '../../public/puzzles/vol3/v3-p01-mini-crossword.json';
import v3NonogramRaw from '../../public/puzzles/vol3/v3-p04-nonogram.json';
import v3WordleRaw from '../../public/puzzles/vol3/v3-p05-wordle.json';
import v3ConnectionsRaw from '../../public/puzzles/vol3/v3-p06-connections.json';
import v3MurdleRaw from '../../public/puzzles/vol3/v3-p07-murdle.json';
import v3HangmanRaw from '../../public/puzzles/vol3/v3-p08-hangman.json';
import v3RebusRaw from '../../public/puzzles/vol3/v3-p09-rebus.json';
import v3ClassicRaw from '../../public/puzzles/vol3/v3-p10-classic-crossword.json';
import v3WordSearchRaw from '../../public/puzzles/vol3/v3-p12-word-search.json';
import v4WordleRaw from '../../public/puzzles/vol4/v4-p05-wordle.json';
import v5WordleRaw from '../../public/puzzles/vol5/v5-p05-wordle.json';
import v6WordleRaw from '../../public/puzzles/vol6/v6-p05-wordle.json';
import v7WordleRaw from '../../public/puzzles/vol7/v7-p05-wordle.json';
import v8WordleRaw from '../../public/puzzles/vol8/v8-p05-wordle.json';
import v9WordleRaw from '../../public/puzzles/vol9/v9-p05-wordle.json';
import v10WordleRaw from '../../public/puzzles/vol10/v10-p05-wordle.json';
import {
  getClassicCrosswordReplayPool,
  getConnectionsReplayPool,
  getHangmanReplayData,
  getMiniCrosswordReplayPool,
  getMurdleReplayPool,
  getNonogramReplayPool,
  getRebusReplayPool,
  getWordleReplayData,
  getWordSearchReplayPool,
} from '../../src/puzzles/shared/vol1ReplayBank';
import { getVol3WordleData } from '../../src/puzzles/shared/vol3ReplayBank';
import {
  ANTHOLOGY_VAULT_CODES,
  isAnthologyVaultCode,
} from '../../src/puzzles/shared/vaultWordGuard';

describe('Issue No. 03 (Gramophone Conservatory) Replay Wiring & Anthology Vault-Code Guard', () => {
  it('resolves ALL 9 replayable Vol. 3 puzzle payloads cleanly to unique multi-board/multi-round pools', () => {
    const miniPool = getMiniCrosswordReplayPool(v3MiniRaw as unknown as MiniCrosswordData);
    expect(miniPool.length).toBeGreaterThanOrEqual(3);
    expect(new Set(miniPool.map((b) => b.id)).size).toBe(miniPool.length);

    const classicPool = getClassicCrosswordReplayPool(v3ClassicRaw as unknown as MiniCrosswordData);
    expect(classicPool.length).toBeGreaterThanOrEqual(2);
    expect(new Set(classicPool.map((b) => b.id)).size).toBe(classicPool.length);

    const nonoPool = getNonogramReplayPool(v3NonogramRaw as unknown as NonogramData);
    expect(nonoPool.length).toBeGreaterThanOrEqual(3);
    expect(new Set(nonoPool.map((b) => b.id)).size).toBe(nonoPool.length);

    const connPool = getConnectionsReplayPool(v3ConnectionsRaw as unknown as ConnectionsData);
    expect(connPool.length).toBeGreaterThanOrEqual(3);
    expect(new Set(connPool.map((b) => b.id)).size).toBe(connPool.length);
    for (const board of connPool) {
      expect(board.groups).toHaveLength(4);
      expect(board.initialOrder).toHaveLength(16);
    }

    const murdlePool = getMurdleReplayPool(v3MurdleRaw as unknown as MurdleData);
    expect(murdlePool.length).toBeGreaterThanOrEqual(3);
    expect(new Set(murdlePool.map((b) => b.id)).size).toBe(murdlePool.length);
    for (const c of murdlePool) {
      expect(c.suspects.every((s) => Boolean(s.shortLabel?.trim() || s.name?.trim()))).toBe(true);
      expect(c.items.every((it) => Boolean(it.shortLabel?.trim() || it.name?.trim()))).toBe(true);
      expect(c.locations.every((loc) => Boolean(loc.shortLabel?.trim() || loc.name?.trim()))).toBe(true);
    }

    const hangmanData = getHangmanReplayData(v3HangmanRaw as unknown as HangmanData);
    expect(hangmanData.entries.length).toBeGreaterThanOrEqual(19);
    expect(new Set(hangmanData.entries.map((e) => e.id)).size).toBe(hangmanData.entries.length);
    expect(new Set(hangmanData.entries.map((e) => e.phrase.toUpperCase())).size).toBe(
      hangmanData.entries.length,
    );

    const rebusPool = getRebusReplayPool(v3RebusRaw as unknown as RebusData);
    expect(rebusPool.length).toBeGreaterThanOrEqual(2);
    expect(new Set(rebusPool.map((b) => b.id)).size).toBe(rebusPool.length);
    expect(rebusPool[1].items.length).toBeGreaterThanOrEqual(2);

    const wsPool = getWordSearchReplayPool(v3WordSearchRaw as unknown as WordSearchData);
    expect(wsPool.length).toBeGreaterThanOrEqual(3);
    expect(new Set(wsPool.map((b) => b.id)).size).toBe(wsPool.length);

    const v3Wordle = getWordleReplayData(v3WordleRaw as unknown as WordleData);
    expect(v3Wordle.entries.length).toBeGreaterThanOrEqual(16);
    expect(new Set(v3Wordle.entries.map((e) => e.word.toUpperCase())).size).toBe(v3Wordle.entries.length);
  });

  it('guarantees ZERO Back-Cover Vault code collisions across ALL live Wordle replay pools (Vols 1 & 3–10) while preserving them in allowedGuesses', () => {
    const allLiveWordles: WordleData[] = [
      vol1WordleRaw,
      v3WordleRaw,
      v4WordleRaw,
      v5WordleRaw,
      v6WordleRaw,
      v7WordleRaw,
      v8WordleRaw,
      v9WordleRaw,
      v10WordleRaw,
    ] as unknown as WordleData[];

    for (const raw of allLiveWordles) {
      const resolved = getWordleReplayData(raw);
      expect(resolved.entries.length).toBeGreaterThan(0);

      const secretWords = resolved.entries.map((e) => e.word.trim().toUpperCase());
      const vaultCollisions = secretWords.filter((w) => isAnthologyVaultCode(w));
      expect(vaultCollisions, `${raw.id} leaked vault codes into secret entries`).toEqual([]);

      const allowedSet = new Set(resolved.allowedGuesses.map((w) => w.trim().toUpperCase()));
      for (const word of secretWords) {
        expect(allowedSet.has(word), `${raw.id} secret target ${word} missing from allowedGuesses`).toBe(true);
      }
      // Every stripped vault word (and all 10 codes on full-dictionary volumes) stays a valid player guess
      if (raw.id === 'p05-wordle' || raw.id === 'v3-p05-wordle') {
        for (const code of ANTHOLOGY_VAULT_CODES) {
          expect(allowedSet.has(code), `${raw.id} missing vault code ${code} in allowedGuesses`).toBe(true);
        }
      }
    }
  });

  it('strips all 10 anthology vault codes if injected into Vol. 1 or Vol. 3 Wordle payloads while keeping them guessable', () => {
    const injectedEntries = [
      ...ANTHOLOGY_VAULT_CODES.map((code) => ({ word: code, definition: `Injected vault code ${code}` })),
      { word: 'BRASS', definition: 'Polished golden alloy.' },
      { word: 'FLUTE', definition: 'Silver woodwind.' },
    ];

    const v1Injected: WordleData = {
      id: 'p05-wordle',
      kind: 'wordle',
      title: 'Injected Vol 1',
      subtitle: 'Vault guard test',
      wordLength: 5,
      maxGuesses: 6,
      entries: injectedEntries,
      allowedGuesses: ['BRASS', 'FLUTE'],
    };

    const v3Injected: WordleData = {
      ...v1Injected,
      id: 'v3-p05-wordle',
      title: 'Injected Vol 3',
    };

    for (const res of [getWordleReplayData(v1Injected), getVol3WordleData(v3Injected)]) {
      const secrets = new Set(res.entries.map((e) => e.word.toUpperCase()));
      const allowed = new Set(res.allowedGuesses.map((w) => w.toUpperCase()));
      expect(secrets.has('BRASS')).toBe(true);
      expect(secrets.has('FLUTE')).toBe(true);
      for (const code of ANTHOLOGY_VAULT_CODES) {
        expect(secrets.has(code)).toBe(false);
        expect(allowed.has(code)).toBe(true);
      }
    }
  });
});
