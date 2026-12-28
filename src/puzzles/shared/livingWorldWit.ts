/**
 * Living-World Wit & Personality Registry for FOLDED BACK —
 * Vol. 1 ("THE GRAND MINIATURE"), Vol. 2 ("THE SHIP-IN-A-BOTTLE ARCHIPELAGO"),
 * Vol. 3 ("THE BRASS GRAMOPHONE CONSERVATORY"), & Vol. 4 ("THE MIDNIGHT EXPRESS DINING CAR").
 * Mirrors content/vol1/living-world-wit.json & imports vol2/vol3/vol4 living-world-wit JSONs
 * with graceful null/fallback returns for non-matching packs and unit-test fixtures.
 */

import vol2WitRaw from '../../../content/vol2/living-world-wit-vol2.json';
import vol3WitRaw from '../../../content/vol3/living-world-wit-vol3.json';
import vol4WitRaw from '../../../content/vol4/living-world-wit-vol4.json';
import vol5WitRaw from '../../../content/vol5/living-world-wit-vol5.json';
import vol6WitRaw from '../../../content/vol6/living-world-wit-vol6.json';

export interface RingmasterStageQuip {
  wrongCount: number;
  label: string;
  quip: string;
}

export interface ConnectionsRedHerring {
  id: string;
  triggerTiles: string[];
  taunt: string;
}

export interface WordleRankReaction {
  rankTitle: string;
  line: string;
}

