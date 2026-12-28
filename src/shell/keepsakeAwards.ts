/**
 * Watchmaker's & Grand Omnibus Collector Stamps (32 Bespoke Engraved Brass Seals).
 * Consumes content/shared/keepsake-awards.json (award-01..12) +
 * content/shared/collector-stamps-expanded.json (award-13..24) +
 * Sprint 4 Conservatory & Brass Arcade II Seals (award-25..32)
 * and derives 100% real unlocked status & live progress across all published volumes.
 */

import rawExpandedAwardsJson from '../../content/shared/collector-stamps-expanded.json';
import rawAwardsJson from '../../content/shared/keepsake-awards.json';
import rawVol6VaultAndStampsJson from '../../content/vol6/vault-and-stamps-vol6.json';
import type { VolumeManifest, VolumePageRef } from '../contracts/puzzle';
import {
  CURATED_PLAYLISTS,
  resolveCuratedPlaylistEntries,
  type CrossVolumePageEntry,
} from './curatedPlaylists';
import type { LibraryVolumeRef } from './libraryCatalog';
import {
  countSolvedPagesForVolume,
  isPageStamped,
  loadBookSave,
  type BookSaveState,
  type PageSaveRecord,
} from './storage';

export interface KeepsakeAwardDefinition {
  id: string;
  order: number;
  title: string;
  criteria: string;
  ribbonQuip: string;
  motif: string;
  accentHex: string;
  textOnAccentHex: string;
}

export interface KeepsakeAwardsCatalog {
  schemaVersion: string;
  brandIdentity: string;
  galleryTitle: string;
  gallerySubtitle: string;
  stamps: KeepsakeAwardDefinition[];
}

export interface EvaluatedKeepsakeAward {
  stamp: KeepsakeAwardDefinition;
  unlocked: boolean;
  progressCurrent: number;
  progressTarget: number;
  progressLabel: string;
  /** WCAG-AA legible ink hex when rendering text on light cotton-rag parchment */
  parchmentInkHex: string;
}

export interface KeepsakeAwardEvalContext {
  pages: VolumePageRef[];
  puzzles: Record<string, PageSaveRecord<unknown>>;
  vaultCracked?: boolean;
  /** True when the player has painted with Paper Smudger or Colorless Blender Marker */
  blenderToolUsed?: boolean;
  /** Number of puzzles solved during the current active session */
  sessionSolvedCount?: number;
  /** Permanently latched Collector Stamp IDs persisted inside BookSaveState */
  earnedStampIds?: readonly string[];
  /** Live total of earned Bronze/Silver/Gold Trophy Cabinet medallions (powers award-44-trophy-pioneer) */
  earnedTrophyMedalsCount?: number;
}

export const SPRINT4_COLLECTOR_STAMPS: KeepsakeAwardDefinition[] = [
  {
    id: 'award-25-conservatory-virtuoso',
    order: 25,
    title: 'Conservatory Virtuoso',
    criteria: 'Solve 6 or more pages in Issue No. 03: The Brass Gramophone Conservatory.',
    ribbonQuip: 'Six conservatory recitals stamped—brass reeds humming in key.',
    motif: 'gramophone-horn',
    accentHex: '#653C78',
    textOnAccentHex: '#F7F3E9',
  },
  {
    id: 'award-26-conservatory-vault',
    order: 26,
    title: 'Conservatory Vault Cracker',
    criteria: "Collect all five conservatory brass seals and unseal Vol. 03's Back-Cover Vault.",
    ribbonQuip: "Downbeat struck—the conservatory's brass metronome swings open!",
    motif: 'metronome-key',
    accentHex: '#8F5E1E',
    textOnAccentHex: '#F7F3E9',
  },
  {
    id: 'award-27-glass-dragonfly-painter',
    order: 27,
    title: 'Glass Dragonfly Painter',
    criteria: 'Complete or frame The Clockwork Glass Dragonfly (Vol. 03 p.03).',
    ribbonQuip: 'Stained-glass dragonfly wings pinned clean under the dome.',
    motif: 'dragonfly-wings',
    accentHex: '#1B6B6E',
    textOnAccentHex: '#F7F3E9',
  },
  {
    id: 'award-28-apothecary-hawkeye',
    order: 28,
    title: 'Apothecary Hawkeye',
    criteria: 'Spot all shelf swaps on The Clockwork Apothecary Shelf (Vol. 03 p.11).',
    ribbonQuip: 'Every brass vial and cork stopper accounted for on both plates.',
    motif: 'apothecary-vial',
    accentHex: '#C23B2B',
    textOnAccentHex: '#F7F3E9',
  },
  {
    id: 'award-29-jazz-maestra-encore',
    order: 29,
    title: 'Jazz Maestra Encore',
    criteria: 'Rescue the Jazz Maestra in Hold the Turntable! (Vol. 03 p.08).',
    ribbonQuip: 'The vinyl kept spinning—not a single ruby pin out of groove.',
    motif: 'vinyl-disc',
    accentHex: '#1D4E89',
    textOnAccentHex: '#F7F3E9',
  },
  {
    id: 'award-30-arcade2-trailblazer',
    order: 30,
    title: 'Arcade II Trailblazer',
    criteria: 'Stamp any one of the 9 new Brass Arcade Vol. 2 classics (#27–#35).',
    ribbonQuip: 'First gears turned on the grand nine-game Arcade II workbench.',
    motif: 'arcade-compass-star',
    accentHex: '#8A5D22',
    textOnAccentHex: '#F7F3E9',
  },
  {
    id: 'award-31-logic-architect',
    order: 31,
    title: 'Logic Architect',
    criteria: 'Solve 5 distinct Brass Arcade Vol. 2 classics (#27–#35) across the anthology.',
    ribbonQuip: 'Five fresh logic machines mastered with pure deduction.',
    motif: 'caliper-blueprint',
    accentHex: '#266541',
    textOnAccentHex: '#F7F3E9',
  },
  {
    id: 'award-32-grand-anthology-polymath',
    order: 32,
    title: 'Grand Anthology Polymath',
    criteria: 'Solve 15+ distinct puzzle kinds across the anthology.',
    ribbonQuip: 'Fifteen distinct presses mastered—true polymath of the house!',
    motif: 'polymath-crown',
    accentHex: '#9A3424',
    textOnAccentHex: '#F7F3E9',
  },
];

