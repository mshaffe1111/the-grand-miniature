/**
 * Cross-Volume Curated Mini-Book Playlists & Multi-Volume Folio Resolver for THE GRAND MINIATURE.
 * Consumes content/shared/curated-playlists.json + content/shared/sprint4-playlists-expansion.json
 * as single source of truth (14 curated anthologies spanning our full 35-game house across all volumes!).
 */

import rawPlaylists from '../../content/shared/curated-playlists.json';
import rawSprint4Playlists from '../../content/shared/sprint4-playlists-expansion.json';
import type { PuzzleKind, VolumeManifest, VolumePageRef } from '../contracts/puzzle';
import {
  canonicalizeCatalogType,
  getMoodForPuzzleKind,
  type FolioFilterPreference,
} from './gameModeCatalog';
import { isArcadeVolume } from './issueShelfCopy';
import type { LibraryVolumeRef } from './libraryCatalog';

export interface CuratedPlaylist {
  id: string;
  order: number;
  title: string;
  tagline: string;
  estimatedMinutes: number;
  mood: string;
  moodLabel: string;
  difficultyArc: string;
  accentHex: string;
  textOnAccentHex: string;
  emblemSlug: string;
  /** Optional target volumeId for issue-themed mini-books (e.g. 'vol4', 'vol5') */
  preferredVolumeId?: string;
  /** When true, returns empty until preferredVolumeId is live/loaded (prevents Vol. 1 fallback mismatch!) */
  requirePreferredVolume?: boolean;
  pageCount: number;
  puzzleKinds: string[];
  collectorNote: string;
}

export interface CuratedPlaylistCatalog {
  schemaVersion: string;
  brandIdentity: string;
  catalogTitle: string;
  catalogSubtitle: string;
  playlists: CuratedPlaylist[];
}

export interface CrossVolumePageEntry {
  volumeId: string;
  volumeBadge: string;
  volumeAccentHex?: string;
  page: VolumePageRef;
}

const FALLBACK_CATALOG: CuratedPlaylistCatalog = {
  schemaVersion: '2.0.0',
  brandIdentity: 'THE GRAND MINIATURE',
  catalogTitle: "Collector's Curated Mini-Books",
  catalogSubtitle: 'Hand-picked pocket anthologies spanning every press in the house.',
  playlists: [],
};

function parseCuratedCatalog(raw: unknown, rawExpansion?: unknown): CuratedPlaylistCatalog {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return FALLBACK_CATALOG;
  const obj = raw as Record<string, unknown>;
  const baseList = Array.isArray(obj.playlists) ? (obj.playlists as CuratedPlaylist[]) : [];
  const expObj =
    rawExpansion && typeof rawExpansion === 'object' && !Array.isArray(rawExpansion)
      ? (rawExpansion as Record<string, unknown>)
      : null;
  const expansionList =
    expObj && Array.isArray(expObj.playlists) ? (expObj.playlists as CuratedPlaylist[]) : [];

  const deduped = new Map<string, CuratedPlaylist>();
  for (const item of [...baseList, ...expansionList]) {
    if (item && typeof item.id === 'string' && !deduped.has(item.id)) {
      deduped.set(item.id, item);
    }
  }

  const merged = Array.from(deduped.values()).sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
  return {
    schemaVersion: typeof obj.schemaVersion === 'string' ? obj.schemaVersion : '2.0.0',
    brandIdentity: typeof obj.brandIdentity === 'string' ? obj.brandIdentity : 'THE GRAND MINIATURE',
    catalogTitle:
      typeof obj.catalogTitle === 'string' ? obj.catalogTitle : FALLBACK_CATALOG.catalogTitle,
    catalogSubtitle:
      merged.length > baseList.length
        ? `${merged.length} hand-picked pocket anthologies spanning every press in the house—from five-minute sprints to all 35 classic genres.`
        : typeof obj.catalogSubtitle === 'string'
          ? obj.catalogSubtitle
          : FALLBACK_CATALOG.catalogSubtitle,
    playlists: merged,
  };
}

export const CURATED_PLAYLIST_CATALOG: CuratedPlaylistCatalog = parseCuratedCatalog(
  rawPlaylists,
  rawSprint4Playlists,
);
export const CURATED_PLAYLISTS: CuratedPlaylist[] = CURATED_PLAYLIST_CATALOG.playlists;

export function getCuratedPlaylistById(playlistId: string | null | undefined): CuratedPlaylist | null {
  if (!playlistId) return null;
  return CURATED_PLAYLISTS.find((p) => p.id === playlistId) ?? null;
}

/**
 * Pass 19 [P1]: Dynamically sync Omnibus playlist title count (e.g. "The Grand 30-Game Omnibus")
 * with the actual live resolved page count (26p on Sprint 3, 30p/35p on Sprint 4) so title & badge NEVER drift!
 */
export function formatCuratedPlaylistTitle(
  playlist: CuratedPlaylist,
  matchedCount: number,
): string {
  if (/\b\d+-Game Omnibus\b/i.test(playlist.title)) {
    return matchedCount > 0
      ? playlist.title.replace(/\b\d+-Game Omnibus\b/i, `${matchedCount}-Game Omnibus`)
      : playlist.title.replace(/\b\d+-Game Omnibus\b/i, 'Anthology Omnibus');
  }
  if (/·\s*\d+p\b/i.test(playlist.title)) {
    return matchedCount > 0
      ? playlist.title.replace(/·\s*\d+p\b/i, `· ${matchedCount}p`)
      : playlist.title.replace(/\s*·\s*\d+p\b/i, '');
  }
  return playlist.title;
}

