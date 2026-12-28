/**
 * Canonical Multi-Volume Royal Pocket Press Marginalia, Brass Arcade Living Wit & Back-Cover Meta-Vaults loader.
 * Consumes content/vol1..vol10 margin-reactions-and-vault.json + content/arcade/arcade-living-wit.json +
 * content/shared/issue-shelf-copy.json as single source of truth
 * (CHIME / CHART / TEMPO / RAILS / PETAL / FLARE / WALTZ / CRUMB / CEDAR / MIRTH).
 */

import rawArcadeWit from '../../content/arcade/arcade-living-wit.json';
import rawVol1Content from '../../content/vol1/margin-reactions-and-vault.json';
import rawVol2Content from '../../content/vol2/margin-reactions-and-vault.json';
import rawVol3Content from '../../content/vol3/margin-reactions-and-vault.json';
import rawVol4Content from '../../content/vol4/margin-reactions-and-vault.json';
import rawVol5Content from '../../content/vol5/margin-reactions-and-vault.json';
import rawVol6LivingWit from '../../content/vol6/living-world-wit-vol6.json';
import rawVol6Content from '../../content/vol6/margin-reactions-and-vault.json';
import rawVol6VaultAndStamps from '../../content/vol6/vault-and-stamps-vol6.json';
import rawVol7Content from '../../content/vol7/margin-reactions-and-vault.json';
import rawVol8Content from '../../content/vol8/margin-reactions-and-vault.json';
import rawVol9Content from '../../content/vol9/margin-reactions-and-vault.json';
import rawVol10Content from '../../content/vol10/margin-reactions-and-vault.json';
import type { PuzzleKind, VolumePageRef } from '../contracts/puzzle';
import { ORIGINAL_VICTORY_FLAIR, isFeaturedOriginalKind } from './gameModeCatalog';
import { getGenreTheme } from './genreTheme';
import { getArcadeMarginReaction, isArcadeVolume } from './issueShelfCopy';
import { isOriginalsVolume } from './libraryCatalog';
import { getSprint4LivingWit, isSprint4PrestageKind } from './sprint4GuidesPrestage';

export interface PageMarginaliaEntry {
  pageId: string;
  pageNumber?: number;
  inkAccentHex: string;
  stampLabel: string;
  reaction: string;
}

export interface ArcadeLivingWitEntry {
  gameNumber: number;
  type: PuzzleKind;
  displayName: string;
  stampLabel: string;
  inkAccentHex: string;
  textOnAccentHex: string;
  primaryMarginReaction: string;
  tieredSolveReactions: {
    fastSolve: string;
    cleanSolve: string;
    grittySolve: string;
  };
  nonSpoilerRetryLine: string;
  streakQuips: {
    streak3: string;
    streak5: string;
  };
  idleDeskNudge: string;
}

export interface BrassSealEntry {
  sealIndex: number;
  romanNumeral: string;
  sourcePageId: string;
  dialPosition: number;
  engravedLetter: string;
  clueLine: string;
}

export interface VaultDialNudges {
  zeroAligned: string;
  oneOrTwoAligned: string;
  threeAligned: string;
  wrongWord: string;
}

export interface VaultFinalRiddle {
  prompt: string;
  answer: string;
  acceptedAnswers: string[];
  hint: string;
}

export interface VaultCollectorEpilogue {
  keepsakeStampLabel: string;
  headline: string;
  epilogueNote: string;
  keepsakeRewardTitle?: string;
  keepsakeRewardSubtitle?: string;
  fullIssueHonors: {
    requiredPages: number;
    stampLabel: string;
    note: string;
  };
}

export interface BackCoverMetaVaultConfig {
  vaultId: string;
  vaultTitle: string;
  vaultSubtitle: string;
  requiredSealsCount: number;
  scrambledDialOrder: string[];
  brassSeals: BrassSealEntry[];
  dialNudges?: VaultDialNudges;
  finalRiddle: VaultFinalRiddle;
  collectorEpilogue: VaultCollectorEpilogue;
}

export interface VolumeMarginaliaAndVault {
  schemaVersion: string;
  volume: number;
  brandIdentity: string;
  issueTitle: string;
  pageMarginalia: PageMarginaliaEntry[];
  bonusReplayMarginalia?: PageMarginaliaEntry[];
  backCoverMetaVault: BackCoverMetaVaultConfig;
}

/** Backward-compatible alias for Issue No. 1 bundle type */
export type Vol1MarginaliaAndVault = VolumeMarginaliaAndVault;