export const SPRINT5_COLLECTOR_STAMPS: KeepsakeAwardDefinition[] = [
  {
    id: 'award-33-express-conductor',
    order: 33,
    title: 'Midnight Express Conductor',
    criteria: 'Solve 6 or more pages in Issue No. 04: The Midnight Express Dining Car.',
    ribbonQuip: 'Six dining-car stations stamped—full steam through the pass!',
    motif: 'conductor-cap',
    accentHex: '#1D4E89',
    textOnAccentHex: '#F7F3E9',
  },
  {
    id: 'award-34-dining-car-vault',
    order: 34,
    title: 'Dining Car Vault Cracker',
    criteria: "Collect all five express brass seals and unseal Vol. 04's Back-Cover Vault.",
    ribbonQuip: 'Brass brake clasp sprung—your golden express ticket shines!',
    motif: 'express-ticket',
    accentHex: '#8F5E1E',
    textOnAccentHex: '#F7F3E9',
  },
  {
    id: 'award-35-art-deco-plate-artist',
    order: 35,
    title: 'Art Deco Plate Artist',
    criteria: 'Complete or frame the Midnight Express Locomotive Studio plate (Vol. 04 p.03).',
    ribbonQuip: 'Art-Deco Alpine locomotive plate glazed crisp for the parlor car.',
    motif: 'art-deco-arch',
    accentHex: '#1B6B6E',
    textOnAccentHex: '#F7F3E9',
  },
  {
    id: 'award-36-express-hawkeye',
    order: 36,
    title: 'Express Hawkeye',
    criteria: "Spot every dining-car swap on Vol. 04's mirrored brass plates.",
    ribbonQuip: 'Every silver cloche and goblet swap caught across both views.',
    motif: 'dining-cloche',
    accentHex: '#C23B2B',
    textOnAccentHex: '#F7F3E9',
  },
];

export const SPRINT6_COLLECTOR_STAMPS: KeepsakeAwardDefinition[] = [
  {
    id: 'award-37-cloud-top-botanist',
    order: 37,
    title: 'Cloud-Top Botanist',
    criteria: 'Solve 6 or more pages in Issue No. 05: The Cloud-Top Botanical Observatory.',
    ribbonQuip: 'Six sky-dome notebooks stamped—moon-orchids thriving in starlight!',
    motif: 'observatory-dome',
    accentHex: '#266541',
    textOnAccentHex: '#F7F3E9',
  },
  {
    id: 'award-38-observatory-vault',
    order: 38,
    title: 'Observatory Vault Cracker',
    criteria: "Collect all five glasshouse brass seals and unseal Vol. 05's Back-Cover Vault.",
    ribbonQuip: 'Skylight latch sprung—the nocturnal orchid dome opens to the stars!',
    motif: 'skylight-key',
    accentHex: '#8F5E1E',
    textOnAccentHex: '#F7F3E9',
  },
  {
    id: 'award-39-celestial-plate-artist',
    order: 39,
    title: 'Celestial Plate Artist',
    criteria: 'Complete or frame the Observatory Star Plate (Vol. 05 p.03).',
    ribbonQuip: 'Woodblock constellations glazed luminous for the glasshouse gallery.',
    motif: 'brass-astrolabe',
    accentHex: '#1B6B6E',
    textOnAccentHex: '#F7F3E9',
  },
  {
    id: 'award-40-skyline-hawkeye',
    order: 40,
    title: 'Observatory Hawkeye',
    criteria: "Spot every glasshouse swap across Vol. 05's mirrored cloud-deck plates.",
    ribbonQuip: 'Every refractor lens and specimen swap caught cleanly from both angles.',
    motif: 'brass-refractor',
    accentHex: '#1D4E89',
    textOnAccentHex: '#F7F3E9',
  },
];

export const SPRINT7_COLLECTOR_STAMPS: KeepsakeAwardDefinition[] = Array.isArray(
  (rawVol6VaultAndStampsJson as { collectorStamps?: unknown }).collectorStamps,
)
  ? (
      rawVol6VaultAndStampsJson as {
        collectorStamps: Array<{
          id: string;
          order: number;
          title: string;
          criteria: string;
          ribbonQuip: string;
          motif: string;
          accentHex: string;
          textOnAccentHex: string;
        }>;
      }
    ).collectorStamps.map((s) => ({
      id: s.id,
      order: s.order,
      title: s.title,
      criteria: s.criteria,
      ribbonQuip: s.ribbonQuip,
      motif: s.motif,
      accentHex: s.accentHex,
      textOnAccentHex: s.textOnAccentHex,
    }))
  : [];

const SPRINT4_ARCADE2_KINDS = new Set<string>([
  'brass-filigree',
  'golden-thread',
  'brass-kakuro',
  'lantern-tents',
  'clockwork-skyscrapers',
  'starlight-battle',
  'clockwork-tectonic',
  'brass-hitori',
  'brass-nurikabe',
]);

const BASE_EXPANDED_CATALOG: KeepsakeAwardsCatalog =
  rawExpandedAwardsJson as KeepsakeAwardsCatalog;

export const KEEPSAKE_AWARDS_CATALOG: KeepsakeAwardsCatalog =
  rawAwardsJson as KeepsakeAwardsCatalog;

export const EXPANDED_COLLECTOR_AWARDS_CATALOG: KeepsakeAwardsCatalog = {
  ...BASE_EXPANDED_CATALOG,
  stamps: [
    ...BASE_EXPANDED_CATALOG.stamps,
    ...SPRINT4_COLLECTOR_STAMPS,
    ...SPRINT5_COLLECTOR_STAMPS,
    ...SPRINT6_COLLECTOR_STAMPS,
    ...SPRINT7_COLLECTOR_STAMPS,
  ].sort((a, b) => a.order - b.order),
};

