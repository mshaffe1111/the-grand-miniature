import { describe, expect, it } from 'vitest';
import type { DotToDotData } from '../../src/contracts';
import { fillColoringRegion } from '../../src/puzzles/coloring/engine';
import {
  computeDotSnapPitchRate,
  computeDotToDotProgressPercent,
  connectNextDot,
  createInitialDotToDotState,
  enterColoringPhase,
  enterDotsPhase,
  getActiveAnchorDot,
  getDotSegment,
  getNextTargetDot,
  getTotalDotSegments,
  isDotToDotCompleted,
  isSnappingToTargetDot,
  redoDotToDot,
  resetDotToDot,
  resetDotToDotColoringOnly,
  undoDotToDot,
  updateEmbeddedColoringState,
} from '../../src/puzzles/dot-to-dot/engine';

const SAMPLE_DOTS: DotToDotData = {
  id: 'test-dot-to-dot',
  kind: 'dot-to-dot',
  title: 'Pocket Sailboat',
  subtitle: 'Connect the dots, then color it in!',
  revealTitle: 'Harbor Sloop',
  width: 1000,
  height: 1000,
  completedInkUrl: './assets/art/sailboat-ink.png',
  closedLoop: true,
  dots: [
    {
      number: 1,
      x: 0.2,
      y: 0.2,
      labelAngleDeg: -135,
      curveToNext: { cp1x: 0.35, cp1y: 0.1, cp2x: 0.65, cp2y: 0.1 },
    },
    {
      number: 2,
      x: 0.8,
      y: 0.2,
      labelAngleDeg: -45,
      curveToNext: { cp1x: 0.85, cp1y: 0.5, cp2x: 0.7, cp2y: 0.8 },
    },
    {
      number: 3,
      x: 0.5,
      y: 0.85,
      labelAngleDeg: 90,
      curveToNext: { cp1x: 0.25, cp1y: 0.75, cp2x: 0.15, cp2y: 0.5 },
    },
  ],
  coloringPlate: {
    id: 'test-dot-plate',
    kind: 'coloring',
    title: 'Harbor Sloop',
    subtitle: 'Paint the sail and hull.',
    width: 1000,
    height: 1000,
    regionMapUrl: './assets/art/sail-regions.png',
    inkOverlayUrl: './assets/art/sailboat-ink.png',
    palette: [{ index: 1, name: 'Cobalt', hex: '#1D4E89' }],
    regions: [
      { id: 1, labelX: 0.5, labelY: 0.5, targetColorIndex: 1, areaPx: 3000, maxInscribedRadiusPx: 50 },
    ],
  },
};

