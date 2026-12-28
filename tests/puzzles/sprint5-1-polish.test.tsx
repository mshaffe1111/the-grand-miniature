// @vitest-environment jsdom
/**
 * Sprint 5.1 Round 41A Regression Locks (`sprint-5-0.5.1`)
 *
 * Certifies:
 *  1. [P1-MAJOR-VOL04-P03-COLOR-WIPE]:
 *     - Free Color painted pixels survive Frame Artwork, Free -> By # -> Free toggles,
 *       viewport resizes (portrait -> portrait-tight -> landscape), and React.StrictMode
 *       cold remount hydration from initialPaintDataUrl!
 *     - Switching Free -> By # after framing NEVER falsely flashes "MASTERPIECE" / "100%"
 *       when By # regions are 0% filled.
 *     - Explicit reset wipes cleanly back to 0%.
 *  2. [P1-MAJOR-VOL04-P04-COPY-BLEED]:
 *     - Vol. 4 Viaduct Bridges (`v4-p03-clockwork-bridges`) uses railway piers/spans copy
 *       and Vol. 4 revealToast (ZERO "GEARS", "CLOCKWORK BRIDGES", or "pocket watch"!).
 *     - Vol. 4 Berth Lanterns (`v4-p09-lantern-gallery`) & Dining-Car Jumble
 *       (`v4-p12-clockwork-jumble`) use Midnight Express world copy cleanly.
 *  3. [P2-POLISH-VOL04-P03-SWATCH-WIDTH]:
 *     - 8-column pigment swatch grid uses `columnGap: 1px` & `0px` side padding so all
 *       16 swatches measure >= 44x44px at 390x844 (364-366px inner width -> 44.6-44.9px!).
 */

import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  ClockworkBridgesData,
  ClockworkJumbleData,
  ColoringPlateData,
  LanternGalleryData,
  PuzzleEngineHandle,
  RebusData,
  WordSearchData,
} from '../../src/contracts';
import { createKeyboardChannel } from '../../src/shell/keyboardChannel';
import { ColoringView } from '../../src/puzzles/coloring/ColoringView';
import { BrushStudioSurface } from '../../src/puzzles/coloring/brushEngine';
import { computeColoringPlateSignature, type ColoringState } from '../../src/puzzles/coloring/engine';
import { ClockworkBridgesView } from '../../src/puzzles/clockwork-bridges/ClockworkBridgesView';
import { LanternGalleryView } from '../../src/puzzles/lantern-gallery/LanternGalleryView';
import { ClockworkJumbleView } from '../../src/puzzles/clockwork-jumble/ClockworkJumbleView';
import {
  createInitialJumbleState,
  getClockworkJumbleSeedPool,
} from '../../src/puzzles/clockwork-jumble/engine';
import { RebusView } from '../../src/puzzles/rebus/RebusView';
import { createInitialRebusState } from '../../src/puzzles/rebus/engine';
import { clampTwinCamera, computeTwinPlateGeometry } from '../../src/puzzles/spot-the-difference/engine';
import { WordSearchView } from '../../src/puzzles/word-search/WordSearchView';
import vol4BridgesRaw from '../../public/puzzles/vol4/v4-p03-clockwork-bridges.json';
import vol4LanternsRaw from '../../public/puzzles/vol4/v4-p09-lantern-gallery.json';
import vol4JumbleRaw from '../../public/puzzles/vol4/v4-p12-clockwork-jumble.json';
import vol4RebusRaw from '../../public/puzzles/vol4/v4-p13-rebus.json';
import vol4WordSearchRaw from '../../public/puzzles/vol4/v4-p08-word-search.json';
import vol3WordSearchRaw from '../../public/puzzles/vol3/v3-p12-word-search.json';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

interface StripSnap {
  label: string;
  text: string;
  counter?: string;
}

