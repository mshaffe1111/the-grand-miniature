import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import { PRINT_PALETTE, VIEWPORT_BUDGETS } from '../../contracts';

export interface NormalizedPoint {
  nx: number;
  ny: number;
}

export interface ViewportPointInfo {
  /** Normalized artwork coordinates [0..1] */
  nx: number;
  ny: number;
  /** Screen CSS coordinates relative to viewport container */
  sx: number;
  sy: number;
  /** Current rendered CSS width & height of the full artwork at current zoom */
  contentCssWidth: number;
  contentCssHeight: number;
  /** Current zoom scale (1.0 .. maxZoom) */
  scale: number;
  /** True when initiated by touch pointer */
  isTouch: boolean;
}

export interface InteractivePaperViewportHandle {
  resetZoom(): void;
  zoomIn(): void;
  zoomOut(): void;
  focusNormalizedPoint(nx: number, ny: number, targetScale?: number): void;
  getCurrentScale(): number;
  getMetrics(): {
    scale: number;
    contentCssWidth: number;
    contentCssHeight: number;
    fitWidth: number;
    fitHeight: number;
  };
}

export type LoupeSourceElement = HTMLCanvasElement | HTMLImageElement;

export interface InteractivePaperViewportProps {
  contentWidth: number;
  contentHeight: number;
  minZoom?: number;
  maxZoom?: number;
  /** Enable press-hold or drag Finger-Offset Magnifying Loupe on touch pointers */
  enableLoupe?: boolean;
  /** Source canvas or image element to sample for the 2.2x magnifying loupe */
  loupeSourceRef?: React.RefObject<LoupeSourceElement | null>;
  /** Optional explicit override to force loupe active during drag gestures */
  forceLoupeDuringDrag?: boolean;
  /** Called whenever zoomed state (scale > 1.03) or exact scale changes */
  onZoomChange?: (isZoomed: boolean, scale: number) => void;
  /** Fired on clean single-finger tap (travel < 8px, not part of pinch) */
  onTap?: (info: ViewportPointInfo) => void;
  /** Fired when user finishes a touch press-hold loupe lift (defaults to onTap if omitted) */
  onLoupeCommit?: (info: ViewportPointInfo) => void;
  /** Return true if a single-finger drag starting here should be captured by the puzzle (e.g. Dot-to-Dot) */
  shouldCaptureSingleDrag?: (info: ViewportPointInfo) => boolean;
  onSingleDragStart?: (info: ViewportPointInfo) => void;
  onSingleDragMove?: (info: ViewportPointInfo) => void;
  onSingleDragEnd?: (info: ViewportPointInfo) => void;
  /** Fired when a 2nd finger lands within 90ms (or mid-stroke) to cancel uncommitted single-finger ink */
  onSingleDragCancel?: () => void;
  /** Allow double-tap to toggle zoom reset / zoom in (default true) */
  enableDoubleTapZoom?: boolean;
  /** Show explicit sculpted antique-brass/ivory +, −, 1× zoom buttons (default true) */
  showZoomControls?: boolean;
  /** Corner anchor for floating zoom controls (default 'bottom-right') */
  zoomControlsPosition?: 'bottom-right' | 'bottom-left' | 'top-left';
  /** Optional extra CSS class or inline style for container */
  style?: React.CSSProperties;
  children: React.ReactNode;
}

interface CameraState {
  scale: number;
  tx: number;
  ty: number;
}

interface ActivePointer {
  id: number;
  sx: number;
  sy: number;
  pointerType: string;
}

interface LoupeState {
  visible: boolean;
  sx: number;
  sy: number;
  nx: number;
  ny: number;
}

const PINCH_CANCEL_WINDOW_MS = 90;
const TAP_MAX_TRAVEL_PX = 9;
const TAP_MAX_DURATION_MS = 280;
const LOUPE_HOLD_DELAY_MS = 160;
const DOUBLE_TAP_WINDOW_MS = 290;
const DOUBLE_TAP_MAX_DIST_PX = 28;
const STAGE_PAD_PX = 4;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function formatViewportZoomLabel(scale: number): string {
  const rounded = Math.round(scale * 10) / 10;
  return Number.isInteger(rounded) ? `${rounded}×` : `${rounded.toFixed(1)}×`;
}

/**
 * Reusable Finger-Offset Magnifying Loupe:
 * Exact 108px Ø, 2.2x zoom, -76px vertical offset with automatic lateral flip near top edge.
 */
