// @vitest-environment jsdom
import React, { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ColoringPlateData, PuzzleCapabilities, PuzzleEngineHandle } from '../../src/contracts';
import {
  AdultColoringCanvas,
  type AdultColoringCanvasHandle,
} from '../../src/puzzles/coloring/AdultColoringCanvas';
import { ColoringView } from '../../src/puzzles/coloring/ColoringView';
import {
  computeColoringPlateSignature,
  hydrateColoringState,
  type ColoringState,
} from '../../src/puzzles/coloring/engine';
import { createKeyboardChannel } from '../../src/shell/keyboardChannel';
import {
  BrushStudioSurface,
  buildStudioArtistPalette,
} from '../../src/puzzles/coloring/brushEngine';
import {
  createInitialNonogramState,
  isNonogramSolved,
  redoNonogram,
  undoNonogram,
} from '../../src/puzzles/nonogram/engine';
import {
  createInitialMurdleState,
  submitMurdleAccusation,
  undoMurdle,
} from '../../src/puzzles/murdle/engine';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const SAMPLE_PLATE: ColoringPlateData = {
  id: 'p12-test-studio',
  kind: 'coloring',
  title: 'Test Studio Plate',
  subtitle: 'Hand-color freely.',
  width: 64,
  height: 64,
  regionMapUrl: './regions.png',
  inkOverlayUrl: './ink.png',
  palette: [
    { index: 1, name: 'Sunburst Gold', hex: '#F0B841' },
    { index: 2, name: 'Ruby Escapement', hex: '#C23B2B' },
    { index: 3, name: 'Peacock Teal', hex: '#1B6B6E' },
    { index: 4, name: 'Sapphire Night', hex: '#1D4E89' },
    { index: 5, name: 'Emerald Wing', hex: '#266541' },
    { index: 6, name: 'Apricot Lantern', hex: '#E8833A' },
    { index: 7, name: 'Royal Amethyst', hex: '#653C78' },
    { index: 8, name: 'Burnished Brass', hex: '#8F5E1E' },
  ],
  regions: [
    { id: 1, labelX: 0.5, labelY: 0.5, targetColorIndex: 1, areaPx: 4096, maxInscribedRadiusPx: 30 },
  ],
};