const TINY_PLATE: ColoringPlateData = {
  id: 'v4-p03-locomotive-plate',
  kind: 'coloring',
  title: 'The Art Deco Express Crest',
  subtitle: 'Enamel the winged locomotive crest.',
  width: 16,
  height: 16,
  inkOverlayUrl: '/test-ink.png',
  regionMapUrl: '/test-regions.png',
  palette: [
    { index: 1, name: 'Express Crimson', hex: '#B8293D' },
    { index: 2, name: 'Alpine Cobalt', hex: '#1D4E89' },
    { index: 3, name: 'Antique Brass', hex: '#C9A045' },
    { index: 4, name: 'Verdigris Teal', hex: '#1A6B6A' },
    { index: 5, name: 'Forest Emerald', hex: '#266541' },
    { index: 6, name: 'Walnut Umber', hex: '#6B4423' },
    { index: 7, name: 'Royal Plum', hex: '#6A2E5F' },
    { index: 8, name: 'Slate Indigo', hex: '#2F4858' },
  ],
  regions: [
    { id: 1, targetColorIndex: 1, labelX: 0.25, labelY: 0.25, maxInscribedRadiusPx: 6, areaPx: 64 },
    { id: 2, targetColorIndex: 2, labelX: 0.75, labelY: 0.75, maxInscribedRadiusPx: 6, areaPx: 64 },
  ],
};