describe('Dot-to-Dot & Seamless Coloring Handoff Engine', () => {
  it('exposes cubic Bézier control points and advances sequentially around a closed loop', () => {
    expect(getTotalDotSegments(SAMPLE_DOTS)).toBe(3);
    const seg0 = getDotSegment(SAMPLE_DOTS, 0);
    expect(seg0?.from.number).toBe(1);
    expect(seg0?.to.number).toBe(2);
    expect(seg0?.curve).toEqual({ cp1x: 0.35, cp1y: 0.1, cp2x: 0.65, cp2y: 0.1 });

    let s = createInitialDotToDotState();
    expect(getActiveAnchorDot(s, SAMPLE_DOTS)?.number).toBe(1);
    expect(getNextTargetDot(s, SAMPLE_DOTS)?.number).toBe(2);

    const r1 = connectNextDot(s, SAMPLE_DOTS);
    expect(r1.connected).toBe(true);
    expect(r1.justCompleted).toBe(false);
    expect(r1.pitchRate).toBe(1);
    s = r1.state;

    const r2 = connectNextDot(s, SAMPLE_DOTS);
    expect(r2.pitchRate).toBeGreaterThan(r1.pitchRate);
    s = r2.state;
    // Closed loop final target wraps cleanly back to dot #1
    expect(getNextTargetDot(s, SAMPLE_DOTS)?.number).toBe(1);

    const r3 = connectNextDot(s, SAMPLE_DOTS);
    expect(r3.justCompleted).toBe(true);
    expect(isDotToDotCompleted(r3.state, SAMPLE_DOTS)).toBe(true);
    // P1-PASS4: Completing ONLY Stage 1 dots MUST cap strictly at 50% (NEVER premature 100% before coloring!)
    expect(computeDotToDotProgressPercent(r3.state, SAMPLE_DOTS)).toBe(50);

    // Stage 2: Coloring all regions lifts true 2-stage progress to 100%!
    let stage2 = enterColoringPhase(r3.state, SAMPLE_DOTS);
    const painted = fillColoringRegion(stage2.coloringState!, SAMPLE_DOTS.coloringPlate, 1).state;
    stage2 = updateEmbeddedColoringState(stage2, painted);
    expect(computeDotToDotProgressPercent(stage2, SAMPLE_DOTS)).toBe(100);

    // P0-PASS4: Full Clear Page reset clears BOTH Stage 2 coloring AND Stage 1 dots back to 0%!
    const resetAll = resetDotToDot();
    expect(resetAll.phase).toBe('dots');
    expect(resetAll.connectedCount).toBe(0);
    expect(resetAll.dotsCompleted).toBe(false);
    expect(resetAll.coloringState).toBeNull();
    expect(computeDotToDotProgressPercent(resetAll, SAMPLE_DOTS)).toBe(0);
  });

  it('catches fast swept-segment drags through the 22px magnetic snap radius without tunneling', () => {
    const s = createInitialDotToDotState(); // target is dot #2 at (0.8, 0.2)
    // Fast horizontal flick from (0.6, 0.21) straight to (0.95, 0.19) on a 400x400 stage
    expect(isSnappingToTargetDot(s, SAMPLE_DOTS, 0.6, 0.21, 0.95, 0.19, 400, 400, 22)).toBe(true);
    // Far away drag should NOT snap
    expect(isSnappingToTargetDot(s, SAMPLE_DOTS, 0.1, 0.9, 0.4, 0.9, 400, 400, 22)).toBe(false);
  });

  it('scales dot_snap pitch cleanly between 1.0 and 1.5', () => {
    const rates = Array.from({ length: 12 }, (_, i) => computeDotSnapPitchRate(i));
    expect(rates[0]).toBe(1.0);
    expect(rates[9]).toBe(1.5);
    expect(rates.every((r) => r >= 1.0 && r <= 1.5)).toBe(true);
  });

  it('supports zero-gating immediate "Color Now" toggle & seamless handoff while preserving state', () => {
    let s = createInitialDotToDotState();
    s = connectNextDot(s, SAMPLE_DOTS).state; // 1 of 3 dots connected

    // Jump into Coloring immediately (zero gating per GX-17!)
    s = enterColoringPhase(s, SAMPLE_DOTS);
    expect(s.phase).toBe('coloring');
    expect(s.connectedCount).toBe(1);
    expect(s.coloringState).not.toBeNull();

    // Paint region #1 inside embedded coloring state
    const painted = fillColoringRegion(s.coloringState!, SAMPLE_DOTS.coloringPlate, 1).state;
    s = updateEmbeddedColoringState(s, painted);

    // Return to Dots -> both dot progress AND coloring paint survive!
    s = enterDotsPhase(s);
    expect(s.phase).toBe('dots');
    expect(s.connectedCount).toBe(1);
    expect(s.coloringState?.filledRegions[1]).toBe(1);

    // Undo / Redo dots
    const u = undoDotToDot(s);
    expect(u.connectedCount).toBe(0);
    const re = redoDotToDot(u, SAMPLE_DOTS);
    expect(re.connectedCount).toBe(1);
  });

  it('[P0-UNDO-REDO-ADMIRE] supports Undo after completing all dots and Page 3 Two-Option Reset (Reset Coloring vs Start Over Dot 1)', () => {
    // Complete all 3 Stage 1 dots -> 50%
    let s = createInitialDotToDotState();
    s = connectNextDot(s, SAMPLE_DOTS).state;
    s = connectNextDot(s, SAMPLE_DOTS).state;
    s = connectNextDot(s, SAMPLE_DOTS).state;
    expect(s.dotsCompleted).toBe(true);
    expect(computeDotToDotProgressPercent(s, SAMPLE_DOTS)).toBe(50);

    // Undo from completed dots steps cleanly back to 2/3 & clears dotsCompleted!
    const steppedBack = undoDotToDot(s);
    expect(steppedBack.connectedCount).toBe(2);
    expect(steppedBack.dotsCompleted).toBe(false);
    expect(computeDotToDotProgressPercent(steppedBack, SAMPLE_DOTS)).toBeLessThan(50);

    // Redo restores 3/3 completed dots
    const redone = redoDotToDot(steppedBack, SAMPLE_DOTS);
    expect(redone.connectedCount).toBe(3);
    expect(redone.dotsCompleted).toBe(true);

    // Finish Stage 2 Coloring -> 100%
    let stage2 = enterColoringPhase(redone, SAMPLE_DOTS);
    stage2 = updateEmbeddedColoringState(
      stage2,
      fillColoringRegion(stage2.coloringState!, SAMPLE_DOTS.coloringPlate, 1).state,
    );
    expect(computeDotToDotProgressPercent(stage2, SAMPLE_DOTS)).toBe(100);

    // Option 1: Reset Coloring ONLY -> wipes Stage 2 fills back to crisp ink at 50% while KEEPING all 3 dots connected!
    const coloringReset = resetDotToDotColoringOnly(stage2, SAMPLE_DOTS);
    expect(coloringReset.phase).toBe('coloring');
    expect(coloringReset.connectedCount).toBe(3);
    expect(coloringReset.dotsCompleted).toBe(true);
    expect(Object.keys(coloringReset.coloringState?.filledRegions ?? {})).toHaveLength(0);
    expect(computeDotToDotProgressPercent(coloringReset, SAMPLE_DOTS)).toBe(50);

    // Option 2: Start Over (Dot 1) -> wipes BOTH Stage 2 paint AND Stage 1 dots back to 0/3 (0%)!
    const fullReset = resetDotToDot();
    expect(fullReset.phase).toBe('dots');
    expect(fullReset.connectedCount).toBe(0);
    expect(fullReset.dotsCompleted).toBe(false);
    expect(fullReset.coloringState).toBeNull();
    expect(computeDotToDotProgressPercent(fullReset, SAMPLE_DOTS)).toBe(0);
  });
});