export const PaperMagnifyingLoupe: React.FC<{
  visible: boolean;
  sx: number;
  sy: number;
  nx: number;
  ny: number;
  containerWidth: number;
  containerHeight: number;
  sourceCanvas: LoupeSourceElement | null;
}> = ({
  visible,
  sx,
  sy,
  nx,
  ny,
  containerWidth,
  containerHeight,
  sourceCanvas,
}) => {
  const lensRef = useRef<HTMLCanvasElement | null>(null);
  const diameter = VIEWPORT_BUDGETS.touch.loupeDiameterPx; // 108px
  const radius = diameter / 2;
  const zoom = VIEWPORT_BUDGETS.touch.loupeZoom; // 2.2x
  const verticalOffset = VIEWPORT_BUDGETS.touch.loupeVerticalOffsetPx; // 76px

  // Compute loupe center with automatic top-edge lateral flip so it NEVER clips offscreen
  let cx = sx;
  let cy = sy - verticalOffset;
  if (cy - radius < 6) {
    // Flip laterally to open side
    const preferRight = sx < containerWidth * 0.55;
    cx = preferRight ? sx + verticalOffset + 8 : sx - verticalOffset - 8;
    cy = clamp(sy - 10, radius + 6, Math.max(radius + 6, containerHeight - radius - 6));
  }
  cx = clamp(cx, radius + 6, Math.max(radius + 6, containerWidth - radius - 6));
  cy = clamp(cy, radius + 6, Math.max(radius + 6, containerHeight - radius - 6));

  useEffect(() => {
    if (!visible) return;
    const lens = lensRef.current;
    if (!lens || !sourceCanvas) return;
    const isImg = typeof HTMLImageElement !== 'undefined' && sourceCanvas instanceof HTMLImageElement;
    if (isImg && !sourceCanvas.complete) return;
    const srcW = isImg ? sourceCanvas.naturalWidth : sourceCanvas.width;
    const srcH = isImg ? sourceCanvas.naturalHeight : sourceCanvas.height;
    if (srcW === 0 || srcH === 0) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const targetPx = Math.round(diameter * dpr);
    if (lens.width !== targetPx || lens.height !== targetPx) {
      lens.width = targetPx;
      lens.height = targetPx;
    }

    const ctx = lens.getContext('2d');
    if (!ctx) return;
    ctx.save();
    ctx.scale(dpr, dpr);

    // Circular clip
    ctx.clearRect(0, 0, diameter, diameter);
    ctx.beginPath();
    ctx.arc(radius, radius, radius - 2, 0, Math.PI * 2);
    ctx.closePath();
    ctx.fillStyle = PRINT_PALETTE.paper;
    ctx.fill();
    ctx.clip();

    // Sample 2.2x patch centered on (nx, ny) from source canvas or image
    const srcCenterX = nx * srcW;
    const srcCenterY = ny * srcH;

    // Sample span proportional to source element CSS size so visual magnification is 2.2x
    const srcCssW = sourceCanvas.clientWidth || srcW;
    const srcScale = srcW / Math.max(1, srcCssW);
    const sampleCssSpan = diameter / zoom;
    const sampleSrcSpan = sampleCssSpan * srcScale;

    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(
      sourceCanvas,
      srcCenterX - sampleSrcSpan / 2,
      srcCenterY - sampleSrcSpan / 2,
      sampleSrcSpan,
      sampleSrcSpan,
      0,
      0,
      diameter,
      diameter,
    );

    // Subtle open-center drafting crosshair
    ctx.strokeStyle = PRINT_PALETTE.cobalt;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(radius - 12, radius);
    ctx.lineTo(radius - 4, radius);
    ctx.moveTo(radius + 4, radius);
    ctx.lineTo(radius + 12, radius);
    ctx.moveTo(radius, radius - 12);
    ctx.lineTo(radius, radius - 4);
    ctx.moveTo(radius, radius + 4);
    ctx.lineTo(radius, radius + 12);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(radius, radius, 2.5, 0, Math.PI * 2);
    ctx.strokeStyle = PRINT_PALETTE.vermilion;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.restore();
  }, [visible, nx, ny, sx, sy, diameter, radius, zoom, sourceCanvas]);

  if (!visible) return null;

  return (
    <div
      aria-hidden="true"
      style={{
        position: 'absolute',
        left: `${cx - radius}px`,
        top: `${cy - radius}px`,
        width: `${diameter}px`,
        height: `${diameter}px`,
        borderRadius: '50%',
        border: `2.5px solid ${PRINT_PALETTE.ink}`,
        boxShadow: '0 6px 18px rgba(28, 27, 25, 0.28), inset 0 0 0 2px rgba(247, 243, 233, 0.9)',
        backgroundColor: PRINT_PALETTE.paper,
        pointerEvents: 'none',
        zIndex: 30,
        overflow: 'hidden',
      }}
    >
      <canvas
        ref={lensRef}
        style={{ width: `${diameter}px`, height: `${diameter}px`, display: 'block' }}
      />
    </div>
  );
};

