/**
 * Playable Puzzle / Board Count Resolver & Formatter for the Puzzle Gallery (`TocSheet`).
 * Delegates directly to Mechanic Director's canonical zero-bloat
 * `src/puzzles/content/boardCountCatalog.ts` (`getPlayableBoardCountForPage` &
 * `getAnthologyTotalPlayableBoards`) so every Gallery card and Volume/Anthology header
 * reflects exact deduped runtime pool totals (zero drift, zero double-counting!).
 */

import type { PuzzleKind, SavedPuzzleEnvelope, VolumePageRef } from '../contracts/puzzle';
import {
  getAnthologyTotalPlayableBoards,
  getPlayableBoardCountForPage,
} from '../puzzles/content/boardCountCatalog';
import {
  getBoardPoolSummary,
  getSolvedBoardIdsForPuzzle,
} from '../puzzles/shared/boardSessionBridge';
import type { CrossVolumePageEntry } from './curatedPlaylists';
import {
  getBookKeyForPage,
  getPlainEnglishGameMeta,
  getPuzzleKindForBookKey,
  isFeaturedOriginalKind,
  type BookCatalogKey,
} from './gameModeCatalog';
import {
  getSolvedBoardIndicesForPuzzle,
  isPageStamped,
  type PageSaveRecord,
} from './storage';

export interface GalleryBoardCountInfo {
  total: number;
  unit: string;
}

export interface FormattedGalleryBoardCount {
  total: number;
  solved: number;
  label: string;
  ariaLabel: string;
  hasProgress: boolean;
}

export type PlayableBoardCountResolver = (
  page: VolumePageRef,
  volumeId?: string,
) => GalleryBoardCountInfo | number | null | undefined;

let boundExternalResolver: PlayableBoardCountResolver | null = null;

/** Optional override hook for testing custom board-count resolvers */
export function registerGalleryBoardCountResolver(
  resolver: PlayableBoardCountResolver | null,
): void {
  boundExternalResolver = resolver;
}

export function normalizeBoardCountResult(
  raw: GalleryBoardCountInfo | number | null | undefined,
  page: VolumePageRef,
  volumeId?: string,
): GalleryBoardCountInfo {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    const safeTotal = Math.max(1, Math.floor(raw));
    const canonical = getPlayableBoardCountForPage(page, volumeId);
    return { total: safeTotal, unit: safeTotal <= 1 ? 'plate' : canonical.unit };
  }
  if (raw && typeof raw === 'object' && Number.isFinite(raw.total)) {
    const safeTotal = Math.max(1, Math.floor(raw.total));
    const canonical = getPlayableBoardCountForPage(page, volumeId);
    const unit =
      typeof raw.unit === 'string' && raw.unit.trim().length > 0
        ? raw.unit.trim()
        : canonical.unit;
    return { total: safeTotal, unit };
  }
  const canonical = getPlayableBoardCountForPage(page, volumeId);
  return { total: canonical.total, unit: canonical.unit };
}

export function getDefaultGalleryBoardCount(
  page: VolumePageRef,
  volumeId?: string,
): GalleryBoardCountInfo {
  if (boundExternalResolver) {
    const ext = boundExternalResolver(page, volumeId);
    if (ext !== null && ext !== undefined) {
      return normalizeBoardCountResult(ext, page, volumeId);
    }
  }
  const canonical = getPlayableBoardCountForPage(page, volumeId);
  return { total: canonical.total, unit: canonical.unit };
}

/**
 * Extract how many distinct boards/cases/words the player has solved on a multi-board page
 * from canonical saved state (`solvedBoardIds`, legacy solved arrays, or sticky stamped state).
 */