/** Normalize playlist JSON kind identifiers (e.g. 'dot-to-dot-coloring' -> 'dot-to-dot') to runtime PuzzleKind */
export function normalizePlaylistKind(rawKind: string): PuzzleKind | string {
  if (rawKind === 'dot-to-dot-coloring') return 'dot-to-dot';
  return rawKind;
}

/**
 * Build a flat, ordered list of live pages across all published volumes whose manifests are loaded.
 * Always includes the active manifest even in single-volume mode.
 */
export function buildCrossVolumeEntries(
  publishedVolumes: LibraryVolumeRef[],
  loadedManifests: Record<string, VolumeManifest>,
  activeVolumeId: string,
  activeManifest: VolumeManifest | null,
): CrossVolumePageEntry[] {
  const entries: CrossVolumePageEntry[] = [];
  const seenVolumes = new Set<string>();

  const appendManifest = (volId: string, manifest: VolumeManifest, ref?: LibraryVolumeRef) => {
    if (seenVolumes.has(volId)) return;
    seenVolumes.add(volId);
    const isArc = isArcadeVolume(volId, ref?.editionLabel ?? manifest.editionLabel);
    const badge =
      ref?.shortBadge ??
      (isArc ? 'Arcade' : `Vol. ${String(ref?.issueNumber ?? manifest.issueNumber).padStart(2, '0')}`);
    const accent = ref?.accentHex;
    for (const page of manifest.pages) {
      entries.push({
        volumeId: volId,
        volumeBadge: badge,
        volumeAccentHex: accent,
        page,
      });
    }
  };

  for (const vol of publishedVolumes) {
    const man = loadedManifests[vol.volumeId] ?? (vol.volumeId === activeVolumeId ? activeManifest : null);
    if (man) {
      appendManifest(vol.volumeId, man, vol);
    }
  }

  if (activeManifest && !seenVolumes.has(activeVolumeId)) {
    const ref = publishedVolumes.find((v) => v.volumeId === activeVolumeId);
    appendManifest(activeVolumeId, activeManifest, ref);
  }

  return entries;
}

/**
 * Resolve a Curated Mini-Book playlist across all loaded published volumes in exact curated order!
 * Matches exact PuzzleKind first (so 'mini-crossword' vs 'classic-crossword' stay distinct), then
 * falls back cleanly to canonical catalog type if needed. Zero duplicate pages!
 */
export function resolveCuratedPlaylistEntries(
  playlist: CuratedPlaylist,
  allEntries: CrossVolumePageEntry[],
): CrossVolumePageEntry[] {
  const preferredVol = playlist.preferredVolumeId?.trim() || null;
  const preferredEntries = preferredVol
    ? allEntries.filter((e) => e.volumeId === preferredVol)
    : [];
  if (preferredVol && playlist.requirePreferredVolume && preferredEntries.length === 0) {
    return [];
  }

  const searchOrder =
    preferredEntries.length > 0
      ? [
          ...preferredEntries,
          ...(playlist.requirePreferredVolume
            ? []
            : allEntries.filter((e) => e.volumeId !== preferredVol)),
        ]
      : allEntries;

  const picked: CrossVolumePageEntry[] = [];
  const usedKeys = new Set<string>();

  for (const rawKind of playlist.puzzleKinds) {
    const normalized = normalizePlaylistKind(rawKind);
    const canonical = canonicalizeCatalogType(normalized);

    let match = searchOrder.find((entry) => {
      const key = `${entry.volumeId}::${entry.page.puzzleId}`;
      return !usedKeys.has(key) && entry.page.kind === normalized;
    });

    if (!match) {
      match = searchOrder.find((entry) => {
        const key = `${entry.volumeId}::${entry.page.puzzleId}`;
        return !usedKeys.has(key) && canonicalizeCatalogType(entry.page.kind) === canonical;
      });
    }

    if (match) {
      usedKeys.add(`${match.volumeId}::${match.page.puzzleId}`);
      picked.push(match);
    }
  }

  return picked;
}

/**
 * Filter live entries according to the active Mood, Curated Playlist, or Pick-Your-Genres Folio!
 * - In 'all' mode: strictly returns activeVolumeId's own pages.
 * - In curated playlist mode ('custom' + playlist-* activePresetId): resolves across ALL published volumes in curated order!
 * - In mood or genre-pick mode: honors filter.scope ('all-volumes' default when multi-volume, or 'current-volume').
 */
export function filterCrossVolumeEntriesByFolio(
  allEntries: CrossVolumePageEntry[],
  filter: FolioFilterPreference,
  activeVolumeId: string,
  hasMultipleVolumes: boolean,
): CrossVolumePageEntry[] {
  const currentEntries = allEntries.filter((e) => e.volumeId === activeVolumeId);
  if (filter.mode === 'all') {
    return currentEntries;
  }

  const effectiveScope =
    filter.mode === 'custom'
      ? hasMultipleVolumes && filter.scope !== 'current-volume'
        ? 'all-volumes'
        : 'current-volume'
      : hasMultipleVolumes && filter.scope === 'all-volumes'
        ? 'all-volumes'
        : 'current-volume';
  const pool = effectiveScope === 'all-volumes' ? allEntries : currentEntries;

  if (filter.mode === 'custom') {
    const playlist = getCuratedPlaylistById(filter.activePresetId);
    if (playlist) {
      const resolved = resolveCuratedPlaylistEntries(playlist, pool);
      return resolved.length > 0 ? resolved : resolveCuratedPlaylistEntries(playlist, allEntries);
    }
    if (filter.customTypes.length === 0) {
      return pool;
    }
    return pool.filter((entry) => {
      const canonical = canonicalizeCatalogType(entry.page.kind);
      return filter.customTypes.includes(canonical) || filter.customTypes.includes(entry.page.kind);
    });
  }

  return pool.filter((entry) => getMoodForPuzzleKind(entry.page.kind) === filter.mode);
}
