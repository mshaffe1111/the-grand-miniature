import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  PRINT_PALETTE,
  PRINT_TYPOGRAPHY,
  resolveAssetUrl,
  type PuzzlePageProps,
  type WhatsWrongData,
  type WhatsWrongTarget,
} from '../../contracts';
import {
  InteractivePaperViewport,
  type InteractivePaperViewportHandle,
  type ViewportPointInfo,
} from '../shared/InteractivePaperViewport';
import { getPianoGagPunchline } from '../shared/livingWorldWit';
import {
  buildHandDrawnCirclePath,
  clampOverlayCircle,
  computeWhatsWrongProgress,
  evaluateWhatsWrongTap,
  hydrateWhatsWrongState,
  isWhatsWrongSolved,
  requestWhatsWrongHint,
  resetWhatsWrong,
  WHATS_WRONG_ANTI_MASH,
  type WhatsWrongState,
} from './engine';

interface MissPuff {
  id: number;
  nx: number;
  ny: number;
}

export const WhatsWrongView: React.FC<PuzzlePageProps<WhatsWrongData, WhatsWrongState>> = ({
  puzzle,
  savedState,
  solved: externalSolved,
  viewportMode,
  onStateChange,
  onKeyboardSpecChange,
  onCapabilitiesChange,
  onContextStripChange,
  onPlayFoley,
  onSolved,
  registerHandle,
}) => {
  const [state, setState] = useState<WhatsWrongState>(() =>
    hydrateWhatsWrongState(puzzle, savedState),
  );
  const [isZoomed, setIsZoomed] = useState(false);
  const [zoomScale, setZoomScale] = useState(1);
  const [imageLoaded, setImageLoaded] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const [missPuffs, setMissPuffs] = useState<MissPuff[]>([]);
  const [pulseTargetId, setPulseTargetId] = useState<string | null>(null);
  const [cooldownRemainingMs, setCooldownRemainingMs] = useState(0);
  const [warningNotice, setWarningNotice] = useState<string | null>(null);
  const [shellSyncTick, setShellSyncTick] = useState(0);

  const stateRef = useRef(state);
  stateRef.current = state;
  const viewportRef = useRef<InteractivePaperViewportHandle | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const solvedFiredRef = useRef(isWhatsWrongSolved(state, puzzle));
  const startedAtRef = useRef(Date.now());
  const prevSavedStateRef = useRef<WhatsWrongState | null | undefined>(savedState);
  const puffIdRef = useRef(1);

  useEffect(() => {
    const id = window.setTimeout(() => setShellSyncTick((t) => t + 1), 0);
    return () => window.clearTimeout(id);
  }, [puzzle.id]);

  useEffect(() => {
    const next = hydrateWhatsWrongState(puzzle, savedState);
    setState(next);
    stateRef.current = next;
    solvedFiredRef.current = isWhatsWrongSolved(next, puzzle);
    setMissPuffs([]);
    setPulseTargetId(null);
    setCooldownRemainingMs(0);
    setWarningNotice(null);
    startedAtRef.current = Date.now();
    prevSavedStateRef.current = savedState;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [puzzle.id]);

  // Guard against external Shell Clear Page / Play Again deleting savedState directly ([P0-BLOCKER-P02-HINTLOCK])
  useEffect(() => {
    const prevSaved = prevSavedStateRef.current;
    prevSavedStateRef.current = savedState;
    if (!externalSolved && !isWhatsWrongSolved(stateRef.current, puzzle)) {
      solvedFiredRef.current = false;
    }
    if (
      prevSaved != null &&
      savedState == null &&
      (stateRef.current.foundIds.length > 0 || solvedFiredRef.current)
    ) {
      solvedFiredRef.current = false;
      setMissPuffs([]);
      setPulseTargetId(null);
      setCooldownRemainingMs(0);
      setWarningNotice(null);
      startedAtRef.current = Date.now();
      viewportRef.current?.resetZoom();
      const fresh = resetWhatsWrong();
      stateRef.current = fresh;
      setState(fresh);
      onCapabilitiesChange({
        canUndo: false,
        canRedo: false,
        canHint: true,
        isZoomed: false,
      });
      setShellSyncTick((t) => t + 1);
    }
  }, [externalSolved, onCapabilitiesChange, puzzle, savedState]);

  // Draw illustration onto high-DPI canvas so Finger-Offset Magnifying Loupe samples live pixels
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
    img.onerror = () => {
      setImageFailed(true);
    };
    img.src = resolveAssetUrl(puzzle.imageUrl);
  }, [puzzle.imageHeight, puzzle.imageUrl, puzzle.imageWidth]);

  // Smooth countdown ticker during 1.8s sepia anti-mash cooldown
  useEffect(() => {
    if (cooldownRemainingMs <= 0) return;
    const timer = window.setInterval(() => {
      const rem = Math.max(0, stateRef.current.cooldownUntilMs - Date.now());
      setCooldownRemainingMs(rem);
      if (rem <= 0) {
        window.clearInterval(timer);
      }
    }, 60);
    return () => window.clearInterval(timer);
  }, [cooldownRemainingMs > 0]);

  const isSolvedNow = isWhatsWrongSolved(state, puzzle);
  const { found, total } = computeWhatsWrongProgress(state, puzzle);

  const lastFoundTarget: WhatsWrongTarget | null = useMemo(
    () => puzzle.targets.find((t) => t.id === state.lastFoundId) ?? null,
    [puzzle.targets, state.lastFoundId],
  );

  // Shell keyboard is not needed for illustration spotting
  useEffect(() => {
    onKeyboardSpecChange({ kind: 'none' });
  }, [onKeyboardSpecChange, shellSyncTick]);

  // Publish capabilities
  useEffect(() => {
    onCapabilitiesChange({
      canUndo: false,
      canRedo: false,
      canHint: !isSolvedNow && found < total,
      isZoomed,
    });
  }, [found, isSolvedNow, isZoomed, onCapabilitiesChange, shellSyncTick, total]);

  // Publish Shell contextStrip (EXT-06: device-accurate copy, rock-solid on wheel-zoom & cached revisits!)
  useEffect(() => {
    const counter = `${found} / ${total} Found`;
    if (cooldownRemainingMs > 0) {
      onContextStripChange({
        label: 'PAUSE',
        text: 'Take a closer look — zoom in to inspect the details.',
        counter,
      });
      return;
    }
    if (warningNotice) {
      onContextStripChange({
        label: 'EASY!',
        text: warningNotice,
        counter,
      });
      return;
    }
    if (lastFoundTarget) {
      onContextStripChange({
        label: lastFoundTarget.label.toUpperCase(),
        text: getPianoGagPunchline(lastFoundTarget.id, lastFoundTarget.caption),
        counter,
      });
      return;
    }
    const cleanPrompt = puzzle.prompt.replace(/pinch to zoom/gi, 'Zoom').trim();
    const defaultPrompt =
      cleanPrompt.length <= 54 && !/pinch/i.test(cleanPrompt)
        ? cleanPrompt
        : `Zoom & tap all ${total} absurdities.`;
    onContextStripChange({
      label: 'SPOT IT',
      text: defaultPrompt,
      counter,
    });
  }, [
    cooldownRemainingMs,
    found,
    isZoomed,
    lastFoundTarget,
    onContextStripChange,
    puzzle.prompt,
    shellSyncTick,
    total,
    warningNotice,
  ]);

  const commitState = useCallback(
    (next: WhatsWrongState) => {
      stateRef.current = next;
      setState(next);
      const { percent } = computeWhatsWrongProgress(next, puzzle);
      onStateChange(next, percent);
    },
    [onStateChange, puzzle],
  );

  // Register imperative Shell handle
  useEffect(() => {
    registerHandle({
      requestHint() {
        if (isWhatsWrongSolved(stateRef.current, puzzle)) return;
        const { state: next, target } = requestWhatsWrongHint(stateRef.current, puzzle);
        if (target) {
          onPlayFoley('hint_rustle');
          commitState(next);
          const curScale = viewportRef.current?.getCurrentScale() ?? 1;
          const minHintScale = viewportMode === 'portrait-tight' ? 2.1 : 1.8;
          viewportRef.current?.focusNormalizedPoint(target.x, target.y, Math.max(curScale, minHintScale));
        }
      },
      undo() {
        // Spotting finds does not undo
      },
      redo() {
        // Spotting finds does not redo
      },
      reset() {
        solvedFiredRef.current = false;
        setMissPuffs([]);
        setPulseTargetId(null);
        setCooldownRemainingMs(0);
        setWarningNotice(null);
        startedAtRef.current = Date.now();
        viewportRef.current?.resetZoom();
        onPlayFoley('page_flip');
        const fresh = resetWhatsWrong();
        commitState(fresh);
        onCapabilitiesChange({
          canUndo: false,
          canRedo: false,
          canHint: true,
          isZoomed: false,
        });
        setShellSyncTick((t) => t + 1);
      },
      zoomReset() {
        viewportRef.current?.resetZoom();
      },
    });
    return () => registerHandle(null);
  }, [commitState, onCapabilitiesChange, onPlayFoley, puzzle, registerHandle, shellSyncTick, viewportMode]);

  const spawnMissPuff = useCallback((nx: number, ny: number) => {
    const id = puffIdRef.current++;
    setMissPuffs((prev) => [...prev.slice(-4), { id, nx, ny }]);
    window.setTimeout(() => {
      setMissPuffs((prev) => prev.filter((p) => p.id !== id));
    }, 460);
  }, []);

  const handleTap = useCallback(
    (info: ViewportPointInfo) => {
      if (info.nx < 0 || info.nx > 1 || info.ny < 0 || info.ny > 1) return;
      const now = Date.now();
      const { state: next, outcome } = evaluateWhatsWrongTap(
        stateRef.current,
        puzzle,
        info.nx,
        info.ny,
        info.contentCssWidth,
        info.contentCssHeight,
        now,
      );

      if (outcome.kind === 'already-found') {
        onPlayFoley('ui_click');
        setPulseTargetId(outcome.target.id);
        window.setTimeout(() => setPulseTargetId(null), 500);
        commitState(next);
        return;
      }

      if (outcome.kind === 'cooldown') {
        onPlayFoley('error_thud', { volume: 0.45 });
        setCooldownRemainingMs(outcome.remainingMs);
        return;
      }

      if (outcome.kind === 'found') {
        setWarningNotice(null);
        setCooldownRemainingMs(0);
        commitState(next);

        if (outcome.isNowSolved && !solvedFiredRef.current) {
          solvedFiredRef.current = true;
          onPlayFoley('success_chime');
          // Smoothly zoom out to 1.0x so all red-pencil circles beam together across the scene
          viewportRef.current?.resetZoom();
          onSolved({
            puzzleId: puzzle.id,
            elapsedMs: Date.now() - startedAtRef.current,
            hintsUsed: next.hintsUsed,
            summaryLine: `All ${puzzle.targets.length} absurdities spotted!`,
          });
        } else {
          onPlayFoley('pencil_stroke');
          onPlayFoley('reveal_pop', {
            pitchRate: Math.min(1.4, 0.98 + next.foundIds.length * 0.05),
          });
        }
        return;
      }

      // Miss outcomes
      commitState(next);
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
    [commitState, onPlayFoley, onSolved, puzzle, spawnMissPuff],
  );

  const hintTarget = useMemo(
    () => puzzle.targets.find((t) => t.id === state.activeHintTargetId) ?? null,
    [puzzle.targets, state.activeHintTargetId],
  );

  const handleZoomChange = useCallback((zoomed: boolean, scale?: number) => {
    setIsZoomed(zoomed);
    if (typeof scale === 'number') {
      setZoomScale(scale);
    }
  }, []);

  const vbW = puzzle.imageWidth || 1024;
  const vbH = puzzle.imageHeight || 1024;
  const minDim = Math.min(vbW, vbH);
  const isLandscape = viewportMode === 'landscape';
  const canZoomOut = zoomScale > 1.03;
  const canZoomIn = zoomScale < 3.45;
  const liveZoomLabel = `${zoomScale.toFixed(1)}×`;
  const cooldownProgress =
    cooldownRemainingMs > 0
      ? Math.min(1, cooldownRemainingMs / WHATS_WRONG_ANTI_MASH.cooldownDurationMs)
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
        @keyframes fb-ww-draw {
          from { stroke-dashoffset: 620; }
          to { stroke-dashoffset: 0; }
        }
        @keyframes fb-ww-pulse {
          0%, 100% { transform: scale(0.94); opacity: 0.85; }
          50% { transform: scale(1.08); opacity: 0.35; }
        }
        @keyframes fb-ww-puff {
          0% { transform: translate(-50%, -50%) scale(0.7); opacity: 0.9; }
          100% { transform: translate(-50%, -50%) scale(1.25); opacity: 0; }
        }
      `}</style>

      {/* Full-Bleed Unobstructed Illustration Stage (0% covered by floating zoom controls!) */}
      <div style={{ position: 'relative', flex: '1 1 0', minHeight: 0, minWidth: 0, width: '100%' }}>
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
        <div
          style={{
            position: 'relative',
            width: '100%',
            height: '100%',
            backgroundColor: PRINT_PALETTE.paper,
          }}
        >
          <canvas
            ref={canvasRef}
            style={{
              width: '100%',
              height: '100%',
              display: 'block',
            }}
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
                padding: '16px',
                textAlign: 'center',
                fontFamily: PRINT_TYPOGRAPHY.uiFamily,
                fontSize: '14px',
                color: PRINT_PALETTE.vermilion,
              }}
            >
              Illustration plate unavailable.
            </div>
          )}

          {/* Vector Overlay: Clamped [0.02..0.98] vermilion circles + Hint spotlight ring (EXT-06) */}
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
            {/* Crisp zero-blotch engraved brass spotlight ring for active Hint */}
            {hintTarget && (() => {
              const clamped = clampOverlayCircle(
                hintTarget.x,
                hintTarget.y,
                Math.max(hintTarget.radius * minDim * 1.65, minDim * 0.1),
                vbW,
                vbH,
              );
              return (
                <g
                  style={{
                    transformOrigin: `${clamped.cx}px ${clamped.cy}px`,
                    animation: 'fb-ww-pulse 1.5s ease-in-out infinite',
                  }}
                >
                  <circle
                    cx={clamped.cx}
                    cy={clamped.cy}
                    r={clamped.r}
                    fill="none"
                    stroke="#9B7426"
                    strokeWidth={Math.max(4.5, minDim * 0.0065)}
                    strokeDasharray="16 10"
                  />
                </g>
              );
            })()}

            {/* Found Absurdities: Clamped zero-blotch hand-drawn vermilion ink loop + fine brass double-ring */}
            {state.foundIds.map((id) => {
              const target = puzzle.targets.find((t) => t.id === id);
              if (!target) return null;
              const desiredOuter = Math.max(target.radius * minDim, minDim * 0.048) * 1.12;
              const clamped = clampOverlayCircle(target.x, target.y, desiredOuter, vbW, vbH);
              const r = clamped.r / 1.12;
              const d = buildHandDrawnCirclePath(clamped.cx, clamped.cy, r, target.id);
              const isPulsing = pulseTargetId === target.id;
              return (
                <g key={target.id}>
                  <circle
                    cx={clamped.cx}
                    cy={clamped.cy}
                    r={clamped.r}
                    fill="none"
                    stroke="#C9A045"
                    strokeOpacity={isPulsing ? 0.94 : 0.56}
                    strokeWidth={Math.max(2.5, minDim * 0.0038)}
                    strokeDasharray="10 8"
                  />
                  <path
                    d={d}
                    fill="none"
                    stroke={PRINT_PALETTE.vermilion}
                    strokeWidth={Math.max(5.5, minDim * 0.008)}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeDasharray="620"
                    style={{
                      animation: 'fb-ww-draw 420ms cubic-bezier(0.22, 1, 0.36, 1) forwards',
                    }}
                  />
                </g>
              );
            })}
          </svg>

          {/* [P1-MAJOR-P02-HINTOFFSET]: Crisp transient crimson × + expanding ripple ring on wrong-spot mis-taps */}
          {missPuffs.map((p) => (
            <div
              key={p.id}
              data-miss-ripple="true"
              aria-hidden="true"
              style={{
                position: 'absolute',
                left: `${p.nx * 100}%`,
                top: `${p.ny * 100}%`,
                width: '32px',
                height: '32px',
                borderRadius: '50%',
                borderWidth: '2px',
                borderStyle: 'solid',
                borderColor: PRINT_PALETTE.vermilion,
                backgroundColor: 'rgba(250, 246, 236, 0.72)',
                boxShadow: '0 0 0 2px rgba(194, 59, 43, 0.28)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontFamily: PRINT_TYPOGRAPHY.uiFamily,
                fontSize: '18px',
                fontWeight: 900,
                lineHeight: 1,
                color: PRINT_PALETTE.vermilion,
                pointerEvents: 'none',
                animation: 'fb-ww-puff 520ms ease-out forwards',
                zIndex: 8,
              }}
            >
              ×
            </div>
          ))}
        </div>
        </InteractivePaperViewport>

        {/* Inline 3rd-miss gentle warning notice visible directly on the artwork stage */}
        {warningNotice && cooldownRemainingMs <= 0 && (
          <div
            role="status"
            aria-live="polite"
            style={{
              position: 'absolute',
              top: '10px',
              left: '50%',
              transform: 'translateX(-50%)',
              paddingTop: '5px',
              paddingBottom: '5px',
              paddingLeft: '12px',
              paddingRight: '12px',
              backgroundColor: 'rgba(247, 243, 233, 0.96)',
              borderTopWidth: '1.5px',
              borderBottomWidth: '2px',
              borderLeftWidth: '0px',
              borderRightWidth: '0px',
              borderStyle: 'solid',
              borderTopColor: '#9B7426',
              borderBottomColor: PRINT_PALETTE.vermilion,
              borderLeftColor: 'transparent',
              borderRightColor: 'transparent',
              fontFamily: PRINT_TYPOGRAPHY.uiFamily,
              fontSize: '12.5px',
              fontWeight: 700,
              color: PRINT_PALETTE.ink,
              whiteSpace: 'nowrap',
              pointerEvents: 'none',
              zIndex: 20,
            }}
          >
            {warningNotice}
          </div>
        )}

        {/* Non-blocking sepia anti-mashing cooldown notice (pan & zoom remain 100% responsive!) */}
        {cooldownRemainingMs > 0 && (
          <div
            role="status"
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
              paddingLeft: '14px',
              paddingRight: '14px',
              backgroundColor: '#EFE4CE',
              borderWidth: '1.5px',
              borderStyle: 'solid',
              borderColor: '#735318',
              boxShadow: '0 4px 14px rgba(28, 27, 25, 0.2)',
              fontFamily: PRINT_TYPOGRAPHY.uiFamily,
              fontSize: '13px',
              fontWeight: 700,
              color: PRINT_PALETTE.ink,
              whiteSpace: 'nowrap',
              pointerEvents: 'none',
              zIndex: 22,
            }}
          >
            <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true">
              <circle
                cx="10"
                cy="10"
                r="7.5"
                fill="none"
                stroke={PRINT_PALETTE.paperRule}
                strokeWidth="2.5"
              />
              <circle
                cx="10"
                cy="10"
                r="7.5"
                fill="none"
                stroke="#9B7426"
                strokeWidth="2.5"
                strokeDasharray={2 * Math.PI * 7.5}
                strokeDashoffset={(1 - cooldownProgress) * 2 * Math.PI * 7.5}
                transform="rotate(-90 10 10)"
              />
            </svg>
            <span>
              Hold on — look closely… ({(cooldownRemainingMs / 1000).toFixed(1)}s)
            </span>
          </div>
        )}
      </div>

      {/* P0-BLOCKER-P02-01: Single Live Editorial Tally & Zoom Bar (Bottom on Portrait/PC, Right Margin on Landscape!) */}
      <div
        style={{
          flexShrink: 0,
          width: isLandscape ? '158px' : '100%',
          minHeight: isLandscape ? undefined : '48px',
          paddingTop: isLandscape ? '10px' : '3px',
          paddingBottom: isLandscape ? '10px' : '3px',
          paddingLeft: isLandscape ? '6px' : total >= 9 ? '8px' : '10px',
          paddingRight: isLandscape ? '6px' : total >= 9 ? '6px' : '8px',
          boxSizing: 'border-box',
          display: 'flex',
          flexDirection: isLandscape ? 'column' : 'row',
          alignItems: 'center',
          justifyContent: isLandscape ? 'center' : 'space-between',
          gap: isLandscape ? '12px' : total >= 9 ? '6px' : '8px',
          backgroundColor: PRINT_PALETTE.paperWarm,
          borderTopWidth: isLandscape ? '0px' : '1.5px',
          borderBottomWidth: '0px',
          borderLeftWidth: isLandscape ? '1.5px' : '0px',
          borderRightWidth: '0px',
          borderStyle: 'solid',
          borderTopColor: '#C9A045',
          borderBottomColor: 'transparent',
          borderLeftColor: '#C9A045',
          borderRightColor: 'transparent',
        }}
      >
        {isLandscape && (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '3px',
              textAlign: 'center',
              width: '100%',
            }}
          >
            <div
              style={{
                fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                fontSize: '12.5px',
                fontWeight: 800,
                letterSpacing: '0.06em',
                color: '#5A3E10',
                textTransform: 'uppercase',
              }}
            >
              SPOT IT · {found}/{total}
            </div>
            {lastFoundTarget && (
              <div
                style={{
                  fontSize: '12px',
                  fontWeight: 600,
                  lineHeight: 1.2,
                  color: PRINT_PALETTE.ink,
                }}
              >
                {lastFoundTarget.label}
              </div>
            )}
          </div>
        )}

        <div
          aria-label={`${found} of ${total} absurdities found`}
          data-pip-count={total}
          style={{
            display: isLandscape ? 'grid' : 'flex',
            gridTemplateColumns: isLandscape ? 'repeat(5, auto)' : undefined,
            alignItems: 'center',
            justifyContent: 'center',
            flexWrap: 'nowrap',
            minWidth: 0,
            gap: isLandscape ? '8px' : total >= 9 ? '4px' : '6px',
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
                  fontSize: total >= 9 && !isLandscape ? '12.5px' : '14px',
                  lineHeight: 1,
                  fontWeight: 700,
                  color: isFound
                    ? idx % 2 === 0
                      ? PRINT_PALETTE.vermilion
                      : '#9B7426'
                    : '#B8AD98',
                  transform: isLatest ? 'scale(1.25)' : 'scale(1)',
                  transition: 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1), color 220ms ease',
                }}
              >
                {isFound ? '✦' : '◇'}
              </span>
            );
          })}
        </div>

        <div
          role="group"
          aria-label="Zoom controls"
          style={{ display: 'flex', alignItems: 'center', gap: '2px', flexShrink: 0 }}
        >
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
            aria-label={isZoomed ? `Zoom ${liveZoomLabel}, tap to reset to 1x` : 'Zoom at 1.0x'}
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
  );
};
