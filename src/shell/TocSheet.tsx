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
  type ViewportMode,
  type VolumeManifest,
  type VolumePageRef,
} from '../contracts/puzzle';
import { subscribeBoardPoolSummary } from '../puzzles/shared/boardSessionBridge';
import {
  getHighestTrophyTierForKind,
  type TrophyEvaluationSnapshot,
  type TrophyTierOrNone,
} from '../puzzles/shared/trophyEngine';
import { TrophyTierPip } from '../ui/TrophyCabinetPanel';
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
  ORIGINAL_SPOTLIGHT_COPY,
  canonicalizeCatalogType,
  getAvailableCatalogTypesForPages,
  getBookKeyForPage,
  getBookSearchText,
  getMoodForPuzzleKind,
  getMoodShortTabLabel,
  getPlainEnglishGameMeta,
  getPlainEnglishGameName,
  getPuzzleKindForBookKey,
  pageMatchesFolioFilter,
  type BookCatalogKey,
  type FolioFilterPreference,
  type FolioScope,
  type GalleryFilterMode,
  type PlainEnglishGameMeta,
  type SimpleGameCategory,
} from './gameModeCatalog';
import {
  buildUnifiedGamePackItems,
  formatGalleryCardBoardCount,
  sumGalleryPlayablePuzzles,
  type GamePackItem,
  type PlayableBoardCountResolver,
} from './galleryBoardCounts';
import { GamePackShelf } from './GamePackShelf';
import { getGenreTheme } from './genreTheme';
import { findMenuSubtitle } from './howToPlayGuides';
import {
  ISSUE_SHELF_COPY,
  getAnthologyUpcomingEditions,
  getArcadeVolumeMeta,
  getIssueRomanNumeral,
  getIssueShelfEntry,
  getUpcomingShelfIssues,
  getVerifiedShelfCoverUrl,
  isArcadeVolume,
} from './issueShelfCopy';
import { getLegibleParchmentInk } from './keepsakeAwards';
import {
  resolveVolumeThumbSrcSet,
  resolveVolumeThumbUrl,
  type LibraryVolumeRef,
} from './libraryCatalog';
import { PuzzleStagePreview } from './puzzleArtwork';
import {
  countSolvedPagesForVolume,
  isPageStamped,
  loadBookSave,
  type PageSaveRecord,
} from './storage';
import { UpdateCheckControl } from './UpdateCheckControl';

export type TocBrowseMode = 'by-game' | 'by-book';