export const ALL_COLLECTOR_STAMPS: KeepsakeAwardDefinition[] = [
  ...KEEPSAKE_AWARDS_CATALOG.stamps,
  ...EXPANDED_COLLECTOR_AWARDS_CATALOG.stamps,
].sort((a, b) => a.order - b.order);

export interface ExpandedAwardEvalContext {
  activeVolumeId?: string;
  activeManifest?: VolumeManifest;
  activePuzzles?: Record<string, PageSaveRecord<unknown>>;
  activeVaultCracked?: boolean;
  publishedVolumes?: LibraryVolumeRef[];
  loadedVolumeManifests?: Record<string, VolumeManifest>;
  allVolumeEntries?: CrossVolumePageEntry[];
  /** Permanently latched Collector Stamp IDs persisted inside BookSaveState */
  earnedStampIds?: readonly string[];
  /** Live total of earned Bronze/Silver/Gold Trophy Cabinet medallions (powers award-44-trophy-pioneer) */
  earnedTrophyMedalsCount?: number;
}

export const BLENDER_TOOL_STORAGE_KEY = 'gm_used_blender_tool';

const SITTING_WINDOW_MS = 4 * 60 * 60 * 1000; // 4-hour continuous sitting window

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function hasCustomArtworkDataUrl(puzzleId: string, rawData: unknown): boolean {
  const rec = asRecord(rawData);
  if (rec) {
    if (typeof rec.artworkDataUrl === 'string' && rec.artworkDataUrl.startsWith('data:image/')) {
      return true;
    }
    if (rec.freeFramed === true) {
      return true;
    }
    const cs = asRecord(rec.coloringState);
    if (cs) {
      if (typeof cs.artworkDataUrl === 'string' && cs.artworkDataUrl.startsWith('data:image/')) {
        return true;
      }
      if (cs.freeFramed === true) {
        return true;
      }
    }
  }
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const saved = window.localStorage.getItem(`gm_artwork_${puzzleId}`);
      if (saved && saved.startsWith('data:image/')) {
        return true;
      }
    }
  } catch {
    // Private browsing or unavailable localStorage
  }
  return false;
}

function readPersistedBlenderToolFlag(): boolean {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage.getItem(BLENDER_TOOL_STORAGE_KEY) === '1';
    }
  } catch {
    // Ignore storage read restrictions
  }
  return false;
}

export function markBlenderToolUsed(): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(BLENDER_TOOL_STORAGE_KEY, '1');
    }
  } catch {
    // Ignore storage write restrictions
  }
}

function hasBlenderUsageInState(rawData: unknown): boolean {
  const rec = asRecord(rawData);
  if (!rec) return false;
  const checkObj = (obj: Record<string, unknown>): boolean => {
    if (obj.usedBlender === true || obj.usedSmudger === true) return true;
    const activeMed = obj.activeMedium ?? obj.medium;
    if (activeMed === 'smudger' || activeMed === 'blender') return true;
    const arrays = [obj.usedBrushes, obj.usedMediums];
    for (const arr of arrays) {
      if (
        Array.isArray(arr) &&
        arr.some((m) => m === 'smudger' || m === 'blender')
      ) {
        return true;
      }
    }
    return false;
  };
  if (checkObj(rec)) return true;
  const cs = asRecord(rec.coloringState);
  return cs ? checkObj(cs) : false;
}

function countMaxSolvesInWindow(timestampsMs: number[], windowMs: number): number {
  if (timestampsMs.length === 0) return 0;
  const sorted = [...timestampsMs].sort((a, b) => a - b);
  let best = 1;
  let left = 0;
  for (let right = 0; right < sorted.length; right += 1) {
    while (sorted[right]! - sorted[left]! > windowMs) {
      left += 1;
    }
    const count = right - left + 1;
    if (count > best) best = count;
  }
  return best;
}

export function getLegibleParchmentInk(accentHex: string): string {
  // Luminous gold/amber & bright copper accents look rich on medallions & 3px stripes,
  // but must step to WCAG-AA (>= 4.5:1) ink when rendered as foreground text on cotton-rag paper (#F7F3E9)!
  const upper = accentHex.trim().toUpperCase();
  if (
    upper === '#F0B841' ||
    upper === '#E8833A' ||
    upper === '#D49A2A' ||
    upper === '#B87A1F'
  ) {
    return '#735318';
  }
  if (upper === '#B85A1A') {
    return '#9C4510';
  }
  // Warm-tint WCAG-AA polish: #C23B2B sits at 4.35:1 on #EFE8D7 warm parchment; #B03122 hits 5.20:1 on #EFE8D7 & 5.73:1 on #F7F3E9!
  if (upper === '#C23B2B') {
    return '#B03122';
  }
  return accentHex;
}

/**
 * Evaluate all 12 Watchmaker's Collector Stamps honestly against live save state.
 */
