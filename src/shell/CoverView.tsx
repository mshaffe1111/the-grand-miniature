/**
 * Heroic Living Newsstand Collector's Cover for THE GRAND MINIATURE.
 * Zero SaaS cards, zero boxed icon bars, full-bleed cotton rag print masthead +
 * seamless ./assets/art/vol1-cover.png with graceful editorial SVG fallback.
 */

import React, { useEffect, useRef, useState } from 'react';
import type { VolumeManifest, VolumePageRef } from '../contracts/puzzle';
import { resolveAssetUrl } from '../contracts/puzzle';
import { sumGalleryPlayablePuzzles } from './galleryBoardCounts';
import { isArcadeVolume } from './issueShelfCopy';
import type { LibraryVolumeRef } from './libraryCatalog';
import { UpdateCheckControl } from './UpdateCheckControl';

export interface CoverViewProps {
  manifest: VolumeManifest;
  solvedCount: number;
  resumePage: VolumePageRef | null;
  muted: boolean;
  /** Published anthology volumes from library.json */
  publishedVolumes?: LibraryVolumeRef[];
  /** Loaded manifests keyed by volumeId */
  loadedVolumeManifests?: Record<string, VolumeManifest>;
  activeVolumeId?: string;
  onSelectVolume?: (volumeId: string) => void;
  /** Honest unified Books-of-Puzzles library totals (36 Puzzle Books · 1,909 Puzzles) */
  anthologyGameCount?: number;
  anthologyTotalPuzzles?: number;
  anthologySolvedPuzzles?: number;
  /** Live Bronze/Silver/Gold Trophy Cabinet tallies (X / 120) */
  trophyEarnedCount?: number;
  trophyTotalCount?: number;
  /** Optional 1-line active puzzle resume CTA (e.g. "Continue: Sudoku #3 ▸") */
  continueLabel?: string | null;
  onContinue?: () => void;
  onOpenPrimary: () => void;
  onOpenToc: () => void;
  onOpenKeepsake: () => void;
  onOpenPreferences: () => void;
  onToggleMute: () => void;
  onPlayClick?: () => void;
}