export const VOL1_LIVING_WORLD_WIT = {
  ringmasterQuips: {
    pageId: 'p07-hangman',
    stages: [
      {
        wrongCount: 0,
        label: 'Smug Showman',
        quip: 'Six brass bolts locked tight. Try to ruffle my top hat.',
      },
      {
        wrongCount: 1,
        label: 'First Bolt Pops!',
        quip: 'Was that Bolt One? Pure acoustics—this plank never creaks.',
      },
      {
        wrongCount: 2,
        label: 'Sweating Buckets',
        quip: 'Two bolts gone. Funny, my bow tie feels tighter suddenly.',
      },
      {
        wrongCount: 3,
        label: 'Halfway Tilted!',
        quip: 'Whoa—my monocle slipped! Someone spell a vowel, quickly!',
      },
      {
        wrongCount: 4,
        label: 'White-Knuckle Cliffhanger',
        quip: 'Four bolts snapped! That octopus is waving a tickle feather!',
      },
      {
        wrongCount: 5,
        label: 'One Finger Left!',
        quip: 'One glowing brass bolt left! Think before my boot gets wet!',
      },
      {
        wrongCount: 6,
        label: 'KER-SPLOSH!',
        quip: 'KER-SPLOSH! Eight coral arms and a peacock feather—mercy!',
      },
    ] as RingmasterStageQuip[],
    win: 'Not a drop spilled! The Ringmaster bows while the octopus pouts.',
    splash: 'Soggy top hat, tickled nose—dry the plank and try again!',
  },
  pianoGagPunchlines: {
    pageId: 'p02-whats-wrong',
    byId: {
      // Canonical 10 Grand Piano gags (content/vol1/living-world-wit.json v2)
      'piano-baguette': 'Crispy French phrasing—slightly stale in the upper register.',
      'piano-noodles': 'Allegro lo mein—conducting strictly in two-chopstick time.',
      'piano-mallet': 'Regulation mahogany mallet—hits B-flat through wicket six.',
      'piano-teapot': 'Suspended brass Earl Grey—steeps gently at balcony height.',
      'piano-flippers': 'Black-tie dress code stops sharply right above the ankles.',
      'piano-penguins': 'Impeccable formal wear; suspiciously silent on high notes.',
      'piano-plunger': 'Velvet-rope elegance—with emergency mezzanine suction.',
      'piano-tuba-cat': 'Perfect brass acoustics for an unplanned soprano purr.',
      'piano-cello-broom': 'Dusting the rafters in silky rosin-scented legato strokes.',
      'piano-book-leg': 'Load-bearing Russian novels—holding up the finale quietly.',
      // Legacy 8 aliases retained for backward-compatible unit fixtures
      'piano-lawnmower': 'Acoustics crew swears it trims the sharp notes cleanly.',
      'piano-toaster': 'Balcony Express—pops up golden brown in ninety seconds.',
      'piano-skillet': 'Front-row heat lamps—serving sunny-side eggs for Act Two.',
      'piano-carrot': 'Strictly organic tempo—keeps the string section crunchy.',
      'piano-bananas': 'Half past potassium! The 4:15 symphony peels out on time.',
      'piano-lobster': 'Crustacean suction—pinches every stray speck of rosin.',
      'piano-rowboat': "Wrong sea—somebody misread the sheet music for 'High C'.",
      'piano-donut': 'Load-bearing glaze. Strictly no nibbling during the finale.',
    } as Record<string, string>,
  },
  observatorySpotDiffPunchlines: {
    pageId: 'p13-spot-diff',
    byId: {
      'obs-clock-hands': {
        shortLabel: 'Shifted Dial Hands',
        punchline: 'Three hours and thirty minutes lost without a single chime.',
      },
      'obs-brass-key': {
        shortLabel: 'Flipped Winding Key',
        punchline: 'Flipped on the walnut blotter—somebody wound it left-handed.',
      },
      'obs-ruby-jewel': {
        shortLabel: 'Missing Pivot Jewel',
        punchline: "A missing synthetic ruby—friction's favorite backstage guest.",
      },
      'obs-candle-flame': {
        shortLabel: 'Snuffed Chamberstick',
        punchline: 'Snuffed to a ghostly wisp—no wax dripped in the process.',
      },
      'obs-compass-swap': {
        shortLabel: 'Lens vs. Compass',
        punchline: "Swapped a jeweler's lens for true north—handy if lost indoors.",
      },
      'obs-teacup-handle': {
        shortLabel: 'Rotated Espresso Handle',
        punchline: 'Handle spun 180 degrees—quiet sabotage for right-handed sips.',
      },
      'obs-book-stripes': {
        shortLabel: 'Missing Spine Bands',
        punchline: 'Gilded horology ribs vanished—now it reads like a first draft.',
      },
      'obs-brass-owl': {
        shortLabel: 'Turned Brass Owl',
        punchline: 'Turned its brass gaze away—clearly refusing to testify.',
      },
    } as Record<string, { shortLabel: string; punchline: string }>,
    nearMiss: 'Look closer—check angles, handles, shadows, and gilded trim.',
    halfway: 'Four observatory anomalies logged—four sly tweaks remain.',
    allFound: 'Eight for eight! Not a single shifted dial escaped your loupe.',
  },
  connectionsWit: {
    pageId: 'p08-connections',
    oneAway: 'Three brass gears meshed—only one sly tile is out of place!',
    alreadyGuessed: 'Already stamped that quartet—try a fresh combo of four.',
    redHerrings: [
      {
        id: 'rh-touchscreen-overflow',
        triggerTiles: ['DRAG', 'SCROLL', 'TAP', 'ZOOM', 'SWIPE', 'PINCH'],
        taunt: 'Six screen gestures on deck—two belong to a sneaky thief!',
      },
      {
        id: 'rh-smartphone-decoy',
        triggerTiles: ['CALL', 'CONTACT', 'TAP', 'SWIPE'],
        taunt: 'CALL and CONTACT look phone-friendly, but think paper sheets!',
      },
      {
        id: 'rh-pocket-watch-trap',
        triggerTiles: ['POCKET', 'WATCH', 'HAT', 'TOOTH'],
        taunt: 'Careful—POCKET and WATCH love teaming up, but check crowns!',
      },
    ] as ConnectionsRedHerring[],
    tierCelebrations: {
      1: 'Caught red-handed! Four light-fingered verbs locked away.',
      2: 'Smooth thumbwork—all four true screen moves sorted clean.',
      3: 'Royally spotted! Every last hidden crown accounted for.',
      4: 'Stop the press! Four slick ___ SHEET idioms stamped home.',
    } as Record<number, string>,
  },
  wordleReactions: {
    pageId: 'p05-wordle',
    byGuessCount: {
      1: {
        rankTitle: "Clockmaker's Miracle",
        line: "Clockmaker's Miracle! First stamp bullseye—frame this slip!",
      },
      2: {
        rankTitle: 'Brass-Pin Deduction',
        line: 'Two-stamp deduction! Royal Press editors just spilled tea.',
      },
      3: {
        rankTitle: 'Swiss-Jewel Precision',
        line: 'Three clean strikes—dead on the tick like a ruby jewel.',
      },
      4: {
        rankTitle: 'Steady Horologist',
        line: 'Four crisp rows—steady brass gears turning right on cue.',
      },
      5: {
        rankTitle: 'Mainspring Save',
        line: 'Phew! Locked it in on Row Five before the spring unwound.',
      },
      6: {
        rankTitle: 'Beat the Chime',
        line: 'Beat the Chime! Saved on Row Six with zero ink to spare.',
      },
    } as Record<number, WordleRankReaction>,
    loss: 'That sneaky word slipped past the gears—wind a fresh stamp!',
  },
  murdleSuspectVoices: {
    pageId: 'p10-murdle',
    byId: {
      bellini: 'Grease on my soprano gloves? Darling, I stayed high above.',
      bramwell: 'My monocle merely inspected the coatroom—routine calibration!',
      pippa: 'I darted out of the Gear Bakery for a warm croissant, honest!',
    } as Record<string, string>,
    caseClosedVerdict: 'Oil-handed in the Coatroom! Bramwell folds—the Golden Gear ticks!',
  },
  nonogramMilestones: {
    pageId: 'p04-nonogram',
    25: 'First brass outline emerging—keep stamping those clean runs!',
    50: 'Halfway inked! A familiar ticking silhouette is taking shape.',
    75: 'Three-quarters stamped—just a few crisp watch teeth left.',
    100: 'Twelve-fifteen on the dot! The Grand Pocket Watch gleams!',
  } as Record<number, string>,
  crosswordToast: {
    miniSolved: 'Five-by-five inked spotless! Your thumb is officially warmed up.',
    classicSolved: 'Seven-by-seven Royal Press centerpiece—zero smudges, pure wit.',
    pivotHint: 'Flipped direction—crossing letters are your best press-room ally.',
  },
  wordSearchToast: {
    pageId: 'p06-word-search',
    wordFound: "Pocketed! Another watchmaker's tool rescued from the lint.",
    halfway: 'Five apron tools found—five more hiding in the brass stitching.',
    allFound: "Apron pockets swept clean! Every watchmaker's tool accounted for.",
  },
  rebusHintNudges: {
    pageId: 'p09-rebus',
    byFrameId: {
      'rb01-dawn': 'Name the jagged split first, then say what word it slices.',
      'rb02-chase': "What verb do tailor's shears perform right before those words?",
      'rb03-hairs': 'Notice the word breaking into two branches—what action is that?',
      'rb04-thumb': "Don't skip the ink color! Say the shade before the finger.",
      'rb05-time': 'Spot which small name sits tucked strictly inside the big word.',
    } as Record<string, string>,
    universalFallbackNudge: "Say the position, color, or split out loud—it's a spoken idiom!",
  },
} as const;

