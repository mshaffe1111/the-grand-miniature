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

export type PageSaveRecord<TState = unknown> = SavedPuzzleEnvelope<TState> & {
  /** Sticky collector achievement: stays true across Play Again fresh-board resets so Gallery keeps Stamped ✓ & Vault Seals stay unlocked! */
  everSolved?: boolean;
};

export function isPageStamped(env?: PageSaveRecord<unknown> | null): boolean {
  return Boolean(env?.solved || env?.everSolved);
}

/**
 * Pass 20 [P0-BLOCKER-MULTIBOARD-STALE-SOLVED]: Identify framed Free-Color Studio plates
 * that legitimately remain solved: true even when numbered paint-by-number coverage is < 100%.
 */
export function isFramedFreeColorRecord(
  kind: string,
  data: unknown,
  progressPercent: number,
): boolean {
  if (kind !== 'coloring' && kind !== 'dot-to-dot') return false;
  if (progressPercent <= 0) return false;
  if (!data || typeof data !== 'object' || Array.isArray(data)) return false;
  const rec = data as Record<string, unknown>;
  const nestedCs =
    rec.coloringState && typeof rec.coloringState === 'object' && !Array.isArray(rec.coloringState)
      ? (rec.coloringState as Record<string, unknown>)
      : rec.coloring && typeof rec.coloring === 'object' && !Array.isArray(rec.coloring)
        ? (rec.coloring as Record<string, unknown>)
        : null;
  const hasArtwork =
    (typeof rec.artworkDataUrl === 'string' && rec.artworkDataUrl.startsWith('data:image/')) ||
    (typeof nestedCs?.artworkDataUrl === 'string' &&
      nestedCs.artworkDataUrl.startsWith('data:image/'));
  const isFramed =
    rec.freeFramed === true ||
    rec.framed === true ||
    nestedCs?.freeFramed === true ||
    nestedCs?.framed === true;
  return hasArtwork || isFramed;
}

export interface BookSaveState {
  schemaVersion: number;
  muted: boolean;
  volume: number;
  reducedMotion: MotionPreference;
  highContrast: boolean;
  activePageNumber: number | null;
  vaultCracked: boolean;
  folioFilter: FolioFilterPreference;
  bookmarks: Record<string, boolean>;
  puzzles: Record<string, PageSaveRecord<unknown>>;
}

