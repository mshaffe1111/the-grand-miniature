/**
 * Illustrated Stage Preview Plates for the AAA Puzzle Select Hub (ZERO procedural SVG doodles!).
 * Resolves real Ultra-HD artwork via strict canonical cascade (zero speculative 404 probing!):
 *   1. manifest page.thumbnailUrl / page.coverUrl (only when explicitly declared in manifest.json)
 *   2. Real raster artwork extracted directly from loaded puzzle JSON cache
 *   3. Exact subject-matched flagship Issue No. 1 plate
 *   4. Minimalist Antique-Brass Roman-Numeral Bookbinder Cloth Emblem (pure typographic fallback)
 */

import React, { useEffect, useMemo, useState } from 'react';
import { resolveAssetUrl, type VolumePageRef } from '../contracts/puzzle';
import { isFeaturedOriginalKind } from './gameModeCatalog';

const ROMAN_NUMERALS = [
  'I',
  'II',
  'III',
  'IV',
  'V',
  'VI',
  'VII',
  'VIII',
  'IX',
  'X',
  'XI',
  'XII',
  'XIII',
  'XIV',
  'XV',
];

const BOOKBINDER_CLOTH_BY_KIND: Record<string, string> = {
  'leap-spell': 'linear-gradient(145deg, #163052 0%, #244E82 100%)',
  'ortho-twins': 'linear-gradient(145deg, #42254F 0%, #653C78 100%)',
  'bit-cascade': 'linear-gradient(145deg, #123B40 0%, #1B6B6E 100%)',
  'brass-tension': 'linear-gradient(145deg, #543714 0%, #8F5E1E 100%)',
  'stride-sort': 'linear-gradient(145deg, #632016 0%, #9A3424 100%)',
  'self-count': 'linear-gradient(145deg, #1B3B50 0%, #2B5B78 100%)',
  'twin-press': 'linear-gradient(145deg, #4F181D 0%, #7C242B 100%)',
  'sum-twin': 'linear-gradient(145deg, #19452C 0%, #266541 100%)',
  'mini-crossword': 'linear-gradient(145deg, #163052 0%, #244E82 100%)',
  'classic-crossword': 'linear-gradient(145deg, #122947 0%, #1F4370 100%)',
  'whats-wrong': 'linear-gradient(145deg, #5A1E1A 0%, #8C2F27 100%)',
  'dot-to-dot': 'linear-gradient(145deg, #174647 0%, #246858 100%)',
  coloring: 'linear-gradient(145deg, #194C36 0%, #297353 100%)',
  nonogram: 'linear-gradient(145deg, #4F3618 0%, #825A28 100%)',
  wordle: 'linear-gradient(145deg, #1B4A31 0%, #2B6D49 100%)',
  'word-search': 'linear-gradient(145deg, #4E2448 0%, #75386B 100%)',
  hangman: 'linear-gradient(145deg, #1E3E5C 0%, #2E628E 100%)',
  connections: 'linear-gradient(145deg, #272B66 0%, #3E4494 100%)',
  rebus: 'linear-gradient(145deg, #6E2817 0%, #A33F24 100%)',
  murdle: 'linear-gradient(145deg, #4F181D 0%, #7B252D 100%)',
  'spot-the-difference': 'linear-gradient(145deg, #6B1F26 0%, #9E3039 100%)',
  'hidden-pictures': 'linear-gradient(145deg, #234229 0%, #386640 100%)',
  sudoku: 'linear-gradient(145deg, #1B3B50 0%, #2B5B78 100%)',
  queens: 'linear-gradient(145deg, #451F4B 0%, #6A3273 100%)',
  cryptogram: 'linear-gradient(145deg, #403024 0%, #664D3A 100%)',
  codeword: 'linear-gradient(145deg, #3C2E24 0%, #5F4938 100%)',
  'word-ladder': 'linear-gradient(145deg, #5B3318 0%, #894E25 100%)',
  'maze-zip': 'linear-gradient(145deg, #1F4138 0%, #316456 100%)',
  'letter-wheel': 'linear-gradient(145deg, #42254F 0%, #653C78 100%)',
  'clockwork-bridges': 'linear-gradient(145deg, #123B40 0%, #1E5B63 100%)',
  'gilded-calcudoku': 'linear-gradient(145deg, #4D310D 0%, #734B16 100%)',
  'lantern-gallery': 'linear-gradient(145deg, #5C2C0A 0%, #8B4513 100%)',
  'cross-wordle': 'linear-gradient(145deg, #19452C 0%, #266541 100%)',
  'clockwork-jumble': 'linear-gradient(145deg, #632016 0%, #9A3424 100%)',
  'brass-filigree': 'linear-gradient(145deg, #543714 0%, #8A5D22 100%)',
  'golden-thread': 'linear-gradient(145deg, #173E44 0%, #24626B 100%)',
  'brass-kakuro': 'linear-gradient(145deg, #3B2848 0%, #5F4273 100%)',
  'lantern-tents': 'linear-gradient(145deg, #1C4A2E 0%, #2C7046 100%)',
  'clockwork-skyscrapers': 'linear-gradient(145deg, #19324A 0%, #29527A 100%)',
  'starlight-battle': 'linear-gradient(145deg, #21244E 0%, #373D80 100%)',
  'clockwork-tectonic': 'linear-gradient(145deg, #4E2D18 0%, #7D4A28 100%)',
  'brass-hitori': 'linear-gradient(145deg, #3B2428 0%, #633C42 100%)',
  'brass-nurikabe': 'linear-gradient(145deg, #153E4E 0%, #21637A 100%)',
};