const VOL3_TYPEWRITER_BY_ID: Record<string, string> = Object.fromEntries(
  (vol3WitRaw.typewriterGagPunchlines?.items ?? []).map((item) => [item.id, item.punchline]),
);

const VOL3_MURDLE_BY_ID: Record<string, string> = Object.fromEntries(
  (vol3WitRaw.murdleSuspectVoices?.suspects ?? []).map((s) => [s.id.toLowerCase(), s.quote]),
);

const VOL4_MURDLE_BY_ID: Record<string, string> = Object.fromEntries(
  (vol4WitRaw.murdleSuspectVoices?.suspects ?? []).map((s) => [s.id.toLowerCase(), s.alibiQuip]),
);

const VOL3_REBUS_BY_ID: Record<string, string> =
  (vol3WitRaw.rebusHintNudges?.byFrameId ?? {}) as Record<string, string>;

const VOL4_SPOT_DIFF_BY_ID: Record<string, { shortLabel: string; punchline: string }> =
  Object.fromEntries(
    (vol4WitRaw.diningCarSpotDiffPunchlines?.items ?? []).map((item) => [
      item.id,
      { shortLabel: item.shortLabel, punchline: item.punchline },
    ]),
  );

const VOL5_WW_BY_ID: Record<string, string> = Object.fromEntries(
  (vol5WitRaw.whatsWrongPunchlines?.items ?? []).map((item) => [item.id, item.punchline]),
);

const VOL5_SPOT_DIFF_BY_ID: Record<string, { shortLabel: string; punchline: string }> =
  Object.fromEntries(
    (vol5WitRaw.spotDiffPunchlines?.items ?? []).map((item) => [
      item.id,
      { shortLabel: item.shortLabel, punchline: item.punchline },
    ]),
  );

const VOL5_MURDLE_BY_ID: Record<string, string> = Object.fromEntries(
  (vol5WitRaw.murdleSuspectVoices?.suspects ?? []).map((s) => [s.id.toLowerCase(), s.alibiQuip]),
);

const VOL5_REBUS_BY_ID: Record<string, string> =
  (vol5WitRaw.rebusHintNudges?.byFrameId ?? {}) as Record<string, string>;

const VOL6_WW_BY_ID: Record<string, string> = Object.fromEntries(
  (vol6WitRaw.whatsWrongPunchlines?.items ?? []).map((item) => [item.id, item.punchline]),
);

const VOL6_HIDDEN_BY_ID: Record<string, { name: string; discoveryQuip: string }> =
  Object.fromEntries(
    (vol6WitRaw.hiddenPicturesWit?.items ?? []).map((item) => [
      item.id,
      { name: item.shortLabel, discoveryQuip: item.punchline },
    ]),
  );

const VOL6_SPOT_DIFF_BY_ID: Record<string, { shortLabel: string; punchline: string }> =
  Object.fromEntries(
    (vol6WitRaw.spotDiffPunchlines?.items ?? []).map((item) => [
      item.id,
      { shortLabel: item.shortLabel, punchline: item.punchline },
    ]),
  );

const VOL6_MURDLE_BY_ID: Record<string, string> = Object.fromEntries(
  (vol6WitRaw.murdleSuspectVoices?.suspects ?? []).map((s) => [s.id.toLowerCase(), s.alibiQuip]),
);

const VOL6_REBUS_BY_ID: Record<string, string> =
  (vol6WitRaw.rebusHintNudges?.byFrameId ?? {}) as Record<string, string>;

export const VOL3_LIVING_WORLD_WIT = vol3WitRaw;
export const VOL4_LIVING_WORLD_WIT = vol4WitRaw;
export const VOL5_LIVING_WORLD_WIT = vol5WitRaw;
export const VOL6_LIVING_WORLD_WIT = vol6WitRaw;