export const CoverView: React.FC<CoverViewProps> = ({
  manifest,
  solvedCount,
  resumePage,
  muted,
  publishedVolumes,
  activeVolumeId,
  anthologyGameCount,
  anthologyTotalPuzzles,
  anthologySolvedPuzzles,
  trophyEarnedCount,
  trophyTotalCount = 147,
  continueLabel,
  onContinue,
  onOpenPrimary,
  onOpenToc,
  onOpenKeepsake,
  onOpenPreferences,
  onToggleMute,
  onPlayClick,
}) => {
  const [artFailed, setArtFailed] = useState(false);
  const swipeStartXRef = useRef<number | null>(null);

  const currentVolId = activeVolumeId ?? manifest.volumeId;
  const isUnifiedLibrary = Boolean(
    (anthologyGameCount && anthologyGameCount > 0 && anthologyTotalPuzzles && anthologyTotalPuzzles > 0) ||
      (publishedVolumes && publishedVolumes.length > 1),
  );

  const totalPages = manifest.pages.length;
  // Pass 51C [P0-VETO-ART]: In unified 36-Book Library mode, ALWAYS anchor to the preloaded
  // collector's pocket-watch hero plate (./assets/art/vol1-cover.webp) so switching active
  // volumes never triggers an un-preloaded cold fetch or blank cover frame!
  const rawCoverArtUrl = isUnifiedLibrary
    ? './assets/art/vol1-cover.webp'
    : (manifest.coverArtUrl || './assets/art/vol1-cover.webp');
  const coverSrc = rawCoverArtUrl ? resolveAssetUrl(rawCoverArtUrl) : '';

  useEffect(() => {
    setArtFailed(false);
  }, [coverSrc]);
  const issuePadded = String(manifest.issueNumber).padStart(2, '0');
  const isArcade = isArcadeVolume(currentVolId, manifest.editionLabel);
  const isArcade2 = currentVolId === 'arcade2';
  const liveArcadeBoards = isArcade
    ? sumGalleryPlayablePuzzles(manifest.pages.map((page) => ({ page, volumeId: currentVolId })))
    : 0;

  const displayGameCount = anthologyGameCount ?? 36;
  const displayTotalPuzzles = anthologyTotalPuzzles ?? (liveArcadeBoards || totalPages);
  const displaySolvedCount =
    anthologyTotalPuzzles && anthologyTotalPuzzles > 0
      ? (anthologySolvedPuzzles ?? solvedCount)
      : solvedCount;
  const allSolved = displayTotalPuzzles > 0 && displaySolvedCount >= displayTotalPuzzles;

  const displayEditionLabel =
    isUnifiedLibrary && anthologyTotalPuzzles && anthologyTotalPuzzles > 0
      ? `${anthologyTotalPuzzles.toLocaleString()} Puzzles`
      : isArcade && liveArcadeBoards > 0 && manifest.pages.length >= 5
        ? `${isArcade2 ? 'ARCADE II' : 'ARCADE I'} · ${liveArcadeBoards} BOARDS`
        : manifest.editionLabel;

  const issueKickerLabel =
    isUnifiedLibrary && anthologyGameCount && anthologyGameCount > 0
      ? `${displayGameCount} Puzzle Books`
      : isArcade
        ? isArcade2
          ? 'Arcade Edition II'
          : 'Arcade Edition'
        : `Issue No. ${issuePadded}`;

  const heroBladeLabel = isUnifiedLibrary
    ? 'OPEN PUZZLE BOOKS'
    : resumePage
      ? `RESUME · p. ${String(resumePage.pageNumber).padStart(2, '0')}`
      : isArcade
        ? isArcade2
          ? 'OPEN ARCADE II'
          : 'OPEN THE ARCADE'
        : `OPEN ISSUE No. ${issuePadded}`;

  const handlePointerDown = (e: React.PointerEvent<HTMLElement>) => {
    swipeStartXRef.current = e.clientX;
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLElement>) => {
    if (swipeStartXRef.current === null) return;
    const dx = e.clientX - swipeStartXRef.current;
    swipeStartXRef.current = null;
    if (dx < -64) {
      if (isUnifiedLibrary) onOpenToc();
      else onOpenPrimary();
    }
  };

  return (
    <section
      className="fb-cover fb-paper-surface"
      data-has-volume-switcher="false"
      data-library-mode={isUnifiedLibrary ? 'books-of-puzzles' : 'single-issue'}
      aria-label={`${manifest.title} Library Cover`}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
    >
      <div className="fb-cover-spine" aria-hidden="true" />

      <div className="fb-cover-body">
        <div className="fb-cover-meta-row" data-testid="cover-anthology-scale">
          <span className="fb-cover-issue fb-tabular">{issueKickerLabel}</span>
          <span data-testid="cover-edition-label" className="fb-tabular">
            {displayEditionLabel}
          </span>
        </div>

        <header className="fb-cover-masthead-wrap">
          <h1 className="fb-cover-masthead">{manifest.title}</h1>
          <p className="fb-cover-subtitle">
            {isUnifiedLibrary
              ? displayGameCount === 44
                ? 'Forty-Four Illustrated Books of Original & Classic Puzzles'
                : displayGameCount === 36
                  ? 'Thirty-Six Illustrated Books of Classic Word, Logic & Visual Puzzles'
                  : `${displayGameCount} Illustrated Books of Original & Classic Puzzles`
              : manifest.subtitle}
          </p>
        </header>

        <div className="fb-cover-art-stage">
          {coverSrc && !artFailed ? (
            <div className="fb-cover-art-frame fb-uhd-art-plate">
              <span className="fb-plate-corner fb-plate-corner--tl" aria-hidden="true" />
              <span className="fb-plate-corner fb-plate-corner--tr" aria-hidden="true" />
              <span className="fb-plate-corner fb-plate-corner--bl" aria-hidden="true" />
              <span className="fb-plate-corner fb-plate-corner--br" aria-hidden="true" />
              <img
                className="fb-cover-art-img"
                data-testid="cover-hero-img"
                src={coverSrc}
                width={1536}
                height={2048}
                alt={
                  isUnifiedLibrary
                    ? `${manifest.title} — Inside the Brass Pocket Watch cover illustration`
                    : `${manifest.title} — ${manifest.subtitle} cover illustration`
                }
                fetchPriority="high"
                loading="eager"
                decoding="sync"
                onError={() => setArtFailed(true)}
              />
            </div>
          ) : (
            <div className="fb-cover-art-fallback" aria-hidden="true">
              <svg viewBox="0 0 320 260" width="100%" height="100%" style={{ maxWidth: 300 }}>
                {/* Printed editorial frame fallback: crossword fragment + pencil + compass */}
                <rect
                  x="14"
                  y="14"
                  width="292"
                  height="232"
                  fill="none"
                  stroke="#1C1B19"
                  strokeWidth="2"
                />
                <rect
                  x="22"
                  y="22"
                  width="276"
                  height="216"
                  fill="none"
                  stroke="#D5CCB8"
                  strokeWidth="1"
                />
                {/* Mini crossword emblem */}
                <g transform="translate(52, 46)">
                  {[0, 1, 2, 3].map((r) =>
                    [0, 1, 2, 3].map((c) => {
                      const black = (r === 0 && c === 3) || (r === 3 && c === 0) || (r === 1 && c === 1);
                      return (
                        <rect
                          key={`${r}-${c}`}
                          x={c * 28}
                          y={r * 28}
                          width="28"
                          height="28"
                          fill={black ? '#1C1B19' : '#FDFBF6'}
                          stroke="#1C1B19"
                          strokeWidth="1.5"
                        />
                      );
                    }),
                  )}
                  <text x="14" y="20" textAnchor="middle" fontSize="15" fontWeight="700" fill="#1C1B19">F</text>
                  <text x="42" y="20" textAnchor="middle" fontSize="15" fontWeight="700" fill="#1C1B19">O</text>
                  <text x="70" y="20" textAnchor="middle" fontSize="15" fontWeight="700" fill="#1C1B19">L</text>
                  <text x="14" y="48" textAnchor="middle" fontSize="15" fontWeight="700" fill="#C23B2B">D</text>
                </g>
                {/* Drafting pencil diagonal */}
                <g transform="translate(210, 56) rotate(26)">
                  <rect x="0" y="18" width="16" height="128" fill="#D49A2A" stroke="#1C1B19" strokeWidth="1.5" />
                  <polygon points="8,0 0,18 16,18" fill="#E4C8A1" stroke="#1C1B19" strokeWidth="1.5" />
                  <polygon points="8,0 5,7 11,7" fill="#1C1B19" />
                  <rect x="0" y="140" width="16" height="10" fill="#C23B2B" stroke="#1C1B19" strokeWidth="1.5" />
                </g>
                {/* Dotted puzzle trail */}
                <path
                  d="M 54 198 Q 130 164 196 196 T 270 184"
                  fill="none"
                  stroke="#1D4E89"
                  strokeWidth="2"
                  strokeDasharray="4 5"
                />
                <circle cx="54" cy="198" r="4" fill="#1D4E89" />
                <circle cx="152" cy="182" r="4" fill="#1D4E89" />
                <circle cx="270" cy="184" r="4" fill="#C23B2B" />
              </svg>
            </div>
          )}

          <div
            className={isUnifiedLibrary ? 'fb-cover-seal fb-cover-seal--cartouche' : 'fb-cover-seal'}
            data-testid="cover-progress-seal"
            aria-label={`${displaySolvedCount} of ${displayTotalPuzzles} puzzles done`}
          >
            {isUnifiedLibrary ? (
              <span className="fb-cover-cartouche-text fb-tabular">
                <strong>{displaySolvedCount.toLocaleString()}</strong>
                <span className="fb-cover-cartouche-sep"> / </span>
                <span>{displayTotalPuzzles.toLocaleString()}</span>
                <span className="fb-cover-cartouche-done"> {allSolved ? 'Done!' : 'Done'}</span>
              </span>
            ) : (
              <>
                <span className="fb-cover-seal-count fb-tabular">
                  {displaySolvedCount}/{displayTotalPuzzles.toLocaleString()}
                </span>
                <span className="fb-cover-seal-label">{allSolved ? 'Done!' : 'Done'}</span>
              </>
            )}
          </div>
        </div>

        <div className="fb-cover-actions">
          <button
            type="button"
            data-testid="cover-open-books-btn"
            className="fb-btn fb-cover-open-blade"
            onClick={isUnifiedLibrary ? onOpenToc : onOpenPrimary}
          >
            <span className="fb-cover-blade-ornament" aria-hidden="true">✦</span>
            <span className="fb-cover-blade-label">{heroBladeLabel}</span>
            <span className="fb-cover-blade-arrow" aria-hidden="true">▸</span>
          </button>

          {isUnifiedLibrary && continueLabel && onContinue && (
            <button
              type="button"
              data-testid="cover-continue-btn"
              className="fb-btn fb-cover-continue-btn"
              onClick={onContinue}
            >
              {continueLabel}
            </button>
          )}

          <nav className="fb-cover-colophon" aria-label="Book Utilities">
            <button
              type="button"
              data-testid="cover-contents-btn"
              className="fb-btn fb-colophon-link fb-cover-util-btn"
              onClick={onOpenToc}
            >
              <svg className="fb-cover-util-icon" width="16" height="16" viewBox="0 0 18 18" aria-hidden="true">
                <rect x="2" y="2.5" width="5.5" height="5.5" rx="1" fill="none" stroke="currentColor" strokeWidth="1.5" />
                <rect x="10.5" y="2.5" width="5.5" height="5.5" rx="1" fill="none" stroke="currentColor" strokeWidth="1.5" />
                <rect x="2" y="10.5" width="5.5" height="5.5" rx="1" fill="none" stroke="currentColor" strokeWidth="1.5" />
                <rect x="10.5" y="10.5" width="5.5" height="5.5" rx="1" fill="none" stroke="currentColor" strokeWidth="1.5" />
              </svg>
              <span>{isUnifiedLibrary ? 'All Books' : 'Contents'}</span>
            </button>

            <button
              type="button"
              data-testid="cover-keepsake-btn"
              className="fb-btn fb-colophon-link fb-cover-util-btn"
              aria-label={
                isUnifiedLibrary && typeof trophyEarnedCount === 'number'
                  ? `Open Trophy Cabinet (${trophyEarnedCount} of ${trophyTotalCount} trophies earned)`
                  : 'Open Trophies and Vaults'
              }
              onClick={onOpenKeepsake}
            >
              <svg className="fb-cover-util-icon" width="16" height="16" viewBox="0 0 18 18" aria-hidden="true">
                <path
                  d="M5 3h8v4.2a4 4 0 0 1-8 0V3zM5 4.5H2.8a1.8 1.8 0 0 0 1.8 3.2H5M13 4.5h2.2a1.8 1.8 0 0 1-1.8 3.2H13M9 11.2v3.3M6.2 15.5h5.6"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <span className="fb-tabular">
                {isUnifiedLibrary
                  ? typeof trophyEarnedCount === 'number'
                    ? `Trophies ${trophyEarnedCount}/${trophyTotalCount}`
                    : 'Trophies'
                  : 'Keepsake'}
              </span>
            </button>

            <button
              type="button"
              data-testid="cover-comfort-btn"
              className="fb-btn fb-colophon-link fb-cover-util-btn"
              onClick={onOpenPreferences}
            >
              <svg className="fb-cover-util-icon" width="16" height="16" viewBox="0 0 18 18" aria-hidden="true">
                <path d="M3 5.5h12M3 12.5h12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                <circle cx="6.5" cy="5.5" r="2" fill="#F7F3E9" stroke="currentColor" strokeWidth="1.5" />
                <circle cx="11.5" cy="12.5" r="2" fill="#F7F3E9" stroke="currentColor" strokeWidth="1.5" />
              </svg>
              <span>Comfort</span>
            </button>

            <button
              type="button"
              aria-pressed={muted}
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              className="fb-btn fb-colophon-link fb-cover-util-btn"
              onClick={onToggleMute}
            >
              {muted ? (
                <svg className="fb-cover-util-icon" width="16" height="16" viewBox="0 0 18 18" aria-hidden="true">
                  <path d="M2.5 7h3L9.5 4v10l-4-3h-3V7zm9.5 0l3.5 4m0-4l-3.5 4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              ) : (
                <svg className="fb-cover-util-icon" width="16" height="16" viewBox="0 0 18 18" aria-hidden="true">
                  <path d="M2.5 7h3L9.5 4v10l-4-3h-3V7zm9.5-.5a3.2 3.2 0 0 1 0 5m2.2-6.8a5.8 5.8 0 0 1 0 8.6" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              )}
              <span>{muted ? 'Muted' : 'Sound'}</span>
            </button>
          </nav>

          <div className="fb-cover-update-row">
            <UpdateCheckControl onPlayClick={onPlayClick} />
          </div>
        </div>
      </div>
    </section>
  );
};
