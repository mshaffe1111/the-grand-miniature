/**
 * Sprint 5–7 Zero-Initial-Boot Lazy Replay Loader (`2,058+` Unique Live Boards at `+0 kB` to `index`).
 *
 * Dynamically imports 21 dedicated `< 95 kB` lazy chunks strictly on demand:
 *  - Wave 5: `wave5a` (pack7), `wave5b` (pack8), `wave5c` (pack9), `pack11`
 *  - Wave 6: `wave6a` (pack12), `wave6b` (pack13), `wave6c` (pack14), `wave6d` (pack16)
 *  - Wave 7: `wave7a` (pack17), `wave7b` (pack18), `wave7c` (pack19)
 *  - Arcade I/II: `arcade1Wave1` (pack21), `arcade2Wave1` (pack20), `arcade2Wave2` (pack24)
 *  - Wave 8: `wave8a` (pack22), `wave8b` (pack23 Logic 44.3 kB), `wave8c` (pack23 Prose 56.4 kB)
 *  - Wave 9: `wave9a` (pack25 Grand Milestone +80 boards)
 *  - Wave 10: `wave10a` (pack26 +76 Arcade I), `wave10b` (pack27 Logic +40), `wave10c` (pack27 Prose +20)
 *
 * Every per-engine aggregator resolves via deterministic `Promise.all([...])` + ID dedupe
 * so out-of-order network resolution can NEVER shift board indices (Pass 38 save-bleed invariant!).
 */

import { useEffect, useState } from 'react';
import type {
  ClockworkBridgesData,
  ClockworkJumbleData,
  CodewordData,
  ConnectionsData,
  CrossWordleData,
  CryptogramData,
  GildedCalcudokuData,
  HangmanEntry,
  LanternGalleryData,
  LetterWheelHive,
  MazeZipData,
  MiniCrosswordData,
  MurdleData,
  NonogramData,
  QueensData,
  RebusData,
  SudokuData,
  WordLadderData,
  WordleEntry,
  WordSearchData,
} from '../../contracts';
import type { BrassFiligreeBoard } from '../brass-filigree/seeds';
import type { GoldenThreadBoard } from '../golden-thread/seeds';
import type { BrassKakuroBoard } from '../brass-kakuro/seeds';
import type { LanternTentsBoard } from '../lantern-tents/seeds';
import type { ClockworkSkyscrapersBoard } from '../clockwork-skyscrapers/seeds';
import type { StarlightBattleBoard } from '../starlight-battle/seeds';
import type { ClockworkTectonicBoard } from '../clockwork-tectonic/seeds';
import type { BrassHitoriBoard } from '../brass-hitori/seeds';
import type { BrassNurikabeBoard } from '../brass-nurikabe/seeds';

type Wave5aMod = typeof import('./wave5aLazy');
type Wave5bMod = typeof import('./wave5bLazy');
type Wave5cMod = typeof import('./wave5cLazy');
type Pack11Mod = typeof import('./pack11Lazy');
type Wave6aMod = typeof import('./wave6aLazy');
type Wave6bMod = typeof import('./wave6bLazy');
type Wave6cMod = typeof import('./wave6cLazy');
type Wave6dMod = typeof import('./wave6dLazy');
type Wave7aMod = typeof import('./wave7aLazy');
type Wave7bMod = typeof import('./wave7bLazy');
type Wave7cMod = typeof import('./wave7cLazy');
type Arcade1W1Mod = typeof import('./arcade1Wave1Lazy');
type Arcade2W1Mod = typeof import('./arcade2Wave1Lazy');
type Arcade2W2Mod = typeof import('./arcade2Wave2Lazy');
type Wave8aMod = typeof import('./wave8aLazy');
type Wave8bMod = typeof import('./wave8bLazy');
type Wave8cMod = typeof import('./wave8cLazy');
type Wave9aMod = typeof import('./wave9aLazy');
type Wave10aMod = typeof import('./wave10aLazy');
type Wave10bMod = typeof import('./wave10bLazy');
type Wave10cMod = typeof import('./wave10cLazy');

type CryptogramEntry = CryptogramData['entries'][number];

function makeLazySlot<T>(importer: () => Promise<T>) {
  let cached: T | null = null;
  let pending: Promise<T> | null = null;
  return {
    getCached: (): T | null => cached,
    load: (): Promise<T> => {
      if (cached) return Promise.resolve(cached);
      if (!pending) {
        pending = importer().then((m) => {
          cached = m;
          return m;
        });
      }
      return pending;
    },
  };
}