export function getRingmasterStageQuip(
  puzzleId: string,
  wrongGuesses: number,
): RingmasterStageQuip | null {
  if (puzzleId.startsWith('p07-hangman')) {
    const stages = VOL1_LIVING_WORLD_WIT.ringmasterQuips.stages;
    const clamped = Math.max(0, Math.min(stages.length - 1, wrongGuesses));
    return stages[clamped] ?? null;
  }
  if (puzzleId.startsWith('v3-p08-hangman')) {
    const stages = vol3WitRaw.maestraQuips?.stages ?? [];
    if (stages.length === 0) return null;
    const clamped = Math.max(0, Math.min(stages.length - 1, wrongGuesses));
    return stages[clamped] ?? null;
  }
  if (puzzleId.startsWith('v5-p07-hangman')) {
    const stages = vol5WitRaw.hangmanRigQuips?.stages ?? [];
    if (stages.length === 0) return null;
    const clamped = Math.max(0, Math.min(stages.length - 1, wrongGuesses));
    return stages[clamped] ?? null;
  }
  if (puzzleId.startsWith('v6-p07-hangman')) {
    const stages = vol6WitRaw.hangmanRigQuips?.stages ?? [];
    if (stages.length === 0) return null;
    const clamped = Math.max(0, Math.min(stages.length - 1, wrongGuesses));
    return stages[clamped] ?? null;
  }
  return null;
}

export function getHangmanOutcomeWit(
  puzzleId: string,
  kind: 'win' | 'loss',
): string | null {
  if (puzzleId.startsWith('p07-hangman')) {
    return kind === 'win'
      ? VOL1_LIVING_WORLD_WIT.ringmasterQuips.win
      : VOL1_LIVING_WORLD_WIT.ringmasterQuips.splash;
  }
  if (puzzleId.startsWith('v3-p08-hangman')) {
    return kind === 'win'
      ? vol3WitRaw.maestraQuips?.win ?? null
      : vol3WitRaw.maestraQuips?.tumble ?? null;
  }
  if (puzzleId.startsWith('v5-p07-hangman')) {
    return kind === 'win'
      ? vol5WitRaw.hangmanRigQuips?.win ?? null
      : vol5WitRaw.hangmanRigQuips?.tumbleNoSpoiler ?? null;
  }
  if (puzzleId.startsWith('v6-p07-hangman')) {
    return kind === 'win'
      ? vol6WitRaw.hangmanRigQuips?.win ?? null
      : vol6WitRaw.hangmanRigQuips?.tumbleNoSpoiler ?? null;
  }
  return null;
}

export function getPianoGagPunchline(targetId: string, fallbackCaption: string): string {
  return (
    VOL1_LIVING_WORLD_WIT.pianoGagPunchlines.byId[targetId] ??
    VOL3_TYPEWRITER_BY_ID[targetId] ??
    VOL5_WW_BY_ID[targetId] ??
    VOL6_WW_BY_ID[targetId] ??
    fallbackCaption
  );
}

export function getObservatorySpotDiffPunchline(
  targetId: string,
  fallbackCaption: string,
): string {
  return (
    VOL1_LIVING_WORLD_WIT.observatorySpotDiffPunchlines.byId[targetId]?.punchline ??
    VOL4_SPOT_DIFF_BY_ID[targetId]?.punchline ??
    VOL5_SPOT_DIFF_BY_ID[targetId]?.punchline ??
    VOL6_SPOT_DIFF_BY_ID[targetId]?.punchline ??
    fallbackCaption
  );
}

export function getObservatorySpotDiffLabel(targetId: string, fallbackLabel: string): string {
  return (
    VOL1_LIVING_WORLD_WIT.observatorySpotDiffPunchlines.byId[targetId]?.shortLabel ??
    VOL4_SPOT_DIFF_BY_ID[targetId]?.shortLabel ??
    VOL5_SPOT_DIFF_BY_ID[targetId]?.shortLabel ??
    VOL6_SPOT_DIFF_BY_ID[targetId]?.shortLabel ??
    fallbackLabel
  );
}

export function getObservatorySpotDiffLine(
  puzzleId: string,
  kind: 'nearMiss' | 'halfway' | 'allFound',
): string | null {
  if (puzzleId.startsWith('p13-spot-diff')) {
    return VOL1_LIVING_WORLD_WIT.observatorySpotDiffPunchlines[kind];
  }
  if (puzzleId.startsWith('v4-p02-spot-diff')) {
    if (kind === 'halfway') return vol4WitRaw.diningCarSpotDiffPunchlines?.halfwayToast ?? null;
    if (kind === 'allFound') return vol4WitRaw.diningCarSpotDiffPunchlines?.completeToast ?? null;
    return null;
  }
  if (puzzleId.startsWith('v5-') && puzzleId.includes('spot-diff')) {
    if (kind === 'halfway') return vol5WitRaw.spotDiffPunchlines?.halfwayToast ?? null;
    if (kind === 'allFound') return vol5WitRaw.spotDiffPunchlines?.completeToast ?? null;
    return null;
  }
  if (puzzleId.startsWith('v6-') && puzzleId.includes('spot-diff')) {
    if (kind === 'halfway') return vol6WitRaw.spotDiffPunchlines?.halfwayToast ?? null;
    if (kind === 'allFound') return vol6WitRaw.spotDiffPunchlines?.completeToast ?? null;
    return null;
  }
  return null;
}

