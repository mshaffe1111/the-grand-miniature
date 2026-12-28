// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import htmlRaw from '../../index.html?raw';
import manifestRaw from '../../public/manifest.webmanifest?raw';
import swRaw from '../../public/sw.js?raw';
import versionRaw from '../../public/version.json?raw';
import type { PuzzleKind, SavedPuzzleEnvelope } from '../../src/contracts/puzzle';
import { GENRE_THEMES } from '../../src/shell/genreTheme';
import {
  ACTIVE_VOLUME_STORAGE_KEY,
  BOOK_STORAGE_KEY,
  clearBookSave,
  getActiveVolumeId,
  getBookStorageKey,
  getMutedPreference,
  isPageBookmarked,
  loadBookSave,
  loadPuzzleEnvelope,
  saveBookSave,
  savePuzzleEnvelope,
  setActiveVolumeId,
  setLastActivePage,
  setMutedPreference,
  setVaultCrackedPreference,
  togglePageBookmark,
} from '../../src/shell/storage';
import {
  getPublishedVolumes,
  parseLibraryManifest,
} from '../../src/shell/libraryCatalog';
import {
  applyAppUpdatePreservingSaves,
  captureInitialBuildId,
  checkForAppUpdate,
  resetUpdateCheckStateForTest,
} from '../../src/shell/updateCheck';

function installMemoryLocalStorage(): Storage {
  const store = new Map<string, string>();
  const storage: Storage = {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? (store.get(key) ?? null) : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(String(key), String(value));
    },
  };
  Object.defineProperty(window, 'localStorage', {
    configurable: true,
    writable: true,
    value: storage,
  });
  return storage;
}

describe('Book Shell Safe Storage & Corrupt JSON Recovery', () => {
  beforeEach(() => {
    installMemoryLocalStorage();
    clearBookSave();
  });

  it('recovers cleanly from corrupt, truncated, and wrong-type localStorage JSON', () => {
    window.localStorage.setItem(BOOK_STORAGE_KEY, '{corrupt_truncated_json');
    const recoveredFromSyntax = loadBookSave();
    expect(recoveredFromSyntax.schemaVersion).toBe(1);
    expect(recoveredFromSyntax.muted).toBe(false);
    expect(recoveredFromSyntax.volume).toBe(0.8);
    expect(recoveredFromSyntax.reducedMotion).toBe('system');
    expect(recoveredFromSyntax.puzzles).toEqual({});

    // Storage should be healed so subsequent reads succeed cleanly
    const healedRaw = window.localStorage.getItem(BOOK_STORAGE_KEY);
    expect(healedRaw).not.toBeNull();
    expect(() => JSON.parse(healedRaw!)).not.toThrow();

    // Non-object JSON array must also recover cleanly
    window.localStorage.setItem(BOOK_STORAGE_KEY, JSON.stringify([1, 2, 3]));
    const recoveredFromArray = loadBookSave();
    expect(recoveredFromArray.activePageNumber).toBeNull();
    expect(recoveredFromArray.bookmarks).toEqual({});

    // Partially malformed puzzle entries are dropped while valid fields survive
    window.localStorage.setItem(
      BOOK_STORAGE_KEY,
      JSON.stringify({
        schemaVersion: 1,
        muted: true,
        volume: 99,
        reducedMotion: 'reduce',
        activePageNumber: 3,
        bookmarks: { 'p01-mini': true, badKey: 'nope' },
        puzzles: {
          broken: { puzzleId: 123, solved: 'yes' },
        },
      }),
    );
    const sanitized = loadBookSave();
    expect(sanitized.muted).toBe(true);
    expect(sanitized.volume).toBe(1);
    expect(sanitized.reducedMotion).toBe('reduce');
    expect(sanitized.activePageNumber).toBe(3);
    expect(sanitized.bookmarks).toEqual({ 'p01-mini': true });
    expect(sanitized.puzzles).toEqual({});
  });

  it('persists bookmarks, mute, volume, reducedMotion, active page, and puzzle envelopes', () => {
    expect(isPageBookmarked('p01-mini-crossword')).toBe(false);

    const toggledOn = togglePageBookmark('p01-mini-crossword');
    expect(toggledOn).toBe(true);
    expect(isPageBookmarked('p01-mini-crossword')).toBe(true);

    const envelope: SavedPuzzleEnvelope<{ letters: string }> = {
      stateVersion: 1,
      puzzleId: 'p01-mini-crossword',
      kind: 'mini-crossword',
      solved: true,
      solvedAtIso: '2026-12-28T04:00:00Z',
      bookmarked: true,
      elapsedMs: 42000,
      hintsUsed: 1,
      progressPercent: 100,
      data: { letters: 'CAT' },
    };
    savePuzzleEnvelope(envelope);

    const reloadedEnv = loadPuzzleEnvelope<{ letters: string }>('p01-mini-crossword');
    expect(reloadedEnv?.solved).toBe(true);
    expect(reloadedEnv?.data.letters).toBe('CAT');

    const toggledOff = togglePageBookmark('p01-mini-crossword');
    expect(toggledOff).toBe(false);
    expect(loadPuzzleEnvelope('p01-mini-crossword')?.bookmarked).toBe(false);

    setMutedPreference(true);
    expect(getMutedPreference()).toBe(true);

    setLastActivePage(4);
    const current = loadBookSave();
    saveBookSave({ ...current, volume: 0.4, reducedMotion: 'reduce' });

    const finalState = loadBookSave();
    expect(finalState.muted).toBe(true);
    expect(finalState.volume).toBe(0.4);
    expect(finalState.reducedMotion).toBe('reduce');
    expect(finalState.activePageNumber).toBe(4);
    expect(finalState.vaultCracked).toBe(false);
    expect(finalState.folioFilter.mode).toBe('all');

    saveBookSave({
      ...finalState,
      vaultCracked: true,
      folioFilter: {
        mode: 'custom',
        customTypes: ['crossword', 'wordle'],
        activePresetId: 'preset-espresso-break',
      },
    });
    const persisted = loadBookSave();
    expect(persisted.vaultCracked).toBe(true);
    expect(persisted.folioFilter).toEqual({
      mode: 'custom',
      customTypes: ['crossword', 'wordle'],
      activePresetId: 'preset-espresso-break',
    });
  });
});

