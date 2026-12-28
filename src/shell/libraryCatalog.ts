/**
 * Multi-Volume Anthology Library Catalog for THE GRAND MINIATURE.
 * Consumes public/puzzles/library.json so Sprint 2 stays 100% focused on Issue No. 01
 * while Sprint 3 activates Issue No. 02 (Ship-in-a-Bottle) & Issue No. 03 simply by
 * publishing their manifests into library.json — zero dead buttons!
 */

import { isArcadeVolume } from './issueShelfCopy';

export const DEFAULT_LIBRARY_URL = './puzzles/library.json';

export interface LibraryVolumeRef {
  volumeId: string;
  issueNumber: number;
  title: string;
  subtitle: string;
  editionLabel: string;
  manifestUrl: string;
  coverArtUrl?: string;
  accentHex?: string;
  /** Optional total playable page count for per-issue solved progress badges (e.g., 3/13) */
  pageCount?: number;
  /** Optional concise tab label (e.g., 'Vol. 01', 'Vol. 02', 'Arcade') */
  shortBadge?: string;
  published: boolean;
}

export interface LibraryManifest {
  schemaVersion: number;
  defaultVolumeId: string;
  volumes: LibraryVolumeRef[];
}

export function parseLibraryManifest(raw: unknown): LibraryManifest | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.volumes)) return null;

  const volumes: LibraryVolumeRef[] = [];
  for (const item of obj.volumes) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const rec = item as Record<string, unknown>;
    if (
      typeof rec.volumeId === 'string' &&
      rec.volumeId.trim().length > 0 &&
      typeof rec.issueNumber === 'number' &&
      Number.isInteger(rec.issueNumber) &&
      typeof rec.title === 'string' &&
      typeof rec.manifestUrl === 'string' &&
      rec.manifestUrl.trim().length > 0
    ) {
      volumes.push({
        volumeId: rec.volumeId.trim(),
        issueNumber: rec.issueNumber,
        title: rec.title,
        subtitle: typeof rec.subtitle === 'string' ? rec.subtitle : '',
        editionLabel: typeof rec.editionLabel === 'string' ? rec.editionLabel : `Vol. ${rec.issueNumber}`,
        manifestUrl: rec.manifestUrl.trim(),
        coverArtUrl: typeof rec.coverArtUrl === 'string' ? rec.coverArtUrl.trim() : undefined,
        accentHex: typeof rec.accentHex === 'string' ? rec.accentHex.trim() : undefined,
        pageCount:
          typeof rec.pageCount === 'number' && Number.isInteger(rec.pageCount) && rec.pageCount > 0
            ? rec.pageCount
            : undefined,
        shortBadge:
          typeof rec.shortBadge === 'string' && rec.shortBadge.trim().length > 0
            ? rec.shortBadge.trim()
            : undefined,
        published: rec.published === true,
      });
    }
  }

  if (volumes.length === 0) return null;

  const defaultVolumeId =
    typeof obj.defaultVolumeId === 'string' &&
    volumes.some((v) => v.volumeId === obj.defaultVolumeId && v.published)
      ? obj.defaultVolumeId
      : (volumes.find((v) => v.published)?.volumeId ?? volumes[0]!.volumeId);

  return {
    schemaVersion: typeof obj.schemaVersion === 'number' ? obj.schemaVersion : 1,
    defaultVolumeId,
    volumes,
  };
}

export function getPublishedVolumes(library: LibraryManifest | null | undefined): LibraryVolumeRef[] {
  if (!library) return [];
  return library.volumes
    .filter((v) => v.published)
    .sort((a, b) => {
      const aArcade = isArcadeVolume(a.volumeId, a.editionLabel) ? 1 : 0;
      const bArcade = isArcadeVolume(b.volumeId, b.editionLabel) ? 1 : 0;
      if (aArcade !== bArcade) return aArcade - bArcade;
      return a.issueNumber - b.issueNumber;
    });
}
