import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PUZZLE_CSS_TOKENS } from '../shared/puzzleThemeVars';
import {
  PRINT_PALETTE,
  PRINT_TYPOGRAPHY,
  VIEWPORT_BUDGETS,
  resolveAssetUrl,
  type PuzzlePageProps,
  type SpotDiffData,
  type SpotDiffTarget,
} from '../../contracts';
import {
  getObservatorySpotDiffLabel,
  getObservatorySpotDiffLine,
  getObservatorySpotDiffPunchline,
  getVol2SpotDiffLabel,
  getVol2SpotDiffLine,
  getVol2SpotDiffPunchline,
} from '../shared/livingWorldWit';
import { clampOverlayCircle } from '../whats-wrong/engine';
import { PaperMagnifyingLoupe } from '../shared/InteractivePaperViewport';
import {
  buildHandDrawnDiffCirclePath,
  clampTwinCamera,
  computeSpotDiffProgress,
  computeTwinPlateGeometry,
  createInitialSpotDiffState,
  evaluateSpotDiffTap,
  hydrateSpotDiffState,
  INITIAL_TWIN_CAMERA,
  isSpotDiffSolved,
  redoSpotDiff,
  requestSpotDiffHint,
  SPOT_DIFF_ANTI_MASH,
  undoSpotDiff,
  type SpotDiffState,
  type TwinCamera,
} from './engine';

interface MissPuff {
  id: number;
  nx: number;
  ny: number;
}

interface ActivePointer {
  id: number;
  sx: number;
  sy: number;
}

const TAP_MAX_TRAVEL_PX = 9;
const TAP_MAX_DURATION_MS = 280;
const DOUBLE_TAP_WINDOW_MS = 290;
const DOUBLE_TAP_MAX_DIST_PX = 28;
const POST_PINCH_TAP_GRACE_MS = 140;
const LOUPE_HOLD_DELAY_MS = 240;

interface TwinPlateProps {
  plateLabel: 'A' | 'B';
  sideBySide: boolean;
  clearTopRightDogear: boolean;
  imageUrl: string;
  imageWidth: number;
  imageHeight: number;
  camera: TwinCamera;
  animateCamera: boolean;
  hoverReticle: { nx: number; ny: number } | null;
  targets: SpotDiffTarget[];
  foundIds: string[];
  hintTarget: SpotDiffTarget | null;
  pulseTargetId: string | null;
  missPuffs: MissPuff[];
  onCameraChange: (next: TwinCamera, animate?: boolean) => void;
  onHoverReticleChange: (pt: { nx: number; ny: number } | null) => void;
  onResetZoom: () => void;
  onTapNormalized: (nx: number, ny: number, contentCssW: number, contentCssH: number) => boolean;
}