/**
 * Matches a wrong 4-tile Connections guess against board-specific Vol 1 red-herring traps.
 * Triggers when at least 3 of the 4 submitted tiles fall into a red-herring decoy set (or all 4
 * for 6-tile overflow sets like touchscreen gestures!).
 */
export function matchConnectionsRedHerringTaunt(
  puzzleId: string,
  selectedWords: string[],
): string | null {
  let redHerrings: ReadonlyArray<ConnectionsRedHerring> | null = null;
  if (puzzleId.startsWith('p08-connections')) {
    redHerrings = VOL1_LIVING_WORLD_WIT.connectionsWit.redHerrings;
  } else if (puzzleId.startsWith('v3-p06-connections')) {
    redHerrings = vol3WitRaw.connectionsWit?.redHerrings ?? null;
  } else if (puzzleId.startsWith('v4-p06-connections')) {
    redHerrings = vol4WitRaw.connectionsWit?.redHerrings ?? null;
  } else if (puzzleId.startsWith('v5-p08-connections')) {
    redHerrings = vol5WitRaw.connectionsWit?.redHerrings ?? null;
  } else if (puzzleId.startsWith('v6-p08-connections')) {
    redHerrings = vol6WitRaw.connectionsWit?.redHerrings ?? null;
  }
  if (!redHerrings) return null;
  const normalized = selectedWords.map((w) => w.trim().toUpperCase());
  for (const rh of redHerrings) {
    const triggerSet = new Set(rh.triggerTiles.map((t) => t.toUpperCase()));
    const overlap = normalized.filter((w) => triggerSet.has(w)).length;
    const needed = rh.triggerTiles.length > 4 ? 4 : 3;
    if (overlap >= needed) {
      return rh.taunt;
    }
  }
  return null;
}

export function getConnectionsTierCelebration(
  puzzleId: string,
  difficultyTier: number,
): string | null {
  if (puzzleId.startsWith('p08-connections')) {
    return VOL1_LIVING_WORLD_WIT.connectionsWit.tierCelebrations[difficultyTier] ?? null;
  }
  if (puzzleId.startsWith('v3-p06-connections')) {
    const hit = (vol3WitRaw.connectionsWit?.tierCelebrations ?? []).find(
      (c) => c.tier === difficultyTier,
    );
    return hit?.line ?? null;
  }
  if (puzzleId.startsWith('v4-p06-connections')) {
    const hit = (vol4WitRaw.connectionsWit?.tierCelebrations ?? []).find(
      (c) => c.tier === difficultyTier,
    );
    return hit?.line ?? null;
  }
  if (puzzleId.startsWith('v5-p08-connections')) {
    const hit = (vol5WitRaw.connectionsWit?.tierCelebrations ?? []).find(
      (c) => c.tier === difficultyTier,
    );
    return hit?.line ?? null;
  }
  if (puzzleId.startsWith('v6-p08-connections')) {
    const hit = (vol6WitRaw.connectionsWit?.tierCelebrations ?? []).find(
      (c) => c.tier === difficultyTier,
    );
    return hit?.line ?? null;
  }
  return null;
}

export function getConnectionsBannerWit(
  puzzleId: string,
  kind: 'oneAway' | 'alreadyGuessed' | 'loss',
): string | null {
  if (puzzleId.startsWith('p08-connections')) {
    if (kind === 'oneAway') return VOL1_LIVING_WORLD_WIT.connectionsWit.oneAway;
    if (kind === 'alreadyGuessed') return VOL1_LIVING_WORLD_WIT.connectionsWit.alreadyGuessed;
    return null;
  }
  if (puzzleId.startsWith('v3-p06-connections')) {
    if (kind === 'oneAway') return vol3WitRaw.connectionsWit?.oneAway ?? null;
    if (kind === 'alreadyGuessed') return vol3WitRaw.connectionsWit?.alreadyGuessed ?? null;
    return null;
  }
  if (puzzleId.startsWith('v4-p06-connections')) {
    if (kind === 'oneAway') return vol4WitRaw.connectionsWit?.oneAway ?? null;
    if (kind === 'alreadyGuessed') return vol4WitRaw.connectionsWit?.alreadyGuessed ?? null;
    if (kind === 'loss') return vol4WitRaw.connectionsWit?.lossNoSpoiler ?? null;
  }
  if (puzzleId.startsWith('v5-p08-connections')) {
    if (kind === 'oneAway') return vol5WitRaw.connectionsWit?.oneAway ?? null;
    if (kind === 'alreadyGuessed') return vol5WitRaw.connectionsWit?.alreadyGuessed ?? null;
    if (kind === 'loss') return vol5WitRaw.connectionsWit?.lossNoSpoiler ?? null;
  }
  if (puzzleId.startsWith('v6-p08-connections')) {
    if (kind === 'oneAway') return vol6WitRaw.connectionsWit?.oneAway ?? null;
    if (kind === 'alreadyGuessed') return vol6WitRaw.connectionsWit?.alreadyGuessed ?? null;
    if (kind === 'loss') return vol6WitRaw.connectionsWit?.lossNoSpoiler ?? null;
  }
  return null;
}

