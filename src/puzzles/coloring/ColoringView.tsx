import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  PRINT_PALETTE,
  PRINT_TYPOGRAPHY,
  resolveAssetUrl,
  type ColoringPlateData,
  type ColoringRegion,
  type PuzzlePageProps,
} from '../../contracts';
import {
  InteractivePaperViewport,
  type InteractivePaperViewportHandle,
  type ViewportPointInfo,
} from '../shared/InteractivePaperViewport';
import {
  AdultColoringCanvas,
  clearKeepsakeArtworkFromLocalStorage,
  purgeStaleKeepsakeArtworkFromLocalStorage,
  type AdultColoringCanvasHandle,
} from './AdultColoringCanvas';
import {
  buildInkComponentMap,
  buildStudioArtistPalette,
  type BrushStudioSurface,
  type InkComponentMapResult,
  type PaintedCoverageSummary,
} from './brushEngine';
import {
  computeColorProgress,
  computeColoringPlateSignature,
  computeColoringProgressPercent,
  decodeRegionIdFromRgb,
  fillColoringRegion,
  findRemainingColoringRegion,
  getSwatchByIndex,
  hasStaleColoringPlateSignature,
  hydrateColoringState,
  isColoringSolved,
  redoColoring,
  resetColoring,
  selectColoringSwatch,
  setColoringMode,
  undoColoring,
  type ColoringState,
} from './engine';

export interface ColoringViewProps extends PuzzlePageProps<ColoringPlateData, ColoringState> {
  /** Optional alternate-mode toggle label (e.g. 'Back to Dots' when embedded inside DotToDotView) */
  alternateModeLabel?: string;
  onAlternateModeRequest?: () => void;
  /** Optional Page 3 Reset Coloring ONLY hook (wipes Stage 2 paint/fills while keeping Stage 1 dots!) */
  onResetColoringOnly?: () => void;
  /** Optional full-page reset hook when embedded in 2-stage Dot-to-Dot (resets to Dot 1 / 0%!) */
  onFullPageReset?: () => void;
  /** Canonical page ID used for Studio Keepsake storage key `gm_artwork_<pageId>` */
  keepsakePageId?: string;
}

interface RegionBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

