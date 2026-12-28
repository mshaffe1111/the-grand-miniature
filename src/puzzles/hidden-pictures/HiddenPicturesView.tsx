import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  PRINT_PALETTE,
  PRINT_TYPOGRAPHY,
  resolveAssetUrl,
  type HiddenPicturesData,
  type PuzzlePageProps,
} from '../../contracts';
import {
  InteractivePaperViewport,
  type InteractivePaperViewportHandle,
  type ViewportPointInfo,
} from '../shared/InteractivePaperViewport';
import {
  getHiddenPictureDiscoveryQuip,
  getHiddenPicturesMilestoneLine,
} from '../shared/livingWorldWit';
import { clampOverlayCircle } from '../whats-wrong/engine';
import {
  buildHiddenObjectRingPath,
  computeHiddenPicturesProgress,
  createInitialHiddenPicturesState,
  evaluateHiddenPicturesTap,
  focusHiddenObjectClue,
  HIDDEN_PICTURES_ANTI_MASH,
  hydrateHiddenPicturesState,
  isHiddenPicturesSolved,
  requestHiddenPicturesHint,
  type HiddenPicturesState,
} from './engine';

interface MissPuff {
  id: number;
  nx: number;
  ny: number;
}

export const HiddenPicturesView: React.FC<
  PuzzlePageProps<HiddenPicturesData, HiddenPicturesState>