export function extractSolvedBoardCount(
  saved: PageSaveRecord<unknown> | SavedPuzzleEnvelope<unknown> | undefined,
  total: number,
  puzzleIdOverride?: string,
): number {
  const pid = puzzleIdOverride ?? saved?.puzzleId;
  const bridgeIds = pid ? getSolvedBoardIdsForPuzzle(pid) : new Set<string>();
  const persistedIndices = pid ? getSolvedBoardIndicesForPuzzle(pid) : new Set<number>();
  if (total <= 1) {
    return isPageStamped(saved) || bridgeIds.size > 0 || persistedIndices.size > 0 ? 1 : 0;
  }
  const mergedIds = new Set<string>(bridgeIds);
  const everIds = (saved as PageSaveRecord<unknown> | undefined)?.everSolvedBoardIds;
  if (Array.isArray(everIds)) {
    for (const id of everIds) {
      if (typeof id === 'string' && id.trim().length > 0) mergedIds.add(id.trim());
    }
  }
  let best = Math.min(total, Math.max(mergedIds.size, persistedIndices.size));
  if (saved) {
    const raw = saved.data;
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
      const obj = raw as Record<string, unknown>;
      const arrayCandidates = [
        obj.solvedBoardIds,
        obj.completedBoardIds,
        obj.solvedCases,
        obj.solvedIndices,
        obj.completedBoards,
      ];
      for (const candidate of arrayCandidates) {
        if (Array.isArray(candidate) && candidate.length > 0) {
          const uniq = new Set(
            candidate.filter(
              (v) => (typeof v === 'string' && v.trim().length > 0) || typeof v === 'number',
            ),
          );
          if (uniq.size > best) {
            best = Math.min(total, uniq.size);
          }
        }
      }
    }
  }
  if (best === 0 && isPageStamped(saved)) {
    return 1;
  }
  return best;
}

/**
 * Formats the frameless editorial card count label:
 * - Single-plate art pages (`total <= 1` or `unit === 'plate'`) return `null` (zero redundant "1 puzzles" clutter).
 * - Multi-board pages with `solved > 0` return `"k/N solved"`.
 * - Multi-board pages with `solved === 0` return `"N puzzles"` / `"N cases"` / `"N words"` / `"N rounds"`.
 */
export function formatGalleryCardBoardCount(
  page: VolumePageRef,
  volumeId: string | undefined,
  saved: SavedPuzzleEnvelope<unknown> | undefined,
  customResolver?: PlayableBoardCountResolver,
): FormattedGalleryBoardCount | null {
  const info = customResolver
    ? normalizeBoardCountResult(customResolver(page, volumeId), page, volumeId)
    : getDefaultGalleryBoardCount(page, volumeId);

  if (info.total <= 1 || info.unit === 'plate') return null;

  const solved = extractSolvedBoardCount(saved, info.total, page.puzzleId);
  if (solved > 0) {
    return {
      total: info.total,
      solved,
      label: `${solved}/${info.total} solved`,
      ariaLabel: `${solved} of ${info.total} ${info.unit} solved`,
      hasProgress: true,
    };
  }
  return {
    total: info.total,
    solved: 0,
    label: `${info.total} ${info.unit}`,
    ariaLabel: `${info.total} playable ${info.unit}`,
    hasProgress: false,
  };
}

/**
 * Computes the EXACT unique playable puzzle total across a Volume or Cross-Volume Gallery slice
 * using Mechanic's shared-pool deduping (`getAnthologyTotalPlayableBoards`) so multi-volume
 * totals NEVER double-count shared lazy banks!
 */
export function sumGalleryPlayablePuzzles(
  entries: ReadonlyArray<{ page: VolumePageRef; volumeId?: string }>,
  customResolver?: PlayableBoardCountResolver,
): number {
  if (!customResolver && !boundExternalResolver) {
    return getAnthologyTotalPlayableBoards(
      entries.map((e) => ({
        puzzleId: e.page.puzzleId,
        kind: e.page.kind as PuzzleKind,
        volumeId: e.volumeId,
      })),
    );
  }
  let sum = 0;
  for (const entry of entries) {
    const info = customResolver
      ? normalizeBoardCountResult(customResolver(entry.page, entry.volumeId), entry.page, entry.volumeId)
      : getDefaultGalleryBoardCount(entry.page, entry.volumeId);
    sum += info.total;
  }
  return sum;
}

export type PackDifficultyBucket = 'breezy' | 'standard' | 'spicy';

export interface GamePackItem {
  globalNumber: number;
  bookKey: BookCatalogKey;
  volumeId: string;
  volumeBadge: string;
  page: VolumePageRef;
  localBoardIndex: number;
  boardId?: string;
  title: string;
  difficulty: PackDifficultyBucket;
  solved: boolean;
  isActive: boolean;
}