export const VOL1_MARGINALIA_AND_VAULT: VolumeMarginaliaAndVault =
  rawVol1Content as VolumeMarginaliaAndVault;
export const VOL2_MARGINALIA_AND_VAULT: VolumeMarginaliaAndVault =
  rawVol2Content as VolumeMarginaliaAndVault;
export const VOL3_MARGINALIA_AND_VAULT: VolumeMarginaliaAndVault =
  rawVol3Content as VolumeMarginaliaAndVault;
export const VOL4_MARGINALIA_AND_VAULT: VolumeMarginaliaAndVault =
  rawVol4Content as VolumeMarginaliaAndVault;
export const VOL5_MARGINALIA_AND_VAULT: VolumeMarginaliaAndVault =
  rawVol5Content as VolumeMarginaliaAndVault;
function buildVol6MarginaliaAndVault(): VolumeMarginaliaAndVault {
  const base = rawVol6Content as VolumeMarginaliaAndVault;
  const rawV6Vault = (
    rawVol6VaultAndStamps as {
      backCoverVault?: {
        vaultId?: string;
        lockTitle?: string;
        vaultSubtitle?: string;
        requiredSealsCount?: number;
        scrambledDialOrder?: string[];
        brassSeals?: BrassSealEntry[];
        dialNudges?: VaultDialNudges;
        finalRiddle?: VaultFinalRiddle;
        unlockVictoryCeremony?: {
          keepsakeStampLabel?: string;
          headline?: string;
          keepsakeRewardTitle?: string;
          keepsakeRewardSubtitle?: string;
          ceremonyCopy?: string;
          fullIssueHonors?: {
            requiredPages: number;
            stampLabel: string;
            note: string;
          };
        };
      };
    }
  ).backCoverVault;
  const flavorList = Array.isArray(
    (rawVol6LivingWit as { pageFlavorWit?: unknown }).pageFlavorWit,
  )
    ? (
        rawVol6LivingWit as {
          pageFlavorWit: Array<{
            pageNumber?: number;
            pageId?: string;
            solveCelebration?: string;
          }>;
        }
      ).pageFlavorWit
    : [];

  const mergedMarginalia: PageMarginaliaEntry[] = [...base.pageMarginalia];
  const seenIds = new Set(mergedMarginalia.map((m) => m.pageId));
  for (const item of flavorList) {
    if (!item?.pageId || seenIds.has(item.pageId)) continue;
    seenIds.add(item.pageId);
    mergedMarginalia.push({
      pageId: item.pageId,
      pageNumber: item.pageNumber,
      inkAccentHex: '#1B6B6E',
      stampLabel: item.pageId.includes('hidden-pictures') ? 'DISCOVERED' : 'LOGGED',
      reaction:
        item.solveCelebration ??
        'Sunken library folio stamped dry beneath the Fresnel cupola.',
    });
  }

  const ceremony = rawV6Vault?.unlockVictoryCeremony;
  const upgradedVault: BackCoverMetaVaultConfig = rawV6Vault
    ? {
        vaultId: rawV6Vault.vaultId ?? base.backCoverMetaVault.vaultId,
        vaultTitle: rawV6Vault.lockTitle ?? base.backCoverMetaVault.vaultTitle,
        vaultSubtitle: rawV6Vault.vaultSubtitle ?? base.backCoverMetaVault.vaultSubtitle,
        requiredSealsCount:
          rawV6Vault.requiredSealsCount ?? base.backCoverMetaVault.requiredSealsCount,
        scrambledDialOrder:
          rawV6Vault.scrambledDialOrder ?? base.backCoverMetaVault.scrambledDialOrder,
        brassSeals: rawV6Vault.brassSeals ?? base.backCoverMetaVault.brassSeals,
        dialNudges: rawV6Vault.dialNudges ?? base.backCoverMetaVault.dialNudges,
        finalRiddle: rawV6Vault.finalRiddle ?? base.backCoverMetaVault.finalRiddle,
        collectorEpilogue: {
          keepsakeStampLabel:
            ceremony?.keepsakeStampLabel ??
            base.backCoverMetaVault.collectorEpilogue.keepsakeStampLabel,
          headline:
            ceremony?.headline ?? base.backCoverMetaVault.collectorEpilogue.headline,
          epilogueNote:
            ceremony?.ceremonyCopy ?? base.backCoverMetaVault.collectorEpilogue.epilogueNote,
          keepsakeRewardTitle: ceremony?.keepsakeRewardTitle,
          keepsakeRewardSubtitle: ceremony?.keepsakeRewardSubtitle,
          fullIssueHonors:
            ceremony?.fullIssueHonors ??
            base.backCoverMetaVault.collectorEpilogue.fullIssueHonors,
        },
      }
    : base.backCoverMetaVault;

  return {
    ...base,
    pageMarginalia: mergedMarginalia,
    backCoverMetaVault: upgradedVault,
  };
}

