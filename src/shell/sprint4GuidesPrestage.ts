/**
 * Isolated Drop-In Pre-Stage for Sprint 4 Classics (#27-#35):
 *   #27 brass-filigree        (Slitherlink)
 *   #28 golden-thread         (Strands)
 *   #29 brass-kakuro          (Kakuro / Cross-Sums)
 *   #30 lantern-tents         (Tents & Trees)
 *   #31 clockwork-skyscrapers (Skyscrapers)
 *   #32 starlight-battle      (Star Battle)
 *   #33 clockwork-tectonic    (Suguru / Tectonic)
 *   #34 brass-hitori          (Hitori)
 *   #35 brass-nurikabe        (Nurikabe / Island-Stream Logic)
 *
 * Strictly isolated from src/contracts/puzzle.ts & public/puzzles/library.json so the Sprint 3
 * publish fence stays 100% pristine while every GenreTheme, HowToPlayGuide, Living Wit stamp,
 * and engraved SVG diagram is ready for instant drop-in activation when Sprint 4 unlocks.
 */

import rawHitoriCopy from '../../content/shared/brass-hitori-copy.json';
import rawKakuroCopy from '../../content/shared/brass-kakuro-copy.json';
import rawNurikabeCopy from '../../content/shared/brass-nurikabe-copy.json';
import rawTectonicCopy from '../../content/shared/clockwork-tectonic-copy.json';
import rawLanternTentsCopy from '../../content/shared/lantern-tents-copy.json';
import rawGames3132Copy from '../../content/shared/sprint4-games-31-32-copy.json';
import rawNewGamesCopy from '../../content/shared/sprint4-new-games-copy.json';
import type { GenreIconKey, GenreThemeMeta } from './genreTheme';

export { Sprint4HowToPlayDiagram, type Sprint4HowToPlayDiagramProps } from './sprint4DiagramsPrestage';

export type Sprint4PrestageKind =
  | 'brass-filigree'
  | 'golden-thread'
  | 'brass-kakuro'
  | 'lantern-tents'
  | 'clockwork-skyscrapers'
  | 'starlight-battle'
  | 'clockwork-tectonic'
  | 'brass-hitori'
  | 'brass-nurikabe';

export const SPRINT4_PRESTAGE_KINDS: readonly Sprint4PrestageKind[] = [
  'brass-filigree',
  'golden-thread',
  'brass-kakuro',
  'lantern-tents',
  'clockwork-skyscrapers',
  'starlight-battle',
  'clockwork-tectonic',
  'brass-hitori',
  'brass-nurikabe',
] as const;

export type Sprint4PrestageIconKey =
  | GenreIconKey
  | 'filigree'
  | 'thread'
  | 'kakuro'
  | 'tents'
  | 'skyscrapers'
  | 'starlight'
  | 'tectonic'
  | 'hitori'
  | 'nurikabe';

export interface Sprint4GenreThemeMeta extends Omit<GenreThemeMeta, 'icon'> {
  icon: Sprint4PrestageIconKey;
  /** Safe fallback icon key already in GenreIconKey until union expands */
  fallbackIcon: GenreIconKey;
  gameNumber: number;
  moodId: 'clockwork-logic' | 'ink-and-wit';
}

export interface Sprint4PrestageGuide {
  kind: Sprint4PrestageKind;
  gameNumber: number;
  title: string;
  body: string;
  steps: [string, string, string];
  proTip: string;
  touchTip: string;
  desktopTip: string;
}

export interface Sprint4LivingWitMeta {
  kind: Sprint4PrestageKind;
  stampLabel: string;
  inkAccentHex: string;
  textOnAccentHex: string;
  startQuip: string;
  /** Warm past-tense celebratory craftsman reaction rendered post-solve in MarginNote & CompletionRibbon */
  solvedReaction: string;
  nonSpoilerRetryLine: string;
}