const slot5a = makeLazySlot<Wave5aMod>(() => import('./wave5aLazy'));
const slot5b = makeLazySlot<Wave5bMod>(() => import('./wave5bLazy'));
const slot5c = makeLazySlot<Wave5cMod>(() => import('./wave5cLazy'));
const slot11 = makeLazySlot<Pack11Mod>(() => import('./pack11Lazy'));
const slot6a = makeLazySlot<Wave6aMod>(() => import('./wave6aLazy'));
const slot6b = makeLazySlot<Wave6bMod>(() => import('./wave6bLazy'));
const slot6c = makeLazySlot<Wave6cMod>(() => import('./wave6cLazy'));
const slot6d = makeLazySlot<Wave6dMod>(() => import('./wave6dLazy'));
const slot7a = makeLazySlot<Wave7aMod>(() => import('./wave7aLazy'));
const slot7b = makeLazySlot<Wave7bMod>(() => import('./wave7bLazy'));
const slot7c = makeLazySlot<Wave7cMod>(() => import('./wave7cLazy'));
const slotArc1W1 = makeLazySlot<Arcade1W1Mod>(() => import('./arcade1Wave1Lazy'));
const slotArc2W1 = makeLazySlot<Arcade2W1Mod>(() => import('./arcade2Wave1Lazy'));
const slotArc2W2 = makeLazySlot<Arcade2W2Mod>(() => import('./arcade2Wave2Lazy'));
const slot8a = makeLazySlot<Wave8aMod>(() => import('./wave8aLazy'));
const slot8b = makeLazySlot<Wave8bMod>(() => import('./wave8bLazy'));
const slot8c = makeLazySlot<Wave8cMod>(() => import('./wave8cLazy'));
const slot9a = makeLazySlot<Wave9aMod>(() => import('./wave9aLazy'));
const slot10a = makeLazySlot<Wave10aMod>(() => import('./wave10aLazy'));
const slot10b = makeLazySlot<Wave10bMod>(() => import('./wave10bLazy'));
const slot10c = makeLazySlot<Wave10cMod>(() => import('./wave10cLazy'));

// Backwards-compatible raw chunk exports
export const loadWave5aModule = slot5a.load;
export const loadWave5bModule = slot5b.load;
export const loadWave5cModule = slot5c.load;
export const loadPack11Module = slot11.load;
export const loadWave6aModule = slot6a.load;
export const loadWave6bModule = slot6b.load;
export const loadWave6cModule = slot6c.load;
export const loadWave6dModule = slot6d.load;
export const loadWave7aModule = slot7a.load;
export const loadWave7bModule = slot7b.load;
export const loadWave7cModule = slot7c.load;
export const loadArcade1Wave1Module = slotArc1W1.load;
export const loadArcade2Wave1Module = slotArc2W1.load;
export const loadArcade2Wave2Module = slotArc2W2.load;
export const loadWave8aModule = slot8a.load;
export const loadWave8bModule = slot8b.load;
export const loadWave8cModule = slot8c.load;
export const loadWave9aModule = slot9a.load;
export const loadWave10aModule = slot10a.load;
export const loadWave10bModule = slot10b.load;
export const loadWave10cModule = slot10c.load;

export const getCachedWave5aModule = slot5a.getCached;
export const getCachedWave5bModule = slot5b.getCached;
export const getCachedWave5cModule = slot5c.getCached;
export const getCachedPack11Module = slot11.getCached;
export const getCachedWave6aModule = slot6a.getCached;
export const getCachedWave6bModule = slot6b.getCached;
export const getCachedWave6cModule = slot6c.getCached;
export const getCachedWave6dModule = slot6d.getCached;
export const getCachedWave7aModule = slot7a.getCached;
export const getCachedWave7bModule = slot7b.getCached;
export const getCachedWave7cModule = slot7c.getCached;
export const getCachedArcade1Wave1Module = slotArc1W1.getCached;
export const getCachedArcade2Wave1Module = slotArc2W1.getCached;
export const getCachedArcade2Wave2Module = slotArc2W2.getCached;
export const getCachedWave8aModule = slot8a.getCached;
export const getCachedWave8bModule = slot8b.getCached;
export const getCachedWave8cModule = slot8c.getCached;
export const getCachedWave9aModule = slot9a.getCached;
export const getCachedWave10aModule = slot10a.getCached;
export const getCachedWave10bModule = slot10b.getCached;
export const getCachedWave10cModule = slot10c.getCached;

function dedupeById<T extends { id: string }>(lists: readonly (readonly T[])[]): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const list of lists) {
    for (const item of list) {
      if (!item?.id || seen.has(item.id)) continue;
      seen.add(item.id);
      out.push(item);
    }
  }
  return out;
}

function dedupeByWord<T extends { word: string }>(lists: readonly (readonly T[])[]): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const list of lists) {
    for (const item of list) {
      const key = item?.word?.trim().toUpperCase();
      if (!key || seen.has(key)) continue;
      seen.add(key);
      out.push(item);
    }
  }
  return out;
}

// ============================================================================
// DETERMINISTIC MULTI-WAVE PER-ENGINE AGGREGATORS (Promise.all strict order!)
// ============================================================================

// 1. Mini & Classic Crosswords: pack7 -> pack12 -> pack17 (+ pack25 & pack27b for Mini, + pack22 for Classic)
export function getCachedLazyCrosswords(kind: 'mini-crossword' | 'classic-crossword'): MiniCrosswordData[] | null {
  const m5a = slot5a.getCached();
  const m6a = slot6a.getCached();
  const m7a = slot7a.getCached();
  if (!m5a || !m6a || !m7a) return null;
  if (kind === 'classic-crossword') {
    const m8a = slot8a.getCached();
    if (!m8a) return null;
    return dedupeById([
      m5a.getWave5ClassicCrosswords(),
      m6a.getWave6aClassicCrosswords(),
      m7a.getWave7aClassicCrosswords(),
      m8a.getWave8aClassicCrosswords(),
    ]);
  }
  const m9a = slot9a.getCached();
  const m10b = slot10b.getCached();
  if (!m9a || !m10b) return null;
  return dedupeById([
    m5a.getWave5MiniCrosswords(),
    m6a.getWave6aMiniCrosswords(),
    m7a.getWave7aMiniCrosswords(),
    m9a.getWave9aMiniCrosswords(),
    m10b.getWave10bMiniCrosswords(),
  ]);
}
export async function loadLazyCrosswords(kind: 'mini-crossword' | 'classic-crossword'): Promise<MiniCrosswordData[]> {
  if (kind === 'classic-crossword') {
    const [m5a, m6a, m7a, m8a] = await Promise.all([slot5a.load(), slot6a.load(), slot7a.load(), slot8a.load()]);
    return dedupeById([
      m5a.getWave5ClassicCrosswords(),
      m6a.getWave6aClassicCrosswords(),
      m7a.getWave7aClassicCrosswords(),
      m8a.getWave8aClassicCrosswords(),
    ]);
  }
  const [m5a, m6a, m7a, m9a, m10b] = await Promise.all([
    slot5a.load(),
    slot6a.load(),
    slot7a.load(),
    slot9a.load(),
    slot10b.load(),
  ]);
  return dedupeById([
    m5a.getWave5MiniCrosswords(),
    m6a.getWave6aMiniCrosswords(),
    m7a.getWave7aMiniCrosswords(),
    m9a.getWave9aMiniCrosswords(),
    m10b.getWave10bMiniCrosswords(),
  ]);
}

