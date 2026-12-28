/**
 * Watchmaker's Collector Stamps (12 Bespoke Engraved Brass Seals).
 * Consumes content/shared/keepsake-awards.json as single source of truth and derives
 * 100% real unlocked status & live progress strictly from BookSaveState + manifest.
 */

import rawAwardsJson from '../../content/shared/keepsake-awards.json';
import type { SavedPuzzleEnvelope, VolumePageRef } from '../contracts/puzzle';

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
  puzzles: Record<string, SavedPuzzleEnvelope<unknown>>;
  vaultCracked?: boolean;
  /** True when the player has painted with Paper Smudger or Colorless Blender Marker */
  blenderToolUsed?: boolean;
  /** Number of puzzles solved during the current active session */
  sessionSolvedCount?: number;
}

export const KEEPSAKE_AWARDS_CATALOG: KeepsakeAwardsCatalog =
  rawAwardsJson as KeepsakeAwardsCatalog;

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
    const isSolved = Boolean(env?.solved);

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
