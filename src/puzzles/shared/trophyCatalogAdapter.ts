/**
 * Sprint 7 Trophy Cabinet Catalog Adapter (`content/shared/trophy-cabinet-catalog.json`).
 *
 * Kept intentionally separate from `trophyEngine.ts` so `trophyEngine.ts` remains
 * 100% zero-JSON (`+0 kB` to `index`), while UI components (Trophy Cabinet drawer &
 * unlock parchment toast) bind evaluated snapshots 1-to-1 onto all 120 engraved plaques.
 */

import rawTrophyCatalogJson from '../../../content/shared/trophy-cabinet-catalog.json';
import {
  ALL_44_TROPHY_DISCIPLINES,
  type EvaluatedGenreTrophy,
  type EvaluatedOverallMilestone,
  type EvaluatedTrophyTierState,
  type GenreDifficultyRequirement,
  type OverallMilestoneId,
  type OverallTrackingMetric,
  type TrophyDisciplineKey,
  type TrophyEvaluationSnapshot,
  type TrophyTier,
  type TrophyTierOrNone,
  type UnlockedTrophyEvent,
} from './trophyEngine';

export interface TrophyTierVisualDefinition {
  label: string;
  rankOrder: 1 | 2 | 3;
  medalHex: string;
  textOnMedalHex: string;
  rimHex: string;
  motto: string;
}

export interface TrophyTierCopyEntry {
  id: string;
  title: string;
  threshold: number;
  criteria: string;
  inscription: string;
  difficultyRequirement?: GenreDifficultyRequirement;
}

export interface OverallMilestoneCatalogEntry {
  id: OverallMilestoneId;
  displayName: string;
  category: string;
  trackingMetric: OverallTrackingMetric;
  description: string;
  tiers: Record<TrophyTier, TrophyTierCopyEntry>;
}

export interface GenreTrophyCatalogEntry {
  genreKey: TrophyDisciplineKey;
  displayName: string;
  isIllustratedArtGenre: boolean;
  bronze: TrophyTierCopyEntry;
  silver: TrophyTierCopyEntry;
  gold: TrophyTierCopyEntry;
}

export interface TrophyCabinetCatalog {
  schemaVersion: string;
  brandIdentity: string;
  releasePhase: string;
  cabinetTitle: string;
  cabinetSubtitle: string;
  designContract: {
    overallMilestoneFamilies: number;
    overallMilestoneTiers: number;
    genreCount: number;
    genreTrophyTiers: number;
    totalTrophyTiers: number;
    maxTitleChars: number;
    maxInscriptionChars: number;
    noSpoilerOnLoss: boolean;
    zeroOSEmojis: boolean;
    zeroBannedSlop: boolean;
    zeroVaultWords: boolean;
    presentation: string;
  };
  tierDefinitions: Record<TrophyTier, TrophyTierVisualDefinition>;
  cabinetUiCopy: {
    drawerHeading: string;
    overallSectionTitle: string;
    genreSectionTitle: string;
    emptyCabinetLine: string;
    unlockedBannerLabel: string;
    tierUpToast: string;
    lockedHintLine: string;
    progressSummaryFormat: string;
    filterLabels: {
      all: string;
      earned: string;
      inProgress: string;
      goldOnly: string;
    };
  };
  overallMilestones: OverallMilestoneCatalogEntry[];
  genreTrophies: Record<TrophyDisciplineKey, GenreTrophyCatalogEntry>;
}

export const TROPHY_CABINET_CATALOG = rawTrophyCatalogJson as unknown as TrophyCabinetCatalog;

export interface HydratedTrophyPlaqueTier extends EvaluatedTrophyTierState {
  title: string;
  criteria: string;
  inscription: string;
  visual: TrophyTierVisualDefinition;
}

export interface HydratedOverallMilestone {
  id: OverallMilestoneId;
  displayName: string;
  category: string;
  description: string;
  metric: OverallTrackingMetric;
  highestTier: TrophyTierOrNone;
  bronze: HydratedTrophyPlaqueTier;
  silver: HydratedTrophyPlaqueTier;
  gold: HydratedTrophyPlaqueTier;
}