// 2. Word Search: pack7 -> pack12 -> pack17 -> pack23c (wave8c)
export function getCachedLazyWordSearches(): WordSearchData[] | null {
  const m5a = slot5a.getCached();
  const m6a = slot6a.getCached();
  const m7a = slot7a.getCached();
  const m8c = slot8c.getCached();
  if (!m5a || !m6a || !m7a || !m8c) return null;
  return dedupeById([
    m5a.getWave5WordSearches(),
    m6a.getWave6aWordSearches(),
    m7a.getWave7aWordSearches(),
    m8c.getWave8cWordSearches(),
  ]);
}
export async function loadLazyWordSearches(): Promise<WordSearchData[]> {
  const [m5a, m6a, m7a, m8c] = await Promise.all([slot5a.load(), slot6a.load(), slot7a.load(), slot8c.load()]);
  return dedupeById([
    m5a.getWave5WordSearches(),
    m6a.getWave6aWordSearches(),
    m7a.getWave7aWordSearches(),
    m8c.getWave8cWordSearches(),
  ]);
}
export function getCachedLazyWordSearchAdultClues(): Record<string, string> {
  return {
    ...(slot5a.getCached()?.getWave5WordSearchAdultClues() ?? {}),
    ...(slot6a.getCached()?.getWave6aWordSearchAdultClues() ?? {}),
    ...(slot7a.getCached()?.getWave7aWordSearchAdultClues() ?? {}),
    ...(slot8c.getCached()?.getWave8cWordSearchAdultClues() ?? {}),
  };
}

// 3. Nonogram: pack7 -> pack12 -> pack17 -> pack23b (wave8b) -> pack27b (wave10b)
export function getCachedLazyNonograms(): NonogramData[] | null {
  const m5a = slot5a.getCached();
  const m6a = slot6a.getCached();
  const m7a = slot7a.getCached();
  const m8b = slot8b.getCached();
  const m10b = slot10b.getCached();
  if (!m5a || !m6a || !m7a || !m8b || !m10b) return null;
  return dedupeById([
    m5a.getWave5Nonograms(),
    m6a.getWave6aNonograms(),
    m7a.getWave7aNonograms(),
    m8b.getWave8bNonograms(),
    m10b.getWave10bNonograms(),
  ]);
}
export async function loadLazyNonograms(): Promise<NonogramData[]> {
  const [m5a, m6a, m7a, m8b, m10b] = await Promise.all([
    slot5a.load(),
    slot6a.load(),
    slot7a.load(),
    slot8b.load(),
    slot10b.load(),
  ]);
  return dedupeById([
    m5a.getWave5Nonograms(),
    m6a.getWave6aNonograms(),
    m7a.getWave7aNonograms(),
    m8b.getWave8bNonograms(),
    m10b.getWave10bNonograms(),
  ]);
}

// 4. Maze & Zip: pack7 (maze) -> pack12 (maze+zip) -> pack17 (maze+zip) -> pack25 (maze+zip)
export function getCachedLazyMazeZip(mode: 'maze' | 'zip'): MazeZipData[] | null {
  const m6a = slot6a.getCached();
  const m7a = slot7a.getCached();
  const m9a = slot9a.getCached();
  if (mode === 'zip') {
    if (!m6a || !m7a || !m9a) return null;
    return dedupeById([m6a.getWave6aZips(), m7a.getWave7aZips(), m9a.getWave9aZips()]);
  }
  const m5a = slot5a.getCached();
  if (!m5a || !m6a || !m7a || !m9a) return null;
  return dedupeById([m5a.getWave5Mazes(), m6a.getWave6aMazes(), m7a.getWave7aMazes(), m9a.getWave9aMazes()]);
}
export async function loadLazyMazeZip(mode: 'maze' | 'zip'): Promise<MazeZipData[]> {
  if (mode === 'zip') {
    const [m6a, m7a, m9a] = await Promise.all([slot6a.load(), slot7a.load(), slot9a.load()]);
    return dedupeById([m6a.getWave6aZips(), m7a.getWave7aZips(), m9a.getWave9aZips()]);
  }
  const [m5a, m6a, m7a, m9a] = await Promise.all([slot5a.load(), slot6a.load(), slot7a.load(), slot9a.load()]);
  return dedupeById([m5a.getWave5Mazes(), m6a.getWave6aMazes(), m7a.getWave7aMazes(), m9a.getWave9aMazes()]);
}