export function evaluateKeepsakeAwards(
  ctx: KeepsakeAwardEvalContext,
): EvaluatedKeepsakeAward[] {
  const { pages, puzzles, vaultCracked = false, sessionSolvedCount = 0, earnedStampIds } = ctx;
  const persistedStampIds = new Set<string>(earnedStampIds ?? []);
  const orderedStamps = [...KEEPSAKE_AWARDS_CATALOG.stamps].sort(
    (a, b) => a.order - b.order,
  );

  let solvedCount = 0;
  let zeroHintSolvedCount = 0;
  let hasFramedStudio = false;
  let grandPianoCleared = false;
  let grandPianoFoundCount = 0;
  let octopusDodger = false;
  let blenderUsed = Boolean(ctx.blenderToolUsed) || readPersistedBlenderToolFlag();
  let bonusReplayClears = 0;
  let murdleCasesCleared = 0;
  let connectionsZeroMistakes = false;
  const solvedTimestamps: number[] = [];

  for (const page of pages) {
    const env = puzzles[page.puzzleId];
    const data = asRecord(env?.data);
    const isSolved = isPageStamped(env);

    if (isSolved) {
      solvedCount += 1;
      const envHints = typeof env?.hintsUsed === 'number' ? env.hintsUsed : 0;
      const dataHints = typeof data?.hintsUsed === 'number' ? data.hintsUsed : 0;
      if (Math.max(envHints, dataHints) === 0) {
        zeroHintSolvedCount += 1;
      }
      if (env?.solvedAtIso) {
        const ts = Date.parse(env.solvedAtIso);
        if (!Number.isNaN(ts)) {
          solvedTimestamps.push(ts);
        }
      }
    }

    if (page.kind === 'dot-to-dot' || page.kind === 'coloring') {
      if (hasCustomArtworkDataUrl(page.puzzleId, env?.data)) {
        hasFramedStudio = true;
      }
      if (!blenderUsed && hasBlenderUsageInState(env?.data)) {
        blenderUsed = true;
      }
    }

    if (page.kind === 'whats-wrong') {
      const foundIds = Array.isArray(data?.foundIds) ? data.foundIds.length : 0;
      grandPianoFoundCount = Math.max(grandPianoFoundCount, isSolved ? 8 : foundIds);
      if (isSolved || foundIds >= 8) {
        grandPianoCleared = true;
      }
    }

    if (page.kind === 'hangman') {
      const won = isSolved || data?.status === 'won';
      const wrong = typeof data?.wrongGuesses === 'number' ? data.wrongGuesses : 0;
      if (won && wrong === 0) {
        octopusDodger = true;
      }
      if (Array.isArray(data?.completedEntryIds) && data.completedEntryIds.length > 1) {
        bonusReplayClears += data.completedEntryIds.length - 1;
      }
    }

    if (page.kind === 'wordle') {
      const entryIdx =
        typeof data?.entryIndex === 'number' && data.entryIndex > 0
          ? Math.floor(data.entryIndex)
          : 0;
      const completedLen = Array.isArray(data?.completedEntryIds)
        ? Math.max(0, data.completedEntryIds.length - 1)
        : 0;
      bonusReplayClears += Math.max(entryIdx, completedLen);
    }

    if (page.kind === 'connections') {
      const won = isSolved || data?.status === 'won';
      const mistakes = typeof data?.mistakesMade === 'number' ? data.mistakesMade : 0;
      if (won && mistakes === 0) {
        connectionsZeroMistakes = true;
      }
      if (typeof data?.replayIndex === 'number' && data.replayIndex > 0) {
        bonusReplayClears += Math.floor(data.replayIndex);
      }
    }

    if (page.kind === 'murdle') {
      const completedCases = Array.isArray(data?.completedCaseIds)
        ? data.completedCaseIds.length
        : Array.isArray(data?.solvedCaseIndices)
          ? data.solvedCaseIndices.length
          : 0;
      const replayIdx =
        typeof data?.replayIndex === 'number' && data.replayIndex > 0
          ? Math.floor(data.replayIndex)
          : 0;
      const derivedCases = Math.max(
        completedCases,
        replayIdx + (isSolved ? 1 : 0),
        isSolved ? 1 : 0,
      );
      murdleCasesCleared = Math.max(murdleCasesCleared, derivedCases);
      if (derivedCases > 1) {
        bonusReplayClears += derivedCases - 1;
      }
    }

    // Generic bonus replay counter for any other puzzle type exposing replayIndex or bonusClears
    if (
      page.kind !== 'hangman' &&
      page.kind !== 'wordle' &&
      page.kind !== 'connections' &&
      page.kind !== 'murdle'
    ) {
      if (typeof data?.replayIndex === 'number' && data.replayIndex > 0) {
        bonusReplayClears += Math.floor(data.replayIndex);
      } else if (typeof data?.bonusClears === 'number' && data.bonusClears > 0) {
        bonusReplayClears += Math.floor(data.bonusClears);
      }
    }
  }

  const maxSittingSolves = Math.max(
    sessionSolvedCount,
    countMaxSolvesInWindow(solvedTimestamps, SITTING_WINDOW_MS),
  );
  const totalIssuePages = pages.length > 0 ? pages.length : 12;

  return orderedStamps.map((stamp) => {
    let unlocked = false;
    let progressCurrent = 0;
    let progressTarget = 1;

    switch (stamp.id) {
      case 'award-01-first-stamp':
        progressTarget = 1;
        progressCurrent = Math.min(1, solvedCount);
        unlocked = solvedCount >= 1;
        break;
      case 'award-02-zero-hint':
        progressTarget = 3;
        progressCurrent = Math.min(3, zeroHintSolvedCount);
        unlocked = zeroHintSolvedCount >= 3;
        break;
      case 'award-03-glass-artisan':
        progressTarget = 1;
        progressCurrent = hasFramedStudio ? 1 : 0;
        unlocked = hasFramedStudio;
        break;
      case 'award-04-piano-eagle': {
        const pianoTarget = Number(stamp.criteria.match(/\d+/)?.[0] ?? 8);
        progressTarget = pianoTarget;
        progressCurrent = grandPianoCleared ? pianoTarget : Math.min(pianoTarget, grandPianoFoundCount);
        unlocked = grandPianoCleared || grandPianoFoundCount >= pianoTarget;
        break;
      }
      case 'award-05-octopus-dodger':
        progressTarget = 1;
        progressCurrent = octopusDodger ? 1 : 0;
        unlocked = octopusDodger;
        break;
      case 'award-06-vault-cracker':
        progressTarget = 1;
        progressCurrent = vaultCracked ? 1 : 0;
        unlocked = vaultCracked;
        break;
      case 'award-07-full-issue':
        progressTarget = totalIssuePages;
        progressCurrent = Math.min(totalIssuePages, solvedCount);
        unlocked = pages.length > 0 && solvedCount >= pages.length;
        break;
      case 'award-08-blender-virtuoso':
        progressTarget = 1;
        progressCurrent = blenderUsed ? 1 : 0;
        unlocked = blenderUsed;
        break;
      case 'award-09-midnight-streak':
        progressTarget = 5;
        progressCurrent = Math.min(5, maxSittingSolves);
        unlocked = maxSittingSolves >= 5;
        break;
      case 'award-10-replay-enthusiast':
        progressTarget = 5;
        progressCurrent = Math.min(5, bonusReplayClears);
        unlocked = bonusReplayClears >= 5;
        break;
      case 'award-11-murdle-inspector':
        progressTarget = 3;
        progressCurrent = Math.min(3, murdleCasesCleared);
        unlocked = murdleCasesCleared >= 3;
        break;
      case 'award-12-connections-master':
        progressTarget = 1;
        progressCurrent = connectionsZeroMistakes ? 1 : 0;
        unlocked = connectionsZeroMistakes;
        break;
      default:
        break;
    }

    if (persistedStampIds.has(stamp.id)) {
      unlocked = true;
      progressCurrent = progressTarget;
    }

    const progressLabel = unlocked
      ? 'Earned'
      : progressTarget > 1
        ? `${progressCurrent}/${progressTarget}`
        : 'Locked';

    return {
      stamp,
      unlocked,
      progressCurrent,
      progressTarget,
      progressLabel,
      parchmentInkHex: getLegibleParchmentInk(stamp.accentHex),
    };
  });
}