interface RawSprint4GameRecord {
  gameNumber: number;
  type: string;
  displayName: string;
  fieldGuide: {
    title: string;
    body: string;
    steps: [string, string, string];
    proTip: string;
  };
  livingWorldWit: {
    stampLabel: string;
    inkAccentHex: string;
    textOnAccentHex: string;
    startQuip: string;
    nonSpoilerRetryLine: string;
  };
}

const RAW_27_28 = (rawNewGamesCopy as unknown as { games: RawSprint4GameRecord[] }).games;
const RAW_29 = rawKakuroCopy as unknown as RawSprint4GameRecord;
const RAW_30 = rawLanternTentsCopy as unknown as RawSprint4GameRecord;
const RAW_31_32 = (rawGames3132Copy as unknown as { games: RawSprint4GameRecord[] }).games;
const RAW_33 = rawTectonicCopy as unknown as RawSprint4GameRecord;
const RAW_34 = rawHitoriCopy as unknown as RawSprint4GameRecord;
const RAW_35 = rawNurikabeCopy as unknown as RawSprint4GameRecord;

const JSON_RECORD_BY_KIND = new Map<string, RawSprint4GameRecord>();
for (const entry of [...RAW_27_28, RAW_29, RAW_30, ...RAW_31_32, RAW_33, RAW_34, RAW_35]) {
  if (entry?.type) {
    JSON_RECORD_BY_KIND.set(entry.type, entry);
  }
}

/** WCAG-AA (>= 4.5:1 on #F7F3E9 / #FAF7F0) risograph editorial print signatures for all 8 Sprint 4 games */
export const SPRINT4_GENRE_THEMES: Record<Sprint4PrestageKind, Sprint4GenreThemeMeta> = {
  'brass-filigree': {
    gameNumber: 27,
    moodId: 'clockwork-logic',
    badge: 'FILIGREE',
    sealMotto: 'LOOPED',
    primary: '#8F5E1E',
    secondary: '#1B6B6E',
    icon: 'filigree',
    fallbackIcon: 'bridges',
  },
  'golden-thread': {
    gameNumber: 28,
    moodId: 'ink-and-wit',
    badge: 'STRANDS',
    sealMotto: 'WOVEN',
    primary: '#1B6B6E',
    secondary: '#D49A2A',
    icon: 'thread',
    fallbackIcon: 'compass',
  },
  'brass-kakuro': {
    gameNumber: 29,
    moodId: 'clockwork-logic',
    badge: 'KAKURO',
    sealMotto: 'BALANCED',
    primary: '#1D4E89',
    secondary: '#D49A2A',
    icon: 'kakuro',
    fallbackIcon: 'calcudoku',
  },
  'lantern-tents': {
    gameNumber: 30,
    moodId: 'clockwork-logic',
    badge: 'TENTS',
    sealMotto: 'PITCHED',
    primary: '#266541',
    secondary: '#F0B841',
    icon: 'tents',
    fallbackIcon: 'lantern',
  },
  'clockwork-skyscrapers': {
    gameNumber: 31,
    moodId: 'clockwork-logic',
    badge: 'SKYSCRAPERS',
    sealMotto: 'TOWERED',
    primary: '#1D4E89',
    secondary: '#D49A2A',
    icon: 'skyscrapers',
    fallbackIcon: 'numgrid',
  },
  'starlight-battle': {
    gameNumber: 32,
    moodId: 'clockwork-logic',
    badge: 'STAR BATTLE',
    sealMotto: 'STARRED',
    primary: '#653C78',
    secondary: '#F0B841',
    icon: 'starlight',
    fallbackIcon: 'crown',
  },
  'clockwork-tectonic': {
    gameNumber: 33,
    moodId: 'clockwork-logic',
    badge: 'TECTONIC',
    sealMotto: 'CHAMBERED',
    primary: '#C23B2B',
    secondary: '#1B6B6E',
    icon: 'tectonic',
    fallbackIcon: 'numgrid',
  },
  'brass-hitori': {
    gameNumber: 34,
    moodId: 'clockwork-logic',
    badge: 'HITORI',
    sealMotto: 'ETCHED',
    primary: '#8F5E1E',
    secondary: '#5B4636',
    icon: 'hitori',
    fallbackIcon: 'mosaic',
  },
  'brass-nurikabe': {
    gameNumber: 35,
    moodId: 'clockwork-logic',
    badge: 'NURIKABE',
    sealMotto: 'STREAMED',
    primary: '#1B6B6E',
    secondary: '#D49A2A',
    icon: 'nurikabe',
    fallbackIcon: 'mosaic',
  },
};