// 5. Codeword: pack8 -> pack13 -> pack18 -> pack22
export function getCachedLazyCodewords(fallbackSubtitle?: string): CodewordData[] | null {
  const m5b = slot5b.getCached();
  const m6b = slot6b.getCached();
  const m7b = slot7b.getCached();
  const m8a = slot8a.getCached();
  if (!m5b || !m6b || !m7b || !m8a) return null;
  return dedupeById([
    m5b.getWave5Codewords(fallbackSubtitle),
    m6b.getWave6bCodewords(fallbackSubtitle),
    m7b.getWave7bCodewords(fallbackSubtitle),
    m8a.getWave8aCodewords(fallbackSubtitle),
  ]);
}
export async function loadLazyCodewords(fallbackSubtitle?: string): Promise<CodewordData[]> {
  const [m5b, m6b, m7b, m8a] = await Promise.all([slot5b.load(), slot6b.load(), slot7b.load(), slot8a.load()]);
  return dedupeById([
    m5b.getWave5Codewords(fallbackSubtitle),
    m6b.getWave6bCodewords(fallbackSubtitle),
    m7b.getWave7bCodewords(fallbackSubtitle),
    m8a.getWave8aCodewords(fallbackSubtitle),
  ]);
}

// 6. Letter Wheel: pack8 -> pack13 -> pack18 -> pack22
export function getCachedLazyLetterWheelHives(): LetterWheelHive[] | null {
  const m5b = slot5b.getCached();
  const m6b = slot6b.getCached();
  const m7b = slot7b.getCached();
  const m8a = slot8a.getCached();
  if (!m5b || !m6b || !m7b || !m8a) return null;
  return dedupeById([
    m5b.getWave5LetterWheelHives(),
    m6b.getWave6bLetterWheelHives(),
    m7b.getWave7bLetterWheelHives(),
    m8a.getWave8aLetterWheelHives(),
  ]);
}
export async function loadLazyLetterWheelHives(): Promise<LetterWheelHive[]> {
  const [m5b, m6b, m7b, m8a] = await Promise.all([slot5b.load(), slot6b.load(), slot7b.load(), slot8a.load()]);
  return dedupeById([
    m5b.getWave5LetterWheelHives(),
    m6b.getWave6bLetterWheelHives(),
    m7b.getWave7bLetterWheelHives(),
    m8a.getWave8aLetterWheelHives(),
  ]);
}

// 7. Word Ladder: pack8 -> pack13 -> pack18 -> pack22
export function getCachedLazyWordLadders(baseAllowedWords: string[]): WordLadderData[] | null {
  const m5b = slot5b.getCached();
  const m6b = slot6b.getCached();
  const m7b = slot7b.getCached();
  const m8a = slot8a.getCached();
  if (!m5b || !m6b || !m7b || !m8a) return null;
  return dedupeById([
    m5b.getWave5WordLadders(baseAllowedWords),
    m6b.getWave6bWordLadders(baseAllowedWords),
    m7b.getWave7bWordLadders(baseAllowedWords),
    m8a.getWave8aWordLadders(baseAllowedWords),
  ]);
}
export async function loadLazyWordLadders(baseAllowedWords: string[]): Promise<WordLadderData[]> {
  const [m5b, m6b, m7b, m8a] = await Promise.all([slot5b.load(), slot6b.load(), slot7b.load(), slot8a.load()]);
  return dedupeById([
    m5b.getWave5WordLadders(baseAllowedWords),
    m6b.getWave6bWordLadders(baseAllowedWords),
    m7b.getWave7bWordLadders(baseAllowedWords),
    m8a.getWave8aWordLadders(baseAllowedWords),
  ]);
}

// 8. Cryptogram: pack8 -> pack13 -> pack18 -> pack22
export function getCachedLazyCryptograms(): CryptogramEntry[] | null {
  const m5b = slot5b.getCached();
  const m6b = slot6b.getCached();
  const m7b = slot7b.getCached();
  const m8a = slot8a.getCached();
  if (!m5b || !m6b || !m7b || !m8a) return null;
  return dedupeById([
    m5b.getWave5CryptogramEntries(),
    m6b.getWave6bCryptogramEntries(),
    m7b.getWave7bCryptogramEntries(),
    m8a.getWave8aCryptogramEntries(),
  ]);
}
export async function loadLazyCryptograms(): Promise<CryptogramEntry[]> {
  const [m5b, m6b, m7b, m8a] = await Promise.all([slot5b.load(), slot6b.load(), slot7b.load(), slot8a.load()]);
  return dedupeById([
    m5b.getWave5CryptogramEntries(),
    m6b.getWave6bCryptogramEntries(),
    m7b.getWave7bCryptogramEntries(),
    m8a.getWave8aCryptogramEntries(),
  ]);
}

// 9. Cross-Wordle: pack8 -> pack13 -> pack18 -> pack21 -> pack26 (wave10a)
export function getCachedLazyCrossWordles(): CrossWordleData[] | null {
  const m5b = slot5b.getCached();
  const m6b = slot6b.getCached();
  const m7b = slot7b.getCached();
  const mA1 = slotArc1W1.getCached();
  const m10a = slot10a.getCached();
  if (!m5b || !m6b || !m7b || !mA1 || !m10a) return null;
  return dedupeById([
    m5b.getWave5CrossWordles(),
    m6b.getWave6bCrossWordles(),
    m7b.getWave7bCrossWordles(),
    mA1.getArcade1Wave1CrossWordles(),
    m10a.getWave10aCrossWordles(),
  ]);
}
export async function loadLazyCrossWordles(): Promise<CrossWordleData[]> {
  const [m5b, m6b, m7b, mA1, m10a] = await Promise.all([
    slot5b.load(),
    slot6b.load(),
    slot7b.load(),
    slotArc1W1.load(),
    slot10a.load(),
  ]);
  return dedupeById([
    m5b.getWave5CrossWordles(),
    m6b.getWave6bCrossWordles(),
    m7b.getWave7bCrossWordles(),
    mA1.getArcade1Wave1CrossWordles(),
    m10a.getWave10aCrossWordles(),
  ]);
}