export interface UnifiedGamePackModel {
  bookKey: BookCatalogKey;
  kind: PuzzleKind;
  isIllustratedScenePack: boolean;
  items: GamePackItem[];
  totalCount: number;
  solvedCount: number;
  nextRecommended: GamePackItem | null;
}

function normalizePackDifficulty(raw?: string, frac = 0.5): PackDifficultyBucket {
  const lower = (raw ?? '').toLowerCase();
  if (/breezy|easy|gentle|warm/.test(lower)) return 'breezy';
  if (/spicy|hard|master|expert|tricky/.test(lower)) return 'spicy';
  if (/standard|medium|sharp|clever|classic/.test(lower)) return 'standard';
  if (frac < 0.3) return 'breezy';
  if (frac < 0.75) return 'standard';
  return 'spicy';
}

/**
 * DEF-S7-13: Exact canonical 64-board difficulty map for all 8 Featured Originals (`16 Breezy / 26 Standard / 22 Spicy`)
 * matching `content/shared/originals/*-64pack.json` bit-for-bit BEFORE the puzzle page has mounted:
 *  - Showcase #1..#5 (`idx 0..4`): [Breezy, Breezy, Standard, Standard, Spicy]
 *  - Curated Chapters: `#6..#19` Breezy (14 -> 16 total), `#20..#43` Standard (24 -> 26 total), `#44..#64` Spicy (21 -> 22 total)
 */
function getCanonicalOriginalDifficulty(localIdx: number): PackDifficultyBucket {
  if (localIdx === 0 || localIdx === 1 || (localIdx >= 5 && localIdx <= 18)) return 'breezy';
  if (localIdx === 2 || localIdx === 3 || (localIdx >= 19 && localIdx <= 42)) return 'standard';
  return 'spicy';
}

function extractSavedBoardIdSet(
  saved: PageSaveRecord<unknown> | SavedPuzzleEnvelope<unknown> | undefined,
  puzzleId: string,
): Set<string> {
  const ids = new Set<string>(getSolvedBoardIdsForPuzzle(puzzleId));
  const everIds = (saved as PageSaveRecord<unknown> | undefined)?.everSolvedBoardIds;
  if (Array.isArray(everIds)) {
    for (const id of everIds) {
      if (typeof id === 'string' && id.trim().length > 0) ids.add(id.trim());
    }
  }
  if (saved?.data && typeof saved.data === 'object' && !Array.isArray(saved.data)) {
    const obj = saved.data as Record<string, unknown>;
    for (const arr of [obj.solvedBoardIds, obj.completedBoardIds, obj.completedBoards]) {
      if (Array.isArray(arr)) {
        for (const id of arr) {
          if (typeof id === 'string' && id.trim().length > 0) ids.add(id.trim());
        }
      }
    }
  }
  return ids;
}

