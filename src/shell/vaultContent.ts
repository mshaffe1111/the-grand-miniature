/**
 * Canonical Issue No. 1 Royal Pocket Press Marginalia & Back-Cover Meta-Vault loader.
 * Consumes content/vol1/margin-reactions-and-vault.json as single source of truth.
 */

import rawVol1Content from '../../content/vol1/margin-reactions-and-vault.json';
import type { VolumePageRef } from '../contracts/puzzle';

export interface PageMarginaliaEntry {
  pageId: string;
  pageNumber: number;
  inkAccentHex: string;
  stampLabel: string;
  reaction: string;
}

export interface BrassSealEntry {
  sealIndex: number;
  romanNumeral: string;
  sourcePageId: string;
  dialPosition: number;
  engravedLetter: string;
  clueLine: string;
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
  finalRiddle: VaultFinalRiddle;
  collectorEpilogue: VaultCollectorEpilogue;
}

export interface Vol1MarginaliaAndVault {
  schemaVersion: string;
  volume: number;
  brandIdentity: string;
  issueTitle: string;
  pageMarginalia: PageMarginaliaEntry[];
  backCoverMetaVault: BackCoverMetaVaultConfig;
}

export const VOL1_MARGINALIA_AND_VAULT: Vol1MarginaliaAndVault =
  rawVol1Content as Vol1MarginaliaAndVault;

/** Canonical pageId aliases so renamed Issue No. 1 plates (e.g. p04-nonogram-watch) always map cleanly */
const PAGE_ID_ALIASES: Record<string, string> = {
  'p04-nonogram-watch': 'p04-nonogram',
  'p04-nonogram': 'p04-nonogram-watch',
};

/**
 * Look up a page's Royal Pocket Press marginalia reaction by exact pageId first,
 * checking canonical aliases and falling back cleanly to pageNumber.
 */
export function findPageMarginalia(
  pageId: string,
  pageNumber?: number,
): PageMarginaliaEntry | null {
  const entries = VOL1_MARGINALIA_AND_VAULT.pageMarginalia;
  const exact = entries.find((m) => m.pageId === pageId);
  if (exact) return exact;
  const aliasedId = PAGE_ID_ALIASES[pageId];
  if (aliasedId) {
    const aliased = entries.find((m) => m.pageId === aliasedId);
    if (aliased) return aliased;
  }
  if (typeof pageNumber === 'number') {
    return entries.find((m) => m.pageNumber === pageNumber) ?? null;
  }
  return null;
}

/**
 * Return the 5 Brass Seals ordered strictly by their dialPosition (1..5),
 * yielding the canonical scrambled dial sequence (M · C · E · I · H).
 */
export function getOrderedDialSeals(
  vault: BackCoverMetaVaultConfig = VOL1_MARGINALIA_AND_VAULT.backCoverMetaVault,
): BrassSealEntry[] {
  return [...vault.brassSeals].sort((a, b) => a.dialPosition - b.dialPosition);
}

/**
 * Resolve which VolumePageRef unlocks a given Brass Seal (by exact sourcePageId,
 * canonical alias such as p04-nonogram <-> p04-nonogram-watch, or sealIndex === pageNumber).
 */
export function findPageForBrassSeal(
  seal: BrassSealEntry,
  pages: VolumePageRef[],
): VolumePageRef | null {
  const aliasId = PAGE_ID_ALIASES[seal.sourcePageId];
  return (
    pages.find((p) => p.puzzleId === seal.sourcePageId) ??
    (aliasId ? pages.find((p) => p.puzzleId === aliasId) : undefined) ??
    pages.find((p) => p.pageNumber === seal.sealIndex) ??
    null
  );
}

/**
 * Derive dynamic full-issue page count from manifest.pages.length so Issue No. 1 displays
 * 11/11 when 11 pages are bound and seamlessly becomes 12/12 the instant Page 12 ships.
 */
export function getDynamicIssuePageCount(
  manifestPageCount: number,
  vault: BackCoverMetaVaultConfig = VOL1_MARGINALIA_AND_VAULT.backCoverMetaVault,
): number {
  return manifestPageCount > 0
    ? manifestPageCount
    : vault.collectorEpilogue.fullIssueHonors.requiredPages;
}

/** Format full-issue honors stamp label dynamically against live manifest page count (e.g. 11/11 or 12/12). */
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
