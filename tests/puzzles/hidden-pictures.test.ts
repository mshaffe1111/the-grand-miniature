import { describe, expect, it } from 'vitest';
import type { HiddenPicturesData } from '../../src/contracts';
import {
  computeHiddenPicturesProgress,
  createInitialHiddenPicturesState,
  evaluateHiddenPicturesTap,
  focusHiddenObjectClue,
  isHiddenPicturesSolved,
  requestHiddenPicturesHint,
} from '../../src/puzzles/hidden-pictures/engine';

const SAMPLE_HP: HiddenPicturesData = {
  id: 'test-hidden-pictures',
  kind: 'hidden-pictures',
  title: 'Attic Workshop',
  prompt: 'Spot 2 disguised objects in the workshop.',
  imageUrl: './assets/art/attic.png',
  imageWidth: 1000,
  imageHeight: 1000,
  objects: [
    { id: 'spoon', name: 'Teaspoon', x: 0.2, y: 0.3, radius: 0.02, clue: 'Hidden along the rafters.' },
    { id: 'crescent', name: 'Moon', x: 0.75, y: 0.7, radius: 0.04, clue: 'Curving behind the gear.' },
  ],
};

describe('Hidden Pictures Engine', () => {
  it('supports checklist clue focusing, >= 44px forgiving hit radius, and anti-mashing grace', () => {
    let s = createInitialHiddenPicturesState();
    s = focusHiddenObjectClue(s, 'spoon');
    expect(s.focusedObjectId).toBe('spoon');

    // Sliding window anti-mash: 3rd miss warns, 4th triggers 1.8s cooldown
    s = evaluateHiddenPicturesTap(s, SAMPLE_HP, 0.5, 0.5, 360, 360, 1000).state;
    s = evaluateHiddenPicturesTap(s, SAMPLE_HP, 0.5, 0.5, 360, 360, 1300).state;
    expect(evaluateHiddenPicturesTap(s, SAMPLE_HP, 0.5, 0.5, 360, 360, 1600).outcome.kind).toBe(
      'miss-warning',
    );
    const cool = evaluateHiddenPicturesTap(s, SAMPLE_HP, 0.5, 0.5, 360, 360, 1800);
    // 3rd miss above wasn't reassigned to s, so test cleanly in sequence:
    const w = evaluateHiddenPicturesTap(s, SAMPLE_HP, 0.5, 0.5, 360, 360, 1600).state;
    const c = evaluateHiddenPicturesTap(w, SAMPLE_HP, 0.5, 0.5, 360, 360, 1900);
    expect(c.outcome.kind).toBe('miss-cooldown');
    expect(cool.outcome.kind).toBe('miss-warning');

    // After cooldown expires, tap 18px away from tiny spoon hits via >= 44px diameter expansion
    const h1 = evaluateHiddenPicturesTap(c.state, SAMPLE_HP, 0.2 + 18 / 360, 0.3, 360, 360, 4000);
    expect(h1.outcome.kind).toBe('found');
    expect(h1.state.focusedObjectId).toBeNull();

    // Hint focuses remaining object 'crescent'
    const hint = requestHiddenPicturesHint(h1.state, SAMPLE_HP);
    expect(hint.obj?.id).toBe('crescent');

    // Final find completes puzzle
    const h2 = evaluateHiddenPicturesTap(hint.state, SAMPLE_HP, 0.75, 0.7, 360, 360, 4500);
    expect(isHiddenPicturesSolved(h2.state, SAMPLE_HP)).toBe(true);
    expect(computeHiddenPicturesProgress(h2.state, SAMPLE_HP)).toEqual({
      found: 2,
      total: 2,
      percent: 100,
    });
  });
});
