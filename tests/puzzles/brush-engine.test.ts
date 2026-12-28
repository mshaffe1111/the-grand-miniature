import { describe, expect, it } from 'vitest';
import studioPaletteSpec from '../../content/shared/coloring-studio-palette.json';
import type { ColoringPlateData, ColoringRegion, ColoringSwatch } from '../../src/contracts';
import {
  BrushStudioSurface,
  buildInkComponentMap,
  buildStudioArtistPalette,
  exportStudioCanvasDataUrl,
  getBrushRadiusPx,
  STUDIO_ARTIST_COMPANION_SWATCHES,
} from '../../src/puzzles/coloring/brushEngine';
import {
  computeColoringProgressPercent,
  createInitialColoringState,
  hydrateColoringState,
  isColoringSolved,
  selectColoringSwatch,
} from '../../src/puzzles/coloring/engine';

function makeTwoRegionMap(width: number, height: number): {
  buf: Int32Array;
  regions: ColoringRegion[];
} {
  const buf = new Int32Array(width * height);
  const splitX = Math.floor(width / 2);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      // Leave a 2px black ink divider at x === splitX - 1 and splitX
      if (x === splitX - 1 || x === splitX) {
        buf[y * width + x] = 0;
      } else if (x < splitX - 1) {
        buf[y * width + x] = 1;
      } else {
        buf[y * width + x] = 2;
      }
    }
  }
  return {
    buf,
    regions: [
      { id: 1, labelX: 0.25, labelY: 0.5, targetColorIndex: 1, areaPx: 3000, maxInscribedRadiusPx: 30 },
      { id: 2, labelX: 0.75, labelY: 0.5, targetColorIndex: 2, areaPx: 3000, maxInscribedRadiusPx: 30 },
    ],
  };
}

function countPaintedPixelsInRect(
  pixels: Uint8ClampedArray,
  width: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
): number {
  let count = 0;
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      if (pixels[(y * width + x) * 4 + 3] > 0) count++;
    }
  }
  return count;
}