// 10. Clockwork Jumble: pack8 -> pack13 -> pack18 -> pack21 -> pack26 (wave10a)
export function getCachedLazyClockworkJumbles(): ClockworkJumbleData[] | null {
  const m5b = slot5b.getCached();
  const m6b = slot6b.getCached();
  const m7b = slot7b.getCached();
  const mA1 = slotArc1W1.getCached();
  const m10a = slot10a.getCached();
  if (!m5b || !m6b || !m7b || !mA1 || !m10a) return null;
  return dedupeById([
    m5b.getWave5ClockworkJumbles(),
    m6b.getWave6bClockworkJumbles(),
    m7b.getWave7bClockworkJumbles(),
    mA1.getArcade1Wave1Jumbles(),
    m10a.getWave10aClockworkJumbles(),
  ]);
}
export async function loadLazyClockworkJumbles(): Promise<ClockworkJumbleData[]> {
  const [m5b, m6b, m7b, mA1, m10a] = await Promise.all([
    slot5b.load(),
    slot6b.load(),
    slot7b.load(),
    slotArc1W1.load(),
    slot10a.load(),
  ]);
  return dedupeById([
    m5b.getWave5ClockworkJumbles(),
    m6b.getWave6bClockworkJumbles(),
    m7b.getWave7bClockworkJumbles(),
    mA1.getArcade1Wave1Jumbles(),
    m10a.getWave10aClockworkJumbles(),
  ]);
}

// 11. Connections: pack9 -> pack14 -> pack19 -> pack25 -> pack27c (wave10c)
export function getCachedLazyConnections(): ConnectionsData[] | null {
  const m5c = slot5c.getCached();
  const m6c = slot6c.getCached();
  const m7c = slot7c.getCached();
  const m9a = slot9a.getCached();
  const m10c = slot10c.getCached();
  if (!m5c || !m6c || !m7c || !m9a || !m10c) return null;
  return dedupeById([
    m5c.getWave5Connections(),
    m6c.getWave6cConnections(),
    m7c.getWave7cConnections(),
    m9a.getWave9aConnections(),
    m10c.getWave10cConnections(),
  ]);
}
export async function loadLazyConnections(): Promise<ConnectionsData[]> {
  const [m5c, m6c, m7c, m9a, m10c] = await Promise.all([
    slot5c.load(),
    slot6c.load(),
    slot7c.load(),
    slot9a.load(),
    slot10c.load(),
  ]);
  return dedupeById([
    m5c.getWave5Connections(),
    m6c.getWave6cConnections(),
    m7c.getWave7cConnections(),
    m9a.getWave9aConnections(),
    m10c.getWave10cConnections(),
  ]);
}

// 12. Murdle: pack9 -> pack14 -> pack19 -> pack23c (wave8c) -> pack27c (wave10c)
export function getCachedLazyMurdles(): MurdleData[] | null {
  const m5c = slot5c.getCached();
  const m6c = slot6c.getCached();
  const m7c = slot7c.getCached();
  const m8c = slot8c.getCached();
  const m10c = slot10c.getCached();
  if (!m5c || !m6c || !m7c || !m8c || !m10c) return null;
  return dedupeById([
    m5c.getWave5Murdles(),
    m6c.getWave6cMurdles(),
    m7c.getWave7cMurdles(),
    m8c.getWave8cMurdles(),
    m10c.getWave10cMurdles(),
  ]);
}
export async function loadLazyMurdles(): Promise<MurdleData[]> {
  const [m5c, m6c, m7c, m8c, m10c] = await Promise.all([
    slot5c.load(),
    slot6c.load(),
    slot7c.load(),
    slot8c.load(),
    slot10c.load(),
  ]);
  return dedupeById([
    m5c.getWave5Murdles(),
    m6c.getWave6cMurdles(),
    m7c.getWave7cMurdles(),
    m8c.getWave8cMurdles(),
    m10c.getWave10cMurdles(),
  ]);
}

// 13. Rebus: pack9 -> pack14 -> pack19 -> pack22
export function getCachedLazyRebusGalleries(): RebusData[] | null {
  const m5c = slot5c.getCached();
  const m6c = slot6c.getCached();
  const m7c = slot7c.getCached();
  const m8a = slot8a.getCached();
  if (!m5c || !m6c || !m7c || !m8a) return null;
  return dedupeById([
    m5c.getWave5RebusGalleries(),
    m6c.getWave6cRebusGalleries(),
    m7c.getWave7cRebusGalleries(),
    m8a.getWave8aRebusGalleries(),
  ]);
}
export async function loadLazyRebusGalleries(): Promise<RebusData[]> {
  const [m5c, m6c, m7c, m8a] = await Promise.all([slot5c.load(), slot6c.load(), slot7c.load(), slot8a.load()]);
  return dedupeById([
    m5c.getWave5RebusGalleries(),
    m6c.getWave6cRebusGalleries(),
    m7c.getWave7cRebusGalleries(),
    m8a.getWave8aRebusGalleries(),
  ]);
}