export function getWordleRankReaction(
  puzzleId: string,
  guessCount: number,
): WordleRankReaction | null {
  const clamped = Math.max(1, Math.min(6, guessCount));
  if (puzzleId.startsWith('p05-wordle')) {
    return VOL1_LIVING_WORLD_WIT.wordleReactions.byGuessCount[clamped] ?? null;
  }
  if (puzzleId.startsWith('v3-p05-wordle')) {
    const map = vol3WitRaw.wordleReactions?.byGuessCount as
      | Record<string, WordleRankReaction>
      | undefined;
    return map?.[String(clamped)] ?? null;
  }
  if (puzzleId.startsWith('v4-p05-wordle')) {
    const map = vol4WitRaw.wordleReactions?.byGuessCount as
      | Record<string, WordleRankReaction>
      | undefined;
    return map?.[String(clamped)] ?? null;
  }
  if (puzzleId.startsWith('v5-p05-wordle')) {
    const map = vol5WitRaw.wordleReactions?.byGuessCount as
      | Record<string, WordleRankReaction>
      | undefined;
    return map?.[String(clamped)] ?? null;
  }
  if (puzzleId.startsWith('v6-p05-wordle')) {
    const map = vol6WitRaw.wordleReactions?.byGuessCount as
      | Record<string, WordleRankReaction>
      | undefined;
    return map?.[String(clamped)] ?? null;
  }
  return null;
}

export function getWordleLossWit(puzzleId: string): string | null {
  if (puzzleId.startsWith('p05-wordle')) return VOL1_LIVING_WORLD_WIT.wordleReactions.loss;
  if (puzzleId.startsWith('v3-p05-wordle')) return vol3WitRaw.wordleReactions?.loss ?? null;
  if (puzzleId.startsWith('v4-p05-wordle')) return vol4WitRaw.wordleReactions?.loss ?? null;
  if (puzzleId.startsWith('v5-p05-wordle')) return vol5WitRaw.wordleReactions?.loss ?? null;
  if (puzzleId.startsWith('v6-p05-wordle')) return vol6WitRaw.wordleReactions?.loss ?? null;
  return null;
}

export function getMurdleSuspectVoice(suspectId: string, suspectName?: string): string | null {
  const allMaps: Array<Record<string, string>> = [
    VOL1_LIVING_WORLD_WIT.murdleSuspectVoices.byId,
    VOL3_MURDLE_BY_ID,
    VOL4_MURDLE_BY_ID,
    VOL5_MURDLE_BY_ID,
    VOL6_MURDLE_BY_ID,
  ];
  const key = suspectId.trim().toLowerCase();
  for (const byId of allMaps) {
    if (byId[key]) return byId[key];
  }
  if (suspectName) {
    const lowerName = suspectName.toLowerCase();
    for (const byId of allMaps) {
      for (const [id, quote] of Object.entries(byId)) {
        if (lowerName.includes(id)) return quote;
      }
    }
  }
  return null;
}

export function getMurdleCaseClosedVerdict(puzzleId: string): string | null {
  if (puzzleId.startsWith('p10-murdle')) {
    return VOL1_LIVING_WORLD_WIT.murdleSuspectVoices.caseClosedVerdict;
  }
  if (puzzleId.startsWith('v3-p07-murdle')) {
    return vol3WitRaw.murdleSuspectVoices?.caseClosedVerdict ?? null;
  }
  return null;
}

export function getMurdleWrongAccusationWit(puzzleId: string): string | null {
  if (puzzleId.startsWith('v4-p07-murdle')) {
    return vol4WitRaw.murdleSuspectVoices?.wrongAccusationNoSpoiler ?? null;
  }
  if (puzzleId.startsWith('v5-p10-murdle')) {
    return vol5WitRaw.murdleSuspectVoices?.wrongAccusationNoSpoiler ?? null;
  }
  if (puzzleId.startsWith('v6-p10-murdle')) {
    return vol6WitRaw.murdleSuspectVoices?.wrongAccusationNoSpoiler ?? null;
  }
  return null;
}

export function getNonogramMilestoneLine(
  puzzleId: string,
  milestonePct: 25 | 50 | 75 | 100,
): string | null {
  if (puzzleId.startsWith('p04-nonogram')) {
    return VOL1_LIVING_WORLD_WIT.nonogramMilestones[milestonePct] ?? null;
  }
  if (puzzleId.startsWith('v3-p04-nonogram')) {
    const map = vol3WitRaw.nonogramMilestones as Record<string, string> | undefined;
    return map?.[String(milestonePct)] ?? null;
  }
  if (puzzleId.startsWith('v4-p04-nonogram')) {
    const m = vol4WitRaw.nonogramMilestones;
    if (!m) return null;
    if (milestonePct === 25) return m.quarterDone ?? null;
    if (milestonePct === 50) return m.halfway ?? null;
    if (milestonePct === 100) return m.complete ?? null;
    return null;
  }
  if (puzzleId.startsWith('v5-p04-nonogram')) {
    const map = vol5WitRaw.nonogramMilestones as Record<string, string> | undefined;
    return map?.[String(milestonePct)] ?? null;
  }
  if (puzzleId.startsWith('v6-p04-nonogram')) {
    const map = vol6WitRaw.nonogramMilestones as Record<string, string> | undefined;
    return map?.[String(milestonePct)] ?? null;
  }
  return null;
}

