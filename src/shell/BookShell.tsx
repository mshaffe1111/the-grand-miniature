/**
 * BookShell — Core 3-Viewport Editorial Puzzle Book Frame for THE GRAND MINIATURE.
 * Owns:
 *  - Viewport detection (portrait-tight / portrait / landscape / desktop) + --app-dvh sync
 *  - Manifest & puzzle JSON loading via resolveAssetUrl (subpath safe)
 *  - Cover -> Editorial TOC -> Puzzle Page navigation with 300ms GPU-composited Page Flip
 *  - Running Folio (44-48px Portrait), 52px Left Spine Rail (844x390 Landscape GX-11), PC Open Spread
 *  - Custom PaperKeyboard / PaperLogicPad / PencilTray + global desktop keyboard listener
 *  - Dog-Ear Bookmarks, versioned safe persistence, FoleyEngine unlock, and 3-Beat SOLVED! Ceremony
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import '../styles/book.css';
import { getSharedFoleyEngine } from '../audio/foleyEngine';
import { MarginNote } from '../components/MarginNote';
import { PaperKeyboard } from '../components/PaperKeyboard';
import { PaperLogicPad } from '../components/PaperLogicPad';
import { PencilTray } from '../components/PencilTray';
import type { AudioEngine, FoleyCueId, FoleyPlayOptions } from '../contracts/audio';
import {
  resolveAssetUrl,
  type ConnectionsData,
  type MiniCrosswordData,
  type MurdleData,
  type PuzzleCapabilities,
  type PuzzleEngineHandle,
  type PuzzleKind,
  type PuzzlePageProps,
  type PuzzleSolvedPayload,
  type RebusData,
  type SavedPuzzleEnvelope,
  type ShellKeyboardSpec,
  type ViewportMode,
  type VolumeManifest,
  type VolumePageRef,
  type WordSearchData,
} from '../contracts/puzzle';
import { CELEBRATION_TIMING } from '../contracts/tokens';
import { DEFAULT_BOOK_THEME, type BookThemeId } from './bookThemes';
import { CoverView } from './CoverView';
import {
  buildCrossVolumeEntries,
  filterCrossVolumeEntriesByFolio,
  getCuratedPlaylistById,
  type CrossVolumePageEntry,
} from './curatedPlaylists';
import {
  DEFAULT_FOLIO_FILTER,
  GAME_MODE_CATALOG,
  pageMatchesFolioFilter,
  type FolioFilterPreference,
} from './gameModeCatalog';
import { getGenreTheme } from './genreTheme';
import { getVolumeFieldNotesCopy } from './howToPlayGuides';
import { HowToPlaySheet } from './HowToPlaySheet';
import { KeepsakeDrawer, type MetaVaultSymbol } from './KeepsakeDrawer';
import { markBlenderToolUsed } from './keepsakeAwards';
import { createKeyboardChannel } from './keyboardChannel';
import {
  getPublishedVolumes,
  parseLibraryManifest,
  type LibraryManifest,
  type LibraryVolumeRef,
} from './libraryCatalog';
import { PreferencesSheet } from './PreferencesSheet';
import { registerProductionServiceWorker } from './registerSw';
import {
  CompletionRibbon,
  SolvedStampMark,
  type CelebrationPhase,
} from './SolvedStampOverlay';
import {
  DEFAULT_VOLUME_ID,
  getActiveVolumeId,
  isFramedFreeColorRecord,
  isPageStamped,
  loadBookSave,
  saveBookSave,
  setActiveVolumeId,
  type BookSaveState,
  type MotionPreference,
  type PageSaveRecord,
} from './storage';
import { TocSheet } from './TocSheet';
import { captureInitialBuildId } from './updateCheck';
import { findPageMarginalia, getVolumeMarginaliaAndVault } from './vaultContent';
import {
  getConnectionsReplayPool,
  getMiniCrosswordReplayPool,
  getMurdleReplayPool,
  getRebusReplayPool,
  getWordSearchReplayPool,
} from '../puzzles/shared/vol1ReplayBank';
import {
  getCachedWave5aModule,
  isCampaignPuzzleId,
  loadWave5aModule,
  useLazyReplayExtras,
} from '../puzzles/content/lazyReplayLoader';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type PuzzleComponent = React.ComponentType<PuzzlePageProps<any, any>>;
export type PuzzleRegistry = Partial<Record<PuzzleKind, PuzzleComponent>>;

export interface BookShellProps {
  /** Pre-supplied multi-volume library catalog (if omitted and libraryUrl is given, fetched automatically) */
  library?: LibraryManifest;
  /** Optional relative path to multi-volume library catalog JSON (e.g. './puzzles/library.json') */
  libraryUrl?: string;
  /** Optional pre-supplied per-volume manifests keyed by volumeId (instant multi-volume switching in tests/preloads) */
  volumeManifests?: Record<string, VolumeManifest>;
  /** Optional initial active volumeId override */
  initialVolumeId?: string;
  /** Pre-supplied volume manifest (if omitted, fetched from active volume manifestUrl) */
  manifest?: VolumeManifest;
  /** Relative path to volume manifest JSON (default './puzzles/vol1/manifest.json') */
  manifestUrl?: string;
  /** Registry mapping PuzzleKind -> React puzzle page component */
  registry: PuzzleRegistry;
  /** Optional preloaded puzzle payloads keyed by puzzleId */
  preloadedPuzzles?: Record<string, unknown>;
  /** Optional injected AudioEngine (defaults to shared buffer FoleyEngine) */
  audioEngine?: AudioEngine;
  /** Optional initial view override ('cover' | 'toc' | pageNumber) */
  initialView?: 'cover' | 'toc' | number;
  /** Optional modular print-medium visual theme ('classic-digest' | 'risograph-almanac' | 'collage-zine' | 'pop-comic' | 'field-atlas') */
  bookTheme?: BookThemeId;
  /** Optional per-page secret symbols powering the Back-Cover Meta-Puzzle Vault */
  metaSymbols?: Record<string, MetaVaultSymbol>;
}

type ShellView = 'cover' | 'toc' | 'page';
type FlipDirection = 'forward' | 'backward' | null;

interface ContextStripState {
  label: string;
  text: string;
  counter?: string;
}

const DEFAULT_MANIFEST_URL = './puzzles/vol1/manifest.json';

const DEFAULT_KEYBOARD_SPEC: ShellKeyboardSpec = { kind: 'none' };

const DEFAULT_CAPABILITIES: PuzzleCapabilities = {
  canUndo: false,
  canRedo: false,
  canHint: false,
  isZoomed: false,
};

/** Visual/art puzzle kinds where full vertical canvas height is sacred on mobile Admire Page */
const ART_VISUAL_KINDS = new Set<PuzzleKind>([
  'coloring',
  'dot-to-dot',
  'whats-wrong',
  'spot-the-difference',
  'hidden-pictures',
]);

const UNDO_CAPABLE_KINDS = new Set<PuzzleKind>([
  'mini-crossword',
  'classic-crossword',
  'dot-to-dot',
  'coloring',
  'spot-the-difference',
  'nonogram',
  'murdle',
  'sudoku',
  'queens',
  'cryptogram',
  'codeword',
  'word-ladder',
  'maze-zip',
  'clockwork-bridges',
  'gilded-calcudoku',
  'lantern-gallery',
  'cross-wordle',
  'clockwork-jumble',
  'brass-filigree',
  'golden-thread',
  'brass-kakuro',
  'lantern-tents',
  'clockwork-skyscrapers',
  'starlight-battle',
  'clockwork-tectonic',
  'brass-hitori',
  'brass-nurikabe',
]);

function computeViewportMode(width: number, height: number): ViewportMode {
  if (width >= 1024 && height >= 640) {
    return 'desktop';
  }
  if (width > height && height <= 540) {
    return 'landscape';
  }
  if (width <= 380 || height <= 700) {
    return 'portrait-tight';
  }
  return 'portrait';
}

function getViewportDimensions(): { width: number; height: number } {
  if (typeof window === 'undefined') {
    return { width: 390, height: 844 };
  }
  const docW =
    typeof document !== 'undefined' && document.documentElement?.clientWidth > 0
      ? document.documentElement.clientWidth
      : window.innerWidth;
  const docH =
    typeof document !== 'undefined' && document.documentElement?.clientHeight > 0
      ? document.documentElement.clientHeight
      : window.innerHeight;
  const width = Math.round(Math.min(window.innerWidth || docW, docW || window.innerWidth));
  const vv = window.visualViewport;
  // Use visualViewport height ONLY when it matches layout width (e.g., mobile Safari URL bar collapse)
  const useVvHeight =
    vv &&
    vv.scale === 1 &&
    vv.height > 0 &&
    vv.height < (window.innerHeight || docH) &&
    Math.abs(vv.width - width) <= 4;
  const height = Math.round(useVvHeight ? vv.height : window.innerHeight || docH);
  return { width, height };
}

function isLostPuzzleState(data: unknown): boolean {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return false;
  return (data as Record<string, unknown>).status === 'lost';
}

function isFreshReplayStart(
  prevEnv: SavedPuzzleEnvelope<unknown> | undefined,
  nextState: unknown,
  progressPercent: number,
  kind: PuzzleKind,
): boolean {
  if (!prevEnv?.solved) return false;
  const nextObj =
    nextState && typeof nextState === 'object' && !Array.isArray(nextState)
      ? (nextState as Record<string, unknown>)
      : null;

  // Coloring & dot-to-dot plates may stay at 0% numbered coverage in Free Color AFTER framing:
  // only treat as a fresh replay when the plate is explicitly unframed & blank (0% + no artwork).
  if (kind === 'coloring' || kind === 'dot-to-dot') {
    if (!nextObj || progressPercent > 0) return false;
    const nestedCs =
      nextObj.coloringState && typeof nextObj.coloringState === 'object'
        ? (nextObj.coloringState as Record<string, unknown>)
        : null;
    const isFramed =
      nextObj.freeFramed === true ||
      nestedCs?.freeFramed === true ||
      (typeof nextObj.artworkDataUrl === 'string' && nextObj.artworkDataUrl.startsWith('data:image/')) ||
      (typeof nestedCs?.artworkDataUrl === 'string' &&
        nestedCs.artworkDataUrl.startsWith('data:image/'));
    return !isFramed;
  }

  if (progressPercent <= 0) return true;
  if (progressPercent < 100) {
    // Pass 17 & 18 [P0-BLOCKER-MULTIBOARD-STALE-SOLVED]:
    // Across all 33 non-coloring puzzle kinds, an already-solved active board stays at 100%.
    // Any non-Undo state transition below 100% (Play Again, internal Reset, Queens #1/4 reset 0/6,
    // Codeword #2/3 at 18%, Zip #2/3 at 12%, Bridges #2/8 at 0%, Wordle Round 2 at 14%, or any
    // Sprint 4 multi-board switch) is an active unsolved round -> clear solved:false, preserve everSolved:true!
    return true;
  }
  return false;
}