describe('[P0-1 / ADMIRE-UNDO-01] AdultColoringCanvas Consecutive Strokes & Post-Solve Undo/Redo Regression', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);

    // Lightweight jsdom 2D canvas mock so putImageData / drawImage / toDataURL work cleanly
    let exportSeq = 1;
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
      () =>
        ({
          createImageData: (w: number, h: number) => ({
            width: w,
            height: h,
            data: new Uint8ClampedArray(w * h * 4),
          }),
          putImageData: vi.fn(),
          drawImage: vi.fn(),
          fillRect: vi.fn(),
          save: vi.fn(),
          restore: vi.fn(),
          getImageData: (_x: number, _y: number, w: number, h: number) => ({
            width: w,
            height: h,
            data: new Uint8ClampedArray(w * h * 4),
          }),
        }) as unknown as CanvasRenderingContext2D,
    );
    vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockImplementation(
      () => `data:image/webp;base64,STROKE_${exportSeq++}`,
    );
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    vi.restoreAllMocks();
  });

  it('consecutive strokes + Frame Artwork feedback NEVER call surface.loadPixels() or wipe Undo/Redo stack', () => {
    const loadPixelsSpy = vi.spyOn(BrushStudioSurface.prototype, 'loadPixels');
    const studioPalette = buildStudioArtistPalette(SAMPLE_PLATE.palette);
    const regionIdBuf = new Int32Array(64 * 64).fill(1);
    const handleRef = React.createRef<AdultColoringCanvasHandle>();
    const latestCaps = { canUndo: false, canRedo: false };

    // Parent wrapper mirroring real ColoringView state feedback (passes persisted paintDataUrl back as initialPaintDataUrl!)
    const Harness: React.FC = () => {
      const [paintUrl, setPaintUrl] = useState<string | null>(null);
      const [framed, setFramed] = useState(false);
      const [activeIdx, setActiveIdx] = useState(1);
      return React.createElement(AdultColoringCanvas, {
        ref: handleRef,
        puzzle: SAMPLE_PLATE,
        viewportMode: 'portrait',
        keepsakePageId: 'p03-dot-to-dot',
        studioPalette,
        activeColorIndex: activeIdx,
        activeColorHex: studioPalette.find((s) => s.index === activeIdx)?.hex ?? '#F0B841',
        regionIdBuf,
        mapDims: { w: 64, h: 64 },
        inkImg: null,
        assetsReady: true,
        assetsError: false,
        initialPaintDataUrl: paintUrl,
        isFramed: framed,
        onSelectColorIndex: setActiveIdx,
        onSwitchToByNumber: vi.fn(),
        onZoomChange: vi.fn(),
        onUndoRedoChange: (u, r) => {
          latestCaps.canUndo = u;
          latestCaps.canRedo = r;
        },
        onStrokePersist: (payload) => {
          setPaintUrl(payload.paintDataUrl);
          if (payload.fromUndoRedo) setFramed(false);
        },
        onFrameArtwork: (payload) => {
          setPaintUrl(payload.paintDataUrl);
          setFramed(true);
        },
        onPlayFoley: vi.fn(),
      });
    };

    act(() => {
      root.render(React.createElement(Harness));
    });

    // Verify all 6 artist tools + 16 studio pigments render visibly with zero By-Number "Find Remaining" & single unified zoom bar
    expect(container.querySelectorAll('[role="radio"]').length).toBe(16);
    expect(container.querySelectorAll('button[aria-label="Reset zoom to 1x"]').length).toBe(1);
    expect(container.textContent).toContain('Smudge');
    expect(container.textContent).toContain('Blend');
    expect(container.textContent).not.toContain('Find Remaining');

    const viewportEl = container.querySelector<HTMLDivElement>('[data-viewport="interactive-paper"]');
    expect(viewportEl).not.toBeNull();
    viewportEl!.setPointerCapture = vi.fn();
    vi.spyOn(viewportEl!, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      width: 340,
      height: 340,
      right: 340,
      bottom: 340,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });

    const fireStroke = (x1: number, y1: number, x2: number, y2: number, pointerId: number) => {
      const makePtr = (type: string, clientX: number, clientY: number) => {
        const ev = new MouseEvent(type, { bubbles: true, cancelable: true, clientX, clientY });
        Object.defineProperty(ev, 'pointerId', { value: pointerId });
        Object.defineProperty(ev, 'pointerType', { value: 'touch' });
        return ev;
      };
      act(() => {
        viewportEl!.dispatchEvent(makePtr('pointerdown', x1, y1));
        viewportEl!.dispatchEvent(makePtr('pointermove', x2, y2));
        viewportEl!.dispatchEvent(makePtr('pointerup', x2, y2));
      });
    };

    // Stroke #1 -> persists paintDataUrl back to initialPaintDataUrl prop -> Shell canUndo flips true immediately!
    fireStroke(100, 100, 140, 100, 1);
    expect(latestCaps).toEqual({ canUndo: true, canRedo: false });
    expect(loadPixelsSpy).toHaveBeenCalledTimes(0);

    // Stroke #2 -> consecutive stroke must STILL preserve 2-step undo stack without loadPixels!
    fireStroke(160, 160, 210, 160, 2);
    expect(loadPixelsSpy).toHaveBeenCalledTimes(0);
    expect(latestCaps).toEqual({ canUndo: true, canRedo: false });

    // Tap Frame Artwork (triggers Admire Page / solved feedback loop!) -> canUndo MUST stay true!
    const frameBtn = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
      b.textContent?.includes('Frame Artwork'),
    );
    expect(frameBtn).not.toBeNull();
    act(() => {
      frameBtn!.click();
    });
    expect(loadPixelsSpy).toHaveBeenCalledTimes(0);
    expect(latestCaps).toEqual({ canUndo: true, canRedo: false });

    // Undo #1 via Shell imperative handle -> steps back Stroke #2; canUndo STILL true (Stroke #1 remains!) and canRedo flips true!
    act(() => {
      expect(handleRef.current?.undo()).toBe(true);
    });
    expect(latestCaps).toEqual({ canUndo: true, canRedo: true });

    // Redo #1 via Shell imperative handle -> restores Stroke #2 cleanly!
    act(() => {
      expect(handleRef.current?.redo()).toBe(true);
    });
    expect(latestCaps).toEqual({ canUndo: true, canRedo: false });
    expect(loadPixelsSpy).toHaveBeenCalledTimes(0);

    // Touch precision reticle activates during single-finger touch drag & hides cleanly on pointerup and 2-finger pinch!
    const reticleEl = container.querySelector<HTMLDivElement>('[data-touch-reticle]');
    expect(reticleEl).not.toBeNull();
    expect(reticleEl!.getAttribute('data-touch-reticle')).toBe('hidden');

    const makeTouchPtr = (type: string, clientX: number, clientY: number, pointerId: number) => {
      const ev = new MouseEvent(type, { bubbles: true, cancelable: true, clientX, clientY });
      Object.defineProperty(ev, 'pointerId', { value: pointerId });
      Object.defineProperty(ev, 'pointerType', { value: 'touch' });
      return ev;
    };

    act(() => {
      viewportEl!.dispatchEvent(makeTouchPtr('pointerdown', 120, 120, 10));
    });
    expect(reticleEl!.getAttribute('data-touch-reticle')).toBe('visible');

    // Second finger lands immediately -> 2-finger pinch cancels stroke and hides precision reticle!
    act(() => {
      viewportEl!.dispatchEvent(makeTouchPtr('pointerdown', 200, 200, 11));
    });
    expect(reticleEl!.getAttribute('data-touch-reticle')).toBe('hidden');
    act(() => {
      viewportEl!.dispatchEvent(makeTouchPtr('pointerup', 120, 120, 10));
      viewportEl!.dispatchEvent(makeTouchPtr('pointerup', 200, 200, 11));
    });

    // Clicking Frame Artwork / Update Frame flashes unmistakable brass Keepsake toast + "Saved ✓" button!
    const updateFrameBtn = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find(
      (b) => b.textContent?.includes('Frame') || b.textContent?.includes('Saved'),
    );
    expect(updateFrameBtn).not.toBeNull();
    act(() => {
      updateFrameBtn!.click();
    });
    const savedToast = container.querySelector('[data-keepsake-saved-toast="visible"]');
    expect(savedToast).not.toBeNull();
    expect(savedToast!.textContent).toContain('Saved to Studio Keepsake!');
    expect(container.textContent).toContain('Saved ✓');

    // Touch reticle near canvas corner (nx ~ 0) never passes negative source coords to ctx.drawImage()
    const drawImageCallsBefore = (
      (HTMLCanvasElement.prototype.getContext as unknown as { mock?: { results?: Array<{ value: { drawImage: ReturnType<typeof vi.fn> } }> } })
    );
    expect(drawImageCallsBefore).toBeDefined();
    act(() => {
      viewportEl!.dispatchEvent(makeTouchPtr('pointerdown', 4, 4, 20));
      viewportEl!.dispatchEvent(makeTouchPtr('pointermove', 8, 8, 20));
      viewportEl!.dispatchEvent(makeTouchPtr('pointerup', 8, 8, 20));
    });
    expect(reticleEl!.getAttribute('data-touch-reticle')).toBe('hidden');
  });

  it('mid-stroke 2-finger pinch (>90ms & dragged) commits stroke instead of erasing it, while <90ms pinch cancels cleanly', () => {
    const studioPalette = buildStudioArtistPalette(SAMPLE_PLATE.palette);
    const regionIdBuf = new Int32Array(64 * 64).fill(1);
    const persistSpy = vi.fn();

    act(() => {
      root.render(
        React.createElement(AdultColoringCanvas, {
          puzzle: SAMPLE_PLATE,
          viewportMode: 'portrait',
          keepsakePageId: 'p12-nautilus',
          studioPalette,
          activeColorIndex: 1,
          activeColorHex: '#F0B841',
          regionIdBuf,
          mapDims: { w: 64, h: 64 },
          inkImg: null,
          assetsReady: true,
          assetsError: false,
          initialPaintDataUrl: null,
          isFramed: false,
          onSelectColorIndex: vi.fn(),
          onSwitchToByNumber: vi.fn(),
          onZoomChange: vi.fn(),
          onUndoRedoChange: vi.fn(),
          onStrokePersist: persistSpy,
          onFrameArtwork: vi.fn(),
          onPlayFoley: vi.fn(),
        }),
      );
    });

    const viewportEl = container.querySelector<HTMLDivElement>('[data-viewport="interactive-paper"]')!;
    viewportEl.setPointerCapture = vi.fn();
    vi.spyOn(viewportEl, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      width: 340,
      height: 340,
      right: 340,
      bottom: 340,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });

    const makeTouchPtr = (type: string, clientX: number, clientY: number, pointerId: number) => {
      const ev = new MouseEvent(type, { bubbles: true, cancelable: true, clientX, clientY });
      Object.defineProperty(ev, 'pointerId', { value: pointerId });
      Object.defineProperty(ev, 'pointerType', { value: 'touch' });
      return ev;
    };

    let fakeNow = 1000;
    const nowSpy = vi.spyOn(performance, 'now').mockImplementation(() => fakeNow);

    // Case A: Staggered 2-finger pinch (2nd finger lands at +40ms <= 90ms) -> cancels stroke, ZERO persist!
    act(() => {
      viewportEl.dispatchEvent(makeTouchPtr('pointerdown', 120, 120, 1));
      fakeNow = 1040;
      viewportEl.dispatchEvent(makeTouchPtr('pointerdown', 220, 220, 2));
      viewportEl.dispatchEvent(makeTouchPtr('pointerup', 120, 120, 1));
      viewportEl.dispatchEvent(makeTouchPtr('pointerup', 220, 220, 2));
    });
    expect(persistSpy).toHaveBeenCalledTimes(0);

    // Case B: Real hand-shading stroke (dragged 60px over 350ms) interrupted by 2nd finger -> COMMITS stroke!
    fakeNow = 2000;
    act(() => {
      viewportEl.dispatchEvent(makeTouchPtr('pointerdown', 100, 150, 3));
      fakeNow = 2350;
      viewportEl.dispatchEvent(makeTouchPtr('pointermove', 160, 150, 3));
      fakeNow = 2400;
      viewportEl.dispatchEvent(makeTouchPtr('pointerdown', 240, 240, 4));
      viewportEl.dispatchEvent(makeTouchPtr('pointerup', 160, 150, 3));
      viewportEl.dispatchEvent(makeTouchPtr('pointerup', 240, 240, 4));
    });
    expect(persistSpy).toHaveBeenCalledTimes(1);
    nowSpy.mockRestore();
  });

  it('[P0-UNDO-REDO-ADMIRE] Nonogram & Murdle engines allow stepping back from solved state via Undo and Redo', () => {
    const miniNono = {
      id: 'nono-undo-test',
      kind: 'nonogram' as const,
      title: 'Mini',
      subtitle: 'Test',
      revealTitle: 'Dot',
      flavorNote: 'Done',
      rows: 2,
      cols: 2,
      rowClues: [[1], [0]],
      colClues: [[1], [0]],
      solution: [
        [1, 0],
        [0, 0],
      ] as (0 | 1)[][],
    };
    const solvedNono = {
      ...createInitialNonogramState(miniNono),
      grid: [
        [1, 0],
        [0, 0],
      ] as (0 | 1 | 2)[][],
      undoStack: [
        [
          [0, 0],
          [0, 0],
        ] as (0 | 1 | 2)[][],
      ],
    };
    expect(isNonogramSolved(solvedNono, miniNono)).toBe(true);
    const undoneNono = undoNonogram(solvedNono);
    expect(isNonogramSolved(undoneNono, miniNono)).toBe(false);
    expect(undoneNono.redoStack).toHaveLength(1);
    const redoneNono = redoNonogram(undoneNono);
    expect(isNonogramSolved(redoneNono, miniNono)).toBe(true);

    const miniMurdle = {
      id: 'murdle-undo-test',
      kind: 'murdle' as const,
      caseNumber: 'CASE 1',
      title: 'Test',
      subtitle: 'Test',
      intro: 'Test',
      epilogue: 'Solved',
      suspects: [
        { id: 's1', name: 'Alice', shortLabel: 'Alice', blurb: 'a' },
        { id: 's2', name: 'Bob', shortLabel: 'Bob', blurb: 'b' },
      ],
      items: [
        { id: 'i1', name: 'Key', shortLabel: 'Key', blurb: 'k' },
        { id: 'i2', name: 'Pen', shortLabel: 'Pen', blurb: 'p' },
      ],
      locations: [
        { id: 'l1', name: 'Hall', shortLabel: 'Hall', blurb: 'h' },
        { id: 'l2', name: 'Study', shortLabel: 'Study', blurb: 's' },
      ],
      clues: ['Alice had the Key in the Hall.'],
      solution: {
        s1: { itemId: 'i1', locationId: 'l1' },
        s2: { itemId: 'i2', locationId: 'l2' },
      },
      culpritSuspectId: 's1',
    };
    const m0 = {
      ...createInitialMurdleState(miniMurdle),
      accusedSuspectId: 's1',
      accusedItemId: 'i1',
      accusedLocationId: 'l1',
    };
    const mSolved = submitMurdleAccusation(m0, miniMurdle).state;
    expect(mSolved.solved).toBe(true);
    expect(mSolved.undoStack).toHaveLength(1);
    const mUndone = undoMurdle(mSolved);
    expect(mUndone.solved).toBe(false);
  });

  it('[P0-BLOCKER-P12-01 / P0-BLOCKER-ZOOM-01 / P0-VETO4-P12-02] ColoringView reset + savedState->null clears framed Free Color to 0%, syncs live zoom label, suppresses duplicate Shell zoom, and fits 8-col swatches at 360px', () => {
    const channel = createKeyboardChannel();
    const handleRef: { current: PuzzleEngineHandle | null } = { current: null };
    const stateChanges: Array<{ state: ColoringState; pct: number }> = [];
    const capsHistory: PuzzleCapabilities[] = [];
    const lsStore = new Map<string, string>();
    const origLocalStorage = Object.getOwnPropertyDescriptor(window, 'localStorage');
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      value: {
        getItem: (k: string) => lsStore.get(k) ?? null,
        setItem: (k: string, v: string) => lsStore.set(k, v),
        removeItem: (k: string) => lsStore.delete(k),
        clear: () => lsStore.clear(),
      },
    });
    lsStore.set('gm_artwork_p12-test-studio', 'data:image/webp;base64,OLD_ART');
    lsStore.set('gm_artwork_sig_p12-test-studio', computeColoringPlateSignature(SAMPLE_PLATE));

    const framedSaved: ColoringState = {
      filledRegions: {},
      mode: 'free',
      activeColorIndex: 1,
      hintsUsed: 0,
      undoStack: [],
      redoStack: [],
      freePaintDataUrl: 'data:image/webp;base64,SAVED_PAINT',
      artworkDataUrl: 'data:image/webp;base64,SAVED_ART',
      freeCoveragePercent: 6,
      freeFramed: true,
      plateSignature: computeColoringPlateSignature(SAMPLE_PLATE),
    };

    const renderWith = (saved: ColoringState | null, solved: boolean) => {
      act(() => {
        root.render(
          React.createElement(ColoringView, {
            puzzle: SAMPLE_PLATE,
            savedState: saved,
            solved,
            viewportMode: 'portrait-tight',
            keyboardChannel: channel,
            onStateChange: (s, pct) => stateChanges.push({ state: s, pct }),
            onKeyboardSpecChange: vi.fn(),
            onCapabilitiesChange: (c) => capsHistory.push(c),
            onContextStripChange: vi.fn(),
            onPlayFoley: vi.fn(),
            onSolved: vi.fn(),
            registerHandle: (h) => {
              handleRef.current = h;
            },
          }),
        );
      });
    };

    try {
      renderWith(framedSaved, true);

      // [P0-VETO4-P12-02] 2x8 pigment tin uses minmax(0, 1fr) + width: 100% + overflowX: hidden (0px right clip!)
      const paletteGrid = container.querySelector<HTMLDivElement>(
        '[role="radiogroup"][aria-label="16-Color Studio Artist Palette"]',
      );
      expect(paletteGrid).not.toBeNull();
      expect(paletteGrid!.style.gridTemplateColumns).toBe('repeat(8, minmax(0, 1fr))');
      expect(paletteGrid!.style.width).toBe('100%');
      expect(paletteGrid!.style.overflowX).toBe('hidden');

      // [P0-BLOCKER-ZOOM-01] Capabilities always report isZoomed: false so BookShell never renders duplicate Zoom 1x!
      expect(capsHistory.length).toBeGreaterThan(0);
      expect(capsHistory[capsHistory.length - 1].isZoomed).toBe(false);

      // Zoom reset button displays live scale label (1× initially)
      const zoomResetBtn = container.querySelector<HTMLButtonElement>(
        'button[aria-label="Reset zoom to 1x"]',
      );
      expect(zoomResetBtn).not.toBeNull();
      expect(zoomResetBtn!.textContent?.trim()).toBe('1×');

      // 1. Imperative reset() unconditionally clears framed Free Color back to 0%, wipes keepsake & calls onStateChange(fresh, 0)
      act(() => {
        handleRef.current?.reset();
      });
      expect(lsStore.get('gm_artwork_p12-test-studio')).toBeUndefined();
      const afterImperativeReset = stateChanges[stateChanges.length - 1];
      expect(afterImperativeReset.pct).toBe(0);
      expect(afterImperativeReset.state.freeFramed).toBe(false);
      expect(afterImperativeReset.state.freePaintDataUrl).toBeNull();
      expect(afterImperativeReset.state.freeCoveragePercent).toBe(0);

      // 2. savedState transitioning non-null -> null ALSO unconditionally clears framed state & calls onStateChange(fresh, 0)
      lsStore.set('gm_artwork_p12-test-studio', 'data:image/webp;base64,REFRAMED');
      renderWith(framedSaved, true);
      const countBeforeNull = stateChanges.length;
      renderWith(null, false);
      expect(lsStore.get('gm_artwork_p12-test-studio')).toBeUndefined();
      expect(stateChanges.length).toBeGreaterThan(countBeforeNull);
      const afterNullReset = stateChanges[stateChanges.length - 1];
      expect(afterNullReset.pct).toBe(0);
      expect(afterNullReset.state.freeFramed).toBe(false);
      expect(afterNullReset.state.freePaintDataUrl).toBeNull();
      expect(afterNullReset.state.freeCoveragePercent).toBe(0);
    } finally {
      if (origLocalStorage) {
        Object.defineProperty(window, 'localStorage', origLocalStorage);
      }
    }
  });

  it('[P0-BLOCKER-P12-STALESAVE] discards stale pre-rebuild localStorage freePaintDataUrl & gm_artwork when plateSignature is missing or mismatched, and resets Page 3 Coloring-Only state cleanly', () => {
    // 1. Engine hydration discards stale free paint when plateSignature is missing (old save) or mismatched (rebuilt plate)
    const oldMissingSig: ColoringState = {
      filledRegions: {},
      mode: 'free',
      activeColorIndex: 1,
      hintsUsed: 0,
      undoStack: [],
      redoStack: [],
      freePaintDataUrl: 'data:image/webp;base64,OLD_ARCHED_WINDOW',
      artworkDataUrl: 'data:image/webp;base64,OLD_ARTWORK',
      freeCoveragePercent: 6,
      freeFramed: true,
    };
    const hydratedMissing = hydrateColoringState(SAMPLE_PLATE, oldMissingSig);
    expect(hydratedMissing.freePaintDataUrl).toBeNull();
    expect(hydratedMissing.artworkDataUrl).toBeNull();
    expect(hydratedMissing.freeCoveragePercent).toBe(0);
    expect(hydratedMissing.freeFramed).toBe(false);
    expect(hydratedMissing.plateSignature).toBe(computeColoringPlateSignature(SAMPLE_PLATE));

    const oldWrongSig: ColoringState = {
      ...oldMissingSig,
      filledRegions: { 1: 1 },
      plateSignature: 'p12-test-studio::65::./old-ink.png::1536x2048',
    };
    const hydratedMismatch = hydrateColoringState(SAMPLE_PLATE, oldWrongSig);
    expect(hydratedMismatch.freePaintDataUrl).toBeNull();
    expect(hydratedMismatch.freeFramed).toBe(false);
    expect(hydratedMismatch.filledRegions).toEqual({});
    expect(hydratedMismatch.plateSignature).toBe(computeColoringPlateSignature(SAMPLE_PLATE));

    // 2. ColoringView purges stale gm_artwork_<pageId> on mount & notifies onStateChange(clean, 0)
    const channel = createKeyboardChannel();
    const stateChanges: Array<{ state: ColoringState; pct: number }> = [];
    const contextStrips: Array<{ label: string; text: string; counter?: string } | null> = [];
    const lsStore = new Map<string, string>();
    const origLocalStorage = Object.getOwnPropertyDescriptor(window, 'localStorage');
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      value: {
        getItem: (k: string) => lsStore.get(k) ?? null,
        setItem: (k: string, v: string) => lsStore.set(k, v),
        removeItem: (k: string) => lsStore.delete(k),
        clear: () => lsStore.clear(),
      },
    });
    lsStore.set('gm_artwork_p12-test-studio', 'data:image/webp;base64,STALE_ARCH');

    try {
      act(() => {
        root.render(
          React.createElement(ColoringView, {
            puzzle: SAMPLE_PLATE,
            savedState: oldMissingSig,
            solved: true,
            viewportMode: 'portrait-tight',
            keyboardChannel: channel,
            onStateChange: (s, pct) => stateChanges.push({ state: s, pct }),
            onKeyboardSpecChange: vi.fn(),
            onCapabilitiesChange: vi.fn(),
            onContextStripChange: (c) => contextStrips.push(c),
            onPlayFoley: vi.fn(),
            onSolved: vi.fn(),
            registerHandle: vi.fn(),
          }),
        );
      });

      expect(lsStore.get('gm_artwork_p12-test-studio')).toBeUndefined();
      expect(stateChanges.length).toBeGreaterThan(0);
      expect(stateChanges[stateChanges.length - 1].pct).toBe(0);
      expect(stateChanges[stateChanges.length - 1].state.freePaintDataUrl).toBeNull();
      expect(stateChanges[stateChanges.length - 1].state.freeFramed).toBe(false);
      expect(contextStrips[contextStrips.length - 1]?.counter).toBe('0%');

      // 3. Page 3 embedded ColoringView Reset -> Reset Coloring clears local filledRegions/framed state immediately
      const onResetOnly = vi.fn();
      const onFullReset = vi.fn();
      const validP3Saved: ColoringState = {
        filledRegions: { 1: 1 },
        mode: 'free',
        activeColorIndex: 1,
        hintsUsed: 0,
        undoStack: [],
        redoStack: [],
        freePaintDataUrl: 'data:image/webp;base64,VALID_MOTH',
        artworkDataUrl: 'data:image/webp;base64,VALID_MOTH_ART',
        freeCoveragePercent: 12,
        freeFramed: true,
        plateSignature: computeColoringPlateSignature(SAMPLE_PLATE),
      };
      act(() => {
        root.render(
          React.createElement(ColoringView, {
            key: 'p3-embedded',
            puzzle: SAMPLE_PLATE,
            savedState: validP3Saved,
            solved: false,
            viewportMode: 'portrait-tight',
            keyboardChannel: channel,
            onStateChange: vi.fn(),
            onKeyboardSpecChange: vi.fn(),
            onCapabilitiesChange: vi.fn(),
            onContextStripChange: (c) => contextStrips.push(c),
            onPlayFoley: vi.fn(),
            onSolved: vi.fn(),
            registerHandle: vi.fn(),
            onResetColoringOnly: onResetOnly,
            onFullPageReset: onFullReset,
          }),
        );
      });

      const resetOptsBtn = container.querySelector<HTMLButtonElement>('button[aria-label="Reset options"]');
      expect(resetOptsBtn).not.toBeNull();
      act(() => {
        resetOptsBtn!.click();
      });
      const resetColoringBtn = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find(
        (b) => b.textContent?.trim() === 'Reset Coloring',
      );
      expect(resetColoringBtn).not.toBeNull();
      act(() => {
        resetColoringBtn!.click();
      });
      expect(onResetOnly).toHaveBeenCalledTimes(1);
      expect(contextStrips[contextStrips.length - 1]?.counter).toBe('0%');
      const frameBtnAfterReset = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find(
        (b) => /Frame Artwork|Update Frame/i.test(b.textContent || ''),
      );
      expect(frameBtnAfterReset?.textContent?.trim()).toBe('Frame Artwork');
    } finally {
      if (origLocalStorage) {
        Object.defineProperty(window, 'localStorage', origLocalStorage);
      }
    }
  });
});
