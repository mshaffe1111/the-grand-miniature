/**
 * Heroic Living Newsstand Collector's Cover for THE GRAND MINIATURE.
 * Zero SaaS cards, zero boxed icon bars, full-bleed cotton rag print masthead +
 * seamless ./assets/art/vol1-cover.png with graceful editorial SVG fallback.
 */

import React, { useEffect, useRef, useState } from 'react';
import type { VolumeManifest, VolumePageRef } from '../contracts/puzzle';
import { resolveAssetUrl } from '../contracts/puzzle';
import { getIssueRomanNumeral, isArcadeVolume } from './issueShelfCopy';
import { getLegibleParchmentInk } from './keepsakeAwards';
import type { LibraryVolumeRef } from './libraryCatalog';
import { countSolvedPagesForVolume } from './storage';
import { UpdateCheckControl } from './UpdateCheckControl';

export interface CoverViewProps {
  manifest: VolumeManifest;
  solvedCount: number;
  resumePage: VolumePageRef | null;
  muted: boolean;
  /** Published anthology volumes from library.json (switcher appears only when >1 volume is published) */
  publishedVolumes?: LibraryVolumeRef[];
  /** Loaded manifests keyed by volumeId so switcher tallies strictly intersect each volume's real pages */
  loadedVolumeManifests?: Record<string, VolumeManifest>;
  activeVolumeId?: string;
  onSelectVolume?: (volumeId: string) => void;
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
  loadedVolumeManifests,
  activeVolumeId,
  onSelectVolume,
  onOpenPrimary,
  onOpenToc,
  onOpenKeepsake,
  onOpenPreferences,
  onToggleMute,
  onPlayClick,
}) => {
  const [artFailed, setArtFailed] = useState(false);
  const [failedTabThumbs, setFailedTabThumbs] = useState<Record<string, boolean>>({});
  const swipeStartXRef = useRef<number | null>(null);
  const volNavRef = useRef<HTMLElement | null>(null);

  const showVolumeSwitcher =
    Boolean(onSelectVolume) && Boolean(publishedVolumes && publishedVolumes.length > 1);
  const currentVolId = activeVolumeId ?? manifest.volumeId;

  useEffect(() => {
    const activeBtn = volNavRef.current?.querySelector<HTMLElement>('[data-active="true"]');
    if (activeBtn && typeof activeBtn.scrollIntoView === 'function') {
      activeBtn.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  }, [currentVolId, publishedVolumes?.length]);

  const totalPages = manifest.pages.length;
  const allSolved = totalPages > 0 && solvedCount >= totalPages;
  const coverSrc = manifest.coverArtUrl ? resolveAssetUrl(manifest.coverArtUrl) : '';
  const issuePadded = String(manifest.issueNumber).padStart(2, '0');
  const isArcade = isArcadeVolume(currentVolId, manifest.editionLabel);
  const isArcade2 = currentVolId === 'arcade2';
  const issueKickerLabel = isArcade
    ? isArcade2
      ? 'Bonus Volume II'
      : 'Bonus Volume'
    : `Issue No. ${issuePadded}`;
  const resumeLabel = resumePage
    ? `RESUME · p. ${String(resumePage.pageNumber).padStart(2, '0')}`
    : isArcade
      ? isArcade2
        ? 'OPEN ARCADE II'
        : 'OPEN THE ARCADE'
      : `OPEN ISSUE No. ${issuePadded}`;

  const handlePointerDown = (e: React.PointerEvent<HTMLElement>) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest('.fb-volume-switcher-shell, .fb-cover-volume-switcher')) {
      swipeStartXRef.current = null;
      return;
    }
    swipeStartXRef.current = e.clientX;
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLElement>) => {
    if (swipeStartXRef.current === null) return;
    const dx = e.clientX - swipeStartXRef.current;
    swipeStartXRef.current = null;
    // Leftward page-peel gesture opens the issue naturally
    if (dx < -64) {
      onOpenPrimary();
    }
  };

  return (
    <section
      className="fb-cover fb-paper-surface"
      data-has-volume-switcher={showVolumeSwitcher ? 'true' : 'false'}
      aria-label={`${manifest.title} Issue Cover`}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
    >
      <div className="fb-cover-spine" aria-hidden="true" />

      <div className="fb-cover-body">
        <div className="fb-cover-meta-row">
          <span className="fb-cover-issue fb-tabular">{issueKickerLabel}</span>
          <span>{manifest.editionLabel}</span>
        </div>

        {showVolumeSwitcher && publishedVolumes && onSelectVolume && (
          <div
            className="fb-volume-switcher-shell"
            data-scrollable={publishedVolumes.length >= 4 ? 'true' : 'false'}
          >
            <nav
              ref={volNavRef}
              className="fb-cover-volume-switcher"
              data-vol-count={publishedVolumes.length}
              data-overflow-shelf={publishedVolumes.length >= 4 ? 'true' : 'false'}
              aria-label="Published Anthology Volumes"
            >
              {publishedVolumes.map((vol) => {
                const isActive = vol.volumeId === currentVolId;
                const isVolArcade = isArcadeVolume(vol.volumeId, vol.editionLabel);
                const numLabel = String(vol.issueNumber).padStart(2, '0');
                const badgeLabel = vol.shortBadge ?? (isVolArcade ? 'Arcade' : `Vol. ${numLabel}`);
                const volManifest = isActive ? manifest : loadedVolumeManifests?.[vol.volumeId];
                const volTotal = isActive ? totalPages : (volManifest?.pages.length ?? vol.pageCount ?? 0);
                const volSolved = isActive
                  ? Math.min(volTotal || solvedCount, solvedCount)
                  : countSolvedPagesForVolume({
                      volumeId: vol.volumeId,
                      manifest: volManifest,
                      fallbackPageCount: volTotal,
                    });
                const tallyText = volTotal > 0 ? `${volSolved}/${volTotal}` : `${volSolved}`;
                const showThumb = Boolean(vol.coverArtUrl && !failedTabThumbs[vol.volumeId]);
                return (
                  <button
                    key={vol.volumeId}
                    type="button"
                    className="fb-btn fb-volume-tab fb-tabular"
                    data-volume-id={vol.volumeId}
                    data-active={isActive ? 'true' : 'false'}
                    style={
                      vol.accentHex
                        ? ({
                            '--vol-accent': vol.accentHex,
                            '--vol-ink': getLegibleParchmentInk(vol.accentHex),
                          } as React.CSSProperties)
                        : undefined
                    }
                    aria-current={isActive ? 'true' : undefined}
                    aria-label={`${badgeLabel}: ${vol.subtitle || vol.title} (${tallyText} solved)`}
                    onClick={() => onSelectVolume(vol.volumeId)}
                  >
                    <span
                      className="fb-volume-tab-thumb"
                      style={{ backgroundColor: vol.accentHex ?? '#1B6B6E' }}
                      aria-hidden="true"
                    >
                      {showThumb && vol.coverArtUrl ? (
                        <img
                          src={resolveAssetUrl(vol.coverArtUrl)}
                          alt=""
                          className="fb-volume-tab-thumb-img"
                          onError={() =>
                            setFailedTabThumbs((prev) => ({ ...prev, [vol.volumeId]: true }))
                          }
                        />
                      ) : (
                        <span className="fb-volume-tab-monogram">
                          {isVolArcade ? '★' : getIssueRomanNumeral(vol.issueNumber)}
                        </span>
                      )}
                    </span>
                    <span className="fb-volume-tab-copy">
                      <span className="fb-volume-tab-label">{badgeLabel}</span>
                      <span className="fb-volume-tab-tally">{tallyText}</span>
                    </span>
                  </button>
                );
              })}
            </nav>
          </div>
        )}

        <header className="fb-cover-masthead-wrap">
          <h1 className="fb-cover-masthead">{manifest.title}</h1>
          <p className="fb-cover-subtitle">{manifest.subtitle}</p>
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
                src={coverSrc}
                alt={`${manifest.title} — ${manifest.subtitle} cover illustration`}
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
            className="fb-cover-seal"
            aria-label={`${solvedCount} of ${totalPages} puzzles solved`}
          >
            <span className="fb-cover-seal-count fb-tabular">
              {solvedCount}/{totalPages}
            </span>
            <span className="fb-cover-seal-label">{allSolved ? 'Done!' : 'Solved'}</span>
          </div>
        </div>

        <div className="fb-cover-actions">
          <button
            type="button"
            className="fb-btn fb-cover-open-blade"
            onClick={onOpenPrimary}
          >
            <span className="fb-cover-blade-ornament" aria-hidden="true">✦</span>
            <span className="fb-cover-blade-label">{resumeLabel}</span>
            <span className="fb-cover-blade-arrow" aria-hidden="true">▸</span>
          </button>

          <nav className="fb-cover-colophon" aria-label="Book Utilities">
            <button
              type="button"
              className="fb-btn fb-colophon-link fb-cover-util-btn"
              onClick={onOpenToc}
            >
              <svg className="fb-cover-util-icon" width="16" height="16" viewBox="0 0 18 18" aria-hidden="true">
                <rect x="2" y="2.5" width="5.5" height="5.5" rx="1" fill="none" stroke="currentColor" strokeWidth="1.5" />
                <rect x="10.5" y="2.5" width="5.5" height="5.5" rx="1" fill="none" stroke="currentColor" strokeWidth="1.5" />
                <rect x="2" y="10.5" width="5.5" height="5.5" rx="1" fill="none" stroke="currentColor" strokeWidth="1.5" />
                <rect x="10.5" y="10.5" width="5.5" height="5.5" rx="1" fill="none" stroke="currentColor" strokeWidth="1.5" />
              </svg>
              <span>Contents</span>
            </button>

            <button
              type="button"
              className="fb-btn fb-colophon-link fb-cover-util-btn"
              onClick={onOpenKeepsake}
            >
              <svg className="fb-cover-util-icon" width="16" height="16" viewBox="0 0 18 18" aria-hidden="true">
                <circle cx="9" cy="8.5" r="5.2" fill="none" stroke="currentColor" strokeWidth="1.5" />
                <path d="M6.8 13.2L5.5 16.5l3.5-1.4 3.5 1.4-1.3-3.3" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinejoin="round" />
              </svg>
              <span>Keepsake</span>
            </button>

            <button
              type="button"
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
