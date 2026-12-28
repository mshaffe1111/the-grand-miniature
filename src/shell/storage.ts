/**
 * Versioned Safe Persistence Store for THE GRAND MINIATURE.
 * Handles SavedPuzzleEnvelope, dog-ear bookmarks, mute preference, active page tracking,
 * and strict zero-crash recovery from corrupt or malformed localStorage JSON.
 */

import type { PuzzleKind, SavedPuzzleEnvelope } from '../contracts/puzzle';
import {
  DEFAULT_FOLIO_FILTER,
  type FolioFilterPreference,
  type GalleryFilterMode,
} from './gameModeCatalog';

export const BOOK_STORAGE_KEY = 'folded_back_save_v1';
export const ACTIVE_VOLUME_STORAGE_KEY = 'gm_active_volume_v1';
export const DEFAULT_VOLUME_ID = 'vol1';
export const BOOK_SAVE_SCHEMA_VERSION = 1;

/**
 * Resolve per-volume localStorage key:
 * - 'vol1' (default) strictly preserves legacy 'folded_back_save_v1' for 100% backward compatibility
 * - 'vol2', 'vol3', etc. isolate save state cleanly under 'folded_back_save_v1_<volumeId>'
 */
export function getBookStorageKey(volumeId?: string): string {
  const clean = volumeId?.trim();
  if (!clean || clean === DEFAULT_VOLUME_ID) {
    return BOOK_STORAGE_KEY;
  }
  return `${BOOK_STORAGE_KEY}_${clean}`;
}

export function getActiveVolumeId(): string | null {
  const storage = getStorageSafe();
  if (!storage) return null;
  try {
    const val = storage.getItem(ACTIVE_VOLUME_STORAGE_KEY);
    return val && val.trim().length > 0 ? val.trim() : null;
  } catch {
    return null;
  }
}

export function setActiveVolumeId(volumeId: string): void {
  const storage = getStorageSafe();
  if (!storage) return;
  const clean = volumeId.trim();
  if (!clean) return;
  try {
    storage.setItem(ACTIVE_VOLUME_STORAGE_KEY, clean);
  } catch {
    // Ignore storage write errors in restricted browsing modes
  }
}

export type MotionPreference = 'system' | 'reduce';

export interface BookSaveState {
  schemaVersion: number;
  muted: boolean;
  volume: number;
  reducedMotion: MotionPreference;
  activePageNumber: number | null;
  vaultCracked: boolean;
  folioFilter: FolioFilterPreference;
  bookmarks: Record<string, boolean>;
  puzzles: Record<string, SavedPuzzleEnvelope<unknown>>;
}

export function createDefaultBookSave(): BookSaveState {
  return {
    schemaVersion: BOOK_SAVE_SCHEMA_VERSION,
    muted: false,
    volume: 0.8,
    reducedMotion: 'system',
    activePageNumber: null,
    vaultCracked: false,
    folioFilter: { ...DEFAULT_FOLIO_FILTER, customTypes: [] },
    bookmarks: {},
    puzzles: {},
  };
}

function getStorageSafe(): Storage | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return null;
    }
    return window.localStorage;
  } catch {
    return null;
  }
}

function isValidEnvelope(value: unknown): value is SavedPuzzleEnvelope<unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const rec = value as Record<string, unknown>;
  return (
    typeof rec.stateVersion === 'number' &&
    Number.isFinite(rec.stateVersion) &&
    typeof rec.puzzleId === 'string' &&
    rec.puzzleId.length > 0 &&
    typeof rec.kind === 'string' &&
    typeof rec.solved === 'boolean' &&
    typeof rec.bookmarked === 'boolean' &&
    typeof rec.elapsedMs === 'number' &&
    Number.isFinite(rec.elapsedMs) &&
    typeof rec.hintsUsed === 'number' &&
    Number.isFinite(rec.hintsUsed) &&
    typeof rec.progressPercent === 'number' &&
    Number.isFinite(rec.progressPercent)
  );
}

function sanitizeBookSave(raw: unknown): BookSaveState {
  const fallback = createDefaultBookSave();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return fallback;
  }

  const obj = raw as Record<string, unknown>;
  const muted = typeof obj.muted === 'boolean' ? obj.muted : false;
  const volume =
    typeof obj.volume === 'number' && Number.isFinite(obj.volume)
      ? Math.max(0, Math.min(1, obj.volume))
      : 0.8;
  const reducedMotion: MotionPreference =
    obj.reducedMotion === 'reduce' ? 'reduce' : 'system';
  const activePageNumber =
    typeof obj.activePageNumber === 'number' &&
    Number.isInteger(obj.activePageNumber) &&
    obj.activePageNumber > 0
      ? obj.activePageNumber
      : null;
  const vaultCracked = typeof obj.vaultCracked === 'boolean' ? obj.vaultCracked : false;

  const validModes: GalleryFilterMode[] = [
    'all',
    'ink-and-wit',
    'clockwork-logic',
    'brass-magnifier',
    'stained-glass-studio',
    'custom',
  ];
  let folioFilter: FolioFilterPreference = { ...DEFAULT_FOLIO_FILTER, customTypes: [] };
  if (obj.folioFilter && typeof obj.folioFilter === 'object' && !Array.isArray(obj.folioFilter)) {
    const ff = obj.folioFilter as Record<string, unknown>;
    const mode: GalleryFilterMode =
      typeof ff.mode === 'string' && validModes.includes(ff.mode as GalleryFilterMode)
        ? (ff.mode as GalleryFilterMode)
        : 'all';
    const customTypes = Array.isArray(ff.customTypes)
      ? ff.customTypes.filter((t): t is string => typeof t === 'string' && t.length > 0)
      : [];
    const activePresetId =
      typeof ff.activePresetId === 'string' && ff.activePresetId.length > 0
        ? ff.activePresetId
        : null;
    folioFilter = { mode, customTypes, activePresetId };
  }

  const bookmarks: Record<string, boolean> = {};
  if (obj.bookmarks && typeof obj.bookmarks === 'object' && !Array.isArray(obj.bookmarks)) {
    for (const [k, v] of Object.entries(obj.bookmarks as Record<string, unknown>)) {
      if (typeof v === 'boolean') {
        bookmarks[k] = v;
      }
    }
  }

  const puzzles: Record<string, SavedPuzzleEnvelope<unknown>> = {};
  if (obj.puzzles && typeof obj.puzzles === 'object' && !Array.isArray(obj.puzzles)) {
    for (const [puzzleId, env] of Object.entries(obj.puzzles as Record<string, unknown>)) {
      if (isValidEnvelope(env)) {
        puzzles[puzzleId] = {
          stateVersion: env.stateVersion,
          puzzleId: env.puzzleId,
          kind: env.kind as PuzzleKind,
          solved: env.solved,
          solvedAtIso: typeof env.solvedAtIso === 'string' ? env.solvedAtIso : undefined,
          bookmarked: env.bookmarked,
          elapsedMs: Math.max(0, env.elapsedMs),
          hintsUsed: Math.max(0, env.hintsUsed),
          progressPercent: Math.max(0, Math.min(100, env.progressPercent)),
          data: env.data,
        };
      }
    }
  }

  return {
    schemaVersion: BOOK_SAVE_SCHEMA_VERSION,
    muted,
    volume,
    reducedMotion,
    activePageNumber,
    vaultCracked,
    folioFilter,
    bookmarks,
    puzzles,
  };
}