export const VOL6_MARGINALIA_AND_VAULT: VolumeMarginaliaAndVault =
  buildVol6MarginaliaAndVault();
export const VOL7_MARGINALIA_AND_VAULT: VolumeMarginaliaAndVault =
  rawVol7Content as VolumeMarginaliaAndVault;
export const VOL8_MARGINALIA_AND_VAULT: VolumeMarginaliaAndVault =
  rawVol8Content as VolumeMarginaliaAndVault;
export const VOL9_MARGINALIA_AND_VAULT: VolumeMarginaliaAndVault =
  rawVol9Content as VolumeMarginaliaAndVault;
export const VOL10_MARGINALIA_AND_VAULT: VolumeMarginaliaAndVault =
  rawVol10Content as VolumeMarginaliaAndVault;

export const VOLUME_MARGINALIA_AND_VAULTS: Record<number, VolumeMarginaliaAndVault> = {
  1: VOL1_MARGINALIA_AND_VAULT,
  2: VOL2_MARGINALIA_AND_VAULT,
  3: VOL3_MARGINALIA_AND_VAULT,
  4: VOL4_MARGINALIA_AND_VAULT,
  5: VOL5_MARGINALIA_AND_VAULT,
  6: VOL6_MARGINALIA_AND_VAULT,
  7: VOL7_MARGINALIA_AND_VAULT,
  8: VOL8_MARGINALIA_AND_VAULT,
  9: VOL9_MARGINALIA_AND_VAULT,
  10: VOL10_MARGINALIA_AND_VAULT,
};

export const ARCADE_LIVING_WIT: ArcadeLivingWitEntry[] = Array.isArray(
  (rawArcadeWit as { arcadeGameWit?: unknown }).arcadeGameWit,
)
  ? ((rawArcadeWit as { arcadeGameWit: ArcadeLivingWitEntry[] }).arcadeGameWit)
  : [];

export function getArcadeLivingWit(kind: PuzzleKind): ArcadeLivingWitEntry | null {
  return ARCADE_LIVING_WIT.find((entry) => entry.type === kind) ?? null;
}

/**
 * Resolve the canonical marginalia + Back-Cover Vault bundle for a published volume (Issues 1..10).
 * Returns null for Brass Arcade (which uses bespoke Arcade living-wit honors instead of a 5-letter riddle vault)
 * and for unauthored future issues.
 */
export function getVolumeMarginaliaAndVault(
  issueNumber: number,
  volumeId?: string | null,
  editionLabel?: string | null,
): VolumeMarginaliaAndVault | null {
  if (isArcadeVolume(volumeId, editionLabel) || isOriginalsVolume(volumeId, editionLabel)) return null;
  if (volumeId === 'vol1') return VOL1_MARGINALIA_AND_VAULT;
  if (volumeId === 'vol2') return VOL2_MARGINALIA_AND_VAULT;
  if (volumeId === 'vol3') return VOL3_MARGINALIA_AND_VAULT;
  if (volumeId === 'vol4') return VOL4_MARGINALIA_AND_VAULT;
  if (volumeId === 'vol5') return VOL5_MARGINALIA_AND_VAULT;
  if (volumeId === 'vol6') return VOL6_MARGINALIA_AND_VAULT;
  if (volumeId === 'vol7') return VOL7_MARGINALIA_AND_VAULT;
  if (volumeId === 'vol8') return VOL8_MARGINALIA_AND_VAULT;
  if (volumeId === 'vol9') return VOL9_MARGINALIA_AND_VAULT;
  if (volumeId === 'vol10') return VOL10_MARGINALIA_AND_VAULT;
  return VOLUME_MARGINALIA_AND_VAULTS[issueNumber] ?? null;
}

