/**
 * Canonical Anthology Collector's Shelf, Brass Arcade Metadata & Grand Complete Postscript loader.
 * Consumes content/shared/issue-shelf-copy.json as single source of truth (zero hardcoded shelf strings!).
 */

import rawShelfJson from '../../content/shared/issue-shelf-copy.json';
import type { PuzzleKind } from '../contracts/puzzle';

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

export interface ArcadeMarginReaction {
  gameNumber: number;
  type: PuzzleKind;
  stampLabel: string;
  inkAccentHex: string;
  reaction: string;
}

export interface ArcadeVolumeMeta {
  id: string;
  shortLabel: string;
  title: string;
  subtitle: string;
  tagline: string;
  editionStamp: string;
  teaserNote: string;
  grandCompletePostscript: string;
  totalGames: number;
  totalBoards: number;
  gameNumbers: number[];
  availability: string;
  accentHex: string;
  textOnAccentHex: string;
  coverAssetSlug: string;
  marginReactions: ArcadeMarginReaction[];
}

export interface IssueShelfCopy {
  schemaVersion: string;
  brandIdentity: string;
  shelfTitle: string;
  shelfSubtitle: string;
  issues: IssueShelfEntry[];
  upcomingIssues?: IssueShelfEntry[];
  customFolioShelfCard: CustomFolioShelfCard;
  arcadeVolumeMeta?: ArcadeVolumeMeta;
}

export const ISSUE_SHELF_COPY: IssueShelfCopy = rawShelfJson as unknown as IssueShelfCopy;

const ALL_SHELF_ISSUES: IssueShelfEntry[] = [
  ...ISSUE_SHELF_COPY.issues,
  ...(ISSUE_SHELF_COPY.upcomingIssues ?? []),
].sort((a, b) => a.issueNumber - b.issueNumber);

/** Known bundled cover art plates mapped strictly by canonical coverAssetSlug (zero speculative 404 probes!) */
const VERIFIED_SHELF_COVERS: Record<string, string> = {
  'vol1-cover-pocket-watch': './assets/art/vol1-cover.webp',
  'vol2-cover-ship-bottle': './assets/art/vol2-cover.webp',
  'vol3-cover-gramophone': './assets/art/vol3-cover.webp',
  'vol4-cover-express': './assets/art/vol4-cover.webp',
  'vol4-cover-midnight-express': './assets/art/vol4-cover.webp',
  'vol5-cover-observatory': './assets/art/vol5-cover.webp',
  'vol5-cover-botanical-observatory': './assets/art/vol5-cover.webp',
  'vol6-cover-lighthouse': './assets/art/vol6-cover.webp',
  'vol6-cover-sunken-lighthouse': './assets/art/vol6-cover.webp',
  'bonus-cover-brass-arcade': './assets/art/arcade-cover.webp',
  'bonus-cover-brass-arcade2': './assets/art/arcade2-cover.webp',
};

export function isArcadeVolume(volumeId?: string | null, editionLabel?: string | null): boolean {
  if (volumeId && /arcade|bonus/i.test(volumeId)) return true;
  if (editionLabel && /arcade/i.test(editionLabel)) return true;
  return false;
}

export function getArcadeVolumeMeta(): ArcadeVolumeMeta | null {
  return ISSUE_SHELF_COPY.arcadeVolumeMeta ?? null;
}

export function getArcadeMarginReaction(kind: PuzzleKind): ArcadeMarginReaction | null {
  const reactions = ISSUE_SHELF_COPY.arcadeVolumeMeta?.marginReactions;
  if (!reactions) return null;
  return reactions.find((r) => r.type === kind) ?? null;
}

export function getIssueShelfEntry(issueNumber: number): IssueShelfEntry | null {
  return ALL_SHELF_ISSUES.find((i) => i.issueNumber === issueNumber) ?? null;
}

export function getUpcomingShelfIssues(currentIssueNumber: number): IssueShelfEntry[] {
  return ALL_SHELF_ISSUES.filter((i) => i.issueNumber > currentIssueNumber).sort(
    (a, b) => a.issueNumber - b.issueNumber,
  );
}

/**
 * Returns canonical future anthology editions (e.g. Issues 06–10 once Vol. 05 publishes)
 * strictly excluding every numbered issue already present in publishedVolumes.
 */
export function getAnthologyUpcomingEditions(
  publishedVolumes?: ReadonlyArray<{
    volumeId: string;
    issueNumber: number;
    editionLabel?: string;
  }>,
): IssueShelfEntry[] {
  const publishedIssueNums = new Set<number>();
  for (const vol of publishedVolumes ?? []) {
    if (!isArcadeVolume(vol.volumeId, vol.editionLabel)) {
      publishedIssueNums.add(vol.issueNumber);
    }
  }
  return ALL_SHELF_ISSUES.filter((issue) => !publishedIssueNums.has(issue.issueNumber));
}

/** Returns relative art path ONLY when that issue's cover asset is verified bundled (zero 404s!) */
export function getVerifiedShelfCoverUrl(coverAssetSlug: string): string | null {
  return VERIFIED_SHELF_COVERS[coverAssetSlug] ?? null;
}

const ROMAN_ISSUE_NUMERALS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];

export function getIssueRomanNumeral(issueNumber: number): string {
  return ROMAN_ISSUE_NUMERALS[issueNumber - 1] ?? String(issueNumber);
}