export interface TocSheetProps {
  manifest: VolumeManifest;
  puzzles: Record<string, PageSaveRecord<unknown>>;
  bookmarks: Record<string, boolean>;
  /** Optional loaded puzzle payload map used to resolve real page artwork when thumbnails are pending */
  puzzleCache?: Record<string, unknown>;
  muted: boolean;
  /** Active viewport mode so Landscape pins ★ Only Here inline at the front of the horizontal shelf */
  viewportMode?: ViewportMode;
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
  /** Optional preferred browse tab ('by-game' unified Books of Puzzles default, or 'by-book' for legacy single-issue tests) */
  initialBrowseMode?: TocBrowseMode;
  /** Optional pre-opened Puzzle Book key (e.g. 'sudoku', 'maze', 'zip') */
  initialSelectedBookKind?: BookCatalogKey | null;
  /** Optional live 120-Medallion Trophy Cabinet snapshot for Gallery card pips & header count */
  trophySnapshot?: TrophyEvaluationSnapshot | null;
  /** Direct jump handler from the #1..#N GamePackShelf */
  onSelectPackBoard?: (item: GamePackItem) => void;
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
  /** Optional playable board-count resolver override (defaults to canonical catalog counts) */
  getPageBoardCount?: PlayableBoardCountResolver;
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
  viewportMode = 'portrait',
  publishedVolumes,
  allVolumeEntries,
  loadedVolumeManifests,
  activeVolumeId,
  onSelectVolume,
  folioFilter,
  initialSelectedBookKind = null,
  trophySnapshot = null,
  onSelectPackBoard,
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
  getPageBoardCount,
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
  const scrollCanvasRef = useRef<HTMLDivElement | null>(null);
  const volNavRef = useRef<HTMLElement | null>(null);
  const issuesRailRef = useRef<HTMLDivElement | null>(null);
  const customPickTabRef = useRef<HTMLButtonElement | null>(null);
  const [unsolvedOnly, setUnsolvedOnly] = useState(false);
  const [unsolvedScope, setUnsolvedScope] = useState<FolioScope>('all-volumes');
  const [simpleCategory, setSimpleCategory] = useState<SimpleGameCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedBookKind, setSelectedBookKind] = useState<BookCatalogKey | null>(
    () => initialSelectedBookKind,
  );
  const [bridgeTick, setBridgeTick] = useState(0);

  useEffect(() => {
    return subscribeBoardPoolSummary('*', () => setBridgeTick((n) => n + 1));
  }, []);

  useEffect(() => {
    if (initialSelectedBookKind) {
      setSelectedBookKind(initialSelectedBookKind);
    }
  }, [initialSelectedBookKind]);

  useEffect(() => {
    if (!customDrawerOpen) return;
    const onEscapeCustomDrawer = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      if (document.querySelector('[role="dialog"]')) return;
      e.preventDefault();
      onPlayClick?.();
      setCustomDrawerOpen(false);
      customPickTabRef.current?.focus({ preventScroll: true });
    };
    window.addEventListener('keydown', onEscapeCustomDrawer, true);
    return () => window.removeEventListener('keydown', onEscapeCustomDrawer, true);
  }, [customDrawerOpen, onPlayClick]);
  const [vol2ImgFailed, setVol2ImgFailed] = useState(false);
  const [failedVolThumbs, setFailedVolThumbs] = useState<Record<string, boolean>>({});
  const [tabThumbStage, setTabThumbStage] = useState<Record<string, number>>({});
  const [issuesRailScroll, setIssuesRailScroll] = useState<{ left: boolean; right: boolean }>({
    left: false,
    right: false,
  });

  const activeFilter = folioFilter ?? localFilter;
  const pages = manifest.pages;
  const currentVolId = activeVolumeId ?? manifest.volumeId;
  const isArcade = isArcadeVolume(currentVolId, manifest.editionLabel);
  const isArcade2 = currentVolId === 'arcade2';
  const volCount = publishedVolumes?.length ?? 0;
  const isTwoRowShelf = volCount >= 5;
  const numberedIssueVolumes = (publishedVolumes ?? []).filter(
    (v) => !isArcadeVolume(v.volumeId, v.editionLabel),
  );
  const arcadeVolumes = (publishedVolumes ?? []).filter((v) =>
    isArcadeVolume(v.volumeId, v.editionLabel),
  );
  const isTwoTierShelf =
    volCount >= 7 && numberedIssueVolumes.length > 0 && arcadeVolumes.length > 0;

  // Auto-reveal active volume tab inside scrollable 4-5+ volume shelves on mobile Portrait + reset scroll cleanly
  useEffect(() => {
    setUnsolvedOnly(false);
    if (scrollCanvasRef.current && typeof scrollCanvasRef.current.scrollTo === 'function') {
      scrollCanvasRef.current.scrollTo({ top: 0 });
    }
    const activeBtn = volNavRef.current?.querySelector<HTMLElement>('[data-active="true"]');
    if (activeBtn && typeof activeBtn.scrollIntoView === 'function') {
      activeBtn.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  }, [currentVolId, volCount]);

  useEffect(() => {
    const rail = issuesRailRef.current;
    if (!rail || !isTwoTierShelf) {
      setIssuesRailScroll({ left: false, right: false });
      return;
    }
    const syncScrollEdges = () => {
      const canLeft = rail.scrollLeft > 4;
      const canRight = rail.scrollLeft + rail.clientWidth < rail.scrollWidth - 4;
      setIssuesRailScroll((prev) =>
        prev.left === canLeft && prev.right === canRight ? prev : { left: canLeft, right: canRight },
      );
    };
    syncScrollEdges();
    rail.addEventListener('scroll', syncScrollEdges, { passive: true });
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(syncScrollEdges);
      ro.observe(rail);
    }
    return () => {
      rail.removeEventListener('scroll', syncScrollEdges);
      ro?.disconnect();
    };
  }, [isTwoTierShelf, volCount]);

  const handleIssuesRailWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const rail = issuesRailRef.current;
    if (!rail || rail.scrollWidth <= rail.clientWidth + 2) return;
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      rail.scrollLeft += e.deltaY;
    }
  };

  const handleVolumeTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    const nav = volNavRef.current;
    if (!nav) return;
    const tabs = Array.from(nav.querySelectorAll<HTMLButtonElement>('.fb-volume-tab'));
    if (tabs.length < 2) return;
    const currentIdx = tabs.indexOf(e.currentTarget);
    if (currentIdx === -1) return;
    let nextIdx: number | null = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      nextIdx = (currentIdx + 1) % tabs.length;
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      nextIdx = (currentIdx - 1 + tabs.length) % tabs.length;
    } else if (e.key === 'Home') {
      nextIdx = 0;
    } else if (e.key === 'End') {
      nextIdx = tabs.length - 1;
    }
    if (nextIdx === null) return;
    e.preventDefault();
    const target = tabs[nextIdx];
    target?.focus();
    if (target && typeof target.scrollIntoView === 'function') {
      target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  };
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
  const upcomingUnpublishedEditions = useMemo(
    () =>
      (publishedVolumes?.length ?? 0) > 0
        ? getAnthologyUpcomingEditions(publishedVolumes)
        : [],
    [publishedVolumes],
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
    if (mode === 'all') {
      setUnsolvedOnly(false);
      updateFilter({
        ...activeFilter,
        mode: 'all',
        scope: 'current-volume',
      });
      return;
    }
    // Cross-edition quick-filter discovery by default when multiple volumes are published!
    updateFilter({
      ...activeFilter,
      mode,
      scope: hasMultipleVolumes ? 'all-volumes' : 'current-volume',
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
  const effectiveQuickScope: FolioScope =
    !hasMultipleVolumes
      ? 'current-volume'
      : activeFilter.mode === 'all'
        ? unsolvedOnly
          ? unsolvedScope
          : 'current-volume'
        : activeFilter.scope === 'current-volume'
          ? 'current-volume'
          : 'all-volumes';

  const handleSetQuickScope = (nextScope: FolioScope) => {
    onPlayClick?.();
    if (activeFilter.mode === 'all') {
      setUnsolvedScope(nextScope);
      return;
    }
    updateFilter({
      ...activeFilter,
      scope: nextScope,
    });
  };

  const baseVisibleEntries = useMemo<CrossVolumePageEntry[]>(() => {
    if (activeFilter.mode === 'all' && unsolvedOnly) {
      return effectiveQuickScope === 'all-volumes' ? effectiveAllEntries : currentVolEntries;
    }
    return filterProducedEmpty ? currentVolEntries : rawFilteredEntries;
  }, [
    activeFilter.mode,
    unsolvedOnly,
    effectiveQuickScope,
    effectiveAllEntries,
    currentVolEntries,
    filterProducedEmpty,
    rawFilteredEntries,
  ]);

  const visibleEntries = useMemo(
    () =>
      unsolvedOnly
        ? baseVisibleEntries.filter((e) => {
            const saved =
              e.volumeId === currentVolId
                ? puzzles[e.page.puzzleId]
                : loadBookSave(e.volumeId).puzzles[e.page.puzzleId];
            return !isPageStamped(saved);
          })
        : baseVisibleEntries,
    [unsolvedOnly, baseVisibleEntries, currentVolId, puzzles],
  );
  const visibleSpansMultipleVolumes = useMemo(() => {
    const volSet = new Set(visibleEntries.map((e) => e.volumeId));
    return volSet.size > 1;
  }, [visibleEntries]);
  const showGroupedByType =
    hasMultipleVolumes &&
    effectiveQuickScope === 'all-volumes' &&
    ((activeFilter.mode !== 'all' && activeFilter.mode !== 'custom') ||
      (activeFilter.mode === 'all' && unsolvedOnly)) &&
    visibleEntries.length > 0;

  const groupedVisibleSections = useMemo(() => {
    if (!showGroupedByType) return null;
    const byType = new Map<string, CrossVolumePageEntry[]>();
    for (const entry of visibleEntries) {
      const key = canonicalizeCatalogType(entry.page.kind);
      const bucket = byType.get(key);
      if (bucket) bucket.push(entry);
      else byType.set(key, [entry]);
    }
    const labelLookup = new Map<string, string>();
    for (const item of GAME_MODE_CATALOG.puzzleTypes) {
      labelLookup.set(item.type, item.displayName);
    }
    return Array.from(byType.entries()).map(([typeKey, entries]) => {
      const fallbackName =
        typeKey === 'crossword'
          ? 'Crosswords'
          : getGenreTheme(entries[0]!.page.kind).badge;
      const label =
        typeKey === 'crossword'
          ? 'Crosswords'
          : (labelLookup.get(typeKey) ?? fallbackName);
      return {
        typeKey,
        label,
        entries,
        playableTotal: sumGalleryPlayablePuzzles(entries, getPageBoardCount),
      };
    });
  }, [showGroupedByType, visibleEntries, getPageBoardCount]);

  const effectiveFallbackNotice =
    folioFallbackNotice ??
    (filterProducedEmpty
      ? `Showing all ${pages.length} pages — no puzzles in this issue match that filter.`
      : null);

  // Compact 5-card zero-scroll layout applies when showing 5 cards with Custom Picker closed in All mode
  const isCompactFive =
    !unsolvedOnly &&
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

  const volumePlayableTotal = useMemo(
    () => sumGalleryPlayablePuzzles(currentVolEntries, getPageBoardCount),
    [currentVolEntries, getPageBoardCount],
  );
  const visiblePlayableTotal = useMemo(
    () => sumGalleryPlayablePuzzles(visibleEntries, getPageBoardCount),
    [visibleEntries, getPageBoardCount],
  );
  const allIssuesPlayableTotal = useMemo(
    () => sumGalleryPlayablePuzzles(effectiveAllEntries, getPageBoardCount),
    [effectiveAllEntries, getPageBoardCount],
  );

  // Clean 2-Second Plain-English Books of Puzzles Library across multi-volume anthology:
  // Permanently retires the old legacy single-volume gallery route whenever multiple volumes are live!
  const canUseGameFinder =
    hasMultipleVolumes &&
    Boolean(allVolumeEntries && allVolumeEntries.length > pages.length);
  const isByGameMode = canUseGameFinder;

  interface GameFinderGroup {
    kind: BookCatalogKey;
    meta: PlainEnglishGameMeta;
    entries: CrossVolumePageEntry[];
    primaryEntry: CrossVolumePageEntry;
    totalPlayable: number;
    totalSolvedBoards: number;
    solvedEditions: number;
    allEditionsSolved: boolean;
    countLabel: string;
    searchText: string;
  }

  const gameFinderGroups = useMemo<GameFinderGroup[]>(() => {
    if (!canUseGameFinder) return [];
    const byBookKey = new Map<BookCatalogKey, CrossVolumePageEntry[]>();
    for (const entry of effectiveAllEntries) {
      const key = getBookKeyForPage(entry.page);
      const list = byBookKey.get(key);
      if (list) list.push(entry);
      else byBookKey.set(key, [entry]);
    }
    const groups: GameFinderGroup[] = [];
    for (const [bookKey, entries] of byBookKey.entries()) {
      const meta = getPlainEnglishGameMeta(bookKey);
      const readSaved = (ed: CrossVolumePageEntry) =>
        ed.volumeId === currentVolId
          ? puzzles[ed.page.puzzleId]
          : loadBookSave(ed.volumeId).puzzles[ed.page.puzzleId];
      const pack = buildUnifiedGamePackItems(
        bookKey,
        entries,
        readSaved,
        null,
        0,
        getPageBoardCount,
      );
      const totalPlayable = pack.totalCount;
      const totalSolvedBoards = pack.solvedCount;
      let solvedEditions = 0;
      let firstUnsolved: CrossVolumePageEntry | null = null;
      for (const ed of entries) {
        const stamped = isPageStamped(readSaved(ed));
        if (stamped) solvedEditions += 1;
        else if (!firstUnsolved) firstUnsolved = ed;
      }
      const primaryEntry = firstUnsolved ?? entries[0]!;
      // Pass 51 [P0]: A Puzzle Book is ONLY complete when EVERY playable puzzle/scene in the book is solved!
      const allEditionsSolved = totalPlayable > 0 && totalSolvedBoards >= totalPlayable;
      const countLabel = meta.isIllustratedScene
        ? `${totalSolvedBoards} / ${totalPlayable} ${totalPlayable === 1 ? 'Scene' : 'Scenes'}`
        : `${totalSolvedBoards} / ${totalPlayable.toLocaleString()} Done`;

      groups.push({
        kind: bookKey,
        meta,
        entries,
        primaryEntry,
        totalPlayable,
        totalSolvedBoards,
        solvedEditions,
        allEditionsSolved,
        countLabel,
        searchText: getBookSearchText(bookKey),
      });
    }
    return groups.sort((a, b) => a.meta.order - b.meta.order || a.meta.name.localeCompare(b.meta.name));
  }, [canUseGameFinder, currentVolId, effectiveAllEntries, getPageBoardCount, puzzles, bridgeTick]);

  const totalSolvedBoardsAcrossAnthology = useMemo(
    () => gameFinderGroups.reduce((acc, g) => acc + g.totalSolvedBoards, 0),
    [gameFinderGroups],
  );

  const selectedBookEntries = useMemo(() => {
    if (!selectedBookKind) return [];
    return effectiveAllEntries.filter((e) => getBookKeyForPage(e.page) === selectedBookKind);
  }, [effectiveAllEntries, selectedBookKind]);

  const gameCategoryCounts = useMemo(() => {
    let originals = 0;
    let word = 0;
    let logic = 0;
    let visual = 0;
    for (const g of gameFinderGroups) {
      if (g.meta.isOriginal) originals += 1;
      if (g.meta.category === 'word') word += 1;
      else if (g.meta.category === 'logic') logic += 1;
      else visual += 1;
    }
    return { all: gameFinderGroups.length, originals, word, logic, visual };
  }, [gameFinderGroups]);

  const normalizedSearch = searchQuery.trim().toLowerCase();
  const visibleGameGroups = useMemo(() => {
    const byCat =
      simpleCategory === 'all'
        ? gameFinderGroups
        : simpleCategory === 'originals'
          ? gameFinderGroups.filter((g) => Boolean(g.meta.isOriginal))
          : gameFinderGroups.filter((g) => g.meta.category === simpleCategory);
    if (!normalizedSearch) return byCat;
    return byCat.filter((g) => g.searchText.includes(normalizedSearch));
  }, [gameFinderGroups, simpleCategory, normalizedSearch]);

  const originalSpotlightGroups = useMemo(
    () => visibleGameGroups.filter((g) => Boolean(g.meta.isOriginal)),
    [visibleGameGroups],
  );
  const classicVisibleGroups = useMemo(
    () => visibleGameGroups.filter((g) => !g.meta.isOriginal),
    [visibleGameGroups],
  );
  const showOriginalsSpotlight =
    simpleCategory === 'all' &&
    normalizedSearch.length === 0 &&
    originalSpotlightGroups.length > 0;

  const byGameNextUnsolved = useMemo(() => {
    if (activeFilter.mode !== 'all') {
      return visibleEntries.find((e) => !isPageStamped(getSavedForEntry(e))) ?? null;
    }
    const unplayed = visibleGameGroups.find((g) => g.solvedEditions < g.entries.length);
    if (unplayed) return unplayed.primaryEntry;
    if (effectiveAllEntries.length <= 4) {
      return null;
    }
    return visibleGameGroups.find((g) => !g.allEditionsSolved)?.primaryEntry ?? null;
  }, [activeFilter.mode, visibleEntries, visibleGameGroups, effectiveAllEntries.length, getSavedForEntry]);

  // Clean 1-line "What's inside this edition" family breakdown (Word · Logic · Art & Seek)
  const editionFamilyParts = useMemo(() => {
    let wordCount = 0;
    let logicCount = 0;
    let artCount = 0;
    for (const p of pages) {
      const mood = getMoodForPuzzleKind(p.kind);
      if (mood === 'ink-and-wit') wordCount += 1;
      else if (mood === 'clockwork-logic') logicCount += 1;
      else artCount += 1;
    }
    const parts: string[] = [];
    if (wordCount > 0) parts.push(`${wordCount} Word`);
    if (logicCount > 0) parts.push(`${logicCount} Logic`);
    if (artCount > 0) parts.push(`${artCount} Art & Seek`);
    return parts.join(' · ');
  }, [pages]);

  const quickFilterPool = hasMultipleVolumes ? effectiveAllEntries : currentVolEntries;
  const unsolvedQuickCount = useMemo(
    () =>
      (activeFilter.mode === 'all' ? quickFilterPool : baseVisibleEntries).filter(
        (e) => !isPageStamped(getSavedForEntry(e)),
      ).length,
    [activeFilter.mode, quickFilterPool, baseVisibleEntries, getSavedForEntry],
  );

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
      data-testid="toc-sheet"
      data-browse-mode={isByGameMode ? 'by-game' : 'by-book'}
      data-compact-issue={!isByGameMode && isCompactFive ? 'true' : 'false'}
      data-multi-page={isByGameMode ? 'true' : isHorizontalShelf ? 'true' : 'false'}
      data-custom-open={!isByGameMode && customDrawerOpen ? 'true' : 'false'}
      aria-label="Issue Puzzle Gallery"
    >
      <div className="fb-hub-spine" aria-hidden="true" />

      <div className="fb-hub-body">
        <header className="fb-toc-topbar">
          <button
            type="button"
            data-testid="toc-back-cover-btn"
            className="fb-btn fb-hub-nav-btn"
            onClick={onBackToCover}
          >
            <span aria-hidden="true">←</span>
            <span>Cover</span>
          </button>

          <div className="fb-hub-landscape-title">
            <span className="fb-hub-landscape-kicker fb-tabular">
              {isByGameMode
                ? 'Puzzle Books'
                : isArcade
                  ? isArcade2
                    ? 'Arcade II'
                    : 'Arcade'
                  : `Issue ${issuePadded}`}
            </span>
            <span className="fb-hub-landscape-tally fb-tabular">
              {isByGameMode ? (
                <>
                  {gameFinderGroups.length} Books ·{' '}
                  {totalSolvedBoardsAcrossAnthology}/{allIssuesPlayableTotal.toLocaleString()} Done
                </>
              ) : (
                <>
                  {solvedCount}/{pages.length} Stamped
                  {volumePlayableTotal > pages.length && (
                    <span data-testid="toc-landscape-playable-total">
                      {' '}
                      · {volumePlayableTotal.toLocaleString()} Puzzles
                    </span>
                  )}
                </>
              )}
            </span>
            <button
              type="button"
              data-testid="toc-next-unsolved-landscape-btn"
              className="fb-btn fb-toc-next-unsolved-btn fb-toc-next-unsolved-btn--landscape fb-tabular"
              disabled={isByGameMode ? !byGameNextUnsolved : !nextUnsolvedEntry}
              data-complete={
                isByGameMode ? (!byGameNextUnsolved ? 'true' : 'false') : allVisibleSolved ? 'true' : 'false'
              }
              data-next-volume={
                isByGameMode ? byGameNextUnsolved?.volumeId : nextUnsolvedEntry?.volumeId
              }
              data-next-puzzle={
                isByGameMode ? byGameNextUnsolved?.page.puzzleId : nextUnsolvedEntry?.page.puzzleId
              }
              aria-label={
                isByGameMode
                  ? byGameNextUnsolved
                    ? `Jump to next unsolved puzzle: ${byGameNextUnsolved.page.shortTitle}`
                    : 'All puzzles completed'
                  : nextUnsolvedAriaLabel
              }
              onClick={() => {
                if (isByGameMode) {
                  if (!byGameNextUnsolved) return;
                  if (activeFilter.mode === 'custom' && onLaunchFolio) {
                    onLaunchFolio(byGameNextUnsolved.page, byGameNextUnsolved.volumeId);
                  } else {
                    onSelectPage(byGameNextUnsolved.page, byGameNextUnsolved.volumeId);
                  }
                } else {
                  handleJumpNextUnsolved();
                }
              }}
            >
              {isByGameMode
                ? byGameNextUnsolved
                  ? 'Next Unsolved ▸'
                  : '✦ All Done'
                : allVisibleSolved
                  ? '✦ All Stamped'
                  : 'Next Unsolved ▸'}
            </button>
          </div>

          <div className="fb-toc-topbar-actions">
            <button
              type="button"
              data-testid="toc-keepsake-btn"
              className="fb-btn fb-colophon-link fb-tabular"
              aria-label={
                trophySnapshot
                  ? `Open Trophy Cabinet (${trophySnapshot.counts.earned} of ${trophySnapshot.counts.total} trophies earned)`
                  : 'Open Trophies and Keepsake'
              }
              onClick={onOpenKeepsake}
            >
              {trophySnapshot
                ? `Trophies ${trophySnapshot.counts.earned}/${trophySnapshot.counts.total}`
                : isByGameMode
                  ? 'Trophies'
                  : 'Keepsake'}
            </button>
            <button
              type="button"
              data-testid="toc-comfort-btn"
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

        <div
          ref={scrollCanvasRef}
          className="fb-toc-scroll-canvas"
          data-scrollable="true"
        >
        {isByGameMode ? (
          selectedBookKind && selectedBookEntries.length > 0 ? (
            <GamePackShelf
              kind={selectedBookKind}
              entries={selectedBookEntries}
              getSavedForEntry={getSavedForEntry}
              puzzleCache={puzzleCache}
              currentVolId={currentVolId}
              variant="inline"
              backLabel="← All Books"
              onBack={() => setSelectedBookKind(null)}
              onSelectBoard={(item) => {
                if (onSelectPackBoard) {
                  onSelectPackBoard(item);
                } else {
                  onSelectPage(item.page, item.volumeId);
                }
              }}
              onPlayClick={onPlayClick}
              getPageBoardCount={getPageBoardCount}
            />
          ) : (
          <div className="fb-by-game-view" data-testid="toc-by-game-view">
            {/* Ultra-Compact Single-Line Books of Puzzles Summary + Next Unsolved */}
            <div className="fb-game-finder-subbar">
              <div className="fb-game-finder-summary fb-tabular">
                <strong className="fb-game-finder-headline">Puzzle Books</strong>
                <span className="fb-game-finder-counts" data-testid="toc-library-scale-summary">
                  {gameFinderGroups.length} Books · {allIssuesPlayableTotal.toLocaleString()} Puzzles · {totalSolvedBoardsAcrossAnthology} Done
                </span>
              </div>
              <button
                type="button"
                data-testid="toc-next-unsolved-btn"
                className="fb-btn fb-toc-next-unsolved-btn fb-tabular"
                disabled={!byGameNextUnsolved}
                data-complete={!byGameNextUnsolved ? 'true' : 'false'}
                data-next-volume={byGameNextUnsolved?.volumeId}
                data-next-puzzle={byGameNextUnsolved?.page.puzzleId}
                onClick={() => {
                  if (!byGameNextUnsolved) return;
                  if (activeFilter.mode === 'custom' && onLaunchFolio) {
                    onLaunchFolio(byGameNextUnsolved.page, byGameNextUnsolved.volumeId);
                  } else {
                    onSelectPage(byGameNextUnsolved.page, byGameNextUnsolved.volumeId);
                  }
                }}
              >
                {byGameNextUnsolved ? 'Next Unsolved ▸' : '✦ All Done'}
              </button>
            </div>

            {/* Fast Archival Gallery Search Bar (strictly on Gallery — NEVER inside active puzzle play!) */}
            <div className="fb-gallery-search-row" data-testid="toc-gallery-search-bar">
              <svg
                className="fb-gallery-search-icon"
                width="17"
                height="17"
                viewBox="0 0 18 18"
                aria-hidden="true"
              >
                <circle cx="8" cy="8" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
                <path d="M12.2 12.2L16 16" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
              <input
                type="search"
                data-gallery-search="true"
                data-testid="toc-gallery-search-input"
                className="fb-gallery-search-input"
                value={searchQuery}
                placeholder={`Search ${gameFinderGroups.length} puzzle books…`}
                aria-label={`Search ${gameFinderGroups.length} puzzle books`}
                autoComplete="off"
                spellCheck={false}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              {searchQuery.length > 0 && (
                <button
                  type="button"
                  data-testid="toc-gallery-search-clear"
                  className="fb-btn fb-gallery-search-clear"
                  aria-label="Clear book search"
                  onClick={() => {
                    onPlayClick?.();
                    setSearchQuery('');
                  }}
                >
                  ×
                </button>
              )}
            </div>

            {/* Calm Single-Row 5-Category Filter Strip (All · ★ Only Here / Originals · Word · Logic · Visual — fits 1 row even at 360px!) */}
            <div
              className="fb-game-category-bar"
              data-testid="toc-game-category-bar"
              data-has-originals={gameCategoryCounts.originals > 0 ? 'true' : 'false'}
              role="tablist"
              aria-label="Filter puzzle books by category"
            >
              {(
                [
                  { id: 'all' as const, label: 'All', tightLabel: 'All', count: gameCategoryCounts.all },
                  ...(gameCategoryCounts.originals > 0
                    ? [
                        {
                          id: 'originals' as const,
                          label: '★ Only Here',
                          tightLabel: ORIGINAL_SPOTLIGHT_COPY.filterPillLabel,
                          count: gameCategoryCounts.originals,
                        },
                      ]
                    : []),
                  { id: 'word' as const, label: 'Word', tightLabel: 'Word', count: gameCategoryCounts.word },
                  { id: 'logic' as const, label: 'Logic', tightLabel: 'Logic', count: gameCategoryCounts.logic },
                  { id: 'visual' as const, label: 'Visual', tightLabel: 'Visual', count: gameCategoryCounts.visual },
                ]
              ).map((cat) => {
                const isSelected = simpleCategory === cat.id;
                const isOriginalsTab = cat.id === 'originals';
                return (
                  <button
                    key={cat.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    aria-label={isOriginalsTab ? `Only Here Originals (${cat.count})` : `${cat.label} (${cat.count})`}
                    data-testid={`toc-cat-${cat.id}`}
                    data-active={isSelected ? 'true' : 'false'}
                    className="fb-btn fb-game-cat-tab fb-tabular"
                    onClick={() => {
                      onPlayClick?.();
                      setSimpleCategory(cat.id);
                    }}
                  >
                    {isOriginalsTab ? (
                      <>
                        <span className="fb-cat-label-full">{cat.label}</span>
                        <span className="fb-cat-label-tight" aria-hidden="true">
                          {cat.tightLabel}
                        </span>
                      </>
                    ) : (
                      <span>{cat.label}</span>
                    )}
                    <span className="fb-hub-filter-count">({cat.count})</span>
                  </button>
                );
              })}
            </div>

            {/* 44 Clean Plain-English Puzzle Books (★ Only Here Featured Originals Spotlight + 36 Classic Books) */}
            <div className="fb-hub-shelf-wrap fb-game-finder-shelf-wrap">
              {visibleGameGroups.length === 0 ? (
                <div className="fb-pack-empty" data-testid="toc-search-empty">
                  <p className="fb-pack-empty-text">
                    No puzzle books match &ldquo;{searchQuery.trim()}&rdquo;.
                  </p>
                  <button
                    type="button"
                    className="fb-btn fb-hub-empty-reset-btn"
                    onClick={() => {
                      onPlayClick?.();
                      setSearchQuery('');
                      setSimpleCategory('all');
                    }}
                  >
                    Show All ({gameFinderGroups.length})
                  </button>
                </div>
              ) : (() => {
                const renderBookCard = (group: GameFinderGroup, idx: number) => {
                  const engineKind = getPuzzleKindForBookKey(group.kind);
                  const theme = getGenreTheme(engineKind);
                  const highestTrophyTier: TrophyTierOrNone =
                    trophySnapshot && group.totalSolvedBoards > 0
                      ? getHighestTrophyTierForKind(group.kind, trophySnapshot)
                      : 'none';
                  const isOrig = Boolean(group.meta.isOriginal);
                  return (
                    <li key={group.kind} className="fb-hub-grid-item fb-game-grid-item">
                      <article
                        className="fb-game-finder-card"
                        data-testid="toc-game-card"
                        data-puzzle-kind={group.kind}
                        data-category={group.meta.category}
                        data-original={isOrig ? 'true' : 'false'}
                        data-solved={group.allEditionsSolved ? 'true' : 'false'}
                        style={{ '--genre-primary': theme.primary } as React.CSSProperties}
                      >
                        <button
                          type="button"
                          className="fb-btn fb-hub-card fb-game-card-play"
                          data-volume-id={group.primaryEntry.volumeId}
                          data-puzzle-kind={group.kind}
                          data-original={isOrig ? 'true' : 'false'}
                          data-solved={group.allEditionsSolved ? 'true' : 'false'}
                          onClick={() => {
                            onPlayClick?.();
                            setSelectedBookKind(group.kind);
                            if (scrollCanvasRef.current && typeof scrollCanvasRef.current.scrollTo === 'function') {
                              scrollCanvasRef.current.scrollTo({ top: 0 });
                            }
                          }}
                        >
                          <div className="fb-hub-card-visual">
                            <PuzzleStagePreview
                              page={group.primaryEntry.page}
                              accentHex={theme.primary}
                              eager={isOrig || idx < 16}
                              cachedPuzzleData={
                                group.primaryEntry.volumeId === currentVolId
                                  ? puzzleCache?.[group.primaryEntry.page.puzzleId]
                                  : undefined
                              }
                            />
                            <span className="fb-hub-page-num fb-tabular">
                              {group.meta.isIllustratedScene
                                ? `${group.totalPlayable} ${group.totalPlayable === 1 ? 'scene' : 'scenes'}`
                                : `${group.totalPlayable} puzzles`}
                            </span>
                            {group.allEditionsSolved && (
                              <span
                                className="fb-hub-solved-seal"
                                aria-label="Book complete"
                              >
                                ✓
                              </span>
                            )}
                          </div>

                          <div className="fb-hub-card-copy fb-game-card-copy">
                            <div className="fb-game-card-kicker-row">
                              {isOrig ? (
                                <span className="fb-original-stamp">
                                  ★ {ORIGINAL_SPOTLIGHT_COPY.badgeLabel}
                                </span>
                              ) : (
                                <span
                                  className="fb-toc-genre-tag"
                                  style={{ color: theme.primary }}
                                >
                                  {group.meta.category.toUpperCase()}
                                </span>
                              )}
                              {highestTrophyTier !== 'none' && (
                                <TrophyTierPip
                                  tier={highestTrophyTier}
                                  size={16}
                                  testId={`toc-trophy-pip-${group.kind}`}
                                />
                              )}
                            </div>
                            <span className="fb-game-card-name">{group.meta.name}</span>
                            <span className="fb-game-card-hook">{group.meta.oneLineHook}</span>
                            <div className="fb-hub-card-meta">
                              <span
                                className="fb-game-card-count fb-tabular"
                                data-testid="toc-card-board-count"
                                data-board-total={group.totalPlayable}
                                data-has-progress={group.totalSolvedBoards > 0 ? 'true' : 'false'}
                              >
                                {group.countLabel}
                              </span>
                              <span className="fb-hub-status-play">Open ▸</span>
                            </div>
                          </div>
                        </button>
                      </article>
                    </li>
                  );
                };

                if (showOriginalsSpotlight && viewportMode === 'landscape') {
                  return (
                    <ol
                      ref={shelfRef}
                      className="fb-toc-list fb-hub-grid fb-game-finder-grid"
                      data-testid="toc-game-finder-grid"
                    >
                      {originalSpotlightGroups.map((group, idx) => renderBookCard(group, idx))}
                      <li
                        key="originals-landscape-divider"
                        className="fb-originals-landscape-divider"
                        data-testid="toc-originals-landscape-divider"
                        aria-hidden="true"
                      >
                        ★ ONLY HERE · CLASSICS
                      </li>
                      {classicVisibleGroups.map((group, idx) =>
                        renderBookCard(group, originalSpotlightGroups.length + idx),
                      )}
                    </ol>
                  );
                }

                if (showOriginalsSpotlight) {
                  return (
                    <>
                      <section
                        className="fb-originals-spotlight"
                        data-testid="toc-originals-spotlight"
                        aria-label={ORIGINAL_SPOTLIGHT_COPY.shelfTitlePlain}
                      >
                        <div className="fb-originals-head">
                          <h3 className="fb-originals-title">
                            <span className="fb-originals-star" aria-hidden="true">★</span>
                            {ORIGINAL_SPOTLIGHT_COPY.shelfTitlePlain}
                          </h3>
                          <p className="fb-originals-subtitle">
                            {ORIGINAL_SPOTLIGHT_COPY.subtitle}
                          </p>
                        </div>
                        <ol
                          className="fb-originals-grid"
                          data-testid="toc-originals-grid"
                          data-layout={originalSpotlightGroups.length >= 5 ? 'carousel' : 'grid'}
                        >
                          {originalSpotlightGroups.map((group, idx) => renderBookCard(group, idx))}
                        </ol>
                      </section>

                      {classicVisibleGroups.length > 0 && (
                        <>
                          <div className="fb-classics-divider" data-testid="toc-classics-divider">
                            <span className="fb-classics-divider-title">Classic Puzzle Books</span>
                            <span className="fb-classics-divider-count fb-tabular">
                              {classicVisibleGroups.length} Books
                            </span>
                          </div>
                          <ol
                            ref={shelfRef}
                            className="fb-toc-list fb-hub-grid fb-game-finder-grid"
                            data-testid="toc-game-finder-grid"
                          >
                            {classicVisibleGroups.map((group, idx) =>
                              renderBookCard(group, originalSpotlightGroups.length + idx),
                            )}
                          </ol>
                        </>
                      )}
                    </>
                  );
                }

                return (
                  <ol
                    ref={shelfRef}
                    className="fb-toc-list fb-hub-grid fb-game-finder-grid"
                    data-testid="toc-game-finder-grid"
                  >
                    {visibleGameGroups.map((group, idx) => renderBookCard(group, idx))}
                  </ol>
                );
              })()}
            </div>

            <footer className="fb-toc-footer" data-testid="toc-gallery-footer">
              <span className="fb-toc-edition">
                <span className="fb-toc-edition-full">
                  THE GRAND MINIATURE · {gameFinderGroups.length} PUZZLE BOOKS
                </span>
                <span className="fb-toc-edition-compact" aria-hidden="true">
                  THE GRAND MINIATURE · {gameFinderGroups.length} BOOKS
                </span>
              </span>
              <UpdateCheckControl onPlayClick={onPlayClick} />
            </footer>
          </div>
          )
        ) : (
        <div className="fb-by-book-view" data-testid="toc-by-book-view">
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
                      ? ' · Arcade Edition II · Nine Classic Logic & Word Presses · 420 Boards'
                      : ' · Arcade Edition · Five Clockwork Classics · 304 Boards'
                    : ` · Issue No. ${issuePadded} · ${manifest.subtitle}`}
              </span>
            </div>
            {(editionFamilyParts || volumePlayableTotal > pages.length) && (
              <p
                className="fb-toc-edition-breakdown fb-tabular"
                data-testid="toc-edition-breakdown"
              >
                {editionFamilyParts}
                {volumePlayableTotal > pages.length && (
                  <span
                    className="fb-toc-playable-total fb-tabular"
                    data-testid="toc-volume-playable-total"
                  >
                    {editionFamilyParts ? ' · ' : ''}
                    {volumePlayableTotal.toLocaleString()} Puzzles
                  </span>
                )}
              </p>
            )}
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

        {/* Multi-Volume Anthology Switcher Strip in Gallery (supports 2..12 volumes; Two-Tier Issues + Arcades at 7+!) */}
        {showVolumeSwitcher && publishedVolumes && onSelectVolume && (() => {
          const renderTocVolumeTab = (vol: LibraryVolumeRef) => {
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
            const stage = tabThumbStage[vol.volumeId] ?? 0;
            const preferredThumb = resolveVolumeThumbUrl(vol);
            const activeTabImgPath =
              stage === 0
                ? preferredThumb
                : stage === 1 && vol.coverArtUrl && vol.coverArtUrl !== preferredThumb
                  ? vol.coverArtUrl
                  : null;
            return (
              <button
                key={`toc-vol-${vol.volumeId}`}
                type="button"
                className="fb-btn fb-volume-tab fb-tabular"
                tabIndex={isActive ? 0 : -1}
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
                onKeyDown={handleVolumeTabKeyDown}
                onClick={() => onSelectVolume(vol.volumeId)}
              >
                <span
                  className="fb-volume-tab-thumb"
                  style={{ backgroundColor: vol.accentHex ?? '#1B6B6E' }}
                  aria-hidden="true"
                >
                  {activeTabImgPath ? (
                    <img
                      src={resolveAssetUrl(activeTabImgPath)}
                      alt=""
                      width={18}
                      height={24}
                      decoding="async"
                      className="fb-volume-tab-thumb-img"
                      onError={() =>
                        setTabThumbStage((prev) => ({
                          ...prev,
                          [vol.volumeId]: (prev[vol.volumeId] ?? 0) + 1,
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
          };

          return (
            <div
              className="fb-volume-switcher-shell"
              data-scrollable={volCount >= 4 ? 'true' : 'false'}
              data-two-row-shelf={isTwoRowShelf ? 'true' : 'false'}
              data-shelf-tier={isTwoTierShelf ? 'two-tier' : 'flat'}
            >
              <nav
                ref={volNavRef}
                className="fb-toc-volume-switcher"
                data-vol-count={volCount}
                data-two-row-shelf={isTwoRowShelf ? 'true' : 'false'}
                data-shelf-tier={isTwoTierShelf ? 'two-tier' : 'flat'}
                data-overflow-shelf={volCount >= 4 ? 'true' : 'false'}
                aria-label="Switch Anthology Volume"
              >
                {isTwoTierShelf ? (
                  <>
                    <div
                      className="fb-volume-tier-issues-wrap"
                      data-issue-count={numberedIssueVolumes.length}
                      data-can-scroll-left={issuesRailScroll.left ? 'true' : 'false'}
                      data-can-scroll-right={issuesRailScroll.right ? 'true' : 'false'}
                    >
                      <div
                        ref={issuesRailRef}
                        className="fb-volume-tier-issues"
                        data-issue-count={numberedIssueVolumes.length}
                        onWheel={handleIssuesRailWheel}
                      >
                        {numberedIssueVolumes.map(renderTocVolumeTab)}
                      </div>
                    </div>
                    <span className="fb-volume-group-rule" aria-hidden="true" />
                    <div
                      className="fb-volume-tier-arcades"
                      data-arcade-count={arcadeVolumes.length}
                    >
                      {arcadeVolumes.map(renderTocVolumeTab)}
                    </div>
                  </>
                ) : (
                  publishedVolumes.map(renderTocVolumeTab)
                )}
              </nav>
            </div>
          );
        })()}

        {/* Frameless Antique-Brass Hairline Quick-Filter Bar (All edition + Cross-Edition Words/Logic/Visual/Studio/Unsolved + Pick!) */}
        {showFilterBar && (
          <div
            className="fb-hub-filter-bar"
            data-testid="toc-quick-filter-bar"
            role="tablist"
            aria-label="Filter puzzles by category"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeFilter.mode === 'all' && !unsolvedOnly}
              className="fb-btn fb-hub-filter-tab"
              data-active={activeFilter.mode === 'all' && !unsolvedOnly ? 'true' : 'false'}
              style={{ '--tab-accent': '#1C1B19' } as React.CSSProperties}
              onClick={() => handleSelectMode('all')}
            >
              <span>All</span>
              <span className="fb-hub-filter-count fb-tabular">({pages.length})</span>
            </button>

            {GAME_MODE_CATALOG.moods.map((mood) => {
              const moodCount = quickFilterPool.filter((entry) =>
                pageMatchesFolioFilter(entry.page, {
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
                  aria-label={`${mood.title} (${moodCount})`}
                  title={mood.title}
                  className="fb-btn fb-hub-filter-tab"
                  data-active={isSelected ? 'true' : 'false'}
                  data-mood={mood.id}
                  style={{ '--tab-accent': mood.accentHex } as React.CSSProperties}
                  onClick={() => handleSelectMode(mood.id)}
                >
                  <span>{getMoodShortTabLabel(mood)}</span>
                  <span className="fb-hub-filter-count fb-tabular">({moodCount})</span>
                </button>
              );
            })}

            <button
              type="button"
              data-testid="toc-filter-unsolved-btn"
              aria-pressed={unsolvedOnly}
              aria-label={`Show unsolved puzzles only (${unsolvedQuickCount})`}
              className="fb-btn fb-hub-filter-tab fb-hub-filter-tab--unsolved"
              data-active={unsolvedOnly ? 'true' : 'false'}
              style={{ '--tab-accent': '#C23B2B' } as React.CSSProperties}
              onClick={() => {
                onPlayClick?.();
                setUnsolvedOnly((prev) => {
                  const next = !prev;
                  if (next && hasMultipleVolumes && activeFilter.mode === 'all') {
                    setUnsolvedScope('all-volumes');
                  }
                  return next;
                });
              }}
            >
              <span>Unsolved</span>
              <span className="fb-hub-filter-count fb-tabular">({unsolvedQuickCount})</span>
            </button>

            <button
              ref={customPickTabRef}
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
                {allIssuesPlayableTotal > effectiveAllEntries.length && (
                  <span
                    className="fb-folio-playable-total fb-tabular"
                    data-testid="toc-folio-playable-total"
                  >
                    {customScope === 'all-volumes' && hasMultipleVolumes
                      ? `${effectiveAllEntries.length} Folios · ${allIssuesPlayableTotal.toLocaleString()} Playable Puzzles`
                      : `${visibleEntries.length} Folios · ${visiblePlayableTotal.toLocaleString()} Playable Puzzles`}
                  </span>
                )}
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

        {/* Lightweight 1-Tap Scope Bar (All Editions vs This Edition Only) + Play My Folio Launch Strip */}
        {showFilterBar &&
          !customDrawerOpen &&
          !filterProducedEmpty &&
          (Boolean(activeFolioTitle && folioStartEntry) ||
            (hasMultipleVolumes && (activeFilter.mode !== 'all' || unsolvedOnly))) && (
            <div
              className="fb-folio-session-bar"
              role="region"
              aria-label="Active Gallery Filter"
            >
              <span className="fb-folio-session-meta fb-tabular">
                <span className="fb-folio-session-ornament" aria-hidden="true">✦</span>
                <span className="fb-folio-session-name">
                  {activeFolioTitle ?? (unsolvedOnly ? 'Unsolved Puzzles' : 'Filtered Gallery')}
                </span>
                <span className="fb-folio-session-tally">
                  · {visibleEntries.length} {visibleEntries.length === 1 ? 'folio' : 'folios'}
                  {visiblePlayableTotal > visibleEntries.length
                    ? ` · ${visiblePlayableTotal.toLocaleString()} puzzles`
                    : ''}
                </span>
              </span>
              <div className="fb-folio-session-controls">
                {hasMultipleVolumes &&
                  activeFilter.mode !== 'custom' &&
                  (activeFilter.mode !== 'all' || unsolvedOnly) && (
                    <div
                      className="fb-toc-scope-toggle"
                      role="group"
                      aria-label="Edition Filter Scope"
                    >
                      <button
                        type="button"
                        data-testid="toc-filter-scope-all"
                        aria-pressed={effectiveQuickScope === 'all-volumes'}
                        className="fb-btn fb-toc-scope-btn"
                        onClick={() => handleSetQuickScope('all-volumes')}
                      >
                        All Editions
                      </button>
                      <button
                        type="button"
                        data-testid="toc-filter-scope-current"
                        aria-pressed={effectiveQuickScope === 'current-volume'}
                        className="fb-btn fb-toc-scope-btn"
                        onClick={() => handleSetQuickScope('current-volume')}
                      >
                        This Edition Only
                      </button>
                    </div>
                  )}
                {activeFolioTitle && folioStartEntry && (
                  <button
                    type="button"
                    data-testid="play-my-folio-btn"
                    className="fb-btn fb-folio-play-btn fb-tabular"
                    aria-label={`Play ${activeFolioTitle} (${visibleEntries.length} ${visibleEntries.length === 1 ? 'puzzle' : 'puzzles'})`}
                    onClick={handleLaunchFolioSession}
                  >
                    Play My Folio ▸
                  </button>
                )}
              </div>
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
            {unsolvedOnly && visibleEntries.length === 0 && (
              <li className="fb-hub-empty-unsolved" role="status">
                <span>✦ Every puzzle in this view is already stamped!</span>
                <button
                  type="button"
                  className="fb-btn fb-hub-empty-reset-btn"
                  onClick={() => {
                    onPlayClick?.();
                    setUnsolvedOnly(false);
                  }}
                >
                  Show All Puzzles
                </button>
              </li>
            )}

            {(() => {
              const showVolBadge = visibleSpansMultipleVolumes || showGroupedByType;
              const renderGalleryCard = (entry: CrossVolumePageEntry, idx: number) => {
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
                const isEntryArcade2 = entry.volumeId === 'arcade2';
                const isSpotlight =
                  idx === 0 &&
                  (isCompactFive || (isArcade && isEntryArcade && activeFilter.mode === 'all'));
                const menuHook =
                  findMenuSubtitle(page.puzzleId, page.pageNumber, entry.volumeId) ??
                  (page.subtitle && page.subtitle.trim().length > 0 ? page.subtitle.trim() : null);
                const cardBoardCount = formatGalleryCardBoardCount(
                  page,
                  entry.volumeId,
                  saved,
                  getPageBoardCount,
                );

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
                          eager={idx < 4}
                          cachedPuzzleData={
                            entry.volumeId === currentVolId ? puzzleCache?.[page.puzzleId] : undefined
                          }
                        />

                        <span className="fb-hub-page-num fb-tabular">
                          {showVolBadge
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
                            {getPlainEnglishGameName(page.kind).toUpperCase()}
                          </span>
                          {cardBoardCount && (
                            <span
                              className="fb-hub-card-board-count fb-tabular"
                              data-testid="toc-card-board-count"
                              data-board-total={cardBoardCount.total}
                              data-has-progress={cardBoardCount.hasProgress ? 'true' : 'false'}
                              aria-label={cardBoardCount.ariaLabel}
                            >
                              {cardBoardCount.label}
                            </span>
                          )}
                        </div>

                        <span className="fb-hub-card-title">{page.shortTitle}</span>

                        {menuHook && <span className="fb-hub-card-hook">{menuHook}</span>}

                        {isSpotlight && isEntryArcade && (
                          <span className="fb-hub-card-arcade-callout">
                            {isEntryArcade2
                              ? '✦ 420 Solver-Proven Boards · 9 Classics'
                              : '✦ 304 Solver-Proven Boards · 5 Classics'}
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
              };

              if (groupedVisibleSections) {
                let runningIdx = 0;
                return groupedVisibleSections.map((group) => (
                  <React.Fragment key={`type-group-${group.typeKey}`}>
                    <li
                      className="fb-toc-type-group-item"
                      role="presentation"
                    >
                      <div
                        className="fb-toc-type-group-header"
                        data-testid="toc-type-group-header"
                        data-group-type={group.typeKey}
                      >
                        <span className="fb-toc-type-group-title">{group.label}</span>
                        <span className="fb-toc-type-group-meta fb-tabular">
                          {group.entries.length === 1
                            ? '1 edition'
                            : `${group.entries.length} editions`}
                          {group.playableTotal > group.entries.length
                            ? ` · ${group.playableTotal.toLocaleString()} puzzles`
                            : ''}
                        </span>
                      </div>
                    </li>
                    {group.entries.map((entry) => renderGalleryCard(entry, runningIdx++))}
                  </React.Fragment>
                ));
              }

              return visibleEntries.map((entry, idx) => renderGalleryCard(entry, idx));
            })()}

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
                  : getIssueShelfEntry(pubVol.issueNumber);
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
                  ? 'Nine classic logic & word presses—420 solver-proven boards across Filigree, Golden Thread, Kakuro, Tents, Skyscrapers, Starlight, Tectonic, Hitori & Nurikabe.'
                  : isPubArcade
                    ? arcadeMeta
                      ? `${arcadeMeta.tagline} ${arcadeMeta.teaserNote}`
                      : pubVol.subtitle || pubVol.editionLabel
                    : matchedCopy
                      ? `${matchedCopy.tagline} ${matchedCopy.teaserNote}`
                      : pubVol.editionLabel;
                const coverUrl =
                  resolveVolumeThumbUrl(pubVol) ??
                  (matchedCopy ? getVerifiedShelfCoverUrl(matchedCopy.coverAssetSlug) : null);
                const coverSrcSet = resolveVolumeThumbSrcSet(pubVol);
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
                            srcSet={coverSrcSet}
                            alt=""
                            loading="lazy"
                            decoding="async"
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
              otherPublishedVolumes.length > 0 &&
              upcomingUnpublishedEditions.length > 0 && (() => {
                const leadUpcoming = upcomingUnpublishedEditions[0]!;
                const tailUpcoming = upcomingUnpublishedEditions.slice(1);
                return (
                  <li
                    key="shelf-upcoming-editions"
                    className="fb-hub-vol2-item"
                    data-testid="toc-upcoming-editions-card"
                    aria-label={`Forthcoming Anthology Edition: ${leadUpcoming.shortLabel} ${leadUpcoming.title}`}
                  >
                    <div
                      className="fb-hub-vol2-plate"
                      style={{ '--shelf-accent': leadUpcoming.accentHex } as React.CSSProperties}
                    >
                      <div
                        className="fb-hub-vol2-art"
                        style={{ backgroundColor: leadUpcoming.accentHex }}
                        aria-hidden="true"
                      >
                        <span
                          className="fb-vol2-cover-fallback"
                          style={{ color: leadUpcoming.textOnAccentHex }}
                        >
                          {getIssueRomanNumeral(leadUpcoming.issueNumber)}
                        </span>
                      </div>
                      <div className="fb-hub-vol2-copy">
                        <span
                          className="fb-vol2-issue-tag fb-tabular"
                          style={{ color: getLegibleParchmentInk(leadUpcoming.accentHex) }}
                        >
                          {leadUpcoming.editionStamp}
                        </span>
                        <span className="fb-hub-vol2-title">{leadUpcoming.title}</span>
                        <span className="fb-hub-vol2-desc">
                          {leadUpcoming.tagline} {leadUpcoming.teaserNote}
                        </span>
                        {tailUpcoming.length > 0 && (
                          <span className="fb-hub-vol3-footnote fb-tabular">
                            <strong>
                              Next ({getIssueRomanNumeral(tailUpcoming[0]!.issueNumber)}–
                              {getIssueRomanNumeral(
                                tailUpcoming[tailUpcoming.length - 1]!.issueNumber,
                              )}
                              ):
                            </strong>{' '}
                            {tailUpcoming.map((u) => u.title).join(' · ')}
                          </span>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })()}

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
                          loading="lazy"
                          decoding="async"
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
                        style={{ color: getLegibleParchmentInk(nextIssue.accentHex) }}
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
        )}
        </div>
      </div>
    </section>
  );
};