export function getCrosswordSolvedWit(
  puzzleId: string,
  kind: 'mini-crossword' | 'classic-crossword',
): string | null {
  if (puzzleId.startsWith('p01-mini-crossword') || puzzleId.startsWith('p11-classic-crossword')) {
    return kind === 'classic-crossword'
      ? VOL1_LIVING_WORLD_WIT.crosswordToast.classicSolved
      : VOL1_LIVING_WORLD_WIT.crosswordToast.miniSolved;
  }
  if (puzzleId.startsWith('v3-p01-mini-crossword') || puzzleId.startsWith('v3-p10-classic-crossword')) {
    return kind === 'classic-crossword'
      ? vol3WitRaw.crosswordToast?.classicSolved ?? null
      : vol3WitRaw.crosswordToast?.miniSolved ?? null;
  }
  if (puzzleId.startsWith('v4-p01-mini-crossword') || puzzleId.startsWith('v4-p11-classic-crossword')) {
    return kind === 'classic-crossword'
      ? vol4WitRaw.crosswordAndSearchToasts?.classicComplete ?? null
      : vol4WitRaw.crosswordAndSearchToasts?.miniComplete ?? null;
  }
  if (puzzleId.startsWith('v5-p01-mini-crossword') || puzzleId.startsWith('v5-p11-classic-crossword')) {
    return kind === 'classic-crossword'
      ? vol5WitRaw.crosswordAndSearchToasts?.classicComplete ?? null
      : vol5WitRaw.crosswordAndSearchToasts?.miniComplete ?? null;
  }
  if (puzzleId.startsWith('v6-p01-mini-crossword') || puzzleId.startsWith('v6-p11-classic-crossword')) {
    return kind === 'classic-crossword'
      ? vol6WitRaw.crosswordAndSearchToasts?.classicComplete ?? null
      : vol6WitRaw.crosswordAndSearchToasts?.miniComplete ?? null;
  }
  return null;
}

export function getWordSearchWitLine(
  puzzleId: string,
  kind: 'wordFound' | 'halfway' | 'allFound',
): string | null {
  if (puzzleId.startsWith('p06-word-search')) {
    return VOL1_LIVING_WORLD_WIT.wordSearchToast[kind];
  }
  if (puzzleId.startsWith('v4-p08-word-search')) {
    if (kind === 'halfway') return vol4WitRaw.crosswordAndSearchToasts?.wordSearchHalfway ?? null;
    if (kind === 'allFound') return vol4WitRaw.crosswordAndSearchToasts?.wordSearchComplete ?? null;
    return null;
  }
  if (puzzleId.startsWith('v5-p06-word-search')) {
    if (kind === 'halfway') return vol5WitRaw.crosswordAndSearchToasts?.wordSearchHalfway ?? null;
    if (kind === 'allFound') return vol5WitRaw.crosswordAndSearchToasts?.wordSearchComplete ?? null;
    return null;
  }
  if (puzzleId.startsWith('v6-p06-word-search')) {
    if (kind === 'halfway') return vol6WitRaw.crosswordAndSearchToasts?.wordSearchHalfway ?? null;
    if (kind === 'allFound') return vol6WitRaw.crosswordAndSearchToasts?.wordSearchComplete ?? null;
    return null;
  }
  return null;
}

export function getDotToDotStudioWit(
  puzzleId: string,
  kind: 'dotsConnected' | 'framed',
): string | null {
  if (puzzleId.startsWith('v3-p03-dot-to-dot')) {
    return vol3WitRaw.dragonflyStudioToast?.[kind] ?? null;
  }
  return null;
}

export function getRebusWrongNudge(frameId: string): string {
  return (
    VOL1_LIVING_WORLD_WIT.rebusHintNudges.byFrameId[frameId] ??
    VOL3_REBUS_BY_ID[frameId] ??
    VOL5_REBUS_BY_ID[frameId] ??
    VOL6_REBUS_BY_ID[frameId] ??
    VOL1_LIVING_WORLD_WIT.rebusHintNudges.universalFallbackNudge
  );
}

// ---------------------------------------------------------------------------
// Volume 2 ("The Ship-in-a-Bottle Archipelago") Living-World Wit Registry
// ---------------------------------------------------------------------------

export const VOL2_LIVING_WORLD_WIT = vol2WitRaw;