const SynchronizedDiffPlate: React.FC<TwinPlateProps> = ({
  plateLabel,
  sideBySide,
  clearTopRightDogear,
  imageUrl,
  imageWidth,
  imageHeight,
  camera,
  animateCamera,
  hoverReticle,
  targets,
  foundIds,
  hintTarget,
  pulseTargetId,
  missPuffs,
  onCameraChange,
  onHoverReticleChange,
  onResetZoom,
  onTapNormalized,
}) => {
  const slotRef = useRef<HTMLDivElement | null>(null);
  const [slotBox, setSlotBox] = useState({ width: 0, height: 0 });
  const plateRef = useRef<HTMLDivElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [plateBox, setPlateBox] = useState({ width: 320, height: 220 });
  const [loupe, setLoupe] = useState<{
    visible: boolean;
    sx: number;
    sy: number;
    nx: number;
    ny: number;
  }>({ visible: false, sx: 0, sy: 0, nx: 0.5, ny: 0.5 });

  const camRef = useRef(camera);
  camRef.current = camera;
  const pointersRef = useRef<Map<number, ActivePointer>>(new Map());
  const gestureRef = useRef({
    mode: 'idle' as 'idle' | 'pending' | 'pan' | 'pinch' | 'loupe-hold',
    startTime: 0,
    startSx: 0,
    startSy: 0,
    lastSx: 0,
    lastSy: 0,
    maxTravel: 0,
    maxPointers: 0,
    isTouch: false,
    pinchStartDist: 1,
    pinchStartScale: 1,
    pinchAnchorNx: 0.5,
    pinchAnchorNy: 0.5,
    loupeTimer: null as number | null,
    lastTapTime: 0,
    lastTapSx: 0,
    lastTapSy: 0,
    lastPinchEndMs: 0,
  });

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

  useEffect(() => () => clearLoupeTimer(), [clearLoupeTimer]);

  // Measure outer grid slot so the dark-walnut bezel hugs the exact image aspect ratio (zero inner letterbox stripes!)
  useEffect(() => {
    const el = slotRef.current;
    if (!el) return;
    const updateSlot = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (w > 0 && h > 0) {
        setSlotBox((prev) => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
      }
    };
    updateSlot();
    const t = window.setTimeout(updateSlot, 420);
    document.addEventListener('transitionend', updateSlot);
    window.addEventListener('resize', updateSlot);
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (entry && entry.contentRect.width > 0 && entry.contentRect.height > 0) {
          const w = Math.round(entry.contentRect.width);
          const h = Math.round(entry.contentRect.height);
          setSlotBox((prev) => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
        } else {
          updateSlot();
        }
      });
      ro.observe(el);
      return () => {
        window.clearTimeout(t);
        document.removeEventListener('transitionend', updateSlot);
        window.removeEventListener('resize', updateSlot);
        ro.disconnect();
      };
    }
    return () => {
      window.clearTimeout(t);
      document.removeEventListener('transitionend', updateSlot);
      window.removeEventListener('resize', updateSlot);
    };
  }, []);

  const vbW = imageWidth || 1024;
  const vbH = imageHeight || 768;
  const minDim = Math.min(vbW, vbH);
  const plateAspect = vbW / Math.max(1, vbH);

  // [P13-LAYOUT-01] & [P0-VETO4-VOL04-P16-360-PLATE-OFFSET]: Fit dark-walnut bezel + 18px brass header
  // to the exact plate aspect ratio AND clamp plateBox geometry strictly within fittedBox's inner image box
  // so viewport shrinks (390x844 -> 360x660) can NEVER leave a stale positive baseLeft dark-brown margin!
  const HEADER_H = 18;
  const BEZEL_CHROME = 9; // 2px walnut pad*2 + 1.5px brass border*2 + 1px inner plate border*2
  const fittedBox = useMemo(() => {
    if (slotBox.width < 40 || slotBox.height < 40) return null;
    const maxImgW = Math.max(32, slotBox.width - BEZEL_CHROME);
    const maxImgH = Math.max(32, slotBox.height - HEADER_H - BEZEL_CHROME);
    let imgW: number;
    let imgH: number;
    if (maxImgW / maxImgH > plateAspect) {
      imgH = Math.floor(maxImgH);
      imgW = Math.floor(imgH * plateAspect);
    } else {
      imgW = Math.floor(maxImgW);
      imgH = Math.floor(imgW / plateAspect);
    }
    return {
      width: imgW + BEZEL_CHROME,
      height: imgH + BEZEL_CHROME + HEADER_H,
      innerWidth: imgW,
      innerHeight: imgH,
    };
  }, [plateAspect, slotBox.height, slotBox.width]);

  // Measure untransformed plate dimensions via clientWidth/clientHeight (immune to RT-102 3D page flip!)
  useEffect(() => {
    const el = plateRef.current;
    if (!el) return;
    const update = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (w > 0 && h > 0) {
        setPlateBox((prev) => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
      }
    };
    update();
    const t = window.setTimeout(update, 420);
    document.addEventListener('transitionend', update);
    window.addEventListener('resize', update);
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (entry && entry.contentRect.width > 0 && entry.contentRect.height > 0) {
          const w = Math.round(entry.contentRect.width);
          const h = Math.round(entry.contentRect.height);
          setPlateBox((prev) => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
        } else {
          update();
        }
      });
      ro.observe(el);
      return () => {
        window.clearTimeout(t);
        document.removeEventListener('transitionend', update);
        window.removeEventListener('resize', update);
        ro.disconnect();
      };
    }
    return () => {
      window.clearTimeout(t);
      document.removeEventListener('transitionend', update);
      window.removeEventListener('resize', update);
    };
  }, [fittedBox?.width, fittedBox?.height]);

  const effectivePlateW = fittedBox ? Math.min(plateBox.width, fittedBox.innerWidth) : plateBox.width;
  const effectivePlateH = fittedBox ? Math.min(plateBox.height, fittedBox.innerHeight) : plateBox.height;

  const geom = useMemo(
    () =>
      computeTwinPlateGeometry(
        effectivePlateW,
        effectivePlateH,
        imageWidth,
        imageHeight,
        camera,
      ),
    [camera, effectivePlateH, effectivePlateW, imageHeight, imageWidth],
  );
  const geomRef = useRef(geom);
  geomRef.current = geom;

  // PC mouse-wheel focal lockstep zoom
  useEffect(() => {
    const el = plateRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const g = geomRef.current;
      const c = camRef.current;
      const nx = (sx - (g.baseLeft + g.tx)) / Math.max(1, g.contentCssWidth);
      const ny = (sy - (g.baseTop + g.ty)) / Math.max(1, g.contentCssHeight);
      const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
      const nextScale = Math.max(1, Math.min(VIEWPORT_BUDGETS.touch.maxArtZoom, c.scale * factor));
      // Keep focal point stationary under cursor
      const ratio = c.scale / nextScale;
      const nextCenterNx = nx + (c.centerNx - nx) * ratio;
      const nextCenterNy = ny + (c.centerNy - ny) * ratio;
      onCameraChange(
        clampTwinCamera({ scale: nextScale, centerNx: nextCenterNx, centerNy: nextCenterNy }),
        false,
      );
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [onCameraChange]);

  const localCoords = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = plateRef.current?.getBoundingClientRect();
    if (!rect) return { sx: 0, sy: 0 };
    return { sx: e.clientX - rect.left, sy: e.clientY - rect.top };
  };

  const screenToNorm = (sx: number, sy: number) => {
    const g = geomRef.current;
    return {
      nx: (sx - (g.baseLeft + g.tx)) / Math.max(1, g.contentCssWidth),
      ny: (sy - (g.baseTop + g.ty)) / Math.max(1, g.contentCssHeight),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const { sx, sy } = localCoords(e);
    pointersRef.current.set(e.pointerId, { id: e.pointerId, sx, sy });
    const count = pointersRef.current.size;
    const gs = gestureRef.current;
    gs.maxPointers = Math.max(gs.maxPointers, count);

    if (count === 1) {
      const isTouch = e.pointerType !== 'mouse';
      gs.mode = 'pending';
      gs.startTime = performance.now();
      gs.startSx = sx;
      gs.startSy = sy;
      gs.lastSx = sx;
      gs.lastSy = sy;
      gs.maxTravel = 0;
      gs.maxPointers = 1;
      gs.isTouch = isTouch;
      if (isTouch && imgRef.current) {
        clearLoupeTimer();
        gs.loupeTimer = window.setTimeout(() => {
          if (
            gestureRef.current.mode === 'pending' &&
            pointersRef.current.size === 1 &&
            gestureRef.current.maxTravel < TAP_MAX_TRAVEL_PX
          ) {
            gestureRef.current.mode = 'loupe-hold';
            const cur = Array.from(pointersRef.current.values())[0];
            if (cur) {
              const { nx, ny } = screenToNorm(cur.sx, cur.sy);
              setLoupe({ visible: true, sx: cur.sx, sy: cur.sy, nx, ny });
            }
          }
        }, LOUPE_HOLD_DELAY_MS);
      }
    } else if (count >= 2) {
      hideLoupe();
      const pts = Array.from(pointersRef.current.values()).slice(0, 2);
      const midX = (pts[0].sx + pts[1].sx) / 2;
      const midY = (pts[0].sy + pts[1].sy) / 2;
      const dist = Math.max(10, Math.hypot(pts[1].sx - pts[0].sx, pts[1].sy - pts[0].sy));
      const anchor = screenToNorm(midX, midY);
      gs.mode = 'pinch';
      gs.pinchStartDist = dist;
      gs.pinchStartScale = camRef.current.scale;
      gs.pinchAnchorNx = anchor.nx;
      gs.pinchAnchorNy = anchor.ny;
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const existing = pointersRef.current.get(e.pointerId);
    if (!existing) return;
    const { sx, sy } = localCoords(e);
    existing.sx = sx;
    existing.sy = sy;
    const gs = gestureRef.current;

    if (gs.mode === 'pinch' && pointersRef.current.size >= 2) {
      const pts = Array.from(pointersRef.current.values()).slice(0, 2);
      const midX = (pts[0].sx + pts[1].sx) / 2;
      const midY = (pts[0].sy + pts[1].sy) / 2;
      const dist = Math.max(10, Math.hypot(pts[1].sx - pts[0].sx, pts[1].sy - pts[0].sy));
      const nextScale = Math.max(
        1,
        Math.min(VIEWPORT_BUDGETS.touch.maxArtZoom, gs.pinchStartScale * (dist / gs.pinchStartDist)),
      );
      const g = geomRef.current;
      const scaledW = Math.max(1, g.fitWidth * nextScale);
      const scaledH = Math.max(1, g.fitHeight * nextScale);
      const centerNx = gs.pinchAnchorNx - (midX - plateBox.width / 2) / scaledW;
      const centerNy = gs.pinchAnchorNy - (midY - plateBox.height / 2) / scaledH;
      onCameraChange(clampTwinCamera({ scale: nextScale, centerNx, centerNy }), false);
      return;
    }

    if (gs.mode === 'loupe-hold') {
      const { nx, ny } = screenToNorm(sx, sy);
      setLoupe({ visible: true, sx, sy, nx, ny });
      gs.lastSx = sx;
      gs.lastSy = sy;
      return;
    }

    const travel = Math.hypot(sx - gs.startSx, sy - gs.startSy);
    gs.maxTravel = Math.max(gs.maxTravel, travel);

    if (gs.mode === 'pending' && travel >= TAP_MAX_TRAVEL_PX) {
      clearLoupeTimer();
      if (camRef.current.scale > 1.02) {
        gs.mode = 'pan';
      }
    }

    if (gs.mode === 'pan') {
      const dx = sx - gs.lastSx;
      const dy = sy - gs.lastSy;
      const g = geomRef.current;
      const c = camRef.current;
      onCameraChange(
        clampTwinCamera({
          scale: c.scale,
          centerNx: c.centerNx - dx / Math.max(1, g.contentCssWidth),
          centerNy: c.centerNy - dy / Math.max(1, g.contentCssHeight),
        }),
        false,
      );
    }

    gs.lastSx = sx;
    gs.lastSy = sy;
  };

  const handlePointerUpOrCancel = (e: React.PointerEvent<HTMLDivElement>, cancelled: boolean) => {
    if (!pointersRef.current.has(e.pointerId)) return;
    const { sx, sy } = localCoords(e);
    pointersRef.current.delete(e.pointerId);
    const gs = gestureRef.current;

    if (gs.mode === 'pinch') {
      gs.lastPinchEndMs = performance.now();
      if (pointersRef.current.size === 1) {
        const rem = Array.from(pointersRef.current.values())[0];
        gs.mode = 'pan';
        gs.lastSx = rem.sx;
        gs.lastSy = rem.sy;
      } else if (pointersRef.current.size === 0) {
        gs.mode = 'idle';
      }
      return;
    }

    if (gs.mode === 'loupe-hold') {
      hideLoupe();
      if (!cancelled) {
        const { nx, ny } = screenToNorm(sx, sy);
        onTapNormalized(nx, ny, geomRef.current.contentCssWidth, geomRef.current.contentCssHeight);
      }
      gs.mode = 'idle';
      return;
    }

    clearLoupeTimer();
    const now = performance.now();
    if (gs.mode === 'pan' && gs.maxPointers >= 2 && pointersRef.current.size === 0) {
      gs.lastPinchEndMs = now;
    }

    const isCleanTap =
      !cancelled &&
      gs.mode === 'pending' &&
      gs.maxPointers === 1 &&
      gs.maxTravel < TAP_MAX_TRAVEL_PX &&
      now - gs.startTime <= TAP_MAX_DURATION_MS &&
      now - gs.lastPinchEndMs >= POST_PINCH_TAP_GRACE_MS;

    if (isCleanTap) {
      const { nx, ny } = screenToNorm(sx, sy);
      const isDoubleTap =
        now - gs.lastTapTime <= DOUBLE_TAP_WINDOW_MS &&
        Math.hypot(sx - gs.lastTapSx, sy - gs.lastTapSy) <= DOUBLE_TAP_MAX_DIST_PX;
      if (isDoubleTap) {
        gs.lastTapTime = 0;
        if (camRef.current.scale > 1.05) {
          onResetZoom();
        } else {
          onCameraChange(
            clampTwinCamera({ scale: 2.0, centerNx: nx, centerNy: ny }),
            true,
          );
        }
      } else {
        const didHit = onTapNormalized(
          nx,
          ny,
          geomRef.current.contentCssWidth,
          geomRef.current.contentCssHeight,
        );
        if (didHit) {
          gs.lastTapTime = 0;
        } else {
          gs.lastTapTime = now;
          gs.lastTapSx = sx;
          gs.lastTapSy = sy;
        }
      }
    }

    if (pointersRef.current.size === 0) {
      gs.mode = 'idle';
    }
  };

  const handleMouseHover = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse') return;
    const { sx, sy } = localCoords(e);
    const { nx, ny } = screenToNorm(sx, sy);
    if (nx >= 0 && nx <= 1 && ny >= 0 && ny <= 1) {
      onHoverReticleChange({ nx, ny });
    } else {
      onHoverReticleChange(null);
    }
  };

  return (
    <div
      ref={slotRef}
      data-plate-frame={plateLabel}
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: sideBySide ? (plateLabel === 'A' ? 'flex-end' : 'flex-start') : 'center',
        justifyContent: sideBySide ? 'center' : plateLabel === 'A' ? 'flex-end' : 'flex-start',
        width: '100%',
        height: '100%',
        minWidth: 0,
        minHeight: 0,
        boxSizing: 'border-box',
        overflow: 'hidden',
      }}
    >
      <div
        data-aspect-fitted={fittedBox ? 'true' : 'fallback'}
        style={{
          display: 'flex',
          flexDirection: 'column',
          width: fittedBox ? `${fittedBox.width}px` : '100%',
          height: fittedBox ? `${fittedBox.height}px` : '100%',
          maxWidth: '100%',
          maxHeight: '100%',
          minWidth: 0,
          minHeight: 0,
          boxSizing: 'border-box',
        }}
      >
        {/* Slim Sculpted Hairline Brass Tab Header (Strictly ABOVE plate — 0% artwork occluded & 0px dogear graze!) */}
        <div
          data-plate-header={plateLabel}
          style={{
            flexShrink: 0,
            height: `${HEADER_H}px`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingLeft: '6px',
            paddingRight: clearTopRightDogear ? '36px' : '6px',
            backgroundColor: '#F3EBDC',
            borderTopWidth: '1px',
            borderLeftWidth: '1px',
            borderRightWidth: '1px',
            borderBottomWidth: '0px',
            borderStyle: 'solid',
            borderTopColor: '#C9A045',
            borderLeftColor: '#C9A045',
            borderRightColor: '#C9A045',
            borderBottomColor: 'transparent',
            boxSizing: 'border-box',
          }}
        >
          <span
            style={{
              fontFamily: PRINT_TYPOGRAPHY.displayFamily,
              fontSize: '12px',
              fontWeight: 800,
              letterSpacing: '0.08em',
              lineHeight: 1,
              color: '#5A3E10',
              textTransform: 'uppercase',
            }}
          >
            Plate {plateLabel}
          </span>
          <span
            aria-hidden="true"
            style={{
              fontFamily: PRINT_TYPOGRAPHY.uiFamily,
              fontSize: '12px',
              fontWeight: 600,
              lineHeight: 1,
              color: '#735318',
            }}
          >
            {plateLabel === 'A' ? 'Original' : 'Compare'}
          </span>
        </div>

        {/* Sculpted Walnut & Burnished-Brass Twin Picture Frame */}
        <div
          style={{
            flex: '1 1 0',
            minWidth: 0,
            minHeight: 0,
            padding: '2px',
            boxSizing: 'border-box',
            background: 'linear-gradient(155deg, #3D2B1F 0%, #2A1D15 55%, #37261A 100%)',
            borderWidth: '1.5px',
            borderStyle: 'solid',
            borderColor: '#C9A045',
            boxShadow: 'inset 0 1px 0 rgba(255, 240, 198, 0.24), 0 4px 12px rgba(28, 27, 25, 0.16)',
            display: 'flex',
          }}
        >
          <div
            ref={plateRef}
            className="fb-spot-diff-plate"
            data-plate={plateLabel}
            onPointerDown={handlePointerDown}
            onPointerMove={(e) => {
              handlePointerMove(e);
              handleMouseHover(e);
            }}
            onPointerLeave={() => onHoverReticleChange(null)}
            onPointerUp={(e) => handlePointerUpOrCancel(e, false)}
            onPointerCancel={(e) => handlePointerUpOrCancel(e, true)}
            aria-label={`Illustration Plate ${plateLabel}`}
            style={{
              position: 'relative',
              touchAction: 'none',
              userSelect: 'none',
              flex: '1 1 0',
              boxSizing: 'border-box',
              borderColor: '#735318',
              backgroundColor: '#2A1D15',
            }}
          >
          <div
            style={{
              position: 'absolute',
              left: `${geom.baseLeft}px`,
              top: `${geom.baseTop}px`,
              width: `${geom.fitWidth}px`,
              height: `${geom.fitHeight}px`,
              transformOrigin: '0 0',
              transform: `translate3d(${geom.tx}px, ${geom.ty}px, 0) scale(${camera.scale})`,
              transition: animateCamera
                ? 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)'
                : 'none',
              willChange: 'transform',
            }}
          >
            <img
              ref={imgRef}
              src={resolveAssetUrl(imageUrl)}
              alt={`Spot the difference plate ${plateLabel}`}
              draggable={false}
              style={{
                width: '100%',
                height: '100%',
                display: 'block',
                pointerEvents: 'none',
              }}
            />

            {/* Synchronized Clamped Golden-Emerald Circles + Brass Halo + Hint Spotlight + Desktop Hover Loupe Reticle */}
            <svg
              viewBox={`0 0 ${vbW} ${vbH}`}
              style={{
                position: 'absolute',
                inset: 0,
                width: '100%',
                height: '100%',
                pointerEvents: 'none',
                overflow: 'hidden',
              }}
            >
              {hintTarget && (() => {
                const clamped = clampOverlayCircle(
                  hintTarget.x,
                  hintTarget.y,
                  Math.max(hintTarget.radius * minDim * 1.65, minDim * 0.1),
                  vbW,
                  vbH,
                );
                return (
                  <g>
                    <circle
                      cx={clamped.cx}
                      cy={clamped.cy}
                      r={clamped.r}
                      fill="rgba(234, 208, 126, 0.14)"
                      stroke="#FAF6EC"
                      strokeOpacity={0.78}
                      strokeWidth={Math.max(7, minDim * 0.01)}
                    />
                    <circle
                      cx={clamped.cx}
                      cy={clamped.cy}
                      r={clamped.r}
                      fill="none"
                      stroke="#C9A045"
                      strokeWidth={Math.max(4.5, minDim * 0.0065)}
                      strokeDasharray="14 9"
                    />
                  </g>
                );
              })()}

              {foundIds.map((id) => {
                const target = targets.find((t) => t.id === id);
                if (!target) return null;
                const desiredOuter = Math.max(target.radius * minDim, minDim * 0.05) * 1.14;
                const clamped = clampOverlayCircle(target.x, target.y, desiredOuter, vbW, vbH);
                const r = clamped.r / 1.14;
                const d = buildHandDrawnDiffCirclePath(clamped.cx, clamped.cy, r, target.id);
                const isPulsing = pulseTargetId === target.id;
                return (
                  <g key={target.id} data-diff-ring={target.id}>
                    {/* Outer Burnished Antique-Gold Echo Ring */}
                    <circle
                      cx={clamped.cx}
                      cy={clamped.cy}
                      r={clamped.r}
                      fill="none"
                      stroke={isPulsing ? '#EAD07E' : '#C9A045'}
                      strokeOpacity={isPulsing ? 0.98 : 0.85}
                      strokeWidth={Math.max(3.5, minDim * 0.0052)}
                      strokeDasharray={isPulsing ? 'none' : '11 7'}
                    />
                    {/* Crisp Cream Contrast Under-Stroke so Emerald Reads on Dark Walnut AND Bright Brass */}
                    <path
                      d={d}
                      fill="none"
                      stroke="#FAF6EC"
                      strokeOpacity={0.72}
                      strokeWidth={Math.max(9, minDim * 0.013)}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    {/* Primary Hand-Drawn Press-Emerald Ink Circle */}
                    <path
                      d={d}
                      fill="none"
                      stroke="#1E7A4C"
                      strokeWidth={Math.max(5.5, minDim * 0.0085)}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeDasharray="620"
                      style={{
                        animation: 'fb-sd-draw 420ms cubic-bezier(0.22, 1, 0.36, 1) forwards',
                      }}
                    />
                  </g>
                );
              })}

              {/* Desktop Synchronized Brass Comparison Reticle */}
              {hoverReticle && (
                <g opacity={0.72}>
                  <circle
                    cx={hoverReticle.nx * vbW}
                    cy={hoverReticle.ny * vbH}
                    r={Math.max(14, minDim * 0.022)}
                    fill="none"
                    stroke="#FAF6EC"
                    strokeWidth={Math.max(3.2, minDim * 0.0045)}
                  />
                  <circle
                    cx={hoverReticle.nx * vbW}
                    cy={hoverReticle.ny * vbH}
                    r={Math.max(14, minDim * 0.022)}
                    fill="none"
                    stroke="#C9A045"
                    strokeWidth={Math.max(1.8, minDim * 0.0026)}
                  />
                </g>
              )}
            </svg>

            {missPuffs.map((p) => (
              <div
                key={p.id}
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  left: `${p.nx * 100}%`,
                  top: `${p.ny * 100}%`,
                  fontFamily: PRINT_TYPOGRAPHY.uiFamily,
                  fontSize: '18px',
                  fontWeight: 700,
                  color: PUZZLE_CSS_TOKENS.graphite,
                  pointerEvents: 'none',
                  animation: 'fb-sd-puff 440ms ease-out forwards',
                }}
              >
                ×
              </div>
            ))}
          </div>
          <PaperMagnifyingLoupe
            visible={loupe.visible}
            sx={loupe.sx}
            sy={loupe.sy}
            nx={loupe.nx}
            ny={loupe.ny}
            containerWidth={effectivePlateW}
            containerHeight={effectivePlateH}
            sourceCanvas={imgRef.current}
          />
        </div>
      </div>
      </div>
    </div>
  );
};