const KNOWN_MAIN_ISSUE_IDS = [
  'vol1',
  'vol2',
  'vol3',
  'vol4',
  'vol5',
  'vol6',
  'vol7',
  'vol8',
  'vol9',
  'vol10',
] as const;
const DEFAULT_ISSUE_PAGE_COUNTS: Record<string, number> = {
  vol1: 13,
  vol2: 13,
  vol3: 12,
  vol4: 16,
  vol5: 12,
  vol6: 13,
  vol7: 12,
  vol8: 12,
  vol9: 12,
  vol10: 12,
  arcade: 5,
  arcade2: 9,
};

/**
 * Evaluate the 12 Grand Omnibus & Brass Arcade Collector Stamps (award-13..24) honestly
 * across all per-volume saves (`vol1`..`vol5` + `arcade`).
 */
export function evaluateExpandedCollectorAwards(
  ctx: ExpandedAwardEvalContext,
): EvaluatedKeepsakeAward[] {
  const {
    activeVolumeId = 'vol1',
    activeManifest,
    activePuzzles,
    activeVaultCracked,
    publishedVolumes,
    loadedVolumeManifests,
    allVolumeEntries,
    earnedStampIds,
    earnedTrophyMedalsCount,
  } = ctx;
  const persistedStampIds = new Set<string>(earnedStampIds ?? []);

  const orderedStamps = [...EXPANDED_COLLECTOR_AWARDS_CATALOG.stamps].sort(
    (a, b) => a.order - b.order,
  );

  // Collect saves across all known volumes + both Arcades + any additional published volumes
  const volumeIdSet = new Set<string>([...KNOWN_MAIN_ISSUE_IDS, 'arcade', 'arcade2', activeVolumeId]);
  if (publishedVolumes) {
    for (const vol of publishedVolumes) {
      volumeIdSet.add(vol.volumeId);
    }
  }

  const saveByVolume = new Map<string, BookSaveState>();
  const puzzleMapByVolume = new Map<string, Record<string, PageSaveRecord<unknown>>>();

  for (const volId of volumeIdSet) {
    const loaded = loadBookSave(volId);
    if (Array.isArray(loaded.earnedStampIds)) {
      for (const sid of loaded.earnedStampIds) {
        if (sid) persistedStampIds.add(sid);
      }
    }
    if (volId === activeVolumeId && (activePuzzles || activeVaultCracked !== undefined)) {
      const mergedPuzzles = activePuzzles ?? loaded.puzzles;
      const merged: BookSaveState = {
        ...loaded,
        puzzles: mergedPuzzles,
        vaultCracked: activeVaultCracked !== undefined ? activeVaultCracked : loaded.vaultCracked,
      };
      saveByVolume.set(volId, merged);
      puzzleMapByVolume.set(volId, mergedPuzzles);
    } else {
      saveByVolume.set(volId, loaded);
      puzzleMapByVolume.set(volId, loaded.puzzles);
    }
  }

  const getManifestForVolume = (volId: string): VolumeManifest | null => {
    if (volId === activeVolumeId && activeManifest) return activeManifest;
    return loadedVolumeManifests?.[volId] ?? null;
  };

  const getTotalForVolume = (volId: string): number => {
    const man = getManifestForVolume(volId);
    if (man && man.pages.length > 0) return man.pages.length;
    const pub = publishedVolumes?.find((v) => v.volumeId === volId);
    if (pub?.pageCount && pub.pageCount > 0) return pub.pageCount;
    return DEFAULT_ISSUE_PAGE_COUNTS[volId] ?? 0;
  };

  // Aggregate per-mechanic achievements across ALL volumes cleanly
  let bridgesCleared = 0;
  let calcudokuZeroHint = 0;
  let lanternCleared = 0;
  let crossWordleUnderPar = 0;
  let jumblePunsCracked = 0;
  let filigreeCleared = 0;
  let goldenSpangramFirst = false;
  let kakuroSpotless = 0;
  const solvedSprint4ClassicKinds = new Set<string>();
  const distinctSolvedKinds = new Set<string>();

  for (const [, pMap] of puzzleMapByVolume) {
    for (const env of Object.values(pMap)) {
      if (!env) continue;
      const stamped = isPageStamped(env);
      const data = asRecord(env.data);
      const kindStr = String(env.kind);
      const envHints = typeof env.hintsUsed === 'number' ? env.hintsUsed : 0;
      const dataHints = typeof data?.hintsUsed === 'number' ? data.hintsUsed : 0;
      const maxHints = Math.max(envHints, dataHints);

      if (stamped && kindStr.length > 0) {
        distinctSolvedKinds.add(kindStr);
        if (SPRINT4_ARCADE2_KINDS.has(kindStr)) {
          solvedSprint4ClassicKinds.add(kindStr);
        }
      }

      if (kindStr === 'clockwork-bridges' && stamped) {
        bridgesCleared += 1;
      }

      if (kindStr === 'gilded-calcudoku' && stamped && maxHints === 0) {
        calcudokuZeroHint += 1;
      }

      if (kindStr === 'lantern-gallery' && stamped) {
        lanternCleared += 1;
      }

      if (kindStr === 'cross-wordle' && stamped) {
        const swapsUsed = typeof data?.swapsUsed === 'number' ? data.swapsUsed : null;
        const parSwaps = typeof data?.parSwaps === 'number' ? data.parSwaps : 15;
        const swapsRem = typeof data?.swapsRemaining === 'number' ? data.swapsRemaining : null;
        if (
          data?.underPar === true ||
          (swapsRem !== null && swapsRem > 0) ||
          (swapsUsed !== null && swapsUsed <= parSwaps) ||
          (swapsUsed === null && swapsRem === null)
        ) {
          crossWordleUnderPar += 1;
        }
      }

      if (kindStr === 'clockwork-jumble') {
        const completedIds = Array.isArray(data?.completedBoardIds)
          ? data.completedBoardIds.length
          : Array.isArray(data?.solvedBoardIndices)
            ? data.solvedBoardIndices.length
            : 0;
        const replayIdx =
          typeof data?.replayIndex === 'number' && data.replayIndex > 0
            ? Math.floor(data.replayIndex)
            : 0;
        const derived = Math.max(
          completedIds,
          replayIdx + (stamped ? 1 : 0),
          stamped ? 1 : 0,
        );
        jumblePunsCracked += derived;
      }

      if (kindStr === 'brass-filigree' && stamped) {
        filigreeCleared += 1;
      }

      if (kindStr === 'golden-thread') {
        const firstWord =
          Array.isArray(data?.foundWords) && typeof data.foundWords[0] === 'string'
            ? data.foundWords[0]
            : null;
        const spangramWord =
          typeof data?.spangramWord === 'string' ? data.spangramWord : null;
        if (
          data?.spangramFoundFirst === true ||
          data?.spangramFirst === true ||
          (stamped && firstWord !== null && spangramWord !== null && firstWord === spangramWord)
        ) {
          goldenSpangramFirst = true;
        }
      }

      if (
        kindStr === 'brass-kakuro' &&
        stamped &&
        (data?.spotlessBoardSolved === true || dataHints === 0 || maxHints === 0)
      ) {
        kakuroSpotless += 1;
      }
    }
  }

  // Vol. 2 completion (award-13)
  const vol2Total = getTotalForVolume('vol2');
  const vol2Solved = countSolvedPagesForVolume({
    volumeId: 'vol2',
    puzzles: puzzleMapByVolume.get('vol2'),
    manifest: getManifestForVolume('vol2'),
    fallbackPageCount: vol2Total,
  });

  // Vol. 3 Gramophone Conservatory milestones (award-25..29)
  const vol3Puzzles = puzzleMapByVolume.get('vol3') ?? {};
  const vol3Total = getTotalForVolume('vol3');
  const vol3Solved = countSolvedPagesForVolume({
    volumeId: 'vol3',
    puzzles: vol3Puzzles,
    manifest: getManifestForVolume('vol3'),
    fallbackPageCount: vol3Total,
  });
  const vol3VaultCracked = Boolean(saveByVolume.get('vol3')?.vaultCracked);
  const findVol3Env = (prefix: string): PageSaveRecord<unknown> | undefined =>
    Object.values(vol3Puzzles).find((e) => e.puzzleId.startsWith(prefix));
  const v3DragonflyEnv = findVol3Env('v3-p03');
  const v3DragonflyPainted = Boolean(
    v3DragonflyEnv &&
      (isPageStamped(v3DragonflyEnv) ||
        hasCustomArtworkDataUrl(v3DragonflyEnv.puzzleId, v3DragonflyEnv.data)),
  );
  const v3ApothecaryEnv = findVol3Env('v3-p11');
  const v3ApothecaryCleared = Boolean(v3ApothecaryEnv && isPageStamped(v3ApothecaryEnv));
  const v3JazzMaestraEnv = findVol3Env('v3-p08');
  const v3JazzMaestraCleared = Boolean(v3JazzMaestraEnv && isPageStamped(v3JazzMaestraEnv));

  // Vol. 4 Midnight Express Dining Car milestones (award-33..36)
  const vol4Puzzles = puzzleMapByVolume.get('vol4') ?? {};
  const vol4Total = getTotalForVolume('vol4');
  const vol4Solved = countSolvedPagesForVolume({
    volumeId: 'vol4',
    puzzles: vol4Puzzles,
    manifest: getManifestForVolume('vol4'),
    fallbackPageCount: vol4Total,
  });
  const vol4VaultCracked = Boolean(saveByVolume.get('vol4')?.vaultCracked);
  const vol4StudioEnv = Object.values(vol4Puzzles).find(
    (e) =>
      e.kind === 'dot-to-dot' ||
      e.kind === 'coloring' ||
      e.puzzleId.includes('locomotive') ||
      e.puzzleId.includes('coloring'),
  );
  const v4PlatePainted = Boolean(
    vol4StudioEnv &&
      (isPageStamped(vol4StudioEnv) ||
        hasCustomArtworkDataUrl(vol4StudioEnv.puzzleId, vol4StudioEnv.data)),
  );
  const vol4SpotDiffEnv = Object.values(vol4Puzzles).find(
    (e) => e.kind === 'spot-the-difference' || e.puzzleId.includes('spot-diff'),
  );
  const v4SpotDiffCleared = Boolean(vol4SpotDiffEnv && isPageStamped(vol4SpotDiffEnv));

  // Vol. 5 Cloud-Top Botanical Observatory milestones (award-37..40)
  const vol5Puzzles = puzzleMapByVolume.get('vol5') ?? {};
  const vol5Total = getTotalForVolume('vol5');
  const vol5Solved = countSolvedPagesForVolume({
    volumeId: 'vol5',
    puzzles: vol5Puzzles,
    manifest: getManifestForVolume('vol5'),
    fallbackPageCount: vol5Total,
  });
  const vol5VaultCracked = Boolean(saveByVolume.get('vol5')?.vaultCracked);
  // Resilient across both v5-p03-coloring-* and v5-p03-dot-to-dot-* studio prefix variants
  const vol5StudioEnv = Object.values(vol5Puzzles).find(
    (e) =>
      e.kind === 'dot-to-dot' ||
      e.kind === 'coloring' ||
      e.puzzleId.startsWith('v5-p03-'),
  );
  const v5PlatePainted = Boolean(
    vol5StudioEnv &&
      (isPageStamped(vol5StudioEnv) ||
        hasCustomArtworkDataUrl(vol5StudioEnv.puzzleId, vol5StudioEnv.data)),
  );
  const vol5SpotDiffEnv = Object.values(vol5Puzzles).find(
    (e) => e.kind === 'spot-the-difference' || e.puzzleId.includes('spot-diff'),
  );
  const v5SpotDiffCleared = Boolean(vol5SpotDiffEnv && isPageStamped(vol5SpotDiffEnv));

  // Vol. 6 Sunken Lighthouse Library & Trophy Cabinet milestones (award-41..44)
  const vol6Puzzles = puzzleMapByVolume.get('vol6') ?? {};
  const vol6Total = getTotalForVolume('vol6');
  const vol6Solved = countSolvedPagesForVolume({
    volumeId: 'vol6',
    puzzles: vol6Puzzles,
    manifest: getManifestForVolume('vol6'),
    fallbackPageCount: vol6Total,
  });
  const vol6VaultCracked = Boolean(saveByVolume.get('vol6')?.vaultCracked);
  const vol6FresnelStudyEnv = Object.values(vol6Puzzles).find(
    (e) =>
      e.puzzleId === 'v6-p02b-hidden-pictures' ||
      e.kind === 'hidden-pictures' ||
      e.puzzleId.includes('fresnel'),
  );
  const v6FresnelStudyCleared = Boolean(
    vol6FresnelStudyEnv && isPageStamped(vol6FresnelStudyEnv),
  );
  const earnedTrophyMedals = Math.max(0, Math.floor(earnedTrophyMedalsCount ?? 0));

  // Curated Mini-Book playlist completion (award-22)
  let completedPlaylists = 0;
  const entryPool = allVolumeEntries ?? [];
  if (entryPool.length > 0) {
    for (const playlist of CURATED_PLAYLISTS) {
      const resolved = resolveCuratedPlaylistEntries(playlist, entryPool);
      const minRequired = Math.min(3, playlist.puzzleKinds.length);
      if (resolved.length >= minRequired && resolved.length > 0) {
        const allStamped = resolved.every((entry) =>
          isPageStamped(puzzleMapByVolume.get(entry.volumeId)?.[entry.page.puzzleId]),
        );
        if (allStamped) {
          completedPlaylists += 1;
        }
      }
    }
  }

  // Cracked back-cover vaults across main issues (award-23)
  let crackedVaultsCount = 0;
  for (const volId of KNOWN_MAIN_ISSUE_IDS) {
    if (saveByVolume.get(volId)?.vaultCracked) {
      crackedVaultsCount += 1;
    }
  }

  // Pass 27B [P1-MAJOR-KEEPSAKE-OMNIBUS-3OF5]: Count ALL completed anthology volumes
  // (vol1, vol2, vol3, arcade, arcade2, plus future issues) so finishing all 5 live volumes (52/52) unlocks 5/5 Earned!
  let completedVolumesCount = 0;
  for (const volId of volumeIdSet) {
    const total = getTotalForVolume(volId);
    if (total <= 0) continue;
    const solved = countSolvedPagesForVolume({
      volumeId: volId,
      puzzles: puzzleMapByVolume.get(volId),
      manifest: getManifestForVolume(volId),
      fallbackPageCount: total,
    });
    if (solved >= total) {
      completedVolumesCount += 1;
    }
  }

  // Dynamic Grand Omnibus target: scales cleanly 5 -> 6 -> 7 -> 12 as volumes publish while keeping legacy 5-vol tests green!
  const liveOmnibusTarget =
    publishedVolumes && publishedVolumes.length >= 5 ? publishedVolumes.length : 5;

  return orderedStamps.map((stamp) => {
    let unlocked = false;
    let progressCurrent = 0;
    let progressTarget = 1;
    let effectiveStamp = stamp;

    switch (stamp.id) {
      case 'award-13-harbor-skipper':
        progressTarget = vol2Total > 0 ? vol2Total : 13;
        progressCurrent = Math.min(progressTarget, vol2Solved);
        unlocked = vol2Total > 0 && vol2Solved >= vol2Total;
        break;
      case 'award-14-bridge-builder':
        progressTarget = 1;
        progressCurrent = Math.min(1, bridgesCleared);
        unlocked = bridgesCleared >= 1;
        break;
      case 'award-15-gilded-arithmetist':
        progressTarget = 1;
        progressCurrent = Math.min(1, calcudokuZeroHint);
        unlocked = calcudokuZeroHint >= 1;
        break;
      case 'award-16-lantern-keeper':
        progressTarget = 1;
        progressCurrent = Math.min(1, lanternCleared);
        unlocked = lanternCleared >= 1;
        break;
      case 'award-17-cross-wordle-ace':
        progressTarget = 1;
        progressCurrent = Math.min(1, crossWordleUnderPar);
        unlocked = crossWordleUnderPar >= 1;
        break;
      case 'award-18-jumble-wit':
        progressTarget = 3;
        progressCurrent = Math.min(3, jumblePunsCracked);
        unlocked = jumblePunsCracked >= 3;
        break;
      case 'award-19-filigree-smith':
        progressTarget = 1;
        progressCurrent = Math.min(1, filigreeCleared);
        unlocked = filigreeCleared >= 1;
        break;
      case 'award-20-golden-weaver':
        progressTarget = 1;
        progressCurrent = goldenSpangramFirst ? 1 : 0;
        unlocked = goldenSpangramFirst;
        break;
      case 'award-21-kakuro-treasurer':
        progressTarget = 1;
        progressCurrent = Math.min(1, kakuroSpotless);
        unlocked = kakuroSpotless >= 1;
        break;
      case 'award-22-playlist-curator':
        progressTarget = 1;
        progressCurrent = Math.min(1, completedPlaylists);
        unlocked = completedPlaylists >= 1;
        break;
      case 'award-23-folio-antiquarian':
        progressTarget = 3;
        progressCurrent = Math.min(3, crackedVaultsCount);
        unlocked = crackedVaultsCount >= 3;
        break;
      case 'award-24-grand-omnibus':
        progressTarget = liveOmnibusTarget;
        progressCurrent = Math.min(liveOmnibusTarget, completedVolumesCount);
        unlocked = completedVolumesCount >= liveOmnibusTarget;
        if (liveOmnibusTarget > 5) {
          effectiveStamp = {
            ...stamp,
            criteria: `Complete all ${liveOmnibusTarget} published Grand Miniature volumes`,
          };
        }
        break;
      case 'award-25-conservatory-virtuoso':
        progressTarget = 6;
        progressCurrent = Math.min(6, vol3Solved);
        unlocked = vol3Solved >= 6;
        break;
      case 'award-26-conservatory-vault':
        progressTarget = 1;
        progressCurrent = vol3VaultCracked ? 1 : 0;
        unlocked = vol3VaultCracked;
        break;
      case 'award-27-glass-dragonfly-painter':
        progressTarget = 1;
        progressCurrent = v3DragonflyPainted ? 1 : 0;
        unlocked = v3DragonflyPainted;
        break;
      case 'award-28-apothecary-hawkeye':
        progressTarget = 1;
        progressCurrent = v3ApothecaryCleared ? 1 : 0;
        unlocked = v3ApothecaryCleared;
        break;
      case 'award-29-jazz-maestra-encore':
        progressTarget = 1;
        progressCurrent = v3JazzMaestraCleared ? 1 : 0;
        unlocked = v3JazzMaestraCleared;
        break;
      case 'award-30-arcade2-trailblazer':
        progressTarget = 1;
        progressCurrent = Math.min(1, solvedSprint4ClassicKinds.size);
        unlocked = solvedSprint4ClassicKinds.size >= 1;
        break;
      case 'award-31-logic-architect':
        progressTarget = 5;
        progressCurrent = Math.min(5, solvedSprint4ClassicKinds.size);
        unlocked = solvedSprint4ClassicKinds.size >= 5;
        break;
      case 'award-32-grand-anthology-polymath':
        progressTarget = 15;
        progressCurrent = Math.min(15, distinctSolvedKinds.size);
        unlocked = distinctSolvedKinds.size >= 15;
        break;
      case 'award-33-express-conductor':
        progressTarget = 6;
        progressCurrent = Math.min(6, vol4Solved);
        unlocked = vol4Solved >= 6;
        break;
      case 'award-34-dining-car-vault':
        progressTarget = 1;
        progressCurrent = vol4VaultCracked ? 1 : 0;
        unlocked = vol4VaultCracked;
        break;
      case 'award-35-art-deco-plate-artist':
        progressTarget = 1;
        progressCurrent = v4PlatePainted ? 1 : 0;
        unlocked = v4PlatePainted;
        break;
      case 'award-36-express-hawkeye':
        progressTarget = 1;
        progressCurrent = v4SpotDiffCleared ? 1 : 0;
        unlocked = v4SpotDiffCleared;
        break;
      case 'award-37-cloud-top-botanist':
        progressTarget = 6;
        progressCurrent = Math.min(6, vol5Solved);
        unlocked = vol5Solved >= 6;
        break;
      case 'award-38-observatory-vault':
        progressTarget = 1;
        progressCurrent = vol5VaultCracked ? 1 : 0;
        unlocked = vol5VaultCracked;
        break;
      case 'award-39-celestial-plate-artist':
        progressTarget = 1;
        progressCurrent = v5PlatePainted ? 1 : 0;
        unlocked = v5PlatePainted;
        break;
      case 'award-40-skyline-hawkeye':
        progressTarget = 1;
        progressCurrent = v5SpotDiffCleared ? 1 : 0;
        unlocked = v5SpotDiffCleared;
        break;
      case 'award-41-sunken-archivist':
        progressTarget = vol6Total > 0 ? vol6Total : 13;
        progressCurrent = Math.min(progressTarget, vol6Solved);
        unlocked = vol6Total > 0 ? vol6Solved >= vol6Total : vol6Solved >= 13;
        break;
      case 'award-42-fresnel-keeper':
        progressTarget = 1;
        progressCurrent = vol6VaultCracked ? 1 : 0;
        unlocked = vol6VaultCracked;
        break;
      case 'award-43-fresnel-study-plate':
        progressTarget = 1;
        progressCurrent = v6FresnelStudyCleared ? 1 : 0;
        unlocked = v6FresnelStudyCleared;
        break;
      case 'award-44-trophy-pioneer':
        progressTarget = 15;
        progressCurrent = Math.min(15, earnedTrophyMedals);
        unlocked = earnedTrophyMedals >= 15;
        break;
      default:
        break;
    }

    if (persistedStampIds.has(effectiveStamp.id)) {
      unlocked = true;
      progressCurrent = progressTarget;
    }

    const progressLabel = unlocked
      ? 'Earned'
      : progressTarget > 1
        ? `${progressCurrent}/${progressTarget}`
        : 'Locked';

    return {
      stamp: effectiveStamp,
      unlocked,
      progressCurrent,
      progressTarget,
      progressLabel,
      parchmentInkHex: getLegibleParchmentInk(effectiveStamp.accentHex),
    };
  });
}

/** Convenience evaluator returning all 32 Collector Brass Stamps (award-01..32) in order. */
export function evaluateAllCollectorAwards(
  issue1Ctx: KeepsakeAwardEvalContext,
  expandedCtx: ExpandedAwardEvalContext,
): EvaluatedKeepsakeAward[] {
  return [
    ...evaluateKeepsakeAwards(issue1Ctx),
    ...evaluateExpandedCollectorAwards(expandedCtx),
  ];
}
