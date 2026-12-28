/**
 * AdultColoringCanvas — Shared 60 FPS Tactile Hand-Coloring Studio Canvas.
 * Powers Free Color mode on BOTH Page 3 (Dot-to-Dot -> Free Color) and Page 12 (Adult Coloring).
 *
 * Layer Stack (strictly protected):
 *   1. Warm Cotton-Rag Paper (#F7F3E9)
 *   2. User Hand-Paint RGBA Canvas (Pencil / Crayon / Wash / Paper Smudger / Colorless Blender / Eraser)
 *   3. Crisp Black Ink Line-Art PNG (mixBlendMode: 'multiply', pointerEvents: 'none') STRICTLY ON TOP
 *
 * Zero-Overlap Ergonomics:
 *   - Top Brush Bar clears top-right .fb-dogear-btn with 48px right safe zone (GT-09-B)
 *   - Zoom controls (-, 1x, +) dock strictly OUTSIDE the artwork viewport (P0-OVERLAP / GT-09-C)
 *   - Explicit 1-tap >=44x44px Undo & Redo buttons synced with Shell history (GT-09-A)
 *   - Full 16-Color Studio Artist Watercolor Tin (2x8 pans, zero swatch #8 clipping, GT-09-D)
 *   - Split Artist Workbench on Mobile Landscape (844x390)
 */

import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import {
  PRINT_PALETTE,
  PRINT_TYPOGRAPHY,
  resolveAssetUrl,
  VIEWPORT_BUDGETS,
  type ColoringPlateData,
  type ColoringSwatch,
  type FoleyCueId,
  type FoleyPlayOptions,
  type ViewportMode,
} from '../../contracts';
import {
  InteractivePaperViewport,
  type InteractivePaperViewportHandle,
  type ViewportPointInfo,
} from '../shared/InteractivePaperViewport';
import {
  BrushStudioSurface,
  exportStudioCanvasDataUrl,
  getBrushRadiusPx,
  type BrushMedium,
  type BrushSizeId,
  type DirtyRect,
  type InkComponentMapResult,
  type PaintedCoverageSummary,
} from './brushEngine';

export interface AdultColoringCanvasHandle {
  undo(): boolean;
  redo(): boolean;
  clearPaint(): void;
  resetZoom(): void;
  exportSnapshot(): {
    paintDataUrl: string;
    artworkDataUrl: string;
    coverage: PaintedCoverageSummary;
  };
}

export interface AdultColoringCanvasProps {
  puzzle: ColoringPlateData;
  /** Canonical viewport mode from BookShell so 844x390 Landscape ALWAYS mounts Split Artist Workbench! */
  viewportMode?: ViewportMode;
  /** Canonical page ID used for Studio Keepsake storage key `gm_artwork_<pageId>` */
  keepsakePageId: string;
  /** Full 16-color Curated Studio Artist Palette */
  studioPalette: ColoringSwatch[];
  /** Currently selected swatch index in studioPalette */
  activeColorIndex: number;
  /** Currently selected pigment hex */
  activeColorHex: string;
  /** Decoded 24-bit RGB regionId lookup buffer (legacy fallback & region stats) */
  regionIdBuf: Int32Array | null;
  /** Pixel-exact 4-connected Ink-Component map (inkAlpha < 128) for leak-free Lines-On containment */
  inkComponentMap?: InkComponentMapResult | null;
  mapDims: { w: number; h: number };
  inkImg: HTMLImageElement | null;
  assetsReady: boolean;
  assetsError: boolean;
  /** Optional shared live surface owned by ColoringView so Free <-> By # toggles stay 100% lossless & synchronous */
  sharedSurfaceRef?: React.MutableRefObject<BrushStudioSurface | null>;
  /** Saved transparent hand-paint layer restored on reload */
  initialPaintDataUrl?: string | null;
  /** Canonical plate geometry signature paired with Studio Keepsake localStorage entries */
  plateSignature?: string;
  /** Already framed/solved state (NEVER freezes the canvas — players can always keep painting!) */
  isFramed: boolean;
  /** Optional embedded alternate mode toggle (e.g. '← Dots' / 'Ink Lines') */
  alternateModeLabel?: string;
  onAlternateModeRequest?: () => void;
  /** Optional Page 3 Two-Option Reset hooks (Reset Coloring vs Start Over from Dot 1) */
  onResetColoringOnly?: () => void;
  onFullPageReset?: () => void;
  onSelectColorIndex: (colorIndex: number) => void;
  onSwitchToByNumber: () => void;
  onZoomChange: (isZoomed: boolean, scale: number) => void;
  onUndoRedoChange: (canUndo: boolean, canRedo: boolean) => void;
  /** Single-source-of-truth honest pixel-area coverage sync (hydration, stroke, clear, undo/redo) */
  onCoverageChange?: (coverage: PaintedCoverageSummary) => void;
  onStrokePersist: (payload: {
    paintDataUrl: string;
    artworkDataUrl: string;
    coverage: PaintedCoverageSummary;
    fromUndoRedo?: boolean;
  }) => void;
  onFrameArtwork: (payload: {
    paintDataUrl: string;
    artworkDataUrl: string;
    coverage: PaintedCoverageSummary;
  }) => void;
  onPlayFoley: (cue: FoleyCueId, options?: FoleyPlayOptions) => void;
}

const SIZE_CYCLE: BrushSizeId[] = ['fine', 'med', 'broad'];
const SIZE_LABELS: Record<BrushSizeId, { short: string; full: string; dotPx: number }> = {
  fine: { short: 'S', full: 'Fine', dotPx: 6 },
  med: { short: 'M', full: 'Med', dotPx: 10 },
  broad: { short: 'L', full: 'Broad', dotPx: 14 },
};

const MEDIUM_META: Array<{ id: BrushMedium; label: string; aria: string }> = [
  { id: 'pencil', label: 'Pencil', aria: 'Colored Pencil' },
  { id: 'crayon', label: 'Crayon', aria: 'Wax Crayon' },
  { id: 'marker', label: 'Wash', aria: 'Watercolor Wash' },
  { id: 'smudger', label: 'Smudge', aria: 'Paper Smudger blending stump' },
  { id: 'blender', label: 'Blend', aria: 'Colorless Blender Marker' },
  { id: 'eraser', label: 'Eraser', aria: 'Paper Eraser' },
];

function isColorDepositingMedium(m: BrushMedium): boolean {
  return m === 'pencil' || m === 'crayon' || m === 'marker';
}

function formatStudioZoomLabel(scale: number): string {
  const rounded = Math.round(scale * 10) / 10;
  return Number.isInteger(rounded) ? `${rounded}×` : `${rounded.toFixed(1)}×`;
}

function saveKeepsakeArtworkToLocalStorage(
  keepsakePageId: string,
  artworkDataUrl: string,
  plateSignature?: string,
): void {
  if (!artworkDataUrl || typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(`gm_artwork_${keepsakePageId}`, artworkDataUrl);
    if (plateSignature) {
      window.localStorage.setItem(`gm_artwork_sig_${keepsakePageId}`, plateSignature);
    }
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function clearKeepsakeArtworkFromLocalStorage(
  keepsakePageId: string,
  plateId: string,
): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(`gm_artwork_${keepsakePageId}`);
    window.localStorage.removeItem(`gm_artwork_sig_${keepsakePageId}`);
    if (plateId && plateId !== keepsakePageId) {
      window.localStorage.removeItem(`gm_artwork_${plateId}`);
      window.localStorage.removeItem(`gm_artwork_sig_${plateId}`);
    }
  } catch {
    // Ignore storage errors gracefully
  }
}

export function purgeStaleKeepsakeArtworkFromLocalStorage(
  keepsakePageId: string,
  plateId: string,
  expectedSignature: string,
): boolean {
  if (typeof window === 'undefined' || !expectedSignature) return false;
  let purged = false;
  const ids = plateId && plateId !== keepsakePageId ? [keepsakePageId, plateId] : [keepsakePageId];
  try {
    for (const id of ids) {
      const artKey = `gm_artwork_${id}`;
      const sigKey = `gm_artwork_sig_${id}`;
      const hasArt = window.localStorage.getItem(artKey) !== null;
      const savedSig = window.localStorage.getItem(sigKey);
      if (hasArt && savedSig !== expectedSignature) {
        window.localStorage.removeItem(artKey);
        window.localStorage.removeItem(sigKey);
        purged = true;
      }
    }
  } catch {
    // Ignore storage errors gracefully
  }
  return purged;
}