export function createDefaultBookSave(): BookSaveState {
  return {
    schemaVersion: BOOK_SAVE_SCHEMA_VERSION,
    muted: false,
    volume: 0.8,
    reducedMotion: 'system',
    highContrast: false,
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

function sanitizeBookSave(raw: unknown): { state: BookSaveState; healedDirtySolved: boolean } {
  const fallback = createDefaultBookSave();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { state: fallback, healedDirtySolved: false };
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
  const highContrast = typeof obj.highContrast === 'boolean' ? obj.highContrast : false;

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
    const scope =
      ff.scope === 'all-volumes' || ff.scope === 'current-volume' ? ff.scope : undefined;
    folioFilter = scope
      ? { mode, customTypes, activePresetId, scope }
      : { mode, customTypes, activePresetId };
  }

  const bookmarks: Record<string, boolean> = {};
  if (obj.bookmarks && typeof obj.bookmarks === 'object' && !Array.isArray(obj.bookmarks)) {
    for (const [k, v] of Object.entries(obj.bookmarks as Record<string, unknown>)) {
      if (typeof v === 'boolean') {
        bookmarks[k] = v;
      }
    }
  }

  const puzzles: Record<string, PageSaveRecord<unknown>> = {};
  let healedDirtySolved = false;
  if (obj.puzzles && typeof obj.puzzles === 'object' && !Array.isArray(obj.puzzles)) {
    for (const [puzzleId, env] of Object.entries(obj.puzzles as Record<string, unknown>)) {
      if (isValidEnvelope(env)) {
        const clampedProgress = Math.max(0, Math.min(100, env.progressPercent));
        const rawEver = (env as unknown as Record<string, unknown>).everSolved;
        const framedFreeColor = isFramedFreeColorRecord(env.kind, env.data, clampedProgress);
        // Pass 20 Dirty-Save Auto-Healer: pre-fix localStorage records left solved=true on
        // unsolved 0% / 12% / 18% active boards -> auto-heal to solved=false while preserving everSolved=true!
        const isDirtyStaleSolved = env.solved && clampedProgress < 100 && !framedFreeColor;
        if (isDirtyStaleSolved) {
          healedDirtySolved = true;
        }
        const activeSolved = isDirtyStaleSolved ? false : env.solved;
        const everSolved = isDirtyStaleSolved
          ? true
          : typeof rawEver === 'boolean'
            ? rawEver
            : activeSolved
              ? true
              : undefined;
        puzzles[puzzleId] = {
          stateVersion: env.stateVersion,
          puzzleId: env.puzzleId,
          kind: env.kind as PuzzleKind,
          solved: activeSolved,
          ...(everSolved !== undefined ? { everSolved } : {}),
          solvedAtIso: typeof env.solvedAtIso === 'string' ? env.solvedAtIso : undefined,
          bookmarked: env.bookmarked,
          elapsedMs: Math.max(0, env.elapsedMs),
          hintsUsed: Math.max(0, env.hintsUsed),
          progressPercent: clampedProgress,
          data: env.data,
        };
      }
    }
  }

  return {
    state: {
      schemaVersion: BOOK_SAVE_SCHEMA_VERSION,
      muted,
      volume,
      reducedMotion,
      highContrast,
      activePageNumber,
      vaultCracked,
      folioFilter,
      bookmarks,
      puzzles,
    },
    healedDirtySolved,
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
    const { state, healedDirtySolved } = sanitizeBookSave(parsed);
    if (healedDirtySolved) {
      saveBookSave(state, volumeId);
    }
    return state;
  } catch {
    // Corrupt JSON detected: heal safely back to clean defaults without throwing
    const clean = createDefaultBookSave();
    saveBookSave(clean, volumeId);
    return clean;
  }
}

function stripRedundantArtworkCopies(state: BookSaveState): BookSaveState {
  const compactPuzzles: Record<string, PageSaveRecord<unknown>> = {};
  for (const [id, env] of Object.entries(state.puzzles)) {
    if (env.data && typeof env.data === 'object' && !Array.isArray(env.data)) {
      const rec = { ...(env.data as Record<string, unknown>) };
      if (typeof rec.artworkDataUrl === 'string' && rec.artworkDataUrl.length > 4096) {
        delete rec.artworkDataUrl;
      }
      if (rec.coloringState && typeof rec.coloringState === 'object' && !Array.isArray(rec.coloringState)) {
        const cs = { ...(rec.coloringState as Record<string, unknown>) };
        if (typeof cs.artworkDataUrl === 'string' && cs.artworkDataUrl.length > 4096) {
          delete cs.artworkDataUrl;
        }
        rec.coloringState = cs;
      }
      compactPuzzles[id] = { ...env, data: rec };
    } else {
      compactPuzzles[id] = env;
    }
  }
  return { ...state, puzzles: compactPuzzles };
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
    // QuotaExceededError fallback: strip redundant embedded artworkDataUrl copies (already stored in gm_artwork_<id>)
    // so solved flags, 100% stamps, bookmarks, and vault state NEVER fail to persist!
    try {
      const compact = stripRedundantArtworkCopies(state);
      storage.setItem(
        key,
        JSON.stringify({
          ...compact,
          schemaVersion: BOOK_SAVE_SCHEMA_VERSION,
        }),
      );
    } catch {
      // Private-mode restriction: keep running cleanly in memory
    }
  }
}

export function loadPuzzleEnvelope<TState = unknown>(
  puzzleId: string,
  volumeId?: string,
): PageSaveRecord<TState> | null {
  const book = loadBookSave(volumeId);
  const env = book.puzzles[puzzleId];
  return env ? (env as PageSaveRecord<TState>) : null;
}

export function savePuzzleEnvelope<TState = unknown>(
  envelope: PageSaveRecord<TState>,
  volumeId?: string,
): BookSaveState {
  const book = loadBookSave(volumeId);
  const normalized: PageSaveRecord<TState> =
    envelope.solved && envelope.everSolved === undefined
      ? { ...envelope, everSolved: true }
      : envelope;
  const next: BookSaveState = {
    ...book,
    bookmarks: {
      ...book.bookmarks,
      [normalized.puzzleId]: normalized.bookmarked,
    },
    puzzles: {
      ...book.puzzles,
      [normalized.puzzleId]: normalized,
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

/**
 * Count solved puzzles strictly within a volume's valid page catalog so legacy, removed,
 * or cross-volume keys in localStorage can NEVER push a volume tally above its pageCount!
 */
export function countSolvedPagesForVolume(params: {
  volumeId: string;
  puzzles?: Record<string, PageSaveRecord<unknown>>;
  manifest?: { volumeId?: string; pages: ReadonlyArray<{ puzzleId: string }> } | null;
  fallbackPageCount?: number;
}): number {
  const puzzleMap = params.puzzles ?? loadBookSave(params.volumeId).puzzles;
  const manifestMatchesVolume =
    !params.manifest?.volumeId || params.manifest.volumeId === params.volumeId;
  if (params.manifest && manifestMatchesVolume && params.manifest.pages.length > 0) {
    let count = 0;
    for (const page of params.manifest.pages) {
      if (isPageStamped(puzzleMap[page.puzzleId])) {
        count += 1;
      }
    }
    return count;
  }
  const raw = Object.values(puzzleMap).filter((p) => isPageStamped(p)).length;
  const maxPages = params.fallbackPageCount ?? 0;
  return maxPages > 0 ? Math.min(maxPages, raw) : raw;
}
