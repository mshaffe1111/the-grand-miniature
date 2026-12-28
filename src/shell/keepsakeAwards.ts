/**
 * Watchmaker's & Grand Omnibus Collector Stamps (24 Bespoke Engraved Brass Seals).
 * Consumes content/shared/keepsake-awards.json (award-01..12) +
 * content/shared/collector-stamps-expanded.json (award-13..24) as single source of truth
 * and derives 100% real unlocked status & live progress across all published volumes.
 */

import rawExpandedAwardsJson from '../../content/shared/collector-stamps-expanded.json';
import rawAwardsJson from '../../content/shared/keepsake-awards.json';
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
}

export const KEEPSAKE_AWARDS_CATALOG: KeepsakeAwardsCatalog =
  rawAwardsJson as KeepsakeAwardsCatalog;

export const EXPANDED_COLLECTOR_AWARDS_CATALOG: KeepsakeAwardsCatalog =
  rawExpandedAwardsJson as KeepsakeAwardsCatalog;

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

function getLegibleParchmentInk(accentHex: string): string {
  // Light gold & warm amber accents look luminous on medallions but need dark brass ink on light cotton-rag paper
  const upper = accentHex.toUpperCase();
  if (upper === '#F0B841' || upper === '#E8833A' || upper === '#D49A2A') {
    return '#735318';
  }
  return accentHex;
}

/**
 * Evaluate all 12 Watchmaker's Collector Stamps honestly against live save state.
 */
export function evaluateKeepsakeAwards(
  ctx: KeepsakeAwardEvalContext,
): EvaluatedKeepsakeAward[] {
  const { pages, puzzles, vaultCracked = false, sessionSolvedCount = 0 } = ctx;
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

const KNOWN_MAIN_ISSUE_IDS = ['vol1', 'vol2', 'vol3', 'vol4', 'vol5', 'vol6', 'vol7'] as const;
const DEFAULT_ISSUE_PAGE_COUNTS: Record<string, number> = {
  vol1: 13,
  vol2: 13,
  vol3: 10,
  vol4: 12,
  vol5: 12,
  vol6: 12,
  vol7: 12,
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
  } = ctx;

  const orderedStamps = [...EXPANDED_COLLECTOR_AWARDS_CATALOG.stamps].sort(
    (a, b) => a.order - b.order,
  );

  // Collect saves across all known volumes + any additional published volumes
  const volumeIdSet = new Set<string>([...KNOWN_MAIN_ISSUE_IDS, 'arcade', activeVolumeId]);
  if (publishedVolumes) {
    for (const vol of publishedVolumes) {
      volumeIdSet.add(vol.volumeId);
    }
  }

  const saveByVolume = new Map<string, BookSaveState>();
  const puzzleMapByVolume = new Map<string, Record<string, PageSaveRecord<unknown>>>();

  for (const volId of volumeIdSet) {
    const loaded = loadBookSave(volId);
    if (volId === activeVolumeId && activePuzzles) {
      const merged: BookSaveState = {
        ...loaded,
        puzzles: activePuzzles,
        vaultCracked: activeVaultCracked !== undefined ? activeVaultCracked : loaded.vaultCracked,
      };
      saveByVolume.set(volId, merged);
      puzzleMapByVolume.set(volId, activePuzzles);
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

  for (const [, pMap] of puzzleMapByVolume) {
    for (const env of Object.values(pMap)) {
      if (!env) continue;
      const stamped = isPageStamped(env);
      const data = asRecord(env.data);
      const kindStr = String(env.kind);
      const envHints = typeof env.hintsUsed === 'number' ? env.hintsUsed : 0;
      const dataHints = typeof data?.hintsUsed === 'number' ? data.hintsUsed : 0;
      const maxHints = Math.max(envHints, dataHints);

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

      if (kindStr === 'brass-kakuro' && stamped && maxHints === 0) {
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

  // Full 5-issue Omnibus completion (award-24)
  let completedMainIssuesCount = 0;
  for (const volId of KNOWN_MAIN_ISSUE_IDS) {
    const total = getTotalForVolume(volId);
    if (total <= 0) continue;
    const solved = countSolvedPagesForVolume({
      volumeId: volId,
      puzzles: puzzleMapByVolume.get(volId),
      manifest: getManifestForVolume(volId),
      fallbackPageCount: total,
    });
    if (solved >= total) {
      completedMainIssuesCount += 1;
    }
  }

  return orderedStamps.map((stamp) => {
    let unlocked = false;
    let progressCurrent = 0;
    let progressTarget = 1;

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
        progressTarget = 5;
        progressCurrent = Math.min(5, completedMainIssuesCount);
        unlocked = completedMainIssuesCount >= 5;
        break;
      default:
        break;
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

/** Convenience evaluator returning all 24 Collector Brass Stamps (award-01..24) in order. */
export function evaluateAllCollectorAwards(
  issue1Ctx: KeepsakeAwardEvalContext,
  expandedCtx: ExpandedAwardEvalContext,
): EvaluatedKeepsakeAward[] {
  return [
    ...evaluateKeepsakeAwards(issue1Ctx),
    ...evaluateExpandedCollectorAwards(expandedCtx),
  ];
}
