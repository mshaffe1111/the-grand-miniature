import { describe, expect, it } from 'vitest';
import {
  CELEBRATION_TIMING,
  PRINT_PALETTE,
  VIEWPORT_BUDGETS,
  resolveAssetUrl,
  type PuzzleKind,
} from '../../src/contracts';
import { PUZZLE_REGISTRY, getPuzzleComponent } from '../../src/puzzles/registry';

const ALL_43_PUZZLE_KINDS: PuzzleKind[] = [
  'mini-crossword',
  'classic-crossword',
  'wordle',
  'word-search',
  'hangman',
  'whats-wrong',
  'dot-to-dot',
  'coloring',
  'nonogram',
  'connections',
  'rebus',
  'murdle',
  'spot-the-difference',
  'hidden-pictures',
  'sudoku',
  'queens',
  'cryptogram',
  'codeword',
  'word-ladder',
  'maze-zip',
  'letter-wheel',
  'clockwork-bridges',
  'gilded-calcudoku',
  'lantern-gallery',
  'cross-wordle',
  'clockwork-jumble',
  'brass-filigree',
  'golden-thread',
  'brass-kakuro',
  'lantern-tents',
  'clockwork-skyscrapers',
  'starlight-battle',
  'clockwork-tectonic',
  'brass-hitori',
  'brass-nurikabe',
  'leap-spell',
  'ortho-twins',
  'bit-cascade',
  'brass-tension',
  'stride-sort',
  'self-count',
  'twin-press',
  'sum-twin',
];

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

  it('registers all 43 canonical PuzzleKinds (35 Classics + 8 Featured Originals) in PUZZLE_REGISTRY', () => {
    const keys = Object.keys(PUZZLE_REGISTRY);
    expect(keys).toHaveLength(43);
    expect(new Set(ALL_43_PUZZLE_KINDS).size).toBe(43);
    for (const kind of ALL_43_PUZZLE_KINDS) {
      const comp = getPuzzleComponent(kind);
      expect(comp, `Missing registry component for kind "${kind}"`).not.toBeNull();
      const isValidReactComp =
        typeof comp === 'function' ||
        (typeof comp === 'object' && comp !== null && '$$typeof' in comp);
      expect(isValidReactComp, `Invalid React component for kind "${kind}"`).toBe(true);
    }
  });
});
