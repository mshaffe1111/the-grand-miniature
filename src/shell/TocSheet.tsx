/**
 * AAA Illustrated Collector's Puzzle Gallery (11–12+ Page Ready + Collector's Mood Filter & Custom Folio).
 * Features:
 *   - Real Ultra-HD <img> thumbnail plates (zero procedural SVG doodles!)
 *   - Frameless antique-brass hairline Mood Filter Tabs:
 *       All | Ink & Wit | Clockwork Logic | Brass Magnifier | Stained Glass | Custom Folio
 *   - Inline Collector's Custom Folio Selector: 5 curated Pocket Folio presets (zero dead-ends via
 *     phase1FallbackTypes) + per-type toggles persisted cleanly to localStorage
 *   - Responsive museum-grade ergonomics across all 4 viewports:
 *       360x660 / 390x844 Portrait: Spotlight+2x2 (5-page zero-scroll) or generous 2-col (11-12 page)
 *       844x390 Landscape: 5-col shelf (<=5 cards) or smooth horizontal snap-scroll shelf + brass ‹ › arrows (>5 cards)
 *       1280x800+ Desktop: Symmetrical 3-col gallery (5 pages) or spacious 3-4 col gallery (11-12 pages)
 */

import React, { useMemo, useRef, useState } from 'react';
import {
  resolveAssetUrl,
  type SavedPuzzleEnvelope,
  type VolumeManifest,
  type VolumePageRef,
} from '../contracts/puzzle';
import {
  DEFAULT_FOLIO_FILTER,
  GAME_MODE_CATALOG,
  getAvailableCatalogTypesForPages,
  getMoodShortTabLabel,
  pageMatchesFolioFilter,
  resolvePresetTypesForPages,
  type FolioFilterPreference,
  type FolioPreset,
  type GalleryFilterMode,
} from './gameModeCatalog';
import { getGenreTheme } from './genreTheme';
import { findMenuSubtitle } from './howToPlayGuides';
import {
  ISSUE_SHELF_COPY,
  getIssueRomanNumeral,
  getUpcomingShelfIssues,
  getVerifiedShelfCoverUrl,
} from './issueShelfCopy';
import type { LibraryVolumeRef } from './libraryCatalog';
import { PuzzleStagePreview } from './puzzleArtwork';
import { loadBookSave } from './storage';
import { UpdateCheckControl } from './UpdateCheckControl';

export interface TocSheetProps {
  manifest: VolumeManifest;
  puzzles: Record<string, SavedPuzzleEnvelope<unknown>>;
  bookmarks: Record<string, boolean>;
  /** Optional loaded puzzle payload map used to resolve real page artwork when thumbnails are pending */
  puzzleCache?: Record<string, unknown>;
  muted: boolean;
  /** Published anthology volumes from library.json (activates shelf switcher buttons only when live!) */
  publishedVolumes?: LibraryVolumeRef[];
  activeVolumeId?: string;
  onSelectVolume?: (volumeId: string) => void;
  /** Persisted Mood / Custom Folio filter preference */
  folioFilter?: FolioFilterPreference;
  /** Optional subtle notice shown when switching issues auto-reset an incompatible filter back to All */
  folioFallbackNotice?: string | null;
  onDismissFolioNotice?: () => void;
  /** Callback to persist updated Mood / Custom Folio filter */
  onFolioFilterChange?: (next: FolioFilterPreference) => void;
  /** Optional callback to launch a filtered Custom Folio / Mood play session */
  onLaunchFolio?: (startPage: VolumePageRef) => void;
  onSelectPage: (page: VolumePageRef) => void;
  onBackToCover: () => void;
  onOpenKeepsake: () => void;
  onOpenPreferences: () => void;
  onToggleMute: () => void;
  onPlayClick?: () => void;
}

function isLostSavedPuzzle(saved: SavedPuzzleEnvelope<unknown> | undefined): boolean {
  if (!saved || saved.solved) return false;
  const raw = saved.data;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return false;
  return (raw as Record<string, unknown>).status === 'lost';
}