// 14. Hangman: pack9 -> pack14 -> pack19 -> pack25 (all 10-code vault-guarded!)
export function getCachedLazyHangmanEntries(): HangmanEntry[] | null {
  const m5c = slot5c.getCached();
  const m6c = slot6c.getCached();
  const m7c = slot7c.getCached();
  const m9a = slot9a.getCached();
  if (!m5c || !m6c || !m7c || !m9a) return null;
  return dedupeById([
    m5c.getWave5HangmanEntries(),
    m6c.getWave6cHangmanEntries(),
    m7c.getWave7cHangmanEntries(),
    m9a.getWave9aHangmanEntries(),
  ]);
}
export async function loadLazyHangmanEntries(): Promise<HangmanEntry[]> {
  const [m5c, m6c, m7c, m9a] = await Promise.all([slot5c.load(), slot6c.load(), slot7c.load(), slot9a.load()]);
  return dedupeById([
    m5c.getWave5HangmanEntries(),
    m6c.getWave6cHangmanEntries(),
    m7c.getWave7cHangmanEntries(),
    m9a.getWave9aHangmanEntries(),
  ]);
}

// 15. Wordle: pack9 -> pack14 -> pack19 -> pack25 (all 10-code vault-guarded!)
export function getCachedLazyWordleEntries(): WordleEntry[] | null {
  const m5c = slot5c.getCached();
  const m6c = slot6c.getCached();
  const m7c = slot7c.getCached();
  const m9a = slot9a.getCached();
  if (!m5c || !m6c || !m7c || !m9a) return null;
  return dedupeByWord([
    m5c.getWave5WordleEntries(),
    m6c.getWave6cWordleEntries(),
    m7c.getWave7cWordleEntries(),
    m9a.getWave9aWordleEntries(),
  ]);
}
export async function loadLazyWordleEntries(): Promise<WordleEntry[]> {
  const [m5c, m6c, m7c, m9a] = await Promise.all([slot5c.load(), slot6c.load(), slot7c.load(), slot9a.load()]);
  return dedupeByWord([
    m5c.getWave5WordleEntries(),
    m6c.getWave6cWordleEntries(),
    m7c.getWave7cWordleEntries(),
    m9a.getWave9aWordleEntries(),
  ]);
}

// 16. Clockwork Bridges: pack11 -> pack16 -> pack21 -> pack23b (wave8b) -> pack26 (wave10a)
export function getCachedLazyClockworkBridges(): ClockworkBridgesData[] | null {
  const m11 = slot11.getCached();
  const m6d = slot6d.getCached();
  const mA1 = slotArc1W1.getCached();
  const m8b = slot8b.getCached();
  const m10a = slot10a.getCached();
  if (!m11 || !m6d || !mA1 || !m8b || !m10a) return null;
  return dedupeById([
    m11.getPack11ClockworkBridges(),
    m6d.getWave6dClockworkBridges(),
    mA1.getArcade1Wave1Bridges(),
    m8b.getWave8bClockworkBridges(),
    m10a.getWave10aClockworkBridges(),
  ]);
}
export async function loadLazyClockworkBridges(): Promise<ClockworkBridgesData[]> {
  const [m11, m6d, mA1, m8b, m10a] = await Promise.all([
    slot11.load(),
    slot6d.load(),
    slotArc1W1.load(),
    slot8b.load(),
    slot10a.load(),
  ]);
  return dedupeById([
    m11.getPack11ClockworkBridges(),
    m6d.getWave6dClockworkBridges(),
    mA1.getArcade1Wave1Bridges(),
    m8b.getWave8bClockworkBridges(),
    m10a.getWave10aClockworkBridges(),
  ]);
}

// 17. Gilded Calcudoku: pack11 -> pack16 -> pack21 -> pack26 (wave10a)
export function getCachedLazyGildedCalcudoku(): GildedCalcudokuData[] | null {
  const m11 = slot11.getCached();
  const m6d = slot6d.getCached();
  const mA1 = slotArc1W1.getCached();
  const m10a = slot10a.getCached();
  if (!m11 || !m6d || !mA1 || !m10a) return null;
  return dedupeById([
    m11.getPack11GildedCalcudoku(),
    m6d.getWave6dGildedCalcudoku(),
    mA1.getArcade1Wave1Calcudoku(),
    m10a.getWave10aGildedCalcudoku(),
  ]);
}
export async function loadLazyGildedCalcudoku(): Promise<GildedCalcudokuData[]> {
  const [m11, m6d, mA1, m10a] = await Promise.all([
    slot11.load(),
    slot6d.load(),
    slotArc1W1.load(),
    slot10a.load(),
  ]);
  return dedupeById([
    m11.getPack11GildedCalcudoku(),
    m6d.getWave6dGildedCalcudoku(),
    mA1.getArcade1Wave1Calcudoku(),
    m10a.getWave10aGildedCalcudoku(),
  ]);
}

