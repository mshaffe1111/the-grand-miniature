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

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  resolveAssetUrl,
  type VolumeManifest,
  type VolumePageRef,
} from '../contracts/puzzle';
import {
  CURATED_PLAYLISTS,
  filterCrossVolumeEntriesByFolio,
  formatCuratedPlaylistTitle,
  getCuratedPlaylistById,
  resolveCuratedPlaylistEntries,
  type CrossVolumePageEntry,
  type CuratedPlaylist,
} from './curatedPlaylists';
import {
  DEFAULT_FOLIO_FILTER,
  GAME_MODE_CATALOG,
  canonicalizeCatalogType,
  getAvailableCatalogTypesForPages,
  getMoodShortTabLabel,
  pageMatchesFolioFilter,
  type FolioFilterPreference,
  type FolioScope,
  type GalleryFilterMode,
} from './gameModeCatalog';
import { getGenreTheme } from './genreTheme';
import { findMenuSubtitle } from './howToPlayGuides';
import {
  ISSUE_SHELF_COPY,
  getArcadeVolumeMeta,
  getIssueRomanNumeral,
  getUpcomingShelfIssues,
  getVerifiedShelfCoverUrl,
  isArcadeVolume,
} from './issueShelfCopy';
import { getLegibleParchmentInk } from './keepsakeAwards';
import type { LibraryVolumeRef } from './libraryCatalog';
import { PuzzleStagePreview } from './puzzleArtwork';
import {
  countSolvedPagesForVolume,
  isPageStamped,
  loadBookSave,
  type PageSaveRecord,
} from './storage';
import { UpdateCheckControl } from './UpdateCheckControl';

export interface TocSheetProps {
  manifest: VolumeManifest;
  puzzles: Record<string, PageSaveRecord<unknown>>;
  bookmarks: Record<string, boolean>;
  /** Optional loaded puzzle payload map used to resolve real page artwork when thumbnails are pending */
  puzzleCache?: Record<string, unknown>;
  muted: boolean;
  /** Published anthology volumes from library.json (activates shelf switcher buttons only when live!) */
  publishedVolumes?: LibraryVolumeRef[];
  /** Loaded pages across all published volumes powering Cross-Volume Curated Folios & Pick Your Genres */
  allVolumeEntries?: CrossVolumePageEntry[];
  /** Loaded manifests keyed by volumeId so switcher & shelf tallies strictly intersect real page IDs */
  loadedVolumeManifests?: Record<string, VolumeManifest>;
  activeVolumeId?: string;
  onSelectVolume?: (volumeId: string) => void;
  /** Persisted Mood / Custom Folio filter preference */
  folioFilter?: FolioFilterPreference;
  /** Incrementing token requesting TocSheet to expand the Pick ▾ Custom Folio drawer immediately */
  openCustomPickerToken?: number;
  /** Optional subtle notice shown when switching issues auto-reset an incompatible filter back to All */
  folioFallbackNotice?: string | null;
  onDismissFolioNotice?: () => void;
  /** Callback to persist updated Mood / Custom Folio filter */
  onFolioFilterChange?: (next: FolioFilterPreference) => void;
  /** Optional callback to launch a filtered Custom Folio / Mood play session (supports cross-volume jump!) */
  onLaunchFolio?: (startPage: VolumePageRef, targetVolumeId?: string) => void;
  onSelectPage: (page: VolumePageRef, targetVolumeId?: string) => void;
  onBackToCover: () => void;
  onOpenKeepsake: () => void;
  onOpenPreferences: () => void;
  onToggleMute: () => void;
  onPlayClick?: () => void;
}