/** Canonical pageId aliases bridging manifest puzzleIds <-> vault JSON pageIds cleanly */
const PAGE_ID_ALIASES: Record<string, string> = {
  // Vol 1
  'p04-nonogram-watch': 'p04-nonogram',
  'p04-nonogram': 'p04-nonogram-watch',
  // Vol 2 (13-page manifest <-> 11-entry margin/vault JSON)
  'v2-p03-sudoku-6x6': 'v2-p03-sudoku-mini',
  'v2-p03-sudoku-mini': 'v2-p03-sudoku-6x6',
  'v2-p04-sudoku-9x9': 'v2-p04-sudoku-classic',
  'v2-p04-sudoku-classic': 'v2-p04-sudoku-9x9',
  'v2-p05-queens-6x6': 'v2-p05-queens',
  'v2-p05b-queens-7x7': 'v2-p05-queens',
  'v2-p05-queens': 'v2-p05-queens-6x6',
  'v2-p10-maze': 'v2-p10-maze-zip',
  'v2-p10b-zip': 'v2-p10-maze-zip',
  'v2-p10-maze-zip': 'v2-p10-maze',
  // Vol 4 (16-page live manifest <-> margin/vault JSON)
  'v4-p10-cross-wordle': 'v4-p10a-cross-wordle-dining',
  'v4-p15-spot-diff': 'v4-p02-spot-diff',
  // Vol 5 (12-page studio page prefix alignment)
  'v5-p03-dot-to-dot-star-chart': 'v5-p03-coloring-star-chart',
  'v5-p03-coloring-star-chart': 'v5-p03-dot-to-dot-star-chart',
};

/** Universal Vol. 5..10 studio prefix normalizer bridging v<N>-p03-dot-to-dot-* <-> v<N>-p03-coloring-* */
function normalizeStudioPrefixVariant(pageId: string): string | null {
  if (/^v\d+-p\d+-dot-to-dot-/i.test(pageId)) {
    return pageId.replace(/^(v\d+-p\d+)-dot-to-dot-/i, '$1-coloring-');
  }
  if (/^v\d+-p\d+-coloring-/i.test(pageId)) {
    return pageId.replace(/^(v\d+-p\d+)-coloring-/i, '$1-dot-to-dot-');
  }
  return null;
}

function findEntryInBundle(
  bundle: VolumeMarginaliaAndVault,
  pageId: string,
): PageMarginaliaEntry | null {
  const combined = bundle.bonusReplayMarginalia
    ? [...bundle.pageMarginalia, ...bundle.bonusReplayMarginalia]
    : bundle.pageMarginalia;
  const exact = combined.find((m) => m.pageId === pageId);
  if (exact) return exact;
  const aliasedId = PAGE_ID_ALIASES[pageId];
  if (aliasedId) {
    const aliased = combined.find((m) => m.pageId === aliasedId);
    if (aliased) return aliased;
  }
  const studioVariant = normalizeStudioPrefixVariant(pageId);
  if (studioVariant) {
    const matchedVariant = combined.find((m) => m.pageId === studioVariant);
    if (matchedVariant) return matchedVariant;
    const prefixMatch = pageId.match(/^(v\d+-p\d+)-/i);
    if (prefixMatch) {
      const slotPrefix = prefixMatch[1]!.toLowerCase();
      const bySlot = combined.find((m) => {
        const lower = m.pageId.toLowerCase();
        return (
          lower.startsWith(`${slotPrefix}-coloring-`) ||
          lower.startsWith(`${slotPrefix}-dot-to-dot-`)
        );
      });
      if (bySlot) return bySlot;
    }
  }
  return null;
}

/**
 * Look up a page's Royal Pocket Press marginalia reaction:
 *  1. Brass Arcade mechanics resolve bespoke living wit from content/arcade/arcade-living-wit.json
 *     (with fallback to issue-shelf-copy.json arcadeVolumeMeta.marginReactions)
 *  2. Exact/aliased pageId lookup inside the active volume's bundle (Vol 1..5, including bonusReplayMarginalia)
 *  3. Exact/aliased pageId lookup across all 5 bundled volumes (zero cross-volume pageNumber bleed!)
 *  4. Page-number fallback runs strictly inside its own matching volume context
 */