export const TocSheet: React.FC<TocSheetProps> = ({
  manifest,
  puzzles,
  bookmarks,
  puzzleCache,
  muted,
  publishedVolumes,
  activeVolumeId,
  onSelectVolume,
  folioFilter,
  folioFallbackNotice,
  onDismissFolioNotice,
  onFolioFilterChange,
  onLaunchFolio,
  onSelectPage,
  onBackToCover,
  onOpenKeepsake,
  onOpenPreferences,
  onToggleMute,
  onPlayClick,
}) => {
  const [localFilter, setLocalFilter] = useState<FolioFilterPreference>(
    () => folioFilter ?? DEFAULT_FOLIO_FILTER,
  );
  const [customDrawerOpen, setCustomDrawerOpen] = useState(
    () => (folioFilter?.mode ?? 'all') === 'custom',
  );
  const shelfRef = useRef<HTMLOListElement | null>(null);
  const [vol2ImgFailed, setVol2ImgFailed] = useState(false);
  const [failedVolThumbs, setFailedVolThumbs] = useState<Record<string, boolean>>({});

  const activeFilter = folioFilter ?? localFilter;
  const pages = manifest.pages;
  const currentVolId = activeVolumeId ?? manifest.volumeId;
  const upcomingIssues = useMemo(
    () => getUpcomingShelfIssues(manifest.issueNumber),
    [manifest.issueNumber],
  );
  const otherPublishedVolumes = useMemo(
    () => (publishedVolumes ?? []).filter((v) => v.volumeId !== currentVolId),
    [publishedVolumes, currentVolId],
  );
  const nextIssue = upcomingIssues[0] ?? null;
  const nextIssueCover = nextIssue ? getVerifiedShelfCoverUrl(nextIssue.coverAssetSlug) : null;
  const thirdIssue = upcomingIssues[1] ?? null;
  const solvedCount = pages.filter((p) => puzzles[p.puzzleId]?.solved).length;
  const issuePadded = String(manifest.issueNumber).padStart(2, '0');

  const availableTypes = useMemo(() => getAvailableCatalogTypesForPages(pages), [pages]);

  const updateFilter = (next: FolioFilterPreference) => {
    setLocalFilter(next);
    onFolioFilterChange?.(next);
  };

  const handleSelectMode = (mode: GalleryFilterMode) => {
    onPlayClick?.();
    if (mode === 'custom') {
      const seededTypes =
        activeFilter.customTypes.length > 0
          ? activeFilter.customTypes
          : availableTypes.map((t) => t.type);
      updateFilter({
        mode: 'custom',
        customTypes: seededTypes,
        activePresetId: activeFilter.activePresetId,
      });
      setCustomDrawerOpen((prev) => (activeFilter.mode === 'custom' ? !prev : true));
      return;
    }
    setCustomDrawerOpen(false);
    updateFilter({
      ...activeFilter,
      mode,
    });
  };

  const handleApplyPreset = (preset: FolioPreset) => {
    onPlayClick?.();
    const resolved = resolvePresetTypesForPages(preset, pages);
    updateFilter({
      mode: 'custom',
      customTypes: resolved,
      activePresetId: preset.id,
    });
  };

  const handleToggleType = (catalogType: string) => {
    onPlayClick?.();
    const exists = activeFilter.customTypes.includes(catalogType);
    const nextTypes = exists
      ? activeFilter.customTypes.filter((t) => t !== catalogType)
      : [...activeFilter.customTypes, catalogType];
    // Prevent dead-end 0-selection: keep at least one type active or reset cleanly to all available
    const safeTypes = nextTypes.length > 0 ? nextTypes : [catalogType];
    updateFilter({
      mode: 'custom',
      customTypes: safeTypes,
      activePresetId: null,
    });
  };

  // Only surface the Mood Filter & Custom Folio bar on multi-page issues (>5 pages) so 5-page views stay ultra-clean
  const showFilterBar = pages.length > 5;

  const rawFilteredPages = useMemo(
    () => (showFilterBar ? pages.filter((p) => pageMatchesFolioFilter(p, activeFilter)) : pages),
    [pages, activeFilter, showFilterBar],
  );
  // Zero empty-gallery trap: if an active filter yields 0 cards on this issue, show all pages + subtle fallback notice!
  const filterProducedEmpty =
    showFilterBar && activeFilter.mode !== 'all' && rawFilteredPages.length === 0 && pages.length > 0;
  const visiblePages = filterProducedEmpty ? pages : rawFilteredPages;
  const effectiveFallbackNotice =
    folioFallbackNotice ??
    (filterProducedEmpty
      ? `Showing all ${pages.length} pages — no puzzles in this issue match that filter.`
      : null);

  // Compact 5-card zero-scroll layout applies when showing 5 cards with Custom Picker closed
  const isCompactFive = visiblePages.length === 5 && (!showFilterBar || !customDrawerOpen);
  const isHorizontalShelf = visiblePages.length > 5;
  const activeMoodMeta =
    showFilterBar
      ? (GAME_MODE_CATALOG.moods.find((m) => m.id === activeFilter.mode) ?? null)
      : null;
  const activePresetMeta =
    showFilterBar && activeFilter.mode === 'custom' && activeFilter.activePresetId
      ? (GAME_MODE_CATALOG.folioPresets.find((p) => p.id === activeFilter.activePresetId) ?? null)
      : null;
  const activeFolioTitle =
    !showFilterBar || activeFilter.mode === 'all'
      ? null
      : activePresetMeta
        ? activePresetMeta.title
        : activeMoodMeta
          ? activeMoodMeta.title
          : 'Custom Folio';
  const folioSolvedCount = useMemo(
    () => visiblePages.filter((p) => puzzles[p.puzzleId]?.solved).length,
    [visiblePages, puzzles],
  );
  const folioStartPage = useMemo(
    () =>
      visiblePages.find((p) => !puzzles[p.puzzleId]?.solved) ??
      visiblePages[0] ??
      null,
    [visiblePages, puzzles],
  );
  const handleLaunchFolioSession = () => {
    if (!folioStartPage) return;
    setCustomDrawerOpen(false);
    if (onLaunchFolio) {
      onLaunchFolio(folioStartPage);
    } else {
      onSelectPage(folioStartPage);
    }
  };

  const nudgeShelf = (delta: number) => {
    onPlayClick?.();
    shelfRef.current?.scrollBy({ left: delta, behavior: 'smooth' });
  };

  return (
    <section
      className="fb-toc fb-hub fb-paper-surface"
      data-compact-issue={isCompactFive ? 'true' : 'false'}
      data-multi-page={isHorizontalShelf ? 'true' : 'false'}
      data-custom-open={customDrawerOpen ? 'true' : 'false'}
      aria-label="Issue Puzzle Gallery"
    >
      <div className="fb-hub-spine" aria-hidden="true" />

      <div className="fb-hub-body">
        <header className="fb-toc-topbar">
          <button
            type="button"
            className="fb-btn fb-hub-nav-btn"
            onClick={onBackToCover}
          >
            <span aria-hidden="true">←</span>
            <span>Cover</span>
          </button>

          <div className="fb-hub-landscape-title" aria-hidden="true">
            <span className="fb-hub-landscape-kicker fb-tabular">Issue {issuePadded}</span>
            <span className="fb-hub-landscape-tally fb-tabular">
              {solvedCount}/{pages.length} Stamped
            </span>
          </div>

          <div className="fb-toc-topbar-actions">
            <button
              type="button"
              className="fb-btn fb-colophon-link"
              onClick={onOpenKeepsake}
            >
              Keepsake
            </button>
            <button
              type="button"
              className="fb-btn fb-colophon-link"
              onClick={onOpenPreferences}
            >
              Comfort
            </button>
            <button
              type="button"
              aria-pressed={muted}
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              className="fb-btn fb-colophon-link"
              onClick={onToggleMute}
            >
              {muted ? 'Muted' : 'Sound'}
            </button>
          </div>
        </header>

        <div className="fb-toc-heading-block">
          <div className="fb-hub-title-group">
            <h1 className="fb-toc-title">Puzzle Gallery</h1>
            <span className="fb-hub-issue-sub">
              {activeMoodMeta
                ? activeMoodMeta.tagline
                : `Issue No. ${issuePadded} · ${manifest.subtitle}`}
            </span>
          </div>
          <span className="fb-toc-tally fb-tabular">
            {solvedCount} / {pages.length} Stamped
          </span>
        </div>

        {/* Frameless Antique-Brass Hairline Mood Filter Bar (>5 pages only, 0px clipping at 360px/390px!) */}
        {showFilterBar && (
          <div
            className="fb-hub-filter-bar"
            role="tablist"
            aria-label="Filter puzzles by mood"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeFilter.mode === 'all'}
              className="fb-btn fb-hub-filter-tab"
              data-active={activeFilter.mode === 'all' ? 'true' : 'false'}
              style={{ '--tab-accent': '#1C1B19' } as React.CSSProperties}
              onClick={() => handleSelectMode('all')}
            >
              All
            </button>

            {GAME_MODE_CATALOG.moods.map((mood) => {
              const moodCount = pages.filter((p) =>
                pageMatchesFolioFilter(p, {
                  mode: mood.id,
                  customTypes: [],
                  activePresetId: null,
                }),
              ).length;
              if (moodCount === 0) return null;
              const isSelected = activeFilter.mode === mood.id;
              return (
                <button
                  key={mood.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  aria-label={mood.title}
                  title={mood.title}
                  className="fb-btn fb-hub-filter-tab"
                  data-active={isSelected ? 'true' : 'false'}
                  data-mood={mood.id}
                  style={{ '--tab-accent': mood.accentHex } as React.CSSProperties}
                  onClick={() => handleSelectMode(mood.id)}
                >
                  {getMoodShortTabLabel(mood)}
                </button>
              );
            })}

            <button
              type="button"
              role="tab"
              aria-selected={activeFilter.mode === 'custom'}
              aria-expanded={customDrawerOpen}
              aria-label="Custom Folio Picker"
              title="Custom Folio"
              className="fb-btn fb-hub-filter-tab fb-hub-filter-tab--custom"
              data-active={activeFilter.mode === 'custom' ? 'true' : 'false'}
              style={{ '--tab-accent': '#735318' } as React.CSSProperties}
              onClick={() => handleSelectMode('custom')}
            >
              <span>Pick</span>
              <span aria-hidden="true">{customDrawerOpen ? '▴' : '▾'}</span>
            </button>
          </div>
        )}

        {/* Inline Collector's Custom Folio Selector (Presets + Per-Type Hairline Toggles, ZERO native text fields!) */}
        {showFilterBar && customDrawerOpen && (
          <div
            className="fb-custom-folio-panel"
            role="region"
            aria-label="Collector's Custom Folio Picker"
          >
            <div className="fb-custom-folio-header">
              <span className="fb-custom-folio-label">
                Curated Pocket Folios &amp; Press Toggles
              </span>
              <div className="fb-custom-folio-head-actions">
                {folioStartPage && (
                  <button
                    type="button"
                    data-testid="play-my-folio-btn"
                    className="fb-btn fb-folio-play-btn fb-tabular"
                    aria-label={`Play ${activeFolioTitle ?? 'Custom Folio'} (${visiblePages.length} ${visiblePages.length === 1 ? 'puzzle' : 'puzzles'})`}
                    onClick={handleLaunchFolioSession}
                  >
                    Play My Folio ▸
                  </button>
                )}
                <button
                  type="button"
                  className="fb-btn fb-custom-folio-done"
                  onClick={() => {
                    onPlayClick?.();
                    setCustomDrawerOpen(false);
                  }}
                >
                  Show {visiblePages.length} {visiblePages.length === 1 ? 'Puzzle' : 'Puzzles'} ▴
                </button>
              </div>
            </div>

            <div className="fb-custom-presets-row" role="group" aria-label="Pocket Folio Presets">
              {GAME_MODE_CATALOG.folioPresets.map((preset) => {
                const isSelected = activeFilter.activePresetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    aria-pressed={isSelected}
                    className="fb-btn fb-custom-preset-btn"
                    data-active={isSelected ? 'true' : 'false'}
                    style={{ '--preset-accent': preset.accentHex } as React.CSSProperties}
                    onClick={() => handleApplyPreset(preset)}
                  >
                    <span className="fb-custom-preset-title">{preset.title}</span>
                    <span className="fb-custom-preset-time fb-tabular">{preset.durationTag}</span>
                  </button>
                );
              })}
            </div>

            <div className="fb-custom-types-row" role="group" aria-label="Toggle Puzzle Types">
              {availableTypes.map((item) => {
                const checked = activeFilter.customTypes.includes(item.type);
                return (
                  <button
                    key={item.type}
                    type="button"
                    role="checkbox"
                    aria-checked={checked}
                    className="fb-btn fb-custom-type-toggle"
                    data-checked={checked ? 'true' : 'false'}
                    onClick={() => handleToggleType(item.type)}
                  >
                    <span className="fb-custom-type-mark" aria-hidden="true">
                      {checked ? '✓' : '◇'}
                    </span>
                    <span>{item.displayName}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Subtle Frameless Notice if switching issues auto-reset an incompatible filter back to All (zero empty gallery!) */}
        {effectiveFallbackNotice && (
          <div
            className="fb-folio-fallback-note"
            data-testid="folio-fallback-notice"
            role="status"
            aria-live="polite"
          >
            <span>✦ {effectiveFallbackNotice}</span>
            {onDismissFolioNotice && (
              <button
                type="button"
                className="fb-btn fb-folio-fallback-dismiss"
                aria-label="Dismiss filter notice"
                onClick={() => {
                  onPlayClick?.();
                  onDismissFolioNotice();
                }}
              >
                ×
              </button>
            )}
          </div>
        )}

        {/* Frameless Antique-Brass Hairline "Play My Folio" Launch Strip whenever a Mood or Custom Folio is active */}
        {showFilterBar && !customDrawerOpen && !filterProducedEmpty && activeFolioTitle && folioStartPage && (
          <div
            className="fb-folio-session-bar"
            role="region"
            aria-label="Active Custom Folio Session"
          >
            <span className="fb-folio-session-meta fb-tabular">
              <span className="fb-folio-session-ornament" aria-hidden="true">✦</span>
              <span className="fb-folio-session-name">{activeFolioTitle}</span>
              <span className="fb-folio-session-tally">
                · {folioSolvedCount}/{visiblePages.length}
              </span>
            </span>
            <button
              type="button"
              data-testid="play-my-folio-btn"
              className="fb-btn fb-folio-play-btn fb-tabular"
              aria-label={`Play ${activeFolioTitle} (${visiblePages.length} ${visiblePages.length === 1 ? 'puzzle' : 'puzzles'})`}
              onClick={handleLaunchFolioSession}
            >
              Play My Folio ▸
            </button>
          </div>
        )}

        {/* Illustrated Showcase Stage (+ Landscape Brass Snap-Scroll Arrows when >5 cards!) */}
        <div className="fb-hub-shelf-wrap">
          {isHorizontalShelf && (
            <button
              type="button"
              className="fb-btn fb-shelf-nudge fb-shelf-nudge--left"
              aria-label="Scroll gallery left"
              onClick={() => nudgeShelf(-240)}
            >
              ‹
            </button>
          )}

          <ol
            ref={shelfRef}
            className="fb-toc-list fb-hub-grid"
            data-count={visiblePages.length}
          >
            {visiblePages.map((page, idx) => {
              const saved = puzzles[page.puzzleId];
              const isSolved = Boolean(saved?.solved);
              const isLost = isLostSavedPuzzle(saved);
              const isBookmarked = Boolean(bookmarks[page.puzzleId] || saved?.bookmarked);
              // EXT-03: Never display a lost or unsolved game as 100% on the menu!
              const rawPct = saved?.progressPercent ?? 0;
              const displayPct = isSolved
                ? 100
                : isLost
                  ? 0
                  : Math.min(99, Math.max(0, Math.round(rawPct)));
              const pageLabel = String(page.pageNumber).padStart(2, '0');
              const theme = getGenreTheme(page.kind);
              const isSpotlight = isCompactFive && idx === 0;
              const menuHook = findMenuSubtitle(page.puzzleId, page.pageNumber);

              return (
                <li
                  key={page.puzzleId}
                  className="fb-hub-grid-item"
                  data-spotlight={isSpotlight ? 'true' : 'false'}
                >
                  <button
                    type="button"
                    className="fb-btn fb-hub-card"
                    data-solved={isSolved ? 'true' : 'false'}
                    data-spotlight={isSpotlight ? 'true' : 'false'}
                    style={{ '--genre-primary': theme.primary } as React.CSSProperties}
                    onClick={() => onSelectPage(page)}
                  >
                    <div className="fb-hub-card-visual">
                      <PuzzleStagePreview
                        page={page}
                        accentHex={theme.primary}
                        cachedPuzzleData={puzzleCache?.[page.puzzleId]}
                      />

                      <span className="fb-hub-page-num fb-tabular">p.{pageLabel}</span>

                      {isBookmarked && (
                        <span
                          className="fb-hub-dogear"
                          title="Bookmarked page"
                          aria-label="Bookmarked"
                        >
                          <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
                            <path d="M3 2h10v12l-5-3.4L3 14V2z" fill="currentColor" />
                          </svg>
                        </span>
                      )}

                      {isSolved && (
                        <span
                          className="fb-hub-solved-seal"
                          aria-label="Solved"
                        >
                          ✓
                        </span>
                      )}
                    </div>

                    <div className="fb-hub-card-copy">
                      <div className="fb-hub-card-top">
                        <span
                          className="fb-toc-genre-tag"
                          style={{ color: theme.primary }}
                        >
                          {theme.badge}
                        </span>
                      </div>

                      <span className="fb-hub-card-title">{page.shortTitle}</span>

                      {menuHook && <span className="fb-hub-card-hook">{menuHook}</span>}

                      <div className="fb-hub-card-meta">
                        {isSolved ? (
                          <span className="fb-hub-status-solved">Stamped ✓</span>
                        ) : isLost ? (
                          <span className="fb-hub-status-retry">Try Again ▸</span>
                        ) : displayPct > 0 ? (
                          <span className="fb-toc-progress-pct fb-tabular">
                            {displayPct}% done
                          </span>
                        ) : (
                          <span className="fb-hub-status-play">Play ▸</span>
                        )}
                        <span className="fb-toc-time-tag fb-tabular">
                          ~{page.estimatedMinutes} min
                        </span>
                      </div>
                    </div>
                  </button>
                </li>
              );
            })}

            {/* Collector's Shelf — Multi-Volume Live Bookshelf (when >1 volume is published!) OR Static Coming Next Colophon (Sprint 2: zero dead buttons!) */}
            {!isCompactFive &&
              activeFilter.mode === 'all' &&
              otherPublishedVolumes.length > 0 &&
              onSelectVolume &&
              otherPublishedVolumes.map((pubVol) => {
                const matchedCopy = ISSUE_SHELF_COPY.issues.find(
                  (i) => i.issueNumber === pubVol.issueNumber,
                );
                const shelfAccent = pubVol.accentHex ?? matchedCopy?.accentHex ?? '#1B6B6E';
                const shelfTextOnAccent = matchedCopy?.textOnAccentHex ?? '#FAF7F0';
                const shelfTitle = pubVol.subtitle || matchedCopy?.title || pubVol.title;
                const shelfEdition = matchedCopy?.editionStamp ?? pubVol.editionLabel;
                const shelfDesc = matchedCopy
                  ? `${matchedCopy.tagline} ${matchedCopy.teaserNote}`
                  : pubVol.editionLabel;
                const coverUrl =
                  pubVol.coverArtUrl ??
                  (matchedCopy ? getVerifiedShelfCoverUrl(matchedCopy.coverAssetSlug) : null);
                const showCover = Boolean(coverUrl && !failedVolThumbs[pubVol.volumeId]);
                const targetVolSolved = Object.values(loadBookSave(pubVol.volumeId).puzzles).filter(
                  (p) => p?.solved,
                ).length;
                const targetVolTotal = pubVol.pageCount ?? matchedCopy?.pageCount ?? 0;
                const tallyStr =
                  targetVolTotal > 0
                    ? `${targetVolSolved}/${targetVolTotal}`
                    : `${targetVolSolved} stamped`;
                const openLabel =
                  pubVol.shortBadge ??
                  `Issue No. ${String(pubVol.issueNumber).padStart(2, '0')}`;

                return (
                  <li
                    key={`shelf-${pubVol.volumeId}`}
                    className="fb-hub-vol2-item"
                    aria-label={`${ISSUE_SHELF_COPY.shelfTitle}: ${openLabel} ${shelfTitle}`}
                  >
                    <div
                      className="fb-hub-vol2-plate"
                      style={{ '--shelf-accent': shelfAccent } as React.CSSProperties}
                    >
                      <div
                        className="fb-hub-vol2-art"
                        style={{ backgroundColor: shelfAccent }}
                        aria-hidden="true"
                      >
                        {showCover && coverUrl ? (
                          <img
                            src={resolveAssetUrl(coverUrl)}
                            alt=""
                            className="fb-hub-vol2-img"
                            onError={() =>
                              setFailedVolThumbs((prev) => ({
                                ...prev,
                                [pubVol.volumeId]: true,
                              }))
                            }
                          />
                        ) : (
                          <span
                            className="fb-vol2-cover-fallback"
                            style={{ color: shelfTextOnAccent }}
                          >
                            {getIssueRomanNumeral(pubVol.issueNumber)}
                          </span>
                        )}
                      </div>
                      <div className="fb-hub-vol2-copy">
                        <span
                          className="fb-vol2-issue-tag fb-tabular"
                          style={{ color: shelfAccent }}
                        >
                          {shelfEdition} · {tallyStr}
                        </span>
                        <span className="fb-hub-vol2-title">{shelfTitle}</span>
                        {shelfDesc && <span className="fb-hub-vol2-desc">{shelfDesc}</span>}
                        <button
                          type="button"
                          className="fb-btn fb-shelf-open-vol-btn fb-tabular"
                          data-open-volume={pubVol.volumeId}
                          onClick={() => onSelectVolume(pubVol.volumeId)}
                        >
                          Open {openLabel} ({tallyStr}) ▸
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}

            {!isCompactFive &&
              activeFilter.mode === 'all' &&
              otherPublishedVolumes.length === 0 &&
              nextIssue && (
                <li
                  className="fb-hub-vol2-item"
                  aria-label={`${ISSUE_SHELF_COPY.shelfTitle}: ${nextIssue.shortLabel} ${nextIssue.title}`}
                >
                  <div
                    className="fb-hub-vol2-plate"
                    style={{ '--shelf-accent': nextIssue.accentHex } as React.CSSProperties}
                  >
                    <div
                      className="fb-hub-vol2-art"
                      style={{ backgroundColor: nextIssue.accentHex }}
                      aria-hidden="true"
                    >
                      {nextIssueCover && !vol2ImgFailed ? (
                        <img
                          src={resolveAssetUrl(nextIssueCover)}
                          alt=""
                          className="fb-hub-vol2-img"
                          onError={() => setVol2ImgFailed(true)}
                        />
                      ) : (
                        <span
                          className="fb-vol2-cover-fallback"
                          style={{ color: nextIssue.textOnAccentHex }}
                        >
                          {getIssueRomanNumeral(nextIssue.issueNumber)}
                        </span>
                      )}
                    </div>
                    <div className="fb-hub-vol2-copy">
                      <span
                        className="fb-vol2-issue-tag fb-tabular"
                        style={{ color: nextIssue.accentHex }}
                      >
                        {nextIssue.editionStamp}
                      </span>
                      <span className="fb-hub-vol2-title">{nextIssue.title}</span>
                      <span className="fb-hub-vol2-desc">
                        {nextIssue.tagline} {nextIssue.teaserNote}
                      </span>
                      {thirdIssue && (
                        <span className="fb-hub-vol3-footnote">
                          <strong>{thirdIssue.shortLabel}:</strong> {thirdIssue.title} —{' '}
                          {thirdIssue.tagline}
                        </span>
                      )}
                    </div>
                  </div>
                </li>
              )}
          </ol>

          {isHorizontalShelf && (
            <button
              type="button"
              className="fb-btn fb-shelf-nudge fb-shelf-nudge--right"
              aria-label="Scroll gallery right"
              onClick={() => nudgeShelf(240)}
            >
              ›
            </button>
          )}
        </div>

        <footer className="fb-toc-footer">
          <span className="fb-toc-edition">{manifest.editionLabel}</span>
          <UpdateCheckControl onPlayClick={onPlayClick} />
        </footer>
      </div>
    </section>
  );
};
