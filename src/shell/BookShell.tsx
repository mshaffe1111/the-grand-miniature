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
  type PuzzleCapabilities,
  type PuzzleEngineHandle,
  type PuzzleKind,
  type PuzzlePageProps,
  type PuzzleSolvedPayload,
  type SavedPuzzleEnvelope,
  type ShellKeyboardSpec,
  type ViewportMode,
  type VolumeManifest,
  type VolumePageRef,
} from '../contracts/puzzle';
import { CELEBRATION_TIMING } from '../contracts/tokens';
import { DEFAULT_BOOK_THEME, type BookThemeId } from './bookThemes';
import { CoverView } from './CoverView';
import {
  DEFAULT_FOLIO_FILTER,
  GAME_MODE_CATALOG,
  pageMatchesFolioFilter,
  type FolioFilterPreference,
} from './gameModeCatalog';
import { getGenreTheme } from './genreTheme';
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
  loadBookSave,
  saveBookSave,
  setActiveVolumeId,
  type BookSaveState,
  type MotionPreference,
} from './storage';
import { TocSheet } from './TocSheet';
import { captureInitialBuildId } from './updateCheck';
import { findPageMarginalia } from './vaultContent';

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
  // Coloring & dot-to-dot plates may stay at 0% coverage in Free Color after framing — never treat as replay reset!
  if (kind === 'coloring' || kind === 'dot-to-dot') return false;
  if (progressPercent <= 0) return true;
  if (!nextState || typeof nextState !== 'object' || Array.isArray(nextState)) return false;
  const nextObj = nextState as Record<string, unknown>;
  if (nextObj.status === 'playing') {
    if (Array.isArray(nextObj.guesses) && nextObj.guesses.length === 0) return true;
    const prevObj =
      prevEnv.data && typeof prevEnv.data === 'object' && !Array.isArray(prevEnv.data)
        ? (prevEnv.data as Record<string, unknown>)
        : null;
    if (
      prevObj &&
      typeof nextObj.entryIndex === 'number' &&
      typeof prevObj.entryIndex === 'number' &&
      nextObj.entryIndex !== prevObj.entryIndex
    ) {
      return true;
    }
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

  useEffect(() => {
    const syncViewport = () => {
      const { width, height } = getViewportDimensions();
      setViewportMode(computeViewportMode(width, height));
      if (height > 0 && typeof document !== 'undefined') {
        document.documentElement.style.setProperty('--app-dvh', `${height}px`);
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

  // Optional cotton-rag paper texture upgrade via resolveAssetUrl (zero broken CSS image)
  useEffect(() => {
    if (typeof window === 'undefined' || typeof Image === 'undefined') return;
    let cancelled = false;
    const url = resolveAssetUrl('./assets/textures/paper-grain.png');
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
    (propManifest && propManifest.volumeId === activeVolumeId ? propManifest : propManifest ?? null);

  const [manifest, setManifest] = useState<VolumeManifest | null>(initialResolvedManifest);
  const [manifestError, setManifestError] = useState<string | null>(null);

  useEffect(() => {
    const preloadedForVol = volumeManifests?.[activeVolumeId];
    if (preloadedForVol) {
      setManifest(preloadedForVol);
      setManifestError(null);
      return;
    }
    if (propManifest && (!activeVolumeRef || propManifest.volumeId === activeVolumeId)) {
      setManifest(propManifest);
      setManifestError(null);
      return;
    }

    let cancelled = false;
    const url = resolveAssetUrl(effectiveManifestUrl);
    fetch(url, { cache: 'default' })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<VolumeManifest>;
      })
      .then((loaded) => {
        if (!cancelled) {
          setManifest(loaded);
          setManifestError(null);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setManifestError('Could not load issue manifest.');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [activeVolumeId, activeVolumeRef, effectiveManifestUrl, propManifest, volumeManifests]);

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

  // Puzzle JSON data cache
  const [puzzleCache, setPuzzleCache] = useState<Record<string, unknown>>(
    () => preloadedPuzzles ?? {},
  );
  const [puzzleLoadError, setPuzzleLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (preloadedPuzzles) {
      setPuzzleCache((prev) => ({ ...prev, ...preloadedPuzzles }));
    }
  }, [preloadedPuzzles]);

  const activePage: VolumePageRef | null = useMemo(() => {
    if (!manifest || manifest.pages.length === 0) return null;
    return (
      manifest.pages.find((p) => p.pageNumber === activePageNumber) ??
      manifest.pages[0] ??
      null
    );
  }, [manifest, activePageNumber]);

  // Fetch active page JSON when needed
  useEffect(() => {
    if (view !== 'page' || !activePage) return;
    if (puzzleCache[activePage.puzzleId] !== undefined) {
      setPuzzleLoadError(null);
      return;
    }

    let cancelled = false;
    setPuzzleLoadError(null);
    const url = resolveAssetUrl(activePage.dataUrl);
    fetch(url, { cache: 'default' })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data: unknown) => {
        if (!cancelled) {
          setPuzzleCache((prev) => ({ ...prev, [activePage.puzzleId]: data }));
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
  }, [view, activePage, puzzleCache]);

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
    return () => {
      clearCelebrationTimers();
      if (pendingFlushRef.current !== null) {
        window.clearTimeout(pendingFlushRef.current);
        saveBookSave(saveStateRef.current, activeVolumeIdRef.current);
      }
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

  const navigateToToc = useCallback(
    (pitchRate = 0.96) => {
      resetTransientPageState();
      handlePlayFoley('page_flip', { pitchRate });
      setView('toc');
    },
    [handlePlayFoley, resetTransientPageState],
  );

  const navigateToCover = useCallback(() => {
    resetTransientPageState();
    handlePlayFoley('page_flip', { pitchRate: 0.96 });
    setView('cover');
  }, [handlePlayFoley, resetTransientPageState]);

  const handleSelectVolume = useCallback(
    (nextVolumeId: string, targetView: 'cover' | 'toc' = 'cover') => {
      const cleanId = nextVolumeId.trim();
      if (!cleanId || cleanId === activeVolumeIdRef.current) return;
      const targetVol = publishedVolumes.find((v) => v.volumeId === cleanId);
      if (!targetVol && !volumeManifests?.[cleanId]) return;

      // Flush any throttled save to outgoing volume BEFORE switching keys!
      if (pendingFlushRef.current !== null) {
        window.clearTimeout(pendingFlushRef.current);
        pendingFlushRef.current = null;
        saveBookSave(saveStateRef.current, activeVolumeIdRef.current);
      }

      const prevGlobalPrefs = {
        muted: saveStateRef.current.muted,
        volume: saveStateRef.current.volume,
        reducedMotion: saveStateRef.current.reducedMotion,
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
        folioFilter: carriedFilter ?? loaded.folioFilter,
      };
      saveStateRef.current = merged;
      saveBookSave(merged, cleanId);
      setSaveState(merged);

      resetTransientPageState();
      setFolioFallbackNotice(null);
      setKeepsakeOpen(false);
      setManifest(volumeManifests?.[cleanId] ?? null);
      setPuzzleCache(preloadedPuzzles ?? {});
      setPuzzleLoadError(null);
      setActivePageNumber(merged.activePageNumber ?? 1);
      setView(targetView);
      handlePlayFoley('page_flip', { pitchRate: 0.98 });
      const issueLabel = targetVol
        ? `Issue No. ${String(targetVol.issueNumber).padStart(2, '0')}: ${targetVol.subtitle || targetVol.title}`
        : cleanId;
      setLiveAnnouncement(`Opened ${issueLabel}.`);
    },
    [handlePlayFoley, preloadedPuzzles, publishedVolumes, resetTransientPageState, volumeManifests],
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
      if (!activePage) return;
      const now = Date.now();
      const deltaMs = Math.max(0, now - pageStartMsRef.current);
      pageStartMsRef.current = now;

      const puzzleId = activePage.puzzleId;
      const kind = activePage.kind;
      const prevEnv = saveStateRef.current.puzzles[puzzleId];
      const explicitUndoRevert = userExplicitlyRevertedRef.current;
      userExplicitlyRevertedRef.current = false;

      // QA Round 8 [P0-BLOCKER-PROGRESS-WIPE & P0-BLOCKER-P12-PROGRESS]:
      // 1. ONLY explicit player Undo (via handleUndo) dropping below 100% can un-solve a solved page!
      // 2. Starting a bonus/replay round (Play Another Word, Next Phrase, Bonus Board, Next Case) clears
      //    the stage celebration overlay (activeReplaySession = true) while PERMANENTLY preserving
      //    solved: true, progressPercent: 100, Stamped ✓, and Brass Vault Seals!
      // 3. Post-frame coloring strokes or partial-coverage updates NEVER revoke solved: true or drop to 99%!
      const undoneBelowComplete =
        Boolean(prevEnv?.solved) && explicitUndoRevert && progressPercent < 100;
      const freshReplay =
        !undoneBelowComplete && isFreshReplayStart(prevEnv, nextState, progressPercent, kind);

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
          const updatedEnv: SavedPuzzleEnvelope<unknown> = {
            stateVersion: 1,
            puzzleId,
            kind,
            solved: false,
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

        commitSaveImmediate((prev) => {
          const existing = prev.puzzles[puzzleId];
          const bookmarked = Boolean(prev.bookmarks[puzzleId] || existing?.bookmarked);
          const preservedEnv: SavedPuzzleEnvelope<unknown> = {
            stateVersion: 1,
            puzzleId,
            kind,
            solved: true,
            solvedAtIso: existing?.solvedAtIso ?? new Date().toISOString(),
            bookmarked,
            elapsedMs: existing?.elapsedMs ?? 0,
            hintsUsed: existing?.hintsUsed ?? 0,
            progressPercent: 100,
            data: nextState,
          };
          return {
            ...prev,
            puzzles: { ...prev.puzzles, [puzzleId]: preservedEnv },
          };
        });
        return;
      }

      commitSaveThrottled((prev) => {
        const existing = prev.puzzles[puzzleId];
        const bookmarked = Boolean(prev.bookmarks[puzzleId] || existing?.bookmarked);
        const lost = isLostPuzzleState(nextState);
        // EXT-03 & P0-BLOCKER-P12-PROGRESS: Once solved, stay locked at solved: true & progressPercent: 100!
        // Never store 100% progress on an unsolved or lost game!
        const rawClamped = Math.max(0, Math.min(100, Math.round(progressPercent)));
        const safeProgress = existing?.solved
          ? 100
          : lost
            ? 0
            : Math.min(99, rawClamped);
        const envelope: SavedPuzzleEnvelope<unknown> = {
          stateVersion: 1,
          puzzleId,
          kind,
          solved: existing?.solved ?? false,
          solvedAtIso: existing?.solvedAtIso,
          bookmarked,
          elapsedMs: (existing?.elapsedMs ?? 0) + (existing?.solved ? 0 : deltaMs),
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
        const solvedEnv: SavedPuzzleEnvelope<unknown> = {
          stateVersion: 1,
          puzzleId: activePage.puzzleId,
          kind: activePage.kind,
          solved: true,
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

    clearCelebrationTimers();
    setCelebrationPhase('idle');
    setCelebrationPayload(null);
    setRibbonDismissed(false);
    setMarginNoteDismissed(false);
    setConfirmResetArmed(false);
    setRibbonOpen(false);
    handlePlayFoley('page_flip', { pitchRate: 0.92 });

    // EXT-03: Clear saved envelope FIRST, then force clean puzzle remount + handle reset so zero stale solved state survives!
    commitSaveImmediate((prev) => {
      const nextPuzzles = { ...prev.puzzles };
      delete nextPuzzles[activePage.puzzleId];
      return { ...prev, puzzles: nextPuzzles };
    });
    engineHandleRef.current?.reset();
    setPageResetCounter((n) => n + 1);
  }, [activePage, clearCelebrationTimers, commitSaveImmediate, confirmResetArmed, handlePlayFoley]);

  const handleFollowUp = useCallback(
    (actionId: string) => {
      setRibbonDismissed(true);
      setCelebrationPhase('idle');
      handlePlayFoley('pencil_tap');
      engineHandleRef.current?.triggerFollowUp?.(actionId);
    },
    [handlePlayFoley],
  );

  // Cross-volume safety guard: never strand a player on an empty filtered view when switching issues!
  // If the newly opened volume has 0 pages matching the active Mood/Custom Folio filter, reset cleanly to 'all'
  // and surface a subtle status notice.
  useEffect(() => {
    if (!manifest || manifest.pages.length === 0) return;
    if (saveState.folioFilter.mode === 'all') return;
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
  }, [manifest, saveState.folioFilter, commitSaveImmediate]);

  // Active Custom Folio / Mood Filter sequence (routes Prev/Next strictly within folio when active; 100% untouched in All mode!)
  const canFilterIssue = Boolean(manifest && manifest.pages.length > 5);
  const isFolioFiltered = canFilterIssue && saveState.folioFilter.mode !== 'all';

  const filteredFolioPages = useMemo(() => {
    if (!manifest) return [];
    if (!isFolioFiltered) return manifest.pages;
    const matched = manifest.pages.filter((p) =>
      pageMatchesFolioFilter(p, saveState.folioFilter),
    );
    return matched.length > 0 ? matched : manifest.pages;
  }, [manifest, isFolioFiltered, saveState.folioFilter]);

  const activeFolioLabel = useMemo(() => {
    if (!isFolioFiltered) return null;
    if (saveState.folioFilter.mode === 'custom') {
      if (saveState.folioFilter.activePresetId) {
        const preset = GAME_MODE_CATALOG.folioPresets.find(
          (p) => p.id === saveState.folioFilter.activePresetId,
        );
        if (preset) return preset.title;
      }
      return 'Custom Folio';
    }
    const mood = GAME_MODE_CATALOG.moods.find((m) => m.id === saveState.folioFilter.mode);
    return mood ? mood.title : 'Custom Folio';
  }, [isFolioFiltered, saveState.folioFilter]);

  const activeFolioIndex = useMemo(() => {
    if (!isFolioFiltered || !activePage) return -1;
    return filteredFolioPages.findIndex((p) => p.pageNumber === activePage.pageNumber);
  }, [isFolioFiltered, activePage, filteredFolioPages]);

  const isInsideActiveFolio = isFolioFiltered && activeFolioIndex >= 0;
  const navPages = useMemo(
    () => (isInsideActiveFolio ? filteredFolioPages : (manifest?.pages ?? [])),
    [isInsideActiveFolio, filteredFolioPages, manifest],
  );
  const folioStatusText = isInsideActiveFolio
    ? `Folio ${activeFolioIndex + 1} of ${filteredFolioPages.length}`
    : null;

  // Page neighbors (strictly inside filtered folio when active; full issue when in All mode)
  const pageIndex = useMemo(() => {
    if (!activePage || navPages.length === 0) return -1;
    return navPages.findIndex((p) => p.pageNumber === activePage.pageNumber);
  }, [navPages, activePage]);

  const prevPage = pageIndex > 0 ? navPages[pageIndex - 1] ?? null : null;
  const nextPage =
    pageIndex >= 0 && pageIndex < navPages.length - 1
      ? navPages[pageIndex + 1] ?? null
      : null;

  // Global Escape handler across ALL views (Cover, TOC, Page) for open modal sheets
  useEffect(() => {
    if (!howToPlayOpen && !keepsakeOpen && !prefsOpen && !ribbonOpen) return;
    const onEscape = (e: KeyboardEvent) => {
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
  }, [howToPlayOpen, keepsakeOpen, prefsOpen, ribbonOpen]);

  // Global physical PC / hardware keyboard listener feeding KeyboardInputChannel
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

      if (e.ctrlKey || e.metaKey || e.altKey) return;

      // Page turn shortcuts
      if (e.key === '[' && prevPage) {
        e.preventDefault();
        navigateToPage(prevPage.pageNumber, 'backward');
        return;
      }
      if (e.key === ']' && nextPage) {
        e.preventDefault();
        navigateToPage(nextPage.pageNumber, 'forward');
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
          e.preventDefault();
          handlePlayFoley('pencil_tap');
          keyboardChannel.emit({ type: 'logic-digit', value: Number(e.key) });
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
    prevPage,
    nextPage,
    keyboardSpec,
    keyboardChannel,
    capabilities.canUndo,
    capabilities.canRedo,
    handleUndo,
    handleRedo,
    handlePlayFoley,
    navigateToPage,
  ]);

  // Derived Cover & TOC helpers
  const solvedCount = useMemo(() => {
    if (!manifest) return 0;
    return manifest.pages.filter((p) => saveState.puzzles[p.puzzleId]?.solved).length;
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

  const handleVaultCracked = useCallback(() => {
    handlePlayFoley('stamp_slam');
    window.setTimeout(() => {
      handlePlayFoley('success_chime', { volume: 0.9 });
    }, 180);
    setLiveAnnouncement(
      'THE GRAND BELLTOWER CHIMES! Golden Escapement Keepsake Stamp unlocked.',
    );
    commitSaveImmediate((prev) => ({
      ...prev,
      vaultCracked: true,
    }));
  }, [commitSaveImmediate, handlePlayFoley]);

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
          activeVolumeId={activeVolumeId}
          onSelectVolume={(volId) => handleSelectVolume(volId, 'cover')}
          vaultCracked={saveState.vaultCracked}
          blenderToolUsed={blenderToolUsed}
          sessionSolvedCount={sessionSolvedCount}
          onVaultUnsealedOpen={() => handlePlayFoley('success_chime', { volume: 0.75 })}
          onVaultCracked={handleVaultCracked}
          onPlayFoley={handlePlayFoley}
          onSelectPage={(page) => {
            setKeepsakeOpen(false);
            navigateToPage(page.pageNumber, 'forward');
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
          onSetMuted={handleSetMuted}
          onSetVolume={handleSetVolume}
          onSetReducedMotion={handleSetReducedMotion}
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
      >
        <CoverView
          manifest={manifest}
          solvedCount={solvedCount}
          resumePage={resumePage}
          muted={saveState.muted}
          publishedVolumes={publishedVolumes}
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
            handlePlayFoley('hint_rustle');
            setKeepsakeOpen(true);
          }}
          onOpenPreferences={() => {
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
      >
        <TocSheet
          manifest={manifest}
          puzzles={saveState.puzzles}
          bookmarks={saveState.bookmarks}
          puzzleCache={puzzleCache}
          muted={saveState.muted}
          publishedVolumes={publishedVolumes}
          activeVolumeId={activeVolumeId}
          onSelectVolume={(volId) => handleSelectVolume(volId, 'toc')}
          folioFilter={saveState.folioFilter}
          folioFallbackNotice={folioFallbackNotice}
          onDismissFolioNotice={() => setFolioFallbackNotice(null)}
          onFolioFilterChange={handleFolioFilterChange}
          onLaunchFolio={(startPage) => navigateToPage(startPage.pageNumber, 'forward')}
          onSelectPage={(page) => navigateToPage(page.pageNumber, 'forward')}
          onBackToCover={navigateToCover}
          onOpenKeepsake={() => {
            handlePlayFoley('hint_rustle');
            setKeepsakeOpen(true);
          }}
          onOpenPreferences={() => {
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
  const isSolved = Boolean(savedEnvelope?.solved);
  const isBookmarked = Boolean(
    saveState.bookmarks[activePage.puzzleId] || savedEnvelope?.bookmarked,
  );
  const puzzleData = puzzleCache[activePage.puzzleId];
  const PuzzleComp = registry[activePage.kind];
  const pageNumPadded = String(activePage.pageNumber).padStart(2, '0');
  const activeGenre = getGenreTheme(activePage.kind);
  const activeMarginalia = findPageMarginalia(activePage.puzzleId, activePage.pageNumber);
  const isPortraitViewport =
    viewportMode === 'portrait' || viewportMode === 'portrait-tight';
  const showCompletionRibbon =
    celebrationPhase === 'ribbon' && celebrationPayload !== null && !ribbonDismissed;
  const isPlayingBonusRound =
    isSolved &&
    Boolean(
      savedEnvelope?.data &&
        typeof savedEnvelope.data === 'object' &&
        !Array.isArray(savedEnvelope.data) &&
        (savedEnvelope.data as Record<string, unknown>).status === 'playing',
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
  // On Portrait & Landscape illustrated visual plates (coloring, dot-to-dot, whats-wrong, spot-the-difference, hidden-pictures),
  // never float SOLVED! over artwork edges, zoom/palette dock corners, or swatches; render an inline seal cleanly inside the Admire Action Bar!
  const suppressFloatingSolvedStamp =
    (isPortraitViewport || viewportMode === 'landscape') && ART_VISUAL_KINDS.has(activePage.kind);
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
              disabled={!prevPage}
              onClick={() => prevPage && navigateToPage(prevPage.pageNumber, 'backward')}
            >
              ‹ Prev
            </button>
            <button
              type="button"
              className="fb-btn fb-desk-ribbon-btn"
              disabled={!nextPage}
              onClick={() => nextPage && navigateToPage(nextPage.pageNumber, 'forward')}
            >
              Next ›
            </button>
          </div>

          <div className="fb-desk-chrome-group">
            <button
              type="button"
              className="fb-btn fb-desk-ribbon-btn"
              aria-label="How to Play"
              onClick={() => {
                handlePlayFoley('hint_rustle');
                setHowToPlayOpen(true);
              }}
            >
              ? Guide
            </button>
            <button
              type="button"
              className="fb-btn fb-desk-ribbon-btn"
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
                  disabled={!capabilities.canUndo}
                  onClick={handleUndo}
                >
                  ↶ Undo
                </button>
                <button
                  type="button"
                  className="fb-btn fb-desk-ribbon-btn"
                  aria-label="Redo"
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
          aria-label={`Page ${pageNumPadded}: ${activePage.title}`}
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

            <button
              type="button"
              className="fb-btn fb-folio-center"
              aria-expanded={ribbonOpen}
              aria-label={
                folioStatusText
                  ? `${folioStatusText}, Page ${pageNumPadded}, ${activePage.shortTitle}. Open page ribbon`
                  : `Page ${pageNumPadded}, ${activePage.shortTitle}. Open page ribbon`
              }
              onClick={() => {
                handlePlayFoley('ui_click');
                setConfirmResetArmed(false);
                setRibbonOpen((open) => !open);
              }}
            >
              <span className="fb-folio-page-tag fb-tabular">
                {isInsideActiveFolio
                  ? `Folio ${activeFolioIndex + 1}/${filteredFolioPages.length} ·`
                  : `p. ${pageNumPadded} ·`}
              </span>
              <span className="fb-folio-title">{activePage.shortTitle}</span>
              <span aria-hidden="true" style={{ fontSize: 13, opacity: 0.72 }}>
                ▾
              </span>
            </button>

            <div className="fb-folio-actions">
              <button
                type="button"
                className="fb-btn fb-folio-icon-btn fb-howto-trigger"
                aria-label="How to Play"
                onClick={() => {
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
                handlePlayFoley('ui_click');
                setConfirmResetArmed(false);
                setRibbonOpen((open) => !open);
              }}
            >
              <span>
                {isInsideActiveFolio
                  ? `${activeFolioIndex + 1}/${filteredFolioPages.length}`
                  : `p.${pageNumPadded}`}
              </span>
              <span style={{ fontSize: 13 }}>▾</span>
            </button>

            <button
              type="button"
              className="fb-btn fb-folio-icon-btn fb-howto-trigger"
              aria-label="How to Play"
              onClick={() => {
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
              <div className="fb-desktop-page-header">
                <div className="fb-desktop-title-group">
                  <span
                    className="fb-toc-genre-tag"
                    style={{ color: activeGenre.primary }}
                  >
                    <span>{activeGenre.badge}</span>
                  </span>
                  <span className="fb-toc-ornament" aria-hidden="true">◆</span>
                  <h1 className="fb-desktop-page-title">{activePage.title}</h1>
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
                  {supportsUndoRedo && (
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
                      aria-label={`Page status: ${activeMarginalia?.stampLabel ?? 'FRAMED'}`}
                    >
                      ✦ {activeMarginalia?.stampLabel ?? 'FRAMED'}
                    </span>
                  )}

                  {supportsUndoRedo && (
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
                      if (nextPage) {
                        navigateToPage(nextPage.pageNumber, 'forward');
                      } else {
                        navigateToToc(1.0);
                      }
                    }}
                  >
                    {nextPage ? (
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
                  {activePage.subtitle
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
                    <span className="fb-kbd-cap">]</span> Flip Page
                  </span>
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
                    const rawFound = Array.isArray(savedRec?.foundIds)
                      ? (savedRec.foundIds.filter((x): x is string => typeof x === 'string'))
                      : [];
                    const effectiveFound =
                      rawFound.length > 0
                        ? rawFound
                        : isSolved
                          ? targets.map((t) => t.id)
                          : [];
                    const foundLookup = new Map(targets.map((t) => [t.id, t]));
                    const discovered = [...effectiveFound]
                      .reverse()
                      .map((id) => foundLookup.get(id))
                      .filter((t): t is { id: string; label: string; caption: string } => Boolean(t));

                    return (
                      <section
                        className="fb-desktop-field-ledger"
                        aria-label="Discovered Field Notes"
                      >
                        <div className="fb-field-ledger-head">
                          <span className="fb-field-ledger-title">Watchmaker&rsquo;s Field Notes</span>
                          <span className="fb-field-ledger-count fb-tabular">
                            {discovered.length} / {targets.length}
                          </span>
                        </div>
                        {discovered.length === 0 ? (
                          <p className="fb-field-ledger-empty">
                            {activePage.kind === 'spot-the-difference'
                              ? 'Spot a difference between Plate A and Plate B to log the horology note here.'
                              : 'Spot an absurdity on the plate to ink its punchline note here.'}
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
                    const foundSet = new Set(
                      rawFound.length > 0 ? rawFound : isSolved ? objects.map((o) => o.id) : [],
                    );
                    return (
                      <section
                        className="fb-desktop-field-ledger"
                        aria-label="Curio Field Notes"
                      >
                        <div className="fb-field-ledger-head">
                          <span className="fb-field-ledger-title">Curio Checklist</span>
                          <span className="fb-field-ledger-count fb-tabular">
                            {foundSet.size} / {objects.length}
                          </span>
                        </div>
                        <ol className="fb-field-ledger-list">
                          {objects.map((obj) => {
                            const found = foundSet.has(obj.id);
                            return (
                              <li
                                key={obj.id}
                                className="fb-field-ledger-item"
                                data-checked={found ? 'true' : 'false'}
                              >
                                <span className="fb-field-ledger-label">
                                  {found ? '✓' : '◇'} {obj.name}
                                </span>
                                <span className="fb-field-ledger-caption">{obj.clue}</span>
                              </li>
                            );
                          })}
                        </ol>
                      </section>
                    );
                  }

                  // Murdle Case Dossier Clue Ledger
                  const clues = Array.isArray(pObj.clues)
                    ? (pObj.clues.filter((c): c is string => typeof c === 'string'))
                    : [];
                  if (clues.length === 0) return null;
                  const crossedSet = new Set<number>(
                    Array.isArray(savedRec?.crossedClueIndices)
                      ? (savedRec.crossedClueIndices.filter((n): n is number => typeof n === 'number'))
                      : [],
                  );
                  const caseNum =
                    typeof pObj.caseNumber === 'string' && pObj.caseNumber
                      ? ` · ${pObj.caseNumber}`
                      : '';
                  const epilogue = typeof pObj.epilogue === 'string' ? pObj.epilogue : '';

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
            nextPageNumber={nextPage ? nextPage.pageNumber : null}
            folioProgressLabel={folioStatusText}
            isFolioEnd={isInsideActiveFolio && !nextPage}
            marginalia={activeMarginalia}
            onAdmire={() => {
              handlePlayFoley('ui_click');
              setRibbonDismissed(true);
            }}
            onFollowUp={handleFollowUp}
            onNextPage={() => {
              if (nextPage) {
                navigateToPage(nextPage.pageNumber, 'forward');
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
                  {navPages.map((p) => {
                    const pSolved = Boolean(saveState.puzzles[p.puzzleId]?.solved);
                    const pNum = String(p.pageNumber).padStart(2, '0');
                    return (
                      <button
                        key={p.puzzleId}
                        type="button"
                        className="fb-btn fb-ribbon-page-btn"
                        data-active={p.pageNumber === activePage.pageNumber ? 'true' : 'false'}
                        onClick={() => navigateToPage(p.pageNumber)}
                      >
                        <span className="fb-tabular" style={{ opacity: 0.7 }}>
                          {pNum}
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