export function findPageMarginalia(
  pageId: string,
  pageNumber?: number,
  kind?: PuzzleKind,
  volumeId?: string,
): PageMarginaliaEntry | null {
  if (kind && isFeaturedOriginalKind(String(kind))) {
    const flair = ORIGINAL_VICTORY_FLAIR[String(kind)];
    const theme = getGenreTheme(kind);
    return {
      pageId,
      pageNumber,
      inkAccentHex: theme.primary,
      stampLabel: theme.sealMotto,
      reaction: flair?.quips?.[0] ?? 'Original presswork completed cleanly!',
    };
  }
  if (isOriginalsVolume(volumeId)) {
    return null;
  }
  if (kind) {
    const livingWit = getArcadeLivingWit(kind);
    if (livingWit && (isArcadeVolume(volumeId) || /^a\d+-|^arc-/i.test(pageId) || !volumeId)) {
      return {
        pageId,
        pageNumber: pageNumber ?? livingWit.gameNumber,
        inkAccentHex: livingWit.inkAccentHex,
        stampLabel: livingWit.stampLabel,
        reaction: livingWit.primaryMarginReaction,
      };
    }
    const arcadeReaction = getArcadeMarginReaction(kind);
    if (arcadeReaction && (isArcadeVolume(volumeId) || /^a\d+-|^arc-/i.test(pageId) || !volumeId)) {
      return {
        pageId,
        pageNumber: pageNumber ?? arcadeReaction.gameNumber,
        inkAccentHex: arcadeReaction.inkAccentHex,
        stampLabel: arcadeReaction.stampLabel,
        reaction: arcadeReaction.reaction,
      };
    }
  }

  if (isArcadeVolume(volumeId)) {
    if (kind) {
      const livingWit = getArcadeLivingWit(kind);
      if (livingWit) {
        return {
          pageId,
          pageNumber: pageNumber ?? livingWit.gameNumber,
          inkAccentHex: livingWit.inkAccentHex,
          stampLabel: livingWit.stampLabel,
          reaction: livingWit.primaryMarginReaction,
        };
      }
      if (isSprint4PrestageKind(kind)) {
        const s4Wit = getSprint4LivingWit(kind);
        return {
          pageId,
          pageNumber,
          inkAccentHex: s4Wit.inkAccentHex,
          stampLabel: s4Wit.stampLabel,
          reaction: s4Wit.solvedReaction,
        };
      }
    }
    return null;
  }

  const targetBundle =
    volumeId === 'vol1'
      ? VOL1_MARGINALIA_AND_VAULT
      : volumeId === 'vol2'
        ? VOL2_MARGINALIA_AND_VAULT
        : volumeId === 'vol3'
          ? VOL3_MARGINALIA_AND_VAULT
          : volumeId === 'vol4'
            ? VOL4_MARGINALIA_AND_VAULT
            : volumeId === 'vol5'
              ? VOL5_MARGINALIA_AND_VAULT
              : volumeId === 'vol6'
                ? VOL6_MARGINALIA_AND_VAULT
                : volumeId === 'vol7'
                  ? VOL7_MARGINALIA_AND_VAULT
                  : volumeId === 'vol8'
                    ? VOL8_MARGINALIA_AND_VAULT
                    : volumeId === 'vol9'
                      ? VOL9_MARGINALIA_AND_VAULT
                      : volumeId === 'vol10'
                        ? VOL10_MARGINALIA_AND_VAULT
                        : /^v2-/i.test(pageId)
                          ? VOL2_MARGINALIA_AND_VAULT
                          : /^v3-/i.test(pageId)
                            ? VOL3_MARGINALIA_AND_VAULT
                            : /^v4-/i.test(pageId)
                              ? VOL4_MARGINALIA_AND_VAULT
                              : /^v5-/i.test(pageId)
                                ? VOL5_MARGINALIA_AND_VAULT
                                : /^v6-/i.test(pageId)
                                  ? VOL6_MARGINALIA_AND_VAULT
                                  : /^v7-/i.test(pageId)
                                    ? VOL7_MARGINALIA_AND_VAULT
                                    : /^v8-/i.test(pageId)
                                      ? VOL8_MARGINALIA_AND_VAULT
                                      : /^v9-/i.test(pageId)
                                        ? VOL9_MARGINALIA_AND_VAULT
                                        : /^v10-/i.test(pageId)
                                          ? VOL10_MARGINALIA_AND_VAULT
                                          : /^p\d+/i.test(pageId)
                                            ? VOL1_MARGINALIA_AND_VAULT
                                            : null;

  if (targetBundle) {
    const hit = findEntryInBundle(targetBundle, pageId);
    if (hit) return hit;
    if (typeof pageNumber === 'number') {
      const byNum = targetBundle.pageMarginalia.find((m) => m.pageNumber === pageNumber);
      if (byNum) return byNum;
    }
    // If an Arcade or Sprint 4 mechanic appears inside Vol 4..10 without a custom pageId match, fall back gracefully to its Living Wit
    if (kind) {
      const livingWit = getArcadeLivingWit(kind);
      if (livingWit) {
        return {
          pageId,
          pageNumber: pageNumber ?? livingWit.gameNumber,
          inkAccentHex: livingWit.inkAccentHex,
          stampLabel: livingWit.stampLabel,
          reaction: livingWit.primaryMarginReaction,
        };
      }
      if (isSprint4PrestageKind(kind)) {
        const s4Wit = getSprint4LivingWit(kind);
        return {
          pageId,
          pageNumber,
          inkAccentHex: s4Wit.inkAccentHex,
          stampLabel: s4Wit.stampLabel,
          reaction: s4Wit.solvedReaction,
        };
      }
    }
    return null;
  }

  for (const bundle of [
    VOL1_MARGINALIA_AND_VAULT,
    VOL2_MARGINALIA_AND_VAULT,
    VOL3_MARGINALIA_AND_VAULT,
    VOL4_MARGINALIA_AND_VAULT,
    VOL5_MARGINALIA_AND_VAULT,
    VOL6_MARGINALIA_AND_VAULT,
    VOL7_MARGINALIA_AND_VAULT,
    VOL8_MARGINALIA_AND_VAULT,
    VOL9_MARGINALIA_AND_VAULT,
    VOL10_MARGINALIA_AND_VAULT,
  ]) {
    const hit = findEntryInBundle(bundle, pageId);
    if (hit) return hit;
  }
  if (kind && isSprint4PrestageKind(kind)) {
    const s4Wit = getSprint4LivingWit(kind);
    return {
      pageId,
      pageNumber,
      inkAccentHex: s4Wit.inkAccentHex,
      stampLabel: s4Wit.stampLabel,
      reaction: s4Wit.solvedReaction,
    };
  }
  return null;
}