const ToolIcon: React.FC<{ id: BrushMedium; activeColor: string }> = ({ id, activeColor }) => {
  if (id === 'pencil') {
    return (
      <svg width="16" height="16" viewBox="0 0 20 20" aria-hidden="true">
        <path
          d="M14.5 2.5l3 3-9.8 9.8-4.2 1.2 1.2-4.2 9.8-9.8z"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.55"
          strokeLinejoin="round"
        />
        <path d="M12.3 4.7l3 3" stroke={activeColor} strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    );
  }
  if (id === 'crayon') {
    return (
      <svg width="16" height="16" viewBox="0 0 20 20" aria-hidden="true">
        <rect
          x="6.5"
          y="6.5"
          width="7"
          height="11"
          rx="1"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.55"
        />
        <polygon points="10,2 6.5,6.5 13.5,6.5" fill={activeColor} stroke="currentColor" strokeWidth="1.3" />
        <line x1="6.5" y1="10.5" x2="13.5" y2="10.5" stroke="currentColor" strokeWidth="1.35" />
        <line x1="6.5" y1="14" x2="13.5" y2="14" stroke="currentColor" strokeWidth="1.35" />
      </svg>
    );
  }
  if (id === 'marker') {
    return (
      <svg width="16" height="16" viewBox="0 0 20 20" aria-hidden="true">
        <path
          d="M10 2.5C10 2.5 5 8.2 5 12a5 5 0 0 0 10 0c0-3.8-5-9.5-5-9.5z"
          fill={activeColor}
          fillOpacity="0.34"
          stroke="currentColor"
          strokeWidth="1.55"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (id === 'smudger') {
    // Classic rolled-paper Tortillon / Blending Stump icon
    return (
      <svg width="16" height="16" viewBox="0 0 20 20" aria-hidden="true">
        <path
          d="M3.2 16.8L6.2 11l7.6-7.6a1.8 1.8 0 0 1 2.6 2.6L8.8 13.6 3.2 16.8z"
          fill="#EFE6D4"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <path d="M9.6 7.6l2.8 2.8" stroke="#9B7426" strokeWidth="1.3" strokeLinecap="round" />
        <path d="M7.2 10l2.8 2.8" stroke="#9B7426" strokeWidth="1.3" strokeLinecap="round" />
        <path d="M3.2 16.8l2.6-1.1" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
      </svg>
    );
  }
  if (id === 'blender') {
    // Colorless Alcohol / Watercolor Wet Blender Marker icon
    return (
      <svg width="16" height="16" viewBox="0 0 20 20" aria-hidden="true">
        <rect
          x="6.2"
          y="7"
          width="7.6"
          height="10.2"
          rx="1.2"
          fill="#FAF7F0"
          stroke="currentColor"
          strokeWidth="1.5"
        />
        <path
          d="M7.8 7L9 3h2l1.2 4"
          fill="#DCE9F7"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <circle cx="10" cy="12" r="2.2" fill="none" stroke="#1D4E89" strokeWidth="1.35" />
      </svg>
    );
  }
  return (
    <svg width="16" height="16" viewBox="0 0 20 20" aria-hidden="true">
      <path
        d="M7.5 16.5H17M4 12.2l6.8-6.8a1.6 1.6 0 0 1 2.3 0l3.2 3.2a1.6 1.6 0 0 1 0 2.3L10.7 16.5H6.5L4 14a1.3 1.3 0 0 1 0-1.8z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.55"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};

export const AdultColoringCanvas = forwardRef<AdultColoringCanvasHandle, AdultColoringCanvasProps>(
  function AdultColoringCanvas(
    {
      puzzle,
      viewportMode,
      keepsakePageId,
      studioPalette,
      activeColorIndex,
      activeColorHex,
      regionIdBuf,
      inkComponentMap,
      mapDims,
      inkImg,
      assetsReady,
      assetsError,
      sharedSurfaceRef,
      initialPaintDataUrl,
      plateSignature,
      isFramed,
      alternateModeLabel,
      onAlternateModeRequest,
      onResetColoringOnly,
      onFullPageReset,
      onSelectColorIndex,
      onSwitchToByNumber,
      onZoomChange,
      onUndoRedoChange,
      onCoverageChange,
      onStrokePersist,
      onFrameArtwork,
      onPlayFoley,
    },
    ref,
  ) {
    const [medium, setMedium] = useState<BrushMedium>('pencil');
    const [brushSize, setBrushSize] = useState<BrushSizeId>('med');
    const [insideLines, setInsideLines] = useState<boolean>(true);
    const [panMode, setPanMode] = useState<boolean>(false);
    const [zoomScale, setZoomScale] = useState<number>(1);
    const [resetMenuOpen, setResetMenuOpen] = useState<boolean>(false);

    // Round 44 P2: Auto-cancel open 2-tap reset confirm strip after 3000ms (cleaned up on unmount)
    useEffect(() => {
      if (!resetMenuOpen) return;
      const id = window.setTimeout(() => setResetMenuOpen(false), 3000);
      return () => window.clearTimeout(id);
    }, [resetMenuOpen]);
    const [frameSavedToast, setFrameSavedToast] = useState<boolean>(false);
    const frameToastTimerRef = useRef<number | null>(null);
    const [containerSize, setContainerSize] = useState<{ w: number; h: number }>({
      w: 366,
      h: 640,
    });
    const [coverage, setCoverage] = useState<PaintedCoverageSummary>({
      paintedRegions: 0,
      totalRegions: puzzle.regions.length,
      percent: 0,
      hasAnyPaint: false,
    });

    const rootRef = useRef<HTMLDivElement | null>(null);
    const stageWrapRef = useRef<HTMLDivElement | null>(null);
    const reticleWrapRef = useRef<HTMLDivElement | null>(null);
    const reticleCanvasRef = useRef<HTMLCanvasElement | null>(null);
    const viewportRef = useRef<InteractivePaperViewportHandle | null>(null);
    const paintCanvasRef = useRef<HTMLCanvasElement | null>(null);
    const surfaceRef = useRef<BrushStudioSurface | null>(null);
    const imageDataRef = useRef<ImageData | null>(null);
    const lastFoleyMsRef = useRef<number>(0);
    const restoredUrlRef = useRef<string | null>(null);
    const prevInitialPaintUrlRef = useRef<string | null | undefined>(initialPaintDataUrl);
    const hasHydratedRef = useRef<boolean>(false);
    const lastPaintMediumRef = useRef<BrushMedium>('pencil');

    const configRef = useRef({ medium, brushSize, activeColorHex, insideLines, panMode });
    configRef.current = { medium, brushSize, activeColorHex, insideLines, panMode };

    // Measure container untransformed dimensions to flip seamlessly into Split Workbench on Landscape (844x390)
    useEffect(() => {
      const el = rootRef.current;
      if (!el) return;
      const measure = () => {
        const w = el.clientWidth;
        const h = el.clientHeight;
        if (w > 0 && h > 0) {
          setContainerSize((prev) => (prev.w === w && prev.h === h ? prev : { w, h }));
        }
      };
      measure();
      if (typeof ResizeObserver !== 'undefined') {
        const ro = new ResizeObserver((entries) => {
          const entry = entries[0];
          if (entry && entry.contentRect.width > 0 && entry.contentRect.height > 0) {
            const w = Math.round(entry.contentRect.width);
            const h = Math.round(entry.contentRect.height);
            setContainerSize((prev) => (prev.w === w && prev.h === h ? prev : { w, h }));
          } else {
            measure();
          }
        });
        ro.observe(el);
        return () => ro.disconnect();
      }
      window.addEventListener('resize', measure);
      return () => window.removeEventListener('resize', measure);
    }, []);

    const syncUndoRedoFlags = useCallback(
      (nextCanUndo: boolean, nextCanRedo: boolean) => {
        onUndoRedoChange(nextCanUndo, nextCanRedo);
      },
      [onUndoRedoChange],
    );

    const onCoverageChangeRef = useRef(onCoverageChange);
    onCoverageChangeRef.current = onCoverageChange;

    const updateCoverage = useCallback((nextCov: PaintedCoverageSummary) => {
      setCoverage(nextCov);
      onCoverageChangeRef.current?.(nextCov);
    }, []);

    const flushSurfaceToCanvas = useCallback((dirty?: DirtyRect | null) => {
      const surface = surfaceRef.current;
      const canvas = paintCanvasRef.current;
      if (!surface || !canvas) return;
      if (canvas.width !== surface.width || canvas.height !== surface.height) {
        canvas.width = surface.width;
        canvas.height = surface.height;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      let imgData = imageDataRef.current;
      if (!imgData || imgData.width !== surface.width || imgData.height !== surface.height) {
        imgData = ctx.createImageData(surface.width, surface.height);
        imageDataRef.current = imgData;
      }
      imgData.data.set(surface.pixels);

      if (dirty) {
        const dx = Math.max(0, dirty.minX);
        const dy = Math.max(0, dirty.minY);
        const dw = Math.min(surface.width - dx, dirty.maxX - dx + 1);
        const dh = Math.min(surface.height - dy, dirty.maxY - dy + 1);
        if (dw > 0 && dh > 0) {
          ctx.putImageData(imgData, 0, 0, dx, dy, dw, dh);
          return;
        }
      }
      ctx.putImageData(imgData, 0, 0);
    }, []);

    // Build composited WebP (paper + user hand-paint + crisp black ink on top!) for Studio Keepsake
    const buildExports = useCallback((): {
      paintDataUrl: string;
      artworkDataUrl: string;
      coverage: PaintedCoverageSummary;
    } => {
      const surface = surfaceRef.current;
      const paintCanvas = paintCanvasRef.current;
      const cov: PaintedCoverageSummary = surface
        ? surface.computeCoverage(puzzle.regions)
        : {
            paintedRegions: 0,
            totalRegions: puzzle.regions.length,
            percent: 0,
            hasAnyPaint: false,
          };

      if (!paintCanvas || !surface) {
        return { paintDataUrl: '', artworkDataUrl: '', coverage: cov };
      }

      const maxSaveSide = 640;
      const scale = Math.min(1, maxSaveSide / Math.max(1, surface.width, surface.height));
      const sw = Math.max(1, Math.round(surface.width * scale));
      const sh = Math.max(1, Math.round(surface.height * scale));

      const paintThumb = document.createElement('canvas');
      paintThumb.width = sw;
      paintThumb.height = sh;
      const ptCtx = paintThumb.getContext('2d');
      if (ptCtx) {
        ptCtx.drawImage(paintCanvas, 0, 0, sw, sh);
      }
      const paintDataUrl = exportStudioCanvasDataUrl(paintThumb, 0.82);
      // ADMIRE-UNDO-01 / P0-1 LOCK: Mark our own emitted paintDataUrl immediately so parent state
      // feedback can NEVER trigger surface.loadPixels() or wipe undoStack/redoStack!
      if (paintDataUrl) {
        restoredUrlRef.current = paintDataUrl;
        hasHydratedRef.current = true;
      }

      const comp = document.createElement('canvas');
      comp.width = sw;
      comp.height = sh;
      const cctx = comp.getContext('2d');
      if (cctx) {
        cctx.fillStyle = PRINT_PALETTE.paper;
        cctx.fillRect(0, 0, sw, sh);
        cctx.drawImage(paintCanvas, 0, 0, sw, sh);
        if (inkImg) {
          cctx.save();
          cctx.globalCompositeOperation = 'multiply';
          cctx.drawImage(inkImg, 0, 0, sw, sh);
          cctx.restore();
        }
      }
      const artworkDataUrl = exportStudioCanvasDataUrl(comp, 0.82);
      if (cov.hasAnyPaint && artworkDataUrl) {
        saveKeepsakeArtworkToLocalStorage(keepsakePageId, artworkDataUrl, plateSignature);
      }
      return { paintDataUrl, artworkDataUrl, coverage: cov };
    }, [inkImg, keepsakePageId, plateSignature, puzzle.regions]);

    // Initialize / resize BrushStudioSurface once regionMap dimensions are ready.
    // CRITICAL P0-1 GUARD: ONLY hydrate initialPaintDataUrl on initial mount / plate switch / explicit clear!
    // Never reload a self-emitted downsampled WebP over our live full-res pixel buffer or wipe undoStack/redoStack!
    useEffect(() => {
      if (!assetsReady) return;
      let cancelled = false;
      const w = Math.max(1, mapDims.w);
      const h = Math.max(1, mapDims.h);
      const shared = sharedSurfaceRef?.current ?? null;
      const existing =
        surfaceRef.current && surfaceRef.current.width === w && surfaceRef.current.height === h
          ? surfaceRef.current
          : shared && shared.width === w && shared.height === h
            ? shared
            : null;

      if (!existing) {
        const nextSurface = new BrushStudioSurface(w, h, regionIdBuf, inkComponentMap ?? null);
        surfaceRef.current = nextSurface;
        if (sharedSurfaceRef) {
          sharedSurfaceRef.current = nextSurface;
        }
        imageDataRef.current = null;
        restoredUrlRef.current = null;
        hasHydratedRef.current = false;
      } else {
        surfaceRef.current = existing;
        if (sharedSurfaceRef && sharedSurfaceRef.current !== existing) {
          sharedSurfaceRef.current = existing;
        }
        existing.setRegionIdBuffer(regionIdBuf);
        existing.setInkComponentMap(inkComponentMap ?? null);
        // [P1-MAJOR-VOL04-P03-COLOR-WIPE]: Reusing a live full-res surface across Free <-> By # toggles
        // preserves every stroke & Undo step synchronously without async re-decode loss!
        if (existing.hasPaintedPixels() || existing.canUndo || existing.canRedo) {
          hasHydratedRef.current = true;
          if (initialPaintDataUrl) {
            restoredUrlRef.current = initialPaintDataUrl;
          }
        }
      }

      const activeSurface = surfaceRef.current;
      const prevInitialUrl = prevInitialPaintUrlRef.current;
      prevInitialPaintUrlRef.current = initialPaintDataUrl;

      // [P0-BLOCKER-P12-01] If parent explicitly cleared initialPaintDataUrl (non-null -> null),
      // wipe surface pixels, undo/redo stacks, and coverage back to 0% — EXCEPT when
      // [P0-STUDIO-REDO-01] activeSurface.canRedo is true (user just undid Stroke #1 to blank canvas!).
      if (prevInitialUrl && !initialPaintDataUrl && activeSurface && !activeSurface.canRedo) {
        activeSurface.clear();
        restoredUrlRef.current = null;
        hasHydratedRef.current = false;
        setFrameSavedToast(false);
        flushSurfaceToCanvas(null);
        updateCoverage({
          paintedRegions: 0,
          totalRegions: puzzle.regions.length,
          percent: 0,
          hasAnyPaint: false,
        });
        syncUndoRedoFlags(false, false);
        return () => {
          cancelled = true;
        };
      }

      const surfaceAlreadyPainted = Boolean(activeSurface?.hasPaintedPixels());
      const shouldHydrateFromSaved =
        Boolean(initialPaintDataUrl) &&
        !surfaceAlreadyPainted &&
        !hasHydratedRef.current &&
        restoredUrlRef.current !== initialPaintDataUrl &&
        Boolean(activeSurface && !activeSurface.canUndo && !activeSurface.canRedo);

      if (shouldHydrateFromSaved && initialPaintDataUrl) {
        // [P1-MAJOR-VOL04-P03-COLOR-WIPE]: NEVER mark hasHydratedRef / restoredUrlRef true before
        // async img.onload completes! Otherwise StrictMode cleanup or mid-load prop updates abort
        // img.onload and strand the canvas at 0% blank white permanently.
        const targetUrl = initialPaintDataUrl;
        const img = new Image();
        img.onload = () => {
          const surface = surfaceRef.current;
          if (
            cancelled ||
            !surface ||
            surface.canUndo ||
            surface.canRedo ||
            surface.hasPaintedPixels()
          ) {
            return;
          }
          const off = document.createElement('canvas');
          off.width = surface.width;
          off.height = surface.height;
          const octx = off.getContext('2d', { willReadFrequently: true });
          if (!octx) return;
          octx.drawImage(img, 0, 0, surface.width, surface.height);
          const restored = octx.getImageData(0, 0, surface.width, surface.height).data;
          surface.loadPixels(restored);
          restoredUrlRef.current = targetUrl;
          hasHydratedRef.current = true;
          flushSurfaceToCanvas(null);
          updateCoverage(surface.computeCoverage(puzzle.regions));
          syncUndoRedoFlags(surface.canUndo, surface.canRedo);
        };
        img.src = targetUrl;
      } else {
        flushSurfaceToCanvas(null);
        if (activeSurface) {
          updateCoverage(activeSurface.computeCoverage(puzzle.regions));
          syncUndoRedoFlags(activeSurface.canUndo, activeSurface.canRedo);
        }
      }
      return () => {
        cancelled = true;
      };
    }, [
      assetsReady,
      flushSurfaceToCanvas,
      initialPaintDataUrl,
      inkComponentMap,
      mapDims.h,
      mapDims.w,
      puzzle.regions,
      regionIdBuf,
      sharedSurfaceRef,
      syncUndoRedoFlags,
      updateCoverage,
    ]);

    const finalizeAndNotify = useCallback(
      (fromUndoRedo = false) => {
        const surface = surfaceRef.current;
        if (!surface) return;
        const snap = buildExports();
        // P0-1 LOCK: Mark our own emitted dataURL as already live BEFORE notifying parent so
        // React prop feedback NEVER triggers surface.loadPixels() or clears Undo/Redo!
        restoredUrlRef.current = snap.paintDataUrl;
        hasHydratedRef.current = true;
        updateCoverage(snap.coverage);
        syncUndoRedoFlags(surface.canUndo, surface.canRedo);
        onStrokePersist({ ...snap, fromUndoRedo });
      },
      [buildExports, onStrokePersist, syncUndoRedoFlags, updateCoverage],
    );

    const runUndo = useCallback((): boolean => {
      const s = surfaceRef.current;
      if (!s) return false;
      const dirty = s.undo();
      if (!dirty) return false;
      flushSurfaceToCanvas(dirty);
      finalizeAndNotify(true);
      return true;
    }, [finalizeAndNotify, flushSurfaceToCanvas]);

    const runRedo = useCallback((): boolean => {
      const s = surfaceRef.current;
      if (!s) return false;
      const dirty = s.redo();
      if (!dirty) return false;
      flushSurfaceToCanvas(dirty);
      finalizeAndNotify(true);
      return true;
    }, [finalizeAndNotify, flushSurfaceToCanvas]);

    useImperativeHandle(
      ref,
      () => ({
        undo: runUndo,
        redo: runRedo,
        clearPaint() {
          const s = surfaceRef.current;
          if (s) s.clear();
          if (sharedSurfaceRef?.current && sharedSurfaceRef.current !== s) {
            sharedSurfaceRef.current.clear();
          }
          restoredUrlRef.current = null;
          prevInitialPaintUrlRef.current = null;
          hasHydratedRef.current = false;
          setFrameSavedToast(false);
          if (frameToastTimerRef.current !== null) {
            window.clearTimeout(frameToastTimerRef.current);
            frameToastTimerRef.current = null;
          }
          flushSurfaceToCanvas(null);
          clearKeepsakeArtworkFromLocalStorage(keepsakePageId, puzzle.id);
          updateCoverage({
            paintedRegions: 0,
            totalRegions: puzzle.regions.length,
            percent: 0,
            hasAnyPaint: false,
          });
          syncUndoRedoFlags(false, false);
        },
        resetZoom() {
          setZoomScale(1);
          viewportRef.current?.resetZoom();
        },
        exportSnapshot() {
          return buildExports();
        },
      }),
      [
        buildExports,
        flushSurfaceToCanvas,
        keepsakePageId,
        puzzle.id,
        puzzle.regions.length,
        runRedo,
        runUndo,
        sharedSurfaceRef,
        syncUndoRedoFlags,
        updateCoverage,
      ],
    );

    const handleViewportZoomChange = useCallback(
      (zoomed: boolean, scale: number) => {
        setZoomScale(scale);
        onZoomChange(zoomed, scale);
      },
      [onZoomChange],
    );

    const shouldCaptureSingleDrag = useCallback((): boolean => {
      if (!assetsReady) return false;
      return !configRef.current.panMode;
    }, [assetsReady]);

    /**
     * Zero-lag Antique-Brass Precision Touch Reticle / Smart Offset Loupe (`~56px` above fingertip).
     * Updates directly via DOM refs so finger dragging stays locked at 60 FPS with zero extra React renders!
     */
    const updateTouchReticle = useCallback(
      (info: ViewportPointInfo | null) => {
        const wrap = reticleWrapRef.current;
        if (!wrap) return;
        if (!info || !info.isTouch) {
          wrap.style.opacity = '0';
          wrap.setAttribute('data-touch-reticle', 'hidden');
          return;
        }

        const diameter = 84;
        const radius = diameter / 2;
        const verticalOffset = 56;
        const stageEl = stageWrapRef.current;
        const stageW = stageEl?.clientWidth || containerSize.w || 340;
        const stageH = stageEl?.clientHeight || containerSize.h || 340;

        let cx = info.sx;
        let cy = info.sy - verticalOffset;
        if (cy - radius < 6) {
          const preferRight = info.sx < stageW * 0.55;
          cx = preferRight ? info.sx + 60 : info.sx - 60;
          cy = Math.max(radius + 6, Math.min(Math.max(radius + 6, stageH - radius - 6), info.sy - 10));
        }
        cx = Math.max(radius + 6, Math.min(Math.max(radius + 6, stageW - radius - 6), cx));
        cy = Math.max(radius + 6, Math.min(Math.max(radius + 6, stageH - radius - 6), cy));

        wrap.style.transform = `translate3d(${Math.round(cx - radius)}px, ${Math.round(cy - radius)}px, 0)`;
        wrap.style.opacity = '1';
        wrap.setAttribute('data-touch-reticle', 'visible');

        const lens = reticleCanvasRef.current;
        const paintCanvas = paintCanvasRef.current;
        const surface = surfaceRef.current;
        if (!lens || !paintCanvas || !surface || paintCanvas.width === 0 || paintCanvas.height === 0) {
          return;
        }

        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const targetPx = Math.round(diameter * dpr);
        if (lens.width !== targetPx || lens.height !== targetPx) {
          lens.width = targetPx;
          lens.height = targetPx;
        }

        const ctx = lens.getContext('2d');
        if (!ctx || typeof ctx.beginPath !== 'function' || typeof ctx.arc !== 'function') {
          return;
        }

        const cfg = configRef.current;
        const loupeZoom = 1.85;
        const sw = surface.width;
        const sh = surface.height;
        const normSpanX = (diameter / loupeZoom) / Math.max(1, info.contentCssWidth);
        const normSpanY = (diameter / loupeZoom) / Math.max(1, info.contentCssHeight);

        const drawClampedLayer = (
          source: HTMLCanvasElement | HTMLImageElement,
          srcW: number,
          srcH: number,
        ) => {
          if (srcW <= 0 || srcH <= 0) return;
          const spanX = normSpanX * srcW;
          const spanY = normSpanY * srcH;
          if (spanX <= 0 || spanY <= 0) return;
          const rawX0 = info.nx * srcW - spanX / 2;
          const rawY0 = info.ny * srcH - spanY / 2;
          const rawX1 = rawX0 + spanX;
          const rawY1 = rawY0 + spanY;

          const clampedX0 = Math.max(0, rawX0);
          const clampedY0 = Math.max(0, rawY0);
          const clampedX1 = Math.min(srcW, rawX1);
          const clampedY1 = Math.min(srcH, rawY1);
          const clampedW = clampedX1 - clampedX0;
          const clampedH = clampedY1 - clampedY0;
          if (clampedW <= 0.5 || clampedH <= 0.5) return;

          const dx = ((clampedX0 - rawX0) / spanX) * diameter;
          const dy = ((clampedY0 - rawY0) / spanY) * diameter;
          const dw = (clampedW / spanX) * diameter;
          const dh = (clampedH / spanY) * diameter;
          ctx.drawImage(source, clampedX0, clampedY0, clampedW, clampedH, dx, dy, dw, dh);
        };

        ctx.save();
        if (typeof ctx.scale === 'function') {
          ctx.scale(dpr, dpr);
        }
        if (typeof ctx.clearRect === 'function') {
          ctx.clearRect(0, 0, diameter, diameter);
        }

        ctx.beginPath();
        ctx.arc(radius, radius, radius - 1.5, 0, Math.PI * 2);
        if (typeof ctx.closePath === 'function') ctx.closePath();
        ctx.fillStyle = PRINT_PALETTE.paper;
        if (typeof ctx.fill === 'function') ctx.fill();
        if (typeof ctx.clip === 'function') ctx.clip();

        ctx.imageSmoothingEnabled = true;
        drawClampedLayer(paintCanvas, paintCanvas.width, paintCanvas.height);

        if (inkImg) {
          ctx.save();
          ctx.globalCompositeOperation = 'multiply';
          drawClampedLayer(inkImg, inkImg.naturalWidth || sw, inkImg.naturalHeight || sh);
          ctx.restore();
        }

        // Exact zoom-adapted brush diameter ring inside the jeweler's loupe
        const brushR = getBrushRadiusPx(cfg.brushSize, sw, sh, info.scale);
        const sampleSpanPx = normSpanX * sw;
        const ringR = Math.max(3, Math.min(radius - 6, (brushR / Math.max(1, sampleSpanPx)) * diameter));
        const ringColor = isColorDepositingMedium(cfg.medium) ? cfg.activeColorHex : PRINT_PALETTE.ink;

        // Crisp ivory halo ring for visibility over dark pigments & ink lines
        ctx.beginPath();
        ctx.arc(radius, radius, ringR, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(247, 243, 233, 0.92)';
        ctx.lineWidth = 2.6;
        if (typeof ctx.stroke === 'function') ctx.stroke();

        ctx.beginPath();
        ctx.arc(radius, radius, ringR, 0, Math.PI * 2);
        ctx.strokeStyle = ringColor;
        ctx.lineWidth = 1.35;
        if (typeof ctx.stroke === 'function') ctx.stroke();

        // Subtle antique-brass center sight pinpoint
        ctx.beginPath();
        ctx.arc(radius, radius, 1.8, 0, Math.PI * 2);
        ctx.fillStyle = '#9B7426';
        if (typeof ctx.fill === 'function') ctx.fill();

        ctx.restore();
      },
      [containerSize.h, containerSize.w, inkImg],
    );

    const handleSingleDragStart = useCallback(
      (info: ViewportPointInfo) => {
        const s = surfaceRef.current;
        if (!s) return;
        setResetMenuOpen(false);
        const cfg = configRef.current;
        const px = info.nx * s.width;
        const py = info.ny * s.height;
        const dirty = s.beginStroke(px, py, {
          medium: cfg.medium,
          size: cfg.brushSize,
          colorHex: cfg.activeColorHex,
          insideLines: cfg.insideLines,
          zoomScale: info.scale,
        });
        if (dirty) {
          flushSurfaceToCanvas(dirty);
          const now = performance.now();
          lastFoleyMsRef.current = now;
          const isWet = cfg.medium === 'marker' || cfg.medium === 'blender';
          onPlayFoley(isWet ? 'color_wash' : 'pencil_tap', {
            volume: cfg.medium === 'blender' ? 0.36 : 0.52,
            pitchRate:
              cfg.medium === 'blender'
                ? 1.08
                : cfg.medium === 'crayon'
                  ? 0.92
                  : cfg.medium === 'eraser'
                    ? 0.85
                    : 1.02,
          });
        }
        if (info.isTouch) {
          updateTouchReticle(info);
        }
      },
      [flushSurfaceToCanvas, onPlayFoley, updateTouchReticle],
    );

    const handleSingleDragMove = useCallback(
      (info: ViewportPointInfo) => {
        const s = surfaceRef.current;
        if (!s || !s.isStrokeActive) return;
        const px = info.nx * s.width;
        const py = info.ny * s.height;
        const dirty = s.strokeTo(px, py);
        if (dirty) {
          flushSurfaceToCanvas(dirty);
          const now = performance.now();
          if (now - lastFoleyMsRef.current >= 210) {
            lastFoleyMsRef.current = now;
            const med = configRef.current.medium;
            const isWet = med === 'marker' || med === 'blender';
            onPlayFoley(isWet ? 'color_wash' : 'pencil_stroke', {
              volume: med === 'smudger' ? 0.25 : med === 'blender' ? 0.3 : 0.34,
              pitchRate:
                med === 'smudger'
                  ? 0.78
                  : med === 'blender'
                    ? 1.08
                    : med === 'crayon'
                      ? 0.9
                      : med === 'eraser'
                        ? 0.84
                        : 1.0,
            });
          }
        }
        if (info.isTouch) {
          updateTouchReticle(info);
        }
      },
      [flushSurfaceToCanvas, onPlayFoley, updateTouchReticle],
    );

    const handleSingleDragEnd = useCallback(() => {
      updateTouchReticle(null);
      const s = surfaceRef.current;
      if (!s) return;
      const committed = s.commitStroke();
      if (committed) {
        finalizeAndNotify(false);
      }
    }, [finalizeAndNotify, updateTouchReticle]);

    // 2-finger pinch cancellation within 80-90ms reverts uncommitted stroke instantaneously (ZERO stray dots!)
    const handleSingleDragCancel = useCallback(() => {
      updateTouchReticle(null);
      const s = surfaceRef.current;
      if (!s) return;
      if (s.cancelStroke()) {
        flushSurfaceToCanvas(null);
      }
    }, [flushSurfaceToCanvas, updateTouchReticle]);

    const handleCycleBrushSize = () => {
      onPlayFoley('ui_click');
      setBrushSize((cur) => {
        const idx = SIZE_CYCLE.indexOf(cur);
        return SIZE_CYCLE[(idx + 1) % SIZE_CYCLE.length];
      });
    };

    const handleSelectMedium = (nextMedium: BrushMedium) => {
      onPlayFoley('ui_click');
      setPanMode(false);
      setMedium(nextMedium);
      if (isColorDepositingMedium(nextMedium)) {
        lastPaintMediumRef.current = nextMedium;
      }
    };

    const handleSwatchPick = (swatch: ColoringSwatch) => {
      onPlayFoley('ui_click');
      setPanMode(false);
      if (!isColorDepositingMedium(medium)) {
        setMedium(lastPaintMediumRef.current);
      }
      onSelectColorIndex(swatch.index);
    };

    const handleFrameClick = () => {
      setResetMenuOpen(false);
      const snap = buildExports();
      restoredUrlRef.current = snap.paintDataUrl;
      hasHydratedRef.current = true;
      updateCoverage(snap.coverage);
      onPlayFoley(isFramed ? 'stamp_slam' : 'success_chime');
      setFrameSavedToast(true);
      if (frameToastTimerRef.current !== null) {
        window.clearTimeout(frameToastTimerRef.current);
      }
      frameToastTimerRef.current = window.setTimeout(() => {
        setFrameSavedToast(false);
        frameToastTimerRef.current = null;
      }, 2400);
      onFrameArtwork(snap);
    };

    useEffect(() => {
      return () => {
        if (frameToastTimerRef.current !== null) {
          window.clearTimeout(frameToastTimerRef.current);
        }
      };
    }, []);

    // P0-VETO4 & P1-MAJOR-P12-03: Use 2-column Horizontal Split Artist Workbench on BOTH Mobile Landscape (844x390)
    // AND Desktop (1280x800+) so the Brass Airship plate fills the full vertical Desktop stage (~520-600px tall)!
    const isLandscapeWorkbench =
      viewportMode === 'landscape' || (containerSize.w >= 460 && containerSize.h <= 460);
    const isDesktopStudio =
      !isLandscapeWorkbench && viewportMode === 'desktop' && containerSize.w >= 620;
    const isHorizontalSplitStudio = isLandscapeWorkbench || isDesktopStudio;
    // On standard Mobile Landscape (844x390 -> ~792px inner width), a 366px right dock keeps ALL 6 tools,
    // ALL modifiers+zoom, ALL 16 pigments (2x8), AND Frame Artwork 100% visible above the fold with zero scrolling!
    const isWideLandscapeDock = isLandscapeWorkbench && containerSize.w >= 640;
    const isCompactLandscapeDock = (isLandscapeWorkbench && !isWideLandscapeDock) || isDesktopStudio;
    const isNarrowPhone = containerSize.w <= 375;
    const sizeMeta = SIZE_LABELS[brushSize];
    const inkUrl = resolveAssetUrl(puzzle.inkOverlayUrl);
    const activeSwatch =
      studioPalette.find((s) => s.index === activeColorIndex) ?? studioPalette[0];
    const isZoomedNow = zoomScale > 1.03;
    const liveZoomLabel = formatStudioZoomLabel(zoomScale);
    const canZoomIn = zoomScale < VIEWPORT_BUDGETS.touch.maxArtZoom - 0.03;
    const canZoomOut = zoomScale > 1.03;
    const hasTwoOptionReset = Boolean(onResetColoringOnly && onFullPageReset);

    const renderBrushBar = () => (
      <div
        role="toolbar"
        aria-label="Adult Coloring Brush Studio"
        style={{
          flexShrink: 0,
          minHeight: '46px',
          paddingTop: '2px',
          paddingBottom: '2px',
          paddingLeft: '4px',
          paddingRight: isCompactLandscapeDock ? '4px' : '0px',
          boxSizing: 'border-box',
          display: 'flex',
          alignItems: 'center',
          backgroundColor: '#F3ECE0',
          borderTopWidth: '0px',
          borderLeftWidth: '0px',
          borderRightWidth: '0px',
          borderBottomWidth: '1.5px',
          borderStyle: 'solid',
          borderTopColor: 'transparent',
          borderLeftColor: 'transparent',
          borderRightColor: 'transparent',
          borderBottomColor: '#C9A045',
        }}
      >
        <div
          style={
            isCompactLandscapeDock
              ? {
                  width: '100%',
                  display: 'grid',
                  gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                  gap: '2px',
                }
              : {
                  flex: '1 1 0',
                  minWidth: 0,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '2px',
                  overflowX: 'auto',
                  scrollbarWidth: 'none',
                }
          }
        >
        {MEDIUM_META.map((item) => {
          const active = !panMode && medium === item.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-label={item.aria}
              aria-pressed={active}
              onClick={() => handleSelectMedium(item.id)}
              style={{
                flex: isCompactLandscapeDock ? undefined : '1 1 0',
                minWidth: isNarrowPhone || isWideLandscapeDock ? '44px' : '46px',
                minHeight: '44px',
                paddingTop: '2px',
                paddingBottom: '2px',
                paddingLeft: '2px',
                paddingRight: '2px',
                boxSizing: 'border-box',
                borderTopWidth: '1px',
                borderLeftWidth: '1px',
                borderRightWidth: '1px',
                borderBottomWidth: active ? '2.5px' : '1px',
                borderStyle: 'solid',
                borderTopColor: active ? '#9B7426' : 'transparent',
                borderLeftColor: active ? '#9B7426' : 'transparent',
                borderRightColor: active ? '#9B7426' : 'transparent',
                borderBottomColor: active ? PRINT_PALETTE.cobalt : 'transparent',
                backgroundColor: active ? PRINT_PALETTE.paper : 'transparent',
                color: active ? PRINT_PALETTE.ink : PRINT_PALETTE.graphite,
                fontFamily: PRINT_TYPOGRAPHY.uiFamily,
                fontSize: '12px',
                fontWeight: active ? 800 : 600,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '1px',
                cursor: 'pointer',
              }}
            >
              <ToolIcon id={item.id} activeColor={activeColorHex} />
              <span style={{ lineHeight: 1 }}>{item.label}</span>
            </button>
          );
        })}
        </div>
        {/* GT-09-DOGEAR: Hard non-scrollable corner exclusion zone so .fb-dogear-btn has 0px overlap! */}
        {(!isHorizontalSplitStudio || isWideLandscapeDock) && (
          <div
            aria-hidden="true"
            style={{
              width: isWideLandscapeDock ? '44px' : isNarrowPhone ? '46px' : '50px',
              flexShrink: 0,
              height: '44px',
            }}
          />
        )}
      </div>
    );

    // P1-DEDUPLICATE: Single clean Modifiers & Unified Zoom bar (Undo/Redo owned by BookShell's top bar — ZERO duplication!)
    const renderControlsAndZoomBar = () => (
      <div
        role="toolbar"
        aria-label="Studio modifiers and zoom"
        style={{
          flexShrink: 0,
          minHeight: '46px',
          paddingTop: '2px',
          paddingBottom: '2px',
          paddingLeft: '4px',
          paddingRight: '4px',
          boxSizing: 'border-box',
          display: isCompactLandscapeDock ? 'grid' : 'flex',
          gridTemplateColumns: isCompactLandscapeDock ? 'repeat(3, minmax(0, 1fr))' : undefined,
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '3px',
          backgroundColor: '#F3ECE0',
          borderTopWidth: '1.5px',
          borderBottomWidth: '1px',
          borderLeftWidth: '0px',
          borderRightWidth: '0px',
          borderStyle: 'solid',
          borderTopColor: '#C9A045',
          borderBottomColor: PRINT_PALETTE.paperRule,
          borderLeftColor: 'transparent',
          borderRightColor: 'transparent',
        }}
      >
        <button
          type="button"
          aria-label={`Brush size: ${sizeMeta.full}. Tap to change`}
          onClick={handleCycleBrushSize}
          style={{
            flex: isCompactLandscapeDock ? undefined : '1 1 0',
            minWidth: '44px',
            minHeight: '44px',
            paddingTop: '2px',
            paddingBottom: '2px',
            paddingLeft: '3px',
            paddingRight: '3px',
            boxSizing: 'border-box',
            borderWidth: '1px',
            borderStyle: 'solid',
            borderColor: '#CBBFA6',
            backgroundColor: PRINT_PALETTE.paper,
            color: PRINT_PALETTE.ink,
            fontFamily: PRINT_TYPOGRAPHY.uiFamily,
            fontSize: '12px',
            fontWeight: 700,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '2px',
            cursor: 'pointer',
          }}
        >
          <span
            aria-hidden="true"
            style={{
              width: `${sizeMeta.dotPx}px`,
              height: `${sizeMeta.dotPx}px`,
              borderRadius: '50%',
              backgroundColor: isColorDepositingMedium(medium) ? activeColorHex : PRINT_PALETTE.graphite,
              borderWidth: '1px',
              borderStyle: 'solid',
              borderColor: PRINT_PALETTE.ink,
              display: 'block',
            }}
          />
          <span style={{ lineHeight: 1 }}>{sizeMeta.full}</span>
        </button>

        <button
          type="button"
          aria-label={
            insideLines
              ? 'Stay inside lines is on. Tap for freehand'
              : 'Stay inside lines is off. Tap to lock inside lines'
          }
          aria-pressed={insideLines}
          onClick={() => {
            onPlayFoley('ui_click');
            setInsideLines((v) => !v);
          }}
          style={{
            flex: isCompactLandscapeDock ? undefined : '1 1 0',
            minWidth: '44px',
            minHeight: '44px',
            paddingTop: '2px',
            paddingBottom: '2px',
            paddingLeft: '3px',
            paddingRight: '3px',
            boxSizing: 'border-box',
            borderTopWidth: '1px',
            borderLeftWidth: '1px',
            borderRightWidth: '1px',
            borderBottomWidth: insideLines ? '2.5px' : '1px',
            borderStyle: 'solid',
            borderTopColor: insideLines ? '#9B7426' : '#CBBFA6',
            borderLeftColor: insideLines ? '#9B7426' : '#CBBFA6',
            borderRightColor: insideLines ? '#9B7426' : '#CBBFA6',
            borderBottomColor: insideLines ? '#735318' : '#CBBFA6',
            backgroundColor: insideLines ? '#EFE4CE' : PRINT_PALETTE.paper,
            color: insideLines ? '#5A3E10' : PRINT_PALETTE.graphite,
            fontFamily: PRINT_TYPOGRAPHY.uiFamily,
            fontSize: '12px',
            fontWeight: 800,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '1px',
            cursor: 'pointer',
          }}
        >
          <svg width="14" height="14" viewBox="0 0 20 20" aria-hidden="true">
            <rect
              x="3"
              y="3"
              width="14"
              height="14"
              rx="2"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeDasharray={insideLines ? 'none' : '3 2'}
            />
            <circle
              cx="10"
              cy="10"
              r="3.2"
              fill={insideLines ? '#9B7426' : 'none'}
              stroke="currentColor"
              strokeWidth="1.3"
            />
          </svg>
          <span style={{ lineHeight: 1 }}>{insideLines ? 'Lines' : 'Free'}</span>
        </button>

        <button
          type="button"
          aria-label={panMode ? 'Pan mode active. Tap to paint' : 'Pan canvas'}
          aria-pressed={panMode}
          onClick={() => {
            onPlayFoley('ui_click');
            setPanMode((v) => !v);
          }}
          style={{
            flex: isCompactLandscapeDock ? undefined : '1 1 0',
            minWidth: '44px',
            minHeight: '44px',
            paddingTop: '2px',
            paddingBottom: '2px',
            paddingLeft: '3px',
            paddingRight: '3px',
            boxSizing: 'border-box',
            borderTopWidth: '1px',
            borderLeftWidth: '1px',
            borderRightWidth: '1px',
            borderBottomWidth: panMode ? '2.5px' : '1px',
            borderStyle: 'solid',
            borderTopColor: panMode ? PRINT_PALETTE.cobalt : '#CBBFA6',
            borderLeftColor: panMode ? PRINT_PALETTE.cobalt : '#CBBFA6',
            borderRightColor: panMode ? PRINT_PALETTE.cobalt : '#CBBFA6',
            borderBottomColor: panMode ? PRINT_PALETTE.cobalt : '#CBBFA6',
            backgroundColor: panMode ? '#DCE9F7' : PRINT_PALETTE.paper,
            color: panMode ? PRINT_PALETTE.cobalt : PRINT_PALETTE.ink,
            fontFamily: PRINT_TYPOGRAPHY.uiFamily,
            fontSize: '12px',
            fontWeight: panMode ? 800 : 700,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '1px',
            cursor: 'pointer',
          }}
        >
          <svg width="14" height="14" viewBox="0 0 20 20" aria-hidden="true">
            <path
              d="M10 2v16M2 10h16M10 2l-2.5 2.5M10 2l2.5 2.5M10 18l-2.5-2.5M10 18l2.5-2.5M2 10l2.5-2.5M2 10l2.5 2.5M18 10l-2.5-2.5M18 10l-2.5 2.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span style={{ lineHeight: 1 }}>Pan</span>
        </button>

        {/* P0-OVERLAP / P1-DEDUPLICATE: ONE single unified (− | 1× | +) Zoom Cluster strictly OFF the artwork! */}
        <button
          type="button"
          aria-label="Zoom out"
          disabled={!canZoomOut}
          onClick={() => {
            onPlayFoley('ui_click');
            viewportRef.current?.zoomOut();
          }}
          style={{
            flexShrink: 0,
            minWidth: '44px',
            height: '44px',
            paddingTop: '0px',
            paddingBottom: '0px',
            paddingLeft: '0px',
            paddingRight: '0px',
            boxSizing: 'border-box',
            borderWidth: '1px',
            borderStyle: 'solid',
            borderColor: canZoomOut ? '#9B7426' : '#D5CCB8',
            backgroundColor: PRINT_PALETTE.paper,
            color: canZoomOut ? PRINT_PALETTE.ink : PRINT_PALETTE.graphite,
            opacity: canZoomOut ? 1 : 0.48,
            fontSize: '19px',
            fontWeight: 700,
            lineHeight: 1,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: canZoomOut ? 'pointer' : 'default',
          }}
        >
          −
        </button>

        <button
          type="button"
          aria-label="Reset zoom to 1x"
          title={isZoomedNow ? `Current zoom ${liveZoomLabel}. Tap to reset to 1×` : 'Current zoom 1×'}
          disabled={!isZoomedNow}
          onClick={() => {
            onPlayFoley('ui_click');
            viewportRef.current?.resetZoom();
          }}
          style={{
            flexShrink: 0,
            minWidth: '44px',
            height: '44px',
            paddingTop: '0px',
            paddingBottom: '0px',
            paddingLeft: '0px',
            paddingRight: '0px',
            boxSizing: 'border-box',
            borderWidth: '1px',
            borderStyle: 'solid',
            borderColor: isZoomedNow ? '#9B7426' : '#D5CCB8',
            backgroundColor: isZoomedNow ? '#EFE4CE' : PRINT_PALETTE.paper,
            color: isZoomedNow ? '#5A3E10' : PRINT_PALETTE.graphite,
            opacity: isZoomedNow ? 1 : 0.55,
            fontFamily: PRINT_TYPOGRAPHY.uiFamily,
            fontSize: '12px',
            fontWeight: 800,
            fontVariantNumeric: 'tabular-nums',
            lineHeight: 1,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: isZoomedNow ? 'pointer' : 'default',
          }}
        >
          {liveZoomLabel}
        </button>

        <button
          type="button"
          aria-label="Zoom in"
          disabled={!canZoomIn}
          onClick={() => {
            onPlayFoley('ui_click');
            viewportRef.current?.zoomIn();
          }}
          style={{
            flexShrink: 0,
            minWidth: '44px',
            height: '44px',
            paddingTop: '0px',
            paddingBottom: '0px',
            paddingLeft: '0px',
            paddingRight: '0px',
            boxSizing: 'border-box',
            borderWidth: '1px',
            borderStyle: 'solid',
            borderColor: canZoomIn ? '#9B7426' : '#D5CCB8',
            backgroundColor: PRINT_PALETTE.paper,
            color: canZoomIn ? PRINT_PALETTE.ink : PRINT_PALETTE.graphite,
            opacity: canZoomIn ? 1 : 0.48,
            fontSize: '19px',
            fontWeight: 700,
            lineHeight: 1,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: canZoomIn ? 'pointer' : 'default',
          }}
        >
          +
        </button>
      </div>
    );

    const render16PigmentTin = () => (
      <div
        style={{
          flexShrink: 0,
          width: '100%',
          paddingTop: '3px',
          paddingBottom: '3px',
          paddingLeft: !isCompactLandscapeDock && containerSize.w < 420 ? '0px' : '4px',
          paddingRight: !isCompactLandscapeDock && containerSize.w < 420 ? '0px' : '4px',
          boxSizing: 'border-box',
          backgroundColor: '#EDE4D3',
          borderTopWidth: '0px',
          borderBottomWidth: '1px',
          borderLeftWidth: '0px',
          borderRightWidth: '0px',
          borderStyle: 'solid',
          borderTopColor: 'transparent',
          borderBottomColor: '#C9A045',
          borderLeftColor: 'transparent',
          borderRightColor: 'transparent',
        }}
      >
        {/* Crisp 1-line Pigment Caption */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '6px',
            paddingTop: '0px',
            paddingBottom: '2px',
            paddingLeft: isNarrowPhone ? '4px' : '2px',
            paddingRight: isNarrowPhone ? '4px' : '2px',
            fontFamily: PRINT_TYPOGRAPHY.uiFamily,
            fontSize: '12px',
            fontWeight: 700,
            color: '#5A3E10',
            lineHeight: 1.15,
            whiteSpace: 'nowrap',
          }}
        >
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {activeSwatch ? `${activeSwatch.name}` : 'Studio Pigment'}
          </span>
          <span style={{ color: PRINT_PALETTE.graphite, fontVariantNumeric: 'tabular-nums', flexShrink: 0 }}>
            {studioPalette.length} Pigments · {coverage.percent}%
          </span>
        </div>

        {/* GT-09-D, [P0-VETO4-P12-02] & [P2-POLISH-VOL04-P03-SWATCH-WIDTH]: 2x8 Antique-Brass Enamel Tin — >=44x44px at 390px, zero right-edge clip at 360px! */}
        <div
          role="radiogroup"
          aria-label="16-Color Studio Artist Palette"
          style={{
            display: 'grid',
            gridTemplateColumns: isCompactLandscapeDock
              ? 'repeat(4, minmax(0, 1fr))'
              : 'repeat(8, minmax(0, 1fr))',
            width: '100%',
            boxSizing: 'border-box',
            rowGap: '2px',
            columnGap: isCompactLandscapeDock ? '2px' : '1px',
            paddingLeft: '0px',
            paddingRight: '0px',
            overflowX: 'hidden',
          }}
        >
          {studioPalette.map((swatch) => {
            const isSelected = swatch.index === activeColorIndex && isColorDepositingMedium(medium) && !panMode;
            return (
              <button
                key={swatch.index}
                type="button"
                role="radio"
                aria-checked={isSelected}
                aria-label={`${swatch.name} pigment`}
                onClick={() => handleSwatchPick(swatch)}
                style={{
                  width: '100%',
                  minWidth: 0,
                  minHeight: '44px',
                  paddingTop: isNarrowPhone ? '3px' : '4px',
                  paddingBottom: isNarrowPhone ? '3px' : '4px',
                  paddingLeft: isNarrowPhone ? '3px' : '4px',
                  paddingRight: isNarrowPhone ? '3px' : '4px',
                  boxSizing: 'border-box',
                  borderWidth: isSelected ? '2px' : '1px',
                  borderStyle: 'solid',
                  borderColor: isSelected ? PRINT_PALETTE.ink : '#CBBFA6',
                  backgroundColor: isSelected ? '#FAF7F0' : '#F3ECE0',
                  boxShadow: isSelected
                    ? 'inset 0 0 0 1.5px #C9A045, 0 2px 5px rgba(28, 27, 25, 0.22)'
                    : 'none',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                }}
              >
                <span
                  aria-hidden="true"
                  style={{
                    width: '100%',
                    height: '100%',
                    borderRadius: '2px',
                    backgroundColor: swatch.hex,
                    borderWidth: '1px',
                    borderStyle: 'solid',
                    borderColor: 'rgba(28, 27, 25, 0.28)',
                    boxShadow:
                      'inset 0 2px 0 rgba(255, 255, 255, 0.32), inset 0 -2px 0 rgba(28, 27, 25, 0.2)',
                    display: 'block',
                  }}
                />
              </button>
            );
          })}
        </div>
      </div>
    );

    const renderFooterBar = () => (
      <div
        style={{
          position: 'relative',
          flexShrink: 0,
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {/* Two-Option Page 3 Inline Confirm Strip (Reset Coloring vs Start Over from Dot 1) */}
        {resetMenuOpen && hasTwoOptionReset && (
          <div
            role="group"
            aria-label="Reset options"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '6px',
              paddingTop: '4px',
              paddingBottom: '4px',
              paddingLeft: '8px',
              paddingRight: '8px',
              backgroundColor: '#EFE4CE',
              borderTopWidth: '1.5px',
              borderBottomWidth: '1px',
              borderLeftWidth: '0px',
              borderRightWidth: '0px',
              borderStyle: 'solid',
              borderTopColor: '#9B7426',
              borderBottomColor: '#CBBFA6',
              borderLeftColor: 'transparent',
              borderRightColor: 'transparent',
            }}
          >
            <button
              type="button"
              onClick={() => {
                setResetMenuOpen(false);
                onResetColoringOnly?.();
              }}
              style={{
                flex: '1 1 0',
                minHeight: '44px',
                paddingTop: '0px',
                paddingBottom: '0px',
                paddingLeft: '8px',
                paddingRight: '8px',
                borderWidth: '1.5px',
                borderStyle: 'solid',
                borderColor: '#735318',
                backgroundColor: PRINT_PALETTE.paper,
                color: PRINT_PALETTE.ink,
                fontFamily: PRINT_TYPOGRAPHY.uiFamily,
                fontSize: '12px',
                fontWeight: 700,
                whiteSpace: 'nowrap',
                cursor: 'pointer',
              }}
            >
              Reset Coloring
            </button>

            <button
              type="button"
              onClick={() => {
                setResetMenuOpen(false);
                onFullPageReset?.();
              }}
              style={{
                flex: '1 1 0',
                minHeight: '44px',
                paddingTop: '0px',
                paddingBottom: '0px',
                paddingLeft: '8px',
                paddingRight: '8px',
                borderWidth: '1.5px',
                borderStyle: 'solid',
                borderColor: PRINT_PALETTE.vermilion,
                backgroundColor: '#FBEAE7',
                color: PRINT_PALETTE.vermilion,
                fontFamily: PRINT_TYPOGRAPHY.uiFamily,
                fontSize: '12px',
                fontWeight: 700,
                whiteSpace: 'nowrap',
                cursor: 'pointer',
              }}
            >
              Start Over (Dot 1)
            </button>

            <button
              type="button"
              aria-label="Cancel reset"
              onClick={() => {
                onPlayFoley('ui_click');
                setResetMenuOpen(false);
              }}
              style={{
                minWidth: '44px',
                minHeight: '44px',
                paddingTop: '0px',
                paddingBottom: '0px',
                paddingLeft: '8px',
                paddingRight: '8px',
                borderWidth: '1px',
                borderStyle: 'solid',
                borderColor: PRINT_PALETTE.paperRule,
                backgroundColor: PRINT_PALETTE.paper,
                color: PRINT_PALETTE.graphite,
                fontFamily: PRINT_TYPOGRAPHY.uiFamily,
                fontSize: '12px',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              ✕
            </button>
          </div>
        )}

        <div
          style={{
            minHeight: '48px',
            paddingTop: '2px',
            paddingBottom: '2px',
            paddingLeft: '6px',
            paddingRight: '6px',
            boxSizing: 'border-box',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: isCompactLandscapeDock ? 'wrap' : 'nowrap',
            gap: '4px',
            backgroundColor: PRINT_PALETTE.paperWarm,
          }}
        >
          {/* Mode Switcher: By Number | Free Color (ZERO By-Number "Find Remaining" in Free Color!) */}
          <div
            role="group"
            aria-label="Coloring mode"
            style={{ display: 'flex', alignItems: 'center', gap: '2px', flexShrink: 0 }}
          >
            <button
              type="button"
              aria-label="Switch to By Number mode"
              aria-pressed={false}
              onClick={() => {
                setResetMenuOpen(false);
                onSwitchToByNumber();
              }}
              style={{
                minWidth: '44px',
                minHeight: '44px',
                paddingTop: '0px',
                paddingBottom: '0px',
                paddingLeft: isNarrowPhone || hasTwoOptionReset ? '7px' : '9px',
                paddingRight: isNarrowPhone || hasTwoOptionReset ? '7px' : '9px',
                borderWidth: '1px',
                borderStyle: 'solid',
                borderColor: '#CBBFA6',
                backgroundColor: PRINT_PALETTE.paper,
                color: PRINT_PALETTE.ink,
                fontFamily: PRINT_TYPOGRAPHY.uiFamily,
                fontSize: '12px',
                fontWeight: 700,
                whiteSpace: 'nowrap',
                cursor: 'pointer',
              }}
            >
              {hasTwoOptionReset && isNarrowPhone ? 'By #' : 'By Number'}
            </button>

            <button
              type="button"
              aria-label="Free Color Studio mode"
              aria-pressed={true}
              style={{
                minWidth: '44px',
                minHeight: '44px',
                paddingTop: '0px',
                paddingBottom: '0px',
                paddingLeft: isNarrowPhone || hasTwoOptionReset ? '7px' : '9px',
                paddingRight: isNarrowPhone || hasTwoOptionReset ? '7px' : '9px',
                borderTopWidth: '1px',
                borderLeftWidth: '1px',
                borderRightWidth: '1px',
                borderBottomWidth: '2.5px',
                borderStyle: 'solid',
                borderTopColor: '#9B7426',
                borderLeftColor: '#9B7426',
                borderRightColor: '#9B7426',
                borderBottomColor: PRINT_PALETTE.cobalt,
                backgroundColor: '#EFE4CE',
                color: '#5A3E10',
                fontFamily: PRINT_TYPOGRAPHY.uiFamily,
                fontSize: '12px',
                fontWeight: 800,
                whiteSpace: 'nowrap',
                cursor: 'default',
              }}
            >
              {hasTwoOptionReset && isNarrowPhone ? 'Free' : 'Free Color'}
            </button>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
            {hasTwoOptionReset ? (
              <button
                type="button"
                aria-expanded={resetMenuOpen}
                aria-label="Reset options"
                onClick={() => {
                  onPlayFoley('ui_click');
                  setResetMenuOpen((v) => !v);
                }}
                style={{
                  minWidth: '44px',
                  minHeight: '44px',
                  paddingTop: '0px',
                  paddingBottom: '0px',
                  paddingLeft: '7px',
                  paddingRight: '7px',
                  borderWidth: '1px',
                  borderStyle: 'solid',
                  borderColor: resetMenuOpen ? '#735318' : '#CBBFA6',
                  backgroundColor: resetMenuOpen ? '#EFE4CE' : PRINT_PALETTE.paper,
                  color: PRINT_PALETTE.ink,
                  fontFamily: PRINT_TYPOGRAPHY.uiFamily,
                  fontSize: '12px',
                  fontWeight: 700,
                  whiteSpace: 'nowrap',
                  cursor: 'pointer',
                }}
              >
                Reset
              </button>
            ) : (
              alternateModeLabel &&
              onAlternateModeRequest && (
                <button
                  type="button"
                  onClick={onAlternateModeRequest}
                  style={{
                    minHeight: '44px',
                    paddingTop: '0px',
                    paddingBottom: '0px',
                    paddingLeft: '8px',
                    paddingRight: '8px',
                    borderWidth: '1px',
                    borderStyle: 'solid',
                    borderColor: '#9B7426',
                    backgroundColor: PRINT_PALETTE.paper,
                    color: PRINT_PALETTE.ink,
                    fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                    fontSize: '12px',
                    fontWeight: 700,
                    whiteSpace: 'nowrap',
                    cursor: 'pointer',
                  }}
                >
                  {alternateModeLabel}
                </button>
              )
            )}

            <button
              type="button"
              disabled={!coverage.hasAnyPaint && !isFramed}
              onClick={handleFrameClick}
              style={{
                minHeight: '44px',
                paddingTop: '0px',
                paddingBottom: '0px',
                paddingLeft: '10px',
                paddingRight: '10px',
                borderTopWidth: '1.5px',
                borderBottomWidth: '2.5px',
                borderLeftWidth: '0px',
                borderRightWidth: '0px',
                borderStyle: 'solid',
                borderTopColor: frameSavedToast
                  ? '#F0B841'
                  : coverage.hasAnyPaint || isFramed
                    ? '#C9A045'
                    : PRINT_PALETTE.paperRule,
                borderBottomColor: frameSavedToast
                  ? '#735318'
                  : coverage.hasAnyPaint || isFramed
                    ? '#7E1A28'
                    : PRINT_PALETTE.paperRule,
                borderLeftColor: 'transparent',
                borderRightColor: 'transparent',
                backgroundColor: frameSavedToast
                  ? '#9B7426'
                  : coverage.hasAnyPaint || isFramed
                    ? '#B8293D'
                    : PRINT_PALETTE.paper,
                color: frameSavedToast
                  ? '#FAF7F0'
                  : coverage.hasAnyPaint || isFramed
                    ? PRINT_PALETTE.inkOnAccent
                    : PRINT_PALETTE.graphite,
                opacity: coverage.hasAnyPaint || isFramed ? 1 : 0.55,
                fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                fontSize: '12px',
                fontWeight: 700,
                whiteSpace: 'nowrap',
                cursor: coverage.hasAnyPaint || isFramed ? 'pointer' : 'default',
                transition: 'background-color 180ms ease, border-color 180ms ease',
              }}
            >
              {frameSavedToast ? 'Saved ✓' : isFramed ? 'Update Frame' : 'Frame Artwork'}
            </button>
          </div>
        </div>
      </div>
    );

    // Keep visible canvas buffer freshly painted whenever layout orientation or viewport dimensions change
    // ([P1-MAJOR-VOL04-P03-COLOR-WIPE]: 390x844 -> 360x660 -> 844x390 never blanks painted bitmap!)
    useEffect(() => {
      if (assetsReady) {
        flushSurfaceToCanvas(null);
      }
    }, [assetsReady, containerSize.h, containerSize.w, flushSurfaceToCanvas, isHorizontalSplitStudio, viewportMode]);

    const canvasStage = (
      <div
        key="adult-coloring-canvas-stage"
        ref={stageWrapRef}
        style={{
          position: 'relative',
          order: isHorizontalSplitStudio ? 0 : 1,
          flex: '1 1 0',
          minHeight: 0,
          minWidth: 0,
          width: isHorizontalSplitStudio ? undefined : '100%',
          height: isHorizontalSplitStudio ? '100%' : undefined,
        }}
      >
        <InteractivePaperViewport
          ref={viewportRef}
          contentWidth={mapDims.w || puzzle.width || 1024}
          contentHeight={mapDims.h || puzzle.height || 1024}
          enableLoupe={false}
          enableDoubleTapZoom={true}
          showZoomControls={false}
          onZoomChange={handleViewportZoomChange}
          shouldCaptureSingleDrag={shouldCaptureSingleDrag}
          onSingleDragStart={handleSingleDragStart}
          onSingleDragMove={handleSingleDragMove}
          onSingleDragEnd={handleSingleDragEnd}
          onSingleDragCancel={handleSingleDragCancel}
        >
          <div
            style={{
              position: 'relative',
              width: '100%',
              height: '100%',
              backgroundColor: PRINT_PALETTE.paper,
              cursor: panMode ? 'grab' : 'crosshair',
            }}
          >
            {/* Layer 2: Tactile Hand-Painted RGBA Studio Canvas */}
            <canvas
              ref={paintCanvasRef}
              style={{
                position: 'absolute',
                inset: 0,
                width: '100%',
                height: '100%',
                display: 'block',
              }}
            />

            {/* Layer 3: Crisp Black Ink Line-Art PNG Strictly Protected On Top (multiply, pointer-events: none!) */}
            {assetsReady && (
              <img
                src={inkUrl}
                alt=""
                aria-hidden="true"
                draggable={false}
                style={{
                  position: 'absolute',
                  inset: 0,
                  width: '100%',
                  height: '100%',
                  display: 'block',
                  mixBlendMode: 'multiply',
                  pointerEvents: 'none',
                  userSelect: 'none',
                }}
              />
            )}

            {!assetsReady && !assetsError && (
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontFamily: PRINT_TYPOGRAPHY.uiFamily,
                  fontSize: '14px',
                  color: PRINT_PALETTE.graphite,
                }}
              >
                Preparing artist paper…
              </div>
            )}

            {assetsError && (
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  paddingTop: '16px',
                  paddingBottom: '16px',
                  paddingLeft: '16px',
                  paddingRight: '16px',
                  fontFamily: PRINT_TYPOGRAPHY.uiFamily,
                  fontSize: '14px',
                  color: PRINT_PALETTE.vermilion,
                }}
              >
                Coloring plate assets could not be loaded.
              </div>
            )}
          </div>
        </InteractivePaperViewport>

        {/* [P1-FEEDBACK | Update Frame] Unmistakable warm antique-brass confirmation toast (2.4s, non-blocking) */}
        {frameSavedToast && (
          <div
            role="status"
            aria-live="polite"
            data-keepsake-saved-toast="visible"
            style={{
              position: 'absolute',
              left: '50%',
              bottom: '10px',
              transform: 'translateX(-50%)',
              paddingTop: '6px',
              paddingBottom: '6px',
              paddingLeft: '14px',
              paddingRight: '14px',
              backgroundColor: '#FAF2DF',
              color: '#4D3208',
              borderTopWidth: '1.5px',
              borderBottomWidth: '2.5px',
              borderLeftWidth: '1.5px',
              borderRightWidth: '1.5px',
              borderStyle: 'solid',
              borderTopColor: '#C9A045',
              borderBottomColor: '#735318',
              borderLeftColor: '#C9A045',
              borderRightColor: '#C9A045',
              boxShadow: '0 6px 18px rgba(28, 27, 25, 0.22)',
              fontFamily: PRINT_TYPOGRAPHY.uiFamily,
              fontSize: '13px',
              fontWeight: 800,
              letterSpacing: '0.01em',
              whiteSpace: 'nowrap',
              pointerEvents: 'none',
              zIndex: 26,
            }}
          >
            ✓ Saved to Studio Keepsake!
          </div>
        )}

        {/* Zero-Lag Antique-Brass Precision Touch Reticle / Smart Offset Loupe (~56px above fingertip) */}
        <div
          ref={reticleWrapRef}
          aria-hidden="true"
          data-touch-reticle="hidden"
          style={{
            position: 'absolute',
            left: '0px',
            top: '0px',
            width: '84px',
            height: '84px',
            borderRadius: '50%',
            borderWidth: '2px',
            borderStyle: 'solid',
            borderColor: '#9B7426',
            boxShadow:
              '0 6px 16px rgba(28, 27, 25, 0.24), inset 0 0 0 1.5px rgba(247, 243, 233, 0.92)',
            backgroundColor: PRINT_PALETTE.paper,
            pointerEvents: 'none',
            overflow: 'hidden',
            opacity: 0,
            zIndex: 28,
            willChange: 'transform, opacity',
          }}
        >
          <canvas
            ref={reticleCanvasRef}
            style={{ width: '84px', height: '84px', display: 'block' }}
          />
        </div>
      </div>
    );

    return (
      <div
        ref={rootRef}
        style={{
          position: 'relative',
          display: 'flex',
          flexDirection: isHorizontalSplitStudio ? 'row' : 'column',
          width: '100%',
          height: '100%',
          backgroundColor: PRINT_PALETTE.paper,
          overflow: 'hidden',
        }}
      >
        {canvasStage}
        {isHorizontalSplitStudio ? (
          <div
            data-studio-landscape-dock="true"
            style={{
              order: 1,
              width: isWideLandscapeDock ? '366px' : isDesktopStudio ? '296px' : '262px',
              flexShrink: 0,
              height: '100%',
              overflowY: 'auto',
              paddingTop: isWideLandscapeDock ? '0px' : '46px',
              boxSizing: 'border-box',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'flex-start',
              backgroundColor: '#F3ECE0',
              borderTopWidth: '0px',
              borderBottomWidth: '0px',
              borderRightWidth: '0px',
              borderLeftWidth: '1.5px',
              borderStyle: 'solid',
              borderTopColor: 'transparent',
              borderBottomColor: 'transparent',
              borderRightColor: 'transparent',
              borderLeftColor: '#C9A045',
            }}
          >
            {renderBrushBar()}
            {renderControlsAndZoomBar()}
            {render16PigmentTin()}
            {renderFooterBar()}
          </div>
        ) : (
          <>
            <div style={{ order: 0, flexShrink: 0 }}>{renderBrushBar()}</div>
            <div style={{ order: 2, flexShrink: 0 }}>{renderControlsAndZoomBar()}</div>
            <div style={{ order: 3, flexShrink: 0 }}>{render16PigmentTin()}</div>
            <div style={{ order: 4, flexShrink: 0 }}>{renderFooterBar()}</div>
          </>
        )}
      </div>
    );
  },
);
