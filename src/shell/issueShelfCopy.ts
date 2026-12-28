/**
 * Canonical Anthology Collector's Shelf & Grand Complete Postscript loader.
 * Consumes content/shared/issue-shelf-copy.json as single source of truth (zero hardcoded shelf strings!).
 */

import rawShelfJson from '../../content/shared/issue-shelf-copy.json';

export interface IssueShelfEntry {
  issueNumber: number;
  id: string;
  shortLabel: string;
  title: string;
  tagline: string;
  editionStamp: string;
  teaserNote: string;
  grandCompletePostscript: string;
  pageCount: number;
  availability: 'phase1-live' | 'phase2-upcoming' | 'phase3-upcoming' | string;
  accentHex: string;
  textOnAccentHex: string;
  coverAssetSlug: string;
}

export interface CustomFolioShelfCard {
  id: string;
  shortLabel: string;
  title: string;
  tagline: string;
  editionStamp: string;
  teaserNote: string;
  accentHex: string;
  textOnAccentHex: string;
}

export interface IssueShelfCopy {
  schemaVersion: string;
  brandIdentity: string;
  shelfTitle: string;
  shelfSubtitle: string;
  issues: IssueShelfEntry[];
  customFolioShelfCard: CustomFolioShelfCard;
}

export const ISSUE_SHELF_COPY: IssueShelfCopy = rawShelfJson as IssueShelfCopy;

/** Known bundled cover art plates mapped strictly by canonical coverAssetSlug (zero speculative 404 probes!) */
const VERIFIED_SHELF_COVERS: Record<string, string> = {
  'vol1-cover-pocket-watch': './assets/art/vol1-cover.webp',
  'vol2-cover-ship-bottle': './assets/art/vol2-cover.webp',
};

export function getIssueShelfEntry(issueNumber: number): IssueShelfEntry | null {
  return ISSUE_SHELF_COPY.issues.find((i) => i.issueNumber === issueNumber) ?? null;
}

export function getUpcomingShelfIssues(currentIssueNumber: number): IssueShelfEntry[] {
  return ISSUE_SHELF_COPY.issues
    .filter((i) => i.issueNumber > currentIssueNumber)
    .sort((a, b) => a.issueNumber - b.issueNumber);
}

/** Returns relative art path ONLY when that issue's cover asset is verified bundled (zero 404s!) */
export function getVerifiedShelfCoverUrl(coverAssetSlug: string): string | null {
  return VERIFIED_SHELF_COVERS[coverAssetSlug] ?? null;
}

const ROMAN_ISSUE_NUMERALS = ['I', 'II', 'III', 'IV', 'V', 'VI'];

export function getIssueRomanNumeral(issueNumber: number): string {
  return ROMAN_ISSUE_NUMERALS[issueNumber - 1] ?? String(issueNumber);
}