// 18. Lantern Gallery: pack11 -> pack16 -> pack21 -> pack26 (wave10a)
export function getCachedLazyLanternGallery(): LanternGalleryData[] | null {
  const m11 = slot11.getCached();
  const m6d = slot6d.getCached();
  const mA1 = slotArc1W1.getCached();
  const m10a = slot10a.getCached();
  if (!m11 || !m6d || !mA1 || !m10a) return null;
  return dedupeById([
    m11.getPack11LanternGallery(),
    m6d.getWave6dLanternGallery(),
    mA1.getArcade1Wave1Lanterns(),
    m10a.getWave10aLanternGallery(),
  ]);
}
export async function loadLazyLanternGallery(): Promise<LanternGalleryData[]> {
  const [m11, m6d, mA1, m10a] = await Promise.all([
    slot11.load(),
    slot6d.load(),
    slotArc1W1.load(),
    slot10a.load(),
  ]);
  return dedupeById([
    m11.getPack11LanternGallery(),
    m6d.getWave6dLanternGallery(),
    mA1.getArcade1Wave1Lanterns(),
    m10a.getWave10aLanternGallery(),
  ]);
}

// 19. Sudoku: pack11 -> pack16 -> pack23b (wave8b) (+ pack27b wave10b for 9x9!)
export function getCachedLazySudokuBoards(size: 6 | 9): SudokuData[] | null {
  const m11 = slot11.getCached();
  const m6d = slot6d.getCached();
  const m8b = slot8b.getCached();
  if (!m11 || !m6d || !m8b) return null;
  if (size === 9) {
    const m10b = slot10b.getCached();
    if (!m10b) return null;
    return dedupeById([
      m11.getPack11SudokuBoards(size),
      m6d.getWave6dSudokuBoards(size),
      m8b.getWave8bSudokuBoards(size),
      m10b.getWave10bSudoku9(),
    ]);
  }
  return dedupeById([
    m11.getPack11SudokuBoards(size),
    m6d.getWave6dSudokuBoards(size),
    m8b.getWave8bSudokuBoards(size),
  ]);
}
export async function loadLazySudokuBoards(size: 6 | 9): Promise<SudokuData[]> {
  if (size === 9) {
    const [m11, m6d, m8b, m10b] = await Promise.all([
      slot11.load(),
      slot6d.load(),
      slot8b.load(),
      slot10b.load(),
    ]);
    return dedupeById([
      m11.getPack11SudokuBoards(size),
      m6d.getWave6dSudokuBoards(size),
      m8b.getWave8bSudokuBoards(size),
      m10b.getWave10bSudoku9(),
    ]);
  }
  const [m11, m6d, m8b] = await Promise.all([slot11.load(), slot6d.load(), slot8b.load()]);
  return dedupeById([
    m11.getPack11SudokuBoards(size),
    m6d.getWave6dSudokuBoards(size),
    m8b.getWave8bSudokuBoards(size),
  ]);
}

// 20. Queens: pack11 -> pack16 -> pack23b (wave8b) (+ pack27b wave10b for 7x7/8x8!)
export function getCachedLazyQueensBoards(size: 6 | 7): QueensData[] | null {
  const m11 = slot11.getCached();
  const m6d = slot6d.getCached();
  const m8b = slot8b.getCached();
  if (!m11 || !m6d || !m8b) return null;
  if (size === 7) {
    const m10b = slot10b.getCached();
    if (!m10b) return null;
    return dedupeById([
      m11.getPack11QueensBoards(size),
      m6d.getWave6dQueensBoards(size),
      m8b.getWave8bQueensBoards(size),
      m10b.getWave10bQueens7Plus(),
    ]);
  }
  return dedupeById([
    m11.getPack11QueensBoards(size),
    m6d.getWave6dQueensBoards(size),
    m8b.getWave8bQueensBoards(size),
  ]);
}
export async function loadLazyQueensBoards(size: 6 | 7): Promise<QueensData[]> {
  if (size === 7) {
    const [m11, m6d, m8b, m10b] = await Promise.all([
      slot11.load(),
      slot6d.load(),
      slot8b.load(),
      slot10b.load(),
    ]);
    return dedupeById([
      m11.getPack11QueensBoards(size),
      m6d.getWave6dQueensBoards(size),
      m8b.getWave8bQueensBoards(size),
      m10b.getWave10bQueens7Plus(),
    ]);
  }
  const [m11, m6d, m8b] = await Promise.all([slot11.load(), slot6d.load(), slot8b.load()]);
  return dedupeById([
    m11.getPack11QueensBoards(size),
    m6d.getWave6dQueensBoards(size),
    m8b.getWave8bQueensBoards(size),
  ]);
}

// 21–29. Arcade II (9 Engines): pack20 (arcade2Wave1) -> pack24 (arcade2Wave2) (+16 boards each, +24 Golden Thread!)
function makeArcade2Aggregator<T extends { id: string }>(
  pickW1: (m: Arcade2W1Mod) => T[],
  pickW2: (m: Arcade2W2Mod) => T[],
) {
  return {
    getCached: (): T[] | null => {
      const m1 = slotArc2W1.getCached();
      const m2 = slotArc2W2.getCached();
      if (!m1 || !m2) return null;
      return dedupeById([pickW1(m1), pickW2(m2)]);
    },
    load: async (): Promise<T[]> => {
      const [m1, m2] = await Promise.all([slotArc2W1.load(), slotArc2W2.load()]);
      return dedupeById([pickW1(m1), pickW2(m2)]);
    },
  };
}