> = ({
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
  const [state, setState] = useState<HiddenPicturesState>(() =>
    hydrateHiddenPicturesState(puzzle, savedState),
  );
  const [isZoomed, setIsZoomed] = useState(false);
  const [zoomScale, setZoomScale] = useState(1);
  const [imageLoaded, setImageLoaded] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const [missPuffs, setMissPuffs] = useState<MissPuff[]>([]);
  const [pulseObjId, setPulseObjId] = useState<string | null>(null);
  const [cooldownRemainingMs, setCooldownRemainingMs] = useState(0);
  const [warningNotice, setWarningNotice] = useState<string | null>(null);
  const [milestoneNotice, setMilestoneNotice] = useState<string | null>(null);

  const stateRef = useRef(state);
  stateRef.current = state;
  const viewportRef = useRef<InteractivePaperViewportHandle | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const solvedFiredRef = useRef(isHiddenPicturesSolved(state, puzzle));
  const startedAtRef = useRef(Date.now());
  const prevSavedStateRef = useRef<HiddenPicturesState | null | undefined>(savedState);
  const puffIdRef = useRef(1);

  useEffect(() => {
    const next = hydrateHiddenPicturesState(puzzle, savedState);
    setState(next);
    stateRef.current = next;
    solvedFiredRef.current = isHiddenPicturesSolved(next, puzzle);
    setMissPuffs([]);
    setPulseObjId(null);
    setCooldownRemainingMs(0);
    setWarningNotice(null);
    setMilestoneNotice(null);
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
      isHiddenPicturesSolved(stateRef.current, puzzle) ||
      solvedFiredRef.current;
    if (prevSaved != null && savedState == null && hasProgress) {
      solvedFiredRef.current = false;
      setMissPuffs([]);
      setPulseObjId(null);
      setCooldownRemainingMs(0);
      setWarningNotice(null);
      setMilestoneNotice(null);
      startedAtRef.current = Date.now();
      viewportRef.current?.resetZoom();
      const fresh = createInitialHiddenPicturesState();
      stateRef.current = fresh;
      setState(fresh);
    }
  }, [puzzle, savedState]);

  // Draw Ultra-HD scene onto canvas so Finger-Offset Loupe samples crisp live pixels
  useEffect(() => {
    setImageLoaded(false);
    setImageFailed(false);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const canvas = canvasRef.current;
      if (canvas) {
        canvas.width = puzzle.imageWidth || img.naturalWidth || 1024;
        canvas.height = puzzle.imageHeight || img.naturalHeight || 1024;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        }
      }
      setImageLoaded(true);
    };
    img.onerror = () => setImageFailed(true);
    img.src = resolveAssetUrl(puzzle.imageUrl);
  }, [puzzle.imageHeight, puzzle.imageUrl, puzzle.imageWidth]);

  useEffect(() => {
    if (cooldownRemainingMs <= 0) return;
    const timer = window.setInterval(() => {
      const rem = Math.max(0, stateRef.current.cooldownUntilMs - Date.now());
      setCooldownRemainingMs(rem);
      if (rem <= 0) window.clearInterval(timer);
    }, 60);
    return () => window.clearInterval(timer);
  }, [cooldownRemainingMs > 0]);

  const isSolvedNow = isHiddenPicturesSolved(state, puzzle);
  const { found, total } = computeHiddenPicturesProgress(state, puzzle);

  const focusedObj = useMemo(
    () => puzzle.objects.find((o) => o.id === state.focusedObjectId) ?? null,
    [puzzle.objects, state.focusedObjectId],
  );
  const lastFoundObj = useMemo(
    () => puzzle.objects.find((o) => o.id === state.lastFoundId) ?? null,
    [puzzle.objects, state.lastFoundId],
  );
  const hintObj = useMemo(
    () => puzzle.objects.find((o) => o.id === state.activeHintObjectId) ?? null,
    [puzzle.objects, state.activeHintObjectId],
  );

  useEffect(() => {
    onKeyboardSpecChange({ kind: 'none' });
  }, [onKeyboardSpecChange]);

  useEffect(() => {
    onCapabilitiesChange({
      canUndo: false,
      canRedo: false,
      canHint: !isSolvedNow && found < total,
      isZoomed,
    });
  }, [found, isSolvedNow, isZoomed, onCapabilitiesChange, total]);

  // Crisp <= 54 char idle prompt; tapping a checklist object reveals its clue!
  useEffect(() => {
    const counter = `${found} / ${total} Found`;
    if (cooldownRemainingMs > 0) {
      onContextStripChange({
        label: 'PAUSE',
        text: 'Take a closer look — zoom in and scan carefully.',
        counter,
      });
    } else if (warningNotice) {
      onContextStripChange({
        label: 'EASY!',
        text: warningNotice,
        counter,
      });
    } else if (milestoneNotice) {
      onContextStripChange({
        label: 'HALFWAY',
        text: milestoneNotice,
        counter,
      });
    } else if (focusedObj) {
      onContextStripChange({
        label: focusedObj.name.toUpperCase(),
        text: focusedObj.clue,
        counter,
      });
    } else if (lastFoundObj) {
      const discoveryLine = isSolvedNow
        ? getHiddenPicturesMilestoneLine(puzzle.id, 'allFound') ?? 'Every hidden object spotted!'
        : getHiddenPictureDiscoveryQuip(lastFoundObj.id, 'Tap any listed object for a clue.');
      onContextStripChange({
        label: `FOUND: ${lastFoundObj.name.toUpperCase()}`,
        text: discoveryLine,
        counter,
      });
    } else {
      const prompt =
        puzzle.prompt.trim().length <= 54
          ? puzzle.prompt.trim()
          : `Zoom & find all ${total} disguised objects.`;
      onContextStripChange({
        label: 'HIDDEN SEEK',
        text: prompt,
        counter,
      });
    }
  }, [
    cooldownRemainingMs,
    focusedObj,
    found,
    isSolvedNow,
    lastFoundObj,
    milestoneNotice,
    onContextStripChange,
    puzzle.id,
    puzzle.prompt,
    total,
    warningNotice,
  ]);

  const persistState = useCallback(
    (next: HiddenPicturesState) => {
      stateRef.current = next;
      setState(next);
      onStateChange(next, computeHiddenPicturesProgress(next, puzzle).percent);
    },
    [onStateChange, puzzle],
  );

  useEffect(() => {
    registerHandle({
      requestHint() {
        if (solvedFiredRef.current) return;
        const { state: next, obj } = requestHiddenPicturesHint(stateRef.current, puzzle);
        if (obj) {
          onPlayFoley('hint_rustle');
          persistState(next);
          const curScale = viewportRef.current?.getCurrentScale() ?? 1;
          const minHintScale = viewportMode === 'portrait-tight' ? 2.1 : 1.8;
          viewportRef.current?.focusNormalizedPoint(obj.x, obj.y, Math.max(curScale, minHintScale));
        }
      },
      undo() {
        // Found objects remain checked
      },
      redo() {
        // Found objects remain checked
      },
      reset() {
        solvedFiredRef.current = false;
        setMissPuffs([]);
        setCooldownRemainingMs(0);
        setWarningNotice(null);
        startedAtRef.current = Date.now();
        viewportRef.current?.resetZoom();
        onPlayFoley('page_flip');
        persistState(createInitialHiddenPicturesState());
      },
      zoomReset() {
        viewportRef.current?.resetZoom();
      },
    });
    return () => registerHandle(null);
  }, [onPlayFoley, persistState, puzzle, registerHandle, viewportMode]);

  const spawnMissPuff = useCallback((nx: number, ny: number) => {
    const id = puffIdRef.current++;
    setMissPuffs((prev) => [...prev.slice(-4), { id, nx, ny }]);
    window.setTimeout(() => {
      setMissPuffs((prev) => prev.filter((p) => p.id !== id));
    }, 450);
  }, []);

  const handleTap = useCallback(
    (info: ViewportPointInfo) => {
      if (info.nx < 0 || info.nx > 1 || info.ny < 0 || info.ny > 1) return;
      const { state: next, outcome } = evaluateHiddenPicturesTap(
        stateRef.current,
        puzzle,
        info.nx,
        info.ny,
        info.contentCssWidth,
        info.contentCssHeight,
        Date.now(),
      );

      if (outcome.kind === 'already-found') {
        onPlayFoley('ui_click');
        setPulseObjId(outcome.obj.id);
        window.setTimeout(() => setPulseObjId(null), 500);
        persistState(next);
        return;
      }

      if (outcome.kind === 'cooldown') {
        setCooldownRemainingMs(outcome.remainingMs);
        return;
      }

      if (outcome.kind === 'found') {
        setWarningNotice(null);
        setCooldownRemainingMs(0);
        persistState(next);

        if (outcome.isNowSolved && !solvedFiredRef.current) {
          solvedFiredRef.current = true;
          setMilestoneNotice(null);
          onPlayFoley('success_chime');
          viewportRef.current?.resetZoom();
          onSolved({
            puzzleId: puzzle.id,
            elapsedMs: Date.now() - startedAtRef.current,
            hintsUsed: next.hintsUsed,
            summaryLine:
              getHiddenPicturesMilestoneLine(puzzle.id, 'allFound') ??
              `All ${puzzle.objects.length} hidden objects uncovered!`,
          });
        } else {
          onPlayFoley('pencil_stroke');
          onPlayFoley('reveal_pop', {
            pitchRate: Math.min(1.4, 0.98 + next.foundIds.length * 0.05),
          });
          const halfLine = getHiddenPicturesMilestoneLine(puzzle.id, 'halfway');
          if (halfLine && next.foundIds.length === Math.ceil(puzzle.objects.length / 2)) {
            window.setTimeout(() => {
              setMilestoneNotice(halfLine);
              window.setTimeout(() => {
                setMilestoneNotice((c) => (c === halfLine ? null : c));
              }, 2600);
            }, 2200);
          }
        }
        return;
      }

      persistState(next);
      spawnMissPuff(info.nx, info.ny);
      if (outcome.kind === 'miss-grace') {
        onPlayFoley('pencil_tap', { volume: 0.55 });
      } else if (outcome.kind === 'miss-warning') {
        onPlayFoley('error_thud', { volume: 0.7 });
        setWarningNotice('Look closely — avoid rapid tapping!');
        window.setTimeout(() => setWarningNotice(null), 1600);
      } else if (outcome.kind === 'miss-cooldown') {
        onPlayFoley('error_thud');
        setWarningNotice(null);
        setCooldownRemainingMs(outcome.cooldownMs);
      }
    },
    [onPlayFoley, onSolved, persistState, puzzle, spawnMissPuff],
  );

  const handleZoomChange = useCallback((zoomed: boolean, scale?: number) => {
    setIsZoomed(zoomed);
    if (typeof scale === 'number') setZoomScale(scale);
  }, []);

  const isTight = viewportMode === 'portrait-tight';
  const isLandscape = viewportMode === 'landscape';
  const isDesktop = viewportMode === 'desktop';
  const vbW = puzzle.imageWidth || 1024;
  const vbH = puzzle.imageHeight || 1024;
  const minDim = Math.min(vbW, vbH);
  const canZoomOut = zoomScale > 1.03;
  const canZoomIn = zoomScale < 3.45;
  const cooldownProgress =
    cooldownRemainingMs > 0
      ? Math.min(1, cooldownRemainingMs / HIDDEN_PICTURES_ANTI_MASH.cooldownDurationMs)
      : 0;

  return (
    <div
      style={{
        position: 'relative',
        display: 'flex',
        flexDirection: isLandscape ? 'row' : 'column',
        width: '100%',
        height: '100%',
        backgroundColor: PRINT_PALETTE.paper,
        overflow: 'hidden',
      }}
    >
      <style>{`
        @keyframes fb-hp-draw {
          from { stroke-dashoffset: 620; }
          to { stroke-dashoffset: 0; }
        }
        @keyframes fb-hp-puff {
          0% { transform: translate(-50%, -50%) scale(0.7); opacity: 0.9; }
          100% { transform: translate(-50%, -50%) scale(1.25); opacity: 0; }
        }
      `}</style>

      {/* Full-Bleed Edge-to-Edge Illustration Viewport (Zero heavy box choking artwork!) */}
      <div style={{ position: 'relative', flex: '1 1 0', minHeight: 0, minWidth: 0 }}>
        <InteractivePaperViewport
          ref={viewportRef}
          contentWidth={vbW}
          contentHeight={vbH}
          enableLoupe={true}
          loupeSourceRef={canvasRef}
          showZoomControls={false}
          onZoomChange={handleZoomChange}
          onTap={handleTap}
        >
          <div style={{ position: 'relative', width: '100%', height: '100%' }}>
            <canvas
              ref={canvasRef}
              style={{ width: '100%', height: '100%', display: 'block' }}
            />

            {!imageLoaded && !imageFailed && (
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
                Printing illustration plate…
              </div>
            )}

            {imageFailed && (
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontFamily: PRINT_TYPOGRAPHY.uiFamily,
                  fontSize: '14px',
                  color: PRINT_PALETTE.vermilion,
                }}
              >
                Illustration plate unavailable.
              </div>
            )}

            {/* Zero-Blotch Clamped Engraved Ink Rings (Press Green + Brass) */}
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
              {hintObj && (() => {
                const clamped = clampOverlayCircle(
                  hintObj.x,
                  hintObj.y,
                  Math.max(hintObj.radius * minDim * 1.65, minDim * 0.1),
                  vbW,
                  vbH,
                );
                return (
                  <circle
                    cx={clamped.cx}
                    cy={clamped.cy}
                    r={clamped.r}
                    fill="none"
                    stroke="#9B7426"
                    strokeWidth={Math.max(4, minDim * 0.006)}
                    strokeDasharray="14 9"
                  />
                );
              })()}

              {state.foundIds.map((id) => {
                const obj = puzzle.objects.find((o) => o.id === id);
                if (!obj) return null;
                const desiredOuter = Math.max(obj.radius * minDim, minDim * 0.048) * 1.12;
                const clamped = clampOverlayCircle(obj.x, obj.y, desiredOuter, vbW, vbH);
                const r = clamped.r / 1.12;
                const d = buildHiddenObjectRingPath(clamped.cx, clamped.cy, r, obj.id);
                const isPulsing = pulseObjId === obj.id;
                return (
                  <g key={obj.id}>
                    <circle
                      cx={clamped.cx}
                      cy={clamped.cy}
                      r={clamped.r}
                      fill="none"
                      stroke="#C9A045"
                      strokeOpacity={isPulsing ? 0.94 : 0.56}
                      strokeWidth={Math.max(2.5, minDim * 0.004)}
                      strokeDasharray="10 8"
                    />
                    <path
                      d={d}
                      fill="none"
                      stroke={PRINT_PALETTE.pressGreen}
                      strokeWidth={Math.max(5.5, minDim * 0.008)}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeDasharray="620"
                      style={{
                        animation: 'fb-hp-draw 420ms cubic-bezier(0.22, 1, 0.36, 1) forwards',
                      }}
                    />
                  </g>
                );
              })}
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
                  color: PRINT_PALETTE.graphite,
                  pointerEvents: 'none',
                  animation: 'fb-hp-puff 440ms ease-out forwards',
                }}
              >
                ×
              </div>
            ))}
          </div>
        </InteractivePaperViewport>

        {/* Non-blocking sepia anti-mashing cooldown indicator */}
        {cooldownRemainingMs > 0 && (
          <div
            aria-live="polite"
            style={{
              position: 'absolute',
              top: '8px',
              left: '50%',
              transform: 'translateX(-50%)',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '5px 12px',
              backgroundColor: PRINT_PALETTE.paperWarm,
              borderTopWidth: '1.5px',
              borderBottomWidth: '1.5px',
              borderLeftWidth: '0px',
              borderRightWidth: '0px',
              borderStyle: 'solid',
              borderTopColor: PRINT_PALETTE.ink,
              borderBottomColor: PRINT_PALETTE.ink,
              borderLeftColor: 'transparent',
              borderRightColor: 'transparent',
              fontFamily: PRINT_TYPOGRAPHY.uiFamily,
              fontSize: '12.5px',
              fontWeight: 700,
              color: PRINT_PALETTE.ink,
              pointerEvents: 'none',
              zIndex: 20,
            }}
          >
            <svg width="16" height="16" viewBox="0 0 20 20">
              <circle cx="10" cy="10" r="7.5" fill="none" stroke={PRINT_PALETTE.paperRule} strokeWidth="2.5" />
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

      {/* Engraved Open-Paper Checklist & Outside-Artwork Zoom Controls (0% artwork covered!) */}
      <div
        style={{
          flexShrink: 0,
          width: isLandscape ? '194px' : '100%',
          height: isLandscape ? '100%' : isDesktop ? '50px' : isTight ? '196px' : '238px',
          maxHeight: isLandscape ? '100%' : isDesktop ? '50px' : isTight ? '196px' : '238px',
          display: 'flex',
          flexDirection: 'column',
          borderTopWidth: isLandscape ? '0px' : '1.5px',
          borderLeftWidth: isLandscape ? '1.5px' : '0px',
          borderRightWidth: '0px',
          borderBottomWidth: '0px',
          borderStyle: 'solid',
          borderTopColor: '#C9A045',
          borderLeftColor: '#C9A045',
          borderRightColor: 'transparent',
          borderBottomColor: 'transparent',
          backgroundColor: PRINT_PALETTE.paperWarm,
        }}
      >
        <div
          style={{
            flexShrink: 0,
            minHeight: isTight ? '44px' : '46px',
            paddingTop: isTight ? '0px' : '2px',
            paddingBottom: isTight ? '0px' : '2px',
            paddingLeft: '8px',
            paddingRight: '8px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '6px',
            borderTopWidth: '0px',
            borderLeftWidth: '0px',
            borderRightWidth: '0px',
            borderBottomWidth: '1px',
            borderStyle: 'solid',
            borderTopColor: 'transparent',
            borderLeftColor: 'transparent',
            borderRightColor: 'transparent',
            borderBottomColor: PRINT_PALETTE.paperRule,
          }}
        >
          <span
            style={{
              fontFamily: PRINT_TYPOGRAPHY.uiFamily,
              fontSize: '12px',
              fontWeight: 700,
              color: '#5A3E10',
            }}
          >
            {found}/{total} Found
          </span>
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
              data-live-zoom={zoomScale.toFixed(1)}
              aria-label={isZoomed ? `Zoom ${zoomScale.toFixed(1)}x, tap to reset to 1x` : 'Zoom at 1.0x'}
              disabled={!isZoomed}
              onClick={() => {
                onPlayFoley('ui_click');
                viewportRef.current?.resetZoom();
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
                backgroundColor: isZoomed ? '#EFE4CE' : PRINT_PALETTE.paper,
                color: isZoomed ? '#5A3E10' : PRINT_PALETTE.graphite,
                opacity: isZoomed ? 1 : 0.65,
                fontSize: '12px',
                fontWeight: 800,
                fontVariantNumeric: 'tabular-nums',
                lineHeight: 1,
                cursor: isZoomed ? 'pointer' : 'default',
              }}
            >
              {zoomScale.toFixed(1)}×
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

        {!isDesktop && (
        <div
          role="list"
          aria-label="Hidden objects checklist"
          style={{
            flex: '1 1 0',
            minHeight: isLandscape ? 0 : '96px',
            overflowY: isLandscape ? 'auto' : puzzle.objects.length <= 12 ? 'hidden' : 'auto',
            paddingTop: isTight ? '2px' : '4px',
            paddingBottom: isTight ? '2px' : '4px',
            paddingLeft: isTight ? '6px' : '8px',
            paddingRight: isTight ? '6px' : '8px',
            boxSizing: 'border-box',
            display: 'grid',
            gridTemplateColumns: isLandscape ? '1fr' : 'repeat(3, minmax(0, 1fr))',
            gap: isTight ? '1px 4px' : '2px 8px',
          }}
        >
        {puzzle.objects.map((obj) => {
          const isFound = state.foundIds.includes(obj.id);
          const isFocused = state.focusedObjectId === obj.id;
          return (
            <button
              key={obj.id}
              type="button"
              role="listitem"
              onClick={() => {
                if (isFound) return;
                onPlayFoley('ui_click');
                persistState(focusHiddenObjectClue(stateRef.current, obj.id));
              }}
              style={{
                minHeight: isTight ? '34px' : '44px',
                padding: isTight ? '1px 3px' : '2px 4px',
                border: 'none',
                backgroundColor: isFocused ? '#E4EDF5' : 'transparent',
                color: isFound
                  ? PRINT_PALETTE.graphite
                  : isFocused
                    ? PRINT_PALETTE.cobalt
                    : PRINT_PALETTE.ink,
                fontFamily: PRINT_TYPOGRAPHY.uiFamily,
                fontSize: isTight ? '12px' : '12.5px',
                fontWeight: isFound ? 500 : 700,
                textAlign: 'left',
                textDecoration: isFound ? 'line-through' : 'none',
                opacity: isFound ? 0.62 : 1,
                display: 'flex',
                alignItems: 'center',
                gap: isTight ? '3px' : '5px',
                cursor: isFound ? 'default' : 'pointer',
              }}
            >
              <span
                aria-hidden="true"
                style={{
                  color: isFound ? PRINT_PALETTE.pressGreen : PRINT_PALETTE.ochre,
                  fontSize: '12px',
                  flexShrink: 0,
                }}
              >
                {isFound ? '✦' : '◇'}
              </span>
              <span style={{ overflowWrap: 'break-word', lineHeight: isTight ? 1.08 : 1.15 }}>{obj.name}</span>
            </button>
          );
        })}
        </div>
        )}
      </div>
    </div>
  );
};