describe('Smart PWA version.json Update Checker & Save-Preserving Cache Flush', () => {
  beforeEach(() => {
    installMemoryLocalStorage();
    resetUpdateCheckStateForTest();
    clearBookSave();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('reports up-to-date using cache: no-store without reloading when buildId matches', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ buildId: 'sprint-3-0.3.0', builtAt: '2026-12-28T04:00:00Z' }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const bootId = await captureInitialBuildId();
    expect(bootId).toBe('sprint-3-0.3.0');

    const check = await checkForAppUpdate();
    expect(check).toEqual({ status: 'up-to-date', buildId: 'sprint-3-0.3.0' });
    expect(fetchMock).toHaveBeenLastCalledWith(
      expect.stringContaining('version.json'),
      expect.objectContaining({ cache: 'no-store' }),
    );
  });

  it('reports update-available when remote buildId differs from booted buildId', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ buildId: 'sprint-1-vs-0.1.0' }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ buildId: 'sprint-3-0.3.0' }),
      });
    vi.stubGlobal('fetch', fetchMock);

    await captureInitialBuildId();
    const result = await checkForAppUpdate();
    expect(result).toEqual({
      status: 'update-available',
      currentBuildId: 'sprint-1-vs-0.1.0',
      latestBuildId: 'sprint-3-0.3.0',
    });
  });

  it('returns offline gracefully when version.json fetch throws', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Network offline')));
    const result = await checkForAppUpdate();
    expect(result).toEqual({ status: 'offline' });
  });

  it('flushes Service Workers and CacheStorage while preserving 100% of localStorage saves', async () => {
    savePuzzleEnvelope({
      stateVersion: 1,
      puzzleId: 'p03-dot-to-dot-cat',
      kind: 'dot-to-dot',
      solved: true,
      bookmarked: true,
      elapsedMs: 91000,
      hintsUsed: 0,
      progressPercent: 100,
      data: { dotsCompleted: true },
    });
    const savedBefore = window.localStorage.getItem(BOOK_STORAGE_KEY);
    expect(savedBefore).not.toBeNull();

    const unregisterSpy = vi.fn().mockResolvedValue(true);
    const deleteCacheSpy = vi.fn().mockResolvedValue(true);
    const keysSpy = vi.fn().mockResolvedValue(['folded-back-offline-v1', 'legacy-cache']);

    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true,
      value: {
        getRegistrations: vi.fn().mockResolvedValue([{ unregister: unregisterSpy }]),
      },
    });
    Object.defineProperty(window, 'caches', {
      configurable: true,
      value: {
        keys: keysSpy,
        delete: deleteCacheSpy,
      },
    });

    // Stub reload safely so jsdom does not throw navigation error
    const originalLocation = window.location;
    const reloadSpy = vi.fn();
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: { ...originalLocation, reload: reloadSpy },
    });

    try {
      await applyAppUpdatePreservingSaves();
    } finally {
      Object.defineProperty(window, 'location', {
        configurable: true,
        value: originalLocation,
      });
    }

    expect(unregisterSpy).toHaveBeenCalledTimes(1);
    expect(keysSpy).toHaveBeenCalledTimes(1);
    expect(deleteCacheSpy).toHaveBeenCalledWith('folded-back-offline-v1');
    expect(deleteCacheSpy).toHaveBeenCalledWith('legacy-cache');
    expect(reloadSpy).toHaveBeenCalledTimes(1);

    // Non-negotiable invariant: localStorage save data is 100% untouched byte-for-byte
    expect(window.localStorage.getItem(BOOK_STORAGE_KEY)).toBe(savedBefore);
    expect(loadPuzzleEnvelope('p03-dot-to-dot-cat')?.solved).toBe(true);
  });
});