/**
 * Return the 5 Brass Seals ordered strictly by their dialPosition (1..5),
 * yielding the canonical scrambled dial sequence (Vol 1..10: CHIME..MIRTH).
 */
export function getOrderedDialSeals(
  vault: BackCoverMetaVaultConfig = VOL1_MARGINALIA_AND_VAULT.backCoverMetaVault,
): BrassSealEntry[] {
  return [...vault.brassSeals].sort((a, b) => a.dialPosition - b.dialPosition);
}

/**
 * Resolve which VolumePageRef unlocks a given Brass Seal (by exact sourcePageId,
 * canonical alias such as p04-nonogram <-> p04-nonogram-watch or v2-p03-sudoku-mini <-> v2-p03-sudoku-6x6,
 * or sealIndex === pageNumber).
 */
export function findPageForBrassSeal(
  seal: BrassSealEntry,
  pages: VolumePageRef[],
): VolumePageRef | null {
  const aliasId = PAGE_ID_ALIASES[seal.sourcePageId];
  const studioVariant = normalizeStudioPrefixVariant(seal.sourcePageId);
  return (
    pages.find((p) => p.puzzleId === seal.sourcePageId) ??
    (aliasId ? pages.find((p) => p.puzzleId === aliasId) : undefined) ??
    (studioVariant ? pages.find((p) => p.puzzleId === studioVariant) : undefined) ??
    pages.find((p) => p.pageNumber === seal.sealIndex) ??
    null
  );
}

/**
 * Derive dynamic full-issue page count from manifest.pages.length so every issue displays
 * its live total (e.g. 13/13 on Vol 1 & Vol 2, 12/12 on Vol 3, 12/12 on Vol 4 & Vol 5) dynamically.
 */
export function getDynamicIssuePageCount(
  manifestPageCount: number,
  vault: BackCoverMetaVaultConfig = VOL1_MARGINALIA_AND_VAULT.backCoverMetaVault,
): number {
  return manifestPageCount > 0
    ? manifestPageCount
    : vault.collectorEpilogue.fullIssueHonors.requiredPages;
}

/** Format full-issue honors stamp label dynamically against live manifest page count (e.g. 13/13). */
export function formatFullIssueHonorsLabel(
  manifestPageCount: number,
  vault: BackCoverMetaVaultConfig = VOL1_MARGINALIA_AND_VAULT.backCoverMetaVault,
): string {
  const total = getDynamicIssuePageCount(manifestPageCount, vault);
  const rawLabel = vault.collectorEpilogue.fullIssueHonors.stampLabel;
  if (/\d+\s*\/\s*\d+/.test(rawLabel)) {
    return rawLabel.replace(/\d+\s*\/\s*\d+/, `${total}/${total}`);
  }
  return `${rawLabel} ${total}/${total}`;
}