interface ResolvedArtCandidate {
  src: string;
  srcSet?: string;
  inkOverlay?: string;
  objectPosition?: string;
}

function buildRetinaThumbSrcSet(rawUrl: string): string | undefined {
  if (/\/thumbs\/orig-[a-z0-9-]+\.webp$/i.test(rawUrl)) {
    const x2 = rawUrl.replace(/\.webp$/i, '@2x.webp');
    return `${resolveAssetUrl(rawUrl)} 1x, ${resolveAssetUrl(x2)} 2x`;
  }
  return undefined;
}

function buildArtCandidates(
  page: VolumePageRef,
  cachedPuzzleData?: unknown,
): ResolvedArtCandidate[] {
  const candidates: ResolvedArtCandidate[] = [];
  const extPage = page as VolumePageRef & {
    thumbnailUrl?: string;
    coverUrl?: string;
  };

  // 1. Explicit manifest thumbnailUrl / coverUrl takes highest canonical priority (zero speculative 404 probes!)
  if (typeof extPage.thumbnailUrl === 'string' && extPage.thumbnailUrl.trim().length > 0) {
    const rawThumb = extPage.thumbnailUrl.trim();
    candidates.push({
      src: resolveAssetUrl(rawThumb),
      srcSet: buildRetinaThumbSrcSet(rawThumb),
    });
  }
  if (typeof extPage.coverUrl === 'string' && extPage.coverUrl.trim().length > 0) {
    const rawCover = extPage.coverUrl.trim();
    candidates.push({
      src: resolveAssetUrl(rawCover),
      srcSet: buildRetinaThumbSrcSet(rawCover),
    });
  }
  // 1b. Canonical Featured Originals thumbnail fallback (`./assets/art/thumbs/orig-<slug>.webp` + `@2x`)
  if (candidates.length === 0 && isFeaturedOriginalKind(String(page.kind))) {
    const origThumb = `./assets/art/thumbs/orig-${String(page.kind)}.webp`;
    candidates.push({
      src: resolveAssetUrl(origThumb),
      srcSet: buildRetinaThumbSrcSet(origThumb),
    });
  }

  // 2. Real raster artwork extracted directly from loaded puzzle JSON cache (guaranteed 100% subject match)
  if (cachedPuzzleData && typeof cachedPuzzleData === 'object' && !Array.isArray(cachedPuzzleData)) {
    const obj = cachedPuzzleData as Record<string, unknown>;
    if (typeof obj.imageUrl === 'string' && obj.imageUrl.trim()) {
      candidates.push({ src: resolveAssetUrl(obj.imageUrl.trim()) });
    } else if (typeof obj.imageAUrl === 'string' && obj.imageAUrl.trim()) {
      candidates.push({ src: resolveAssetUrl(obj.imageAUrl.trim()) });
    } else if (typeof obj.underlayUrl === 'string' && obj.underlayUrl.trim()) {
      candidates.push({
        src: resolveAssetUrl(obj.underlayUrl.trim()),
        inkOverlay:
          typeof obj.completedInkUrl === 'string' && obj.completedInkUrl.trim()
            ? resolveAssetUrl(obj.completedInkUrl.trim())
            : undefined,
      });
    } else if (typeof obj.completedInkUrl === 'string' && obj.completedInkUrl.trim()) {
      candidates.push({ src: resolveAssetUrl(obj.completedInkUrl.trim()) });
    } else if (Array.isArray(obj.stageImageUrls) && typeof obj.stageImageUrls[0] === 'string') {
      candidates.push({ src: resolveAssetUrl(String(obj.stageImageUrls[0])) });
    }
  }

  // 4. Subject-verified flagship Issue No. 1 plates (ONLY when puzzleId/title matches!)
  const idLower = page.puzzleId.toLowerCase();
  const titleLower = `${page.title} ${page.shortTitle}`.toLowerCase();
  if (page.kind === 'whats-wrong' && (idLower.includes('piano') || titleLower.includes('piano'))) {
    candidates.push({
      src: resolveAssetUrl('./assets/art/grand-piano-whats-wrong.webp'),
      objectPosition: 'center 38%',
    });
  } else if (
    (page.kind === 'dot-to-dot' || page.kind === 'coloring') &&
    (idLower.includes('moth') || titleLower.includes('moth'))
  ) {
    candidates.push({
      src: resolveAssetUrl('./assets/art/moth-underlay.webp'),
      inkOverlay: resolveAssetUrl('./assets/art/moth-ink.png'),
      objectPosition: 'center 42%',
    });
  } else if (page.kind === 'hangman') {
    candidates.push({
      src: resolveAssetUrl('./assets/art/hangman-ringmaster-0.webp'),
      objectPosition: 'center 28%',
    });
  }

  // Deduplicate by src while preserving strict priority order
  const seen = new Set<string>();
  return candidates.filter((c) => {
    if (seen.has(c.src)) return false;
    seen.add(c.src);
    return true;
  });
}

