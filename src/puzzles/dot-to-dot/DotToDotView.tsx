import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  PRINT_PALETTE,
  PRINT_TYPOGRAPHY,
  VIEWPORT_BUDGETS,
  resolveAssetUrl,
  type DotToDotData,
  type PuzzlePageProps,
} from '../../contracts';
import { ColoringView } from '../coloring/ColoringView';
import { clearKeepsakeArtworkFromLocalStorage } from '../coloring/AdultColoringCanvas';
import { isColoringSolved, type ColoringState } from '../coloring/engine';
import { getDotToDotStudioWit } from '../shared/livingWorldWit';
import { stripTransientUndoForSave } from '../shared/saveHygiene';
import {
  InteractivePaperViewport,
  type InteractivePaperViewportHandle,
  type ViewportPointInfo,
} from '../shared/InteractivePaperViewport';
import {
  computeDotToDotProgressPercent,
  connectNextDot,
  enterColoringPhase,
  enterDotsPhase,
  findWrongTouchedDot,
  getActiveAnchorDot,
  getDotSegment,
  getNextTargetDot,
  getTotalDotSegments,
  hydrateDotToDotState,
  isNearDot,
  isSnappingToTargetDot,
  redoDotToDot,
  resetDotToDot,
  resetDotToDotColoringOnly,
  undoDotToDot,
  updateEmbeddedColoringState,
  type DotToDotState,
} from './engine';

interface DotSparkleBurst {
  nx: number;
  ny: number;
  startMs: number;
}

const SPARKLE_COLORS = ['#1D4E89', '#1A6B6A', '#C9A045', '#B8293D', '#9B7426', '#266541'];

/** Grand Miniature collector jewel-ink progression: Sapphire -> Verdigris Teal -> Burnished Antique Brass */
function interpolateDotStrokeHex(progress01: number): string {
  const t = Math.max(0, Math.min(1, progress01));
  const lerp = (a: number, b: number, u: number) => Math.round(a + (b - a) * u);
  let r: number;
  let g: number;
  let b: number;
  if (t < 0.5) {
    const u = t * 2;
    // Sapphire (#1D4E89) -> Verdigris Teal (#1A6B6A)
    r = lerp(0x1d, 0x1a, u);
    g = lerp(0x4e, 0x6b, u);
    b = lerp(0x89, 0x6a, u);
  } else {
    const u = (t - 0.5) * 2;
    // Verdigris Teal (#1A6B6A) -> Burnished Antique Brass (#9B7426)
    r = lerp(0x1a, 0x9b, u);
    g = lerp(0x6b, 0x74, u);
    b = lerp(0x6a, 0x26, u);
  }
  return `rgb(${r}, ${g}, ${b})`;
}