const arc2Filigree = makeArcade2Aggregator<BrassFiligreeBoard>(
  (m) => m.getArcade2Wave1BrassFiligree(),
  (m) => m.getArcade2Wave2BrassFiligree(),
);
const arc2Golden = makeArcade2Aggregator<GoldenThreadBoard>(
  (m) => m.getArcade2Wave1GoldenThread(),
  (m) => m.getArcade2Wave2GoldenThread(),
);
const arc2Kakuro = makeArcade2Aggregator<BrassKakuroBoard>(
  (m) => m.getArcade2Wave1BrassKakuro(),
  (m) => m.getArcade2Wave2BrassKakuro(),
);
const arc2Tents = makeArcade2Aggregator<LanternTentsBoard>(
  (m) => m.getArcade2Wave1LanternTents(),
  (m) => m.getArcade2Wave2LanternTents(),
);
const arc2Skyscrapers = makeArcade2Aggregator<ClockworkSkyscrapersBoard>(
  (m) => m.getArcade2Wave1Skyscrapers(),
  (m) => m.getArcade2Wave2Skyscrapers(),
);
const arc2Starlight = makeArcade2Aggregator<StarlightBattleBoard>(
  (m) => m.getArcade2Wave1StarlightBattle(),
  (m) => m.getArcade2Wave2StarlightBattle(),
);
const arc2Tectonic = makeArcade2Aggregator<ClockworkTectonicBoard>(
  (m) => m.getArcade2Wave1Tectonic(),
  (m) => m.getArcade2Wave2Tectonic(),
);
const arc2Hitori = makeArcade2Aggregator<BrassHitoriBoard>(
  (m) => m.getArcade2Wave1Hitori(),
  (m) => m.getArcade2Wave2Hitori(),
);
const arc2Nurikabe = makeArcade2Aggregator<BrassNurikabeBoard>(
  (m) => m.getArcade2Wave1Nurikabe(),
  (m) => m.getArcade2Wave2Nurikabe(),
);

export const getCachedLazyBrassFiligree = arc2Filigree.getCached;
export const loadLazyBrassFiligree = arc2Filigree.load;
export const getCachedLazyGoldenThread = arc2Golden.getCached;
export const loadLazyGoldenThread = arc2Golden.load;
export const getCachedLazyBrassKakuro = arc2Kakuro.getCached;
export const loadLazyBrassKakuro = arc2Kakuro.load;
export const getCachedLazyLanternTents = arc2Tents.getCached;
export const loadLazyLanternTents = arc2Tents.load;
export const getCachedLazyClockworkSkyscrapers = arc2Skyscrapers.getCached;
export const loadLazyClockworkSkyscrapers = arc2Skyscrapers.load;
export const getCachedLazyStarlightBattle = arc2Starlight.getCached;
export const loadLazyStarlightBattle = arc2Starlight.load;
export const getCachedLazyClockworkTectonic = arc2Tectonic.getCached;
export const loadLazyClockworkTectonic = arc2Tectonic.load;
export const getCachedLazyBrassHitori = arc2Hitori.getCached;
export const loadLazyBrassHitori = arc2Hitori.load;
export const getCachedLazyBrassNurikabe = arc2Nurikabe.getCached;
export const loadLazyBrassNurikabe = arc2Nurikabe.load;

const EMPTY_ARRAY: readonly never[] = [];

/**
 * React hook that loads an optional lazy replay chunk in the background,
 * returning `{ extras, loading }`. When `enabled === false` (e.g. isolated unit-test
 * fixtures with non-campaign IDs), does ZERO async work and returns empty immediately!
 */
export function useLazyReplayExtras<T>(
  enabled: boolean,
  getSync: () => T[] | null,
  loadAsync: () => Promise<T[]>,
  depKey: string,
): { extras: T[]; loading: boolean } {
  const [state, setState] = useState<{ key: string; extras: T[]; resolved: boolean }>(() => {
    if (!enabled) return { key: depKey, extras: EMPTY_ARRAY as unknown as T[], resolved: true };
    const sync = getSync();
    if (sync) return { key: depKey, extras: sync, resolved: true };
    return { key: depKey, extras: EMPTY_ARRAY as unknown as T[], resolved: false };
  });

  useEffect(() => {
    if (!enabled) {
      setState((prev) =>
        prev.resolved && prev.extras.length === 0 && prev.key === depKey
          ? prev
          : { key: depKey, extras: EMPTY_ARRAY as unknown as T[], resolved: true },
      );
      return;
    }
    const sync = getSync();
    if (sync) {
      setState({ key: depKey, extras: sync, resolved: true });
      return;
    }
    let cancelled = false;
    setState((prev) =>
      prev.key === depKey && !prev.resolved
        ? prev
        : { key: depKey, extras: EMPTY_ARRAY as unknown as T[], resolved: false },
    );
    loadAsync()
      .then((items) => {
        if (!cancelled && typeof window !== 'undefined') {
          setState({ key: depKey, extras: items, resolved: true });
        }
      })
      .catch(() => {
        if (!cancelled && typeof window !== 'undefined') {
          setState({ key: depKey, extras: EMPTY_ARRAY as unknown as T[], resolved: true });
        }
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, depKey]);

  const isStale = state.key !== depKey;
  return {
    extras: isStale ? (EMPTY_ARRAY as unknown as T[]) : state.extras,
    loading: enabled && (isStale || !state.resolved),
  };
}

/**
 * Helper: identifies campaign puzzles eligible for Wave 5–8 & Arcade I/II lazy replay expansion
 * (excludes synthetic isolated unit-test IDs like `test-*`, `sample-*`, `pass7-*`, `bf-01-*`).
 */
export function isCampaignPuzzleId(id: string): boolean {
  return /^(p\d{2}-|v\d+-|a\d{2}-|cb-|gc-|lg-|cw24-|cj-)/i.test(id);
}