export interface HydratedGenreTrophy {
  kind: TrophyDisciplineKey;
  displayName: string;
  isIllustratedArtGenre: boolean;
  highestTier: TrophyTierOrNone;
  totalSolved: number;
  bronze: HydratedTrophyPlaqueTier;
  silver: HydratedTrophyPlaqueTier;
  gold: HydratedTrophyPlaqueTier;
}

export interface FormattedTrophyUnlockToast {
  tierId: string;
  tier: TrophyTier;
  badgeLabel: string;
  headline: string;
  title: string;
  inscription: string;
  foleyCue: 'vault_unlock' | 'success_chime';
  extraCount: number;
  visual: TrophyTierVisualDefinition;
}

export function getTrophyTierVisualMeta(tier: TrophyTier): TrophyTierVisualDefinition {
  return TROPHY_CABINET_CATALOG.tierDefinitions[tier];
}

function hydrateTier(
  state: EvaluatedTrophyTierState,
  copy: TrophyTierCopyEntry,
): HydratedTrophyPlaqueTier {
  return {
    ...state,
    title: copy.title,
    criteria: copy.criteria,
    inscription: copy.inscription,
    visual: getTrophyTierVisualMeta(state.tier),
  };
}

export function hydrateOverallMilestonePlaques(
  snapshot: TrophyEvaluationSnapshot,
): HydratedOverallMilestone[] {
  return TROPHY_CABINET_CATALOG.overallMilestones.map((entry) => {
    const ev: EvaluatedOverallMilestone = snapshot.overall[entry.id];
    return {
      id: entry.id,
      displayName: entry.displayName,
      category: entry.category,
      description: entry.description,
      metric: entry.trackingMetric,
      highestTier: ev.highestTier,
      bronze: hydrateTier(ev.bronze, entry.tiers.bronze),
      silver: hydrateTier(ev.silver, entry.tiers.silver),
      gold: hydrateTier(ev.gold, entry.tiers.gold),
    };
  });
}

export function hydrateGenreTrophyPlaques(
  snapshot: TrophyEvaluationSnapshot,
): HydratedGenreTrophy[] {
  return ALL_44_TROPHY_DISCIPLINES.map((kind) => {
    const entry = TROPHY_CABINET_CATALOG.genreTrophies[kind];
    const ev: EvaluatedGenreTrophy = snapshot.genres[kind];
    return {
      kind,
      displayName: entry.displayName,
      isIllustratedArtGenre: entry.isIllustratedArtGenre,
      highestTier: ev.highestTier,
      totalSolved: ev.totalSolved,
      bronze: hydrateTier(ev.bronze, entry.bronze),
      silver: hydrateTier(ev.silver, entry.silver),
      gold: hydrateTier(ev.gold, entry.gold),
    };
  });
}

/**
 * Formats ONE clean engraved parchment unlock toast from the highest-prestige
 * event returned by `diffUnlockedTrophies` (with `+N more` count if multiple struck at once).
 */
export function formatUnlockedTrophyToast(
  events: readonly UnlockedTrophyEvent[],
): FormattedTrophyUnlockToast | null {
  const lead = events[0];
  if (!lead) return null;

  const visual = getTrophyTierVisualMeta(lead.tier);
  let copy: TrophyTierCopyEntry | undefined;
  if (lead.scope === 'overall') {
    const ms = TROPHY_CABINET_CATALOG.overallMilestones.find((m) => m.id === lead.familyId);
    copy = ms?.tiers[lead.tier];
  } else {
    const g = TROPHY_CABINET_CATALOG.genreTrophies[lead.familyId as TrophyDisciplineKey];
    copy = g?.[lead.tier];
  }

  const title = copy?.title ?? lead.tierId;
  const inscription = copy?.inscription ?? visual.motto;
  const headline = TROPHY_CABINET_CATALOG.cabinetUiCopy.tierUpToast
    .replace('{tier}', visual.label)
    .replace('{title}', title);

  return {
    tierId: lead.tierId,
    tier: lead.tier,
    badgeLabel: TROPHY_CABINET_CATALOG.cabinetUiCopy.unlockedBannerLabel,
    headline,
    title,
    inscription,
    foleyCue: lead.foleyCue,
    extraCount: Math.max(0, events.length - 1),
    visual,
  };
}
