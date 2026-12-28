/**
 * Sprint 5 Zero-Initial-Boot Lazy Replay Loader (`+228` Certified Boards at `+0 kB` to `index`).
 *
 * Dynamically imports:
 *  - `content-mega-wave5a` (`mega-puzzle-pack7.json`, +32)
 *  - `content-mega-wave5b` (`mega-puzzle-pack8.json`, +56)
 *  - `content-mega-wave5c` (`mega-puzzle-pack9.json`, +80)
 *  - `content-mega-pack11` (`mega-puzzle-pack11.json`, +60)
 *
 * Modules are cached in memory after first resolve so subsequent page flips
 * receive the full board pool synchronously on Frame 1 with zero flicker.
 */

import { useEffect, useState } from 'react';

type Wave5aMod = typeof import('./wave5aLazy');
type Wave5bMod = typeof import('./wave5bLazy');
type Wave5cMod = typeof import('./wave5cLazy');
type Pack11Mod = typeof import('./pack11Lazy');

let cached5a: Wave5aMod | null = null;
let pending5a: Promise<Wave5aMod> | null = null;

let cached5b: Wave5bMod | null = null;
let pending5b: Promise<Wave5bMod> | null = null;

let cached5c: Wave5cMod | null = null;
let pending5c: Promise<Wave5cMod> | null = null;

let cached11: Pack11Mod | null = null;
let pending11: Promise<Pack11Mod> | null = null;

export function loadWave5aModule(): Promise<Wave5aMod> {
  if (cached5a) return Promise.resolve(cached5a);
  if (!pending5a) {
    pending5a = import('./wave5aLazy').then((m) => {
      cached5a = m;
      return m;
    });
  }
  return pending5a;
}

export function loadWave5bModule(): Promise<Wave5bMod> {
  if (cached5b) return Promise.resolve(cached5b);
  if (!pending5b) {
    pending5b = import('./wave5bLazy').then((m) => {
      cached5b = m;
      return m;
    });
  }
  return pending5b;
}

export function loadWave5cModule(): Promise<Wave5cMod> {
  if (cached5c) return Promise.resolve(cached5c);
  if (!pending5c) {
    pending5c = import('./wave5cLazy').then((m) => {
      cached5c = m;
      return m;
    });
  }
  return pending5c;
}

export function loadPack11Module(): Promise<Pack11Mod> {
  if (cached11) return Promise.resolve(cached11);
  if (!pending11) {
    pending11 = import('./pack11Lazy').then((m) => {
      cached11 = m;
      return m;
    });
  }
  return pending11;
}

export function getCachedWave5aModule(): Wave5aMod | null {
  return cached5a;
}
export function getCachedWave5bModule(): Wave5bMod | null {
  return cached5b;
}
export function getCachedWave5cModule(): Wave5cMod | null {
  return cached5c;
}
export function getCachedPack11Module(): Pack11Mod | null {
  return cached11;
}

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
        if (!cancelled) {
          setState({ key: depKey, extras: items, resolved: true });
        }
      })
      .catch(() => {
        if (!cancelled) {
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
 * Helper: identifies campaign puzzles eligible for Wave 5 / Pack 11 lazy replay expansion
 * (excludes synthetic isolated unit-test IDs like `test-*`, `sample-*`, `pass7-*`).
 */
export function isCampaignPuzzleId(id: string): boolean {
  return /^(p\d{2}-|v\d+-|a\d{2}-|cb-|gc-|lg-|cw24-|cj-)/i.test(id);
}