function isLostSavedPuzzle(saved: PageSaveRecord<unknown> | undefined): boolean {
  if (!saved || isPageStamped(saved)) return false;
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
  allVolumeEntries,
  loadedVolumeManifests,
  activeVolumeId,
  onSelectVolume,
  folioFilter,
  openCustomPickerToken = 0,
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
    () => (folioFilter?.mode ?? 'all') === 'custom' || openCustomPickerToken > 0,
  );
  useEffect(() => {
    if (openCustomPickerToken > 0) {
      setCustomDrawerOpen(true);
    }
  }, [openCustomPickerToken]);
  const shelfRef = useRef<HTMLOListElement | null>(null);
  const volNavRef = useRef<HTMLElement | null>(null);
  const [vol2ImgFailed, setVol2ImgFailed] = useState(false);
  const [failedVolThumbs, setFailedVolThumbs] = useState<Record<string, boolean>>({});

  const activeFilter = folioFilter ?? localFilter;
  const pages = manifest.pages;
  const currentVolId = activeVolumeId ?? manifest.volumeId;
  const isArcade = isArcadeVolume(currentVolId, manifest.editionLabel);
  const isArcade2 = currentVolId === 'arcade2';

  // Auto-reveal active volume tab inside scrollable 4-5+ volume shelves on mobile Portrait
  useEffect(() => {
    const activeBtn = volNavRef.current?.querySelector<HTMLElement>('[data-active="true"]');
    if (activeBtn && typeof activeBtn.scrollIntoView === 'function') {
      activeBtn.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  }, [currentVolId, publishedVolumes?.length]);
  const arcadeMeta = getArcadeVolumeMeta();
  const hasMultipleVolumes = Boolean(publishedVolumes && publishedVolumes.length > 1);
  const showVolumeSwitcher = Boolean(onSelectVolume) && hasMultipleVolumes;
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
  const solvedCount = pages.filter((p) => isPageStamped(puzzles[p.puzzleId])).length;
  const issuePadded = String(manifest.issueNumber).padStart(2, '0');

  const currentVolEntries = useMemo<CrossVolumePageEntry[]>(() => {
    const activeVolRef = publishedVolumes?.find((v) => v.volumeId === currentVolId);
    const badge =
      activeVolRef?.shortBadge ??
      (isArcade ? 'Arcade' : `Vol. ${issuePadded}`);
    return pages.map((page) => ({
      volumeId: currentVolId,
      volumeBadge: badge,
      volumeAccentHex: activeVolRef?.accentHex,
      page,
    }));
  }, [publishedVolumes, currentVolId, isArcade, issuePadded, pages]);

  const effectiveAllEntries = useMemo<CrossVolumePageEntry[]>(
    () =>
      allVolumeEntries && allVolumeEntries.length > 0 ? allVolumeEntries : currentVolEntries,
    [allVolumeEntries, currentVolEntries],
  );

  const customScope: FolioScope =
    hasMultipleVolumes && activeFilter.scope !== 'current-volume'
      ? 'all-volumes'
      : 'current-volume';

  const customScopeEntries = useMemo<CrossVolumePageEntry[]>(
    () => (customScope === 'all-volumes' ? effectiveAllEntries : currentVolEntries),
    [customScope, effectiveAllEntries, currentVolEntries],
  );

  const availableTypes = useMemo(
    () => getAvailableCatalogTypesForPages(customScopeEntries.map((e) => e.page)),
    [customScopeEntries],
  );

  const updateFilter = (next: FolioFilterPreference) => {
    setLocalFilter(next);
    onFolioFilterChange?.(next);
  };

  const handleSelectMode = (mode: GalleryFilterMode) => {
    onPlayClick?.();
    if (mode === 'custom') {
      const nextScope: FolioScope = hasMultipleVolumes
        ? (activeFilter.scope ?? 'all-volumes')
        : 'current-volume';
      const scopePool = nextScope === 'all-volumes' ? effectiveAllEntries : currentVolEntries;
      const scopeTypes = getAvailableCatalogTypesForPages(scopePool.map((e) => e.page)).map(
        (t) => t.type,
      );
      const seededTypes =
        activeFilter.customTypes.length > 0 ? activeFilter.customTypes : scopeTypes;
      updateFilter({
        mode: 'custom',
        customTypes: seededTypes,
        activePresetId: activeFilter.activePresetId,
        scope: nextScope,
      });
      setCustomDrawerOpen((prev) => (activeFilter.mode === 'custom' ? !prev : true));
      return;
    }
    setCustomDrawerOpen(false);
    updateFilter({
      ...activeFilter,
      mode,
      scope: 'current-volume',
    });
  };

  const handleChangeCustomScope = (nextScope: FolioScope) => {
    onPlayClick?.();
    const scopePool = nextScope === 'all-volumes' ? effectiveAllEntries : currentVolEntries;
    const scopeAvail = getAvailableCatalogTypesForPages(scopePool.map((e) => e.page)).map(
      (t) => t.type,
    );
    const retained = activeFilter.customTypes.filter((t) => scopeAvail.includes(t));
    updateFilter({
      mode: 'custom',
      customTypes: retained.length > 0 ? retained : scopeAvail,
      activePresetId: activeFilter.activePresetId,
      scope: nextScope,
    });
  };

  const handleApplyCuratedPlaylist = (playlist: CuratedPlaylist) => {
    onPlayClick?.();
    const targetPool = hasMultipleVolumes ? effectiveAllEntries : currentVolEntries;
    const matched = resolveCuratedPlaylistEntries(playlist, targetPool);
    const matchedTypes = Array.from(
      new Set(matched.map((e) => canonicalizeCatalogType(e.page.kind))),
    );
    updateFilter({
      mode: 'custom',
      customTypes: matchedTypes.length > 0 ? matchedTypes : availableTypes.map((t) => t.type),
      activePresetId: playlist.id,
      scope: hasMultipleVolumes ? 'all-volumes' : 'current-volume',
    });
  };

  const handleToggleType = (catalogType: string) => {
    onPlayClick?.();
    const exists = activeFilter.customTypes.includes(catalogType);
    const nextTypes = exists
      ? activeFilter.customTypes.filter((t) => t !== catalogType)
      : [...activeFilter.customTypes, catalogType];
    // Prevent dead-end 0-selection: keep at least one type active
    const safeTypes = nextTypes.length > 0 ? nextTypes : [catalogType];
    updateFilter({
      mode: 'custom',
      customTypes: safeTypes,
      activePresetId: null,
      scope: customScope,
    });
  };

  const handleSelectAllGenres = () => {
    onPlayClick?.();
    updateFilter({
      mode: 'custom',
      customTypes: availableTypes.map((t) => t.type),
      activePresetId: null,
      scope: customScope,
    });
  };

  // Surface Mood Filter & Cross-Volume Folio bar on multi-page issues (>5 pages) OR whenever >1 volume is published!
  const showFilterBar = pages.length > 5 || hasMultipleVolumes;

  const rawFilteredEntries = useMemo<CrossVolumePageEntry[]>(
    () =>
      showFilterBar
        ? filterCrossVolumeEntriesByFolio(
            effectiveAllEntries,
            activeFilter,
            currentVolId,
            hasMultipleVolumes,
          )
        : currentVolEntries,
    [
      showFilterBar,
      effectiveAllEntries,
      activeFilter,
      currentVolId,
      hasMultipleVolumes,
      currentVolEntries,
    ],
  );
  // Zero empty-gallery trap: if an active filter yields 0 cards, fall back gracefully to current issue pages!
  const filterProducedEmpty =
    showFilterBar &&
    activeFilter.mode !== 'all' &&
    rawFilteredEntries.length === 0 &&
    currentVolEntries.length > 0;
  const visibleEntries = filterProducedEmpty ? currentVolEntries : rawFilteredEntries;
  const visibleSpansMultipleVolumes = useMemo(() => {
    const volSet = new Set(visibleEntries.map((e) => e.volumeId));
    return volSet.size > 1;
  }, [visibleEntries]);
  const effectiveFallbackNotice =
    folioFallbackNotice ??
    (filterProducedEmpty
      ? `Showing all ${pages.length} pages — no puzzles in this issue match that filter.`
      : null);

  // Compact 5-card zero-scroll layout applies when showing 5 cards with Custom Picker closed in All mode
  const isCompactFive =
    visibleEntries.length === 5 &&
    activeFilter.mode === 'all' &&
    (!showFilterBar || !customDrawerOpen);
  const isHorizontalShelf = visibleEntries.length > 5;
  const activeMoodMeta =
    showFilterBar
      ? (GAME_MODE_CATALOG.moods.find((m) => m.id === activeFilter.mode) ?? null)
      : null;
  const activeCuratedPlaylist =
    showFilterBar && activeFilter.mode === 'custom'
      ? getCuratedPlaylistById(activeFilter.activePresetId)
      : null;
  const activeLegacyPreset =
    showFilterBar &&
    activeFilter.mode === 'custom' &&
    !activeCuratedPlaylist &&
    activeFilter.activePresetId
      ? (GAME_MODE_CATALOG.folioPresets.find((p) => p.id === activeFilter.activePresetId) ?? null)
      : null;
  const activeCuratedPlaylistDisplayTitle = activeCuratedPlaylist
    ? formatCuratedPlaylistTitle(activeCuratedPlaylist, visibleEntries.length)
    : null;
  const activeFolioTitle =
    !showFilterBar || activeFilter.mode === 'all'
      ? null
      : activeCuratedPlaylistDisplayTitle
        ? activeCuratedPlaylistDisplayTitle
        : activeLegacyPreset
          ? activeLegacyPreset.title
          : activeMoodMeta
            ? activeMoodMeta.title
            : visibleSpansMultipleVolumes
              ? 'Cross-Volume Folio'
              : 'Custom Folio';

  // Resolve per-entry solved state cleanly across active + sibling published volumes
  const getSavedForEntry = (entry: CrossVolumePageEntry): PageSaveRecord<unknown> | undefined => {
    if (entry.volumeId === currentVolId) {
      return puzzles[entry.page.puzzleId];
    }
    return loadBookSave(entry.volumeId).puzzles[entry.page.puzzleId];
  };

  const getBookmarkedForEntry = (entry: CrossVolumePageEntry): boolean => {
    if (entry.volumeId === currentVolId) {
      return Boolean(bookmarks[entry.page.puzzleId] || puzzles[entry.page.puzzleId]?.bookmarked);
    }
    const volSave = loadBookSave(entry.volumeId);
    return Boolean(
      volSave.bookmarks[entry.page.puzzleId] || volSave.puzzles[entry.page.puzzleId]?.bookmarked,
    );
  };

  const folioSolvedCount = visibleEntries.filter((e) => isPageStamped(getSavedForEntry(e))).length;
  const unsolvedVisibleEntries = visibleEntries.filter((e) => !isPageStamped(getSavedForEntry(e)));
  const nextUnsolvedEntry = unsolvedVisibleEntries[0] ?? null;
  const allVisibleSolved = visibleEntries.length > 0 && unsolvedVisibleEntries.length === 0;
  const folioStartEntry = nextUnsolvedEntry ?? visibleEntries[0] ?? null;
  const nextUnsolvedAriaLabel = nextUnsolvedEntry
    ? `Jump to next unsolved puzzle: ${nextUnsolvedEntry.page.shortTitle} (${
        visibleSpansMultipleVolumes ? `${nextUnsolvedEntry.volumeBadge}, ` : ''
      }page ${String(nextUnsolvedEntry.page.pageNumber).padStart(2, '0')})`
    : activeFolioTitle
      ? `All puzzles in ${activeFolioTitle} are stamped`
      : 'All puzzles in this issue are stamped';

  const handleJumpNextUnsolved = () => {
    if (!nextUnsolvedEntry) return;
    setCustomDrawerOpen(false);
    if (activeFolioTitle && onLaunchFolio) {
      onLaunchFolio(nextUnsolvedEntry.page, nextUnsolvedEntry.volumeId);
    } else {
      onSelectPage(nextUnsolvedEntry.page, nextUnsolvedEntry.volumeId);
    }
  };

  const handleLaunchFolioSession = () => {
    if (!folioStartEntry) return;
    setCustomDrawerOpen(false);
    if (onLaunchFolio) {
      onLaunchFolio(folioStartEntry.page, folioStartEntry.volumeId);
    } else {
      onSelectPage(folioStartEntry.page, folioStartEntry.volumeId);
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

          <div className="fb-hub-landscape-title">
            <span className="fb-hub-landscape-kicker fb-tabular">
              {isArcade ? (isArcade2 ? 'Arcade II' : 'Arcade') : `Issue ${issuePadded}`}
            </span>
            <span className="fb-hub-landscape-tally fb-tabular">
              {solvedCount}/{pages.length} Stamped
            </span>
            <button
              type="button"
              data-testid="toc-next-unsolved-landscape-btn"
              className="fb-btn fb-toc-next-unsolved-btn fb-toc-next-unsolved-btn--landscape fb-tabular"
              disabled={!nextUnsolvedEntry}
              data-complete={allVisibleSolved ? 'true' : 'false'}
              data-next-volume={nextUnsolvedEntry?.volumeId}
              data-next-puzzle={nextUnsolvedEntry?.page.puzzleId}
              aria-label={nextUnsolvedAriaLabel}
              onClick={handleJumpNextUnsolved}
            >
              {allVisibleSolved ? '✦ All Stamped' : 'Next Unsolved ▸'}
            </button>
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
            <h1 className="fb-toc-title">
              {isArcade ? (isArcade2 ? 'The Brass Arcade II' : 'The Brass Arcade') : 'Puzzle Gallery'}
            </h1>
            <div className="fb-hub-heading-meta">
              <span className="fb-toc-tally fb-tabular">
                {solvedCount} / {pages.length} Stamped
              </span>
              <span className="fb-hub-issue-sub">
                {activeMoodMeta
                  ? ` · ${activeMoodMeta.tagline}`
                  : isArcade
                    ? isArcade2
                      ? ' · Bonus Volume II · Nine Classic Logic & Word Presses · 268 Boards'
                      : ` · Bonus Volume · ${manifest.subtitle || (arcadeMeta?.subtitle ?? 'Five Clockwork Classics · Multi-Board Sets')}`
                    : ` · Issue No. ${issuePadded} · ${manifest.subtitle}`}
              </span>
            </div>
          </div>
          <button
            type="button"
            data-testid="toc-next-unsolved-btn"
            className="fb-btn fb-toc-next-unsolved-btn fb-tabular"
            disabled={!nextUnsolvedEntry}
            data-complete={allVisibleSolved ? 'true' : 'false'}
            data-next-volume={nextUnsolvedEntry?.volumeId}
            data-next-puzzle={nextUnsolvedEntry?.page.puzzleId}
            aria-label={nextUnsolvedAriaLabel}
            onClick={handleJumpNextUnsolved}
          >
            {allVisibleSolved ? '✦ All Stamped' : 'Next Unsolved ▸'}
          </button>
        </div>

        {/* Multi-Volume Anthology Switcher Strip in Gallery (supports 2..6+ volumes with scroll-snap + right feather!) */}
        {showVolumeSwitcher && publishedVolumes && onSelectVolume && (
          <div
            className="fb-volume-switcher-shell"
            data-scrollable={publishedVolumes.length >= 4 ? 'true' : 'false'}
          >
            <nav
              ref={volNavRef}
              className="fb-toc-volume-switcher"
              data-vol-count={publishedVolumes.length}
              data-overflow-shelf={publishedVolumes.length >= 4 ? 'true' : 'false'}
              aria-label="Switch Anthology Volume"
            >
              {publishedVolumes.map((vol) => {
                const isActive = vol.volumeId === currentVolId;
                const isVolArcade = isArcadeVolume(vol.volumeId, vol.editionLabel);
                const numLabel = String(vol.issueNumber).padStart(2, '0');
                const badgeLabel = vol.shortBadge ?? (isVolArcade ? 'Arcade' : `Vol. ${numLabel}`);
                const volManifest = isActive ? manifest : loadedVolumeManifests?.[vol.volumeId];
                const volTotal = isActive
                  ? pages.length
                  : (volManifest?.pages.length ?? vol.pageCount ?? 0);
                const volSolved = isActive
                  ? solvedCount
                  : countSolvedPagesForVolume({
                      volumeId: vol.volumeId,
                      manifest: volManifest,
                      fallbackPageCount: volTotal,
                    });
                const tallyText = volTotal > 0 ? `${volSolved}/${volTotal}` : `${volSolved}`;
                const showThumb = Boolean(vol.coverArtUrl && !failedVolThumbs[`tab-${vol.volumeId}`]);
                return (
                  <button
                    key={`toc-vol-${vol.volumeId}`}
                    type="button"
                    className="fb-btn fb-volume-tab fb-tabular"
                    data-toc-volume-id={vol.volumeId}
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
                    aria-label={`Switch to ${badgeLabel}: ${vol.subtitle || vol.title} (${tallyText} solved)`}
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
                            setFailedVolThumbs((prev) => ({
                              ...prev,
                              [`tab-${vol.volumeId}`]: true,
                            }))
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

        {/* Inline Collector's Cross-Volume Folio Launcher (8 Curated Mini-Books + Pick Your Genres, ZERO native inputs!) */}
        {showFilterBar && customDrawerOpen && (
          <div
            className="fb-custom-folio-panel"
            role="region"
            aria-label="Collector's Custom Folio Picker"
          >
            <div className="fb-custom-folio-header">
              <div className="fb-custom-folio-title-group">
                <span className="fb-custom-folio-label">
                  Curated Mini-Books &amp; Pick Your Genres
                </span>
                {hasMultipleVolumes && (
                  <div className="fb-folio-scope-switch" role="group" aria-label="Folio Volume Scope">
                    <button
                      type="button"
                      data-testid="folio-scope-all"
                      className="fb-btn fb-folio-scope-btn fb-tabular"
                      aria-pressed={customScope === 'all-volumes'}
                      data-active={customScope === 'all-volumes' ? 'true' : 'false'}
                      onClick={() => handleChangeCustomScope('all-volumes')}
                    >
                      All Issues ({effectiveAllEntries.length})
                    </button>
                    <button
                      type="button"
                      data-testid="folio-scope-current"
                      className="fb-btn fb-folio-scope-btn fb-tabular"
                      aria-pressed={customScope === 'current-volume'}
                      data-active={customScope === 'current-volume' ? 'true' : 'false'}
                      onClick={() => handleChangeCustomScope('current-volume')}
                    >
                      This Issue ({currentVolEntries.length})
                    </button>
                  </div>
                )}
              </div>
              <div className="fb-custom-folio-head-actions">
                {folioStartEntry && (
                  <button
                    type="button"
                    data-testid="play-my-folio-btn"
                    className="fb-btn fb-folio-play-btn fb-tabular"
                    aria-label={`Play ${activeFolioTitle ?? 'Custom Folio'} (${visibleEntries.length} ${visibleEntries.length === 1 ? 'puzzle' : 'puzzles'})`}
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
                  Show {visibleEntries.length} {visibleEntries.length === 1 ? 'Puzzle' : 'Puzzles'} ▴
                </button>
              </div>
            </div>

            <div className="fb-custom-presets-row" role="group" aria-label="Curated Mini-Book Folios">
              {CURATED_PLAYLISTS.map((playlist) => {
                const isSelected = activeFilter.activePresetId === playlist.id;
                const matchedCount = resolveCuratedPlaylistEntries(
                  playlist,
                  hasMultipleVolumes ? effectiveAllEntries : currentVolEntries,
                ).length;
                if (matchedCount === 0) return null;
                return (
                  <button
                    key={playlist.id}
                    type="button"
                    data-playlist-id={playlist.id}
                    aria-pressed={isSelected}
                    className="fb-btn fb-custom-preset-btn"
                    data-active={isSelected ? 'true' : 'false'}
                    style={{ '--preset-accent': playlist.accentHex } as React.CSSProperties}
                    onClick={() => handleApplyCuratedPlaylist(playlist)}
                  >
                    <span className="fb-custom-preset-title">
                      {formatCuratedPlaylistTitle(playlist, matchedCount)}
                    </span>
                    <span className="fb-custom-preset-time fb-tabular">
                      ~{playlist.estimatedMinutes}m · {matchedCount}p
                    </span>
                  </button>
                );
              })}
            </div>

            {activeCuratedPlaylist && (
              <p className="fb-curated-playlist-note" role="status">
                ✦ <strong>{activeCuratedPlaylistDisplayTitle ?? activeCuratedPlaylist.title}:</strong>{' '}
                {activeCuratedPlaylist.tagline}
              </p>
            )}

            <div className="fb-custom-types-row" role="group" aria-label="Pick Your Puzzle Genres">
              {availableTypes.length > 1 && (
                <button
                  type="button"
                  className="fb-btn fb-custom-type-toggle fb-custom-type-toggle--all"
                  data-checked={
                    !activeFilter.activePresetId &&
                    availableTypes.every((t) => activeFilter.customTypes.includes(t.type))
                      ? 'true'
                      : 'false'
                  }
                  onClick={handleSelectAllGenres}
                >
                  <span className="fb-custom-type-mark" aria-hidden="true">✦</span>
                  <span>All Genres</span>
                </button>
              )}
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
        {showFilterBar && !customDrawerOpen && !filterProducedEmpty && activeFolioTitle && folioStartEntry && (
          <div
            className="fb-folio-session-bar"
            role="region"
            aria-label="Active Custom Folio Session"
          >
            <span className="fb-folio-session-meta fb-tabular">
              <span className="fb-folio-session-ornament" aria-hidden="true">✦</span>
              <span className="fb-folio-session-name">{activeFolioTitle}</span>
              <span className="fb-folio-session-tally">
                · {folioSolvedCount}/{visibleEntries.length}
              </span>
            </span>
            <button
              type="button"
              data-testid="play-my-folio-btn"
              className="fb-btn fb-folio-play-btn fb-tabular"
              aria-label={`Play ${activeFolioTitle} (${visibleEntries.length} ${visibleEntries.length === 1 ? 'puzzle' : 'puzzles'})`}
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
            data-count={visibleEntries.length}
          >
            {visibleEntries.map((entry, idx) => {
              const page = entry.page;
              const saved = getSavedForEntry(entry);
              const isSolved = isPageStamped(saved);
              const isLost = isLostSavedPuzzle(saved);
              const isBookmarked = getBookmarkedForEntry(entry);
              // EXT-03: Never display a lost or unsolved game as 100% on the menu!
              const rawPct = saved?.progressPercent ?? 0;
              const displayPct = isSolved
                ? 100
                : isLost
                  ? 0
                  : Math.min(99, Math.max(0, Math.round(rawPct)));
              const pageLabel = String(page.pageNumber).padStart(2, '0');
              const theme = getGenreTheme(page.kind);
              const isEntryArcade = isArcadeVolume(
                entry.volumeId,
                entry.volumeId === currentVolId ? manifest.editionLabel : undefined,
              );
              const isArcade2 = entry.volumeId === 'arcade2';
              const isSpotlight =
                idx === 0 &&
                (isCompactFive || (isArcade && isEntryArcade && activeFilter.mode === 'all'));
              const menuHook =
                findMenuSubtitle(page.puzzleId, page.pageNumber, entry.volumeId) ??
                (page.subtitle && page.subtitle.trim().length > 0 ? page.subtitle.trim() : null);

              return (
                <li
                  key={`${entry.volumeId}::${page.puzzleId}`}
                  className="fb-hub-grid-item"
                  data-spotlight={isSpotlight ? 'true' : 'false'}
                >
                  <button
                    type="button"
                    className="fb-btn fb-hub-card"
                    data-volume-id={entry.volumeId}
                    data-solved={isSolved ? 'true' : 'false'}
                    data-spotlight={isSpotlight ? 'true' : 'false'}
                    style={{ '--genre-primary': theme.primary } as React.CSSProperties}
                    onClick={() => onSelectPage(page, entry.volumeId)}
                  >
                    <div className="fb-hub-card-visual">
                      <PuzzleStagePreview
                        page={page}
                        accentHex={theme.primary}
                        cachedPuzzleData={
                          entry.volumeId === currentVolId ? puzzleCache?.[page.puzzleId] : undefined
                        }
                      />

                      <span className="fb-hub-page-num fb-tabular">
                        {visibleSpansMultipleVolumes
                          ? `${entry.volumeBadge} · p.${pageLabel}`
                          : `p.${pageLabel}`}
                      </span>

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

                      {isSpotlight && isEntryArcade && (
                        <span className="fb-hub-card-arcade-callout">
                          {isArcade2
                            ? '✦ 268 Solver-Proven Boards · 9 Classics'
                            : '✦ 8 Solver-Proven Boards · Breezy → Spicy'}
                        </span>
                      )}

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
                const isPubArcade = isArcadeVolume(pubVol.volumeId, pubVol.editionLabel);
                const isPubArcade2 = pubVol.volumeId === 'arcade2';
                const matchedCopy = isPubArcade
                  ? null
                  : ISSUE_SHELF_COPY.issues.find((i) => i.issueNumber === pubVol.issueNumber);
                const shelfAccent =
                  pubVol.accentHex ??
                  (isPubArcade ? arcadeMeta?.accentHex : matchedCopy?.accentHex) ??
                  '#1B6B6E';
                const shelfTextOnAccent =
                  (isPubArcade ? arcadeMeta?.textOnAccentHex : matchedCopy?.textOnAccentHex) ??
                  '#FAF7F0';
                const shelfTitle = isPubArcade2
                  ? pubVol.subtitle || 'The Grand Brass Arcade — Vol. 2'
                  : isPubArcade
                    ? pubVol.subtitle || arcadeMeta?.title || pubVol.title
                    : pubVol.subtitle || matchedCopy?.title || pubVol.title;
                const shelfEdition = isPubArcade2
                  ? 'ARCADE EDITION · VOL. II'
                  : isPubArcade
                    ? arcadeMeta?.editionStamp ?? pubVol.editionLabel
                    : matchedCopy?.editionStamp ?? pubVol.editionLabel;
                const shelfDesc = isPubArcade2
                  ? 'Nine classic logic & word presses—268 solver-proven boards across Filigree, Golden Thread, Kakuro, Tents, Skyscrapers, Starlight, Tectonic, Hitori & Nurikabe.'
                  : isPubArcade
                    ? arcadeMeta
                      ? `${arcadeMeta.tagline} ${arcadeMeta.teaserNote}`
                      : pubVol.subtitle || pubVol.editionLabel
                    : matchedCopy
                      ? `${matchedCopy.tagline} ${matchedCopy.teaserNote}`
                      : pubVol.editionLabel;
                const coverUrl =
                  pubVol.coverArtUrl ??
                  (matchedCopy ? getVerifiedShelfCoverUrl(matchedCopy.coverAssetSlug) : null);
                const showCover = Boolean(coverUrl && !failedVolThumbs[pubVol.volumeId]);
                const pubManifest = loadedVolumeManifests?.[pubVol.volumeId];
                const targetVolTotal =
                  pubManifest?.pages.length ??
                  pubVol.pageCount ??
                  (isPubArcade ? arcadeMeta?.totalGames : matchedCopy?.pageCount) ??
                  0;
                const targetVolSolved = countSolvedPagesForVolume({
                  volumeId: pubVol.volumeId,
                  manifest: pubManifest,
                  fallbackPageCount: targetVolTotal,
                });
                const tallyStr =
                  targetVolTotal > 0
                    ? `${targetVolSolved}/${targetVolTotal}`
                    : `${targetVolSolved} stamped`;
                const openLabel =
                  pubVol.shortBadge ??
                  (isPubArcade
                    ? 'Arcade'
                    : `Issue No. ${String(pubVol.issueNumber).padStart(2, '0')}`);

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
                            {isPubArcade ? '★' : getIssueRomanNumeral(pubVol.issueNumber)}
                          </span>
                        )}
                      </div>
                      <div className="fb-hub-vol2-copy">
                        <span
                          className="fb-vol2-issue-tag fb-tabular"
                          style={{ color: getLegibleParchmentInk(shelfAccent) }}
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