const SPRINT4_CONTROLS: Record<Sprint4PrestageKind, { touchTip: string; desktopTip: string }> = {
  'brass-filigree': {
    touchTip: 'Tap between brass pins to lay wire, tap twice for an × gap, or drag along edges.',
    desktopTip: 'Click edge segments to toggle wire or ×; right-click marks × fast, Ctrl+Z undoes.',
  },
  'golden-thread': {
    touchTip: 'Glide continuously across touching letters in all 8 directions, lift to stitch.',
    desktopTip: 'Click and drag across adjacent letters in any direction; release to weave the word.',
  },
  'brass-kakuro': {
    touchTip: 'Tap any white ledger cell and enter 1–9 on the paper number pad below.',
    desktopTip: 'Click a cell and type digits 1–9; Backspace erases, arrow keys step across lanes.',
  },
  'lantern-tents': {
    touchTip: 'Tap an orchard square to pitch a tent, tap again to mark grass ×, third tap clears.',
    desktopTip: 'Left-click cycles Tent and Grass ×; right-click marks grass directly, Ctrl+Z undoes.',
  },
  'clockwork-skyscrapers': {
    touchTip: 'Tap a city plot and raise heights 1–N from the paper number pad below.',
    desktopTip: 'Click a plot and type 1–N directly; arrow keys glide between blocks, Ctrl+Z undoes.',
  },
  'starlight-battle': {
    touchTip: 'Tap a square to set a brass star, tap twice to mark an × halo, third tap clears.',
    desktopTip: 'Left-click sets stars or × marks; right-click places × directly to clear halos fast.',
  },
  'clockwork-tectonic': {
    touchTip: 'Tap a chamber cell and enter 1–5 from the paper number pad below.',
    desktopTip: 'Click a chamber cell and type 1–5; Backspace erases and Ctrl+Z undoes any slip.',
  },
  'brass-hitori': {
    touchTip: 'Tap a duplicate number to shade it walnut-dark; tap again to circle it safe.',
    desktopTip: 'Click to cycle Shaded and Circled; right-click marks safe white digits directly.',
  },
  'brass-nurikabe': {
    touchTip: 'Tap blank squares to shade sea-glass water; tap twice to dot safe island parchment.',
    desktopTip: 'Left-click cycles Sea and Island Dot; right-click places island dots fast, Ctrl+Z undoes.',
  },
};

function requireJsonRecord(kind: Sprint4PrestageKind): RawSprint4GameRecord {
  const rec = JSON_RECORD_BY_KIND.get(kind);
  if (!rec) {
    throw new Error(`Missing Sprint 4 prestage copy JSON for "${kind}"`);
  }
  return rec;
}

function buildPrestageGuide(kind: Sprint4PrestageKind): Sprint4PrestageGuide {
  const fromJson = requireJsonRecord(kind);
  const controls = SPRINT4_CONTROLS[kind];
  return {
    kind,
    gameNumber: fromJson.gameNumber,
    title: fromJson.fieldGuide.title,
    body: fromJson.fieldGuide.body,
    steps: fromJson.fieldGuide.steps,
    proTip: fromJson.fieldGuide.proTip,
    touchTip: controls.touchTip,
    desktopTip: controls.desktopTip,
  };
}

