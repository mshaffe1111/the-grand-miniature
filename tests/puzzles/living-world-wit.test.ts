import { describe, expect, it } from 'vitest';
import {
  getCodewordWitLine,
  getConnectionsTierCelebration,
  getCryptogramSolvedLine,
  getCryptogramWitLine,
  getHiddenPictureDiscoveryQuip,
  getHiddenPicturesMilestoneLine,
  getMazeZipSolvedLine,
  getMazeZipWitLine,
  getMurdleSuspectVoice,
  getNonogramMilestoneLine,
  getObservatorySpotDiffLabel,
  getObservatorySpotDiffLine,
  getObservatorySpotDiffPunchline,
  getPianoGagPunchline,
  getQueensWitLine,
  getRebusWrongNudge,
  getRingmasterStageQuip,
  getSudokuWitLine,
  getVol2SpotDiffLine,
  getVol2SpotDiffPunchline,
  getWordLadderSolvedLine,
  getWordLadderWitLine,
  getWordleRankReaction,
  matchConnectionsRedHerringTaunt,
  VOL1_LIVING_WORLD_WIT,
} from '../../src/puzzles/shared/livingWorldWit';

describe('Vol. 1 Living-World Wit Registry & Editorial Contract', () => {
  it('enforces char budgets, zero OS emojis, and covers all 7 Ringmaster stages, 8 Piano gags, 6 Wordle ranks, 3 Murdle voices, 4 Nonogram milestones & 5 Rebus frames', () => {
    const assertZeroEmoji = (text: string) => {
      for (const ch of text) {
        const cp = ch.codePointAt(0) ?? 0;
        expect(cp).not.toBe(0x2702);
        expect(cp < 0x1f000 || cp > 0x1faff).toBe(true);
      }
    };

    // 7 Ringmaster stages (0..6) + win & splash
    for (let wrong = 0; wrong <= 6; wrong++) {
      const stage = getRingmasterStageQuip('p07-hangman', wrong);
      expect(stage).not.toBeNull();
      expect(stage!.quip.length).toBeLessThanOrEqual(65);
      assertZeroEmoji(stage!.quip);
    }
    expect(VOL1_LIVING_WORLD_WIT.ringmasterQuips.win.length).toBeLessThanOrEqual(65);
    expect(VOL1_LIVING_WORLD_WIT.ringmasterQuips.splash.length).toBeLessThanOrEqual(65);

    // All 10 canonical Grand Piano absurdities (plus backward-compatible legacy aliases)
    const pianoIds = [
      'piano-baguette',
      'piano-noodles',
      'piano-mallet',
      'piano-teapot',
      'piano-flippers',
      'piano-penguins',
      'piano-plunger',
      'piano-tuba-cat',
      'piano-cello-broom',
      'piano-book-leg',
    ];
    for (const id of pianoIds) {
      const punch = getPianoGagPunchline(id, 'FALLBACK');
      expect(punch).not.toBe('FALLBACK');
      expect(punch.length).toBeLessThanOrEqual(65);
      assertZeroEmoji(punch);
    }

    // All 6 Wordle rank reactions + loss
    for (let k = 1; k <= 6; k++) {
      const reaction = getWordleRankReaction('p05-wordle', k);
      expect(reaction).not.toBeNull();
      expect(reaction!.line.length).toBeLessThanOrEqual(65);
      assertZeroEmoji(reaction!.line);
    }
    expect(VOL1_LIVING_WORLD_WIT.wordleReactions.loss.length).toBeLessThanOrEqual(65);

    // All 3 Murdle suspects + verdict
    for (const susId of ['bellini', 'bramwell', 'pippa']) {
      const quote = getMurdleSuspectVoice(susId);
      expect(quote).not.toBeNull();
      expect(quote!.length).toBeLessThanOrEqual(68);
      assertZeroEmoji(quote!);
    }
    expect(VOL1_LIVING_WORLD_WIT.murdleSuspectVoices.caseClosedVerdict.length).toBeLessThanOrEqual(68);

    // All 4 Nonogram milestones + 4 Connections tiers + 5 Rebus frames
    for (const pct of [25, 50, 75, 100] as const) {
      const line = getNonogramMilestoneLine('p04-nonogram-watch', pct);
      expect(line).not.toBeNull();
      expect(line!.length).toBeLessThanOrEqual(65);
    }
    for (const tier of [1, 2, 3, 4]) {
      const line = getConnectionsTierCelebration('p08-connections', tier);
      expect(line).not.toBeNull();
      expect(line!.length).toBeLessThanOrEqual(65);
    }
    for (const frameId of ['rb01-dawn', 'rb02-chase', 'rb03-hairs', 'rb04-thumb', 'rb05-time']) {
      const nudge = getRebusWrongNudge(frameId);
      expect(nudge.length).toBeLessThanOrEqual(65);
      assertZeroEmoji(nudge);
    }

    // All 8 Observatory Spot-the-Difference New Yorker punchlines + milestone lines
    const obsIds = [
      'obs-clock-hands',
      'obs-brass-key',
      'obs-ruby-jewel',
      'obs-candle-flame',
      'obs-compass-swap',
      'obs-teacup-handle',
      'obs-book-stripes',
      'obs-brass-owl',
    ];
    for (const id of obsIds) {
      const punch = getObservatorySpotDiffPunchline(id, 'FALLBACK');
      const label = getObservatorySpotDiffLabel(id, 'FALLBACK');
      expect(punch).not.toBe('FALLBACK');
      expect(label).not.toBe('FALLBACK');
      expect(punch.length).toBeLessThanOrEqual(68);
      assertZeroEmoji(punch);
    }
    for (const kind of ['nearMiss', 'halfway', 'allFound'] as const) {
      const line = getObservatorySpotDiffLine('p13-spot-diff', kind);
      expect(line).not.toBeNull();
      expect(line!.length).toBeLessThanOrEqual(68);
      assertZeroEmoji(line!);
    }
    expect(getObservatorySpotDiffLine('vol2-spot-diff', 'allFound')).toBeNull();
    expect(getObservatorySpotDiffPunchline('unknown-obs', 'Fallback')).toBe('Fallback');
  });

  it('wires Vol. 2 Bottle-Archipelago living-world wit cleanly across all Phase 2 engines with graceful fallbacks', () => {
    expect(getVol2SpotDiffPunchline('sd01-cork-bow', 'FB')).toContain('harbor cork');
    expect(getVol2SpotDiffLine('v2-p01-spot-diff', 'allFound')).toContain('regatta');
    expect(getVol2SpotDiffLine('custom-diff', 'allFound')).toBeNull();

    expect(getHiddenPictureDiscoveryQuip('hp01-banana', 'FB')).toContain('crescent moon');
    expect(getHiddenPicturesMilestoneLine('v2-p02-hidden-pictures', 'allFound')).toContain('shipshape');
    expect(getHiddenPicturesMilestoneLine('custom-hp', 'halfway')).toBeNull();

    expect(getSudokuWitLine('v2-p03-sudoku-mini', 'solved6x6')).toContain('Compass-Rose');
    expect(getSudokuWitLine('custom-sudoku', 'conflictNudge')).toBeNull();

    expect(getQueensWitLine('v2-p05-queens', 'solved')).toContain('island crowned');
    expect(getQueensWitLine('custom-queens', 'touchClash')).toBeNull();

    expect(getCryptogramWitLine('v2-p06-cryptogram', 'selfMapNudge')).toContain('codes for itself');
    expect(getCryptogramSolvedLine('cr01-pencil')).toContain('Bottle #1');
    expect(getCryptogramWitLine('custom-crypto', 'halfwayDecode')).toBeNull();

    expect(getCodewordWitLine('v2-p07-codeword', 'solved')).toContain('Bottle-Chart');
    expect(getCodewordWitLine('custom-codeword', 'duplicateLetter')).toBeNull();

    expect(getWordLadderWitLine('v2-p08-word-ladder', 'twoLetterDiff')).toContain('One letter per rung');
    expect(getWordLadderSolvedLine('wl01-hearth')).toContain('COLD to WARM');
    expect(getWordLadderWitLine('custom-wl', 'notAWord')).toBeNull();

    expect(getMazeZipWitLine('v2-p10-maze-zip', 'missedCellsZip')).toContain('every single open tile');
    expect(getMazeZipSolvedLine('mz01-coral')).toContain('Coral Arch');
    expect(getMazeZipWitLine('custom-maze', 'deadEnd')).toBeNull();
  });

  it('triggers Vol. 1 Connections red-herring taunts and falls back gracefully on non-Vol-1 puzzles', () => {
    expect(
      matchConnectionsRedHerringTaunt('p08-connections', ['DRAG', 'TAP', 'SWIPE', 'PINCH']),
    ).toContain('Six screen gestures');
    expect(
      matchConnectionsRedHerringTaunt('p08-connections', ['CALL', 'CONTACT', 'TAP', 'SWIPE']),
    ).toContain('paper sheets');
    expect(
      matchConnectionsRedHerringTaunt('p08-connections', ['POCKET', 'WATCH', 'HAT', 'TOOTH']),
    ).toContain('check crowns');

    // Graceful null/fallback on other volumes
    expect(getRingmasterStageQuip('vol2-hangman', 2)).toBeNull();
    expect(
      matchConnectionsRedHerringTaunt('vol2-connections', ['POCKET', 'WATCH', 'HAT', 'TOOTH']),
    ).toBeNull();
    expect(getWordleRankReaction('vol2-wordle', 1)).toBeNull();
    expect(getNonogramMilestoneLine('vol2-nonogram', 50)).toBeNull();
    expect(getPianoGagPunchline('library-clock', 'Original caption.')).toBe('Original caption.');
    expect(getRebusWrongNudge('unknown-vol2-frame')).toBe(
      VOL1_LIVING_WORLD_WIT.rebusHintNudges.universalFallbackNudge,
    );
  });
});