export const SpotDiffView: React.FC<PuzzlePageProps<SpotDiffData, SpotDiffState>> = ({
  puzzle,
  savedState,
  solved: _externalSolved,
  viewportMode,
  onStateChange,
  onKeyboardSpecChange,
  onCapabilitiesChange,
  onContextStripChange,
  onPlayFoley,
  onSolved,
  registerHandle,
}) => {
  const [state, setState] = useState<SpotDiffState>(() =>
    hydrateSpotDiffState(puzzle, savedState),
  );
  const [camera, setCamera] = useState<TwinCamera>(INITIAL_TWIN_CAMERA);
  const [animateCamera, setAnimateCamera] = useState(false);
  const [hoverReticle, setHoverReticle] = useState<{ nx: number; ny: number } | null>(null);
  const [missPuffs, setMissPuffs] = useState<MissPuff[]>([]);
  const [pulseTargetId, setPulseTargetId] = useState<string | null>(null);
  const [cooldownRemainingMs, setCooldownRemainingMs] = useState(0);
  const [warningNotice, setWarningNotice] = useState<string | null>(null);
  const [milestoneNotice, setMilestoneNotice] = useState<string | null>(null);

  const stateRef = useRef(state);
  stateRef.current = state;
  const cameraRef = useRef(camera);
  cameraRef.current = camera;
  const solvedFiredRef = useRef(isSpotDiffSolved(state, puzzle));
  const startedAtRef = useRef(Date.now());
  const puffIdRef = useRef(1);
  const prevSavedStateRef = useRef<SpotDiffState | null | undefined>(savedState);

  const updateCamera = useCallback((next: TwinCamera, animate = false) => {
    setAnimateCamera(animate);
    setCamera(next);
  }, []);

  useEffect(() => {
    const next = hydrateSpotDiffState(puzzle, savedState);
    setState(next);
    stateRef.current = next;
    updateCamera(INITIAL_TWIN_CAMERA, false);
    setHoverReticle(null);
    setMissPuffs([]);
    setPulseTargetId(null);
    setCooldownRemainingMs(0);
    setWarningNotice(null);
    setMilestoneNotice(null);
    solvedFiredRef.current = isSpotDiffSolved(next, puzzle);
    startedAtRef.current = Date.now();
    prevSavedStateRef.current = savedState;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [puzzle.id]);

  // Guard against external Shell Clear Page / Play Again deleting savedState directly
  useEffect(() => {
    const prevSaved = prevSavedStateRef.current;
    prevSavedStateRef.current = savedState;
    const hasProgress =
      stateRef.current.foundIds.length > 0 ||
      stateRef.current.redoIds.length > 0 ||
      stateRef.current.hintsUsed > 0 ||
      stateRef.current.activeHintTargetId !== null ||
      solvedFiredRef.current;
    if (prevSaved != null && savedState == null && hasProgress) {
      solvedFiredRef.current = false;
      updateCamera(INITIAL_TWIN_CAMERA, true);
      setHoverReticle(null);
      setMissPuffs([]);
      setPulseTargetId(null);
      setCooldownRemainingMs(0);
      setWarningNotice(null);
      setMilestoneNotice(null);
      startedAtRef.current = Date.now();
      const fresh = createInitialSpotDiffState();
      stateRef.current = fresh;
      setState(fresh);
      onStateChange(fresh, 0);
    }
  }, [onStateChange, savedState, updateCamera]);

  useEffect(() => {
    if (cooldownRemainingMs <= 0) return;
    const timer = window.setInterval(() => {
      const rem = Math.max(0, stateRef.current.cooldownUntilMs - Date.now());
      setCooldownRemainingMs(rem);
      if (rem <= 0) window.clearInterval(timer);
    }, 60);
    return () => window.clearInterval(timer);
  }, [cooldownRemainingMs > 0]);

  const isSolvedNow = isSpotDiffSolved(state, puzzle);
  const { found, total } = computeSpotDiffProgress(state, puzzle);
  const isZoomed = camera.scale > 1.03;

  const lastFoundTarget = useMemo(
    () => puzzle.targets.find((t) => t.id === state.lastFoundId) ?? null,
    [puzzle.targets, state.lastFoundId],
  );
  const hintTarget = useMemo(
    () => puzzle.targets.find((t) => t.id === state.activeHintTargetId) ?? null,
    [puzzle.targets, state.activeHintTargetId],
  );

  useEffect(() => {
    onKeyboardSpecChange({ kind: 'none' });
  }, [onKeyboardSpecChange]);

  // Undo & Redo stay live even post-solve so players can step back or replay cleanly!
  useEffect(() => {
    onCapabilitiesChange({
      canUndo: state.foundIds.length > 0,
      canRedo: state.redoIds.length > 0,
      canHint: !isSolvedNow && found < total,
      isZoomed,
    });
  }, [
    found,
    isSolvedNow,
    isZoomed,
    onCapabilitiesChange,
    state.foundIds.length,
    state.redoIds.length,
    total,
  ]);

  // Crisp New Yorker captions from Vol. 1 Observatory & Vol. 2 Bottle Harbor + clean fallback
  useEffect(() => {
    const counter = `${found} / ${total} Found`;
    const nearMissCopy =
      getObservatorySpotDiffLine(puzzle.id, 'nearMiss') ??
      getVol2SpotDiffLine(puzzle.id, 'nearMiss') ??
      'Take a closer look — zoom in on both plates.';
    if (cooldownRemainingMs > 0) {
      onContextStripChange({
        label: 'PAUSE',
        text: nearMissCopy,
        counter,
      });
    } else if (warningNotice) {
      onContextStripChange({
        label: 'LOOK CLOSE',
        text: warningNotice,
        counter,
      });
    } else if (milestoneNotice) {
      onContextStripChange({
        label: 'HALFWAY',
        text: milestoneNotice,
        counter,
      });
    } else if (lastFoundTarget) {
      const label = getObservatorySpotDiffLabel(
        lastFoundTarget.id,
        getVol2SpotDiffLabel(lastFoundTarget.id, lastFoundTarget.label),
      );
      const caption = getObservatorySpotDiffPunchline(
        lastFoundTarget.id,
        getVol2SpotDiffPunchline(lastFoundTarget.id, lastFoundTarget.caption),
      );
      onContextStripChange({
        label: label.toUpperCase(),
        text: caption,
        counter,
      });
    } else {
      const defaultPrompt =
        puzzle.prompt.trim().length <= 54
          ? puzzle.prompt.trim()
          : `Compare both plates to spot all ${total} differences.`;
      onContextStripChange({
        label: 'COMPARE',
        text: defaultPrompt,
        counter,
      });
    }
  }, [
    cooldownRemainingMs,
    found,
    lastFoundTarget,
    milestoneNotice,
    onContextStripChange,
    puzzle.id,
    puzzle.prompt,
    total,
    warningNotice,
  ]);

  const persistState = useCallback(
    (next: SpotDiffState) => {
      stateRef.current = next;
      setState(next);
      onStateChange(next, computeSpotDiffProgress(next, puzzle).percent);
    },
    [onStateChange, puzzle],
  );

  const resetZoom = useCallback(() => {
    updateCamera(INITIAL_TWIN_CAMERA, true);
  }, [updateCamera]);

  // [P0-VETO4-VOL04-P16-360-PLATE-OFFSET]: Re-clamp twin camera cleanly on viewportMode changes!
  useEffect(() => {
    updateCamera(clampTwinCamera(cameraRef.current), false);
  }, [updateCamera, viewportMode]);

  const handleResetGame = useCallback(() => {
    solvedFiredRef.current = false;
    updateCamera(INITIAL_TWIN_CAMERA, true);
    setHoverReticle(null);
    setMissPuffs([]);
    setPulseTargetId(null);
    setCooldownRemainingMs(0);
    setWarningNotice(null);
    setMilestoneNotice(null);
    startedAtRef.current = Date.now();
    onPlayFoley('page_flip');
    persistState(createInitialSpotDiffState());
  }, [onPlayFoley, persistState, updateCamera]);

  useEffect(() => {
    registerHandle({
      requestHint() {
        if (isSpotDiffSolved(stateRef.current, puzzle)) return;
        const { state: next, target } = requestSpotDiffHint(stateRef.current, puzzle);
        if (target) {
          onPlayFoley('hint_rustle');
          persistState(next);
          const minHintScale = viewportMode === 'portrait-tight' ? 2.1 : 1.85;
          updateCamera(
            clampTwinCamera({
              scale: Math.max(cameraRef.current.scale, minHintScale),
              centerNx: target.x,
              centerNy: target.y,
            }),
            true,
          );
        }
      },
      undo() {
        const next = undoSpotDiff(stateRef.current);
        if (next !== stateRef.current) {
          solvedFiredRef.current = false;
          setMilestoneNotice(null);
          onPlayFoley('pencil_tap');
          persistState(next);
        }
      },
      redo() {
        const next = redoSpotDiff(stateRef.current);
        if (next !== stateRef.current) {
          const solvedNow = isSpotDiffSolved(next, puzzle);
          onPlayFoley(solvedNow ? 'success_chime' : 'dot_snap');
          persistState(next);
          if (solvedNow && !solvedFiredRef.current) {
            solvedFiredRef.current = true;
            resetZoom();
            onSolved({
              puzzleId: puzzle.id,
              elapsedMs: Date.now() - startedAtRef.current,
              hintsUsed: next.hintsUsed,
              summaryLine:
                getObservatorySpotDiffLine(puzzle.id, 'allFound') ??
                getVol2SpotDiffLine(puzzle.id, 'allFound') ??
                `All ${puzzle.targets.length} differences spotted across both plates!`,
            });
          }
        }
      },
      reset: handleResetGame,
      zoomReset: resetZoom,
    });
    return () => registerHandle(null);
  }, [handleResetGame, onPlayFoley, onSolved, persistState, puzzle, registerHandle, resetZoom, updateCamera, viewportMode]);

  const spawnMissPuff = useCallback((nx: number, ny: number) => {
    const id = puffIdRef.current++;
    setMissPuffs((prev) => [...prev.slice(-4), { id, nx, ny }]);
    window.setTimeout(() => {
      setMissPuffs((prev) => prev.filter((p) => p.id !== id));
    }, 450);
  }, []);

  const handleTapNormalized = useCallback(
    (nx: number, ny: number, contentCssW: number, contentCssH: number): boolean => {
      if (nx < 0 || nx > 1 || ny < 0 || ny > 1) return false;
      const { state: next, outcome } = evaluateSpotDiffTap(
        stateRef.current,
        puzzle,
        nx,
        ny,
        contentCssW,
        contentCssH,
        Date.now(),
      );

      if (outcome.kind === 'already-found') {
        onPlayFoley('ui_click');
        setPulseTargetId(outcome.target.id);
        window.setTimeout(() => setPulseTargetId(null), 500);
        persistState(next);
        return true;
      }

      if (outcome.kind === 'cooldown') {
        setCooldownRemainingMs(outcome.remainingMs);
        return false;
      }

      if (outcome.kind === 'found') {
        setWarningNotice(null);
        setCooldownRemainingMs(0);
        persistState(next);
        if (outcome.isNowSolved && !solvedFiredRef.current) {
          solvedFiredRef.current = true;
          setMilestoneNotice(null);
          onPlayFoley('success_chime');
          resetZoom();
          onSolved({
            puzzleId: puzzle.id,
            elapsedMs: Date.now() - startedAtRef.current,
            hintsUsed: next.hintsUsed,
            summaryLine:
              getObservatorySpotDiffLine(puzzle.id, 'allFound') ??
              getVol2SpotDiffLine(puzzle.id, 'allFound') ??
              `All ${puzzle.targets.length} differences spotted across both plates!`,
          });
        } else {
          onPlayFoley('dot_snap', {
            pitchRate: Math.min(1.36, 0.96 + next.foundIds.length * 0.045),
          });
          // Surface the Observatory or Bottle Harbor halfway toast briefly after showing the item punchline
          const halfwayLine =
            getObservatorySpotDiffLine(puzzle.id, 'halfway') ??
            getVol2SpotDiffLine(puzzle.id, 'halfway');
          if (halfwayLine && next.foundIds.length === Math.ceil(puzzle.targets.length / 2)) {
            window.setTimeout(() => {
              setMilestoneNotice(halfwayLine);
              window.setTimeout(() => {
                setMilestoneNotice((cur) => (cur === halfwayLine ? null : cur));
              }, 2600);
            }, 2200);
          }
        }
        return true;
      }

      persistState(next);
      spawnMissPuff(nx, ny);
      if (outcome.kind === 'miss-grace') {
        onPlayFoley('pencil_tap', { volume: 0.55 });
      } else if (outcome.kind === 'miss-warning') {
        onPlayFoley('error_thud', { volume: 0.7 });
        const warnCopy =
          getObservatorySpotDiffLine(puzzle.id, 'nearMiss') ??
          getVol2SpotDiffLine(puzzle.id, 'nearMiss') ??
          'Look closely — avoid rapid tapping!';
        setWarningNotice(warnCopy);
        window.setTimeout(() => {
          setWarningNotice((cur) => (cur === warnCopy ? null : cur));
        }, 1800);
      } else if (outcome.kind === 'miss-cooldown') {
        onPlayFoley('error_thud');
        setWarningNotice(null);
        setCooldownRemainingMs(outcome.cooldownMs);
      }
      return false;
    },
    [onPlayFoley, onSolved, persistState, puzzle, resetZoom, spawnMissPuff],
  );

  const sideBySide = viewportMode === 'landscape' || viewportMode === 'desktop';
  const cooldownProgress =
    cooldownRemainingMs > 0
      ? Math.min(1, cooldownRemainingMs / SPOT_DIFF_ANTI_MASH.cooldownDurationMs)
      : 0;

  const canZoomOut = camera.scale > 1.03;
  const canZoomIn = camera.scale < VIEWPORT_BUDGETS.touch.maxArtZoom - 0.03;

  return (
    <div
      style={{
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
        width: '100%',
        height: '100%',
        backgroundColor: PUZZLE_CSS_TOKENS.paper,
        overflow: 'hidden',
      }}
    >
      <style>{`
        @keyframes fb-sd-draw {
          from { stroke-dashoffset: 620; }
          to { stroke-dashoffset: 0; }
        }
        @keyframes fb-sd-puff {
          0% { transform: translate(-50%, -50%) scale(0.7); opacity: 0.9; }
          100% { transform: translate(-50%, -50%) scale(1.25); opacity: 0; }
        }
      `}</style>

      <div
        style={{
          position: 'relative',
          flex: '1 1 0',
          minHeight: 0,
          width: '100%',
          paddingTop: '4px',
          paddingBottom: '4px',
          paddingLeft: '4px',
          paddingRight: '4px',
          boxSizing: 'border-box',
        }}
      >
      {/* Canonical fb-spot-diff-twin: Top-vs-Bottom in Portrait -> Side-by-Side in Landscape/PC!
          [P1-MAJOR-P13-DESKTOP]: Override Desktop 332px cap so Plate A & B scale generously & centered on 1280x800! */}
      <div
        className="fb-spot-diff-twin"
        style={viewportMode === 'desktop' ? { maxHeight: 'none', height: '100%', margin: 0 } : undefined}
      >
        <SynchronizedDiffPlate
          plateLabel="A"
          sideBySide={sideBySide}
          clearTopRightDogear={!sideBySide}
          imageUrl={puzzle.imageAUrl}
          imageWidth={puzzle.imageWidth}
          imageHeight={puzzle.imageHeight}
          camera={camera}
          animateCamera={animateCamera}
          hoverReticle={hoverReticle}
          targets={puzzle.targets}
          foundIds={state.foundIds}
          hintTarget={hintTarget}
          pulseTargetId={pulseTargetId}
          missPuffs={missPuffs}
          onCameraChange={updateCamera}
          onHoverReticleChange={setHoverReticle}
          onResetZoom={resetZoom}
          onTapNormalized={handleTapNormalized}
        />

        {/* Sculpted Engraved Golden-Emerald Spine Tally (Zero pill bubble!) */}
        <div
          aria-label={`${found} of ${total} differences found`}
          style={{
            display: 'flex',
            flexDirection: sideBySide ? 'column' : 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '6px',
            padding: sideBySide ? '6px 2px' : '1px 8px',
          }}
        >
          {puzzle.targets.map((t, idx) => {
            const isFound = state.foundIds.includes(t.id);
            const isLatest = state.lastFoundId === t.id;
            return (
              <span
                key={t.id}
                aria-hidden="true"
                style={{
                  fontSize: '13px',
                  lineHeight: 1,
                  fontWeight: 700,
                  color: isFound
                    ? idx % 2 === 0
                      ? '#1E7A4C'
                      : '#C9A045'
                    : PUZZLE_CSS_TOKENS.paperRule,
                  transform: isLatest ? 'scale(1.3)' : 'scale(1)',
                  transition: 'transform 220ms ease, color 220ms ease',
                }}
              >
                {isFound ? '✦' : '◇'}
              </span>
            );
          })}
        </div>

        <SynchronizedDiffPlate
          plateLabel="B"
          sideBySide={sideBySide}
          clearTopRightDogear={sideBySide}
          imageUrl={puzzle.imageBUrl}
          imageWidth={puzzle.imageWidth}
          imageHeight={puzzle.imageHeight}
          camera={camera}
          animateCamera={animateCamera}
          hoverReticle={hoverReticle}
          targets={puzzle.targets}
          foundIds={state.foundIds}
          hintTarget={hintTarget}
          pulseTargetId={pulseTargetId}
          missPuffs={missPuffs}
          onCameraChange={updateCamera}
          onHoverReticleChange={setHoverReticle}
          onResetZoom={resetZoom}
          onTapNormalized={handleTapNormalized}
        />
      </div>

      {/* Non-blocking sepia anti-mashing cooldown notice */}
      {cooldownRemainingMs > 0 && (
        <div
          aria-live="polite"
          style={{
            position: 'absolute',
            top: '10px',
            left: '50%',
            transform: 'translateX(-50%)',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            paddingTop: '6px',
            paddingBottom: '6px',
            paddingLeft: '12px',
            paddingRight: '12px',
            backgroundColor: PUZZLE_CSS_TOKENS.paperWarm,
            borderWidth: '1.5px',
            borderStyle: 'solid',
            borderColor: PUZZLE_CSS_TOKENS.graphite,
            boxShadow: '0 4px 12px rgba(28, 27, 25, 0.16)',
            fontFamily: PRINT_TYPOGRAPHY.uiFamily,
            fontSize: '13px',
            fontWeight: 600,
            color: PUZZLE_CSS_TOKENS.ink,
            pointerEvents: 'none',
            zIndex: 25,
          }}
        >
          <svg width="18" height="18" viewBox="0 0 20 20">
            <circle cx="10" cy="10" r="7.5" fill="none" stroke={PUZZLE_CSS_TOKENS.paperRule} strokeWidth="2.5" />
            <circle
              cx="10"
              cy="10"
              r="7.5"
              fill="none"
              stroke={PRINT_PALETTE.ochre}
              strokeWidth="2.5"
              strokeDasharray={2 * Math.PI * 7.5}
              strokeDashoffset={(1 - cooldownProgress) * 2 * Math.PI * 7.5}
              transform="rotate(-90 10 10)"
            />
          </svg>
          <span>Look closely…</span>
        </div>
      )}
      </div>

      {/* P0-OVERLAP: Dedicated Outside-Artwork Lockstep Zoom Controls (0% plates covered!) */}
      <div
        style={{
          flexShrink: 0,
          minHeight: '48px',
          paddingTop: '2px',
          paddingBottom: '2px',
          paddingLeft: '10px',
          paddingRight: '8px',
          boxSizing: 'border-box',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
          backgroundColor: PUZZLE_CSS_TOKENS.paperWarm,
          borderTopWidth: '1.5px',
          borderBottomWidth: '0px',
          borderLeftWidth: '0px',
          borderRightWidth: '0px',
          borderStyle: 'solid',
          borderTopColor: '#C9A045',
          borderBottomColor: 'transparent',
          borderLeftColor: 'transparent',
          borderRightColor: 'transparent',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
          <span
            style={{
              fontFamily: PRINT_TYPOGRAPHY.uiFamily,
              fontSize: '12px',
              fontWeight: 700,
              color: '#5A3E10',
              whiteSpace: 'nowrap',
            }}
          >
            {found} / {total} Spotted · {isZoomed ? `${camera.scale.toFixed(1)}×` : 'Linked Zoom'}
          </span>
        </div>

        <div role="group" aria-label="Zoom controls" style={{ display: 'flex', gap: '2px', flexShrink: 0 }}>
          <button
            type="button"
            aria-label="Zoom out"
            disabled={!canZoomOut}
            onClick={() => {
              onPlayFoley('ui_click');
              updateCamera(
                clampTwinCamera({
                  ...cameraRef.current,
                  scale: Math.max(1, cameraRef.current.scale - 0.55),
                }),
                true,
              );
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
              backgroundColor: PUZZLE_CSS_TOKENS.paper,
              color: canZoomOut ? PUZZLE_CSS_TOKENS.ink : PUZZLE_CSS_TOKENS.graphite,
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
            data-live-zoom={camera.scale.toFixed(1)}
            aria-label={isZoomed ? `Zoom ${camera.scale.toFixed(1)}x, tap to reset to 1x` : 'Zoom at 1.0x'}
            disabled={!isZoomed}
            onClick={() => {
              onPlayFoley('ui_click');
              resetZoom();
            }}
            style={{
              minWidth: '46px',
              height: '44px',
              paddingTop: '0px',
              paddingBottom: '0px',
              paddingLeft: '4px',
              paddingRight: '4px',
              borderWidth: '1px',
              borderStyle: 'solid',
              borderColor: isZoomed ? '#9B7426' : '#D5CCB8',
              backgroundColor: isZoomed ? '#EFE4CE' : PUZZLE_CSS_TOKENS.paper,
              color: isZoomed ? '#5A3E10' : PUZZLE_CSS_TOKENS.graphite,
              opacity: isZoomed ? 1 : 0.65,
              fontSize: '12px',
              fontWeight: 800,
              fontVariantNumeric: 'tabular-nums',
              lineHeight: 1,
              cursor: isZoomed ? 'pointer' : 'default',
            }}
          >
            {camera.scale.toFixed(1)}×
          </button>
          <button
            type="button"
            aria-label="Zoom in"
            disabled={!canZoomIn}
            onClick={() => {
              onPlayFoley('ui_click');
              updateCamera(
                clampTwinCamera({
                  ...cameraRef.current,
                  scale: Math.min(VIEWPORT_BUDGETS.touch.maxArtZoom, cameraRef.current.scale + 0.55),
                }),
                true,
              );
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
              backgroundColor: PUZZLE_CSS_TOKENS.paper,
              color: canZoomIn ? PUZZLE_CSS_TOKENS.ink : PUZZLE_CSS_TOKENS.graphite,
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
  );
};