describe('Sprint 5.1 Round 41A Regression Locks', () => {
  let host: HTMLDivElement | null = null;
  let root: Root | null = null;

  const mountNode = (el: React.ReactElement) => {
    if (!host) {
      host = document.createElement('div');
      document.body.appendChild(host);
    }
    if (!root) {
      root = createRoot(host);
    }
    act(() => {
      root!.render(el);
    });
    return host;
  };

  afterEach(() => {
    if (root) {
      act(() => {
        root!.unmount();
      });
      root = null;
    }
    if (host) {
      host.remove();
      host = null;
    }
    vi.restoreAllMocks();
  });

  describe('[P1-MAJOR-VOL04-P03-COLOR-WIPE] & [P2-POLISH-VOL04-P03-SWATCH-WIDTH]', () => {
    const OrigImage = globalThis.Image;
    let paintedStore: Uint8ClampedArray;
    let imgLoadsCount = 0;

    beforeEach(() => {
      paintedStore = new Uint8ClampedArray(16 * 16 * 4);
      imgLoadsCount = 0;

      class MockImage {
        crossOrigin = '';
        naturalWidth = 16;
        naturalHeight = 16;
        onload: (() => void) | null = null;
        onerror: (() => void) | null = null;
        private _src = '';
        get src() {
          return this._src;
        }
        set src(val: string) {
          this._src = val;
          imgLoadsCount++;
          const delay = val.startsWith('data:image/') ? 12 : 0;
          window.setTimeout(() => {
            this.onload?.();
          }, delay);
        }
      }
      globalThis.Image = MockImage as unknown as typeof Image;

      vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => {
        let lastDrawnSrc = '';
        return {
          imageSmoothingEnabled: false,
          globalCompositeOperation: 'source-over',
          globalAlpha: 1,
          fillStyle: '#fff',
          strokeStyle: '#000',
          lineWidth: 1,
          lineJoin: 'round',
          lineCap: 'round',
          miterLimit: 2,
          font: '',
          textAlign: 'center',
          textBaseline: 'middle',
          shadowColor: 'transparent',
          shadowBlur: 0,
          save: () => {},
          restore: () => {},
          scale: () => {},
          clearRect: () => {},
          fillRect: () => {},
          beginPath: () => {},
          closePath: () => {},
          arc: () => {},
          moveTo: () => {},
          lineTo: () => {},
          fill: () => {},
          stroke: () => {},
          clip: () => {},
          strokeText: () => {},
          fillText: () => {},
          createRadialGradient: () => ({ addColorStop: () => {} }),
          drawImage: (src: unknown) => {
            if (src && typeof src === 'object' && 'src' in src) {
              lastDrawnSrc = String((src as { src: string }).src);
            }
          },
          createImageData: (cw: number, ch: number) => ({
            width: cw,
            height: ch,
            data: new Uint8ClampedArray(cw * ch * 4),
          }),
          putImageData: (imgData: ImageData) => {
            if (imgData?.data && imgData.data.length === paintedStore.length) {
              paintedStore.set(imgData.data);
            }
          },
          getImageData: (_x: number, _y: number, cw: number, ch: number) => {
            const data = new Uint8ClampedArray(cw * ch * 4);
            if (lastDrawnSrc.includes('test-regions')) {
              for (let y = 0; y < ch; y++) {
                for (let x = 0; x < cw; x++) {
                  const p = (y * cw + x) * 4;
                  data[p + 2] = y < ch / 2 ? 1 : 2;
                  data[p + 3] = 255;
                }
              }
            } else if (lastDrawnSrc.startsWith('data:image/')) {
              for (let y = 2; y < 10; y++) {
                for (let x = 2; x < 10; x++) {
                  const p = (y * cw + x) * 4;
                  data[p] = 184;
                  data[p + 1] = 41;
                  data[p + 2] = 61;
                  data[p + 3] = 220;
                }
              }
            } else {
              for (let y = 0; y < ch; y++) {
                for (let x = 0; x < cw; x++) {
                  const p = (y * cw + x) * 4;
                  const isEdge = x === 0 || y === 0 || x === cw - 1 || y === ch - 1;
                  data[p + 3] = isEdge ? 255 : 0;
                }
              }
            }
            return { width: cw, height: ch, data };
          },
        } as unknown as CanvasRenderingContext2D;
      });

      vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue(
        'data:image/webp;base64,MOCKPAINTDATAURL',
      );
    });

    afterEach(() => {
      globalThis.Image = OrigImage;
    });

    it('preserves Free Color strokes under React.StrictMode across Frame Artwork, Free -> By # -> Free, and viewport resizes (zero 0% wipe, zero false MASTERPIECE 100%)', async () => {
      const channel = createKeyboardChannel();
      const strips: StripSnap[] = [];
      let latestHandle: PuzzleEngineHandle | null = null;
      const savedSig = computeColoringPlateSignature(TINY_PLATE);
      const initialSaved: ColoringState = {
        filledRegions: {},
        mode: 'free',
        activeColorIndex: 1,
        hintsUsed: 0,
        undoStack: [],
        redoStack: [],
        freePaintDataUrl: 'data:image/webp;base64,SAVEDSTROKE',
        artworkDataUrl: 'data:image/webp;base64,SAVEDART',
        freeCoveragePercent: 25,
        freeFramed: false,
        plateSignature: savedSig,
      };

      const onStateChange = vi.fn();
      const buildEl = (solved: boolean, viewportMode: 'portrait' | 'portrait-tight' | 'landscape') => (
        <React.StrictMode>
          <ColoringView
            puzzle={TINY_PLATE}
            savedState={initialSaved}
            solved={solved}
            viewportMode={viewportMode}
            keyboardChannel={channel}
            onStateChange={onStateChange}
            onKeyboardSpecChange={vi.fn()}
            onCapabilitiesChange={vi.fn()}
            onContextStripChange={(s) => { if (s) strips.push(s); }}
            onPlayFoley={vi.fn()}
            onSolved={vi.fn()}
            registerHandle={(h) => {
              latestHandle = h;
            }}
            keepsakePageId="v4-p03-dot-to-dot-locomotive"
          />
        </React.StrictMode>
      );

      const container = mountNode(buildEl(false, 'portrait'));

      // 1. Wait for async PNG asset load -> setAssetsReady(true) -> StrictMode dataURL hydration
      await act(async () => {
        await new Promise((r) => window.setTimeout(r, 25));
      });
      await act(async () => {
        await new Promise((r) => window.setTimeout(r, 40));
      });
      expect(container.textContent).toMatch(/16 Pigments · [1-9]\d*%/);
      const loadsAfterHydrate = imgLoadsCount;

      // 2. Click "Frame Artwork" and flip external solved=true -> PNG assets MUST NOT reload!
      const frameBtn = Array.from(container.querySelectorAll('button')).find((b) =>
        /Frame Artwork/i.test(b.textContent ?? ''),
      );
      expect(frameBtn).toBeTruthy();
      act(() => {
        frameBtn!.click();
      });
      mountNode(buildEl(true, 'portrait'));
      await act(async () => {
        await new Promise((r) => window.setTimeout(r, 25));
      });
      expect(imgLoadsCount).toBe(loadsAfterHydrate);

      // 3. Toggle Free -> By # -> MUST NOT flash MASTERPIECE / 100% (0/2 regions filled!)
      strips.length = 0;
      const byNumBtn = container.querySelector(
        'button[aria-label="Switch to By Number mode"]',
      ) as HTMLButtonElement | null;
      expect(byNumBtn).toBeTruthy();
      act(() => {
        byNumBtn!.click();
      });
      expect(strips.some((s) => s.label === 'MASTERPIECE' || s.counter === '100%')).toBe(false);

      // 4. Toggle By # -> Free -> live full-res surface survives synchronously with > 0%!
      act(() => {
        channel.emit({ type: 'coloring-mode', mode: 'free' });
      });
      expect(container.textContent).toMatch(/16 Pigments · [1-9]\d*%/);
      expect(container.textContent).not.toContain('16 Pigments · 0%');

      // 5. Resize portrait -> portrait-tight -> landscape -> portrait -> strokes survive intact!
      for (const mode of ['portrait-tight', 'landscape', 'portrait'] as const) {
        mountNode(buildEl(true, mode));
      }
      expect(container.textContent).toMatch(/16 Pigments · [1-9]\d*%/);

      // 6. Verify [P2-POLISH-VOL04-P03-SWATCH-WIDTH]: 8-col grid leaves >= 44.6px/swatch at 390px!
      const paletteGrid = container.querySelector(
        '[role="radiogroup"][aria-label="16-Color Studio Artist Palette"]',
      ) as HTMLElement | null;
      expect(paletteGrid).toBeTruthy();
      expect(paletteGrid!.style.columnGap).toBe('1px');
      expect(paletteGrid!.style.paddingLeft).toBe('0px');
      expect(paletteGrid!.style.paddingRight).toBe('0px');
      const swatches = paletteGrid!.querySelectorAll('button[role="radio"]');
      expect(swatches.length).toBe(16);
      expect((swatches[0] as HTMLElement).style.minHeight).toBe('44px');

      // 7. Explicit reset wipes cleanly back to 0%
      act(() => {
        latestHandle?.reset();
      });
      expect(container.textContent).toContain('16 Pigments · 0%');
    });

    it('BrushStudioSurface.hasPaintedPixels detects strokes and clears cleanly', () => {
      const surface = new BrushStudioSurface(16, 16, null, null);
      expect(surface.hasPaintedPixels()).toBe(false);
      surface.beginStroke(8, 8, {
        medium: 'pencil',
        size: 'med',
        colorHex: '#B8293D',
        insideLines: false,
      });
      surface.commitStroke();
      expect(surface.hasPaintedPixels()).toBe(true);
      surface.clear();
      expect(surface.hasPaintedPixels()).toBe(false);
    });
  });

  describe('[P1-MAJOR-VOL04-P04-COPY-BLEED] Midnight Express World Integrity', () => {
    it('Vol. 4 Viaduct Bridges uses railway piers/spans copy (ZERO GEARS, CLOCKWORK BRIDGES, or pocket watch!)', () => {
      const channel = createKeyboardChannel();
      const bridgesPuzzle = (vol4BridgesRaw as unknown as { boards: ClockworkBridgesData[] }).boards[0];
      const strips: StripSnap[] = [];

      const container = mountNode(
        <ClockworkBridgesView
          key="play-v4"
          puzzle={bridgesPuzzle}
          savedState={null}
          solved={false}
          viewportMode="portrait"
          keyboardChannel={channel}
          onStateChange={vi.fn()}
          onKeyboardSpecChange={vi.fn()}
          onCapabilitiesChange={vi.fn()}
          onContextStripChange={(s) => { if (s) strips.push(s); }}
          onPlayFoley={vi.fn()}
          onSolved={vi.fn()}
          registerHandle={vi.fn()}
        />,
      );

      const latestPlay = strips[strips.length - 1];
      expect(latestPlay.label).toContain('VIADUCT');
      expect(latestPlay.label).not.toMatch(/GEARS|CLOCKWORK/i);
      expect(latestPlay.text).toMatch(/pier|viaduct/i);
      expect(latestPlay.text).not.toMatch(/brass gears|pocket watch/i);
      expect(container.textContent).toContain('piers braced');
      expect(container.textContent).not.toMatch(/gears matched|pocket watch/i);

      // Solved state: must show Vol. 4 viaduct revealToast & VIADUCT BRIDGES (NEVER pocket watch!)
      const solvedBridges: Record<string, 1 | 2> = {};
      for (const sb of bridgesPuzzle.solutionBridges) {
        const a = Math.min(sb.from, sb.to);
        const b = Math.max(sb.from, sb.to);
        solvedBridges[`${a}-${b}`] = sb.count;
      }
      strips.length = 0;
      const solvedContainer = mountNode(
        <ClockworkBridgesView
          key="solved-v4"
          puzzle={bridgesPuzzle}
          savedState={{
            bridges: solvedBridges,
            undoStack: [],
            redoStack: [],
            hintsUsed: 0,
            replayIndex: 0,
            boardId: bridgesPuzzle.id,
          }}
          solved={true}
          viewportMode="portrait"
          keyboardChannel={channel}
          onStateChange={vi.fn()}
          onKeyboardSpecChange={vi.fn()}
          onCapabilitiesChange={vi.fn()}
          onContextStripChange={(s) => { if (s) strips.push(s); }}
          onPlayFoley={vi.fn()}
          onSolved={vi.fn()}
          registerHandle={vi.fn()}
        />,
      );
      const latestSolved = strips[strips.length - 1];
      expect(latestSolved.label).toContain('VIADUCT BRIDGES');
      expect(latestSolved.label).not.toContain('CLOCKWORK BRIDGES');
      expect(latestSolved.text).toContain('viaduct piers');
      expect(solvedContainer.textContent).toContain('viaduct piers');
      expect(solvedContainer.textContent).not.toMatch(/pocket watch|brass web/i);
    });

    it('Vol. 4 Berth Lanterns & Dining-Car Jumble speak Midnight Express copy with zero brass-gear/gallery bleed', () => {
      const channel = createKeyboardChannel();
      const lanternPuzzle = (vol4LanternsRaw as unknown as { boards: LanternGalleryData[] }).boards[0];
      const lanternStrips: StripSnap[] = [];
      const lanternContainer = mountNode(
        <LanternGalleryView
          key="v4-lanterns"
          puzzle={lanternPuzzle}
          savedState={null}
          solved={false}
          viewportMode="portrait"
          keyboardChannel={channel}
          onStateChange={vi.fn()}
          onKeyboardSpecChange={vi.fn()}
          onCapabilitiesChange={vi.fn()}
          onContextStripChange={(s) => { if (s) lanternStrips.push(s); }}
          onPlayFoley={vi.fn()}
          onSolved={vi.fn()}
          registerHandle={vi.fn()}
        />,
      );
      expect(lanternStrips[lanternStrips.length - 1].label).toContain('BERTH LANTERNS');
      expect(lanternStrips[lanternStrips.length - 1].text).toMatch(/sleeper berths|compartment/i);
      expect(lanternContainer.textContent).toContain('berth lamps lit');
      const gridEl = lanternContainer.querySelector('[role="grid"]');
      expect(gridEl?.getAttribute('aria-label')).toContain('sleeper-car berth grid');
      expect(gridEl?.getAttribute('aria-label')).not.toContain('lantern gallery');
      expect(lanternContainer.innerHTML).toContain('Sleeper-car mahogany partition');
      expect(lanternContainer.innerHTML).not.toContain('Stone gallery pillar');

      // Solved portrait-tight & landscape check ([P0-VETO4-VOL04-P10-SOLVED-CLIP]): concise strip + compact solved rail
      const solvedCells = lanternPuzzle.grid.map((row) => Array.from(row).map(() => 'empty' as const));
      const solvedGrid: ('empty' | 'lantern' | 'mark-dark')[][] = solvedCells.map((r) => [...r]);
      for (const [r, c] of lanternPuzzle.solutionLanterns) {
        solvedGrid[r][c] = 'lantern';
      }
      lanternStrips.length = 0;
      const solvedTight = mountNode(
        <LanternGalleryView
          key="v4-lanterns-solved-tight"
          puzzle={lanternPuzzle}
          savedState={{
            cells: solvedGrid,
            tool: 'lantern',
            undoStack: [],
            redoStack: [],
            hintsUsed: 0,
            replayIndex: 0,
            boardId: lanternPuzzle.id,
          }}
          solved={true}
          viewportMode="portrait-tight"
          keyboardChannel={channel}
          onStateChange={vi.fn()}
          onKeyboardSpecChange={vi.fn()}
          onCapabilitiesChange={vi.fn()}
          onContextStripChange={(s) => { if (s) lanternStrips.push(s); }}
          onPlayFoley={vi.fn()}
          onSolved={vi.fn()}
          registerHandle={vi.fn()}
        />,
      );
      const solvedStrip = lanternStrips[lanternStrips.length - 1];
      expect(solvedStrip.label).toContain('BERTH LANTERNS');
      expect(solvedStrip.text.length).toBeLessThanOrEqual(48);
      expect(solvedTight.querySelector('[data-dark-left]')).toBeNull();
      expect(solvedTight.textContent).toContain('Eleven brass berth lamps lit cleanly');

      const jumblePuzzle = (vol4JumbleRaw as unknown as { boards: ClockworkJumbleData[] }).boards[0];
      const jumbleStrips: StripSnap[] = [];
      mountNode(
        <ClockworkJumbleView
          key="v4-jumble"
          puzzle={jumblePuzzle}
          savedState={null}
          solved={false}
          viewportMode="portrait"
          keyboardChannel={channel}
          onStateChange={vi.fn()}
          onKeyboardSpecChange={vi.fn()}
          onCapabilitiesChange={vi.fn()}
          onContextStripChange={(s) => { if (s) jumbleStrips.push(s); }}
          onPlayFoley={vi.fn()}
          onSolved={vi.fn()}
          registerHandle={vi.fn()}
        />,
      );
      expect(jumbleStrips[jumbleStrips.length - 1].text).toContain('dining-car');
      expect(jumbleStrips[jumbleStrips.length - 1].text).not.toMatch(/circled gears|brass gears/i);
    });

    it('[P1-MAJOR-VOL04-P09-MISSING-CLUES] Word Search Adult Clues renders handcrafted inline clues on Vol. 4 and Conservatory clues on Vol. 3 (ZERO "Starts" fallbacks!)', () => {
      const channel = createKeyboardChannel();
      for (const [key, raw, expectedSnippet] of [
        ['v4-ws', vol4WordSearchRaw as unknown as WordSearchData, 'Overnight coach lined with tidy bunks'],
        ['v3-ws', vol3WordSearchRaw as unknown as WordSearchData, 'Bright three-valve brass fanfare horn'],
      ] as const) {
        const container = mountNode(
          <WordSearchView
            key={key}
            puzzle={raw}
            savedState={null}
            solved={false}
            viewportMode="portrait"
            keyboardChannel={channel}
            onStateChange={vi.fn()}
            onKeyboardSpecChange={vi.fn()}
            onCapabilitiesChange={vi.fn()}
            onContextStripChange={vi.fn()}
            onPlayFoley={vi.fn()}
            onSolved={vi.fn()}
            registerHandle={vi.fn()}
          />,
        );
        const cluesTab = Array.from(container.querySelectorAll('button')).find((b) =>
          /clues/i.test(b.textContent ?? ''),
        );
        expect(cluesTab).toBeTruthy();
        act(() => {
          cluesTab!.click();
        });
        expect(container.textContent).toContain(expectedSnippet);
        expect(container.textContent).not.toContain('Starts "');
      }
    });

    it('[P0-VETO4-VOL04-P16-360-PLATE-OFFSET] SpotDiff camera hard-snaps to (0,0) & centered (0.5,0.5) at <=1.0x across resizes', () => {
      const snapped = clampTwinCamera({ scale: 1.0, centerNx: 0.88, centerNy: 0.12 });
      expect(snapped).toEqual({ scale: 1, centerNx: 0.5, centerNy: 0.5 });

      const geom = computeTwinPlateGeometry(320, 200, 1600, 1000, {
        scale: 1.0,
        centerNx: 0.9,
        centerNy: 0.1,
      });
      expect(geom.tx).toBe(0);
      expect(geom.ty).toBe(0);
      expect(geom.baseLeft).toBe(0);
      expect(geom.baseTop).toBe(0);
      expect(geom.fitWidth).toBe(320);
      expect(geom.fitHeight).toBe(200);
    });

    it('[P1-MAJOR-VOL04-P14-CARD5-WRAP-AND-COPY] Rebus Card 5 GIVE x4 stays nowrap on 1 line & CTA reports exact bonus deck count', async () => {
      const channel = createKeyboardChannel();
      const v4Rebus = vol4RebusRaw as unknown as RebusData;
      const allSolved = v4Rebus.items.map((it) => it.id);
      const container = mountNode(
        <RebusView
          key="v4-rebus-card5"
          puzzle={v4Rebus}
          savedState={{
            ...createInitialRebusState(0),
            activeIndex: 4, // Card 5: FORGIVE AND FORGET
            solvedIds: allSolved,
          }}
          solved={true}
          viewportMode="portrait"
          keyboardChannel={channel}
          onStateChange={vi.fn()}
          onKeyboardSpecChange={vi.fn()}
          onCapabilitiesChange={vi.fn()}
          onContextStripChange={vi.fn()}
          onPlayFoley={vi.fn()}
          onSolved={vi.fn()}
          registerHandle={vi.fn()}
        />,
      );

      // Allow lazy Wave 5C backfill to expand Vol. 4 bonus gallery from 2 -> 5 unique cards
      for (let attempt = 0; attempt < 15; attempt++) {
        const curText = container.querySelector('[data-rebus-bonus-btn="true"]')?.textContent;
        if (curText === 'Play 5 Bonus Cards →') break;
        await act(async () => {
          await new Promise((r) => window.setTimeout(r, 40));
        });
      }

      const repeatWrap = container.querySelector('[data-rebus-mode="repeat-nowrap"]');
      expect(repeatWrap).toBeTruthy();
      const spans = repeatWrap!.querySelectorAll('span');
      expect(spans.length).toBe(2);
      expect((spans[0] as HTMLElement).style.whiteSpace).toBe('nowrap');
      expect((spans[1] as HTMLElement).style.whiteSpace).toBe('nowrap');
      expect(spans[0].textContent).toBe('GIVE GIVE GIVE GIVE');

      const bonusBtn = container.querySelector('[data-rebus-bonus-btn="true"]');
      expect(bonusBtn).toBeTruthy();
      expect(bonusBtn!.textContent).toBe('Next Set (#2/13) →');
    });

    it('[P1-MAJOR-VOL04-P13-COPY-BLEED] Vol. 4 Jumble bonus pool excludes pocket-watch/watchmaker riddles & Board #2 keeps dining-car copy', () => {
      const channel = createKeyboardChannel();
      const jumblePuzzle = (vol4JumbleRaw as unknown as { boards: ClockworkJumbleData[] }).boards[0];
      const pool = getClockworkJumbleSeedPool(jumblePuzzle);
      expect(pool.length).toBeGreaterThan(2);
      for (const b of pool) {
        expect(b.riddleSetup).not.toMatch(/pocket-watch|watchmaker|horologist/i);
      }
      expect(pool[1].id).not.toBe('cj-01-seconds');

      const strips: StripSnap[] = [];
      mountNode(
        <ClockworkJumbleView
          key="v4-jumble-b2"
          puzzle={jumblePuzzle}
          savedState={{
            ...createInitialJumbleState(pool[1], 1),
            boardId: pool[1].id,
          }}
          solved={false}
          viewportMode="portrait"
          keyboardChannel={channel}
          onStateChange={vi.fn()}
          onKeyboardSpecChange={vi.fn()}
          onCapabilitiesChange={vi.fn()}
          onContextStripChange={(s) => { if (s) strips.push(s); }}
          onPlayFoley={vi.fn()}
          onSolved={vi.fn()}
          registerHandle={vi.fn()}
        />,
      );
      expect(strips[strips.length - 1].text).toContain('dining-car');
      expect(strips[strips.length - 1].text).not.toMatch(/circled gears|brass gears/i);
    });

    it('[ROUND-42A-BONUS-SCRUB] Vol. 4 bonus board #2/21 on Viaduct Bridges & Berth Lanterns scrubs gears and East Cloister', () => {
      const channel = createKeyboardChannel();
      const bridgesPuzzle = (vol4BridgesRaw as unknown as { boards: ClockworkBridgesData[] }).boards[0];
      const b2Solved = mountNode(
        <ClockworkBridgesView
          key="v4-bridges-b2"
          puzzle={bridgesPuzzle}
          savedState={{
            bridges: {},
            undoStack: [],
            redoStack: [],
            hintsUsed: 0,
            replayIndex: 1,
          }}
          solved={false}
          viewportMode="portrait"
          keyboardChannel={channel}
          onStateChange={vi.fn()}
          onKeyboardSpecChange={vi.fn()}
          onCapabilitiesChange={vi.fn()}
          onContextStripChange={vi.fn()}
          onPlayFoley={vi.fn()}
          onSolved={vi.fn()}
          registerHandle={vi.fn()}
        />,
      );
      expect(b2Solved.textContent).toContain('piers braced');
      expect(b2Solved.textContent).not.toMatch(/\bgears?\b/i);

      const lanternPuzzle = (vol4LanternsRaw as unknown as { boards: LanternGalleryData[] }).boards[0];
      const l2View = mountNode(
        <LanternGalleryView
          key="v4-lanterns-b2"
          puzzle={lanternPuzzle}
          savedState={{
            cells: [],
            tool: 'lantern',
            undoStack: [],
            redoStack: [],
            hintsUsed: 0,
            replayIndex: 1,
          }}
          solved={false}
          viewportMode="portrait"
          keyboardChannel={channel}
          onStateChange={vi.fn()}
          onKeyboardSpecChange={vi.fn()}
          onCapabilitiesChange={vi.fn()}
          onContextStripChange={vi.fn()}
          onPlayFoley={vi.fn()}
          onSolved={vi.fn()}
          registerHandle={vi.fn()}
        />,
      );
      const gridLabel = l2View.querySelector('[role="grid"]')?.getAttribute('aria-label') ?? '';
      expect(gridLabel).toContain('Sleeper Corridor');
      expect(gridLabel).not.toContain('East Cloister');
    });
  });
});