describe('Adult Coloring Book Brush Studio Engine', () => {
  it('renders Pencil tooth layering, Crayon dry grain, Marker translucent glaze, and clean Eraser lifting', () => {
    const surface = new BrushStudioSurface(96, 96);

    // 1. Colored Pencil: translucent pass #1 deepens on overlapping pass #2
    surface.beginStroke(30, 30, {
      medium: 'pencil',
      size: 'med',
      colorHex: '#1D4E89',
      insideLines: false,
    });
    surface.commitStroke();
    const alphaPass1 = surface.pixels[(30 * 96 + 30) * 4 + 3];
    expect(alphaPass1).toBeGreaterThan(0);
    expect(alphaPass1).toBeLessThan(200);

    surface.beginStroke(30, 30, {
      medium: 'pencil',
      size: 'med',
      colorHex: '#1D4E89',
      insideLines: false,
    });
    surface.commitStroke();
    const alphaPass2 = surface.pixels[(30 * 96 + 30) * 4 + 3];
    expect(alphaPass2).toBeGreaterThan(alphaPass1);

    // 2. Wax Crayon: chunky dry-tooth leaves paper valleys alongside rich wax peaks
    surface.clear();
    surface.beginStroke(48, 48, {
      medium: 'crayon',
      size: 'broad',
      colorHex: '#C23B2B',
      insideLines: false,
    });
    surface.commitStroke();
    let waxPeaks = 0;
    let paperValleys = 0;
    for (let y = 40; y < 56; y++) {
      for (let x = 40; x < 56; x++) {
        const a = surface.pixels[(y * 96 + x) * 4 + 3];
        if (a > 60) waxPeaks++;
        else if (a === 0) paperValleys++;
      }
    }
    expect(waxPeaks).toBeGreaterThan(20);
    expect(paperValleys).toBeGreaterThan(5);

    // 3. Watercolor / Soft Marker: blends smoothly when glazing two hues
    surface.clear();
    surface.beginStroke(48, 48, {
      medium: 'marker',
      size: 'med',
      colorHex: '#F0B841',
      insideLines: false,
    });
    surface.commitStroke();
    const yellowR = surface.pixels[(48 * 96 + 48) * 4];
    const yellowB = surface.pixels[(48 * 96 + 48) * 4 + 2];
    expect(yellowR).toBeGreaterThan(yellowB);

    surface.beginStroke(48, 48, {
      medium: 'marker',
      size: 'med',
      colorHex: '#1D4E89',
      insideLines: false,
    });
    surface.commitStroke();
    const blendedB = surface.pixels[(48 * 96 + 48) * 4 + 2];
    expect(blendedB).toBeGreaterThan(yellowB);

    // 4. Eraser: cleanly lifts paint strokes back toward transparent paper
    for (let i = 0; i < 4; i++) {
      surface.beginStroke(48, 48, {
        medium: 'eraser',
        size: 'broad',
        colorHex: '#000000',
        insideLines: false,
      });
      surface.commitStroke();
    }
    const erasedAlpha = surface.pixels[(48 * 96 + 48) * 4 + 3];
    expect(erasedAlpha).toBeLessThan(12);
  });

  it('strictly clips brush strokes to the starting regionId when Inside-Lines is ON, and paints across when OFF', () => {
    const w = 100;
    const h = 100;
    const { buf } = makeTwoRegionMap(w, h);
    const surface = new BrushStudioSurface(w, h, buf);

    // Inside-Lines ON: start in Region 1 (x=38) and drag straight across ink border into Region 2 (x=68)
    surface.beginStroke(38, 50, {
      medium: 'pencil',
      size: 'broad',
      colorHex: '#1A6B6A',
      insideLines: true,
    });
    expect(surface.activeLockedRegionId).toBe(1);
    surface.strokeTo(68, 50);
    surface.commitStroke();

    const leftPainted = countPaintedPixelsInRect(surface.pixels, w, 0, 0, 49, h);
    const rightBleed = countPaintedPixelsInRect(surface.pixels, w, 51, 0, w, h);
    expect(leftPainted).toBeGreaterThan(80);
    // ZERO fat-finger bleed into Region 2!
    expect(rightBleed).toBe(0);

    // Inside-Lines OFF (Freehand): identical cross-border stroke paints freely into Region 2!
    surface.beginStroke(38, 50, {
      medium: 'crayon',
      size: 'broad',
      colorHex: '#C23B2B',
      insideLines: false,
    });
    surface.strokeTo(68, 50);
    surface.commitStroke();

    const rightFreehand = countPaintedPixelsInRect(surface.pixels, w, 51, 0, w, h);
    expect(rightFreehand).toBeGreaterThan(80);
  });

  it('supports instant 2-finger pinch cancelStroke(), 20-step Undo/Redo ring buffer, and Clear Page', () => {
    const surface = new BrushStudioSurface(80, 80);

    // Pinch cancellation reverts uncommitted paint with zero stray dots and zero undo entry
    surface.beginStroke(40, 40, {
      medium: 'crayon',
      size: 'broad',
      colorHex: '#1D4E89',
      insideLines: false,
    });
    expect(countPaintedPixelsInRect(surface.pixels, 80, 0, 0, 80, 80)).toBeGreaterThan(0);
    expect(surface.cancelStroke()).toBe(true);
    expect(countPaintedPixelsInRect(surface.pixels, 80, 0, 0, 80, 80)).toBe(0);
    expect(surface.undoCount).toBe(0);

    // Commit 22 strokes -> undo ring buffer caps cleanly at 20 steps
    for (let i = 0; i < 22; i++) {
      surface.beginStroke(10 + (i % 6) * 10, 10 + Math.floor(i / 6) * 12, {
        medium: 'pencil',
        size: 'fine',
        colorHex: '#266541',
        insideLines: false,
      });
      surface.commitStroke();
    }
    expect(surface.undoCount).toBe(20);
    expect(surface.canUndo).toBe(true);
    expect(surface.canRedo).toBe(false);

    const beforeUndoSnapshot = new Uint8ClampedArray(surface.pixels);
    expect(surface.undo()).not.toBeNull();
    expect(surface.undoCount).toBe(19);
    expect(surface.canRedo).toBe(true);

    expect(surface.redo()).not.toBeNull();
    expect(surface.pixels).toEqual(beforeUndoSnapshot);

    // Clear wipes paint and stacks completely
    surface.clear();
    expect(countPaintedPixelsInRect(surface.pixels, 80, 0, 0, 80, 80)).toBe(0);
    expect(surface.canUndo).toBe(false);
    expect(surface.canRedo).toBe(false);
  });

  it('expands base 8 swatches to 16 curated Studio Artist Pigments, tracks coverage, and exports dataURL', () => {
    const base8: ColoringSwatch[] = [
      { index: 1, name: 'Sunburst Gold', hex: '#F0B841' },
      { index: 2, name: 'Ruby Red', hex: '#C23B2B' },
      { index: 3, name: 'Verdigris Teal', hex: '#1A6B6A' },
      { index: 4, name: 'Deep Sapphire', hex: '#1D4E89' },
      { index: 5, name: 'Emerald Wing', hex: '#266541' },
      { index: 6, name: 'Tangerine Glow', hex: '#E8833A' },
      { index: 7, name: 'Royal Plum', hex: '#6B357A' },
      { index: 8, name: 'Antique Brass', hex: '#9B7426' },
    ];
    const studio16 = buildStudioArtistPalette(base8);
    expect(studio16).toHaveLength(16);
    expect(new Set(studio16.map((s) => s.index)).size).toBe(16);
    expect(studio16.every((s) => s.name.length > 0 && s.hex.startsWith('#'))).toBe(true);

    // Verify ColoringState supports selecting pigment #16 in Free Color mode & tracks coverage/framing
    const plate: ColoringPlateData = {
      id: 'p12-nautilus',
      kind: 'coloring',
      title: 'Nautilus Glass Airship',
      subtitle: 'Shade with pencil, crayon, or watercolor.',
      width: 100,
      height: 100,
      regionMapUrl: './regions.png',
      inkOverlayUrl: './ink.png',
      palette: base8,
      regions: makeTwoRegionMap(100, 100).regions,
    };

    let state = createInitialColoringState(plate, 'free');
    state = selectColoringSwatch(state, plate, studio16[15].index);
    expect(state.activeColorIndex).toBe(studio16[15].index);

    const hydrated = hydrateColoringState(plate, {
      ...state,
      freeCoveragePercent: 50,
      artworkDataUrl: 'data:image/webp;base64,UklGRh4AAABXRUJQ',
    });
    expect(hydrated.activeColorIndex).toBe(studio16[15].index);
    expect(hydrated.freeCoveragePercent).toBe(50);
    expect(isColoringSolved(hydrated, plate)).toBe(false);
    expect(computeColoringProgressPercent(hydrated, plate)).toBeGreaterThan(50);
    expect(computeColoringProgressPercent(hydrated, plate)).toBeLessThan(100);

    const framed = hydrateColoringState(plate, { ...hydrated, freeFramed: true });
    expect(isColoringSolved(framed, plate)).toBe(true);
    expect(computeColoringProgressPercent(framed, plate)).toBe(100);

    // Coverage analyzer measures painted regions accurately
    const { buf, regions } = makeTwoRegionMap(100, 100);
    const surface = new BrushStudioSurface(100, 100, buf);
    expect(surface.computeCoverage(regions).percent).toBe(0);

    // Partial shading inside Region 1 -> 1 region >= 50% painted, true pixel-area coverage ~32% (< 50%)
    surface.beginStroke(20, 20, { medium: 'crayon', size: 'broad', colorHex: '#1D4E89', insideLines: true });
    surface.strokeTo(20, 80);
    surface.strokeTo(35, 50);
    surface.commitStroke();
    const cov1 = surface.computeCoverage(regions);
    expect(cov1.hasAnyPaint).toBe(true);
    expect(cov1.paintedRegions).toBe(1);
    expect(cov1.percent).toBeGreaterThanOrEqual(25);
    expect(cov1.percent).toBeLessThan(50);

    // Fully covering Region 1 (with insideLines ON so Region 2 stays 0%) reaches ~50% pixel coverage
    surface.beginStroke(10, 10, { medium: 'crayon', size: 'broad', colorHex: '#1D4E89', insideLines: true });
    for (let x = 10; x <= 42; x += 10) {
      surface.strokeTo(x, 10);
      surface.strokeTo(x, 90);
    }
    surface.commitStroke();
    const covFull = surface.computeCoverage(regions);
    expect(covFull.paintedRegions).toBe(1);
    expect(covFull.percent).toBeGreaterThanOrEqual(48);
    expect(covFull.percent).toBeLessThanOrEqual(50);

    // Export helper cleanly returns a WebP (or PNG fallback) data URL
    const fakeCanvas = {
      toDataURL: (type?: string) =>
        type === 'image/webp' ? 'data:image/webp;base64,AAAA' : 'data:image/png;base64,BBBB',
    } as unknown as HTMLCanvasElement;
    expect(exportStudioCanvasDataUrl(fakeCanvas, 0.82)).toBe('data:image/webp;base64,AAAA');
  });

  it('[P0-3] imports canonical 16-color Studio Artist Palette with zero duplicate Peacock Teal', () => {
    const core8: ColoringSwatch[] = studioPaletteSpec.swatches
      .filter((s) => s.tier === 'core')
      .map((s) => ({ index: s.index, name: s.name, hex: s.hex }));
    expect(core8).toHaveLength(8);
    expect(STUDIO_ARTIST_COMPANION_SWATCHES).toHaveLength(8);

    const studio16 = buildStudioArtistPalette(core8);
    expect(studio16).toHaveLength(16);
    expect(new Set(studio16.map((s) => s.name.toLowerCase())).size).toBe(16);
    expect(new Set(studio16.map((s) => s.hex.toUpperCase())).size).toBe(16);
    expect(studio16.filter((s) => s.name === 'Peacock Teal')).toHaveLength(1);
    expect(studio16.map((s) => s.name)).toContain('Champagne Ivory');
    expect(studio16.map((s) => s.name)).toContain('Umber Walnut');
  });

  it('Paper Smudger (Tortillon) carries crimson into yellow creating orange, respects insideLines, and supports Undo/Redo', () => {
    const w = 100;
    const h = 100;
    const { buf } = makeTwoRegionMap(w, h);
    const surface = new BrushStudioSurface(w, h, buf);

    // Fill left half of Region 1 (x=8..25) with pure crimson (#C23B2B -> rgb(194, 59, 43))
    // and right half of Region 1 (x=26..46) with pure sunburst gold (#F0B841 -> rgb(240, 184, 65))
    for (let y = 25; y < 75; y++) {
      for (let x = 8; x < 47; x++) {
        const p = (y * w + x) * 4;
        if (x < 26) {
          surface.pixels[p] = 194;
          surface.pixels[p + 1] = 59;
          surface.pixels[p + 2] = 43;
          surface.pixels[p + 3] = 240;
        } else {
          surface.pixels[p] = 240;
          surface.pixels[p + 1] = 184;
          surface.pixels[p + 2] = 65;
          surface.pixels[p + 3] = 240;
        }
      }
    }

    const preSmudge = new Uint8ClampedArray(surface.pixels);
    const sampleBeforeG = surface.pixels[(50 * w + 31) * 4 + 1]; // Pure gold green channel = 184
    expect(sampleBeforeG).toBe(184);

    // Drag Paper Smudger from crimson (18, 50) across gold (34, 50) and across ink divider into Region 2 (68, 50)
    surface.beginStroke(18, 50, {
      medium: 'smudger',
      size: 'med',
      colorHex: '#000000', // Smudger is colorless — carries actual canvas pigment!
      insideLines: true,
    });
    expect(surface.activeLockedRegionId).toBe(1);
    surface.strokeTo(34, 50);
    surface.strokeTo(68, 50);
    expect(surface.commitStroke()).toBe(true);

    // Inside previously pure gold zone (x=31..35, y=50): crimson carried in -> warm blended orange gradient!
    const blendedR = surface.pixels[(50 * w + 31) * 4];
    const blendedG = surface.pixels[(50 * w + 31) * 4 + 1];
    const blendedB = surface.pixels[(50 * w + 31) * 4 + 2];
    const outerOrangeG = surface.pixels[(50 * w + 35) * 4 + 1];
    expect(blendedR).toBeGreaterThan(190);
    expect(blendedG).toBeLessThan(sampleBeforeG - 15); // Pulled strongly downward from gold (184) toward crimson (59)!
    expect(blendedG).toBeGreaterThan(62); // Blended above pure crimson (59)!
    expect(outerOrangeG).toBeGreaterThan(blendedG); // Smooth gradient stepping outward into gold!
    expect(outerOrangeG).toBeLessThan(sampleBeforeG);
    expect(blendedB).toBeLessThan(70);

    // Strictly respects insideLines=true: ZERO bleed into Region 2!
    expect(countPaintedPixelsInRect(surface.pixels, w, 51, 0, w, h)).toBe(0);

    // 20-step Undo & Redo cleanly round-trips the smudged gradient
    const postSmudge = new Uint8ClampedArray(surface.pixels);
    expect(surface.canUndo).toBe(true);
    expect(surface.undo()).not.toBeNull();
    expect(surface.pixels).toEqual(preSmudge);
    expect(surface.canRedo).toBe(true);
    expect(surface.redo()).not.toBeNull();
    expect(surface.pixels).toEqual(postSmudge);
  });

  it('Colorless Blender Marker melts dry crayon grain variance while preserving hue, respecting insideLines, and supporting Undo/Redo', () => {
    const w = 100;
    const h = 100;
    const { buf } = makeTwoRegionMap(w, h);
    const surface = new BrushStudioSurface(w, h, buf);

    // Lay down textured dry-tooth wax crayon across Region 1 (high peak-vs-valley grain variance!)
    surface.beginStroke(18, 50, {
      medium: 'crayon',
      size: 'broad',
      colorHex: '#C23B2B',
      insideLines: true,
    });
    surface.strokeTo(42, 50);
    surface.commitStroke();

    const measureRegionAlphaVarianceAndHue = () => {
      const alphas: number[] = [];
      let sumR = 0;
      let sumB = 0;
      let count = 0;
      for (let y = 40; y < 60; y++) {
        for (let x = 18; x < 42; x++) {
          const p = (y * w + x) * 4;
          const a = surface.pixels[p + 3];
          alphas.push(a);
          if (a > 0) {
            sumR += surface.pixels[p];
            sumB += surface.pixels[p + 2];
            count++;
          }
        }
      }
      const meanA = alphas.reduce((acc, v) => acc + v, 0) / alphas.length;
      const variance =
        alphas.reduce((acc, v) => acc + (v - meanA) * (v - meanA), 0) / alphas.length;
      return {
        variance,
        meanR: count > 0 ? sumR / count : 0,
        meanB: count > 0 ? sumB / count : 0,
      };
    };

    const before = measureRegionAlphaVarianceAndHue();
    expect(before.variance).toBeGreaterThan(400);
    expect(before.meanR).toBeGreaterThan(before.meanB * 3);

    const preBlend = new Uint8ClampedArray(surface.pixels);

    // Glide Colorless Blender Marker across the textured crayon stroke AND across ink border into Region 2
    surface.beginStroke(18, 50, {
      medium: 'blender',
      size: 'broad',
      colorHex: '#1D4E89', // Ignored — colorless solvent melts existing crimson!
      insideLines: true,
    });
    surface.strokeTo(42, 50);
    surface.strokeTo(68, 50);
    expect(surface.commitStroke()).toBe(true);

    const after = measureRegionAlphaVarianceAndHue();
    // Genuine wet-tip melting slashes dry grain variance significantly!
    expect(after.variance).toBeLessThan(before.variance * 0.65);
    // Preserves crimson hue (does NOT inject #1D4E89 blue!)
    expect(after.meanR).toBeGreaterThan(after.meanB * 3);
    // Zero bleed across Region 2 ink wall when insideLines=true!
    expect(countPaintedPixelsInRect(surface.pixels, w, 51, 0, w, h)).toBe(0);

    // Undo / Redo round-trip
    const postBlend = new Uint8ClampedArray(surface.pixels);
    expect(surface.undo()).not.toBeNull();
    expect(surface.pixels).toEqual(preBlend);
    expect(surface.redo()).not.toBeNull();
    expect(surface.pixels).toEqual(postBlend);
  });

  it('4-connected Ink-Component Lines-On lock prevents ANY bleed across black ink lines even when panes share a By-Number regionId', () => {
    const w = 120;
    const h = 100;
    // Build a realistic framed ink overlay:
    //  - Outer paper border: 0..9 and 110..119 (x), 0..9 and 90..99 (y)
    //  - Black ink outer frame: 2px thick at x=10..11, 108..109, y=10..11, 88..89
    //  - Black ink vertical divider separating Pane A (x=12..58) and Pane B (x=62..107) at x=59..61
    const inkRgba = new Uint8ClampedArray(w * h * 4);
    const mergedRegionBuf = new Int32Array(w * h);

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = y * w + x;
        const onOuterFrame =
          ((x >= 10 && x <= 11) || (x >= 108 && x <= 109)) && y >= 10 && y <= 89 ||
          ((y >= 10 && y <= 11) || (y >= 88 && y <= 89)) && x >= 10 && x <= 109;
        const onCenterInkWall = x >= 59 && x <= 61 && y >= 10 && y <= 89;

        if (onOuterFrame || onCenterInkWall) {
          // Crisp black ink outline (alpha = 255)
          const p = idx * 4;
          inkRgba[p] = 28;
          inkRgba[p + 1] = 27;
          inkRgba[p + 2] = 25;
          inkRgba[p + 3] = 255;
        } else if (x >= 12 && x <= 107 && y >= 12 && y <= 87) {
          // Intentionally assign BOTH disconnected Pane A and Pane B the SAME By-Number regionId=2!
          mergedRegionBuf[idx] = 2;
        }
      }
    }

    const inkMap = buildInkComponentMap(inkRgba, w, h, 128);
    expect(inkMap.componentCount).toBe(3); // Outer border + Pane A + Pane B
    expect(inkMap.borderComponentIds.size).toBe(1);
    const paneAId = inkMap.componentBuf[50 * w + 30];
    const paneBId = inkMap.componentBuf[50 * w + 80];
    const inkWallId = inkMap.componentBuf[50 * w + 60];
    expect(paneAId).toBeGreaterThan(0);
    expect(paneBId).toBeGreaterThan(0);
    expect(paneAId).not.toBe(paneBId);
    expect(inkWallId).toBe(0);

    const surface = new BrushStudioSurface(w, h, mergedRegionBuf, inkMap);

    // 1. Start in Pane A with Lines On and drag straight across the black ink wall into Pane B (same regionId=2!)
    for (const medium of ['pencil', 'crayon', 'marker'] as const) {
      surface.clear();
      surface.beginStroke(35, 50, {
        medium,
        size: 'broad',
        colorHex: '#266541',
        insideLines: true,
      });
      expect(surface.activeLockedComponentId).toBe(paneAId);
      surface.strokeTo(85, 50);
      surface.commitStroke();

      const paintedInPaneA = countPaintedPixelsInRect(surface.pixels, w, 12, 12, 59, 88);
      const paintedOnInkWall = countPaintedPixelsInRect(surface.pixels, w, 59, 10, 62, 90);
      const leakedIntoPaneB = countPaintedPixelsInRect(surface.pixels, w, 62, 12, 108, 88);
      expect(paintedInPaneA).toBeGreaterThan(100);
      expect(paintedOnInkWall).toBe(0);
      expect(leakedIntoPaneB).toBe(0);
    }

    // 2. Smudger & Blender also strictly obey 4-connected ink-component lock (ZERO cross-ink bleed!)
    surface.beginStroke(40, 50, {
      medium: 'smudger',
      size: 'broad',
      colorHex: '#000000',
      insideLines: true,
    });
    surface.strokeTo(85, 50);
    surface.commitStroke();
    expect(countPaintedPixelsInRect(surface.pixels, w, 62, 12, 108, 88)).toBe(0);

    surface.beginStroke(40, 50, {
      medium: 'blender',
      size: 'broad',
      colorHex: '#000000',
      insideLines: true,
    });
    surface.strokeTo(85, 50);
    surface.commitStroke();
    expect(countPaintedPixelsInRect(surface.pixels, w, 62, 12, 108, 88)).toBe(0);

    // 3. Pointerdown landing directly on a black ink pixel (x=60, y=50) refuses to paint ANY pixel
    //    and NEVER falls back to unrestricted 0!
    surface.clear();
    surface.beginStroke(60, 50, {
      medium: 'crayon',
      size: 'broad',
      colorHex: '#C23B2B',
      insideLines: true,
    });
    expect(surface.activeLockedComponentId).toBe(-1);
    surface.strokeTo(35, 50);
    surface.strokeTo(85, 50);
    surface.commitStroke();
    expect(countPaintedPixelsInRect(surface.pixels, w, 0, 0, w, h)).toBe(0);

    // 4. Honest pixel-area interior coverage (ignores black ink & outer border, zero 18% region inflation!)
    const fakeRegions: ColoringRegion[] = [
      { id: 2, labelX: 0.3, labelY: 0.5, targetColorIndex: 1, areaPx: inkMap.interiorPixelCount, maxInscribedRadiusPx: 20 },
    ];
    expect(surface.computeCoverage(fakeRegions).percent).toBe(0);

    // Paint a single small fine dab (~1% of interior) in Pane A -> must report honest ~1-3%, NOT inflated 100%!
    surface.beginStroke(30, 50, {
      medium: 'crayon',
      size: 'fine',
      colorHex: '#F0B841',
      insideLines: true,
    });
    surface.commitStroke();
    const covSmall = surface.computeCoverage(fakeRegions);
    expect(covSmall.hasAnyPaint).toBe(true);
    expect(covSmall.percent).toBeGreaterThanOrEqual(1);
    expect(covSmall.percent).toBeLessThanOrEqual(5);

    // Painting in the outer paper margin (outside the black frame) does NOT inflate interior coverage!
    surface.beginStroke(4, 4, {
      medium: 'crayon',
      size: 'broad',
      colorHex: '#1D4E89',
      insideLines: true,
    });
    surface.strokeTo(4, 95);
    surface.commitStroke();
    const covAfterOuterBorder = surface.computeCoverage(fakeRegions);
    expect(covAfterOuterBorder.percent).toBe(covSmall.percent);
  });

  it('scales brush radius adaptively at 2x-3x zoom and keeps single Watercolor Wash stroke seam-free', () => {
    // Zoom-adaptive radius shrinks cleanly on Ultra-HD 1536x2048 canvas for fine eyespot & filigree work
    for (const size of ['fine', 'med', 'broad'] as const) {
      const r1 = getBrushRadiusPx(size, 1536, 2048, 1);
      const r2 = getBrushRadiusPx(size, 1536, 2048, 2);
      const r3 = getBrushRadiusPx(size, 1536, 2048, 3);
      expect(r2).toBeLessThan(r1);
      expect(r3).toBeLessThan(r2);
      expect(r3).toBeGreaterThanOrEqual(3);
    }

    // Lush Prismacolor Pencil builds to rich saturation in 2 passes
    const surface = new BrushStudioSurface(96, 96);
    surface.beginStroke(48, 48, { medium: 'pencil', size: 'med', colorHex: '#1D4E89', insideLines: false });
    surface.commitStroke();
    const p1 = surface.pixels[(48 * 96 + 48) * 4 + 3];
    surface.beginStroke(48, 48, { medium: 'pencil', size: 'med', colorHex: '#1D4E89', insideLines: false });
    surface.commitStroke();
    const p2 = surface.pixels[(48 * 96 + 48) * 4 + 3];
    expect(p1).toBeGreaterThan(120);
    expect(p2).toBeGreaterThanOrEqual(210);

    // Single continuous Watercolor Wash drag stays luminous and even (no dark overlap-bead spikes!)
    surface.clear();
    surface.beginStroke(20, 48, { medium: 'marker', size: 'med', colorHex: '#1A6B6A', insideLines: false });
    surface.strokeTo(76, 48);
    surface.strokeTo(20, 48); // Drag back over same path in ONE continuous stroke
    surface.commitStroke();
    const centerWashAlpha = surface.pixels[(48 * 96 + 48) * 4 + 3];
    expect(centerWashAlpha).toBeGreaterThan(100);
    expect(centerWashAlpha).toBeLessThan(150); // Clean translucent single-pass glaze, no opaque beading!
  });

  it('excludes pre-tinted decorative brass frame tiles from white interior coverage and avoids watercolor faint-edge halo seams', () => {
    // 1. Pre-tinted brass bezel tile (alpha=105, rgb=(184,134,54)) sealed beside a pure white pane (alpha=0)
    const w = 80;
    const h = 60;
    const inkRgba = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const p = (y * w + x) * 4;
        const onFrame =
          ((x >= 6 && x <= 7) || (x >= 72 && x <= 73)) && y >= 6 && y <= 53 ||
          ((y >= 6 && y <= 7) || (y >= 52 && y <= 53)) && x >= 6 && x <= 73;
        const onDivider = x >= 38 && x <= 39 && y >= 6 && y <= 53;
        if (onFrame || onDivider) {
          inkRgba[p] = 28;
          inkRgba[p + 1] = 27;
          inkRgba[p + 2] = 25;
          inkRgba[p + 3] = 255;
        } else if (x >= 8 && x <= 37 && y >= 8 && y <= 51) {
          // Left pane: pre-tinted antique brass decorative tile baked into ink PNG (alpha=105 < 128)
          inkRgba[p] = 184;
          inkRgba[p + 1] = 134;
          inkRgba[p + 2] = 54;
          inkRgba[p + 3] = 105;
        }
        // Right pane (x=40..71, y=8..51): pure transparent white interior pane (alpha=0)
      }
    }

    const inkMap = buildInkComponentMap(inkRgba, w, h, 128);
    expect(inkMap.borderComponentIds.size).toBe(1);
    expect(inkMap.decorativeComponentIds.size).toBe(1);
    const whitePaneId = inkMap.componentBuf[30 * w + 55];
    const brassTileId = inkMap.componentBuf[30 * w + 20];
    expect(whitePaneId).toBeGreaterThan(0);
    expect(brassTileId).toBeGreaterThan(0);
    expect(inkMap.decorativeComponentIds.has(brassTileId)).toBe(true);
    expect(inkMap.decorativeComponentIds.has(whitePaneId)).toBe(false);

    // Fill 100% of the white interior pane -> coverage MUST report 100%, NOT ~50%!
    const surface = new BrushStudioSurface(w, h, null, inkMap);
    for (let y = 8; y <= 51; y++) {
      for (let x = 40; x <= 71; x++) {
        const p = (y * w + x) * 4;
        surface.pixels[p] = 29;
        surface.pixels[p + 1] = 78;
        surface.pixels[p + 2] = 137;
        surface.pixels[p + 3] = 220;
      }
    }
    expect(surface.computeCoverage([]).percent).toBe(100);

    // 2. Watercolor wash over faint feathered edge (alpha=3/255 of crimson) must NOT leave a reddish halo!
    const washSurface = new BrushStudioSurface(64, 64);
    const centerIdx = (32 * 64 + 32) * 4;
    washSurface.pixels[centerIdx] = 220;
    washSurface.pixels[centerIdx + 1] = 20;
    washSurface.pixels[centerIdx + 2] = 20;
    washSurface.pixels[centerIdx + 3] = 3; // Barely visible 1% alpha fringe

    washSurface.beginStroke(32, 32, {
      medium: 'marker',
      size: 'med',
      colorHex: '#1D4E89', // Pure sapphire (29, 78, 137)
      insideLines: false,
    });
    washSurface.commitStroke();
    // Red channel must stay close to sapphire (29), NOT spiked up to ~80 by a 28% crimson halo!
    expect(washSurface.pixels[centerIdx]).toBeLessThan(38);
    expect(washSurface.pixels[centerIdx + 2]).toBeGreaterThan(125);
  });
});