interface ActiveBloom {
  regionId: number;
  hex: string;
  rgb: [number, number, number];
  bounds: RegionBounds | null;
  tapX: number;
  tapY: number;
  maxRadius: number;
  startMs: number;
  durationMs: number;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const num = parseInt(clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

const PAPER_RGB = hexToRgb(PRINT_PALETTE.paper);

function formatColoringZoomLabel(scale: number): string {
  const rounded = Math.round(scale * 10) / 10;
  return Number.isInteger(rounded) ? `${rounded}×` : `${rounded.toFixed(1)}×`;
}

export const ColoringView: React.FC<ColoringViewProps> = ({
  puzzle,
  savedState,
  solved: externalSolved,
  viewportMode,
  keyboardChannel,
  onStateChange,
  onKeyboardSpecChange,
  onCapabilitiesChange,
  onContextStripChange,
  onPlayFoley,
  onSolved,
  registerHandle,
  alternateModeLabel,
  onAlternateModeRequest,
  onResetColoringOnly,
  onFullPageReset,
  keepsakePageId,
}) => {
  const [state, setState] = useState<ColoringState>(() =>
    hydrateColoringState(puzzle, savedState),
  );
  const [isZoomed, setIsZoomed] = useState(false);
  const [zoomScale, setZoomScale] = useState(1);
  const [resetMenuOpen, setResetMenuOpen] = useState(false);

  // Round 44 P2: Auto-cancel open 2-tap reset confirm strip after 3000ms (cleaned up on unmount)
  useEffect(() => {
    if (!resetMenuOpen) return;
    const id = window.setTimeout(() => setResetMenuOpen(false), 3000);
    return () => window.clearTimeout(id);
  }, [resetMenuOpen]);
  const [assetsReady, setAssetsReady] = useState(false);
  const [assetsError, setAssetsError] = useState(false);
  const [pulseRegion, setPulseRegion] = useState<ColoringRegion | null>(null);
  const [wrongFlashRegionId, setWrongFlashRegionId] = useState<number | null>(null);
  const [wrongColorGuidance, setWrongColorGuidance] = useState<{
    message: string;
    hex: string;
  } | null>(null);
  const [shakingPlate, setShakingPlate] = useState(false);
  const [bloomTick, setBloomTick] = useState(0);
  const [shellSyncTick, setShellSyncTick] = useState(0);
  const [studioUndoRedo, setStudioUndoRedo] = useState({ canUndo: false, canRedo: false });
  const [liveFreeCoveragePercent, setLiveFreeCoveragePercent] = useState<number>(
    () => hydrateColoringState(puzzle, savedState).freeCoveragePercent ?? 0,
  );

  const stateRef = useRef(state);
  stateRef.current = state;
  const viewportRef = useRef<InteractivePaperViewportHandle | null>(null);
  const studioRef = useRef<AdultColoringCanvasHandle | null>(null);
  /** [P1-MAJOR-VOL04-P03-COLOR-WIPE]: Retained across Free <-> By # toggles so hand-painted pixels & Undo never wipe! */
  const freeStudioSurfaceRef = useRef<BrushStudioSurface | null>(null);
  const displayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const solvedFiredRef = useRef(externalSolved);
  const startedAtRef = useRef(Date.now());
  const prevSavedStateRef = useRef<ColoringState | null | undefined>(savedState);

  const effectiveKeepsakePageId = keepsakePageId ?? puzzle.id;
  const plateSignature = useMemo(() => computeColoringPlateSignature(puzzle), [puzzle]);
  const studioPalette = useMemo(() => buildStudioArtistPalette(puzzle.palette), [puzzle.palette]);

  useEffect(() => {
    const id = window.setTimeout(() => setShellSyncTick((t) => t + 1), 0);
    return () => window.clearTimeout(id);
  }, [puzzle.id]);

  // Offscreen high-speed buffers for O(1) region lookup, 4-connected ink-component lock & zero-halo multiply ink compositing
  const regionIdBufRef = useRef<Int32Array | null>(null);
  const inkComponentMapRef = useRef<InkComponentMapResult | null>(null);
  const regionBoundsRef = useRef<Map<number, RegionBounds>>(new Map());
  const mapDimsRef = useRef<{ w: number; h: number }>({ w: puzzle.width, h: puzzle.height });
  const fillCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const hatchCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const bloomMaskCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const bloomWorkCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const inkImgRef = useRef<HTMLImageElement | null>(null);
  const bloomRef = useRef<ActiveBloom | null>(null);
  const animRafRef = useRef<number | null>(null);

  useEffect(() => {
    const staleDetected = hasStaleColoringPlateSignature(puzzle, savedState);
    const purgedKeepsake = purgeStaleKeepsakeArtworkFromLocalStorage(
      effectiveKeepsakePageId,
      puzzle.id,
      plateSignature,
    );
    if (staleDetected) {
      clearKeepsakeArtworkFromLocalStorage(effectiveKeepsakePageId, puzzle.id);
    }
    const next = hydrateColoringState(puzzle, savedState);
    freeStudioSurfaceRef.current = null;
    setState(next);
    stateRef.current = next;
    setLiveFreeCoveragePercent(next.freeCoveragePercent ?? 0);
    setIsZoomed(false);
    setZoomScale(1);
    solvedFiredRef.current = staleDetected ? false : externalSolved || isColoringSolved(next, puzzle);
    setPulseRegion(null);
    setWrongFlashRegionId(null);
    setWrongColorGuidance(null);
    setShakingPlate(false);
    startedAtRef.current = Date.now();
    prevSavedStateRef.current = savedState;
    if (staleDetected || purgedKeepsake) {
      // [P0-BLOCKER-P12-STALESAVE]: Replace stale pre-rebuild paint in Shell save cleanly so old artwork never smears or stays solved!
      onStateChange(next, computeColoringProgressPercent(next, puzzle));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [puzzle.id, plateSignature]);

  // Reset live zoom readout whenever switching between Free Color & By Number (each mode mounts its own 1x viewport!)
  useEffect(() => {
    setIsZoomed(false);
    setZoomScale(1);
  }, [state.mode]);

  // [P0-BLOCKER-P12-01] Guard standalone Coloring page against Shell Play Again / Clear Page deleting savedState directly:
  // Unconditionally wipe surface pixels, freePaintDataUrl, gm_artwork_<pageId>, isFramed, solvedFiredRef, and notify onStateChange(fresh, 0)!
  useEffect(() => {
    const prevSaved = prevSavedStateRef.current;
    prevSavedStateRef.current = savedState;
    if (!onFullPageReset && prevSaved != null && savedState == null) {
      solvedFiredRef.current = false;
      setResetMenuOpen(false);
      setPulseRegion(null);
      setWrongFlashRegionId(null);
      setWrongColorGuidance(null);
      setShakingPlate(false);
      setIsZoomed(false);
      setZoomScale(1);
      setLiveFreeCoveragePercent(0);
      startedAtRef.current = Date.now();
      viewportRef.current?.resetZoom();
      studioRef.current?.resetZoom();
      studioRef.current?.clearPaint();
      freeStudioSurfaceRef.current?.clear();
      freeStudioSurfaceRef.current = null;
      clearKeepsakeArtworkFromLocalStorage(effectiveKeepsakePageId, puzzle.id);
      const fresh = resetColoring(puzzle, stateRef.current.mode);
      stateRef.current = fresh;
      setState(fresh);
      setShellSyncTick((t) => t + 1);
      onStateChange(fresh, 0);
    }
  }, [effectiveKeepsakePageId, onFullPageReset, onStateChange, puzzle, savedState]);

  // Keep solvedFiredRef in sync whenever Shell un-solves the page (e.g., Play Again or Undo below 100%)
  useEffect(() => {
    if (!externalSolved && !isColoringSolved(stateRef.current, puzzle)) {
      solvedFiredRef.current = false;
    }
  }, [externalSolved, puzzle]);

  // Rebuild offscreen fill buffer from current filledRegions
  const rebuildFillCanvas = useCallback(
    (filledRegions: Record<number, number>) => {
      const idBuf = regionIdBufRef.current;
      const fillCanvas = fillCanvasRef.current;
      if (!idBuf || !fillCanvas) return;
      const { w, h } = mapDimsRef.current;
      const ctx = fillCanvas.getContext('2d');
      if (!ctx) return;

      const colorLookup = new Map<number, [number, number, number]>();
      for (const [ridStr, swatchIdx] of Object.entries(filledRegions)) {
        const swatch = getSwatchByIndex(puzzle, swatchIdx);
        if (swatch) {
          colorLookup.set(Number(ridStr), hexToRgb(swatch.hex));
        }
      }

      const imgData = ctx.createImageData(w, h);
      const out = imgData.data;
      const total = w * h;
      for (let i = 0; i < total; i++) {
        const rid = idBuf[i];
        const rgb = rid > 0 ? colorLookup.get(rid) : undefined;
        const p = i * 4;
        if (rgb) {
          out[p] = rgb[0];
          out[p + 1] = rgb[1];
          out[p + 2] = rgb[2];
          out[p + 3] = 255;
        } else {
          out[p] = PAPER_RGB[0];
          out[p + 1] = PAPER_RGB[1];
          out[p + 2] = PAPER_RGB[2];
          out[p + 3] = 255;
        }
      }
      ctx.putImageData(imgData, 0, 0);
    },
    [puzzle],
  );

  // Rebuild offscreen subtle diagonal hatch highlight for uncolored active-number regions
  const rebuildHatchCanvas = useCallback(
    (curState: ColoringState) => {
      const idBuf = regionIdBufRef.current;
      const hatchCanvas = hatchCanvasRef.current;
      if (!idBuf || !hatchCanvas) return;
      const { w, h } = mapDimsRef.current;
      const ctx = hatchCanvas.getContext('2d');
      if (!ctx) return;

      ctx.clearRect(0, 0, w, h);
      if (curState.mode !== 'by-number') return;

      const activeTargets = new Set<number>();
      for (const r of puzzle.regions) {
        if (
          r.targetColorIndex === curState.activeColorIndex &&
          curState.filledRegions[r.id] !== r.targetColorIndex
        ) {
          activeTargets.add(r.id);
        }
      }
      if (activeTargets.size === 0) return;

      const imgData = ctx.createImageData(w, h);
      const out = imgData.data;
      for (let y = 0; y < h; y++) {
        const rowOff = y * w;
        for (let x = 0; x < w; x++) {
          const rid = idBuf[rowOff + x];
          if (rid > 0 && activeTargets.has(rid)) {
            const stripe = (x + y) % 10 < 3;
            const p = (rowOff + x) * 4;
            out[p] = 74;
            out[p + 1] = 78;
            out[p + 2] = 84;
            out[p + 3] = stripe ? 42 : 14;
          }
        }
      }
      ctx.putImageData(imgData, 0, 0);
    },
    [puzzle.regions],
  );

  const isSolvedNow = externalSolved || isColoringSolved(state, puzzle);
  // [P1-MAJOR-VOL04-P03-COLOR-WIPE]: Framing Free Color sets externalSolved=true, but By # should ONLY
  // hide numbered panes or announce "MASTERPIECE · 100%" when ALL By-Number regions are actually filled!
  const isByNumberComplete =
    puzzle.regions.length > 0 &&
    puzzle.regions.every((r) => state.filledRegions[r.id] === r.targetColorIndex);

  // Master high-DPI Display Canvas render function
  const renderDisplayCanvas = useCallback(() => {
    const canvas = displayCanvasRef.current;
    const fillCanvas = fillCanvasRef.current;
    const inkImg = inkImgRef.current;
    if (!canvas || !fillCanvas || !inkImg) return;

    const { w, h } = mapDimsRef.current;
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const maxCanvasSide = 2048;
    const scaleFactor = Math.min(dpr, 1.5, maxCanvasSide / Math.max(1, w, h));
    const targetW = Math.max(1, Math.round(w * scaleFactor));
    const targetH = Math.max(1, Math.round(h * scaleFactor));

    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const curState = stateRef.current;
    const solvedNow =
      puzzle.regions.length > 0 &&
      puzzle.regions.every((r) => curState.filledRegions[r.id] === r.targetColorIndex);

    ctx.save();
    ctx.scale(targetW / w, targetH / h);

    // 1. Base paper + filled color buffer
    ctx.drawImage(fillCanvas, 0, 0, w, h);

    // 2. Active-number subtle graphite cross-hatch (Color-by-Number clarity without neon!)
    if (!solvedNow && curState.mode === 'by-number' && hatchCanvasRef.current) {
      ctx.drawImage(hatchCanvasRef.current, 0, 0, w, h);
    }

    // 3. Pixel-perfect region-clipped jewel-tone stained-glass wash bloom (zero bleed, zero persistent blotch!)
    const bloom = bloomRef.current;
    if (bloom) {
      const elapsed = performance.now() - bloom.startMs;
      const t = Math.min(1, elapsed / bloom.durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      const r = Math.max(8, bloom.maxRadius * eased);
      const fade = 1 - t;
      const maskCanvas = bloomMaskCanvasRef.current;
      const workCanvas = bloomWorkCanvasRef.current;

      if (bloom.bounds && maskCanvas && workCanvas && workCanvas.width > 0 && workCanvas.height > 0) {
        const bw = workCanvas.width;
        const bh = workCanvas.height;
        const wctx = workCanvas.getContext('2d');
        if (wctx) {
          const localX = bloom.tapX - bloom.bounds.minX;
          const localY = bloom.tapY - bloom.bounds.minY;
          wctx.clearRect(0, 0, bw, bh);
          wctx.globalCompositeOperation = 'source-over';
          wctx.drawImage(maskCanvas, 0, 0);
          wctx.globalCompositeOperation = 'source-in';

          // Luminous stained-glass radial enamel sheen expanding from fingertip
          const grad = wctx.createRadialGradient(localX, localY, 0, localX, localY, r);
          grad.addColorStop(0, `rgba(255, 250, 232, ${(fade * 0.52).toFixed(3)})`);
          grad.addColorStop(
            0.58,
            `rgba(${bloom.rgb[0]}, ${bloom.rgb[1]}, ${bloom.rgb[2]}, ${(fade * 0.24).toFixed(3)})`,
          );
          grad.addColorStop(1, 'rgba(255, 250, 232, 0)');
          wctx.fillStyle = grad;
          wctx.fillRect(0, 0, bw, bh);

          // Crisp antique-brass edge ripple riding the expanding jewel wave inside the exact facet
          wctx.beginPath();
          wctx.arc(localX, localY, r, 0, Math.PI * 2);
          wctx.strokeStyle = '#C9A045';
          wctx.globalAlpha = fade * 0.72;
          wctx.lineWidth = Math.max(2.2, w * 0.0036);
          wctx.stroke();

          wctx.globalAlpha = 1;
          wctx.globalCompositeOperation = 'source-over';
          ctx.drawImage(workCanvas, bloom.bounds.minX, bloom.bounds.minY, bw, bh);
        }
      } else {
        ctx.save();
        ctx.beginPath();
        ctx.arc(bloom.tapX, bloom.tapY, r, 0, Math.PI * 2);
        ctx.strokeStyle = '#C9A045';
        ctx.globalAlpha = fade * 0.55;
        ctx.lineWidth = Math.max(3, w * 0.005);
        ctx.stroke();
        ctx.restore();
      }
      if (t >= 1) {
        bloomRef.current = null;
      }
    }

    // 4. Composite crisp anti-aliased ink linework ON TOP with multiply blend -> zero white halos!
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.drawImage(inkImg, 0, 0, w, h);
    ctx.restore();

    // 5. Render crisp IBM Plex Sans numbers at EDT argmax centers in Color-by-Number mode
    // [P1-MAJOR-P12-03] Crisp white/ivory double halo (paint-order: stroke; stroke: #F7F3E9) for effortless 1x readability over upper-arch filigree!
    if (!solvedNow && curState.mode === 'by-number') {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.miterLimit = 2;
      const plateScale = Math.max(1, Math.min(w, h) / 1024);
      const minFont = Math.round(15 * plateScale);
      const maxFont = Math.round(30 * plateScale);
      for (const region of puzzle.regions) {
        const alreadyRight = curState.filledRegions[region.id] === region.targetColorIndex;
        if (alreadyRight) continue;
        const isTargetActive = region.targetColorIndex === curState.activeColorIndex;
        const isWrongFlash = wrongFlashRegionId === region.id;
        const fontPx = Math.max(
          minFont,
          Math.min(maxFont, Math.round(region.maxInscribedRadiusPx * 0.94)),
        );
        const lx = region.labelX * w;
        const ly = region.labelY * h;
        const label = String(region.targetColorIndex);

        ctx.font = `${isTargetActive || isWrongFlash ? 800 : 700} ${fontPx}px ${PRINT_TYPOGRAPHY.uiFamily}`;

        // Outer warm-paper halo + luminous white shadow (paint-order: stroke behind fill)
        ctx.shadowColor = 'rgba(255, 255, 255, 0.95)';
        ctx.shadowBlur = Math.max(4, fontPx * 0.24);
        ctx.lineWidth = Math.max(5.5, fontPx * 0.36);
        ctx.strokeStyle = '#F7F3E9';
        ctx.strokeText(label, lx, ly);

        // Inner pure-white crisp rim directly around digit strokes
        ctx.shadowBlur = 0;
        ctx.lineWidth = Math.max(3, fontPx * 0.2);
        ctx.strokeStyle = '#FFFFFF';
        ctx.strokeText(label, lx, ly);

        ctx.fillStyle = isWrongFlash
          ? PRINT_PALETTE.vermilion
          : isTargetActive
            ? PRINT_PALETTE.cobalt
            : '#1C1B19';
        ctx.fillText(label, lx, ly);
      }
      ctx.restore();
    }

    // 6. Pulsing antique-brass & sapphire compass ring when "Find Remaining" or Hint locates a region
    if (pulseRegion) {
      const lx = pulseRegion.labelX * w;
      const ly = pulseRegion.labelY * h;
      const phase = (performance.now() % 1100) / 1100;
      const baseR = Math.max(22, pulseRegion.maxInscribedRadiusPx * 1.15);
      const ringR = baseR + phase * Math.max(20, w * 0.035);
      ctx.save();
      ctx.beginPath();
      ctx.arc(lx, ly, ringR, 0, Math.PI * 2);
      ctx.strokeStyle = '#9B7426';
      ctx.globalAlpha = 1 - phase * 0.85;
      ctx.lineWidth = Math.max(3, w * 0.005);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(lx, ly, baseR * 0.72, 0, Math.PI * 2);
      ctx.strokeStyle = PRINT_PALETTE.cobalt;
      ctx.globalAlpha = 0.88;
      ctx.lineWidth = Math.max(2.5, w * 0.004);
      ctx.stroke();

      // Subtle 4-point brass drafting ticks
      const tickIn = baseR * 0.56;
      const tickOut = baseR * 0.92;
      ctx.strokeStyle = '#735318';
      ctx.lineWidth = Math.max(1.8, w * 0.0028);
      ctx.beginPath();
      ctx.moveTo(lx - tickOut, ly);
      ctx.lineTo(lx - tickIn, ly);
      ctx.moveTo(lx + tickIn, ly);
      ctx.lineTo(lx + tickOut, ly);
      ctx.moveTo(lx, ly - tickOut);
      ctx.lineTo(lx, ly - tickIn);
      ctx.moveTo(lx, ly + tickIn);
      ctx.lineTo(lx, ly + tickOut);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }, [externalSolved, pulseRegion, puzzle, wrongFlashRegionId]);

  const rebuildFillCanvasRef = useRef(rebuildFillCanvas);
  rebuildFillCanvasRef.current = rebuildFillCanvas;
  const rebuildHatchCanvasRef = useRef(rebuildHatchCanvas);
  rebuildHatchCanvasRef.current = rebuildHatchCanvas;
  const renderDisplayCanvasRef = useRef(renderDisplayCanvas);
  renderDisplayCanvasRef.current = renderDisplayCanvas;

  // Load lossless 24-bit RGB regionMapUrl + crisp RGBA inkOverlayUrl ONLY when plate asset URLs change
  // ([P1-MAJOR-VOL04-P03-COLOR-WIPE]: Never tear down assetsReady when Frame Artwork flips externalSolved!)
  useEffect(() => {
    let cancelled = false;
    setAssetsReady(false);
    setAssetsError(false);
    inkComponentMapRef.current = null;

    const loadImg = (url: string) =>
      new Promise<HTMLImageElement>((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error(`Failed to load ${url}`));
        img.src = resolveAssetUrl(url);
      });

    Promise.all([loadImg(puzzle.regionMapUrl), loadImg(puzzle.inkOverlayUrl)])
      .then(([regionImg, inkImg]) => {
        if (cancelled) return;
        const w = regionImg.naturalWidth || puzzle.width || 1024;
        const h = regionImg.naturalHeight || puzzle.height || 1024;
        mapDimsRef.current = { w, h };

        // Decode 24-bit RGB region IDs ONCE into flat Int32Array for O(1) flood fill
        const off = document.createElement('canvas');
        off.width = w;
        off.height = h;
        const octx = off.getContext('2d', { willReadFrequently: true });
        if (!octx) {
          setAssetsError(true);
          return;
        }
        octx.imageSmoothingEnabled = false;
        octx.drawImage(regionImg, 0, 0, w, h);
        const pixels = octx.getImageData(0, 0, w, h).data;
        const idBuf = new Int32Array(w * h);
        const bounds = new Map<number, RegionBounds>();

        for (let y = 0; y < h; y++) {
          const rowOff = y * w;
          for (let x = 0; x < w; x++) {
            const idx = rowOff + x;
            const p = idx * 4;
            const rid = decodeRegionIdFromRgb(pixels[p], pixels[p + 1], pixels[p + 2]);
            idBuf[idx] = rid;
            if (rid > 0) {
              const b = bounds.get(rid);
              if (!b) {
                bounds.set(rid, { minX: x, minY: y, maxX: x, maxY: y });
              } else {
                if (x < b.minX) b.minX = x;
                if (y < b.minY) b.minY = y;
                if (x > b.maxX) b.maxX = x;
                if (y > b.maxY) b.maxY = y;
              }
            }
          }
        }

        regionIdBufRef.current = idBuf;
        regionBoundsRef.current = bounds;
        inkImgRef.current = inkImg;

        // Build pixel-exact 4-connected Ink-Component map (inkAlpha < 128) ONCE for Free Color Lines-On lock
        // and honest interior pixel-area coverage!
        octx.clearRect(0, 0, w, h);
        octx.imageSmoothingEnabled = false;
        octx.drawImage(inkImg, 0, 0, w, h);
        const inkPixels = octx.getImageData(0, 0, w, h).data;
        inkComponentMapRef.current = buildInkComponentMap(inkPixels, w, h, 128);

        const fillC = document.createElement('canvas');
        fillC.width = w;
        fillC.height = h;
        fillCanvasRef.current = fillC;

        const hatchC = document.createElement('canvas');
        hatchC.width = w;
        hatchC.height = h;
        hatchCanvasRef.current = hatchC;

        rebuildFillCanvasRef.current(stateRef.current.filledRegions);
        rebuildHatchCanvasRef.current(stateRef.current);
        setAssetsReady(true);
        renderDisplayCanvasRef.current();
      })
      .catch(() => {
        if (!cancelled) setAssetsError(true);
      });

    return () => {
      cancelled = true;
    };
  }, [puzzle.height, puzzle.inkOverlayUrl, puzzle.regionMapUrl, puzzle.width]);

  // Re-composite whenever state or pulse changes
  useEffect(() => {
    if (!assetsReady) return;
    rebuildFillCanvas(state.filledRegions);
    rebuildHatchCanvas(state);
    renderDisplayCanvas();
  }, [assetsReady, rebuildFillCanvas, rebuildHatchCanvas, renderDisplayCanvas, state]);

  // Lightweight RAF loop ONLY while a stained-glass bloom or finder pulse is actively animating
  useEffect(() => {
    if (!assetsReady) return;
    if (!pulseRegion && !bloomRef.current) {
      renderDisplayCanvas();
      return;
    }
    let active = true;
    const tick = () => {
      if (!active) return;
      renderDisplayCanvas();
      if (pulseRegion || bloomRef.current) {
        animRafRef.current = requestAnimationFrame(tick);
      }
    };
    animRafRef.current = requestAnimationFrame(tick);
    return () => {
      active = false;
      if (animRafRef.current !== null) cancelAnimationFrame(animRafRef.current);
    };
  }, [assetsReady, bloomTick, pulseRegion, renderDisplayCanvas]);

  const colorProgress = useMemo(() => computeColorProgress(state, puzzle), [puzzle, state]);

  // Publish Shell pencil-tray keyboard spec:
  // - In By-Number mode: ALWAYS keep PencilTray open (even after solving / Admire Page!) so player is never trapped!
  // - In Free Color mode: kind: 'none' (AdultColoringCanvas renders our full 16-Color Watercolor Tin & hides By-Number "Find Remaining"!)
  useEffect(() => {
    const isFree = state.mode === 'free';
    onKeyboardSpecChange(
      isFree
        ? { kind: 'none' }
        : {
            kind: 'pencil-tray',
            palette: puzzle.palette,
            activeColorIndex: state.activeColorIndex,
            coloringMode: 'by-number',
            colorProgress,
          },
    );
  }, [
    colorProgress,
    onKeyboardSpecChange,
    puzzle.palette,
    shellSyncTick,
    state.activeColorIndex,
    state.mode,
  ]);

  // Publish capabilities (Undo/Redo ALWAYS available even after solving / Admire Page!)
  // [P0-BLOCKER-ZOOM-01]: ColoringView & AdultColoringCanvas own the single live [- | 2.5x | +] zoom cluster
  // strictly outside the artwork, so report isZoomed: false to BookShell to eliminate the redundant duplicate "Zoom 1x" readout!
  useEffect(() => {
    const isFree = state.mode === 'free';
    onCapabilitiesChange({
      canUndo: isFree ? studioUndoRedo.canUndo : state.undoStack.length > 0,
      canRedo: isFree ? studioUndoRedo.canRedo : state.redoStack.length > 0,
      canHint: !isFree && !isByNumberComplete,
      isZoomed: false,
      hasAlternateMode: Boolean(alternateModeLabel),
      alternateModeLabel,
    });
  }, [
    alternateModeLabel,
    isByNumberComplete,
    onCapabilitiesChange,
    shellSyncTick,
    state.mode,
    state.redoStack.length,
    state.undoStack.length,
    studioUndoRedo.canRedo,
    studioUndoRedo.canUndo,
  ]);

  // Publish Shell contextStrip (P0-PASS4: crisp single-line strings so canvas NEVER shifts by 22px!)
  // [P0-BLOCKER-P12-STALESAVE]: Top strip % uses liveFreeCoveragePercent so top strip & "16 Pigments · X%" share 1 single source of truth!
  useEffect(() => {
    const percent = computeColoringProgressPercent(state, puzzle);
    const activeSwatch = getSwatchByIndex(puzzle, state.activeColorIndex);
    if (state.mode === 'free') {
      onContextStripChange({
        label: activeSwatch ? activeSwatch.name.toUpperCase() : 'STUDIO',
        text: 'Shade freely — ink stays crisp.',
        counter: `${liveFreeCoveragePercent}%`,
      });
    } else if (isByNumberComplete) {
      onContextStripChange({
        label: 'MASTERPIECE',
        text: `${puzzle.title} — finished in color!`,
        counter: '100%',
      });
    } else {
      onContextStripChange({
        label: activeSwatch ? `#${activeSwatch.index} ${activeSwatch.name}` : 'COLOR',
        text: 'Tap matching numbered panes.',
        counter: `${percent}%`,
      });
    }
  }, [isByNumberComplete, liveFreeCoveragePercent, onContextStripChange, puzzle, shellSyncTick, state]);

  const commitState = useCallback(
    (next: ColoringState) => {
      stateRef.current = next;
      setState(next);
      onStateChange(next, computeColoringProgressPercent(next, puzzle));
    },
    [onStateChange, puzzle],
  );

  const triggerFindRemaining = useCallback(
    (countAsHint: boolean) => {
      const found = findRemainingColoringRegion(stateRef.current, puzzle);
      if (!found) return;
      onPlayFoley('hint_rustle');
      const next: ColoringState = {
        ...stateRef.current,
        activeColorIndex: found.suggestedColorIndex,
        hintsUsed: countAsHint ? stateRef.current.hintsUsed + 1 : stateRef.current.hintsUsed,
      };
      commitState(next);
      setPulseRegion(found.region);
      viewportRef.current?.focusNormalizedPoint(found.region.labelX, found.region.labelY, 2.4);
      window.setTimeout(() => {
        setPulseRegion((cur) => (cur?.id === found.region.id ? null : cur));
      }, 2400);
    },
    [commitState, onPlayFoley, puzzle],
  );

  // Subscribe to Shell PaperPencilTray events (ALWAYS live — never locked during Admire Page!)
  useEffect(() => {
    return keyboardChannel.subscribe((ev) => {
      const cur = stateRef.current;
      if (ev.type === 'color-select') {
        onPlayFoley('ui_click');
        setPulseRegion(null);
        commitState(selectColoringSwatch(cur, puzzle, ev.colorIndex));
      } else if (ev.type === 'coloring-mode') {
        onPlayFoley('ui_click');
        setResetMenuOpen(false);
        let next = setColoringMode(cur, ev.mode);
        if (ev.mode === 'by-number' && !puzzle.palette.some((s) => s.index === next.activeColorIndex)) {
          next = { ...next, activeColorIndex: puzzle.palette[0]?.index ?? 1 };
        }
        commitState(next);
      } else if (ev.type === 'find-remaining') {
        if (cur.mode === 'by-number') {
          triggerFindRemaining(false);
        }
      }
    });
  }, [commitState, keyboardChannel, onPlayFoley, puzzle, triggerFindRemaining]);

  // Register imperative Shell handle (Undo/Redo ALWAYS live even after solving so players can step back!)
  useEffect(() => {
    registerHandle({
      requestHint() {
        if (solvedFiredRef.current || stateRef.current.mode === 'free') return;
        triggerFindRemaining(true);
      },
      undo() {
        if (stateRef.current.mode === 'free') {
          if (studioRef.current?.undo()) {
            onPlayFoley('pencil_tap');
          }
          return;
        }
        const next = undoColoring(stateRef.current);
        if (next !== stateRef.current) {
          if (!isColoringSolved(next, puzzle)) {
            solvedFiredRef.current = false;
          }
          onPlayFoley('pencil_tap');
          commitState(next);
        }
      },
      redo() {
        if (stateRef.current.mode === 'free') {
          if (studioRef.current?.redo()) {
            onPlayFoley('pencil_tap');
          }
          return;
        }
        const next = redoColoring(stateRef.current);
        if (next !== stateRef.current) {
          onPlayFoley('pencil_tap');
          commitState(next);
        }
      },
      reset() {
        // P0-PASS4: When embedded inside 2-stage Dot-to-Dot, Clear Page resets BOTH Coloring AND Dots back to Dot 1!
        setResetMenuOpen(false);
        studioRef.current?.clearPaint();
        freeStudioSurfaceRef.current?.clear();
        freeStudioSurfaceRef.current = null;
        clearKeepsakeArtworkFromLocalStorage(effectiveKeepsakePageId, puzzle.id);
        if (onFullPageReset) {
          onFullPageReset();
          return;
        }
        // [P0-BLOCKER-P12-01] Standalone ColoringView unconditional clean wipe (surface, paint URL, keepsake, framed, solved, zoom -> 0%)
        solvedFiredRef.current = false;
        setPulseRegion(null);
        setWrongFlashRegionId(null);
        setWrongColorGuidance(null);
        setShakingPlate(false);
        setIsZoomed(false);
        setZoomScale(1);
        setLiveFreeCoveragePercent(0);
        startedAtRef.current = Date.now();
        studioRef.current?.resetZoom();
        viewportRef.current?.resetZoom();
        onPlayFoley('page_flip');
        const fresh = resetColoring(puzzle, stateRef.current.mode);
        stateRef.current = fresh;
        setState(fresh);
        setShellSyncTick((t) => t + 1);
        onStateChange(fresh, 0);
      },
      zoomReset() {
        if (stateRef.current.mode === 'free') {
          studioRef.current?.resetZoom();
        } else {
          viewportRef.current?.resetZoom();
        }
      },
      triggerFollowUp(actionId: string) {
        if (actionId === 'alternate-mode') {
          onAlternateModeRequest?.();
        }
      },
    });
    return () => registerHandle(null);
  }, [
    commitState,
    effectiveKeepsakePageId,
    onAlternateModeRequest,
    onFullPageReset,
    onPlayFoley,
    onStateChange,
    puzzle,
    registerHandle,
    shellSyncTick,
    triggerFindRemaining,
  ]);

  const handleTapOrLoupeCommit = useCallback(
    (info: ViewportPointInfo) => {
      // NEVER lock/freeze coloring taps during Admire Page — players can always keep painting or recoloring!
      const idBuf = regionIdBufRef.current;
      if (!idBuf) return;
      if (info.nx < 0 || info.nx > 1 || info.ny < 0 || info.ny > 1) return;

      const { w, h } = mapDimsRef.current;
      const px = Math.min(w - 1, Math.max(0, Math.floor(info.nx * w)));
      const py = Math.min(h - 1, Math.max(0, Math.floor(info.ny * h)));

      // Direct O(1) pixel lookup with tiny 3px spiral forgiveness if finger landed right on a black line
      let rid = idBuf[py * w + px];
      if (rid === 0) {
        const offsets = [
          [-2, 0],
          [2, 0],
          [0, -2],
          [0, 2],
          [-3, -3],
          [3, 3],
          [-3, 3],
          [3, -3],
        ];
        for (const [ox, oy] of offsets) {
          const sx = Math.min(w - 1, Math.max(0, px + ox));
          const sy = Math.min(h - 1, Math.max(0, py + oy));
          const candidate = idBuf[sy * w + sx];
          if (candidate > 0) {
            rid = candidate;
            break;
          }
        }
      }

      if (rid === 0) return;

      const { state: next, outcome } = fillColoringRegion(stateRef.current, puzzle, rid);
      if (outcome.kind === 'wrong-number') {
        // P1-PASS4: Crisp tactile micro-shake + gentle error foley + 1-line guidance naming target swatch!
        onPlayFoley('error_thud', { volume: 0.65 });
        const neededSwatch = getSwatchByIndex(puzzle, outcome.region.targetColorIndex);
        const guideMsg = neededSwatch
          ? `That pane takes #${neededSwatch.index} ${neededSwatch.name}!`
          : `That pane takes color #${outcome.region.targetColorIndex}!`;
        setWrongFlashRegionId(outcome.region.id);
        setWrongColorGuidance({
          message: guideMsg,
          hex: neededSwatch?.hex ?? PRINT_PALETTE.cobalt,
        });
        setShakingPlate(true);
        window.setTimeout(() => setShakingPlate(false), 260);
        window.setTimeout(() => {
          setWrongFlashRegionId((cur) => (cur === outcome.region.id ? null : cur));
        }, 750);
        window.setTimeout(() => {
          setWrongColorGuidance((cur) => (cur?.message === guideMsg ? null : cur));
        }, 2200);
        return;
      }

      if (outcome.kind === 'filled') {
        setWrongColorGuidance(null);
        const swatch = getSwatchByIndex(puzzle, outcome.colorIndex);
        const swatchHex = swatch?.hex ?? PRINT_PALETTE.cobalt;
        const bounds = regionBoundsRef.current.get(outcome.region.id) ?? null;
        const maxRadius = bounds
          ? Math.max(
              32,
              Math.hypot(bounds.maxX - bounds.minX, bounds.maxY - bounds.minY) * 0.88,
            )
          : Math.max(40, outcome.region.maxInscribedRadiusPx * 2);

        // Build exact O(bounds) region alpha mask ONCE on tap so stained-glass wash stays 100% inside the inked facet
        if (bounds) {
          const bw = Math.max(1, bounds.maxX - bounds.minX + 1);
          const bh = Math.max(1, bounds.maxY - bounds.minY + 1);
          const maskC = bloomMaskCanvasRef.current ?? document.createElement('canvas');
          maskC.width = bw;
          maskC.height = bh;
          bloomMaskCanvasRef.current = maskC;
          const mctx = maskC.getContext('2d');
          if (mctx) {
            const imgData = mctx.createImageData(bw, bh);
            const data = imgData.data;
            const targetRid = outcome.region.id;
            for (let by = 0; by < bh; by++) {
              const srcRow = (bounds.minY + by) * w;
              const dstRow = by * bw;
              for (let bx = 0; bx < bw; bx++) {
                if (idBuf[srcRow + bounds.minX + bx] === targetRid) {
                  const p = (dstRow + bx) * 4;
                  data[p] = 255;
                  data[p + 1] = 255;
                  data[p + 2] = 255;
                  data[p + 3] = 255;
                }
              }
            }
            mctx.putImageData(imgData, 0, 0);
          }

          const workC = bloomWorkCanvasRef.current ?? document.createElement('canvas');
          workC.width = bw;
          workC.height = bh;
          bloomWorkCanvasRef.current = workC;
        }

        bloomRef.current = {
          regionId: outcome.region.id,
          hex: swatchHex,
          rgb: hexToRgb(swatchHex),
          bounds,
          tapX: px,
          tapY: py,
          maxRadius,
          startMs: performance.now(),
          durationMs: 300,
        };
        setBloomTick((t) => t + 1);

        if (pulseRegion?.id === outcome.region.id) {
          setPulseRegion(null);
        }

        commitState(next);

        if (outcome.isNowSolved && !solvedFiredRef.current) {
          solvedFiredRef.current = true;
          onPlayFoley('success_chime');
          viewportRef.current?.resetZoom();
          onSolved({
            puzzleId: puzzle.id,
            elapsedMs: Date.now() - startedAtRef.current,
            hintsUsed: next.hintsUsed,
            summaryLine: `${puzzle.title} — finished in warm print color!`,
          });
        } else {
          onPlayFoley('color_wash', {
            pitchRate: 0.96 + (outcome.colorIndex % 6) * 0.03,
          });
        }
      }
    },
    [commitState, isSolvedNow, onPlayFoley, onSolved, pulseRegion?.id, puzzle],
  );

  const handleZoomChange = useCallback((zoomed: boolean, scale?: number) => {
    setIsZoomed(zoomed);
    if (typeof scale === 'number') {
      setZoomScale(scale);
    }
  }, []);

  const handleStudioUndoRedoChange = useCallback((canUndo: boolean, canRedo: boolean) => {
    setStudioUndoRedo((prev) =>
      prev.canUndo === canUndo && prev.canRedo === canRedo ? prev : { canUndo, canRedo },
    );
  }, []);

  const handleStudioSelectColor = useCallback(
    (colorIndex: number) => {
      commitState(selectColoringSwatch(stateRef.current, puzzle, colorIndex));
    },
    [commitState, puzzle],
  );

  const handleStudioSwitchToByNumber = useCallback(() => {
    onPlayFoley('ui_click');
    let next = setColoringMode(stateRef.current, 'by-number');
    if (!puzzle.palette.some((s) => s.index === next.activeColorIndex)) {
      next = { ...next, activeColorIndex: puzzle.palette[0]?.index ?? 1 };
    }
    commitState(next);
  }, [commitState, onPlayFoley, puzzle.palette]);

  const handleResetColoringOnlyInternal = useCallback(() => {
    setResetMenuOpen(false);
    solvedFiredRef.current = false;
    setPulseRegion(null);
    setWrongFlashRegionId(null);
    setWrongColorGuidance(null);
    setShakingPlate(false);
    setIsZoomed(false);
    setZoomScale(1);
    setLiveFreeCoveragePercent(0);
    viewportRef.current?.resetZoom();
    studioRef.current?.resetZoom();
    studioRef.current?.clearPaint();
    freeStudioSurfaceRef.current?.clear();
    freeStudioSurfaceRef.current = null;
    clearKeepsakeArtworkFromLocalStorage(effectiveKeepsakePageId, puzzle.id);
    const fresh = resetColoring(puzzle, stateRef.current.mode);
    stateRef.current = fresh;
    setState(fresh);
    setShellSyncTick((t) => t + 1);
    if (onResetColoringOnly) {
      onResetColoringOnly();
      return;
    }
    onPlayFoley('page_flip');
    onStateChange(fresh, 0);
  }, [effectiveKeepsakePageId, onPlayFoley, onResetColoringOnly, onStateChange, puzzle]);

  const handleStudioCoverageChange = useCallback((cov: PaintedCoverageSummary) => {
    const nextPct = cov.hasAnyPaint ? cov.percent : 0;
    setLiveFreeCoveragePercent((prev) => (prev === nextPct ? prev : nextPct));
  }, []);

  const handleStudioStrokePersist = useCallback(
    (payload: {
      paintDataUrl: string;
      artworkDataUrl: string;
      coverage: PaintedCoverageSummary;
      fromUndoRedo?: boolean;
    }) => {
      const hasPaint = payload.coverage.hasAnyPaint;
      const pct = hasPaint ? payload.coverage.percent : 0;
      setLiveFreeCoveragePercent(pct);
      if (!hasPaint) {
        clearKeepsakeArtworkFromLocalStorage(effectiveKeepsakePageId, puzzle.id);
      }
      const next: ColoringState = {
        ...stateRef.current,
        freePaintDataUrl: hasPaint ? payload.paintDataUrl || stateRef.current.freePaintDataUrl : null,
        artworkDataUrl: hasPaint ? payload.artworkDataUrl || stateRef.current.artworkDataUrl : null,
        freeCoveragePercent: pct,
        freeFramed: !hasPaint || payload.fromUndoRedo ? false : stateRef.current.freeFramed,
        plateSignature,
      };
      if (!hasPaint || (payload.fromUndoRedo && !isColoringSolved(next, puzzle))) {
        solvedFiredRef.current = false;
      }
      commitState(next);
    },
    [commitState, effectiveKeepsakePageId, plateSignature, puzzle],
  );

  const handleStudioFrameArtwork = useCallback(
    (payload: { paintDataUrl: string; artworkDataUrl: string; coverage: PaintedCoverageSummary }) => {
      const pct = payload.coverage.hasAnyPaint ? payload.coverage.percent : 0;
      setLiveFreeCoveragePercent(pct);
      const next: ColoringState = {
        ...stateRef.current,
        freePaintDataUrl: payload.paintDataUrl || stateRef.current.freePaintDataUrl,
        artworkDataUrl: payload.artworkDataUrl || stateRef.current.artworkDataUrl,
        freeCoveragePercent: pct,
        freeFramed: true,
        plateSignature,
      };
      commitState(next);
      if (!solvedFiredRef.current) {
        solvedFiredRef.current = true;
        onSolved({
          puzzleId: puzzle.id,
          elapsedMs: Date.now() - startedAtRef.current,
          hintsUsed: next.hintsUsed,
          summaryLine: `${puzzle.title} — hand-colored & framed in your Studio Keepsake!`,
        });
      }
    },
    [commitState, onSolved, plateSignature, puzzle.id, puzzle.title],
  );

  // TRUE ADULT COLORING BOOK STUDIO in Free Color mode (real hand-drawn brush + Smudger + Blender!)
  if (state.mode === 'free') {
    const activeSwatch = getSwatchByIndex(puzzle, state.activeColorIndex);
    return (
      <AdultColoringCanvas
        ref={studioRef}
        puzzle={puzzle}
        viewportMode={viewportMode}
        keepsakePageId={effectiveKeepsakePageId}
        studioPalette={studioPalette}
        activeColorIndex={state.activeColorIndex}
        activeColorHex={activeSwatch?.hex ?? PRINT_PALETTE.cobalt}
        regionIdBuf={regionIdBufRef.current}
        inkComponentMap={inkComponentMapRef.current}
        mapDims={mapDimsRef.current}
        inkImg={inkImgRef.current}
        assetsReady={assetsReady}
        assetsError={assetsError}
        sharedSurfaceRef={freeStudioSurfaceRef}
        initialPaintDataUrl={state.freePaintDataUrl}
        plateSignature={plateSignature}
        isFramed={Boolean(state.freeFramed)}
        alternateModeLabel={alternateModeLabel}
        onAlternateModeRequest={onAlternateModeRequest}
        onResetColoringOnly={onResetColoringOnly ? handleResetColoringOnlyInternal : undefined}
        onFullPageReset={onFullPageReset}
        onSelectColorIndex={handleStudioSelectColor}
        onSwitchToByNumber={handleStudioSwitchToByNumber}
        onZoomChange={handleZoomChange}
        onUndoRedoChange={handleStudioUndoRedoChange}
        onCoverageChange={handleStudioCoverageChange}
        onStrokePersist={handleStudioStrokePersist}
        onFrameArtwork={handleStudioFrameArtwork}
        onPlayFoley={onPlayFoley}
      />
    );
  }

  const hasTwoOptionReset = Boolean(onResetColoringOnly && onFullPageReset);
  const percentColored = computeColoringProgressPercent(state, puzzle);
  const canZoomOut = zoomScale > 1.03;
  const canZoomIn = zoomScale < 3.45;

  return (
    <div
      style={{
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
        width: '100%',
        height: '100%',
        backgroundColor: PRINT_PALETTE.paper,
        overflow: 'hidden',
      }}
    >
      <style>{`
        @keyframes fb-col-shake {
          0%, 100% { transform: translateX(0); }
          25% { transform: translateX(-5px); }
          50% { transform: translateX(5px); }
          75% { transform: translateX(-3px); }
        }
      `}</style>

      {/* Full-Bleed Coloring Viewport (Zero overlapping buttons on corners!) */}
      <div
        style={{
          position: 'relative',
          flex: '1 1 0',
          minHeight: 0,
          width: '100%',
          animation: shakingPlate ? 'fb-col-shake 240ms ease-in-out' : 'none',
        }}
      >
        <InteractivePaperViewport
          ref={viewportRef}
          contentWidth={puzzle.width || 1024}
          contentHeight={puzzle.height || 1024}
          enableLoupe={true}
          loupeSourceRef={displayCanvasRef}
          showZoomControls={false}
          onZoomChange={handleZoomChange}
          onTap={handleTapOrLoupeCommit}
          onLoupeCommit={handleTapOrLoupeCommit}
        >
          <div
            style={{
              position: 'relative',
              width: '100%',
              height: '100%',
              backgroundColor: PRINT_PALETTE.paper,
            }}
          >
            <canvas
              ref={displayCanvasRef}
              style={{
                width: '100%',
                height: '100%',
                display: 'block',
              }}
            />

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
                Preparing coloring plate…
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
                  padding: '16px',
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

      </div>

      {/* Two-Option Page 3 Inline Confirm Strip (Reset Coloring vs Start Over from Dot 1) */}
      {resetMenuOpen && hasTwoOptionReset && (
        <div
          role="group"
          aria-label="Reset options"
          style={{
            flexShrink: 0,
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
            onClick={handleResetColoringOnlyInternal}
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

      {/* Dedicated Non-Overlapping Coloring Footer Bar: Status + Outside-Artwork Zoom Controls + Optional Page 3 Controls */}
      <div
        style={{
          flexShrink: 0,
          minHeight: '48px',
          paddingTop: '3px',
          paddingBottom: '3px',
          paddingLeft: '8px',
          paddingRight: '8px',
          boxSizing: 'border-box',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '6px',
          backgroundColor: wrongColorGuidance ? '#FBEAE7' : PRINT_PALETTE.paperWarm,
          borderTopWidth: '1.5px',
          borderBottomWidth: '0px',
          borderLeftWidth: '0px',
          borderRightWidth: '0px',
          borderStyle: 'solid',
          borderTopColor: wrongColorGuidance ? PRINT_PALETTE.vermilion : '#C9A045',
          borderBottomColor: 'transparent',
          borderLeftColor: 'transparent',
          borderRightColor: 'transparent',
        }}
      >
        <div
          role="status"
          aria-live="polite"
          style={{
            flex: '1 1 0',
            minWidth: 0,
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            fontFamily: PRINT_TYPOGRAPHY.uiFamily,
            fontSize: '12px',
            fontWeight: wrongColorGuidance ? 700 : 600,
            color: wrongColorGuidance ? PRINT_PALETTE.vermilion : PRINT_PALETTE.graphite,
            lineHeight: 1.2,
          }}
        >
          {wrongColorGuidance ? (
            <>
              <span
                aria-hidden="true"
                style={{
                  width: '11px',
                  height: '11px',
                  borderRadius: '2px',
                  borderWidth: '1px',
                  borderStyle: 'solid',
                  borderColor: PRINT_PALETTE.ink,
                  backgroundColor: wrongColorGuidance.hex,
                  flexShrink: 0,
                }}
              />
              <span>{wrongColorGuidance.message}</span>
            </>
          ) : (
            <span>
              {alternateModeLabel ? `Stage 2 · ${percentColored}%` : `${percentColored}% colored`}
            </span>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
          {hasTwoOptionReset && (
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
          )}

          {alternateModeLabel && onAlternateModeRequest && (
            <button
              type="button"
              onClick={onAlternateModeRequest}
              style={{
                minHeight: '44px',
                paddingTop: '0px',
                paddingBottom: '0px',
                paddingLeft: '8px',
                paddingRight: '8px',
                borderTopWidth: '1.5px',
                borderBottomWidth: '2px',
                borderLeftWidth: '0px',
                borderRightWidth: '0px',
                borderStyle: 'solid',
                borderTopColor: '#9B7426',
                borderBottomColor: PRINT_PALETTE.cobalt,
                borderLeftColor: 'transparent',
                borderRightColor: 'transparent',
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
          )}

          {/* P0-OVERLAP: Docked Outside-Artwork Zoom Controls (0% artwork covered!) */}
          <div role="group" aria-label="Zoom controls" style={{ display: 'flex', gap: '2px' }}>
            <button
              type="button"
              aria-label="Zoom out"
              disabled={!canZoomOut}
              onClick={() => {
                onPlayFoley('ui_click');
                viewportRef.current?.zoomOut();
              }}
              style={{
                width: '44px',
                height: '44px',
                paddingTop: '0px',
                paddingBottom: '0px',
                paddingLeft: '0px',
                paddingRight: '0px',
                borderWidth: '1px',
                borderStyle: 'solid',
                borderColor: canZoomOut ? '#9B7426' : '#D5CCB8',
                backgroundColor: PRINT_PALETTE.paper,
                color: canZoomOut ? PRINT_PALETTE.ink : PRINT_PALETTE.graphite,
                opacity: canZoomOut ? 1 : 0.48,
                fontSize: '19px',
                fontWeight: 700,
                lineHeight: 1,
                cursor: canZoomOut ? 'pointer' : 'default',
              }}
            >
              −
            </button>
            <button
              type="button"
              aria-label="Reset zoom to 1x"
              title={
                isZoomed
                  ? `Current zoom ${formatColoringZoomLabel(zoomScale)}. Tap to reset to 1×`
                  : 'Current zoom 1×'
              }
              disabled={!isZoomed}
              onClick={() => {
                onPlayFoley('ui_click');
                viewportRef.current?.resetZoom();
              }}
              style={{
                width: '44px',
                height: '44px',
                paddingTop: '0px',
                paddingBottom: '0px',
                paddingLeft: '0px',
                paddingRight: '0px',
                borderWidth: '1px',
                borderStyle: 'solid',
                borderColor: isZoomed ? '#9B7426' : '#D5CCB8',
                backgroundColor: isZoomed ? '#EFE4CE' : PRINT_PALETTE.paper,
                color: isZoomed ? '#5A3E10' : PRINT_PALETTE.graphite,
                opacity: isZoomed ? 1 : 0.55,
                fontSize: '12px',
                fontWeight: 800,
                fontVariantNumeric: 'tabular-nums',
                lineHeight: 1,
                cursor: isZoomed ? 'pointer' : 'default',
              }}
            >
              {formatColoringZoomLabel(zoomScale)}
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
                width: '44px',
                height: '44px',
                paddingTop: '0px',
                paddingBottom: '0px',
                paddingLeft: '0px',
                paddingRight: '0px',
                borderWidth: '1px',
                borderStyle: 'solid',
                borderColor: canZoomIn ? '#9B7426' : '#D5CCB8',
                backgroundColor: PRINT_PALETTE.paper,
                color: canZoomIn ? PRINT_PALETTE.ink : PRINT_PALETTE.graphite,
                opacity: canZoomIn ? 1 : 0.48,
                fontSize: '19px',
                fontWeight: 700,
                lineHeight: 1,
                cursor: canZoomIn ? 'pointer' : 'default',
              }}
            >
              +
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
