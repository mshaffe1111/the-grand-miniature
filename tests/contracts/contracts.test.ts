import { describe, expect, it } from 'vitest';
import {
  CELEBRATION_TIMING,
  PRINT_PALETTE,
  VIEWPORT_BUDGETS,
  resolveAssetUrl,
} from '../../src/contracts';

describe('Canonical Gate 2 Contracts', () => {
  it('enforces GX-11 notch-safe Landscape QWERTY pixel budget <= 740px', () => {
    const l = VIEWPORT_BUDGETS.landscape;
    expect(l.leftSpineRailPx + l.stageMaxWidthPx + l.rightKeyboardWorkbenchPx).toBeLessThanOrEqual(740);
    expect(l.rightKeyboardWorkbenchPx).toBeGreaterThanOrEqual(360);
  });

  it('enforces GX-04 anti-0ms-teardown celebration dwell timing', () => {
    expect(CELEBRATION_TIMING.rippleMs).toBeGreaterThanOrEqual(650);
    expect(CELEBRATION_TIMING.ribbonRevealMs).toBeGreaterThanOrEqual(1200);
  });

  it('uses subpath-safe relative URL resolution (GX-01)', () => {
    expect(resolveAssetUrl('./assets/cover.png')).toMatch(/assets\/cover\.png$/);
    expect(resolveAssetUrl('assets/audio/flip.ogg')).toMatch(/assets\/audio\/flip\.ogg$/);
    expect(PRINT_PALETTE.ink).not.toBe('#000000');
  });
});