describe('All 26 PuzzleKind Editorial Genre Theme Coverage', () => {
  it('provides distinct print badges, seal mottos, and hex colors for every canonical PuzzleKind (26/26)', () => {
    const requiredKinds: PuzzleKind[] = [
      'mini-crossword',
      'classic-crossword',
      'wordle',
      'word-search',
      'hangman',
      'whats-wrong',
      'dot-to-dot',
      'coloring',
      'nonogram',
      'connections',
      'rebus',
      'murdle',
      'spot-the-difference',
      'hidden-pictures',
      'sudoku',
      'queens',
      'cryptogram',
      'codeword',
      'word-ladder',
      'maze-zip',
      'letter-wheel',
      'clockwork-bridges',
      'gilded-calcudoku',
      'lantern-gallery',
      'cross-wordle',
      'clockwork-jumble',
    ];

    expect(Object.keys(GENRE_THEMES).length).toBe(26);
    for (const kind of requiredKinds) {
      const theme = GENRE_THEMES[kind];
      expect(theme).toBeDefined();
      expect(theme.badge.length).toBeGreaterThan(0);
      expect(theme.sealMotto.length).toBeGreaterThan(0);
      expect(theme.primary).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(theme.secondary).toMatch(/^#[0-9A-Fa-f]{6}$/);
    }
  });
});

describe('Multi-Volume Save Isolation & Library Catalog Parsing', () => {
  beforeEach(() => {
    installMemoryLocalStorage();
    clearBookSave('vol1');
    clearBookSave('vol2');
  });

  it('preserves legacy folded_back_save_v1 key for vol1 and isolates vol2/vol3 saves completely', () => {
    expect(getBookStorageKey()).toBe('folded_back_save_v1');
    expect(getBookStorageKey('vol1')).toBe('folded_back_save_v1');
    expect(getBookStorageKey('vol2')).toBe('folded_back_save_v1_vol2');
    expect(getBookStorageKey('vol3')).toBe('folded_back_save_v1_vol3');

    // Save solved puzzle + bookmark + cracked vault on vol1
    savePuzzleEnvelope(
      {
        stateVersion: 1,
        puzzleId: 'p01-shared-id',
        kind: 'mini-crossword',
        solved: true,
        bookmarked: true,
        elapsedMs: 12000,
        hintsUsed: 0,
        progressPercent: 100,
        data: { vol: 1 },
      },
      'vol1',
    );
    setVaultCrackedPreference(true, 'vol1');

    // Save completely different progress on vol2 under the same puzzleId!
    savePuzzleEnvelope(
      {
        stateVersion: 1,
        puzzleId: 'p01-shared-id',
        kind: 'sudoku',
        solved: false,
        bookmarked: false,
        elapsedMs: 5000,
        hintsUsed: 2,
        progressPercent: 45,
        data: { vol: 2 },
      },
      'vol2',
    );

    const vol1Save = loadBookSave('vol1');
    const vol2Save = loadBookSave('vol2');
    expect(vol1Save.puzzles['p01-shared-id']?.solved).toBe(true);
    expect(vol1Save.vaultCracked).toBe(true);
    expect(vol2Save.puzzles['p01-shared-id']?.solved).toBe(false);
    expect(vol2Save.puzzles['p01-shared-id']?.progressPercent).toBe(45);
    expect(vol2Save.vaultCracked).toBe(false);

    // Clearing vol2 must leave vol1 100% untouched
    clearBookSave('vol2');
    expect(loadBookSave('vol2').puzzles).toEqual({});
    expect(loadBookSave('vol1').puzzles['p01-shared-id']?.solved).toBe(true);
    expect(window.localStorage.getItem(BOOK_STORAGE_KEY)).not.toBeNull();

    // Active volume persistence
    expect(getActiveVolumeId()).toBeNull();
    setActiveVolumeId('vol2');
    expect(window.localStorage.getItem(ACTIVE_VOLUME_STORAGE_KEY)).toBe('vol2');
    expect(getActiveVolumeId()).toBe('vol2');
  });

  it('parses library.json cleanly, filters unpublished issues, and sorts published volumes by issueNumber', () => {
    const parsed = parseLibraryManifest({
      schemaVersion: 1,
      defaultVolumeId: 'vol1',
      volumes: [
        {
          volumeId: 'vol3',
          issueNumber: 3,
          title: 'THE GRAND MINIATURE',
          subtitle: 'The Brass Gramophone Conservatory',
          editionLabel: 'Pocket Almanac • Vol. 3',
          manifestUrl: './puzzles/vol3/manifest.json',
          published: false,
        },
        {
          volumeId: 'vol2',
          issueNumber: 2,
          title: 'THE GRAND MINIATURE',
          subtitle: 'The Ship-in-a-Bottle Archipelago',
          editionLabel: 'Pocket Almanac • Vol. 2',
          manifestUrl: './puzzles/vol2/manifest.json',
          published: true,
        },
        {
          volumeId: 'vol1',
          issueNumber: 1,
          title: 'THE GRAND MINIATURE',
          subtitle: 'Inside the Brass Pocket Watch',
          editionLabel: 'Pocket Almanac • Vol. 1',
          manifestUrl: './puzzles/vol1/manifest.json',
          published: true,
        },
      ],
    });

    expect(parsed).not.toBeNull();
    expect(parsed?.defaultVolumeId).toBe('vol1');
    const published = getPublishedVolumes(parsed);
    expect(published.map((v) => v.volumeId)).toEqual(['vol1', 'vol2']);
    expect(parseLibraryManifest(null)).toBeNull();
    expect(parseLibraryManifest({ volumes: [] })).toBeNull();
  });
});

describe('GitHub Pages Subpath & PWA Manifest / Service Worker Safety', () => {
  it('public/manifest.webmanifest, public/sw.js, and index.html contain zero root-relative asset paths and zero legacy Folded Back strings', () => {
    // Zero legacy Folded Back branding in PWA manifest, SW, or HTML
    expect(manifestRaw).not.toMatch(/folded[\s-]?back/i);
    expect(swRaw).not.toMatch(/folded[\s-]?back/i);
    expect(htmlRaw).not.toMatch(/folded[\s-]?back/i);

    // Strictly subpath-safe PWA manifest fields
    const manifest = JSON.parse(manifestRaw) as {
      name: string;
      short_name: string;
      start_url: string;
      scope: string;
      background_color: string;
      theme_color: string;
      icons: Array<{ src: string }>;
    };
    expect(manifest.name).toBe('THE GRAND MINIATURE');
    expect(manifest.short_name).toBe('Grand Miniature');
    expect(manifest.start_url).toBe('./');
    expect(manifest.scope).toBe('./');
    expect(manifest.background_color).toBe('#F7F3E9');
    expect(manifest.theme_color).toBe('#2C1E16');
    expect(Array.isArray(manifest.icons) && manifest.icons.length > 0).toBe(true);
    for (const icon of manifest.icons) {
      expect(icon.src.startsWith('./')).toBe(true);
      expect(icon.src.startsWith('/')).toBe(false);
    }

    // Zero root-relative asset/page paths in public/sw.js & network-only version.json
    expect(swRaw).not.toMatch(/['"]\/(assets|puzzles|index\.html|sw\.js|version\.json|manifest)/i);
    expect(swRaw).toContain("cache: 'no-store'");
    expect(swRaw).toContain("new URL('./index.html', self.registration.scope)");

    // Social link preview meta tags & synchronized baked gm-build-id matching public/version.json
    const version = JSON.parse(versionRaw) as { buildId: string };
    expect(htmlRaw).toContain(`name="gm-build-id" content="${version.buildId}"`);
    expect(htmlRaw).toContain('property="og:image" content="./assets/art/vol1-cover.webp"');
    expect(htmlRaw).toContain('name="theme-color" content="#2C1E16"');
    expect(htmlRaw).toContain('name="apple-mobile-web-app-title" content="Grand Miniature"');
  });
});