export const BookShell: React.FC<BookShellProps> = ({
  library: propLibrary,
  libraryUrl,
  volumeManifests,
  initialVolumeId,
  manifest: propManifest,
  manifestUrl = DEFAULT_MANIFEST_URL,
  registry,
  preloadedPuzzles,
  audioEngine: injectedAudio,
  initialView = 'cover',
  bookTheme = DEFAULT_BOOK_THEME,
  metaSymbols,
}) => {
  // Multi-volume anthology catalog & active volume tracking (vol1 preserves legacy 'folded_back_save_v1')
  const [library, setLibrary] = useState<LibraryManifest | null>(() => propLibrary ?? null);
  const [activeVolumeId, setActiveVolumeIdState] = useState<string>(() => {
    if (initialVolumeId) return initialVolumeId;
    if (propManifest?.volumeId) return propManifest.volumeId;
    const publishedProp = getPublishedVolumes(propLibrary);
    const stored = getActiveVolumeId();
    if (stored && (publishedProp.length === 0 || publishedProp.some((v) => v.volumeId === stored))) {
      return stored;
    }
    return propLibrary?.defaultVolumeId ?? DEFAULT_VOLUME_ID;
  });
  const activeVolumeIdRef = useRef<string>(activeVolumeId);
  activeVolumeIdRef.current = activeVolumeId;

  // Persistent save state loaded safely per active volume (recovers cleanly from corrupt localStorage JSON)
  const [saveState, setSaveState] = useState<BookSaveState>(() =>
    loadBookSave(activeVolumeIdRef.current),
  );
  const saveStateRef = useRef<BookSaveState>(saveState);
  saveStateRef.current = saveState;

  const publishedVolumes = useMemo<LibraryVolumeRef[]>(
    () => getPublishedVolumes(library),
    [library],
  );

  useEffect(() => {
    if (propLibrary) {
      setLibrary(propLibrary);
      return;
    }
    if (!libraryUrl || propManifest) return;

    let cancelled = false;
    fetch(resolveAssetUrl(libraryUrl), { cache: 'default' })
      .then((res) => (res.ok ? res.json() : null))
      .then((raw: unknown) => {
        if (cancelled || !raw) return;
        const parsed = parseLibraryManifest(raw);
        if (!parsed) return;
        setLibrary(parsed);
        const pub = getPublishedVolumes(parsed);
        if (pub.length > 0 && !pub.some((v) => v.volumeId === activeVolumeIdRef.current)) {
          const fallbackId = parsed.defaultVolumeId;
          activeVolumeIdRef.current = fallbackId;
          setActiveVolumeIdState(fallbackId);
          setActiveVolumeId(fallbackId);
          const loaded = loadBookSave(fallbackId);
          saveStateRef.current = loaded;
          setSaveState(loaded);
        }
      })
      .catch(() => {
        // Silent graceful fallback to single-volume manifestUrl
      });

    return () => {
      cancelled = true;
    };
  }, [propLibrary, libraryUrl, propManifest]);

  const audio = useMemo<AudioEngine>(
    () => injectedAudio ?? getSharedFoleyEngine(),
    [injectedAudio],
  );

  // Sync initial mute & volume state into audio engine
  useEffect(() => {
    audio.setMuted(saveState.muted);
    if ('setMasterVolume' in audio && typeof (audio as { setMasterVolume?: unknown }).setMasterVolume === 'function') {
      (audio as { setMasterVolume: (v: number) => void }).setMasterVolume(saveState.volume);
    }
  }, [audio, saveState.muted, saveState.volume]);

  // Capture initial buildId once on mount & register production-only offline SW
  useEffect(() => {
    void captureInitialBuildId();
    void registerProductionServiceWorker();
  }, []);

  // Unlock audio cleanly on first trusted user gesture (iOS Safari requirement)
  useEffect(() => {
    const handleUnlock = () => {
      audio.unlock();
    };
    window.addEventListener('pointerdown', handleUnlock, { passive: true, once: true });
    window.addEventListener('keydown', handleUnlock, { passive: true, once: true });
    return () => {
      window.removeEventListener('pointerdown', handleUnlock);
      window.removeEventListener('keydown', handleUnlock);
    };
  }, [audio]);

  // Viewport mode + --app-dvh dynamic height tracking (always dvh / visualViewport)
  const [viewportMode, setViewportMode] = useState<ViewportMode>(() => {
    const { width, height } = getViewportDimensions();
    return computeViewportMode(width, height);
  });

  const lastDvhRef = useRef<string>('');
  useEffect(() => {
    const syncViewport = () => {
      const { width, height } = getViewportDimensions();
      const nextMode = computeViewportMode(width, height);
      setViewportMode((prev) => (prev === nextMode ? prev : nextMode));
      if (height > 0 && typeof document !== 'undefined') {
        const nextDvh = `${height}px`;
        if (lastDvhRef.current !== nextDvh) {
          lastDvhRef.current = nextDvh;
          document.documentElement.style.setProperty('--app-dvh', nextDvh);
        }
      }
    };

    syncViewport();
    window.addEventListener('resize', syncViewport);
    window.addEventListener('orientationchange', syncViewport);
    window.visualViewport?.addEventListener('resize', syncViewport);

    const mqDesktop =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(min-width: 1024px) and (min-height: 640px)')
        : null;
    const mqLandscape =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(orientation: landscape)')
        : null;
    mqDesktop?.addEventListener?.('change', syncViewport);
    mqLandscape?.addEventListener?.('change', syncViewport);

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && typeof document !== 'undefined') {
      ro = new ResizeObserver(syncViewport);
      ro.observe(document.documentElement);
    }

    return () => {
      window.removeEventListener('resize', syncViewport);
      window.removeEventListener('orientationchange', syncViewport);
      window.visualViewport?.removeEventListener('resize', syncViewport);
      mqDesktop?.removeEventListener?.('change', syncViewport);
      mqLandscape?.removeEventListener?.('change', syncViewport);
      ro?.disconnect();
    };
  }, []);

  // Optional cotton-rag paper texture upgrade via absolute URL (Pass 18 [P0-BLOCKER-GHPAGES-404]:
  // CSS custom properties resolve relative to dist/assets/index-*.css, so always resolve to absolute href!)
  useEffect(() => {
    if (typeof window === 'undefined' || typeof Image === 'undefined') return;
    let cancelled = false;
    const rawUrl = resolveAssetUrl('./assets/textures/paper-grain.png');
    let url = rawUrl;
    try {
      url = new URL(rawUrl, window.location.href).href;
    } catch {
      url = rawUrl;
    }
    const probe = new Image();
    probe.onload = () => {
      if (!cancelled) {
        document.documentElement.style.setProperty('--paper-grain-url', `url("${url}")`);
      }
    };
    probe.src = url;
    return () => {
      cancelled = true;
    };
  }, []);

  // Volume manifest loading (supports multi-volume library + pre-supplied volumeManifests)
  const activeVolumeRef = useMemo(
    () => publishedVolumes.find((v) => v.volumeId === activeVolumeId) ?? null,
    [publishedVolumes, activeVolumeId],
  );
  const effectiveManifestUrl = activeVolumeRef?.manifestUrl ?? manifestUrl;
  const initialResolvedManifest =
    volumeManifests?.[activeVolumeId] ??
    (propManifest && (!libraryUrl || propManifest.volumeId === activeVolumeId)
      ? propManifest
      : null);

  const [manifest, setManifest] = useState<VolumeManifest | null>(initialResolvedManifest);
  const [manifestError, setManifestError] = useState<string | null>(null);
  const [loadedVolumeManifests, setLoadedVolumeManifests] = useState<
    Record<string, VolumeManifest>
  >(() => {
    const initial: Record<string, VolumeManifest> = { ...(volumeManifests ?? {}) };
    if (initialResolvedManifest && initialResolvedManifest.volumeId) {
      initial[initialResolvedManifest.volumeId] = initialResolvedManifest;
    }
    return initial;
  });
  const loadedManifestsRef = useRef<Record<string, VolumeManifest>>(loadedVolumeManifests);
  loadedManifestsRef.current = loadedVolumeManifests;
  const inFlightManifestsRef = useRef<Set<string>>(new Set());

  // Pass 27A [P0-BLOCKER-REACT-DEPTH]: Guard every manifest cache sync with strict reference equality
  // and decouple background prefetch & active-manifest effects from loadedVolumeManifests state so
  // switching volumes on cold reload can NEVER trigger a React update-depth cycle!
  useEffect(() => {
    if (!volumeManifests) return;
    setLoadedVolumeManifests((prev) => {
      let changed = false;
      for (const [vid, man] of Object.entries(volumeManifests)) {
        if (prev[vid] !== man) {
          changed = true;
          break;
        }
      }
      if (!changed) return prev;
      const next = { ...prev, ...volumeManifests };
      loadedManifestsRef.current = next;
      return next;
    });
  }, [volumeManifests]);

  // Pass 25 [P0-BLOCKER-VOL2-ZERO-GLITCH]: Strictly key loadedVolumeManifests by manifest.volumeId
  // (NEVER by activeVolumeId) so switching volumes can NEVER poison a sibling volume's manifest!
  useEffect(() => {
    if (manifest && manifest.volumeId) {
      const ownerId = manifest.volumeId;
      if (loadedManifestsRef.current[ownerId] === manifest) return;
      setLoadedVolumeManifests((prev) => {
        if (prev[ownerId] === manifest) return prev;
        const next = { ...prev, [ownerId]: manifest };
        loadedManifestsRef.current = next;
        return next;
      });
    }
  }, [manifest]);

  // Background-load sibling published volume manifests (~3 KB JSON each) without depending on loadedVolumeManifests!
  useEffect(() => {
    if (publishedVolumes.length <= 1) return;
    const missing = publishedVolumes.filter(
      (v) =>
        !volumeManifests?.[v.volumeId] &&
        !loadedManifestsRef.current[v.volumeId] &&
        !inFlightManifestsRef.current.has(v.volumeId),
    );
    if (missing.length === 0) return;

    let cancelled = false;
    for (const vol of missing) {
      inFlightManifestsRef.current.add(vol.volumeId);
      fetch(resolveAssetUrl(vol.manifestUrl), { cache: 'default' })
        .then((res) => (res.ok ? (res.json() as Promise<VolumeManifest>) : null))
        .then((loaded) => {
          if (!cancelled && loaded && (!loaded.volumeId || loaded.volumeId === vol.volumeId)) {
            setLoadedVolumeManifests((prev) => {
              if (prev[vol.volumeId]) return prev;
              const next = { ...prev, [vol.volumeId]: loaded };
              loadedManifestsRef.current = next;
              return next;
            });
            if (activeVolumeIdRef.current === vol.volumeId) {
              setManifest((prev) => (prev === loaded ? prev : loaded));
              setManifestError((prev) => (prev === null ? prev : null));
            }
          }
        })
        .catch(() => {
          // Graceful offline fallback — keep already-loaded volumes playable
        })
        .finally(() => {
          inFlightManifestsRef.current.delete(vol.volumeId);
        });
    }
    return () => {
      cancelled = true;
      for (const vol of missing) {
        inFlightManifestsRef.current.delete(vol.volumeId);
      }
    };
  }, [publishedVolumes, volumeManifests]);

  useEffect(() => {
    const candidatePreloaded =
      volumeManifests?.[activeVolumeId] ?? loadedManifestsRef.current[activeVolumeId];
    const preloadedForVol =
      candidatePreloaded &&
      (!candidatePreloaded.volumeId || candidatePreloaded.volumeId === activeVolumeId)
        ? candidatePreloaded
        : null;
    if (preloadedForVol) {
      setManifest((prev) => (prev === preloadedForVol ? prev : preloadedForVol));
      setManifestError((prev) => (prev === null ? prev : null));
      return;
    }
    if (propManifest && (!activeVolumeRef || propManifest.volumeId === activeVolumeId)) {
      setManifest((prev) => (prev === propManifest ? prev : propManifest));
      setManifestError((prev) => (prev === null ? prev : null));
      return;
    }
    // Wait for library.json to resolve before fetching non-default volume manifestUrl (prevents fetching vol1 for vol2!)
    if (libraryUrl && !propLibrary && !propManifest && !library && activeVolumeId !== DEFAULT_VOLUME_ID) {
      return;
    }

    let cancelled = false;
    const targetVolId = activeVolumeId;
    const url = resolveAssetUrl(effectiveManifestUrl);
    fetch(url, { cache: 'default' })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<VolumeManifest>;
      })
      .then((loaded) => {
        if (!cancelled && activeVolumeIdRef.current === targetVolId) {
          const ownerId = loaded.volumeId || targetVolId;
          setLoadedVolumeManifests((prev) => {
            if (prev[ownerId] === loaded) return prev;
            const next = { ...prev, [ownerId]: loaded };
            loadedManifestsRef.current = next;
            return next;
          });
          setManifest((prev) => (prev === loaded ? prev : loaded));
          setManifestError((prev) => (prev === null ? prev : null));
        }
      })
      .catch(() => {
        if (!cancelled && activeVolumeIdRef.current === targetVolId) {
          setManifestError('Could not load issue manifest.');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [
    activeVolumeId,
    activeVolumeRef,
    effectiveManifestUrl,
    library,
    libraryUrl,
    propLibrary,
    propManifest,
    volumeManifests,
  ]);

  // Sync browser tab title dynamically to active manifest title/subtitle
  useEffect(() => {
    if (!manifest || typeof document === 'undefined') return;
    document.title = manifest.subtitle
      ? `${manifest.title} — ${manifest.subtitle}`
      : manifest.title;
  }, [manifest]);

  // Active view & page navigation state
  const [view, setView] = useState<ShellView>(() =>
    typeof initialView === 'number' ? 'page' : initialView,
  );
  const [activePageNumber, setActivePageNumber] = useState<number>(() =>
    typeof initialView === 'number'
      ? initialView
      : (saveState.activePageNumber ?? 1),
  );
  const [flipDirection, setFlipDirection] = useState<FlipDirection>(null);
  const [ribbonOpen, setRibbonOpen] = useState(false);
  const [blenderToolUsed, setBlenderToolUsed] = useState(false);
  const sessionSolvedIdsRef = useRef<Set<string>>(new Set());
  const [sessionSolvedCount, setSessionSolvedCount] = useState(0);
  const [keepsakeOpen, setKeepsakeOpen] = useState(false);
  const [openCustomFolioToken, setOpenCustomFolioToken] = useState(0);
  const [prefsOpen, setPrefsOpen] = useState(false);
  const [howToPlayOpen, setHowToPlayOpen] = useState(false);
  const [confirmResetArmed, setConfirmResetArmed] = useState(false);
  const [pageResetCounter, setPageResetCounter] = useState(0);
  const [liveAnnouncement, setLiveAnnouncement] = useState('');
  const [folioFallbackNotice, setFolioFallbackNotice] = useState<string | null>(null);
  // QA Round 8 [P0-BLOCKER-PROGRESS-WIPE]: Tracks active bonus replay round on an already-solved page
  // (hides celebration overlay during bonus play while keeping solved: true & Brass Vault Seal permanently locked!)
  const [activeReplaySession, setActiveReplaySession] = useState(false);
  // Tracks explicit player Undo action so ONLY explicit Undo/Reset can ever flip solved -> false!
  const userExplicitlyRevertedRef = useRef<boolean>(false);
  // Guards synchronous engineHandle.reset() callbacks during Play Again so dying instances can NEVER resurrect solved: true!
  const isResettingPageRef = useRef<boolean>(false);

  // Puzzle JSON data cache
  const [puzzleCache, setPuzzleCache] = useState<Record<string, unknown>>(
    () => preloadedPuzzles ?? {},
  );
  const puzzleCacheRef = useRef<Record<string, unknown>>(puzzleCache);
  puzzleCacheRef.current = puzzleCache;
  const [puzzleLoadError, setPuzzleLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (!preloadedPuzzles) return;
    setPuzzleCache((prev) => {
      let changed = false;
      for (const [pid, payload] of Object.entries(preloadedPuzzles)) {
        if (prev[pid] !== payload) {
          changed = true;
          break;
        }
      }
      if (!changed) return prev;
      const next = { ...prev, ...preloadedPuzzles };
      puzzleCacheRef.current = next;
      return next;
    });
  }, [preloadedPuzzles]);

  const activePage: VolumePageRef | null = useMemo(() => {
    if (!manifest || manifest.pages.length === 0) return null;
    return (
      manifest.pages.find((p) => p.pageNumber === activePageNumber) ??
      manifest.pages[0] ??
      null
    );
  }, [manifest, activePageNumber]);

  // Pass 41C [P1-MAJOR-VOL04-P12-BLURB-SYNC]: Share MiniCrosswordView's lazy Wave 5A cache so Desktop right-rail
  // title & blurb sync immediately on Board 2/5..5/5 of every Classic/Mini Crossword with +0 kB eager bundle cost!
  const isActiveCampaignCrossword =
    view === 'page' &&
    activePage !== null &&
    (activePage.kind === 'mini-crossword' || activePage.kind === 'classic-crossword') &&
    isCampaignPuzzleId(activePage.puzzleId);
  const { extras: activeWave5Crosswords } = useLazyReplayExtras<MiniCrosswordData>(
    isActiveCampaignCrossword,
    () => {
      const m = getCachedWave5aModule();
      if (!m || !activePage) return null;
      return activePage.kind === 'classic-crossword'
        ? m.getWave5ClassicCrosswords()
        : m.getWave5MiniCrosswords();
    },
    () =>
      loadWave5aModule().then((m) =>
        activePage?.kind === 'classic-crossword'
          ? m.getWave5ClassicCrosswords()
          : m.getWave5MiniCrosswords(),
      ),
    `shell-cw-w5a:${activePage?.puzzleId ?? 'none'}:${activePage?.kind ?? 'none'}`,
  );

  // Fetch active page JSON when needed (decoupled from puzzleCache state to avoid redundant effect re-runs)
  useEffect(() => {
    if (view !== 'page' || !activePage) return;
    if (puzzleCacheRef.current[activePage.puzzleId] !== undefined) {
      setPuzzleLoadError((prev) => (prev === null ? prev : null));
      return;
    }

    let cancelled = false;
    setPuzzleLoadError((prev) => (prev === null ? prev : null));
    const targetPuzzleId = activePage.puzzleId;
    const url = resolveAssetUrl(activePage.dataUrl);
    fetch(url, { cache: 'default' })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data: unknown) => {
        if (!cancelled) {
          setPuzzleCache((prev) => {
            if (prev[targetPuzzleId] === data) return prev;
            const next = { ...prev, [targetPuzzleId]: data };
            puzzleCacheRef.current = next;
            return next;
          });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setPuzzleLoadError(`Could not load page ${activePage.pageNumber}.`);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [view, activePage]);

  // Shell <-> Puzzle communication state
  const keyboardChannel = useMemo(() => createKeyboardChannel(), []);
  const engineHandleRef = useRef<PuzzleEngineHandle | null>(null);
  const [keyboardSpec, setKeyboardSpec] = useState<ShellKeyboardSpec>(DEFAULT_KEYBOARD_SPEC);
  const [capabilities, setCapabilities] = useState<PuzzleCapabilities>(DEFAULT_CAPABILITIES);
  const [contextStrip, setContextStrip] = useState<ContextStripState | null>(null);

  // 3-Beat SOLVED! Stamp Ceremony state
  const [celebrationPhase, setCelebrationPhase] = useState<CelebrationPhase>('idle');
  const [celebrationPayload, setCelebrationPayload] = useState<PuzzleSolvedPayload | null>(null);
  const [ribbonDismissed, setRibbonDismissed] = useState(false);
  const [marginNoteDismissed, setMarginNoteDismissed] = useState(false);
  const [peekedCurioId, setPeekedCurioId] = useState<string | null>(null);
  const [pageThud, setPageThud] = useState(false);
  const celebrationTimersRef = useRef<number[]>([]);

  const clearCelebrationTimers = useCallback(() => {
    for (const id of celebrationTimersRef.current) {
      window.clearTimeout(id);
    }
    celebrationTimersRef.current = [];
  }, []);

  // Page timer ref (tracks active session duration cleanly)
  const pageStartMsRef = useRef<number>(Date.now());
  const pendingFlushRef = useRef<number | null>(null);

  const commitSaveImmediate = useCallback((updater: (prev: BookSaveState) => BookSaveState) => {
    if (pendingFlushRef.current !== null) {
      window.clearTimeout(pendingFlushRef.current);
      pendingFlushRef.current = null;
    }
    const volId = activeVolumeIdRef.current;
    setSaveState((prev) => {
      const next = updater(prev);
      saveStateRef.current = next;
      saveBookSave(next, volId);
      return next;
    });
  }, []);

  const commitSaveThrottled = useCallback((updater: (prev: BookSaveState) => BookSaveState) => {
    const volId = activeVolumeIdRef.current;
    setSaveState((prev) => {
      const next = updater(prev);
      saveStateRef.current = next;
      if (pendingFlushRef.current === null) {
        pendingFlushRef.current = window.setTimeout(() => {
          pendingFlushRef.current = null;
          saveBookSave(saveStateRef.current, activeVolumeIdRef.current);
        }, 250);
      }
      return next;
    });
    void volId;
  }, []);

  useEffect(() => {
    const flushNow = () => {
      if (pendingFlushRef.current !== null) {
        window.clearTimeout(pendingFlushRef.current);
        pendingFlushRef.current = null;
        saveBookSave(saveStateRef.current, activeVolumeIdRef.current);
      }
    };
    window.addEventListener('pagehide', flushNow);
    window.addEventListener('beforeunload', flushNow);
    return () => {
      window.removeEventListener('pagehide', flushNow);
      window.removeEventListener('beforeunload', flushNow);
      clearCelebrationTimers();
      flushNow();
    };
  }, [clearCelebrationTimers]);

  // Reset per-page transient shell state synchronously BEFORE a new page mounts
  // (seals React parent-vs-child useEffect wipe race on cached page revisits across all 20 puzzles!)
  const resetTransientPageState = useCallback(() => {
    clearCelebrationTimers();
    setCelebrationPhase('idle');
    setCelebrationPayload(null);
    setRibbonDismissed(false);
    setMarginNoteDismissed(false);
    setPeekedCurioId(null);
    setPageThud(false);
    setKeyboardSpec(DEFAULT_KEYBOARD_SPEC);
    setCapabilities(DEFAULT_CAPABILITIES);
    setContextStrip(null);
    setRibbonOpen(false);
    setHowToPlayOpen(false);
    setConfirmResetArmed(false);
    setActiveReplaySession(false);
    userExplicitlyRevertedRef.current = false;
    engineHandleRef.current = null;
    pageStartMsRef.current = Date.now();
  }, [clearCelebrationTimers]);

  // Play foley callback passed to puzzles and input kit
  const handlePlayFoley = useCallback(
    (cue: FoleyCueId, options?: FoleyPlayOptions) => {
      audio.unlock();
      audio.play(cue, options);
    },
    [audio],
  );

  // Page flip navigation helper
  const navigateToPage = useCallback(
    (pageNumber: number, explicitDir?: FlipDirection) => {
      if (view === 'page' && pageNumber === activePageNumber) {
        setRibbonOpen(false);
        setConfirmResetArmed(false);
        return;
      }

      const direction: FlipDirection =
        explicitDir ??
        (view === 'page'
          ? pageNumber >= activePageNumber
            ? 'forward'
            : 'backward'
          : 'forward');

      resetTransientPageState();
      handlePlayFoley('page_flip');
      setFlipDirection(direction);
      setActivePageNumber(pageNumber);
      setView('page');

      const targetMeta = manifest?.pages.find((p) => p.pageNumber === pageNumber);
      setLiveAnnouncement(
        targetMeta
          ? `Turned to Page ${String(pageNumber).padStart(2, '0')}: ${targetMeta.shortTitle}.`
          : `Turned to Page ${String(pageNumber).padStart(2, '0')}.`,
      );

      commitSaveImmediate((prev) => ({
        ...prev,
        activePageNumber: pageNumber,
      }));
    },
    [activePageNumber, commitSaveImmediate, handlePlayFoley, manifest, resetTransientPageState, view],
  );

  const flushPendingSave = useCallback(() => {
    if (pendingFlushRef.current !== null) {
      window.clearTimeout(pendingFlushRef.current);
      pendingFlushRef.current = null;
      saveBookSave(saveStateRef.current, activeVolumeIdRef.current);
    }
  }, []);

  const navigateToToc = useCallback(
    (pitchRate = 0.96) => {
      flushPendingSave();
      resetTransientPageState();
      handlePlayFoley('page_flip', { pitchRate });
      setView('toc');
    },
    [flushPendingSave, handlePlayFoley, resetTransientPageState],
  );

  const navigateToCover = useCallback(() => {
    flushPendingSave();
    resetTransientPageState();
    handlePlayFoley('page_flip', { pitchRate: 0.96 });
    setView('cover');
  }, [flushPendingSave, handlePlayFoley, resetTransientPageState]);

  const navigateToVolumePage = useCallback(
    (targetVolumeId: string, pageNumber: number, explicitDir?: FlipDirection) => {
      const cleanId = targetVolumeId.trim();
      if (!cleanId || cleanId === activeVolumeIdRef.current) {
        navigateToPage(pageNumber, explicitDir);
        return;
      }

      const targetVol = publishedVolumes.find((v) => v.volumeId === cleanId);
      const cachedMan = volumeManifests?.[cleanId] ?? loadedManifestsRef.current[cleanId] ?? null;
      if (!targetVol && !cachedMan) {
        navigateToPage(pageNumber, explicitDir);
        return;
      }

      // Flush outgoing volume save unconditionally BEFORE switching active volume key!
      const outgoingVolId = activeVolumeIdRef.current;
      flushPendingSave();
      saveBookSave(saveStateRef.current, outgoingVolId);

      const prevGlobalPrefs = {
        muted: saveStateRef.current.muted,
        volume: saveStateRef.current.volume,
        reducedMotion: saveStateRef.current.reducedMotion,
        highContrast: saveStateRef.current.highContrast,
      };
      const carriedFilter =
        saveStateRef.current.folioFilter.mode !== 'all'
          ? saveStateRef.current.folioFilter
          : null;

      setActiveVolumeId(cleanId);
      activeVolumeIdRef.current = cleanId;
      setActiveVolumeIdState(cleanId);

      const loaded = loadBookSave(cleanId);
      const merged: BookSaveState = {
        ...loaded,
        muted: prevGlobalPrefs.muted,
        volume: prevGlobalPrefs.volume,
        reducedMotion: prevGlobalPrefs.reducedMotion,
        highContrast: prevGlobalPrefs.highContrast,
        activePageNumber: pageNumber,
        folioFilter: carriedFilter ?? loaded.folioFilter,
      };
      saveStateRef.current = merged;
      saveBookSave(merged, cleanId);
      setSaveState(merged);

      resetTransientPageState();
      setFolioFallbackNotice(null);
      setKeepsakeOpen(false);
      if (cachedMan) {
        setManifest(cachedMan);
        setManifestError(null);
      } else {
        setManifest(null);
      }
      setPuzzleLoadError(null);
      setFlipDirection(explicitDir ?? 'forward');
      setActivePageNumber(pageNumber);
      setView('page');
      handlePlayFoley('page_flip');

      const targetMeta = cachedMan?.pages.find((p) => p.pageNumber === pageNumber);
      const volBadge =
        targetVol?.shortBadge ??
        `Vol. ${String(targetVol?.issueNumber ?? cachedMan?.issueNumber ?? 1).padStart(2, '0')}`;
      setLiveAnnouncement(
        targetMeta
          ? `Turned to ${volBadge} · Page ${String(pageNumber).padStart(2, '0')}: ${targetMeta.shortTitle}.`
          : `Turned to ${volBadge} · Page ${String(pageNumber).padStart(2, '0')}.`,
      );
    },
    [
      flushPendingSave,
      handlePlayFoley,
      navigateToPage,
      publishedVolumes,
      resetTransientPageState,
      volumeManifests,
    ],
  );

  const handleSelectVolume = useCallback(
    (nextVolumeId: string, targetView: 'cover' | 'toc' = 'cover') => {
      const cleanId = nextVolumeId.trim();
      if (!cleanId || cleanId === activeVolumeIdRef.current) return;
      const targetVol = publishedVolumes.find((v) => v.volumeId === cleanId);
      if (!targetVol && !volumeManifests?.[cleanId]) return;

      // Flush outgoing volume save unconditionally BEFORE switching keys (seals [P0-BLOCKER-VOL2-ZERO-GLITCH]!)
      const outgoingVolId = activeVolumeIdRef.current;
      if (pendingFlushRef.current !== null) {
        window.clearTimeout(pendingFlushRef.current);
        pendingFlushRef.current = null;
      }
      saveBookSave(saveStateRef.current, outgoingVolId);

      const prevGlobalPrefs = {
        muted: saveStateRef.current.muted,
        volume: saveStateRef.current.volume,
        reducedMotion: saveStateRef.current.reducedMotion,
        highContrast: saveStateRef.current.highContrast,
      };
      const carriedFilter =
        saveStateRef.current.folioFilter.mode !== 'all'
          ? saveStateRef.current.folioFilter
          : null;

      setActiveVolumeId(cleanId);
      activeVolumeIdRef.current = cleanId;
      setActiveVolumeIdState(cleanId);

      const loaded = loadBookSave(cleanId);
      const merged: BookSaveState = {
        ...loaded,
        muted: prevGlobalPrefs.muted,
        volume: prevGlobalPrefs.volume,
        reducedMotion: prevGlobalPrefs.reducedMotion,
        highContrast: prevGlobalPrefs.highContrast,
        folioFilter: carriedFilter ?? loaded.folioFilter,
      };
      saveStateRef.current = merged;
      saveBookSave(merged, cleanId);
      setSaveState(merged);

      resetTransientPageState();
      setFolioFallbackNotice(null);
      setKeepsakeOpen(false);
      setManifest(volumeManifests?.[cleanId] ?? loadedManifestsRef.current[cleanId] ?? null);
      const nextCache = preloadedPuzzles ?? {};
      puzzleCacheRef.current = nextCache;
      setPuzzleCache(nextCache);
      setPuzzleLoadError(null);
      setActivePageNumber(merged.activePageNumber ?? 1);
      setView(targetView);
      handlePlayFoley('page_flip', { pitchRate: 0.98 });
      const issueLabel = targetVol
        ? `Issue No. ${String(targetVol.issueNumber).padStart(2, '0')}: ${targetVol.subtitle || targetVol.title}`
        : cleanId;
      setLiveAnnouncement(`Opened ${issueLabel}.`);
    },
    [
      handlePlayFoley,
      preloadedPuzzles,
      publishedVolumes,
      resetTransientPageState,
      volumeManifests,
    ],
  );

  // Clear flip animation attribute cleanly after 320ms
  useEffect(() => {
    if (!flipDirection) return;
    const id = window.setTimeout(() => {
      setFlipDirection(null);
    }, 320);
    return () => window.clearTimeout(id);
  }, [flipDirection, activePageNumber]);

  const handleToggleMute = useCallback(() => {
    const nextMuted = !saveStateRef.current.muted;
    audio.setMuted(nextMuted);
    if (!nextMuted) {
      audio.unlock();
      audio.play('ui_click');
    }
    setLiveAnnouncement(nextMuted ? 'Paper sound effects muted.' : 'Paper sound effects enabled.');
    commitSaveImmediate((prev) => ({ ...prev, muted: nextMuted }));
  }, [audio, commitSaveImmediate]);

  const handleSetMuted = useCallback(
    (nextMuted: boolean) => {
      audio.setMuted(nextMuted);
      if (!nextMuted) {
        audio.unlock();
        audio.play('ui_click');
      }
      commitSaveImmediate((prev) => ({ ...prev, muted: nextMuted }));
    },
    [audio, commitSaveImmediate],
  );

  const handleSetVolume = useCallback(
    (nextVolume: number) => {
      const clamped = Math.max(0, Math.min(1, nextVolume));
      if ('setMasterVolume' in audio && typeof (audio as { setMasterVolume?: unknown }).setMasterVolume === 'function') {
        (audio as { setMasterVolume: (v: number) => void }).setMasterVolume(clamped);
      }
      audio.unlock();
      audio.play('pencil_tap');
      commitSaveImmediate((prev) => ({ ...prev, volume: clamped }));
    },
    [audio, commitSaveImmediate],
  );

  const handleSetReducedMotion = useCallback(
    (pref: MotionPreference) => {
      handlePlayFoley('ui_click');
      commitSaveImmediate((prev) => ({ ...prev, reducedMotion: pref }));
    },
    [commitSaveImmediate, handlePlayFoley],
  );

  const handleSetHighContrast = useCallback(
    (enabled: boolean) => {
      handlePlayFoley('ui_click');
      setLiveAnnouncement(enabled ? 'High Contrast Ink enabled.' : 'Standard ink contrast restored.');
      commitSaveImmediate((prev) => ({ ...prev, highContrast: enabled }));
    },
    [commitSaveImmediate, handlePlayFoley],
  );

  const handleFolioFilterChange = useCallback(
    (nextFilter: FolioFilterPreference) => {
      setFolioFallbackNotice(null);
      commitSaveImmediate((prev) => ({ ...prev, folioFilter: nextFilter }));
    },
    [commitSaveImmediate],
  );

  const handleExitFolio = useCallback(() => {
    handlePlayFoley('ui_click');
    setRibbonOpen(false);
    setFolioFallbackNotice(null);
    commitSaveImmediate((prev) => ({
      ...prev,
      folioFilter: { ...DEFAULT_FOLIO_FILTER, customTypes: [] },
    }));
    setLiveAnnouncement('Exited custom folio — showing all issue pages.');
  }, [commitSaveImmediate, handlePlayFoley]);

  const handleToggleBookmark = useCallback(() => {
    if (!activePage) return;
    handlePlayFoley('dog_ear_fold');
    const puzzleId = activePage.puzzleId;
    const wasBookmarked = Boolean(
      saveStateRef.current.bookmarks[puzzleId] || saveStateRef.current.puzzles[puzzleId]?.bookmarked,
    );
    setLiveAnnouncement(
      wasBookmarked
        ? `Removed dog-ear bookmark from Page ${String(activePage.pageNumber).padStart(2, '0')}.`
        : `Dog-eared Page ${String(activePage.pageNumber).padStart(2, '0')}.`,
    );
    commitSaveImmediate((prev) => {
      const nextVal = !Boolean(prev.bookmarks[puzzleId] || prev.puzzles[puzzleId]?.bookmarked);
      const existing = prev.puzzles[puzzleId];
      return {
        ...prev,
        bookmarks: { ...prev.bookmarks, [puzzleId]: nextVal },
        puzzles: existing
          ? {
              ...prev.puzzles,
              [puzzleId]: { ...existing, bookmarked: nextVal },
            }
          : prev.puzzles,
      };
    });
  }, [activePage, commitSaveImmediate, handlePlayFoley]);

  // Puzzle callbacks (memoized & guarded against redundant setState loops)
  const handleStateChange = useCallback(
    (nextState: unknown, progressPercent: number) => {
      if (!activePage || isResettingPageRef.current) return;
      const now = Date.now();
      const deltaMs = Math.max(0, now - pageStartMsRef.current);
      pageStartMsRef.current = now;

      const puzzleId = activePage.puzzleId;
      const kind = activePage.kind;
      const prevEnv = saveStateRef.current.puzzles[puzzleId];
      // [P0-BLOCKER-PROGRESS-WIPE]: Capture explicit Undo gate ONCE; ONLY deliberate player Undo
      // (via handleUndo) can ever flip an already-solved page back to solved: false!
      const allowUndoUnSolve = userExplicitlyRevertedRef.current;
      userExplicitlyRevertedRef.current = false;

      // Best-effort sync of custom studio artworkDataUrl to gm_artwork_<puzzleId> so Keepsake never misses p12/p03/v2-p11!
      if (
        (kind === 'coloring' || kind === 'dot-to-dot') &&
        nextState &&
        typeof nextState === 'object' &&
        !Array.isArray(nextState)
      ) {
        const rec = nextState as Record<string, unknown>;
        const nestedCs =
          rec.coloringState && typeof rec.coloringState === 'object'
            ? (rec.coloringState as Record<string, unknown>)
            : rec.coloring && typeof rec.coloring === 'object'
              ? (rec.coloring as Record<string, unknown>)
              : null;
        const artUrl =
          typeof rec.artworkDataUrl === 'string' && rec.artworkDataUrl.startsWith('data:image/')
            ? rec.artworkDataUrl
            : typeof nestedCs?.artworkDataUrl === 'string' &&
                nestedCs.artworkDataUrl.startsWith('data:image/')
              ? nestedCs.artworkDataUrl
              : null;
        if (artUrl) {
          try {
            window.localStorage?.setItem(`gm_artwork_${puzzleId}`, artUrl);
          } catch {
            // Ignore private-mode / quota errors; envelope data still holds it in memory
          }
        }
      }

      const undoneBelowComplete =
        Boolean(prevEnv?.solved) && allowUndoUnSolve && progressPercent < 100;
      const freshReplay =
        !undoneBelowComplete &&
        !allowUndoUnSolve &&
        isFreshReplayStart(prevEnv, nextState, progressPercent, kind);

      if (undoneBelowComplete) {
        clearCelebrationTimers();
        setCelebrationPhase('idle');
        setCelebrationPayload(null);
        setRibbonDismissed(false);
        setMarginNoteDismissed(false);
        setActiveReplaySession(false);
        setLiveAnnouncement('Undid last move — puzzle back in play.');

        commitSaveImmediate((prev) => {
          const existing = prev.puzzles[puzzleId];
          const bookmarked = Boolean(prev.bookmarks[puzzleId] || existing?.bookmarked);
          const safePct = Math.max(0, Math.min(99, Math.round(progressPercent)));
          const updatedEnv: PageSaveRecord<unknown> = {
            stateVersion: 1,
            puzzleId,
            kind,
            solved: false,
            everSolved: false,
            solvedAtIso: undefined,
            bookmarked,
            elapsedMs: (existing?.elapsedMs ?? 0) + deltaMs,
            hintsUsed: existing?.hintsUsed ?? 0,
            progressPercent: safePct,
            data: nextState,
          };
          return {
            ...prev,
            puzzles: { ...prev.puzzles, [puzzleId]: updatedEnv },
          };
        });
        return;
      }

      if (freshReplay) {
        clearCelebrationTimers();
        setCelebrationPhase('idle');
        setCelebrationPayload(null);
        setRibbonDismissed(true);
        setMarginNoteDismissed(true);
        setActiveReplaySession(true);

        // Pass 14 [P0-BLOCKER-STALE-SOLVED-AND-SPOILERS]:
        // Clear live active-run solved=false on fresh replay / Board #2+ switch while preserving
        // sticky everSolved=true so Gallery ("Stamped ✓"), Vault Seals & Collector Stamps stay intact!
        commitSaveImmediate((prev) => {
          const existing = prev.puzzles[puzzleId];
          const bookmarked = Boolean(prev.bookmarks[puzzleId] || existing?.bookmarked);
          const safeReplayPct = Math.max(0, Math.min(99, Math.round(progressPercent)));
          const preservedEnv: PageSaveRecord<unknown> = {
            stateVersion: 1,
            puzzleId,
            kind,
            solved: false,
            everSolved: true,
            solvedAtIso: existing?.solvedAtIso ?? new Date().toISOString(),
            bookmarked,
            elapsedMs: existing?.elapsedMs ?? 0,
            hintsUsed: existing?.hintsUsed ?? 0,
            progressPercent: safeReplayPct,
            data: nextState,
          };
          return {
            ...prev,
            puzzles: { ...prev.puzzles, [puzzleId]: preservedEnv },
          };
        });
        return;
      }

      // Atomic, immutable solved-state preservation: once solved === true in prev, NO bonus-round guess
      // (e.g. Wordle Round 2 "CRANE" at 14%) or post-frame coloring stroke (24% / 99%) can EVER revoke
      // solved: true or drop progressPercent below 100!
      const commitFn = prevEnv?.solved ? commitSaveImmediate : commitSaveThrottled;
      commitFn((prev) => {
        const existing = prev.puzzles[puzzleId];
        const bookmarked = Boolean(prev.bookmarks[puzzleId] || existing?.bookmarked);
        const staysSolved = Boolean(existing?.solved) && !allowUndoUnSolve;
        const stickyEverSolved = Boolean(existing?.everSolved) || staysSolved;
        const lost = !staysSolved && isLostPuzzleState(nextState);
        const rawClamped = Math.max(0, Math.min(100, Math.round(progressPercent)));
        const safeProgress = staysSolved
          ? 100
          : lost
            ? 0
            : Math.min(99, rawClamped);
        const envelope: PageSaveRecord<unknown> = {
          stateVersion: 1,
          puzzleId,
          kind,
          solved: staysSolved,
          ...(stickyEverSolved ? { everSolved: true } : {}),
          solvedAtIso: staysSolved
            ? (existing?.solvedAtIso ?? new Date().toISOString())
            : existing?.solvedAtIso,
          bookmarked,
          elapsedMs: (existing?.elapsedMs ?? 0) + (staysSolved ? 0 : deltaMs),
          hintsUsed: existing?.hintsUsed ?? 0,
          progressPercent: safeProgress,
          data: nextState,
        };
        return {
          ...prev,
          puzzles: { ...prev.puzzles, [puzzleId]: envelope },
        };
      });
    },
    [activePage, clearCelebrationTimers, commitSaveImmediate, commitSaveThrottled],
  );

  const handleKeyboardSpecChange = useCallback((spec: ShellKeyboardSpec) => {
    setKeyboardSpec((prev) => {
      if (JSON.stringify(prev) === JSON.stringify(spec)) return prev;
      return spec;
    });
  }, []);

  const handleCapabilitiesChange = useCallback((caps: PuzzleCapabilities) => {
    setCapabilities((prev) => {
      if (
        prev.canUndo === caps.canUndo &&
        prev.canRedo === caps.canRedo &&
        prev.canHint === caps.canHint &&
        prev.isZoomed === caps.isZoomed &&
        prev.hasAlternateMode === caps.hasAlternateMode &&
        prev.alternateModeLabel === caps.alternateModeLabel
      ) {
        return prev;
      }
      return caps;
    });
  }, []);

  const handleContextStripChange = useCallback((content: ContextStripState | null) => {
    setContextStrip((prev) => {
      if (prev === null && content === null) return prev;
      if (
        prev &&
        content &&
        prev.label === content.label &&
        prev.text === content.text &&
        prev.counter === content.counter
      ) {
        return prev;
      }
      return content;
    });
  }, []);

  const registerHandle = useCallback((handle: PuzzleEngineHandle | null) => {
    engineHandleRef.current = handle;
  }, []);

  // 3-Beat SOLVED! Stamp Ceremony (CELEBRATION_TIMING: 0-650ms -> 650-950ms -> 1200ms+)
  const handleSolved = useCallback(
    (payload: PuzzleSolvedPayload) => {
      if (!activePage) return;
      const now = Date.now();
      const deltaMs = Math.max(0, now - pageStartMsRef.current);
      pageStartMsRef.current = now;

      const existing = saveStateRef.current.puzzles[activePage.puzzleId];
      const finalElapsedMs =
        payload.elapsedMs > 0 ? payload.elapsedMs : (existing?.elapsedMs ?? 0) + deltaMs;
      const finalHintsUsed = Math.max(payload.hintsUsed, existing?.hintsUsed ?? 0);

      const enrichedPayload: PuzzleSolvedPayload = {
        ...payload,
        elapsedMs: finalElapsedMs,
        hintsUsed: finalHintsUsed,
      };

      if (!sessionSolvedIdsRef.current.has(activePage.puzzleId)) {
        sessionSolvedIdsRef.current.add(activePage.puzzleId);
        setSessionSolvedCount(sessionSolvedIdsRef.current.size);
      }

      commitSaveImmediate((prev) => {
        const prevEnv = prev.puzzles[activePage.puzzleId];
        const bookmarked = Boolean(prev.bookmarks[activePage.puzzleId] || prevEnv?.bookmarked);
        const solvedEnv: PageSaveRecord<unknown> = {
          stateVersion: 1,
          puzzleId: activePage.puzzleId,
          kind: activePage.kind,
          solved: true,
          everSolved: true,
          solvedAtIso: prevEnv?.solvedAtIso ?? new Date().toISOString(),
          bookmarked,
          elapsedMs: finalElapsedMs,
          hintsUsed: finalHintsUsed,
          progressPercent: 100,
          data: prevEnv?.data ?? null,
        };
        return {
          ...prev,
          puzzles: { ...prev.puzzles, [activePage.puzzleId]: solvedEnv },
        };
      });

      // Launch choreographed 3-beat celebration
      clearCelebrationTimers();
      setActiveReplaySession(false);
      userExplicitlyRevertedRef.current = false;
      setCelebrationPayload(enrichedPayload);
      setRibbonDismissed(false);
      setMarginNoteDismissed(false);
      setCelebrationPhase('ripple');
      setLiveAnnouncement(
        `Page ${String(activePage.pageNumber).padStart(2, '0')} solved! ${enrichedPayload.summaryLine}`,
      );
      handlePlayFoley('success_chime');

      const tStamp = window.setTimeout(() => {
        setCelebrationPhase('stamp');
        setPageThud(true);
        handlePlayFoley('stamp_slam');
      }, CELEBRATION_TIMING.stampSlamStartMs);

      const tThudClear = window.setTimeout(() => {
        setPageThud(false);
      }, CELEBRATION_TIMING.stampSettleMs);

      const tRibbon = window.setTimeout(() => {
        setCelebrationPhase('ribbon');
      }, CELEBRATION_TIMING.ribbonRevealMs);

      celebrationTimersRef.current = [tStamp, tThudClear, tRibbon];
    },
    [activePage, clearCelebrationTimers, commitSaveImmediate, handlePlayFoley],
  );

  const handleRequestHint = useCallback(() => {
    if (!activePage || !capabilities.canHint) return;
    handlePlayFoley('hint_rustle');
    engineHandleRef.current?.requestHint();

    commitSaveThrottled((prev) => {
      const existing = prev.puzzles[activePage.puzzleId];
      if (!existing) return prev;
      return {
        ...prev,
        puzzles: {
          ...prev.puzzles,
          [activePage.puzzleId]: {
            ...existing,
            hintsUsed: existing.hintsUsed + 1,
          },
        },
      };
    });
  }, [activePage, capabilities.canHint, commitSaveThrottled, handlePlayFoley]);

  const handleUndo = useCallback(() => {
    if (!capabilities.canUndo) return;
    handlePlayFoley('ui_click');
    // Flag explicit player Undo so only deliberate Undo (never bonus replay or coloring stroke) can un-solve!
    userExplicitlyRevertedRef.current = true;
    engineHandleRef.current?.undo();
    window.setTimeout(() => {
      userExplicitlyRevertedRef.current = false;
    }, 0);
  }, [capabilities.canUndo, handlePlayFoley]);

  const handleRedo = useCallback(() => {
    if (!capabilities.canRedo) return;
    handlePlayFoley('ui_click');
    engineHandleRef.current?.redo();
  }, [capabilities.canRedo, handlePlayFoley]);

  // Auto-disarm 2-tap reset confirmation after 4.5s so an accidental first tap never stays armed forever
  useEffect(() => {
    if (!confirmResetArmed) return;
    const id = window.setTimeout(() => setConfirmResetArmed(false), 4500);
    return () => window.clearTimeout(id);
  }, [confirmResetArmed]);

  const handleZoomReset = useCallback(() => {
    handlePlayFoley('ui_click');
    engineHandleRef.current?.zoomReset();
    setRibbonOpen(false);
  }, [handlePlayFoley]);

  const handleResetPage = useCallback(() => {
    if (!activePage) return;
    if (!confirmResetArmed) {
      setConfirmResetArmed(true);
      handlePlayFoley('ui_click');
      return;
    }

    // Cancel any throttled save timer FIRST so a queued save can never resurrect solved: true
    if (pendingFlushRef.current !== null) {
      window.clearTimeout(pendingFlushRef.current);
      pendingFlushRef.current = null;
    }

    clearCelebrationTimers();
    setCelebrationPhase('idle');
    setCelebrationPayload(null);
    setRibbonDismissed(true);
    setMarginNoteDismissed(true);
    setActiveReplaySession(false);
    setConfirmResetArmed(false);
    setRibbonOpen(false);
    userExplicitlyRevertedRef.current = false;
    handlePlayFoley('page_flip', { pitchRate: 0.92 });

    // Round 12 & 13A [P0-BLOCKER-ARC04-RESET, P0-BLOCKER-V1P13-RELOAD & P1-MAJOR-RESET-PARITY]:
    // Synchronously reset active-run state (solved: false, progressPercent: 0, data: null) BEFORE calling
    // engineHandle.reset() + remounting via pageResetCounter, while preserving sticky `everSolved: true`
    // if previously earned so Gallery keeps `Stamped ✓`, Volume tallies keep earned credit, and Vault Seals
    // stay unlocked—with ZERO ghost solved state on the fresh board or after hard reload!
    const targetId = activePage.puzzleId;
    const targetKind = activePage.kind;
    const volId = activeVolumeIdRef.current;

    const applyFreshReset = (prev: BookSaveState): BookSaveState => {
      const existing = prev.puzzles[targetId];
      const nextPuzzles = { ...prev.puzzles };
      if (isPageStamped(existing)) {
        nextPuzzles[targetId] = {
          stateVersion: 1,
          puzzleId: targetId,
          kind: targetKind,
          solved: false,
          everSolved: true,
          solvedAtIso: existing?.solvedAtIso,
          bookmarked: Boolean(prev.bookmarks[targetId] || existing?.bookmarked),
          elapsedMs: existing?.elapsedMs ?? 0,
          hintsUsed: 0,
          progressPercent: 0,
          data: null,
        };
      } else {
        delete nextPuzzles[targetId];
      }
      return { ...prev, puzzles: nextPuzzles };
    };

    const syncNextSave = applyFreshReset(saveStateRef.current);
    saveStateRef.current = syncNextSave;
    saveBookSave(syncNextSave, volId);

    setSaveState((prev) => {
      const next = applyFreshReset(prev);
      saveStateRef.current = next;
      saveBookSave(next, volId);
      return next;
    });

    isResettingPageRef.current = true;
    try {
      engineHandleRef.current?.reset();
    } finally {
      isResettingPageRef.current = false;
    }
    setPageResetCounter((n) => n + 1);
  }, [activePage, clearCelebrationTimers, confirmResetArmed, handlePlayFoley]);

  const handleFollowUp = useCallback(
    (actionId: string) => {
      setRibbonDismissed(true);
      setCelebrationPhase('idle');
      handlePlayFoley('pencil_tap');
      engineHandleRef.current?.triggerFollowUp?.(actionId);
    },
    [handlePlayFoley],
  );

  const hasMultipleVolumes = publishedVolumes.length > 1;
  const allPublishedEntries = useMemo<CrossVolumePageEntry[]>(
    () => buildCrossVolumeEntries(publishedVolumes, loadedVolumeManifests, activeVolumeId, manifest),
    [publishedVolumes, loadedVolumeManifests, activeVolumeId, manifest],
  );
  const isCrossVolumeFolioActive =
    hasMultipleVolumes &&
    saveState.folioFilter.mode !== 'all' &&
    (saveState.folioFilter.mode === 'custom'
      ? saveState.folioFilter.scope !== 'current-volume'
      : saveState.folioFilter.scope === 'all-volumes');

  // Cross-volume safety guard: never strand a player on an empty single-issue filtered view when switching issues!
  // (Skipped when intentionally inside a cross-volume folio that spans multiple published books!)
  useEffect(() => {
    if (!manifest || manifest.pages.length === 0) return;
    if (saveState.folioFilter.mode === 'all') return;
    if (isCrossVolumeFolioActive) return;
    const matched = manifest.pages.filter((p) =>
      pageMatchesFolioFilter(p, saveState.folioFilter),
    );
    if (matched.length === 0) {
      const filterDesc =
        saveState.folioFilter.mode === 'custom'
          ? 'Custom Folio'
          : (GAME_MODE_CATALOG.moods.find((m) => m.id === saveState.folioFilter.mode)?.title ??
            'selected');
      const msg = `Showing all ${manifest.pages.length} pages — this issue has no ${filterDesc} puzzles.`;
      setFolioFallbackNotice(msg);
      setLiveAnnouncement(msg);
      commitSaveImmediate((prev) => ({
        ...prev,
        folioFilter: { ...DEFAULT_FOLIO_FILTER, customTypes: [] },
      }));
    }
  }, [manifest, saveState.folioFilter, isCrossVolumeFolioActive, commitSaveImmediate]);

  // Active Custom Folio / Mood Filter sequence (supports seamless Cross-Volume & Single-Volume Prev/Next!)
  const canFilterIssue = Boolean(manifest && (manifest.pages.length > 5 || hasMultipleVolumes));
  const isFolioFiltered = canFilterIssue && saveState.folioFilter.mode !== 'all';

  const currentVolumeEntries = useMemo<CrossVolumePageEntry[]>(
    () => allPublishedEntries.filter((e) => e.volumeId === activeVolumeId),
    [allPublishedEntries, activeVolumeId],
  );

  const filteredFolioEntries = useMemo<CrossVolumePageEntry[]>(() => {
    if (!manifest) return [];
    if (!isFolioFiltered) return currentVolumeEntries;
    const matched = filterCrossVolumeEntriesByFolio(
      allPublishedEntries,
      saveState.folioFilter,
      activeVolumeId,
      hasMultipleVolumes,
    );
    return matched.length > 0 ? matched : currentVolumeEntries;
  }, [
    manifest,
    isFolioFiltered,
    currentVolumeEntries,
    allPublishedEntries,
    saveState.folioFilter,
    activeVolumeId,
    hasMultipleVolumes,
  ]);

  const activeFolioLabel = useMemo(() => {
    if (!isFolioFiltered) return null;
    if (saveState.folioFilter.mode === 'custom') {
      if (saveState.folioFilter.activePresetId) {
        const playlist = getCuratedPlaylistById(saveState.folioFilter.activePresetId);
        if (playlist) return playlist.title;
        const preset = GAME_MODE_CATALOG.folioPresets.find(
          (p) => p.id === saveState.folioFilter.activePresetId,
        );
        if (preset) return preset.title;
      }
      return isCrossVolumeFolioActive ? 'Cross-Volume Folio' : 'Custom Folio';
    }
    const mood = GAME_MODE_CATALOG.moods.find((m) => m.id === saveState.folioFilter.mode);
    return mood ? mood.title : 'Custom Folio';
  }, [isFolioFiltered, isCrossVolumeFolioActive, saveState.folioFilter]);

  const activeFolioIndex = useMemo(() => {
    if (!isFolioFiltered || !activePage) return -1;
    return filteredFolioEntries.findIndex(
      (e) => e.volumeId === activeVolumeId && e.page.puzzleId === activePage.puzzleId,
    );
  }, [isFolioFiltered, activePage, filteredFolioEntries, activeVolumeId]);

  const isInsideActiveFolio = isFolioFiltered && activeFolioIndex >= 0;
  const navEntries = useMemo<CrossVolumePageEntry[]>(
    () => (isInsideActiveFolio ? filteredFolioEntries : currentVolumeEntries),
    [isInsideActiveFolio, filteredFolioEntries, currentVolumeEntries],
  );
  const navSpansMultipleVolumes = useMemo(() => {
    const volSet = new Set(navEntries.map((e) => e.volumeId));
    return volSet.size > 1;
  }, [navEntries]);
  const folioStatusText = isInsideActiveFolio
    ? `Folio ${activeFolioIndex + 1} of ${filteredFolioEntries.length}`
    : null;

  // Page neighbors (strictly inside filtered single- or cross-volume folio when active; full issue in All mode)
  const pageIndex = useMemo(() => {
    if (!activePage || navEntries.length === 0) return -1;
    return navEntries.findIndex(
      (e) => e.volumeId === activeVolumeId && e.page.puzzleId === activePage.puzzleId,
    );
  }, [navEntries, activePage, activeVolumeId]);

  const prevEntry = pageIndex > 0 ? (navEntries[pageIndex - 1] ?? null) : null;
  const nextEntry =
    pageIndex >= 0 && pageIndex < navEntries.length - 1
      ? (navEntries[pageIndex + 1] ?? null)
      : null;

  // Modal focus restoration: remember the exact opening trigger before React mounts the dialog,
  // and restore keyboard focus cleanly when all modals close (via Escape, Close button, or backdrop).
  const modalReturnFocusRef = useRef<HTMLElement | null>(null);
  const wasAnyModalOpenRef = useRef(false);
  const captureModalTriggerFocus = useCallback(() => {
    if (typeof document === 'undefined') return;
    const active = document.activeElement;
    if (
      active instanceof HTMLElement &&
      active !== document.body &&
      !active.closest('[role="dialog"]')
    ) {
      modalReturnFocusRef.current = active;
    }
  }, []);

  const anyModalOpen = howToPlayOpen || keepsakeOpen || prefsOpen || ribbonOpen;
  useEffect(() => {
    if (wasAnyModalOpenRef.current && !anyModalOpen) {
      const target = modalReturnFocusRef.current;
      modalReturnFocusRef.current = null;
      if (target && target.isConnected) {
        target.focus({ preventScroll: true });
      }
    }
    wasAnyModalOpenRef.current = anyModalOpen;
  }, [anyModalOpen]);

  // Global Escape handler across ALL views (Cover, TOC, Page) for open modal sheets + `?` Guide toggle
  useEffect(() => {
    if (!howToPlayOpen && !keepsakeOpen && !prefsOpen && !ribbonOpen) return;
    const onEscape = (e: KeyboardEvent) => {
      if (e.key === '?' && howToPlayOpen && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        handlePlayFoley('ui_click');
        setHowToPlayOpen(false);
        return;
      }
      if (e.key !== 'Escape') return;
      e.preventDefault();
      if (howToPlayOpen) {
        setHowToPlayOpen(false);
      } else if (prefsOpen) {
        setPrefsOpen(false);
      } else if (keepsakeOpen) {
        setKeepsakeOpen(false);
      } else if (ribbonOpen) {
        setRibbonOpen(false);
      }
    };
    window.addEventListener('keydown', onEscape);
    return () => window.removeEventListener('keydown', onEscape);
  }, [howToPlayOpen, keepsakeOpen, prefsOpen, ribbonOpen, handlePlayFoley]);

  // Global physical PC / hardware keyboard listener feeding KeyboardInputChannel + conflict-free Desktop shortcuts
  useEffect(() => {
    if (view !== 'page') return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      if (howToPlayOpen || prefsOpen || keepsakeOpen || ribbonOpen) return;

      const activeEl =
        typeof document !== 'undefined' ? (document.activeElement as HTMLElement | null) : null;
      const isFocusOnChromeButton = Boolean(
        activeEl &&
          activeEl !== document.body &&
          activeEl.closest('button, a, [role="button"], [role="slider"]') &&
          !activeEl.closest('.fb-stage-canvas-host'),
      );
      const isFocusInsideStageOrBody =
        !activeEl ||
        activeEl === document.body ||
        Boolean(activeEl.closest('.fb-stage-canvas-host'));

      // Global PC Undo / Redo shortcuts: Ctrl+Z / Cmd+Z (Undo) & Ctrl+Y / Ctrl+Shift+Z / Cmd+Shift+Z (Redo)
      const lowerKey = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && !e.altKey && lowerKey === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          if (capabilities.canRedo) handleRedo();
        } else {
          if (capabilities.canUndo) handleUndo();
        }
        return;
      }
      if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && lowerKey === 'y') {
        e.preventDefault();
        if (capabilities.canRedo) handleRedo();
        return;
      }

      // Conflict-free Alt+ArrowLeft / Alt+ArrowRight page flips + Alt+H Hint (never collides with typing or grid arrows!)
      if (e.altKey && !e.ctrlKey && !e.metaKey) {
        if (e.key === 'ArrowLeft' && prevEntry) {
          e.preventDefault();
          navigateToVolumePage(prevEntry.volumeId, prevEntry.page.pageNumber, 'backward');
          return;
        }
        if (e.key === 'ArrowRight' && nextEntry) {
          e.preventDefault();
          navigateToVolumePage(nextEntry.volumeId, nextEntry.page.pageNumber, 'forward');
          return;
        }
        if (lowerKey === 'h' && capabilities.canHint) {
          e.preventDefault();
          handleRequestHint();
          return;
        }
        return;
      }

      if (e.ctrlKey || e.metaKey) return;

      // Conflict-free `?` How-to-Play Field Guide toggle
      if (e.key === '?') {
        e.preventDefault();
        captureModalTriggerFocus();
        handlePlayFoley('hint_rustle');
        setHowToPlayOpen(true);
        return;
      }

      // Bare `H` Hint shortcut strictly on non-QWERTY pages (never steals typing in Wordle/Crossword/Hangman!)
      if (
        lowerKey === 'h' &&
        !e.shiftKey &&
        keyboardSpec.kind !== 'qwerty' &&
        capabilities.canHint
      ) {
        e.preventDefault();
        handleRequestHint();
        return;
      }

      // Page turn shortcuts
      if (e.key === '[' && prevEntry) {
        e.preventDefault();
        navigateToVolumePage(prevEntry.volumeId, prevEntry.page.pageNumber, 'backward');
        return;
      }
      if (e.key === ']' && nextEntry) {
        e.preventDefault();
        navigateToVolumePage(nextEntry.volumeId, nextEntry.page.pageNumber, 'forward');
        return;
      }

      if (keyboardSpec.kind === 'qwerty') {
        const isHangman = activePage?.kind === 'hangman';
        if (/^[a-zA-Z]$/.test(e.key)) {
          const upper = e.key.toUpperCase();
          if (isHangman) {
            const st = keyboardSpec.keyStates?.[upper];
            if (st === 'correct' || st === 'absent' || st === 'used') return;
          }
          e.preventDefault();
          handlePlayFoley('key_tap');
          keyboardChannel.emit({ type: 'char', value: upper });
          return;
        }
        if ((e.key === 'Backspace' || e.key === 'Delete') && !isHangman) {
          e.preventDefault();
          handlePlayFoley('key_backspace');
          keyboardChannel.emit({ type: 'backspace', clearWord: false });
          return;
        }
        if (e.key === 'Enter' && keyboardSpec.primaryActionId && !isFocusOnChromeButton) {
          e.preventDefault();
          handlePlayFoley('ui_click');
          keyboardChannel.emit({ type: 'action', id: keyboardSpec.primaryActionId });
          return;
        }
        if (
          e.key === ' ' &&
          keyboardSpec.primaryActionId === 'TOGGLE_DIR' &&
          !isFocusOnChromeButton
        ) {
          e.preventDefault();
          handlePlayFoley('ui_click');
          keyboardChannel.emit({ type: 'action', id: 'TOGGLE_DIR' });
          return;
        }
        // EXT-05: Only intercept Tab for crossword clue navigation when focus is on body or inside stage!
        const isCrossword =
          activePage?.kind === 'mini-crossword' || activePage?.kind === 'classic-crossword';
        if (e.key === 'Tab' && isCrossword && isFocusInsideStageOrBody) {
          e.preventDefault();
          handlePlayFoley('ui_click');
          keyboardChannel.emit({
            type: 'action',
            id: e.shiftKey ? 'PREV_CLUE' : 'NEXT_CLUE',
          });
          return;
        }
      }

      if (keyboardSpec.kind === 'logic-pad') {
        if (/^[1-9]$/.test(e.key)) {
          const digit = Number(e.key);
          const maxDigit = keyboardSpec.maxDigit ?? (keyboardSpec.logicMode === 'sudoku-6' ? 6 : 9);
          if (digit <= maxDigit) {
            e.preventDefault();
            handlePlayFoley('pencil_tap');
            keyboardChannel.emit({ type: 'logic-digit', value: digit });
          }
          return;
        }
        if (e.key === 'Backspace' || e.key === 'Delete') {
          e.preventDefault();
          handlePlayFoley('pencil_tap');
          keyboardChannel.emit({ type: 'logic-tool', tool: 'erase' });
          return;
        }
        if (e.key.toLowerCase() === 'x') {
          e.preventDefault();
          handlePlayFoley('pencil_tap');
          keyboardChannel.emit({ type: 'logic-tool', tool: 'mark' });
          return;
        }
        if (e.key.toLowerCase() === 'f') {
          e.preventDefault();
          handlePlayFoley('pencil_tap');
          keyboardChannel.emit({ type: 'logic-tool', tool: 'fill' });
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    view,
    activePage?.kind,
    howToPlayOpen,
    ribbonOpen,
    keepsakeOpen,
    prefsOpen,
    prevEntry,
    nextEntry,
    keyboardSpec,
    keyboardChannel,
    capabilities.canUndo,
    capabilities.canRedo,
    capabilities.canHint,
    handleUndo,
    handleRedo,
    handleRequestHint,
    captureModalTriggerFocus,
    handlePlayFoley,
    navigateToVolumePage,
  ]);

  // Derived Cover & TOC helpers (uses sticky everSolved via isPageStamped so Play Again never revokes earned stamps!)
  const solvedCount = useMemo(() => {
    if (!manifest) return 0;
    return manifest.pages.filter((p) => isPageStamped(saveState.puzzles[p.puzzleId])).length;
  }, [manifest, saveState.puzzles]);

  const resumePage = useMemo(() => {
    if (!manifest || saveState.activePageNumber === null) return null;
    return manifest.pages.find((p) => p.pageNumber === saveState.activePageNumber) ?? null;
  }, [manifest, saveState.activePageNumber]);

  const renderInputDock = () => {
    if (keyboardSpec.kind === 'qwerty') {
      return (
        <PaperKeyboard
          spec={keyboardSpec}
          layout={activePage?.kind === 'hangman' ? 'hangman-998' : 'qwerty'}
          onEmit={(ev) => keyboardChannel.emit(ev)}
          onPlayFoley={handlePlayFoley}
        />
      );
    }
    if (keyboardSpec.kind === 'logic-pad') {
      return (
        <PaperLogicPad
          spec={keyboardSpec}
          canUndo={capabilities.canUndo}
          onEmit={(ev) => keyboardChannel.emit(ev)}
          onUndo={handleUndo}
          onPlayFoley={handlePlayFoley}
        />
      );
    }
    if (keyboardSpec.kind === 'pencil-tray') {
      return (
        <PencilTray
          spec={keyboardSpec}
          onEmit={(ev) => keyboardChannel.emit(ev)}
          onPlayFoley={handlePlayFoley}
        />
      );
    }
    return null;
  };

  const reducedMotionAttr = saveState.reducedMotion === 'reduce' ? 'true' : undefined;
  const highContrastAttr = saveState.highContrast ? 'true' : undefined;

  const handleVaultCracked = useCallback(() => {
    handlePlayFoley('stamp_slam');
    window.setTimeout(() => {
      handlePlayFoley('vault_unlock', { volume: 0.95 });
    }, 180);
    const volVault = manifest
      ? getVolumeMarginaliaAndVault(
          manifest.issueNumber,
          activeVolumeIdRef.current,
          manifest.editionLabel,
        )?.backCoverMetaVault
      : null;
    const headline = volVault?.collectorEpilogue.headline ?? 'THE GRAND BELLTOWER CHIMES!';
    const stampName =
      volVault?.collectorEpilogue.keepsakeStampLabel ?? 'Golden Escapement';
    setLiveAnnouncement(`${headline} ${stampName} Keepsake Stamp unlocked.`);
    commitSaveImmediate((prev) => ({
      ...prev,
      vaultCracked: true,
    }));
  }, [commitSaveImmediate, handlePlayFoley, manifest]);

  const renderSharedDrawers = () => (
    <>
      <div
        className="fb-sr-only"
        role="status"
        aria-live="polite"
        aria-atomic="true"
      >
        {liveAnnouncement}
      </div>

      {keepsakeOpen && manifest && (
        <KeepsakeDrawer
          manifest={manifest}
          puzzles={saveState.puzzles}
          bookmarks={saveState.bookmarks}
          puzzleCache={puzzleCache}
          metaSymbols={metaSymbols}
          publishedVolumes={publishedVolumes}
          allVolumeEntries={allPublishedEntries}
          loadedVolumeManifests={loadedVolumeManifests}
          activeVolumeId={activeVolumeId}
          onSelectVolume={(volId) => handleSelectVolume(volId, 'cover')}
          onOpenAlmanacVolume={(volId) => {
            if (volId === activeVolumeIdRef.current) {
              setKeepsakeOpen(false);
              navigateToToc(0.98);
            } else {
              handleSelectVolume(volId, 'toc');
            }
          }}
          onOpenCustomFolio={() => {
            setKeepsakeOpen(false);
            setOpenCustomFolioToken((n) => n + 1);
            navigateToToc(1.0);
          }}
          vaultCracked={saveState.vaultCracked}
          blenderToolUsed={blenderToolUsed}
          sessionSolvedCount={sessionSolvedCount}
          onVaultUnsealedOpen={() => handlePlayFoley('success_chime', { volume: 0.75 })}
          onVaultCracked={handleVaultCracked}
          onPlayFoley={handlePlayFoley}
          onSelectPage={(page, targetVolId) => {
            setKeepsakeOpen(false);
            navigateToVolumePage(targetVolId ?? activeVolumeId, page.pageNumber, 'forward');
          }}
          onClose={() => {
            handlePlayFoley('ui_click');
            setKeepsakeOpen(false);
          }}
        />
      )}

      {howToPlayOpen && activePage && (
        <HowToPlaySheet
          puzzleKind={activePage.kind}
          viewportMode={viewportMode}
          volumeId={activeVolumeId}
          issueNumber={manifest?.issueNumber}
          pageTitle={activePage.shortTitle}
          onClose={() => {
            handlePlayFoley('ui_click');
            setHowToPlayOpen(false);
          }}
        />
      )}

      {prefsOpen && (
        <PreferencesSheet
          muted={saveState.muted}
          volume={saveState.volume}
          reducedMotion={saveState.reducedMotion}
          highContrast={saveState.highContrast}
          onSetMuted={handleSetMuted}
          onSetVolume={handleSetVolume}
          onSetReducedMotion={handleSetReducedMotion}
          onSetHighContrast={handleSetHighContrast}
          onClose={() => {
            handlePlayFoley('ui_click');
            setPrefsOpen(false);
          }}
        />
      )}
    </>
  );

  // Loading / manifest error fallback
  if (!manifest) {
    return (
      <main
        className="fb-root fb-paper-surface"
        data-viewport-mode={viewportMode}
        data-book-theme={bookTheme}
        data-reduced-motion={reducedMotionAttr}
        data-high-contrast={highContrastAttr}
      >
        <div className="fb-editorial-notice">
          <h2>THE GRAND MINIATURE</h2>
          <p>{manifestError ?? 'Opening issue…'}</p>
        </div>
      </main>
    );
  }

  // Cover View
  if (view === 'cover') {
    return (
      <main
        className="fb-root"
        data-viewport-mode={viewportMode}
        data-book-theme={bookTheme}
        data-reduced-motion={reducedMotionAttr}
        data-high-contrast={highContrastAttr}
      >
        <CoverView
          manifest={manifest}
          solvedCount={solvedCount}
          resumePage={resumePage}
          muted={saveState.muted}
          publishedVolumes={publishedVolumes}
          loadedVolumeManifests={loadedVolumeManifests}
          activeVolumeId={activeVolumeId}
          onSelectVolume={(volId) => handleSelectVolume(volId, 'cover')}
          onOpenPrimary={() => {
            if (resumePage) {
              navigateToPage(resumePage.pageNumber, 'forward');
            } else {
              navigateToToc(1.0);
            }
          }}
          onOpenToc={() => navigateToToc(1.0)}
          onOpenKeepsake={() => {
            captureModalTriggerFocus();
            handlePlayFoley('hint_rustle');
            setKeepsakeOpen(true);
          }}
          onOpenPreferences={() => {
            captureModalTriggerFocus();
            handlePlayFoley('ui_click');
            setPrefsOpen(true);
          }}
          onToggleMute={handleToggleMute}
          onPlayClick={() => handlePlayFoley('ui_click')}
        />
        {renderSharedDrawers()}
      </main>
    );
  }

  // Table of Contents View
  if (view === 'toc' || !activePage) {
    return (
      <main
        className="fb-root"
        data-viewport-mode={viewportMode}
        data-book-theme={bookTheme}
        data-reduced-motion={reducedMotionAttr}
        data-high-contrast={highContrastAttr}
      >
        <TocSheet
          manifest={manifest}
          puzzles={saveState.puzzles}
          bookmarks={saveState.bookmarks}
          puzzleCache={puzzleCache}
          muted={saveState.muted}
          publishedVolumes={publishedVolumes}
          allVolumeEntries={allPublishedEntries}
          loadedVolumeManifests={loadedVolumeManifests}
          activeVolumeId={activeVolumeId}
          onSelectVolume={(volId) => handleSelectVolume(volId, 'toc')}
          folioFilter={saveState.folioFilter}
          openCustomPickerToken={openCustomFolioToken}
          folioFallbackNotice={folioFallbackNotice}
          onDismissFolioNotice={() => setFolioFallbackNotice(null)}
          onFolioFilterChange={handleFolioFilterChange}
          onLaunchFolio={(startPage, targetVolId) =>
            navigateToVolumePage(targetVolId ?? activeVolumeId, startPage.pageNumber, 'forward')
          }
          onSelectPage={(page, targetVolId) =>
            navigateToVolumePage(targetVolId ?? activeVolumeId, page.pageNumber, 'forward')
          }
          onBackToCover={navigateToCover}
          onOpenKeepsake={() => {
            captureModalTriggerFocus();
            handlePlayFoley('hint_rustle');
            setKeepsakeOpen(true);
          }}
          onOpenPreferences={() => {
            captureModalTriggerFocus();
            handlePlayFoley('ui_click');
            setPrefsOpen(true);
          }}
          onToggleMute={handleToggleMute}
          onPlayClick={() => handlePlayFoley('ui_click')}
        />
        {renderSharedDrawers()}
      </main>
    );
  }

  // Active Puzzle Page View
  const savedEnvelope = saveState.puzzles[activePage.puzzleId];
  const isFramedFreeColor = savedEnvelope
    ? isFramedFreeColorRecord(
        savedEnvelope.kind,
        savedEnvelope.data,
        savedEnvelope.progressPercent ?? 0,
      )
    : false;
  // Pass 20 [P0-BLOCKER-MULTIBOARD-STALE-SOLVED]: Guard active in-page solved chrome so an
  // unsolved 0% / 12% / 18% board can NEVER show a SOLVED! stamp, margin note, or Admire Bar,
  // while Gallery/Cover/Vaults stay permanently Stamped ✓ via sticky everSolved: true!
  const isSolved = Boolean(
    savedEnvelope?.solved && ((savedEnvelope.progressPercent ?? 0) >= 100 || isFramedFreeColor),
  );
  const isBookmarked = Boolean(
    saveState.bookmarks[activePage.puzzleId] || savedEnvelope?.bookmarked,
  );
  const puzzleData = puzzleCache[activePage.puzzleId];
  const PuzzleComp = registry[activePage.kind];
  const pageNumPadded = String(activePage.pageNumber).padStart(2, '0');
  const activeGenre = getGenreTheme(activePage.kind);
  const activeMarginalia = findPageMarginalia(
    activePage.puzzleId,
    activePage.pageNumber,
    activePage.kind,
    activeVolumeId,
  );
  const showCompletionRibbon =
    celebrationPhase === 'ribbon' && celebrationPayload !== null && !ribbonDismissed;
  const savedDataObj =
    savedEnvelope?.data &&
    typeof savedEnvelope.data === 'object' &&
    !Array.isArray(savedEnvelope.data)
      ? (savedEnvelope.data as Record<string, unknown>)
      : null;
  // Pass 34 & 41C [P1-MAJOR-V3P07-DESKTOP-CASE02-SYNC / P1-MAJOR-VOL04-P12-BLURB-SYNC]:
  // Sync Desktop top heading, intro blurb & right-rail Case Dossier dynamically whenever replayIndex > 0
  // across Murdle, Classic/Mini Crossword (incl. lazy Wave 5A boards!), Connections, Rebus, and Word Search!
  const activeReplayIndex =
    savedDataObj && typeof savedDataObj.replayIndex === 'number' && Number.isFinite(savedDataObj.replayIndex)
      ? Math.max(0, Math.floor(savedDataObj.replayIndex))
      : 0;
  const activeMurdleCase: MurdleData | null = (() => {
    if (
      activePage.kind !== 'murdle' ||
      !puzzleData ||
      typeof puzzleData !== 'object' ||
      Array.isArray(puzzleData)
    ) {
      return null;
    }
    const base = puzzleData as MurdleData;
    const pool = getMurdleReplayPool(base);
    const safeIdx = Math.min(activeReplayIndex, Math.max(0, pool.length - 1));
    return pool[safeIdx] ?? base;
  })();
  const activeCrosswordReplayMeta: { title: string; subtitle: string } | null = (() => {
    if (
      (activePage.kind !== 'mini-crossword' && activePage.kind !== 'classic-crossword') ||
      activeReplayIndex <= 0 ||
      !puzzleData ||
      typeof puzzleData !== 'object' ||
      Array.isArray(puzzleData)
    ) {
      return null;
    }
    const base = puzzleData as MiniCrosswordData;
    const basePool = getMiniCrosswordReplayPool(base);
    const seen = new Set(basePool.map((b) => b.id));
    const pool = [
      ...basePool,
      ...activeWave5Crosswords.filter((b) => !seen.has(b.id)),
    ];
    const fallbackNote =
      activePage.kind === 'classic-crossword'
        ? `Encore 7×7 crossword board #${activeReplayIndex + 1} from the Royal Pocket Press archive.`
        : `Encore 5×5 mini crossword board #${activeReplayIndex + 1} from the Royal Pocket Press archive.`;
    const activeBoard = activeReplayIndex < pool.length ? pool[activeReplayIndex] : null;
    if (!activeBoard) {
      return {
        title: `${activePage.title} · Board ${activeReplayIndex + 1}`,
        subtitle: fallbackNote,
      };
    }
    return {
      title: activeBoard.title || activePage.title,
      subtitle: activeBoard.authorNote?.trim() || fallbackNote,
    };
  })();
  const activeSecondaryReplayMeta: { title: string; subtitle: string } | null = (() => {
    if (
      activeReplayIndex <= 0 ||
      !puzzleData ||
      typeof puzzleData !== 'object' ||
      Array.isArray(puzzleData)
    ) {
      return null;
    }
    if (activePage.kind === 'connections') {
      const pool = getConnectionsReplayPool(puzzleData as ConnectionsData);
      const board = pool[Math.min(activeReplayIndex, pool.length - 1)];
      if (board && board !== puzzleData) {
        return { title: board.title || activePage.title, subtitle: board.subtitle || activePage.subtitle };
      }
    } else if (activePage.kind === 'rebus') {
      const pool = getRebusReplayPool(puzzleData as RebusData);
      const board = pool[Math.min(activeReplayIndex, pool.length - 1)];
      if (board && board !== puzzleData) {
        return { title: board.title || activePage.title, subtitle: board.subtitle || activePage.subtitle };
      }
    } else if (activePage.kind === 'word-search') {
      const pool = getWordSearchReplayPool(puzzleData as WordSearchData);
      const board = pool[Math.min(activeReplayIndex, pool.length - 1)];
      if (board && board !== puzzleData) {
        return { title: board.title || activePage.title, subtitle: board.editorialIntro || activePage.subtitle };
      }
    }
    return null;
  })();
  const activeDisplayTitle =
    activeMurdleCase?.title ||
    activeCrosswordReplayMeta?.title ||
    activeSecondaryReplayMeta?.title ||
    activePage.title;
  const activeDisplaySubtitle =
    activeMurdleCase?.intro ||
    activeCrosswordReplayMeta?.subtitle ||
    activeSecondaryReplayMeta?.subtitle ||
    activePage.subtitle;
  const isPlayingBonusRound =
    isSolved &&
    Boolean(
      savedDataObj &&
        (savedDataObj.status === 'playing' ||
          ((activePage.kind === 'whats-wrong' ||
            activePage.kind === 'spot-the-difference' ||
            activePage.kind === 'hidden-pictures') &&
            Array.isArray(savedDataObj.foundIds) &&
            savedDataObj.foundIds.length === 0)),
    );
  const showSolvedStageChrome = isSolved && !activeReplaySession && !isPlayingBonusRound;
  // On mobile/landscape visual & coloring pages, show Royal Pocket Press reaction in CompletionRibbon only
  // so Admire Page NEVER steals ~80px of artwork canvas height! (Desktop keeps it in the right sidebar.)
  const showPageMarginalia =
    showSolvedStageChrome &&
    activeMarginalia !== null &&
    !marginNoteDismissed &&
    !showCompletionRibbon &&
    (viewportMode === 'desktop' || !ART_VISUAL_KINDS.has(activePage.kind));
  // Pass 27A PERMANENT UNIVERSAL LAW ([P0-VETO4-V3P04-NONO-STAMP-844], [P0-VETO4-V3P05-WORDLE-STAMP-360-844]):
  // On ALL Mobile Portrait (360x660, 390x844) & Mobile Landscape (844x390), suppress the floating circular
  // .fb-solved-stamp across all 35 games so it NEVER collides over headings, definitions, or "Next Board" CTAs —
  // rendering the gleaming ✦ <STAMP> seal cleanly inside .fb-admire-bar while Desktop 1280x800 keeps its margin stamp!
  const suppressFloatingSolvedStamp =
    viewportMode !== 'desktop' ||
    activePage.kind === 'coloring' ||
    activePage.kind === 'dot-to-dot';
  const supportsUndoRedo =
    UNDO_CAPABLE_KINDS.has(activePage.kind) || capabilities.canUndo || capabilities.canRedo;
  // QA Round 8 [P1-MAJOR-P02-DUPEZOOM]: Visual/Art engines already render their own live [- | X.X× | +] zoom bar,
  // so suppress BookShell's duplicate "Zoom 1×" button on ART_VISUAL_KINDS across all viewports!
  const showShellZoomReset = capabilities.isZoomed && !ART_VISUAL_KINDS.has(activePage.kind);
  const showAdmireBar = showSolvedStageChrome && !showCompletionRibbon;
  // PM Ruling [SHELL-UNDO-DECISION-01]: Always mount Portrait Undo/Redo steadily on UNDO_CAPABLE_KINDS
  // (zero 48px CLS jump mid-stroke on coloring/crossword!), while completely hiding on non-undo kinds!
  const showPortraitToolsBar = !showAdmireBar && (supportsUndoRedo || showShellZoomReset);

  return (
    <main
      className="fb-root"
      data-viewport-mode={viewportMode}
      data-book-theme={bookTheme}
      data-reduced-motion={reducedMotionAttr}
      data-high-contrast={highContrastAttr}
    >
      <div className="fb-book-viewport">
        {/* Desktop antique-brass & mahogany collector top bar (>= 44px controls, zero grey SaaS pills!) */}
        <div className="fb-desk-chrome">
          <div className="fb-desk-chrome-group">
            <button
              type="button"
              data-testid="folio-toc-button"
              aria-label="Table of Contents (Gallery)"
              className="fb-btn fb-desk-ribbon-btn fb-desk-ribbon-primary"
              onClick={() => navigateToToc(0.96)}
            >
              ← Gallery
            </button>
            <button
              type="button"
              className="fb-btn fb-desk-ribbon-btn"
              title="Previous Page ([ or Alt+←)"
              disabled={!prevEntry}
              onClick={() =>
                prevEntry &&
                navigateToVolumePage(prevEntry.volumeId, prevEntry.page.pageNumber, 'backward')
              }
            >
              ‹ Prev
            </button>
            <button
              type="button"
              className="fb-btn fb-desk-ribbon-btn"
              title="Next Page (] or Alt+→)"
              disabled={!nextEntry}
              onClick={() =>
                nextEntry &&
                navigateToVolumePage(nextEntry.volumeId, nextEntry.page.pageNumber, 'forward')
              }
            >
              Next ›
            </button>
          </div>

          <div className="fb-desk-chrome-group">
            <button
              type="button"
              className="fb-btn fb-desk-ribbon-btn"
              aria-label="How to Play"
              title="How to Play (?)"
              onClick={() => {
                captureModalTriggerFocus();
                handlePlayFoley('hint_rustle');
                setHowToPlayOpen(true);
              }}
            >
              ? Guide
            </button>
            <button
              type="button"
              className="fb-btn fb-desk-ribbon-btn"
              title="Hint (Alt+H)"
              disabled={!capabilities.canHint}
              onClick={handleRequestHint}
            >
              Hint
            </button>
            {supportsUndoRedo && (
              <>
                <button
                  type="button"
                  className="fb-btn fb-desk-ribbon-btn"
                  aria-label="Undo"
                  title="Undo (Ctrl+Z)"
                  disabled={!capabilities.canUndo}
                  onClick={handleUndo}
                >
                  ↶ Undo
                </button>
                <button
                  type="button"
                  className="fb-btn fb-desk-ribbon-btn"
                  aria-label="Redo"
                  title="Redo (Ctrl+Y)"
                  disabled={!capabilities.canRedo}
                  onClick={handleRedo}
                >
                  ↷ Redo
                </button>
              </>
            )}
            <button
              type="button"
              className="fb-btn fb-desk-ribbon-btn"
              onClick={() => {
                captureModalTriggerFocus();
                handlePlayFoley('hint_rustle');
                setKeepsakeOpen(true);
              }}
            >
              Keepsake
            </button>
            <button
              type="button"
              className="fb-btn fb-desk-ribbon-btn"
              onClick={() => {
                captureModalTriggerFocus();
                handlePlayFoley('ui_click');
                setPrefsOpen(true);
              }}
            >
              Comfort
            </button>
            <button
              type="button"
              aria-pressed={saveState.muted}
              aria-label={saveState.muted ? 'Unmute audio' : 'Mute audio'}
              className="fb-btn fb-desk-ribbon-btn"
              onClick={handleToggleMute}
            >
              {saveState.muted ? 'Muted' : 'Sound'}
            </button>
          </div>
        </div>

        {/* Physical Paper Sheet / Collector's Game Stage */}
        <article
          className="fb-page-frame fb-paper-surface"
          data-puzzle-kind={activePage.kind}
          data-dock={keyboardSpec.kind}
          data-has-context={
            contextStrip || showPageMarginalia || showAdmireBar ? 'true' : 'false'
          }
          data-flip={flipDirection ?? undefined}
          data-thud={pageThud ? 'true' : 'false'}
          aria-label={`Page ${pageNumPadded}: ${activeDisplayTitle}`}
        >
          {flipDirection && <div className="fb-flip-cast-shadow" aria-hidden="true" />}

          {/* Portrait Running Folio (44-48px) */}
          <header className="fb-folio">
            <button
              type="button"
              className="fb-btn fb-folio-icon-btn"
              aria-label="Table of Contents"
              onClick={() => navigateToToc(0.96)}
            >
              <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
                <path
                  d="M3 5h14M3 10h14M3 15h10"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
              </svg>
            </button>

            {isInsideActiveFolio ? (
              <div className="fb-folio-step-nav" role="group" aria-label="Active Mini-Book Navigation">
                <button
                  type="button"
                  data-testid="folio-inline-prev-btn"
                  className="fb-btn fb-folio-step-btn"
                  aria-label={
                    prevEntry
                      ? `Previous folio page: ${prevEntry.page.shortTitle}`
                      : 'First page in folio'
                  }
                  disabled={!prevEntry}
                  onClick={() =>
                    prevEntry &&
                    navigateToVolumePage(prevEntry.volumeId, prevEntry.page.pageNumber, 'backward')
                  }
                >
                  <span aria-hidden="true">‹</span>
                </button>
                <button
                  type="button"
                  className="fb-btn fb-folio-center fb-folio-center--compact"
                  aria-expanded={ribbonOpen}
                  aria-label={`${folioStatusText}, Page ${pageNumPadded}, ${activePage.shortTitle}. Open page ribbon`}
                  onClick={() => {
                    captureModalTriggerFocus();
                    handlePlayFoley('ui_click');
                    setConfirmResetArmed(false);
                    setRibbonOpen((open) => !open);
                  }}
                >
                  <span className="fb-folio-page-tag fb-tabular">
                    Folio {activeFolioIndex + 1}/{filteredFolioEntries.length}
                  </span>
                  <span aria-hidden="true" style={{ fontSize: 13, opacity: 0.72 }}>
                    ▾
                  </span>
                </button>
                <button
                  type="button"
                  data-testid="folio-inline-next-btn"
                  className="fb-btn fb-folio-step-btn"
                  aria-label={
                    nextEntry
                      ? `Next folio page: ${nextEntry.page.shortTitle}`
                      : 'Last page in folio'
                  }
                  disabled={!nextEntry}
                  onClick={() =>
                    nextEntry &&
                    navigateToVolumePage(nextEntry.volumeId, nextEntry.page.pageNumber, 'forward')
                  }
                >
                  <span aria-hidden="true">›</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="fb-btn fb-folio-center"
                aria-expanded={ribbonOpen}
                aria-label={`Page ${pageNumPadded}, ${activePage.shortTitle}. Open page ribbon`}
                onClick={() => {
                  captureModalTriggerFocus();
                  handlePlayFoley('ui_click');
                  setConfirmResetArmed(false);
                  setRibbonOpen((open) => !open);
                }}
              >
                <span className="fb-folio-page-tag fb-tabular">p. {pageNumPadded} ·</span>
                <span className="fb-folio-title">{activePage.shortTitle}</span>
                <span aria-hidden="true" style={{ fontSize: 13, opacity: 0.72 }}>
                  ▾
                </span>
              </button>
            )}

            <div className="fb-folio-actions">
              <button
                type="button"
                className="fb-btn fb-folio-icon-btn fb-howto-trigger"
                aria-label="How to Play"
                onClick={() => {
                  captureModalTriggerFocus();
                  handlePlayFoley('hint_rustle');
                  setHowToPlayOpen(true);
                }}
              >
                <span className="fb-howto-glyph" aria-hidden="true">?</span>
              </button>

              <button
                type="button"
                className="fb-btn fb-folio-icon-btn"
                aria-label="Hint"
                disabled={!capabilities.canHint}
                onClick={handleRequestHint}
              >
                <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
                  <path
                    d="M10 2.8a5.2 5.2 0 0 0-3.2 9.3c.6.5 1 1.2 1 2h4.4c0-.8.4-1.5 1-2A5.2 5.2 0 0 0 10 2.8zM8 16.5h4"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>

              <button
                type="button"
                aria-pressed={saveState.muted}
                aria-label={saveState.muted ? 'Unmute audio' : 'Mute audio'}
                className="fb-btn fb-folio-icon-btn"
                onClick={handleToggleMute}
              >
                {saveState.muted ? (
                  <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
                    <path
                      d="M3 8h3.5L11 4.5v11L6.5 12H3V8zm10.5 0l3.5 4m0-4l-3.5 4"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                ) : (
                  <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
                    <path
                      d="M3 8h3.5L11 4.5v11L6.5 12H3V8zm10.5-.5a3.5 3.5 0 0 1 0 5m2.3-7.2a6.6 6.6 0 0 1 0 9.4"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                )}
              </button>
            </div>
          </header>

          {/* Landscape 52px Left Spine Utility Rail (GX-11) */}
          <nav className="fb-spine-rail" aria-label="Page Spine Controls">
            <button
              type="button"
              className="fb-btn fb-folio-icon-btn"
              aria-label="Table of Contents"
              onClick={() => navigateToToc(0.96)}
            >
              <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
                <path
                  d="M3 5h14M3 10h14M3 15h10"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
              </svg>
            </button>

            <button
              type="button"
              className="fb-btn fb-spine-page-pill fb-tabular"
              aria-label={
                folioStatusText
                  ? `${folioStatusText}, Page ${pageNumPadded}. Open page ribbon`
                  : `Page ${pageNumPadded}. Open page ribbon`
              }
              onClick={() => {
                captureModalTriggerFocus();
                handlePlayFoley('ui_click');
                setConfirmResetArmed(false);
                setRibbonOpen((open) => !open);
              }}
            >
              <span>
                {isInsideActiveFolio
                  ? `${activeFolioIndex + 1}/${filteredFolioEntries.length}`
                  : `p.${pageNumPadded}`}
              </span>
              <span style={{ fontSize: 13 }}>▾</span>
            </button>

            <button
              type="button"
              className="fb-btn fb-folio-icon-btn fb-howto-trigger"
              aria-label="How to Play"
              onClick={() => {
                captureModalTriggerFocus();
                handlePlayFoley('hint_rustle');
                setHowToPlayOpen(true);
              }}
            >
              <span className="fb-howto-glyph" aria-hidden="true">?</span>
            </button>

            {supportsUndoRedo && (
              <>
                <button
                  type="button"
                  className="fb-btn fb-folio-icon-btn"
                  aria-label="Undo"
                  disabled={!capabilities.canUndo}
                  onClick={handleUndo}
                >
                  <span className="fb-history-glyph" aria-hidden="true">↶</span>
                </button>

                <button
                  type="button"
                  className="fb-btn fb-folio-icon-btn"
                  aria-label="Redo"
                  disabled={!capabilities.canRedo}
                  onClick={handleRedo}
                >
                  <span className="fb-history-glyph" aria-hidden="true">↷</span>
                </button>
              </>
            )}

            <button
              type="button"
              className="fb-btn fb-folio-icon-btn"
              aria-label="Hint"
              disabled={!capabilities.canHint}
              onClick={handleRequestHint}
            >
              <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
                <path
                  d="M10 2.8a5.2 5.2 0 0 0-3.2 9.3c.6.5 1 1.2 1 2h4.4c0-.8.4-1.5 1-2A5.2 5.2 0 0 0 10 2.8zM8 16.5h4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>

            <button
              type="button"
              aria-pressed={saveState.muted}
              aria-label={saveState.muted ? 'Unmute audio' : 'Mute audio'}
              className="fb-btn fb-folio-icon-btn"
              onClick={handleToggleMute}
            >
              {saveState.muted ? (
                <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
                  <path
                    d="M3 8h3.5L11 4.5v11L6.5 12H3V8zm10.5 0l3.5 4m0-4l-3.5 4"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              ) : (
                <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
                  <path
                    d="M3 8h3.5L11 4.5v11L6.5 12H3V8zm10.5-.5a3.5 3.5 0 0 1 0 5m2.3-7.2a6.6 6.6 0 0 1 0 9.4"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              )}
            </button>
          </nav>

          {/* Adaptive Body: Portrait Column (display:contents order 1/2/3) | Landscape Workbench | PC Spread */}
          <div className="fb-landscape-body">
            <section className="fb-stage-shell">
              {viewportMode === 'landscape' && isInsideActiveFolio && (
                <div
                  className="fb-landscape-folio-bar"
                  role="group"
                  aria-label="Active Mini-Book Navigation"
                >
                  <button
                    type="button"
                    data-testid="landscape-folio-prev-btn"
                    className="fb-btn fb-folio-step-btn"
                    aria-label={
                      prevEntry
                        ? `Previous folio page: ${prevEntry.page.shortTitle}`
                        : 'First page in folio'
                    }
                    disabled={!prevEntry}
                    onClick={() =>
                      prevEntry &&
                      navigateToVolumePage(prevEntry.volumeId, prevEntry.page.pageNumber, 'backward')
                    }
                  >
                    <span aria-hidden="true">‹</span>
                  </button>
                  <button
                    type="button"
                    className="fb-btn fb-landscape-folio-pill fb-tabular"
                    aria-expanded={ribbonOpen}
                    aria-label={`${folioStatusText}, ${activePage.shortTitle}. Open page ribbon`}
                    onClick={() => {
                      captureModalTriggerFocus();
                      handlePlayFoley('ui_click');
                      setConfirmResetArmed(false);
                      setRibbonOpen((open) => !open);
                    }}
                  >
                    <span className="fb-folio-page-tag">
                      Folio {activeFolioIndex + 1}/{filteredFolioEntries.length}
                    </span>
                    <span className="fb-landscape-folio-title">· {activePage.shortTitle}</span>
                    <span aria-hidden="true">▾</span>
                  </button>
                  <button
                    type="button"
                    data-testid="landscape-folio-next-btn"
                    className="fb-btn fb-folio-step-btn"
                    aria-label={
                      nextEntry
                        ? `Next folio page: ${nextEntry.page.shortTitle}`
                        : 'Last page in folio'
                    }
                    disabled={!nextEntry}
                    onClick={() =>
                      nextEntry &&
                      navigateToVolumePage(nextEntry.volumeId, nextEntry.page.pageNumber, 'forward')
                    }
                  >
                    <span aria-hidden="true">›</span>
                  </button>
                </div>
              )}
              <div className="fb-desktop-page-header">
                <div className="fb-desktop-title-group">
                  <span
                    className="fb-toc-genre-tag"
                    style={{ color: activeGenre.primary }}
                  >
                    <span>{activeGenre.badge}</span>
                  </span>
                  <span className="fb-toc-ornament" aria-hidden="true">◆</span>
                  <h1 className="fb-desktop-page-title">{activeDisplayTitle}</h1>
                </div>
                <span className="fb-desktop-page-num fb-tabular">
                  {folioStatusText
                    ? `${folioStatusText} · p. ${pageNumPadded}`
                    : `Page ${pageNumPadded} of ${String(manifest.pages.length).padStart(2, '0')}`}
                </span>
              </div>

              <div
                className="fb-stage-canvas-host"
                onClick={(e) => {
                  const target = e.target as HTMLElement | null;
                  const btn = target?.closest('button');
                  const label = btn?.getAttribute('aria-label') ?? '';
                  if (/smudger|blender/i.test(label)) {
                    markBlenderToolUsed();
                    setBlenderToolUsed(true);
                  }
                }}
              >
                {/* Physical Top-Right Paper Dog-Ear Bookmark */}
                <button
                  type="button"
                  className="fb-btn fb-dogear-btn"
                  aria-pressed={isBookmarked}
                  aria-label={isBookmarked ? 'Unfold dog-ear bookmark' : 'Fold dog-ear bookmark'}
                  onClick={handleToggleBookmark}
                >
                  <svg className="fb-dogear-crease" viewBox="0 0 28 28" aria-hidden="true">
                    <polygon
                      points="0,0 28,0 28,28"
                      fill={isBookmarked ? activeGenre.primary : '#EDE6D6'}
                    />
                    <polygon
                      points="0,0 0,28 28,28"
                      fill={isBookmarked ? '#D9CBB2' : '#E5DEC9'}
                      stroke="#1C1B19"
                      strokeWidth="0.9"
                      opacity={isBookmarked ? 1 : 0.7}
                    />
                  </svg>
                </button>

                {/* Mounted Puzzle Component */}
                {puzzleLoadError ? (
                  <div className="fb-editorial-notice">
                    <h2>Page Unavailable</h2>
                    <p>{puzzleLoadError}</p>
                  </div>
                ) : !PuzzleComp ? (
                  <div className="fb-editorial-notice">
                    <h2>{activePage.title}</h2>
                    <p>Puzzle engine &ldquo;{activePage.kind}&rdquo; is being bound to this issue.</p>
                  </div>
                ) : puzzleData === undefined ? (
                  <div className="fb-editorial-notice">
                    <h2>{activePage.shortTitle}</h2>
                    <p>Setting type for Page {pageNumPadded}…</p>
                  </div>
                ) : (
                  <PuzzleComp
                    key={`${activePage.puzzleId}-${pageResetCounter}`}
                    puzzle={puzzleData}
                    savedState={savedEnvelope?.data ?? null}
                    solved={isSolved}
                    viewportMode={viewportMode}
                    keyboardChannel={keyboardChannel}
                    onStateChange={handleStateChange}
                    onKeyboardSpecChange={handleKeyboardSpecChange}
                    onCapabilitiesChange={handleCapabilitiesChange}
                    onContextStripChange={handleContextStripChange}
                    onPlayFoley={handlePlayFoley}
                    onSolved={handleSolved}
                    registerHandle={registerHandle}
                  />
                )}

                {/* Permanent Genre-Tinted SOLVED! Stamp inked directly on the paper corner (omitted on Portrait/Landscape visual plates & active bonus rounds!) */}
                {!suppressFloatingSolvedStamp && (
                  <SolvedStampMark
                    solved={showSolvedStageChrome}
                    phase={celebrationPhase}
                    puzzleKind={activePage.kind}
                    stampLabel={activeMarginalia?.stampLabel}
                  />
                )}
              </div>
            </section>

            {/* Right Open-Margin Workbench (Landscape) / Right Book Page (PC) / display:contents (Portrait) */}
            <aside className="fb-workbench-side" aria-label="Puzzle Controls and Clue Area">
              {contextStrip && (
                <div className="fb-context-strip" role="status" aria-live="polite">
                  <div className="fb-context-body">
                    {contextStrip.label && (
                      <span className="fb-context-label">{contextStrip.label}</span>
                    )}
                    <span>{contextStrip.text}</span>
                  </div>
                  {contextStrip.counter && (
                    <span className="fb-context-counter fb-tabular">{contextStrip.counter}</span>
                  )}
                </div>
              )}

              {showPageMarginalia && activeMarginalia && (
                <div className="fb-page-marginalia-slot">
                  <MarginNote
                    message={activeMarginalia.reaction}
                    speaker={`Royal Pocket Press · ${activeMarginalia.stampLabel}`}
                    tone="praise"
                    accentHex={activeMarginalia.inkAccentHex}
                    onDismiss={() => setMarginNoteDismissed(true)}
                  />
                </div>
              )}

              {/* First-Class Mobile Portrait Undo / Redo / Zoom Utility Bar (Always steady on undo-capable kinds, hidden on non-undo kinds!) */}
              {showPortraitToolsBar && (
                <div
                  className="fb-portrait-tools-strip"
                  role="toolbar"
                  aria-label="Page Edit Controls"
                >
                  {/* Pass 17 [P0-VETO4-V2P04-SOLVED-844]: Hide redundant Undo/Redo in Landscape Admire Bar (left spine already owns them!) */}
                  {supportsUndoRedo && viewportMode !== 'landscape' && (
                    <>
                      <button
                        type="button"
                        className="fb-btn fb-history-btn"
                        aria-label="Undo"
                        disabled={!capabilities.canUndo}
                        onClick={handleUndo}
                      >
                        <span aria-hidden="true">↶</span>
                        <span>Undo</span>
                      </button>
                      <button
                        type="button"
                        className="fb-btn fb-history-btn"
                        aria-label="Redo"
                        disabled={!capabilities.canRedo}
                        onClick={handleRedo}
                      >
                        <span aria-hidden="true">↷</span>
                        <span>Redo</span>
                      </button>
                    </>
                  )}
                  {showShellZoomReset && (
                    <button
                      type="button"
                      className="fb-btn fb-history-btn"
                      onClick={handleZoomReset}
                    >
                      Zoom 1×
                    </button>
                  )}
                </div>
              )}

              {/* Non-Intrusive Single-Row Admire Action Bar (NEVER traps player or wraps onto 2 rows on 390px!) */}
              {showAdmireBar && (
                <div
                  className="fb-admire-bar"
                  data-armed={confirmResetArmed ? 'true' : 'false'}
                  role="toolbar"
                  aria-label="Solved Page Actions"
                >
                  {suppressFloatingSolvedStamp && (
                    <span
                      className="fb-admire-framed-seal"
                      aria-label={`Page status: ${
                        activeMarginalia?.stampLabel ??
                        (activePage.kind === 'coloring' || activePage.kind === 'dot-to-dot'
                          ? 'FRAMED'
                          : 'SOLVED')
                      }`}
                    >
                      ✦{' '}
                      {activeMarginalia?.stampLabel ??
                        (activePage.kind === 'coloring' || activePage.kind === 'dot-to-dot'
                          ? 'FRAMED'
                          : 'SOLVED')}
                    </span>
                  )}

                  {/* Pass 17 [P0-VETO4-V2P04-SOLVED-844]: Hide redundant Undo/Redo in Landscape Admire Bar (left spine already owns them!) */}
                  {supportsUndoRedo && viewportMode !== 'landscape' && (
                    <>
                      <button
                        type="button"
                        className="fb-btn fb-admire-btn fb-admire-btn--icon"
                        aria-label="Undo"
                        disabled={!capabilities.canUndo}
                        onClick={handleUndo}
                      >
                        <span aria-hidden="true">↶</span>
                        <span className="fb-admire-btn-label"> Undo</span>
                      </button>
                      <button
                        type="button"
                        className="fb-btn fb-admire-btn fb-admire-btn--icon"
                        aria-label="Redo"
                        disabled={!capabilities.canRedo}
                        onClick={handleRedo}
                      >
                        <span aria-hidden="true">↷</span>
                        <span className="fb-admire-btn-label"> Redo</span>
                      </button>
                    </>
                  )}

                  <button
                    type="button"
                    className="fb-btn fb-admire-btn fb-admire-btn--reset"
                    data-armed={confirmResetArmed ? 'true' : 'false'}
                    onClick={handleResetPage}
                  >
                    {confirmResetArmed ? 'Tap again to reset' : 'Play Again'}
                  </button>

                  <button
                    type="button"
                    className="fb-btn fb-admire-btn fb-admire-btn--next"
                    onClick={() => {
                      if (nextEntry) {
                        navigateToVolumePage(
                          nextEntry.volumeId,
                          nextEntry.page.pageNumber,
                          'forward',
                        );
                      } else {
                        navigateToToc(1.0);
                      }
                    }}
                  >
                    {nextEntry ? (
                      <>
                        Next<span className="fb-admire-next-word"> Page</span> →
                      </>
                    ) : isInsideActiveFolio ? (
                      'Finish Folio →'
                    ) : (
                      'Gallery →'
                    )}
                  </button>
                </div>
              )}

              <div className="fb-desktop-companion-meta">
                <div className="fb-desktop-briefing-head">
                  <span
                    className="fb-toc-genre-tag"
                    style={{ color: activeGenre.primary }}
                  >
                    {activeGenre.badge}
                  </span>
                  <span className="fb-desktop-briefing-time fb-tabular">
                    ~{activePage.estimatedMinutes} min
                  </span>
                </div>
                <p className="fb-desktop-subtitle">
                  {activeDisplaySubtitle
                    .replace(/Pinch to zoom/g, 'Use +, −, or scroll to zoom')
                    .replace(/pinch to zoom/gi, 'use +, −, or scroll to zoom')
                    .replace(/Pinch-zoom/g, 'Use +, −, or scroll to zoom')
                    .replace(/pinch-zoom/gi, 'scroll or use +, − to zoom')}
                </p>
                <div className="fb-desktop-companion-actions">
                  {showShellZoomReset && (
                    <button
                      type="button"
                      className="fb-btn fb-ribbon-tool-btn"
                      onClick={handleZoomReset}
                    >
                      Reset Zoom (1×)
                    </button>
                  )}
                  <button
                    type="button"
                    className="fb-btn fb-ribbon-tool-btn"
                    onClick={() => {
                      captureModalTriggerFocus();
                      handlePlayFoley('hint_rustle');
                      setHowToPlayOpen(true);
                    }}
                  >
                    ? How to Play
                  </button>
                  {!showAdmireBar && (
                    <button
                      type="button"
                      className="fb-btn fb-ribbon-tool-btn"
                      data-danger={confirmResetArmed ? 'true' : 'false'}
                      onClick={handleResetPage}
                    >
                      {confirmResetArmed ? 'Tap again to reset' : 'Play Again'}
                    </button>
                  )}
                  {isInsideActiveFolio && (
                    <button
                      type="button"
                      data-testid="exit-folio-btn"
                      className="fb-btn fb-ribbon-tool-btn fb-exit-folio-btn"
                      onClick={handleExitFolio}
                    >
                      Exit Folio
                    </button>
                  )}
                </div>
              </div>

              {keyboardSpec.kind !== 'none' && (
                <div className="fb-dock-region">{renderInputDock()}</div>
              )}

              <div className="fb-desktop-companion-meta">
                <div className="fb-desktop-shortcuts" aria-label="Keyboard Shortcuts">
                  {(activePage.kind === 'mini-crossword' ||
                    activePage.kind === 'classic-crossword') && (
                    <>
                      <span className="fb-kbd-hint">
                        <span className="fb-kbd-cap">A–Z</span> Type
                      </span>
                      <span className="fb-kbd-hint">
                        <span className="fb-kbd-cap">Space</span> Pivot
                      </span>
                      <span className="fb-kbd-hint">
                        <span className="fb-kbd-cap">Tab</span> Next Clue
                      </span>
                    </>
                  )}
                  {keyboardSpec.kind === 'qwerty' &&
                    activePage.kind !== 'mini-crossword' &&
                    activePage.kind !== 'classic-crossword' && (
                      <>
                        <span className="fb-kbd-hint">
                          <span className="fb-kbd-cap">A–Z</span> Type
                        </span>
                        {keyboardSpec.primaryActionId === 'ENTER' && (
                          <span className="fb-kbd-hint">
                            <span className="fb-kbd-cap">Enter</span> Submit
                          </span>
                        )}
                        <span className="fb-kbd-hint">
                          <span className="fb-kbd-cap">⌫</span> Erase
                        </span>
                      </>
                    )}
                  {activePage.kind === 'nonogram' && (
                    <>
                      <span className="fb-kbd-hint">
                        <span className="fb-kbd-cap">F</span> Fill
                      </span>
                      <span className="fb-kbd-hint">
                        <span className="fb-kbd-cap">X</span> Mark ×
                      </span>
                    </>
                  )}
                  {activePage.kind === 'sudoku' && (
                    <span className="fb-kbd-hint">
                      <span className="fb-kbd-cap">1–9</span> Digit
                    </span>
                  )}
                  {activePage.kind === 'gilded-calcudoku' && (
                    <>
                      <span className="fb-kbd-hint">
                        <span className="fb-kbd-cap">1–6</span> Digit
                      </span>
                      <span className="fb-kbd-hint">
                        <span className="fb-kbd-cap">⌫</span> Erase
                      </span>
                    </>
                  )}
                  {activePage.kind === 'clockwork-bridges' && (
                    <span className="fb-kbd-hint">
                      <span className="fb-kbd-cap">Click / Drag</span> Span
                    </span>
                  )}
                  {activePage.kind === 'lantern-gallery' && (
                    <span className="fb-kbd-hint">
                      <span className="fb-kbd-cap">Click</span> Lamp / ×
                    </span>
                  )}
                  {activePage.kind === 'cross-wordle' && (
                    <span className="fb-kbd-hint">
                      <span className="fb-kbd-cap">Click 2 Tiles</span> Swap
                    </span>
                  )}
                  {activePage.kind === 'letter-wheel' && (
                    <>
                      <span className="fb-kbd-hint">
                        <span className="fb-kbd-cap">A–Z</span> Spell
                      </span>
                      <span className="fb-kbd-hint">
                        <span className="fb-kbd-cap">Enter</span> Bank
                      </span>
                      <span className="fb-kbd-hint">
                        <span className="fb-kbd-cap">Space</span> Shuffle
                      </span>
                    </>
                  )}
                  {(activePage.kind === 'whats-wrong' ||
                    activePage.kind === 'dot-to-dot' ||
                    activePage.kind === 'coloring' ||
                    activePage.kind === 'spot-the-difference' ||
                    activePage.kind === 'hidden-pictures') && (
                    <>
                      <span className="fb-kbd-hint">
                        <span className="fb-kbd-cap">Scroll</span> Zoom
                      </span>
                      <span className="fb-kbd-hint">
                        <span className="fb-kbd-cap">Drag</span> Pan
                      </span>
                    </>
                  )}
                  <span className="fb-kbd-hint">
                    <span className="fb-kbd-cap">[</span>
                    <span className="fb-kbd-cap">]</span> / <span className="fb-kbd-cap">Alt+←→</span> Flip Page
                  </span>
                  <span className="fb-kbd-hint">
                    <span className="fb-kbd-cap">?</span> Guide
                  </span>
                  {capabilities.canHint && (
                    <span className="fb-kbd-hint">
                      <span className="fb-kbd-cap">Alt+H</span> Hint
                    </span>
                  )}
                  {capabilities.canUndo && (
                    <span className="fb-kbd-hint">
                      <span className="fb-kbd-cap">Ctrl+Z</span> Undo
                    </span>
                  )}
                  {capabilities.canRedo && (
                    <span className="fb-kbd-hint">
                      <span className="fb-kbd-cap">Ctrl+Y</span> Redo
                    </span>
                  )}
                </div>
              </div>

              {/* Desktop Right Sidebar Field Ledger: Discovered Gag Punchlines & Case Clues on Art / Murdle Pages */}
              {viewportMode === 'desktop' &&
                Boolean(puzzleData) &&
                typeof puzzleData === 'object' &&
                !Array.isArray(puzzleData) &&
                (activePage.kind === 'whats-wrong' ||
                  activePage.kind === 'spot-the-difference' ||
                  activePage.kind === 'hidden-pictures' ||
                  activePage.kind === 'murdle') &&
                (() => {
                  const pObj = puzzleData as Record<string, unknown>;
                  const savedRec =
                    savedEnvelope?.data &&
                    typeof savedEnvelope.data === 'object' &&
                    !Array.isArray(savedEnvelope.data)
                      ? (savedEnvelope.data as Record<string, unknown>)
                      : null;

                  if (
                    activePage.kind === 'whats-wrong' ||
                    activePage.kind === 'spot-the-difference'
                  ) {
                    const targets = Array.isArray(pObj.targets)
                      ? (pObj.targets as Array<{ id: string; label: string; caption: string }>)
                      : [];
                    if (targets.length === 0) return null;
                    // Pass 14 [P0-BLOCKER-STALE-SOLVED-AND-SPOILERS]: Strictly bind Field Notes to live active-run foundIds
                    // (NEVER synthesize targets.map on a 0/N replay — zero spoilers!).
                    const rawFound = Array.isArray(savedRec?.foundIds)
                      ? (savedRec.foundIds.filter((x): x is string => typeof x === 'string'))
                      : [];
                    const foundLookup = new Map(targets.map((t) => [t.id, t]));
                    const discovered = [...rawFound]
                      .reverse()
                      .map((id) => foundLookup.get(id))
                      .filter((t): t is { id: string; label: string; caption: string } => Boolean(t));

                    const fieldNotesCopy = getVolumeFieldNotesCopy(
                      activeVolumeId,
                      manifest?.issueNumber,
                    );
                    return (
                      <section
                        className="fb-desktop-field-ledger"
                        aria-label="Discovered Field Notes"
                      >
                        <div className="fb-field-ledger-head">
                          <span className="fb-field-ledger-title">{fieldNotesCopy.title}</span>
                          <span className="fb-field-ledger-count fb-tabular">
                            {discovered.length} / {targets.length}
                          </span>
                        </div>
                        {discovered.length === 0 ? (
                          <p className="fb-field-ledger-empty">
                            {activePage.kind === 'spot-the-difference'
                              ? fieldNotesCopy.spotDiffEmpty
                              : fieldNotesCopy.whatsWrongEmpty}
                          </p>
                        ) : (
                          <ol className="fb-field-ledger-list">
                            {discovered.map((item) => (
                              <li key={item.id} className="fb-field-ledger-item">
                                <span className="fb-field-ledger-label">✦ {item.label}</span>
                                <span className="fb-field-ledger-caption">{item.caption}</span>
                              </li>
                            ))}
                          </ol>
                        )}
                      </section>
                    );
                  }

                  if (activePage.kind === 'hidden-pictures') {
                    const objects = Array.isArray(pObj.objects)
                      ? (pObj.objects as Array<{ id: string; name: string; clue: string }>)
                      : [];
                    if (objects.length === 0) return null;
                    const rawFound = Array.isArray(savedRec?.foundIds)
                      ? (savedRec.foundIds.filter((x): x is string => typeof x === 'string'))
                      : [];
                    // Strictly bind checked curios to active-run foundIds (zero spoilers on 0/N Play Again!)
                    const foundSet = new Set(rawFound);
                    const focusedObjId =
                      typeof savedRec?.focusedObjectId === 'string'
                        ? savedRec.focusedObjectId
                        : null;
                    const activeHintObjId =
                      typeof savedRec?.activeHintObjectId === 'string'
                        ? savedRec.activeHintObjectId
                        : null;
                    const activePeekId =
                      peekedCurioId && !foundSet.has(peekedCurioId)
                        ? peekedCurioId
                        : focusedObjId && !foundSet.has(focusedObjId)
                          ? focusedObjId
                          : activeHintObjId && !foundSet.has(activeHintObjId)
                            ? activeHintObjId
                            : null;
                    const activePeekObj = activePeekId
                      ? (objects.find((o) => o.id === activePeekId) ?? null)
                      : null;
                    return (
                      <section
                        className="fb-desktop-field-ledger fb-desktop-field-ledger--curios"
                        aria-label="Curio Field Notes"
                      >
                        <div className="fb-field-ledger-head">
                          <span className="fb-field-ledger-title">Curio Checklist</span>
                          <span className="fb-field-ledger-count fb-tabular">
                            {foundSet.size} / {objects.length}
                          </span>
                        </div>
                        <ol className="fb-field-ledger-list fb-field-ledger-list--curios">
                          {objects.map((obj) => {
                            const found = foundSet.has(obj.id);
                            const isPeeked = !found && activePeekId === obj.id;
                            return (
                              <li
                                key={obj.id}
                                className="fb-field-ledger-item fb-field-ledger-item--curio"
                                data-checked={found ? 'true' : 'false'}
                                data-peeked={isPeeked ? 'true' : 'false'}
                              >
                                {found ? (
                                  <div className="fb-field-ledger-curio-found-wrap">
                                    <span className="fb-field-ledger-label fb-field-ledger-curio-found">
                                      ✓ {obj.name}
                                    </span>
                                    <span className="fb-field-ledger-caption">{obj.clue}</span>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    className="fb-btn fb-field-ledger-curio-btn"
                                    data-curio-id={obj.id}
                                    data-peeked={isPeeked ? 'true' : 'false'}
                                    aria-expanded={isPeeked}
                                    aria-label={
                                      isPeeked
                                        ? `Hide clue for ${obj.name}`
                                        : `Peek clue for ${obj.name}`
                                    }
                                    onClick={() => {
                                      handlePlayFoley('ui_click');
                                      setPeekedCurioId((prev) =>
                                        prev === obj.id ? null : obj.id,
                                      );
                                    }}
                                  >
                                    <span className="fb-field-ledger-curio-glyph" aria-hidden="true">
                                      {isPeeked ? '◆' : '◇'}
                                    </span>
                                    <span className="fb-field-ledger-curio-name">{obj.name}</span>
                                  </button>
                                )}
                              </li>
                            );
                          })}
                        </ol>
                        {activePeekObj && (
                          <div
                            className="fb-curio-peek-slip"
                            data-testid="curio-clue-peek"
                            role="status"
                            aria-live="polite"
                          >
                            <span className="fb-curio-peek-title">
                              Clue · {activePeekObj.name}
                            </span>
                            <span className="fb-field-ledger-caption">{activePeekObj.clue}</span>
                          </div>
                        )}
                      </section>
                    );
                  }

                  // Murdle Case Dossier Clue Ledger (Pass 34: synced live to activeMurdleCase on Case #02/#03+!)
                  const murdleSource = (activeMurdleCase ?? pObj) as unknown as Record<string, unknown>;
                  const clues = Array.isArray(murdleSource.clues)
                    ? (murdleSource.clues.filter((c): c is string => typeof c === 'string'))
                    : [];
                  if (clues.length === 0) return null;
                  const crossedSet = new Set<number>(
                    Array.isArray(savedRec?.crossedClueIndices)
                      ? (savedRec.crossedClueIndices.filter((n): n is number => typeof n === 'number'))
                      : [],
                  );
                  const caseNum =
                    typeof murdleSource.caseNumber === 'string' && murdleSource.caseNumber
                      ? ` · ${murdleSource.caseNumber}`
                      : '';
                  const epilogue =
                    typeof murdleSource.epilogue === 'string' ? murdleSource.epilogue : '';

                  return (
                    <section
                      className="fb-desktop-field-ledger"
                      aria-label="Case Dossier Clues"
                    >
                      <div className="fb-field-ledger-head">
                        <span className="fb-field-ledger-title">Case Dossier{caseNum}</span>
                        <span className="fb-field-ledger-count fb-tabular">
                          {crossedSet.size} / {clues.length}
                        </span>
                      </div>
                      <ol className="fb-field-ledger-list">
                        {clues.map((clue, idx) => (
                          <li
                            key={idx}
                            className="fb-field-ledger-item"
                            data-checked={crossedSet.has(idx) ? 'true' : 'false'}
                          >
                            <span className="fb-field-ledger-caption">
                              <strong className="fb-tabular">{idx + 1}.</strong> {clue}
                            </span>
                          </li>
                        ))}
                      </ol>
                      {isSolved && epilogue && (
                        <p className="fb-field-ledger-epilogue">✦ {epilogue}</p>
                      )}
                    </section>
                  );
                })()}
            </aside>
          </div>

          {/* Non-blocking Bottom Completion Ribbon (covers dock zone, keeping solved puzzle visible!) */}
          <CompletionRibbon
            phase={celebrationPhase}
            payload={celebrationPayload}
            ribbonDismissed={ribbonDismissed}
            nextPageNumber={nextEntry ? nextEntry.page.pageNumber : null}
            folioProgressLabel={folioStatusText}
            isFolioEnd={isInsideActiveFolio && !nextEntry}
            marginalia={activeMarginalia}
            onAdmire={() => {
              handlePlayFoley('ui_click');
              setRibbonDismissed(true);
            }}
            onFollowUp={handleFollowUp}
            onNextPage={() => {
              if (nextEntry) {
                navigateToVolumePage(nextEntry.volumeId, nextEntry.page.pageNumber, 'forward');
              } else {
                navigateToToc(1.0);
              }
            }}
          />

          {/* Quick Page Ribbon Popover (Tapping p. 01 · ShortTitle ▾) */}
          {ribbonOpen && (
            <div
              className="fb-ribbon-backdrop"
              role="presentation"
              onClick={() => {
                setRibbonOpen(false);
                setConfirmResetArmed(false);
              }}
            >
              <div
                className="fb-ribbon-sheet"
                role="dialog"
                aria-label="Quick Page Ribbon"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => e.stopPropagation()}
              >
                {isInsideActiveFolio && folioStatusText && (
                  <div className="fb-ribbon-folio-bar">
                    <span className="fb-ribbon-folio-meta fb-tabular">
                      ✦ {activeFolioLabel ?? 'Custom Folio'} · {folioStatusText}
                    </span>
                    <button
                      type="button"
                      data-testid="ribbon-exit-folio-btn"
                      className="fb-btn fb-exit-folio-btn"
                      onClick={handleExitFolio}
                    >
                      Exit Folio
                    </button>
                  </div>
                )}

                <div className="fb-ribbon-pages">
                  {navEntries.map((entry) => {
                    const p = entry.page;
                    const pSolved =
                      entry.volumeId === activeVolumeId
                        ? isPageStamped(saveState.puzzles[p.puzzleId])
                        : isPageStamped(loadBookSave(entry.volumeId).puzzles[p.puzzleId]);
                    const pNum = String(p.pageNumber).padStart(2, '0');
                    const isCurrent =
                      entry.volumeId === activeVolumeId && p.puzzleId === activePage.puzzleId;
                    return (
                      <button
                        key={`${entry.volumeId}::${p.puzzleId}`}
                        type="button"
                        className="fb-btn fb-ribbon-page-btn"
                        data-active={isCurrent ? 'true' : 'false'}
                        onClick={() => navigateToVolumePage(entry.volumeId, p.pageNumber)}
                      >
                        <span className="fb-tabular" style={{ opacity: 0.7 }}>
                          {navSpansMultipleVolumes ? `${entry.volumeBadge} · ${pNum}` : pNum}
                        </span>
                        <span style={{ flex: 1 }}>{p.shortTitle}</span>
                        {pSolved && (
                          <span style={{ color: 'var(--vermilion)', fontWeight: 700 }}>✓</span>
                        )}
                      </button>
                    );
                  })}
                </div>

                <div className="fb-ribbon-tools">
                  {supportsUndoRedo && (
                    <button
                      type="button"
                      className="fb-btn fb-ribbon-tool-btn"
                      disabled={!capabilities.canUndo}
                      onClick={() => {
                        handleUndo();
                        setRibbonOpen(false);
                      }}
                    >
                      ↶ Undo
                    </button>
                  )}

                  {showShellZoomReset && (
                    <button
                      type="button"
                      className="fb-btn fb-ribbon-tool-btn"
                      onClick={handleZoomReset}
                    >
                      Zoom 1×
                    </button>
                  )}

                  <button
                    type="button"
                    className="fb-btn fb-ribbon-tool-btn"
                    onClick={handleToggleBookmark}
                  >
                    {isBookmarked ? 'Unmark Ear' : 'Dog-Ear'}
                  </button>

                  <button
                    type="button"
                    className="fb-btn fb-ribbon-tool-btn"
                    onClick={() => {
                      handlePlayFoley('ui_click');
                      setRibbonOpen(false);
                      setPrefsOpen(true);
                    }}
                  >
                    Audio &amp; Comfort
                  </button>

                  <button
                    type="button"
                    className="fb-btn fb-ribbon-tool-btn"
                    data-danger={confirmResetArmed ? 'true' : 'false'}
                    onClick={handleResetPage}
                  >
                    {confirmResetArmed ? 'Tap again to reset' : 'Play Again'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </article>
      </div>
      {renderSharedDrawers()}
    </main>
  );
};
