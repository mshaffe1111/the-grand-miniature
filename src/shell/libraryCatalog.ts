/**
 * Multi-Volume Anthology Library Catalog for THE GRAND MINIATURE.
 * Consumes public/puzzles/library.json so Sprint 2 stays 100% focused on Issue No. 01
 * while Sprint 3 activates Issue No. 02 (Ship-in-a-Bottle) & Issue No. 03 simply by
 * publishing their manifests into library.json — zero dead buttons!
 */

import { resolveAssetUrl } from '../contracts/puzzle';
import { isArcadeVolume } from './issueShelfCopy';

export const DEFAULT_LIBRARY_URL = './puzzles/library.json';

/**
 * Verified bundled Option B Mobile 4G spine thumbnails (`96x128` ~2.8 KB 1x, `192x256` ~13.5 KB @2x)
 * keyed by canonical volumeId. Only matched when coverArtUrl points at the matching bundled cover
 * so custom test fixtures never trigger speculative 404 probes!
 */
const VERIFIED_COVER_THUMBS: Record<string, { cover: string; x1: string; x2: string }> = {
  vol1: {
    cover: './assets/art/vol1-cover.webp',
    x1: './assets/art/thumbs/cover-vol1.webp',
    x2: './assets/art/thumbs/cover-vol1@2x.webp',
  },
  vol2: {
    cover: './assets/art/vol2-cover.webp',
    x1: './assets/art/thumbs/cover-vol2.webp',
    x2: './assets/art/thumbs/cover-vol2@2x.webp',
  },
  vol3: {
    cover: './assets/art/vol3-cover.webp',
    x1: './assets/art/thumbs/cover-vol3.webp',
    x2: './assets/art/thumbs/cover-vol3@2x.webp',
  },
  vol4: {
    cover: './assets/art/vol4-cover.webp',
    x1: './assets/art/thumbs/cover-vol4.webp',
    x2: './assets/art/thumbs/cover-vol4@2x.webp',
  },
  vol5: {
    cover: './assets/art/vol5-cover.webp',
    x1: './assets/art/thumbs/cover-vol5.webp',
    x2: './assets/art/thumbs/cover-vol5@2x.webp',
  },
  vol6: {
    cover: './assets/art/vol6-cover.webp',
    x1: './assets/art/thumbs/cover-vol6.webp',
    x2: './assets/art/thumbs/cover-vol6@2x.webp',
  },
  arcade: {
    cover: './assets/art/arcade-cover.webp',
    x1: './assets/art/thumbs/cover-arcade.webp',
    x2: './assets/art/thumbs/cover-arcade@2x.webp',
  },
  arcade2: {
    cover: './assets/art/arcade2-cover.webp',
    x1: './assets/art/thumbs/cover-arcade2.webp',
    x2: './assets/art/thumbs/cover-arcade2@2x.webp',
  },
  originals: {
    cover: './assets/art/vol1-cover.webp',
    x1: './assets/art/thumbs/cover-vol1.webp',
    x2: './assets/art/thumbs/cover-vol1@2x.webp',
  },
};

export function isOriginalsVolume(volumeId?: string | null, editionLabel?: string | null): boolean {
  if (volumeId && /^originals$/i.test(volumeId.trim())) return true;
  if (editionLabel && /originals/i.test(editionLabel)) return true;
  return false;
}

export interface LibraryVolumeRef {
  volumeId: string;
  issueNumber: number;
  title: string;
  subtitle: string;
  editionLabel: string;
  manifestUrl: string;
  coverArtUrl?: string;
  /** Optional 96x128 (~2.8 KB) Mobile 4G bookshelf spine thumbnail */
  coverThumbUrl?: string;
  /** Optional 192x256 (~13.5 KB) Retina @2x Collector's Shelf cover thumbnail */
  coverThumb2xUrl?: string;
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
        coverThumbUrl:
          typeof rec.coverThumbUrl === 'string' && rec.coverThumbUrl.trim().length > 0
            ? rec.coverThumbUrl.trim()
            : undefined,
        coverThumb2xUrl:
          typeof rec.coverThumb2xUrl === 'string' && rec.coverThumb2xUrl.trim().length > 0
            ? rec.coverThumb2xUrl.trim()
            : undefined,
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
      const aRank = isArcadeVolume(a.volumeId, a.editionLabel)
        ? 2
        : isOriginalsVolume(a.volumeId, a.editionLabel)
          ? 1
          : 0;
      const bRank = isArcadeVolume(b.volumeId, b.editionLabel)
        ? 2
        : isOriginalsVolume(b.volumeId, b.editionLabel)
          ? 1
          : 0;
      if (aRank !== bRank) return aRank - bRank;
      return a.issueNumber - b.issueNumber;
    });
}

function getVerifiedBundledThumbs(
  vol: Pick<LibraryVolumeRef, 'volumeId' | 'coverArtUrl'>,
): { x1: string; x2: string } | null {
  const entry = VERIFIED_COVER_THUMBS[vol.volumeId];
  if (!entry) return null;
  if (!vol.coverArtUrl || vol.coverArtUrl.trim() === entry.cover) {
    return { x1: entry.x1, x2: entry.x2 };
  }
  return null;
}

/**
 * Resolve lightweight 96x128 (~2.8 KB) spine thumbnail URL for 18x24px bookshelf tabs & Collector cards.
 * Prefers explicit `coverThumbUrl`, then verified bundled Option B thumbs (zero 404s!), then `coverArtUrl`.
 */
export function resolveVolumeThumbUrl(
  vol: Pick<LibraryVolumeRef, 'volumeId' | 'coverThumbUrl' | 'coverArtUrl'>,
): string | null {
  if (vol.coverThumbUrl) return vol.coverThumbUrl;
  const bundled = getVerifiedBundledThumbs(vol);
  if (bundled) return bundled.x1;
  return vol.coverArtUrl ?? null;
}

/**
 * Resolve responsive `1x, 2x` srcSet (`96x128` + `192x256`) for 72–76x96–100px Collector's Shelf plates.
 * Bookshelf 18x24px tabs intentionally omit @2x because 96x128 already exceeds 3x iPhone Pro density!
 */
export function resolveVolumeThumbSrcSet(
  vol: Pick<LibraryVolumeRef, 'volumeId' | 'coverThumbUrl' | 'coverThumb2xUrl' | 'coverArtUrl'>,
): string | undefined {
  const bundled = getVerifiedBundledThumbs(vol);
  const x1 = vol.coverThumbUrl ?? bundled?.x1;
  const x2 = vol.coverThumb2xUrl ?? (!vol.coverThumbUrl ? bundled?.x2 : undefined);
  if (!x1 || !x2) return undefined;
  return `${resolveAssetUrl(x1)} 1x, ${resolveAssetUrl(x2)} 2x`;
}
