import { describe, expect, it } from 'vitest';
import type { ColoringPlateData } from '../../src/contracts';
import {
  computeColoringProgressPercent,
  computeColorProgress,
  createInitialColoringState,
  decodeRegionIdFromRgb,
  fillColoringRegion,
  findRemainingColoringRegion,
  isColoringSolved,
  redoColoring,
  selectColoringSwatch,
  setColoringMode,
  undoColoring,
} from '../../src/puzzles/coloring/engine';

const SAMPLE_PLATE: ColoringPlateData = {
  id: 'test-coloring-plate',
  kind: 'coloring',
  title: 'Greenhouse Teapot',
  subtitle: 'Color by number or freely.',
  width: 800,
  height: 800,
  regionMapUrl: './assets/art/regions.png',
  inkOverlayUrl: './assets/art/ink.png',
  palette: [
    { index: 1, name: 'Cobalt', hex: '#1D4E89' },
    { index: 2, name: 'Ochre', hex: '#D49A2A' },
  ],
  regions: [
    { id: 1, labelX: 0.3, labelY: 0.4, targetColorIndex: 1, areaPx: 4200, maxInscribedRadiusPx: 45 },
    { id: 2, labelX: 0.6, labelY: 0.5, targetColorIndex: 1, areaPx: 320, maxInscribedRadiusPx: 14 },
    { id: 3, labelX: 0.8, labelY: 0.2, targetColorIndex: 2, areaPx: 900, maxInscribedRadiusPx: 22 },
  ],
};

describe('Coloring & Color-by-Number Engine', () => {
  it('decodes lossless 24-bit RGB region IDs accurately', () => {
    expect(decodeRegionIdFromRgb(0, 0, 0)).toBe(0);
    expect(decodeRegionIdFromRgb(0, 0, 1)).toBe(1);
    expect(decodeRegionIdFromRgb(0, 1, 0)).toBe(256);
    expect(decodeRegionIdFromRgb(0x12, 0x34, 0x56)).toBe(0x123456);
  });

  it('enforces Color-by-Number matching, tracks swatch progress, and detects completion', () => {
    let s = createInitialColoringState(SAMPLE_PLATE, 'by-number');
    expect(s.activeColorIndex).toBe(1);

    // Tapping region #3 (targetColorIndex=2) while color #1 is selected rejects cleanly
    const wrong = fillColoringRegion(s, SAMPLE_PLATE, 3);
    expect(wrong.outcome.kind).toBe('wrong-number');
    expect(wrong.state.filledRegions[3]).toBeUndefined();

    // Fill region #1 with #1
    const f1 = fillColoringRegion(s, SAMPLE_PLATE, 1);
    expect(f1.outcome.kind).toBe('filled');
    s = f1.state;
    expect(computeColorProgress(s, SAMPLE_PLATE)[1]).toEqual({ filled: 1, total: 2 });

    // findRemaining prioritizes smallest uncolored region for active color (#2, areaPx=320)
    const rem1 = findRemainingColoringRegion(s, SAMPLE_PLATE);
    expect(rem1?.region.id).toBe(2);
    expect(rem1?.suggestedColorIndex).toBe(1);

    // Fill region #2 -> now #1 is 100% done; findRemaining jumps to region #3 with suggestedColorIndex=2!
    s = fillColoringRegion(s, SAMPLE_PLATE, 2).state;
    const rem2 = findRemainingColoringRegion(s, SAMPLE_PLATE);
    expect(rem2?.region.id).toBe(3);
    expect(rem2?.suggestedColorIndex).toBe(2);

    // Switch to swatch #2 and complete plate
    s = selectColoringSwatch(s, SAMPLE_PLATE, 2);
    const f3 = fillColoringRegion(s, SAMPLE_PLATE, 3);
    expect(f3.outcome.kind).toBe('filled');
    if (f3.outcome.kind === 'filled') {
      expect(f3.outcome.isNowSolved).toBe(true);
    }
    expect(isColoringSolved(f3.state, SAMPLE_PLATE)).toBe(true);
    expect(computeColoringProgressPercent(f3.state, SAMPLE_PLATE)).toBe(100);
  });

  it('supports Free-Color mode and Undo/Redo cleanly', () => {
    let s = createInitialColoringState(SAMPLE_PLATE, 'free');
    s = setColoringMode(s, 'free');
    // Paint region #3 (normally color #2) with swatch #1 freely!
    const f1 = fillColoringRegion(s, SAMPLE_PLATE, 3);
    expect(f1.outcome.kind).toBe('filled');
    expect(f1.state.filledRegions[3]).toBe(1);

    const undone = undoColoring(f1.state);
    expect(undone.filledRegions[3]).toBeUndefined();
    const redone = redoColoring(undone);
    expect(redone.filledRegions[3]).toBe(1);

    // Painting all 3 regions with any swatch solves Free-Color mode
    let cur = fillColoringRegion(redone, SAMPLE_PLATE, 1).state;
    cur = fillColoringRegion(cur, SAMPLE_PLATE, 2).state;
    expect(isColoringSolved(cur, SAMPLE_PLATE)).toBe(true);
  });
});