export const DotToDotView: React.FC<PuzzlePageProps<DotToDotData, DotToDotState>> = ({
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
}) => {
  const [state, setState] = useState<DotToDotState>(() =>
    hydrateDotToDotState(puzzle, savedState),
  );
  const [isZoomed, setIsZoomed] = useState(false);
  const [zoomScale, setZoomScale] = useState(1);
  const [confirmStartOver, setConfirmStartOver] = useState(false);
  const [dragTip, setDragTip] = useState<{ nx: number; ny: number } | null>(null);
  const [wrongDotNumber, setWrongDotNumber] = useState<number | null>(null);
  const [hintActive, setHintActive] = useState(false);
  const [inkRevealAlpha, setInkRevealAlpha] = useState<number>(() =>
    hydrateDotToDotState(puzzle, savedState).dotsCompleted ? 1 : 0,
  );
  const [shellSyncTick, setShellSyncTick] = useState(0);

  const stateRef = useRef(state);
  stateRef.current = state;
  const viewportRef = useRef<InteractivePaperViewportHandle | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const underlayImgRef = useRef<HTMLImageElement | null>(null);
  const completedInkImgRef = useRef<HTMLImageElement | null>(null);
  const prevDragPtRef = useRef<{ nx: number; ny: number } | null>(null);
  const solvedFiredRef = useRef(
    externalSolved ||
      Boolean(
        hydrateDotToDotState(puzzle, savedState).coloringState &&
          isColoringSolved(hydrateDotToDotState(puzzle, savedState).coloringState!, puzzle.coloringPlate),
      ),
  );
  const startedAtRef = useRef(Date.now());
  const prevSavedStateRef = useRef<DotToDotState | null | undefined>(savedState);
  const [imagesTick, setImagesTick] = useState(0);
  const sparklesRef = useRef<DotSparkleBurst[]>([]);
  const [sparkleTick, setSparkleTick] = useState(0);

  useEffect(() => {
    const id = window.setTimeout(() => setShellSyncTick((t) => t + 1), 0);
    return () => window.clearTimeout(id);
  }, [puzzle.id, state.phase]);

  // Re-hydrate on puzzle change
  useEffect(() => {
    const next = hydrateDotToDotState(puzzle, savedState);
    setState(next);
    stateRef.current = next;
    setDragTip(null);
    setWrongDotNumber(null);
    setHintActive(false);
    setInkRevealAlpha(next.dotsCompleted ? 1 : 0);
    solvedFiredRef.current =
      externalSolved ||
      Boolean(next.coloringState && isColoringSolved(next.coloringState, puzzle.coloringPlate));
    startedAtRef.current = Date.now();
    prevSavedStateRef.current = savedState;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [puzzle.id]);

  // Load optional underlay & final interior completedInkUrl
  useEffect(() => {
    let cancelled = false;
    underlayImgRef.current = null;
    completedInkImgRef.current = null;

    if (puzzle.underlayUrl) {
      const u = new Image();
      u.crossOrigin = 'anonymous';
      u.onload = () => {
        if (!cancelled) {
          underlayImgRef.current = u;
          setImagesTick((t) => t + 1);
        }
      };
      u.src = resolveAssetUrl(puzzle.underlayUrl);
    }

    if (puzzle.completedInkUrl) {
      const c = new Image();
      c.crossOrigin = 'anonymous';
      c.onload = () => {
        if (!cancelled) {
          completedInkImgRef.current = c;
          setImagesTick((t) => t + 1);
        }
      };
      c.src = resolveAssetUrl(puzzle.completedInkUrl);
    }

    return () => {
      cancelled = true;
    };
  }, [puzzle.completedInkUrl, puzzle.underlayUrl]);

  // Smooth interior ink linework reveal animation on final dot completion
  useEffect(() => {
    if (!state.dotsCompleted) {
      setInkRevealAlpha(0);
      return;
    }
    if (inkRevealAlpha >= 1) return;
    let raf = 0;
    const t0 = performance.now();
    const step = (now: number) => {
      const p = Math.min(1, (now - t0) / 480);
      setInkRevealAlpha(p);
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [inkRevealAlpha, state.dotsCompleted]);

  const commitState = useCallback(
    (next: DotToDotState) => {
      stateRef.current = next;
      setState(next);
      onStateChange(
        stripTransientUndoForSave(next),
        computeDotToDotProgressPercent(next, puzzle),
      );
    },
    [onStateChange, puzzle],
  );

  const handleEnterColoring = useCallback(() => {
    onPlayFoley('page_flip');
    setDragTip(null);
    setHintActive(false);
    commitState(enterColoringPhase(stateRef.current, puzzle));
  }, [commitState, onPlayFoley, puzzle]);

  const handleBackToDots = useCallback(() => {
    onPlayFoley('page_flip');
    commitState(enterDotsPhase(stateRef.current));
  }, [commitState, onPlayFoley]);

  // Page 3 Two-Option Reset #2 (Full Reset): clears BOTH Stage 2 Coloring AND Stage 1 Dots back to Dot 1 (0%)!
  const handleFullReset = useCallback(
    (emitPersist = true) => {
      solvedFiredRef.current = false;
      setConfirmStartOver(false);
      setDragTip(null);
      setWrongDotNumber(null);
      setHintActive(false);
      setInkRevealAlpha(0);
      sparklesRef.current = [];
      startedAtRef.current = Date.now();
      viewportRef.current?.resetZoom();
      clearKeepsakeArtworkFromLocalStorage(puzzle.id, puzzle.coloringPlate.id);
      const fresh = resetDotToDot();
      stateRef.current = fresh;
      setState(fresh);
      if (emitPersist) {
        onPlayFoley('page_flip');
        onStateChange(fresh, 0);
      }
      setShellSyncTick((t) => t + 1);
    },
    [onPlayFoley, onStateChange, puzzle.coloringPlate.id, puzzle.id],
  );

  // Page 3 Two-Option Reset #1 (Coloring Only): wipes Stage 2 fills/paint back to clean ink at 50% (keeps all dots!)
  const handleResetColoringOnly = useCallback(() => {
    solvedFiredRef.current = false;
    setConfirmStartOver(false);
    clearKeepsakeArtworkFromLocalStorage(puzzle.id, puzzle.coloringPlate.id);
    onPlayFoley('page_flip');
    commitState(resetDotToDotColoringOnly(stateRef.current, puzzle));
  }, [commitState, onPlayFoley, puzzle]);

  const handleFullResetFromColoring = useCallback(() => {
    handleFullReset(true);
  }, [handleFullReset]);

  // Guard against external Shell Clear Page deleting savedState directly (works in BOTH Stage 1 & Stage 2!)
  useEffect(() => {
    const prevSaved = prevSavedStateRef.current;
    prevSavedStateRef.current = savedState;
    const hasProgress =
      stateRef.current.connectedCount > 0 ||
      stateRef.current.phase === 'coloring' ||
      Boolean(
        stateRef.current.coloringState &&
          (Object.keys(stateRef.current.coloringState.filledRegions).length > 0 ||
            Boolean(stateRef.current.coloringState.freePaintDataUrl) ||
            (stateRef.current.coloringState.freeCoveragePercent ?? 0) > 0),
      );
    if (prevSaved != null && savedState == null && !externalSolved && hasProgress) {
      handleFullReset(false);
    }
  }, [externalSolved, handleFullReset, savedState]);

  const handleZoomChange = useCallback((zoomed: boolean, scale?: number) => {
    setIsZoomed(zoomed);
    if (typeof scale === 'number') {
      setZoomScale(scale);
    }
  }, []);

  const handleColoringStateChange = useCallback(
    (nextColoring: ColoringState) => {
      if (!isColoringSolved(nextColoring, puzzle.coloringPlate)) {
        solvedFiredRef.current = false;
      }
      commitState(updateEmbeddedColoringState(stateRef.current, nextColoring));
    },
    [commitState, puzzle.coloringPlate],
  );

  const handleColoringSolved = useCallback(
    (coloringSolved: { elapsedMs: number; hintsUsed: number; summaryLine: string }) => {
      const total = getTotalDotSegments(puzzle);
      const completedBoth: DotToDotState = {
        ...stateRef.current,
        connectedCount: Math.max(stateRef.current.connectedCount, total),
        dotsCompleted: true,
      };
      stateRef.current = completedBoth;
      setState(completedBoth);
      onStateChange(stripTransientUndoForSave(completedBoth), 100);

      if (!solvedFiredRef.current) {
        solvedFiredRef.current = true;
        onSolved({
          puzzleId: puzzle.id,
          elapsedMs: Date.now() - startedAtRef.current,
          hintsUsed: completedBoth.hintsUsed + coloringSolved.hintsUsed,
          summaryLine:
            getDotToDotStudioWit(puzzle.id, 'framed') ??
            `${puzzle.revealTitle} — drawn & colored!`,
        });
      }
    },
    [onSolved, onStateChange, puzzle],
  );

  const totalSegments = getTotalDotSegments(puzzle);
  const inColoring = state.phase === 'coloring';

  // Publish Shell specs ONLY when in 'dots' phase (ColoringView owns them while in 'coloring' phase!)
  useEffect(() => {
    if (inColoring) return;
    onKeyboardSpecChange({ kind: 'none' });
  }, [inColoring, onKeyboardSpecChange, shellSyncTick]);

  useEffect(() => {
    if (inColoring) return;
    onCapabilitiesChange({
      canUndo: state.undoStack.length > 0,
      canRedo: state.redoStack.length > 0,
      canHint: !state.dotsCompleted,
      isZoomed,
      hasAlternateMode: true,
      alternateModeLabel: state.dotsCompleted ? 'Color Drawing' : 'Color Now',
    });
  }, [
    inColoring,
    isZoomed,
    onCapabilitiesChange,
    shellSyncTick,
    state.dotsCompleted,
    state.redoStack.length,
    state.undoStack.length,
  ]);

  // Crisp 1-line contextStrip (zero 22px height shift across rapid taps/zoom!)
  useEffect(() => {
    if (inColoring) return;
    const targetDot = getNextTargetDot(state, puzzle);
    if (state.dotsCompleted) {
      onContextStripChange({
        label: 'STAGE 1/2',
        text:
          getDotToDotStudioWit(puzzle.id, 'dotsConnected') ??
          'Ready to Color — bring it to life!',
        counter: '50%',
      });
    } else {
      const stage1Pct = Math.round((state.connectedCount / Math.max(1, totalSegments)) * 50);
      onContextStripChange({
        label: targetDot ? `NEXT: ${targetDot.number}` : 'DOTS',
        text: `Connect sequentially to dot #${targetDot?.number ?? 1}.`,
        counter: `${stage1Pct}%`,
      });
    }
  }, [inColoring, onContextStripChange, puzzle, shellSyncTick, state, totalSegments]);

  // Register imperative Shell handle in 'dots' phase
  useEffect(() => {
    if (inColoring) return;
    registerHandle({
      requestHint() {
        const target = getNextTargetDot(stateRef.current, puzzle);
        const anchor = getActiveAnchorDot(stateRef.current, puzzle);
        if (!target || !anchor) return;
        onPlayFoley('hint_rustle');
        setHintActive(true);
        const midX = (anchor.x + target.x) / 2;
        const midY = (anchor.y + target.y) / 2;
        const curScale = viewportRef.current?.getCurrentScale() ?? 1;
        const segmentSpan = Math.max(0.01, Math.abs(target.x - anchor.x), Math.abs(target.y - anchor.y));
        const maxFrameScale = Math.max(1.25, 0.68 / segmentSpan);
        const targetScale = Math.min(maxFrameScale, Math.max(curScale, Math.min(2.0, maxFrameScale)));
        viewportRef.current?.focusNormalizedPoint(midX, midY, targetScale);
        commitState({ ...stateRef.current, hintsUsed: stateRef.current.hintsUsed + 1 });
        window.setTimeout(() => setHintActive(false), 2600);
      },
      undo() {
        const next = undoDotToDot(stateRef.current);
        if (next !== stateRef.current) {
          solvedFiredRef.current = false;
          setInkRevealAlpha(0);
          onPlayFoley('pencil_tap');
          commitState(next);
        }
      },
      redo() {
        const next = redoDotToDot(stateRef.current, puzzle);
        if (next !== stateRef.current) {
          onPlayFoley('pencil_tap');
          commitState(next);
        }
      },
      reset() {
        handleFullReset(true);
      },
      zoomReset() {
        viewportRef.current?.resetZoom();
      },
      triggerFollowUp(actionId: string) {
        if (actionId === 'handoff-coloring' || actionId === 'alternate-mode') {
          handleEnterColoring();
        }
      },
    });
    return () => registerHandle(null);
  }, [commitState, handleEnterColoring, handleFullReset, inColoring, onPlayFoley, puzzle, registerHandle, shellSyncTick]);

  const commitConnection = useCallback(() => {
    const snappedTarget = getNextTargetDot(stateRef.current, puzzle);
    const res = connectNextDot(stateRef.current, puzzle);
    if (!res.connected) return;
    setHintActive(false);
    setWrongDotNumber(null);
    commitState(res.state);

    if (snappedTarget) {
      sparklesRef.current = [
        ...sparklesRef.current.slice(-4),
        { nx: snappedTarget.x, ny: snappedTarget.y, startMs: performance.now() },
      ];
      setSparkleTick((t) => t + 1);
    }

    if (res.justCompleted) {
      // P1-PASS4: Completing Stage 1 Dots unlocks Coloring at 50% with chime & banner — NEVER premature SOLVED!
      setDragTip(null);
      prevDragPtRef.current = null;
      onPlayFoley('brass_wire_snap', { volume: 0.82, pitchRate: 1.28 });
      onPlayFoley('success_chime');
      viewportRef.current?.resetZoom();
    } else {
      onPlayFoley('brass_wire_snap', { volume: 0.78, pitchRate: Math.min(1.28, res.pitchRate) });
    }
  }, [commitState, onPlayFoley, puzzle]);

  // Lightweight RAF driver ONLY while colorful ink sparkle bursts are alive (360ms)
  useEffect(() => {
    if (sparklesRef.current.length === 0) return;
    let raf = 0;
    const step = (now: number) => {
      sparklesRef.current = sparklesRef.current.filter((b) => now - b.startMs < 380);
      setSparkleTick((t) => t + 1);
      if (sparklesRef.current.length > 0) {
        raf = requestAnimationFrame(step);
      }
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [state.connectedCount]);

  // Render high-DPI Dot-to-Dot canvas (cubic Bézier strokes + labelAngleDeg + rubber-band line + sparkles)
  useEffect(() => {
    if (inColoring) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const w = puzzle.width || 1024;
    const h = puzzle.height || 1024;
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const maxCanvasSide = 2048;
    const scale = Math.min(dpr, 1.5, maxCanvasSide / Math.max(1, w, h));
    const cw = Math.max(1, Math.round(w * scale));
    const ch = Math.max(1, Math.round(h * scale));

    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.scale(cw / w, ch / h);

    // 1. Warm printed book paper
    ctx.fillStyle = PRINT_PALETTE.paper;
    ctx.fillRect(0, 0, w, h);

    // 2. Subtle pre-printed scenery underlay if provided
    if (underlayImgRef.current) {
      ctx.save();
      ctx.globalAlpha = 0.25;
      ctx.globalCompositeOperation = 'multiply';
      ctx.drawImage(underlayImgRef.current, 0, 0, w, h);
      ctx.restore();
    }

    // 3. Completed interior ink details fade in cleanly once final dot connects
    if (state.dotsCompleted && completedInkImgRef.current && inkRevealAlpha > 0) {
      ctx.save();
      ctx.globalAlpha = inkRevealAlpha;
      ctx.globalCompositeOperation = 'multiply';
      ctx.drawImage(completedInkImgRef.current, 0, 0, w, h);
      ctx.restore();
    }

    // 4. Connected ink segments (exact cubic Bézier curves in warm Cobalt -> Teal -> Marmalade progression!)
    ctx.save();
    ctx.lineWidth = Math.max(3.4, w * 0.0048);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const segDenom = Math.max(1, totalSegments - 1);

    for (let i = 0; i < state.connectedCount; i++) {
      const seg = getDotSegment(puzzle, i);
      if (!seg) continue;
      ctx.strokeStyle = state.dotsCompleted
        ? PRINT_PALETTE.ink
        : interpolateDotStrokeHex(i / segDenom);
      ctx.beginPath();
      ctx.moveTo(seg.from.x * w, seg.from.y * h);
      if (seg.curve) {
        ctx.bezierCurveTo(
          seg.curve.cp1x * w,
          seg.curve.cp1y * h,
          seg.curve.cp2x * w,
          seg.curve.cp2y * h,
          seg.to.x * w,
          seg.to.y * h,
        );
      } else {
        ctx.lineTo(seg.to.x * w, seg.to.y * h);
      }
      ctx.stroke();
    }
    ctx.restore();

    // 4b. Lively colorful gouache ink sparkles radiating from newly snapped dots
    const nowPerf = performance.now();
    for (const burst of sparklesRef.current) {
      const p = Math.min(1, (nowPerf - burst.startMs) / 360);
      const bx = burst.nx * w;
      const by = burst.ny * h;
      const radius = (10 + p * Math.max(24, w * 0.032));
      ctx.save();
      ctx.globalAlpha = 1 - p;
      for (let k = 0; k < SPARKLE_COLORS.length; k++) {
        const ang = (k / SPARKLE_COLORS.length) * Math.PI * 2 + p * 0.6;
        const sx = bx + Math.cos(ang) * radius;
        const sy = by + Math.sin(ang) * radius;
        ctx.fillStyle = SPARKLE_COLORS[k];
        ctx.beginPath();
        ctx.arc(sx, sy, Math.max(3, w * 0.0045) * (1 - p * 0.4), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    const activeDot = getActiveAnchorDot(state, puzzle);
    const targetDot = getNextTargetDot(state, puzzle);

    // 5. Hint dotted directional compass cue between N and N+1 (High-contrast Deep Antique Bronze on cream)
    if (hintActive && activeDot && targetDot && !state.dotsCompleted) {
      ctx.save();
      ctx.setLineDash([10, 8]);
      ctx.strokeStyle = '#735318';
      ctx.lineWidth = Math.max(3, w * 0.004);
      ctx.beginPath();
      ctx.moveTo(activeDot.x * w, activeDot.y * h);
      ctx.lineTo(targetDot.x * w, targetDot.y * h);
      ctx.stroke();

      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(targetDot.x * w, targetDot.y * h, Math.max(24, w * 0.032), 0, Math.PI * 2);
      ctx.strokeStyle = '#9B7426';
      ctx.lineWidth = Math.max(3, w * 0.0042);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(targetDot.x * w, targetDot.y * h, Math.max(17, w * 0.023), 0, Math.PI * 2);
      ctx.strokeStyle = PRINT_PALETTE.cobalt;
      ctx.lineWidth = Math.max(2, w * 0.0028);
      ctx.stroke();
      ctx.restore();
    }

    // 6. Live graphite rubber-band pencil line from active dot N to dragged nib
    if (dragTip && activeDot && !state.dotsCompleted) {
      ctx.save();
      ctx.strokeStyle = PRINT_PALETTE.cobalt;
      ctx.lineWidth = Math.max(2.6, w * 0.0038);
      ctx.setLineDash([8, 6]);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(activeDot.x * w, activeDot.y * h);
      ctx.lineTo(dragTip.nx * w, dragTip.ny * h);
      ctx.stroke();
      ctx.restore();
    }

    // 7. Numbered dots with pre-computed labelAngleDeg offsets + dense-pair collision repulsion (P2 polish)
    const dotOpacity = state.dotsCompleted ? Math.max(0, 1 - inkRevealAlpha * 1.15) : 1;
    if (dotOpacity > 0.02) {
      ctx.save();
      ctx.globalAlpha = dotOpacity;
      const fontSize = Math.max(12, Math.round(w * 0.0155));
      const baseOffset = Math.max(15, w * 0.02);
      const minLabelGap = fontSize * 1.48;
      ctx.font = `700 ${fontSize}px ${PRINT_TYPOGRAPHY.uiFamily}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';

      interface PlacedLabel {
        dotIdx: number;
        number: number;
        dx: number;
        dy: number;
        lx: number;
        ly: number;
        isTarget: boolean;
        isWrong: boolean;
      }

      const labelsToDraw: PlacedLabel[] = [];

      for (let i = 0; i < puzzle.dots.length; i++) {
        const dot = puzzle.dots[i];
        const dx = dot.x * w;
        const dy = dot.y * h;
        const isActive = !state.dotsCompleted && activeDot?.number === dot.number;
        const isTarget = !state.dotsCompleted && targetDot?.number === dot.number;
        const isPast = i < state.connectedCount && !(isTarget && puzzle.closedLoop && i === 0);
        const isWrong = wrongDotNumber === dot.number;

        // Crisp zero-blotch concentric engraved drafting rings on active & target dots
        if (isActive) {
          ctx.beginPath();
          ctx.arc(dx, dy, Math.max(12, w * 0.015), 0, Math.PI * 2);
          ctx.strokeStyle = PRINT_PALETTE.cobalt;
          ctx.lineWidth = Math.max(2, w * 0.0028);
          ctx.stroke();
        } else if (isTarget) {
          ctx.beginPath();
          ctx.arc(dx, dy, Math.max(15, w * 0.019), 0, Math.PI * 2);
          ctx.strokeStyle = '#9B7426';
          ctx.lineWidth = Math.max(2.6, w * 0.0036);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(dx, dy, Math.max(10, w * 0.0125), 0, Math.PI * 2);
          ctx.strokeStyle = PRINT_PALETTE.cobalt;
          ctx.lineWidth = Math.max(1.5, w * 0.0022);
          ctx.stroke();
        }

        const dotRadius =
          isActive || isTarget
            ? Math.max(5.8, w * 0.0074)
            : isPast
              ? Math.max(3.0, w * 0.0038)
              : Math.max(4.4, w * 0.0056);
        ctx.beginPath();
        ctx.arc(dx, dy, dotRadius, 0, Math.PI * 2);
        ctx.fillStyle = isWrong
          ? PRINT_PALETTE.vermilion
          : isActive
            ? PRINT_PALETTE.cobalt
            : isTarget
              ? PRINT_PALETTE.ink
              : isPast
                ? PRINT_PALETTE.graphite
                : PRINT_PALETTE.ink;
        ctx.fill();

        // Hide completed dot numbers except dot #1 when closedLoop needs it as final target
        if (!isPast || isTarget) {
          const rad = (dot.labelAngleDeg * Math.PI) / 180;
          labelsToDraw.push({
            dotIdx: i,
            number: dot.number,
            dx,
            dy,
            lx: dx + Math.cos(rad) * baseOffset,
            ly: dy + Math.sin(rad) * baseOffset,
            isTarget,
            isWrong,
          });
        }
      }

      // 3-pass deterministic repulsion so consecutive dense labels (e.g. 24 & 25) NEVER overlap
      for (let pass = 0; pass < 3; pass++) {
        for (let a = 0; a < labelsToDraw.length; a++) {
          for (let b = a + 1; b < labelsToDraw.length; b++) {
            const la = labelsToDraw[a];
            const lb = labelsToDraw[b];
            const vx = lb.lx - la.lx;
            const vy = lb.ly - la.ly;
            const dist = Math.hypot(vx, vy);
            if (dist < minLabelGap) {
              const nx = dist > 0.1 ? vx / dist : 0.707;
              const ny = dist > 0.1 ? vy / dist : 0.707;
              const push = (minLabelGap - dist) * 0.54;
              la.lx -= nx * push;
              la.ly -= ny * push;
              lb.lx += nx * push;
              lb.ly += ny * push;
            }
          }
        }
      }

      // Clamp label positions cleanly inside canvas padding & render crisp haloed tabular digits
      const pad = fontSize * 0.9;
      for (const lbl of labelsToDraw) {
        const cx = Math.max(pad, Math.min(w - pad, lbl.lx));
        const cy = Math.max(pad, Math.min(h - pad, lbl.ly));
        ctx.lineWidth = Math.max(3.6, fontSize * 0.34);
        ctx.strokeStyle = 'rgba(247, 243, 233, 0.96)';
        ctx.strokeText(String(lbl.number), cx, cy);

        ctx.fillStyle = lbl.isWrong
          ? PRINT_PALETTE.vermilion
          : lbl.isTarget
            ? PRINT_PALETTE.cobalt
            : PRINT_PALETTE.ink;
        ctx.fillText(String(lbl.number), cx, cy);
      }
      ctx.restore();
    }

    ctx.restore();
  }, [dragTip, hintActive, imagesTick, inColoring, inkRevealAlpha, puzzle, sparkleTick, state, totalSegments, wrongDotNumber]);

  const shouldCaptureSingleDrag = useCallback(
    (info: ViewportPointInfo): boolean => {
      if (stateRef.current.dotsCompleted) return false;
      const active = getActiveAnchorDot(stateRef.current, puzzle);
      const target = getNextTargetDot(stateRef.current, puzzle);
      return (
        isNearDot(active, info.nx, info.ny, info.contentCssWidth, info.contentCssHeight, 34) ||
        isNearDot(target, info.nx, info.ny, info.contentCssWidth, info.contentCssHeight, 28)
      );
    },
    [puzzle],
  );

  const handleSingleDragStart = useCallback(
    (info: ViewportPointInfo) => {
      prevDragPtRef.current = { nx: info.nx, ny: info.ny };
      setDragTip({ nx: info.nx, ny: info.ny });

      // If user touched directly on target dot N+1, connect immediately and keep chaining!
      if (
        isSnappingToTargetDot(
          stateRef.current,
          puzzle,
          info.nx,
          info.ny,
          info.nx,
          info.ny,
          info.contentCssWidth,
          info.contentCssHeight,
          VIEWPORT_BUDGETS.touch.dotSnapRadiusPx,
        )
      ) {
        commitConnection();
      }
    },
    [commitConnection, puzzle],
  );

  const handleSingleDragMove = useCallback(
    (info: ViewportPointInfo) => {
      if (stateRef.current.dotsCompleted) {
        setDragTip(null);
        return;
      }
      const prev = prevDragPtRef.current ?? { nx: info.nx, ny: info.ny };
      setDragTip({ nx: info.nx, ny: info.ny });

      // Swept-segment 22px magnetic snap + zero-lift chaining through multiple dots!
      let guard = 0;
      while (
        guard < 5 &&
        !stateRef.current.dotsCompleted &&
        isSnappingToTargetDot(
          stateRef.current,
          puzzle,
          prev.nx,
          prev.ny,
          info.nx,
          info.ny,
          info.contentCssWidth,
          info.contentCssHeight,
          VIEWPORT_BUDGETS.touch.dotSnapRadiusPx,
        )
      ) {
        commitConnection();
        guard++;
      }

      if (guard === 0) {
        const wrong = findWrongTouchedDot(
          stateRef.current,
          puzzle,
          info.nx,
          info.ny,
          info.contentCssWidth,
          info.contentCssHeight,
          18,
        );
        if (wrong && wrong.number !== wrongDotNumber) {
          setWrongDotNumber(wrong.number);
          onPlayFoley('pencil_tap', { volume: 0.45, pitchRate: 0.85 });
          window.setTimeout(() => {
            setWrongDotNumber((cur) => (cur === wrong.number ? null : cur));
          }, 420);
        }
      }

      prevDragPtRef.current = { nx: info.nx, ny: info.ny };
    },
    [commitConnection, onPlayFoley, puzzle, wrongDotNumber],
  );

  const handleSingleDragEndOrCancel = useCallback(() => {
    setDragTip(null);
    prevDragPtRef.current = null;
  }, []);

  // Tap-to-connect hybrid: tapping directly on target dot N+1 snaps cleanly
  const handleTap = useCallback(
    (info: ViewportPointInfo) => {
      if (stateRef.current.dotsCompleted) return;
      const target = getNextTargetDot(stateRef.current, puzzle);
      if (isNearDot(target, info.nx, info.ny, info.contentCssWidth, info.contentCssHeight, 30)) {
        commitConnection();
      } else {
        const wrong = findWrongTouchedDot(
          stateRef.current,
          puzzle,
          info.nx,
          info.ny,
          info.contentCssWidth,
          info.contentCssHeight,
          22,
        );
        if (wrong) {
          setWrongDotNumber(wrong.number);
          onPlayFoley('error_thud', { volume: 0.55 });
          window.setTimeout(() => setWrongDotNumber(null), 480);
        }
      }
    },
    [commitConnection, onPlayFoley, puzzle],
  );

  // Seamless in-place Coloring / Color-by-Number mode (GX-08, GX-17, Two-Option Page 3 Reset!)
  if (inColoring) {
    return (
      <ColoringView
        puzzle={puzzle.coloringPlate}
        savedState={state.coloringState}
        solved={externalSolved}
        viewportMode={viewportMode}
        keyboardChannel={keyboardChannel}
        onStateChange={handleColoringStateChange}
        onKeyboardSpecChange={onKeyboardSpecChange}
        onCapabilitiesChange={onCapabilitiesChange}
        onContextStripChange={onContextStripChange}
        onPlayFoley={onPlayFoley}
        onSolved={handleColoringSolved}
        registerHandle={registerHandle}
        alternateModeLabel={state.dotsCompleted ? 'Ink Lines' : '← Dots'}
        onAlternateModeRequest={handleBackToDots}
        onResetColoringOnly={handleResetColoringOnly}
        onFullPageReset={handleFullResetFromColoring}
        keepsakePageId={puzzle.id}
      />
    );
  }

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
      {/* Full-bleed Stage 1 Dot-to-Dot Art Canvas (0% covered by floating zoom buttons!) */}
      <div style={{ position: 'relative', flex: '1 1 0', minHeight: 0, width: '100%' }}>
        <InteractivePaperViewport
          ref={viewportRef}
          contentWidth={puzzle.width || 1024}
          contentHeight={puzzle.height || 1024}
          enableLoupe={true}
          loupeSourceRef={canvasRef}
          forceLoupeDuringDrag={true}
          showZoomControls={false}
          onZoomChange={handleZoomChange}
          shouldCaptureSingleDrag={shouldCaptureSingleDrag}
          onSingleDragStart={handleSingleDragStart}
          onSingleDragMove={handleSingleDragMove}
          onSingleDragEnd={handleSingleDragEndOrCancel}
          onSingleDragCancel={handleSingleDragEndOrCancel}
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
          </div>
        </InteractivePaperViewport>
      </div>

      {/* Dedicated Non-Overlapping Stage 1 Footer Bar: Dots Status + Outside-Artwork Zoom + Start Over + Color CTA */}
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
          backgroundColor: state.dotsCompleted ? '#F4EBD6' : PRINT_PALETTE.paperWarm,
          borderTopWidth: '1.5px',
          borderBottomWidth: '0px',
          borderLeftWidth: '0px',
          borderRightWidth: '0px',
          borderStyle: 'solid',
          borderTopColor: state.dotsCompleted ? '#9B7426' : '#C9A045',
          borderBottomColor: 'transparent',
          borderLeftColor: 'transparent',
          borderRightColor: 'transparent',
        }}
      >
        <div
          style={{
            flex: '1 1 0',
            minWidth: 0,
            fontFamily: PRINT_TYPOGRAPHY.uiFamily,
            fontSize: '12px',
            fontWeight: state.dotsCompleted ? 700 : 600,
            color: state.dotsCompleted ? '#735318' : PRINT_PALETTE.graphite,
            lineHeight: 1.2,
          }}
        >
          {state.dotsCompleted
            ? 'Stage 1 Done · Ready to Color!'
            : `${state.connectedCount}/${totalSegments} dots`}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
          {state.connectedCount > 0 && (
            <button
              type="button"
              onClick={() => {
                if (!confirmStartOver) {
                  onPlayFoley('ui_click');
                  setConfirmStartOver(true);
                  window.setTimeout(() => setConfirmStartOver(false), 3200);
                } else {
                  handleFullReset(true);
                }
              }}
              style={{
                minHeight: '44px',
                paddingTop: '0px',
                paddingBottom: '0px',
                paddingLeft: '7px',
                paddingRight: '7px',
                borderWidth: '1px',
                borderStyle: 'solid',
                borderColor: confirmStartOver ? PRINT_PALETTE.vermilion : '#CBBFA6',
                backgroundColor: confirmStartOver ? '#FBEAE7' : PRINT_PALETTE.paper,
                color: confirmStartOver ? PRINT_PALETTE.vermilion : PRINT_PALETTE.ink,
                fontFamily: PRINT_TYPOGRAPHY.uiFamily,
                fontSize: '12px',
                fontWeight: 700,
                whiteSpace: 'nowrap',
                cursor: 'pointer',
              }}
            >
              {confirmStartOver ? 'Confirm Dot 1?' : 'Dot 1'}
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
                lineHeight: 1,
                cursor: isZoomed ? 'pointer' : 'default',
              }}
            >
              1×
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

          <button
            type="button"
            onClick={handleEnterColoring}
            style={{
              flexShrink: 0,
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
              borderTopColor: state.dotsCompleted ? '#C9A045' : '#9B7426',
              borderBottomColor: state.dotsCompleted ? '#7E1A28' : PRINT_PALETTE.cobalt,
              borderLeftColor: 'transparent',
              borderRightColor: 'transparent',
              backgroundColor: state.dotsCompleted ? '#B8293D' : PRINT_PALETTE.paper,
              color: state.dotsCompleted ? PRINT_PALETTE.inkOnAccent : PRINT_PALETTE.ink,
              fontFamily: PRINT_TYPOGRAPHY.displayFamily,
              fontSize: '12.5px',
              fontWeight: 700,
              letterSpacing: '0.02em',
              whiteSpace: 'nowrap',
              cursor: 'pointer',
            }}
          >
            {state.dotsCompleted ? 'Color →' : 'Color Now'}
          </button>
        </div>
      </div>
    </div>
  );
};