export const InteractivePaperViewport = forwardRef<
  InteractivePaperViewportHandle,
  InteractivePaperViewportProps
>(function InteractivePaperViewport(
  {
    contentWidth,
    contentHeight,
    minZoom = 1.0,
    maxZoom = VIEWPORT_BUDGETS.touch.maxArtZoom,
    enableLoupe = true,
    loupeSourceRef,
    forceLoupeDuringDrag = false,
    onZoomChange,
    onTap,
    onLoupeCommit,
    shouldCaptureSingleDrag,
    onSingleDragStart,
    onSingleDragMove,
    onSingleDragEnd,
    onSingleDragCancel,
    enableDoubleTapZoom = true,
    showZoomControls = true,
    zoomControlsPosition = 'bottom-right',
    style,
    children,
  },
  ref,
) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [box, setBox] = useState({ width: 340, height: 340 });
  const [camera, setCamera] = useState<CameraState>({ scale: 1, tx: 0, ty: 0 });
  const cameraRef = useRef<CameraState>(camera);
  cameraRef.current = camera;
  const onZoomChangeRef = useRef(onZoomChange);
  onZoomChangeRef.current = onZoomChange;

  const [loupe, setLoupe] = useState<LoupeState>({
    visible: false,
    sx: 0,
    sy: 0,
    nx: 0.5,
    ny: 0.5,
  });

  const animFrameRef = useRef<number | null>(null);
  const animTargetScaleRef = useRef<number | null>(null);
  const pointersRef = useRef<Map<number, ActivePointer>>(new Map());
  const gestureRef = useRef<{
    mode: 'idle' | 'single-pending' | 'single-draw' | 'pan' | 'pinch' | 'loupe-hold';
    startTime: number;
    startSx: number;
    startSy: number;
    lastSx: number;
    lastSy: number;
    maxTravel: number;
    maxPointers: number;
    isTouch: boolean;
    drawCommitted: boolean;
    pinchStartDist: number;
    pinchStartScale: number;
    pinchAnchorNx: number;
    pinchAnchorNy: number;
    loupeTimer: number | null;
    lastTapTime: number;
    lastTapSx: number;
    lastTapSy: number;
    lastPinchEndMs: number;
  }>({
    mode: 'idle',
    startTime: 0,
    startSx: 0,
    startSy: 0,
    lastSx: 0,
    lastSy: 0,
    maxTravel: 0,
    maxPointers: 0,
    isTouch: false,
    drawCommitted: false,
    pinchStartDist: 1,
    pinchStartScale: 1,
    pinchAnchorNx: 0.5,
    pinchAnchorNy: 0.5,
    loupeTimer: null,
    lastTapTime: 0,
    lastTapSx: 0,
    lastTapSy: 0,
    lastPinchEndMs: 0,
  });

  const lastZoomNotifyRef = useRef<{ isZoomed: boolean; scale: number }>({
    isZoomed: false,
    scale: 1,
  });

  // Measure untransformed layout dimensions via clientWidth/clientHeight (immune to 3D rotateY page-flip!)
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (w > 0 && h > 0) {
        setBox((prev) => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
      }
    };
    update();
    // Re-check once after initial mount / page-flip transition settle
    const settleTimer = window.setTimeout(update, 420);
    const onTransitionEnd = () => update();
    document.addEventListener('transitionend', onTransitionEnd);
    document.addEventListener('animationend', onTransitionEnd);
    window.addEventListener('resize', update);

    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (entry && entry.contentRect.width > 0 && entry.contentRect.height > 0) {
          const w = Math.round(entry.contentRect.width);
          const h = Math.round(entry.contentRect.height);
          setBox((prev) => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
        } else {
          update();
        }
      });
      ro.observe(el);
      return () => {
        window.clearTimeout(settleTimer);
        document.removeEventListener('transitionend', onTransitionEnd);
        document.removeEventListener('animationend', onTransitionEnd);
        window.removeEventListener('resize', update);
        ro.disconnect();
      };
    }
    return () => {
      window.clearTimeout(settleTimer);
      document.removeEventListener('transitionend', onTransitionEnd);
      document.removeEventListener('animationend', onTransitionEnd);
      window.removeEventListener('resize', update);
    };
  }, []);

  // Compute fitted artwork dimensions inside container
  const safeContentW = Math.max(1, contentWidth);
  const safeContentH = Math.max(1, contentHeight);
  const fitScale = Math.min(
    Math.max(1, box.width - STAGE_PAD_PX * 2) / safeContentW,
    Math.max(1, box.height - STAGE_PAD_PX * 2) / safeContentH,
  );
  const fitWidth = safeContentW * fitScale;
  const fitHeight = safeContentH * fitScale;
  const baseLeft = (box.width - fitWidth) / 2;
  const baseTop = (box.height - fitHeight) / 2;

  const boxRef = useRef({
    width: box.width,
    height: box.height,
    fitWidth,
    fitHeight,
    baseLeft,
    baseTop,
  });
  boxRef.current = {
    width: box.width,
    height: box.height,
    fitWidth,
    fitHeight,
    baseLeft,
    baseTop,
  };

  const clampCamera = useCallback(
    (next: CameraState): CameraState => {
      const b = boxRef.current;
      const scale = clamp(next.scale, minZoom, maxZoom);
      // [P0-VETO4-VOL04-P16-360-PLATE-OFFSET]: Hard-snap pan to (0, 0) whenever at/below base 1.0x!
      if (scale <= minZoom + 0.001) {
        return { scale: minZoom, tx: 0, ty: 0 };
      }
      const scaledW = b.fitWidth * scale;
      const scaledH = b.fitHeight * scale;

      let tx: number;
      if (scaledW <= b.width) {
        tx = (b.width - scaledW) / 2 - b.baseLeft;
      } else {
        const minLeft = b.width - scaledW - STAGE_PAD_PX;
        const maxLeft = STAGE_PAD_PX;
        const desiredLeft = clamp(b.baseLeft + next.tx, minLeft, maxLeft);
        tx = desiredLeft - b.baseLeft;
      }

      let ty: number;
      if (scaledH <= b.height) {
        ty = (b.height - scaledH) / 2 - b.baseTop;
      } else {
        const minTop = b.height - scaledH - STAGE_PAD_PX;
        const maxTop = STAGE_PAD_PX;
        const desiredTop = clamp(b.baseTop + next.ty, minTop, maxTop);
        ty = desiredTop - b.baseTop;
      }

      return { scale, tx, ty };
    },
    [minZoom, maxZoom],
  );

  const commitCamera = useCallback(
    (next: CameraState) => {
      const clamped = clampCamera(next);
      cameraRef.current = clamped;
      setCamera(clamped);
      const isZoomed = clamped.scale > 1.03;
      const notify = onZoomChangeRef.current;
      if (
        notify &&
        (lastZoomNotifyRef.current.isZoomed !== isZoomed ||
          Math.abs(lastZoomNotifyRef.current.scale - clamped.scale) > 0.005 ||
          (clamped.scale === minZoom && lastZoomNotifyRef.current.scale !== minZoom) ||
          (clamped.scale === maxZoom && lastZoomNotifyRef.current.scale !== maxZoom))
      ) {
        lastZoomNotifyRef.current = { isZoomed, scale: clamped.scale };
        notify(isZoomed, clamped.scale);
      }
    },
    [clampCamera, maxZoom, minZoom],
  );

  const stopAnim = useCallback(() => {
    if (animFrameRef.current !== null) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
    animTargetScaleRef.current = null;
  }, []);

  // Re-clamp camera on container resize (e.g. Portrait <-> Tight <-> Landscape rotation)
  useEffect(() => {
    stopAnim();
    commitCamera(cameraRef.current);
  }, [box.width, box.height, fitWidth, fitHeight, commitCamera, stopAnim]);

  const animateCameraTo = useCallback(
    (target: CameraState, durationMs = 240) => {
      stopAnim();
      const clampedTarget = clampCamera(target);
      animTargetScaleRef.current = clampedTarget.scale;
      const start = { ...cameraRef.current };
      const t0 = performance.now();

      const step = (now: number) => {
        const p = clamp((now - t0) / Math.max(1, durationMs), 0, 1);
        const e = easeOutCubic(p);
        commitCamera({
          scale: start.scale + (clampedTarget.scale - start.scale) * e,
          tx: start.tx + (clampedTarget.tx - start.tx) * e,
          ty: start.ty + (clampedTarget.ty - start.ty) * e,
        });
        if (p < 1) {
          animFrameRef.current = requestAnimationFrame(step);
        } else {
          animFrameRef.current = null;
          animTargetScaleRef.current = null;
        }
      };

      animFrameRef.current = requestAnimationFrame(step);
    },
    [clampCamera, commitCamera, stopAnim],
  );

  useEffect(() => {
    return () => {
      stopAnim();
      if (gestureRef.current.loupeTimer !== null) {
        window.clearTimeout(gestureRef.current.loupeTimer);
      }
    };
  }, [stopAnim]);

  const screenToInfo = useCallback(
    (sx: number, sy: number, isTouch: boolean): ViewportPointInfo => {
      const b = boxRef.current;
      const c = cameraRef.current;
      const contentCssWidth = b.fitWidth * c.scale;
      const contentCssHeight = b.fitHeight * c.scale;
      const nx = (sx - (b.baseLeft + c.tx)) / Math.max(1, contentCssWidth);
      const ny = (sy - (b.baseTop + c.ty)) / Math.max(1, contentCssHeight);
      return {
        nx,
        ny,
        sx,
        sy,
        contentCssWidth,
        contentCssHeight,
        scale: c.scale,
        isTouch,
      };
    },
    [],
  );

  const zoomAroundViewportCenter = useCallback(
    (deltaScale: number) => {
      const b = boxRef.current;
      const c = cameraRef.current;
      const baseScale = animTargetScaleRef.current ?? c.scale;
      const nextScale = clamp(Math.round((baseScale + deltaScale) * 10) / 10, minZoom, maxZoom);
      if (Math.abs(nextScale - baseScale) < 0.005) return;
      if (nextScale <= minZoom + 0.02) {
        animateCameraTo({ scale: minZoom, tx: 0, ty: 0 }, 220);
        return;
      }
      const fx = b.width / 2;
      const fy = b.height / 2;
      const nx = (fx - (b.baseLeft + c.tx)) / Math.max(1, b.fitWidth * c.scale);
      const ny = (fy - (b.baseTop + c.ty)) / Math.max(1, b.fitHeight * c.scale);
      const nextTx = fx - b.baseLeft - nx * b.fitWidth * nextScale;
      const nextTy = fy - b.baseTop - ny * b.fitHeight * nextScale;
      animateCameraTo({ scale: nextScale, tx: nextTx, ty: nextTy }, 220);
    },
    [animateCameraTo, maxZoom, minZoom],
  );

  useImperativeHandle(
    ref,
    () => ({
      resetZoom() {
        animateCameraTo({ scale: 1, tx: 0, ty: 0 }, 240);
      },
      zoomIn() {
        zoomAroundViewportCenter(0.5);
      },
      zoomOut() {
        zoomAroundViewportCenter(-0.5);
      },
      focusNormalizedPoint(nx: number, ny: number, targetScale = 2.2) {
        const b = boxRef.current;
        const s = clamp(targetScale, minZoom, maxZoom);
        const tx = b.width / 2 - b.baseLeft - nx * b.fitWidth * s;
        const ty = b.height / 2 - b.baseTop - ny * b.fitHeight * s;
        animateCameraTo({ scale: s, tx, ty }, 300);
      },
      getCurrentScale() {
        return cameraRef.current.scale;
      },
      getMetrics() {
        const b = boxRef.current;
        const c = cameraRef.current;
        return {
          scale: c.scale,
          contentCssWidth: b.fitWidth * c.scale,
          contentCssHeight: b.fitHeight * c.scale,
          fitWidth: b.fitWidth,
          fitHeight: b.fitHeight,
        };
      },
    }),
    [animateCameraTo, maxZoom, minZoom, zoomAroundViewportCenter],
  );

  // Wheel focal zoom for PC desktop mice/trackpads
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      stopAnim();
      const rect = el.getBoundingClientRect();
      const fx = e.clientX - rect.left;
      const fy = e.clientY - rect.top;
      const b = boxRef.current;
      const c = cameraRef.current;
      const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
      const nextScale = clamp(c.scale * factor, minZoom, maxZoom);
      const nx = (fx - (b.baseLeft + c.tx)) / Math.max(1, b.fitWidth * c.scale);
      const ny = (fy - (b.baseTop + c.ty)) / Math.max(1, b.fitHeight * c.scale);
      const nextTx = fx - b.baseLeft - nx * b.fitWidth * nextScale;
      const nextTy = fy - b.baseTop - ny * b.fitHeight * nextScale;
      commitCamera({ scale: nextScale, tx: nextTx, ty: nextTy });
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [commitCamera, maxZoom, minZoom, stopAnim]);

  const clearLoupeTimer = useCallback(() => {
    if (gestureRef.current.loupeTimer !== null) {
      window.clearTimeout(gestureRef.current.loupeTimer);
      gestureRef.current.loupeTimer = null;
    }
  }, []);

  const hideLoupe = useCallback(() => {
    clearLoupeTimer();
    setLoupe((prev) => (prev.visible ? { ...prev, visible: false } : prev));
  }, [clearLoupeTimer]);

  const getLocalCoords = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return { sx: 0, sy: 0 };
    return { sx: e.clientX - rect.left, sy: e.clientY - rect.top };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    // Allow right-click on PC without hijacking context gestures
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    stopAnim();

    const { sx, sy } = getLocalCoords(e);
    const isTouch = e.pointerType !== 'mouse';
    pointersRef.current.set(e.pointerId, { id: e.pointerId, sx, sy, pointerType: e.pointerType });
    const count = pointersRef.current.size;
    const g = gestureRef.current;
    g.maxPointers = Math.max(g.maxPointers, count);

    if (count === 1) {
      const info = screenToInfo(sx, sy, isTouch);
      g.startTime = performance.now();
      g.startSx = sx;
      g.startSy = sy;
      g.lastSx = sx;
      g.lastSy = sy;
      g.maxTravel = 0;
      g.maxPointers = 1;
      g.isTouch = isTouch;
      g.drawCommitted = false;

      if (shouldCaptureSingleDrag && shouldCaptureSingleDrag(info)) {
        g.mode = 'single-draw';
        onSingleDragStart?.(info);
        if (enableLoupe && isTouch && forceLoupeDuringDrag) {
          setLoupe({ visible: true, sx, sy, nx: info.nx, ny: info.ny });
        }
      } else {
        g.mode = 'single-pending';
        if (enableLoupe && isTouch && loupeSourceRef?.current) {
          clearLoupeTimer();
          g.loupeTimer = window.setTimeout(() => {
            if (
              gestureRef.current.mode === 'single-pending' &&
              pointersRef.current.size === 1 &&
              gestureRef.current.maxTravel < TAP_MAX_TRAVEL_PX
            ) {
              gestureRef.current.mode = 'loupe-hold';
              const cur = Array.from(pointersRef.current.values())[0];
              if (cur) {
                const li = screenToInfo(cur.sx, cur.sy, true);
                setLoupe({ visible: true, sx: cur.sx, sy: cur.sy, nx: li.nx, ny: li.ny });
              }
            }
          }, LOUPE_HOLD_DELAY_MS);
        }
      }
      return;
    }

    if (count >= 2) {
      // 2-finger pinch cancels uncommitted <90ms touch-down ink (zero stray dots!),
      // while preserving an already-drawn stroke (>90ms & dragged) cleanly via onSingleDragEnd!
      const elapsed = performance.now() - g.startTime;
      if (g.mode === 'single-draw') {
        if (elapsed <= PINCH_CANCEL_WINDOW_MS || !g.drawCommitted) {
          onSingleDragCancel?.();
        } else {
          onSingleDragEnd?.(screenToInfo(g.lastSx, g.lastSy, g.isTouch));
        }
      }
      hideLoupe();

      const pts = Array.from(pointersRef.current.values()).slice(0, 2);
      const midX = (pts[0].sx + pts[1].sx) / 2;
      const midY = (pts[0].sy + pts[1].sy) / 2;
      const dist = Math.max(10, Math.hypot(pts[1].sx - pts[0].sx, pts[1].sy - pts[0].sy));
      const anchor = screenToInfo(midX, midY, true);

      g.mode = 'pinch';
      g.pinchStartDist = dist;
      g.pinchStartScale = cameraRef.current.scale;
      g.pinchAnchorNx = anchor.nx;
      g.pinchAnchorNy = anchor.ny;
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const existing = pointersRef.current.get(e.pointerId);
    if (!existing) return;

    const { sx, sy } = getLocalCoords(e);
    existing.sx = sx;
    existing.sy = sy;
    const g = gestureRef.current;

    if (g.mode === 'pinch' && pointersRef.current.size >= 2) {
      const pts = Array.from(pointersRef.current.values()).slice(0, 2);
      const midX = (pts[0].sx + pts[1].sx) / 2;
      const midY = (pts[0].sy + pts[1].sy) / 2;
      const dist = Math.max(10, Math.hypot(pts[1].sx - pts[0].sx, pts[1].sy - pts[0].sy));
      const nextScale = clamp(g.pinchStartScale * (dist / g.pinchStartDist), minZoom, maxZoom);
      const b = boxRef.current;
      const nextTx = midX - b.baseLeft - g.pinchAnchorNx * b.fitWidth * nextScale;
      const nextTy = midY - b.baseTop - g.pinchAnchorNy * b.fitHeight * nextScale;
      commitCamera({ scale: nextScale, tx: nextTx, ty: nextTy });
      return;
    }

    const travel = Math.hypot(sx - g.startSx, sy - g.startSy);
    g.maxTravel = Math.max(g.maxTravel, travel);

    if (g.mode === 'single-draw') {
      const info = screenToInfo(sx, sy, g.isTouch);
      if (performance.now() - g.startTime > PINCH_CANCEL_WINDOW_MS && g.maxTravel >= 6) {
        g.drawCommitted = true;
      }
      onSingleDragMove?.(info);
      if (enableLoupe && g.isTouch && forceLoupeDuringDrag) {
        setLoupe({ visible: true, sx, sy, nx: info.nx, ny: info.ny });
      }
      g.lastSx = sx;
      g.lastSy = sy;
      return;
    }

    if (g.mode === 'loupe-hold') {
      const info = screenToInfo(sx, sy, true);
      setLoupe({ visible: true, sx, sy, nx: info.nx, ny: info.ny });
      g.lastSx = sx;
      g.lastSy = sy;
      return;
    }

    if (g.mode === 'single-pending' && travel >= TAP_MAX_TRAVEL_PX) {
      clearLoupeTimer();
      if (cameraRef.current.scale > 1.02) {
        g.mode = 'pan';
      }
    }

    if (g.mode === 'pan') {
      const dx = sx - g.lastSx;
      const dy = sy - g.lastSy;
      const c = cameraRef.current;
      commitCamera({ scale: c.scale, tx: c.tx + dx, ty: c.ty + dy });
    }

    g.lastSx = sx;
    g.lastSy = sy;
  };

  const handlePointerUpOrCancel = (e: React.PointerEvent<HTMLDivElement>, cancelled: boolean) => {
    const existing = pointersRef.current.get(e.pointerId);
    if (!existing) return;
    const { sx, sy } = getLocalCoords(e);
    pointersRef.current.delete(e.pointerId);
    const g = gestureRef.current;

    if (g.mode === 'pinch') {
      g.lastPinchEndMs = performance.now();
      if (pointersRef.current.size === 1) {
        // Seamlessly transition remaining finger to pan
        const rem = Array.from(pointersRef.current.values())[0];
        g.mode = 'pan';
        g.lastSx = rem.sx;
        g.lastSy = rem.sy;
      } else if (pointersRef.current.size === 0) {
        g.mode = 'idle';
      }
      return;
    }

    if (g.mode === 'single-draw') {
      hideLoupe();
      const info = screenToInfo(sx, sy, g.isTouch);
      if (cancelled) {
        onSingleDragCancel?.();
      } else {
        onSingleDragEnd?.(info);
      }
      g.mode = 'idle';
      return;
    }

    if (g.mode === 'loupe-hold') {
      hideLoupe();
      if (!cancelled) {
        const info = screenToInfo(sx, sy, true);
        if (onLoupeCommit) {
          onLoupeCommit(info);
        } else {
          onTap?.(info);
        }
      }
      g.mode = 'idle';
      return;
    }

    clearLoupeTimer();
    const now = performance.now();
    if (g.mode === 'pan' && g.maxPointers >= 2 && pointersRef.current.size === 0) {
      g.lastPinchEndMs = now;
    }
    const duration = now - g.startTime;
    const isCleanTap =
      !cancelled &&
      g.mode === 'single-pending' &&
      g.maxPointers === 1 &&
      g.maxTravel < TAP_MAX_TRAVEL_PX &&
      duration <= TAP_MAX_DURATION_MS &&
      now - g.lastPinchEndMs >= 140;

    if (isCleanTap) {
      const isDoubleTap =
        enableDoubleTapZoom &&
        now - g.lastTapTime <= DOUBLE_TAP_WINDOW_MS &&
        Math.hypot(sx - g.lastTapSx, sy - g.lastTapSy) <= DOUBLE_TAP_MAX_DIST_PX;

      if (isDoubleTap && cameraRef.current.scale > 1.05) {
        // Double-tap resets zoom smoothly back to 1.0x without double-firing miss taps
        g.lastTapTime = 0;
        animateCameraTo({ scale: 1, tx: 0, ty: 0 }, 240);
      } else {
        g.lastTapTime = now;
        g.lastTapSx = sx;
        g.lastTapSy = sy;
        onTap?.(screenToInfo(sx, sy, g.isTouch));
      }
    }

    if (pointersRef.current.size === 0) {
      g.mode = 'idle';
    }
  };

  const isZoomedNow = camera.scale > minZoom + 0.03;
  const canZoomIn = camera.scale < maxZoom - 0.03;
  const canZoomOut = camera.scale > minZoom + 0.03;

  return (
    <div
      ref={containerRef}
      data-viewport="interactive-paper"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={(e) => handlePointerUpOrCancel(e, false)}
      onPointerCancel={(e) => handlePointerUpOrCancel(e, true)}
      style={{
        position: 'relative',
        isolation: 'isolate',
        width: '100%',
        height: '100%',
        overflow: 'hidden',
        touchAction: 'none',
        overscrollBehavior: 'contain',
        userSelect: 'none',
        WebkitUserSelect: 'none',
        backgroundColor: PRINT_PALETTE.paper,
        ...style,
      }}
    >
      <div
        style={{
          position: 'absolute',
          left: `${baseLeft}px`,
          top: `${baseTop}px`,
          width: `${fitWidth}px`,
          height: `${fitHeight}px`,
          transformOrigin: '0 0',
          transform: `translate3d(${camera.tx}px, ${camera.ty}px, 0) scale(${camera.scale})`,
          willChange: 'transform',
        }}
      >
        {children}
      </div>

      {/* EXT-06: Sculpted Antique-Brass & Ivory On-Screen Zoom Controls (>= 44x44px) */}
      {showZoomControls && (
        <div
          role="group"
          aria-label="Zoom controls"
          onPointerDown={(e) => e.stopPropagation()}
          onPointerUp={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
          style={{
            position: 'absolute',
            ...(zoomControlsPosition === 'top-left'
              ? { left: '8px', top: '8px' }
              : zoomControlsPosition === 'bottom-left'
                ? { left: '8px', bottom: '8px' }
                : { right: '8px', bottom: '8px' }),
            display: 'flex',
            flexDirection: 'column',
            borderWidth: '1.5px',
            borderStyle: 'solid',
            borderColor: '#9B7426',
            backgroundColor: 'rgba(247, 243, 233, 0.94)',
            boxShadow: '0 3px 10px rgba(28, 27, 25, 0.16)',
            zIndex: 25,
          }}
        >
          <button
            type="button"
            aria-label="Zoom in"
            disabled={!canZoomIn}
            onClick={() => zoomAroundViewportCenter(0.5)}
            style={{
              width: '44px',
              height: '44px',
              padding: 0,
              borderTopWidth: '0px',
              borderLeftWidth: '0px',
              borderRightWidth: '0px',
              borderBottomWidth: '1px',
              borderStyle: 'solid',
              borderTopColor: 'transparent',
              borderLeftColor: 'transparent',
              borderRightColor: 'transparent',
              borderBottomColor: '#D5CCB8',
              backgroundColor: 'transparent',
              color: canZoomIn ? PRINT_PALETTE.ink : PRINT_PALETTE.paperRule,
              fontSize: '20px',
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
          <button
            type="button"
            aria-label="Zoom out"
            disabled={!canZoomOut}
            onClick={() => zoomAroundViewportCenter(-0.5)}
            style={{
              width: '44px',
              height: '44px',
              padding: 0,
              borderTopWidth: '0px',
              borderLeftWidth: '0px',
              borderRightWidth: '0px',
              borderBottomWidth: '1px',
              borderStyle: 'solid',
              borderTopColor: 'transparent',
              borderLeftColor: 'transparent',
              borderRightColor: 'transparent',
              borderBottomColor: '#D5CCB8',
              backgroundColor: 'transparent',
              color: canZoomOut ? PRINT_PALETTE.ink : PRINT_PALETTE.paperRule,
              fontSize: '20px',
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
            disabled={!isZoomedNow}
            onClick={() => animateCameraTo({ scale: 1, tx: 0, ty: 0 }, 240)}
            style={{
              width: '44px',
              height: '44px',
              padding: 0,
              borderWidth: '0px',
              borderStyle: 'solid',
              borderColor: 'transparent',
              backgroundColor: isZoomedNow ? '#EFE6D2' : 'transparent',
              color: isZoomedNow ? '#735318' : PRINT_PALETTE.graphite,
              fontSize: '12.5px',
              fontWeight: 800,
              lineHeight: 1,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              opacity: isZoomedNow ? 1 : 0.6,
              cursor: isZoomedNow ? 'pointer' : 'default',
            }}
          >
            {formatViewportZoomLabel(camera.scale)}
          </button>
        </div>
      )}

      {enableLoupe && (
        <PaperMagnifyingLoupe
          visible={loupe.visible}
          sx={loupe.sx}
          sy={loupe.sy}
          nx={loupe.nx}
          ny={loupe.ny}
          containerWidth={box.width}
          containerHeight={box.height}
          sourceCanvas={loupeSourceRef?.current ?? null}
        />
      )}
    </div>
  );
});