function extractExactSolvedIndicesForPage(
  saved: PageSaveRecord<unknown> | SavedPuzzleEnvelope<unknown> | undefined,
  puzzleId: string,
  allocatedCount: number,
  solvedIdSet: ReadonlySet<string>,
): Set<number> {
  const solvedIdx = new Set<number>();
  const summary = getBoardPoolSummary(puzzleId);
  if (summary) {
    for (const item of summary.items) {
      if ((item.solved || solvedIdSet.has(item.id)) && item.index >= 0 && item.index < allocatedCount) {
        solvedIdx.add(item.index);
      }
    }
  }
  for (const idx of getSolvedBoardIndicesForPuzzle(puzzleId)) {
    if (idx >= 0 && idx < allocatedCount) {
      solvedIdx.add(idx);
    }
  }
  if (saved?.data && typeof saved.data === 'object' && !Array.isArray(saved.data)) {
    const obj = saved.data as Record<string, unknown>;
    if (Array.isArray(obj.solvedIndices)) {
      for (const n of obj.solvedIndices) {
        if (typeof n === 'number' && Number.isFinite(n) && n >= 0 && n < allocatedCount) {
          solvedIdx.add(Math.floor(n));
        }
      }
    }
  }
  // When the puzzle view has not mounted yet this session (summary === null), map explicit #N IDs
  // and any cold-reloaded opaque solvedBoardIds onto deterministic slots so bookTiles.filter(t => t.solved).length
  // is ALWAYS the single canonical source of truth matching Cover, Gallery, Pack Shelf, and Trophies!
  if (!summary && solvedIdSet.size > solvedIdx.size && allocatedCount > 0) {
    for (const id of solvedIdSet) {
      if (id === puzzleId) {
        solvedIdx.add(0);
      } else {
        const hashMatch = id.match(/#(\d+)$/);
        if (hashMatch) {
          const parsedIdx = Number(hashMatch[1]) - 1;
          if (parsedIdx >= 0 && parsedIdx < allocatedCount) {
            solvedIdx.add(parsedIdx);
          }
        }
      }
    }
    const targetFromIds = Math.min(allocatedCount, solvedIdSet.size);
    for (let i = 0; i < allocatedCount && solvedIdx.size < targetFromIds; i += 1) {
      solvedIdx.add(i);
    }
  }
  // Legacy pre-Sprint-6.2 primary-page solve fallback ONLY when zero specific board IDs or indices exist:
  // mark ONLY local index 0 (the original primary page!) — NEVER falsely bleed onto #2..#N!
  if (solvedIdx.size === 0 && solvedIdSet.size === 0 && isPageStamped(saved) && allocatedCount > 0) {
    solvedIdx.add(0);
  }
  return solvedIdx;
}

/**
 * Builds the ONE canonical ordered `#1..#N` Game Pack Shelf for any of the 36 Puzzle Books across
 * all published volumes, guaranteeing exact parity with deduped `getAnthologyTotalPlayableBoards`
 * totals (`0` phantom duplicates, `0` "Bonus" labels, exact per-tile solved state!).
 */
export function buildUnifiedGamePackItems(
  bookKey: BookCatalogKey,
  entries: ReadonlyArray<CrossVolumePageEntry>,
  getSavedForEntry: (entry: CrossVolumePageEntry) => PageSaveRecord<unknown> | SavedPuzzleEnvelope<unknown> | undefined,
  activePuzzleId?: string | null,
  activeReplayIndex = 0,
  customResolver?: PlayableBoardCountResolver,
): UnifiedGamePackModel {
  const meta = getPlainEnglishGameMeta(bookKey);
  const kind = getPuzzleKindForBookKey(bookKey);
  const isIllustratedScenePack = Boolean(meta.isIllustratedScene);
  const items: GamePackItem[] = [];

  if (isIllustratedScenePack) {
    entries.forEach((entry, idx) => {
      const saved = getSavedForEntry(entry);
      // Strictly bind illustrated scene solved status to THIS exact scene's puzzleId (zero cross-scene bleed!)
      const solved = Boolean(saved?.solved || (saved as PageSaveRecord<unknown> | undefined)?.everSolved);
      const isActive = activePuzzleId === entry.page.puzzleId;
      items.push({
        globalNumber: idx + 1,
        bookKey,
        volumeId: entry.volumeId,
        volumeBadge: entry.volumeBadge,
        page: entry.page,
        localBoardIndex: 0,
        boardId: entry.page.puzzleId,
        title: entry.page.shortTitle,
        difficulty: normalizePackDifficulty(entry.page.difficulty, idx / Math.max(1, entries.length)),
        solved,
        isActive,
      });
    });
  } else {
    const totalExpected = sumGalleryPlayablePuzzles(entries, customResolver);
    let runningDedupeTotal = 0;
    const processedEntries: CrossVolumePageEntry[] = [];
    const allocatedBuckets: Array<{ entry: CrossVolumePageEntry; allocated: number }> = [];
    const skippedEchoSavedIds = new Set<string>();
    for (const entry of entries) {
      processedEntries.push(entry);
      const nextCumulative = sumGalleryPlayablePuzzles(processedEntries, customResolver);
      const delta = nextCumulative - runningDedupeTotal;
      runningDedupeTotal = nextCumulative;
      if (processedEntries.length > 1 && delta <= 0) {
        const echoIds = extractSavedBoardIdSet(getSavedForEntry(entry), entry.page.puzzleId);
        for (const id of echoIds) skippedEchoSavedIds.add(id);
        continue;
      }
      allocatedBuckets.push({ entry, allocated: Math.max(1, delta) });
    }

    allocatedBuckets.forEach(({ entry, allocated }, bucketIdx) => {
      const saved = getSavedForEntry(entry);
      const summary = getBoardPoolSummary(entry.page.puzzleId);
      const solvedIdSet = extractSavedBoardIdSet(saved, entry.page.puzzleId);
      if (bucketIdx === 0 && skippedEchoSavedIds.size > 0) {
        for (const id of skippedEchoSavedIds) solvedIdSet.add(id);
      }
      const solvedIndices = extractExactSolvedIndicesForPage(
        saved,
        entry.page.puzzleId,
        allocated,
        solvedIdSet,
      );

      for (let localIdx = 0; localIdx < allocated; localIdx += 1) {
        const liveItem = summary?.items[localIdx];
        const globalNumber = items.length + 1;
        const frac = totalExpected > 1 ? (globalNumber - 1) / (totalExpected - 1) : 0;
        const isActive =
          activePuzzleId === entry.page.puzzleId &&
          (summary ? summary.currentIndex === localIdx : activeReplayIndex === localIdx);
        const solved = liveItem
          ? Boolean(liveItem.solved || solvedIdSet.has(liveItem.id) || solvedIndices.has(localIdx))
          : solvedIndices.has(localIdx);
        items.push({
          globalNumber,
          bookKey,
          volumeId: entry.volumeId,
          volumeBadge: entry.volumeBadge,
          page: entry.page,
          localBoardIndex: localIdx,
          boardId: liveItem?.id ?? (localIdx === 0 ? entry.page.puzzleId : undefined),
          title:
            liveItem?.title && liveItem.title.trim().length > 0
              ? liveItem.title.trim()
              : localIdx === 0
                ? entry.page.shortTitle
                : `${meta.name} #${globalNumber}`,
          difficulty: liveItem?.difficulty
            ? normalizePackDifficulty(liveItem.difficulty, frac)
            : isFeaturedOriginalKind(kind)
              ? getCanonicalOriginalDifficulty(localIdx)
              : normalizePackDifficulty(localIdx === 0 ? entry.page.difficulty : undefined, frac),
          solved,
          isActive,
        });
      }
    });
  }

  // Pass 52 [P0-STATE] & DEF-S7-12B: Single Source of Truth — Book Done count ALWAYS equals checked tiles,
  // and `nextRecommended` ALWAYS targets the book's FIRST unsolved board (falling back to #1 only when all are solved)!
  const solvedCount = items.filter((it) => it.solved).length;
  const firstUnsolved = items.find((it) => !it.solved) ?? null;
  const nextRecommended = firstUnsolved ?? items[0] ?? null;

  return {
    bookKey,
    kind,
    isIllustratedScenePack,
    items,
    totalCount: items.length,
    solvedCount,
    nextRecommended,
  };
}

/**
 * Counts total solved boards/scenes across all published entries for Cover's honest `X / N Done` tally,
 * using the exact same 36-book unified pack model as `TocSheet` and `GamePackShelf`.
 */
export function countAnthologySolvedBoards(
  entries: ReadonlyArray<CrossVolumePageEntry>,
  getSavedForEntry: (entry: CrossVolumePageEntry) => PageSaveRecord<unknown> | SavedPuzzleEnvelope<unknown> | undefined,
  customResolver?: PlayableBoardCountResolver,
): number {
  let solvedTotal = 0;
  const byBookKey = new Map<BookCatalogKey, CrossVolumePageEntry[]>();
  for (const entry of entries) {
    const key = getBookKeyForPage(entry.page);
    const list = byBookKey.get(key);
    if (list) list.push(entry);
    else byBookKey.set(key, [entry]);
  }
  for (const [bookKey, bookEntries] of byBookKey.entries()) {
    const model = buildUnifiedGamePackItems(
      bookKey,
      bookEntries,
      getSavedForEntry,
      null,
      0,
      customResolver,
    );
    solvedTotal += model.solvedCount;
  }
  return solvedTotal;
}