export function loadBookSave(volumeId?: string): BookSaveState {
  const storage = getStorageSafe();
  if (!storage) return createDefaultBookSave();
  const key = getBookStorageKey(volumeId);

  try {
    const rawText = storage.getItem(key);
    if (!rawText) return createDefaultBookSave();

    const parsed: unknown = JSON.parse(rawText);
    return sanitizeBookSave(parsed);
  } catch {
    // Corrupt JSON detected: heal safely back to clean defaults without throwing
    const clean = createDefaultBookSave();
    saveBookSave(clean, volumeId);
    return clean;
  }
}

export function saveBookSave(state: BookSaveState, volumeId?: string): void {
  const storage = getStorageSafe();
  if (!storage) return;
  const key = getBookStorageKey(volumeId);

  try {
    const serialized = JSON.stringify({
      ...state,
      schemaVersion: BOOK_SAVE_SCHEMA_VERSION,
    });
    storage.setItem(key, serialized);
  } catch {
    // QuotaExceededError or private-mode restriction: keep running cleanly in memory
  }
}

export function loadPuzzleEnvelope<TState = unknown>(
  puzzleId: string,
  volumeId?: string,
): SavedPuzzleEnvelope<TState> | null {
  const book = loadBookSave(volumeId);
  const env = book.puzzles[puzzleId];
  return env ? (env as SavedPuzzleEnvelope<TState>) : null;
}

export function savePuzzleEnvelope<TState = unknown>(
  envelope: SavedPuzzleEnvelope<TState>,
  volumeId?: string,
): BookSaveState {
  const book = loadBookSave(volumeId);
  const next: BookSaveState = {
    ...book,
    bookmarks: {
      ...book.bookmarks,
      [envelope.puzzleId]: envelope.bookmarked,
    },
    puzzles: {
      ...book.puzzles,
      [envelope.puzzleId]: envelope,
    },
  };
  saveBookSave(next, volumeId);
  return next;
}

export function isPageBookmarked(puzzleId: string, volumeId?: string): boolean {
  const book = loadBookSave(volumeId);
  return Boolean(book.bookmarks[puzzleId] || book.puzzles[puzzleId]?.bookmarked);
}

export function togglePageBookmark(puzzleId: string, volumeId?: string): boolean {
  const book = loadBookSave(volumeId);
  const nextValue = !Boolean(book.bookmarks[puzzleId] || book.puzzles[puzzleId]?.bookmarked);
  const existing = book.puzzles[puzzleId];

  const next: BookSaveState = {
    ...book,
    bookmarks: {
      ...book.bookmarks,
      [puzzleId]: nextValue,
    },
    puzzles: existing
      ? {
          ...book.puzzles,
          [puzzleId]: {
            ...existing,
            bookmarked: nextValue,
          },
        }
      : book.puzzles,
  };

  saveBookSave(next, volumeId);
  return nextValue;
}

export function getMutedPreference(volumeId?: string): boolean {
  return loadBookSave(volumeId).muted;
}

export function setMutedPreference(muted: boolean, volumeId?: string): void {
  const book = loadBookSave(volumeId);
  saveBookSave({ ...book, muted: Boolean(muted) }, volumeId);
}

export function getLastActivePage(volumeId?: string): number | null {
  return loadBookSave(volumeId).activePageNumber;
}

export function setLastActivePage(pageNumber: number | null, volumeId?: string): void {
  const book = loadBookSave(volumeId);
  saveBookSave({ ...book, activePageNumber: pageNumber }, volumeId);
}

export function setVaultCrackedPreference(cracked: boolean, volumeId?: string): void {
  const book = loadBookSave(volumeId);
  saveBookSave({ ...book, vaultCracked: Boolean(cracked) }, volumeId);
}

export function clearBookSave(volumeId?: string): void {
  const storage = getStorageSafe();
  if (!storage) return;
  try {
    storage.removeItem(getBookStorageKey(volumeId));
  } catch {
    // Ignore storage removal errors
  }
}