/** Pass 25 [P1-MAJOR-SPRINT4-VICTORY-COPY]: Warm past-tense celebratory craftsman reactions for all 9 Arcade II classics (<= 66 chars) */
const SPRINT4_SOLVED_REACTIONS: Record<Sprint4PrestageKind, string> = {
  'brass-filigree': "Every brass pin ringed in unbroken gilt—a watchmaker's triumph!",
  'golden-thread': 'Every golden seam woven edge-to-edge—the silk loom sings!',
  'brass-kakuro': 'Every angled sum balanced clean—zero repeat digits in the ledger!',
  'lantern-tents': 'Every lantern tent pitched snug beside its orchard pine!',
  'clockwork-skyscrapers': 'Every brass spire raised to match each street sightline!',
  'starlight-battle': 'Every chamber crowned with starlight—zero halos crossed!',
  'clockwork-tectonic': 'Every polyomino chamber filled true—zero touching twins!',
  'brass-hitori': 'Every duplicate shaded walnut-dark—one unbroken white circuit!',
  'brass-nurikabe': 'One continuous sea-glass stream carved around every island!',
};

function buildLivingWit(kind: Sprint4PrestageKind): Sprint4LivingWitMeta {
  const fromJson = requireJsonRecord(kind);
  return {
    kind,
    stampLabel: fromJson.livingWorldWit.stampLabel,
    inkAccentHex: fromJson.livingWorldWit.inkAccentHex,
    textOnAccentHex: fromJson.livingWorldWit.textOnAccentHex,
    startQuip: fromJson.livingWorldWit.startQuip,
    solvedReaction: SPRINT4_SOLVED_REACTIONS[kind],
    nonSpoilerRetryLine: fromJson.livingWorldWit.nonSpoilerRetryLine,
  };
}

export const SPRINT4_HOW_TO_PLAY_GUIDES: Record<Sprint4PrestageKind, Sprint4PrestageGuide> = {
  'brass-filigree': buildPrestageGuide('brass-filigree'),
  'golden-thread': buildPrestageGuide('golden-thread'),
  'brass-kakuro': buildPrestageGuide('brass-kakuro'),
  'lantern-tents': buildPrestageGuide('lantern-tents'),
  'clockwork-skyscrapers': buildPrestageGuide('clockwork-skyscrapers'),
  'starlight-battle': buildPrestageGuide('starlight-battle'),
  'clockwork-tectonic': buildPrestageGuide('clockwork-tectonic'),
  'brass-hitori': buildPrestageGuide('brass-hitori'),
  'brass-nurikabe': buildPrestageGuide('brass-nurikabe'),
};

export const SPRINT4_LIVING_WIT: Record<Sprint4PrestageKind, Sprint4LivingWitMeta> = {
  'brass-filigree': buildLivingWit('brass-filigree'),
  'golden-thread': buildLivingWit('golden-thread'),
  'brass-kakuro': buildLivingWit('brass-kakuro'),
  'lantern-tents': buildLivingWit('lantern-tents'),
  'clockwork-skyscrapers': buildLivingWit('clockwork-skyscrapers'),
  'starlight-battle': buildLivingWit('starlight-battle'),
  'clockwork-tectonic': buildLivingWit('clockwork-tectonic'),
  'brass-hitori': buildLivingWit('brass-hitori'),
  'brass-nurikabe': buildLivingWit('brass-nurikabe'),
};

export function isSprint4PrestageKind(value: string): value is Sprint4PrestageKind {
  return (SPRINT4_PRESTAGE_KINDS as readonly string[]).includes(value);
}

export function getSprint4PrestageGuide(kind: Sprint4PrestageKind): Sprint4PrestageGuide {
  return SPRINT4_HOW_TO_PLAY_GUIDES[kind];
}

export function getSprint4GenreTheme(kind: Sprint4PrestageKind): Sprint4GenreThemeMeta {
  return SPRINT4_GENRE_THEMES[kind];
}

export function getSprint4LivingWit(kind: Sprint4PrestageKind): Sprint4LivingWitMeta {
  return SPRINT4_LIVING_WIT[kind];
}