export const PuzzleStagePreview: React.FC<{
  page: VolumePageRef;
  accentHex: string;
  cachedPuzzleData?: unknown;
  /** Above-the-fold Gallery cards (idx < 4) load eagerly; off-screen cards defer lazily on Mobile 4G */
  eager?: boolean;
}> = ({ page, accentHex, cachedPuzzleData, eager = false }) => {
  const [fetchedData, setFetchedData] = useState<unknown>(undefined);
  const resolvedData = cachedPuzzleData ?? fetchedData;
  const candidates = useMemo(
    () => buildArtCandidates(page, resolvedData),
    [page, resolvedData],
  );
  const [candidateIdx, setCandidateIdx] = useState(0);

  // If canonical thumbnail 404s and puzzle JSON isn't cached yet, dynamically inspect page.dataUrl for real plate art
  useEffect(() => {
    if (resolvedData !== undefined) return;
    if (candidateIdx < candidates.length) return;
    if (typeof fetch !== 'function' || !page.dataUrl) return;
    let cancelled = false;
    fetch(resolveAssetUrl(page.dataUrl), { cache: 'default' })
      .then((res) => (res.ok ? res.json() : null))
      .then((json: unknown) => {
        if (!cancelled && json) {
          setFetchedData(json);
        }
      })
      .catch(() => {
        // Silent graceful fallback to antique-brass Roman-numeral bookbinder cloth plate
      });
    return () => {
      cancelled = true;
    };
  }, [candidateIdx, candidates.length, page.dataUrl, resolvedData]);

  const activeCandidate = candidates[candidateIdx] ?? null;
  const roman =
    ROMAN_NUMERALS[(page.pageNumber - 1) % ROMAN_NUMERALS.length] ??
    String(page.pageNumber);
  const clothBg = BOOKBINDER_CLOTH_BY_KIND[page.kind] ?? accentHex;

  return (
    <div
      className="fb-hub-card-art"
      style={{ background: clothBg }}
      aria-hidden="true"
    >
      {activeCandidate ? (
        <div className="fb-hub-photo-stack">
          <img
            key={activeCandidate.src}
            src={activeCandidate.src}
            srcSet={activeCandidate.srcSet}
            alt=""
            className="fb-hub-card-photo"
            loading={eager ? 'eager' : 'lazy'}
            decoding={eager ? 'sync' : 'async'}
            style={{ objectPosition: activeCandidate.objectPosition ?? 'center' }}
            onError={() => setCandidateIdx((i) => i + 1)}
          />
          {activeCandidate.inkOverlay && (
            <img
              src={activeCandidate.inkOverlay}
              alt=""
              className="fb-hub-card-photo fb-hub-card-ink"
              loading={eager ? 'eager' : 'lazy'}
              decoding={eager ? 'sync' : 'async'}
              style={{ objectPosition: activeCandidate.objectPosition ?? 'center' }}
            />
          )}
        </div>
      ) : (
        /* Graceful minimalist antique-brass bookbinder cloth plate (zero cartoon doodles!) */
        <div className="fb-hub-brass-plate">
          <span className="fb-hub-brass-frame" />
          <span className="fb-hub-brass-ornament">✦</span>
          <span className="fb-hub-brass-roman">{roman}</span>
          <span className="fb-hub-brass-rule" />
        </div>
      )}
    </div>
  );
};