const VOL2_SPOT_DIFF_BY_ID: Record<string, { shortLabel: string; punchline: string }> =
  Object.fromEntries(
    vol2WitRaw.spotDiffPunchlines.items.map((item) => [
      item.id,
      { shortLabel: item.shortLabel, punchline: item.punchline },
    ]),
  );

const VOL2_HIDDEN_BY_ID: Record<string, { name: string; discoveryQuip: string }> =
  Object.fromEntries(
    vol2WitRaw.hiddenPicturesWit.items.map((item) => [
      item.id,
      { name: item.name, discoveryQuip: item.discoveryQuip },
    ]),
  );

const VOL2_CRYPTO_BY_ID: Record<string, string> = vol2WitRaw.cryptogramWit.byPuzzleId;
const VOL2_LADDER_BY_ID: Record<string, string> = vol2WitRaw.wordLadderWit.byLadderId;
const VOL2_MAZE_BY_ID: Record<string, string> = vol2WitRaw.mazeZipWit.byPuzzleId;

function isVol2Puzzle(puzzleId: string): boolean {
  return puzzleId.startsWith('v2-');
}

export function getVol2SpotDiffPunchline(targetId: string, fallbackCaption: string): string {
  return VOL2_SPOT_DIFF_BY_ID[targetId]?.punchline ?? fallbackCaption;
}

export function getVol2SpotDiffLabel(targetId: string, fallbackLabel: string): string {
  return VOL2_SPOT_DIFF_BY_ID[targetId]?.shortLabel ?? fallbackLabel;
}

export function getVol2SpotDiffLine(
  puzzleId: string,
  kind: 'nearMiss' | 'halfway' | 'allFound',
): string | null {
  if (!puzzleId.startsWith('v2-p01-spot-diff')) return null;
  return vol2WitRaw.spotDiffPunchlines[kind];
}

export function getHiddenPictureDiscoveryQuip(objectId: string, fallbackText: string): string {
  return (
    VOL2_HIDDEN_BY_ID[objectId]?.discoveryQuip ??
    VOL6_HIDDEN_BY_ID[objectId]?.discoveryQuip ??
    fallbackText
  );
}

export function getHiddenPicturesMilestoneLine(
  puzzleId: string,
  kind: 'halfway' | 'allFound',
): string | null {
  if (puzzleId.startsWith('v2-p02-hidden-pictures')) {
    return vol2WitRaw.hiddenPicturesWit[kind];
  }
  if (puzzleId.startsWith('v6-p02b-hidden-pictures')) {
    return kind === 'halfway'
      ? vol6WitRaw.hiddenPicturesWit?.halfwayToast ?? null
      : vol6WitRaw.hiddenPicturesWit?.completeToast ?? null;
  }
  return null;
}

export function getSudokuWitLine(
  puzzleId: string,
  kind: 'conflictNudge' | 'pencilModeOn' | 'halfway6x6' | 'halfway9x9' | 'solved6x6' | 'solved9x9',
): string | null {
  if (!isVol2Puzzle(puzzleId)) return null;
  return vol2WitRaw.sudokuWit[kind];
}

export function getQueensWitLine(
  puzzleId: string,
  kind: 'touchClash' | 'rowColClash' | 'firstCrown' | 'halfway' | 'solved',
): string | null {
  if (!isVol2Puzzle(puzzleId)) return null;
  return vol2WitRaw.queensWit[kind];
}

export function getCryptogramWitLine(
  puzzleId: string,
  kind: 'selfMapNudge' | 'halfwayDecode',
): string | null {
  if (!isVol2Puzzle(puzzleId)) return null;
  return vol2WitRaw.cryptogramWit[kind];
}

export function getCryptogramSolvedLine(entryId: string): string | null {
  return VOL2_CRYPTO_BY_ID[entryId] ?? null;
}

export function getCodewordWitLine(
  puzzleId: string,
  kind: 'duplicateLetter' | 'milestone6' | 'milestone12' | 'solved',
): string | null {
  if (!isVol2Puzzle(puzzleId)) return null;
  return vol2WitRaw.codewordWit[kind];
}

export function getWordLadderWitLine(
  puzzleId: string,
  kind: 'twoLetterDiff' | 'notAWord',
): string | null {
  if (!isVol2Puzzle(puzzleId)) return null;
  return vol2WitRaw.wordLadderWit[kind];
}

export function getWordLadderSolvedLine(puzzleId: string): string | null {
  for (const [key, line] of Object.entries(VOL2_LADDER_BY_ID)) {
    if (puzzleId === key || puzzleId.includes(key)) {
      return line;
    }
  }
  return null;
}

export function getMazeZipWitLine(
  puzzleId: string,
  kind: 'deadEnd' | 'missedCellsZip' | 'wrongOrderZip',
): string | null {
  if (!isVol2Puzzle(puzzleId)) return null;
  return vol2WitRaw.mazeZipWit[kind];
}

export function getMazeZipSolvedLine(puzzleId: string): string | null {
  for (const [key, line] of Object.entries(VOL2_MAZE_BY_ID)) {
    if (puzzleId === key || puzzleId.includes(key)) {
      return line;
    }
  }
  return null;
}
