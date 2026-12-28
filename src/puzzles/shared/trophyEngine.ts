/**
 * Sprint 7 Collector's Trophy Cabinet Engine (`120` Engraved Bronze / Silver / Gold Medallions).
 *
 * Strictly pure, deterministic, ZERO-JSON-import, and ZERO-localStorage module (`~4 kB`, `+0 kB` JSON boot bloat!):
 *  - Evaluates all `5` overall milestone families (`15` tiers) + all `35` locked `PuzzleKind` genres (`105` tiers).
 *  - 100% retroactive credit from existing per-volume `BookSaveState` (`solved`, `everSolved`, Arcade `solvedBoardIds`,
 *    manifest `difficulty`, `hintsUsed === 0`, framed Free-Color plates, and `vaultCracked`) + additive Sprint 7 tallies.
 *  - O(1) `getHighestTrophyTierForKind(kind, snapshot)` lookup for Puzzle Gallery metallic pips.
 *  - Prestige-sorted `diffUnlockedTrophies(prev, next, acknowledged)` with anti-spam returning-player baseline sync.
 *
 * Canonical contract: `docs/SPRINT7_TROPHY_CABINET_SPEC.md` bound 1-to-1 to `content/shared/trophy-cabinet-catalog.json`.
 */

import type { PuzzleKind } from '../../contracts';
import { getSolvedBoardIdsForPuzzle } from './boardSessionBridge';
import { getDifficultyTierRank } from './saveHygiene';

export type TrophyTier = 'bronze' | 'silver' | 'gold';
export type TrophyTierOrNone = 'none' | TrophyTier;
export type DifficultyBucket = 'easy' | 'medium' | 'hard';

/**
 * Canonical 36 Trophy Cabinet disciplines: splits the shared `maze-zip` engine into
 * independent `maze` and `zip` collector plaques while keeping `PuzzleKind` locked at 35 engines.
 */
export type TrophyDisciplineKey = Exclude<PuzzleKind, 'maze-zip'> | 'maze' | 'zip';
export type TrophyGenreLookupKey = TrophyDisciplineKey | 'maze-zip';

export type OverallMilestoneId =
  | 'total-puzzles-solved'
  | 'genre-variety-explorer'
  | 'difficulty-conqueror'
  | 'atelier-art-patron'
  | 'vault-archivist';

export type OverallTrackingMetric =
  | 'totalSolvedPuzzles'
  | 'distinctGenresSolved'
  | 'difficultyTierClears'
  | 'illustratedArtPlatesCompleted'
  | 'backCoverVaultsUnsealed';

export type GenreDifficultyRequirement =
  | 'easy-or-any'
  | 'medium-or-sharp'
  | 'spicy-or-master'
  | 'any'
  | 'multi-volume'
  | 'pristine-or-all';

/** All 8 flagship Grand Miniature Original PuzzleKinds promoted in Sprint 7.3. */
export const ORIGINAL_8_PUZZLE_KINDS: readonly PuzzleKind[] = [
  'leap-spell',
  'ortho-twins',
  'bit-cascade',
  'brass-tension',
  'stride-sort',
  'self-count',
  'twin-press',
  'sum-twin',
] as const;

export const ORIGINAL_8_TROPHY_DISCIPLINES: readonly TrophyDisciplineKey[] = [
  'leap-spell',
  'ortho-twins',
  'bit-cascade',
  'brass-tension',
  'stride-sort',
  'self-count',
  'twin-press',
  'sum-twin',
] as const;

/** All 35 classic PuzzleKind disciplines in canonical catalog order. */
export const ALL_35_PUZZLE_KINDS: readonly PuzzleKind[] = [
  'mini-crossword',
  'classic-crossword',
  'whats-wrong',
  'hidden-pictures',
  'dot-to-dot',
  'coloring',
  'nonogram',
  'wordle',
  'word-search',
  'connections',
  'murdle',
  'rebus',
  'hangman',
  'spot-the-difference',
  'sudoku',
  'queens',
  'maze-zip',
  'codeword',
  'letter-wheel',
  'word-ladder',
  'cryptogram',
  'clockwork-bridges',
  'gilded-calcudoku',
  'lantern-gallery',
  'cross-wordle',
  'clockwork-jumble',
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

/** All 43 canonical PuzzleKinds (35 Classics + 8 Flagship Originals). */
export const ALL_43_PUZZLE_KINDS: readonly PuzzleKind[] = [
  ...ALL_35_PUZZLE_KINDS,
  ...ORIGINAL_8_PUZZLE_KINDS,
] as const;

/** All 36 classic Trophy Cabinet disciplines (`maze` and `zip` cleanly split). */
export const ALL_36_TROPHY_DISCIPLINES: readonly TrophyDisciplineKey[] = [
  'mini-crossword',
  'classic-crossword',
  'whats-wrong',
  'hidden-pictures',
  'dot-to-dot',
  'coloring',
  'nonogram',
  'wordle',
  'word-search',
  'connections',
  'murdle',
  'rebus',
  'hangman',
  'spot-the-difference',
  'sudoku',
  'queens',
  'maze',
  'zip',
  'codeword',
  'letter-wheel',
  'word-ladder',
  'cryptogram',
  'clockwork-bridges',
  'gilded-calcudoku',
  'lantern-gallery',
  'cross-wordle',
  'clockwork-jumble',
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

/** All 44 canonical Trophy Cabinet disciplines (36 Classics + 8 Flagship Originals -> 147 Medallions). */
export const ALL_44_TROPHY_DISCIPLINES: readonly TrophyDisciplineKey[] = [
  ...ALL_36_TROPHY_DISCIPLINES,
  ...ORIGINAL_8_TROPHY_DISCIPLINES,
] as const;

export const ALL_TROPHY_DISCIPLINES: readonly TrophyDisciplineKey[] = ALL_44_TROPHY_DISCIPLINES;

export const ILLUSTRATED_ART_KINDS: ReadonlySet<TrophyGenreLookupKey> = new Set<TrophyGenreLookupKey>([
  'whats-wrong',
  'hidden-pictures',
  'dot-to-dot',
  'coloring',
  'spot-the-difference',
]);

/**
 * Resolves any published page onto its canonical 36-discipline Trophy key,
 * cleanly isolating `maze` from `zip` (zero bleed between Maze and Zip!).
 */
export function resolveTrophyDisciplineForPage(page: {
  kind: PuzzleKind;
  puzzleId?: string;
  mode?: 'maze' | 'zip';
}): TrophyDisciplineKey {
  if (page.kind === 'maze-zip') {
    if (page.mode === 'zip') return 'zip';
    if (page.mode === 'maze') return 'maze';
    const idLower = (page.puzzleId ?? '').toLowerCase();
    if (idLower.includes('zip')) return 'zip';
    return 'maze';
  }
  return page.kind;
}

function resolveTrophyDisciplineForBoardId(
  pageDiscipline: TrophyDisciplineKey,
  boardId: string,
): TrophyDisciplineKey {
  if (pageDiscipline !== 'maze' && pageDiscipline !== 'zip') return pageDiscipline;
  const lower = boardId.toLowerCase();
  if (/(^|[-_])zip([-_0-9]|$)/.test(lower)) return 'zip';
  if (/(^|[-_])maze([-_0-9]|$)/.test(lower)) return 'maze';
  return pageDiscipline;
}

export interface SolvedDifficultyTally {
  easy: number;
  medium: number;
  hard: number;
}

/** Structural subset of `PageSaveRecord<TState>` (`src/shell/storage.ts`) — zero shell import cycle! */
export interface TrophyPageSaveLike<TState = unknown> {
  puzzleId?: string;
  kind?: PuzzleKind;
  solved?: boolean;
  everSolved?: boolean;
  hintsUsed?: number;
  progressPercent?: number;
  data?: TState;
  /** Sprint 7 additive: deduplicated sub-board IDs ever solved on this page (capped at 250) */
  everSolvedBoardIds?: string[];
  /** Sprint 7 additive: per-difficulty clear counts recorded across bonus/Arcade boards */
  solvedDifficultyTally?: SolvedDifficultyTally;
  /** Sprint 7 additive: sticky pristine-solve proof (0 hints or 100%/framed coloring) */
  everPristineSolved?: boolean;
}

/** Structural subset of `PuzzleSolvedPayload` (`src/contracts/puzzle.ts`) with additive Sprint 7 metadata. */
export interface TrophySolvedPayloadLike {
  puzzleId: string;
  hintsUsed: number;
  boardId?: string;
  difficulty?: string;
}

export interface TrophyPageDescriptor {
  volumeId: string;
  puzzleId: string;
  kind: PuzzleKind;
  /** Optional explicit Maze vs Zip mode override for `maze-zip` pages */
  mode?: 'maze' | 'zip';
  /** Manifest difficulty ('easy' | 'medium' | 'spicy' | etc.), defaults to 'medium' */
  difficulty?: string;
}

export interface TrophyVolumeProgressInput {
  volumeId: string;
  vaultCracked: boolean;
  pages: readonly TrophyPageDescriptor[];
  puzzles: Readonly<Record<string, TrophyPageSaveLike<unknown> | null | undefined>>;
}

export interface TrophyEvaluationInput {
  volumes: readonly TrophyVolumeProgressInput[];
}

export interface PersistedTrophyMeta {
  schemaVersion: 1;
  acknowledgedTrophyIds: string[];
  retroactiveSyncedAtIso?: string;
}

export interface GenreProgressStats {
  totalSolved: number;
  easySolved: number;
  mediumSolved: number;
  hardSolved: number;
  pristineSolved: number;
  publishedPageCount: number;
}

export interface TrophyProgressStats {
  totalSolvedPuzzles: number;
  distinctGenresSolved: number;
  difficultyClears: SolvedDifficultyTally;
  illustratedArtPlatesCompleted: number;
  backCoverVaultsUnsealed: number;
  byKind: Record<TrophyDisciplineKey, GenreProgressStats>;
}

export interface EvaluatedTrophyTierState {
  tierId: string;
  tier: TrophyTier;
  unlocked: boolean;
  progressCurrent: number;
  progressTarget: number;
}

export interface EvaluatedOverallMilestone {
  id: OverallMilestoneId;
  metric: OverallTrackingMetric;
  highestTier: TrophyTierOrNone;
  bronze: EvaluatedTrophyTierState;
  silver: EvaluatedTrophyTierState;
  gold: EvaluatedTrophyTierState;
}

export interface EvaluatedGenreTrophy {
  kind: TrophyDisciplineKey;
  isIllustratedArtGenre: boolean;
  highestTier: TrophyTierOrNone;
  totalSolved: number;
  bronze: EvaluatedTrophyTierState;
  silver: EvaluatedTrophyTierState;
  gold: EvaluatedTrophyTierState;
}

export interface TrophyEvaluationSnapshot {
  readonly __kind: 'trophy-snapshot';
  stats: TrophyProgressStats;
  overall: Record<OverallMilestoneId, EvaluatedOverallMilestone>;
  genres: Record<TrophyDisciplineKey, EvaluatedGenreTrophy>;
  unlockedIds: ReadonlySet<string>;
  counts: {
    earned: number;
    total: 147;
    bronzeEarned: number;
    silverEarned: number;
    goldEarned: number;
  };
}

export interface UnlockedTrophyEvent {
  tierId: string;
  scope: 'overall' | 'genre';
  familyId: OverallMilestoneId | TrophyDisciplineKey;
  tier: TrophyTier;
  foleyCue: 'vault_unlock' | 'success_chime';
}

const MAX_STORED_SOLVED_BOARD_IDS = 250;

/** Known Arcade I opening seed difficulty buckets for crisp retroactive inference on pre-Sprint-7 saves. */
const RETROACTIVE_ARCADE_BOARD_BUCKETS: Readonly<Record<string, DifficultyBucket>> = {
  'cb-01-escapement': 'medium',
  'cb-02-pendulum': 'hard',
  'cb-03-chronometer': 'medium',
  'cb-04-tourbillon': 'hard',
  'gc-01-brass-ledger': 'medium',
  'gc-02-royal-mint': 'hard',
  'gc-03-horologist': 'medium',
  'gc-04-treasury': 'hard',
  'lg-01-cloister': 'medium',
  'lg-02-cathedral': 'hard',
  'lg-03-atrium': 'medium',
  'lg-04-observatory': 'hard',
  'cw24-01-comet-press': 'medium',
  'cw24-02-ridge-lodge': 'medium',
  'cw24-03-rhino-prose': 'medium',
  'cw24-04-latte-logic': 'hard',
  'cj-01-seconds': 'easy',
  'cj-02-unwind': 'medium',
  'cj-03-take-five': 'medium',
  'cj-04-high-note': 'hard',
};

const OVERALL_MILESTONE_THRESHOLDS: ReadonlyArray<{
  id: OverallMilestoneId;
  metric: OverallTrackingMetric;
  bronze: { id: string; threshold: number };
  silver: { id: string; threshold: number };
  gold: { id: string; threshold: number };
}> = [
  {
    id: 'total-puzzles-solved',
    metric: 'totalSolvedPuzzles',
    bronze: { id: 'ms-solved-bronze', threshold: 15 },
    silver: { id: 'ms-solved-silver', threshold: 60 },
    gold: { id: 'ms-solved-gold', threshold: 150 },
  },
  {
    id: 'genre-variety-explorer',
    metric: 'distinctGenresSolved',
    bronze: { id: 'ms-variety-bronze', threshold: 6 },
    silver: { id: 'ms-variety-silver', threshold: 18 },
    gold: { id: 'ms-variety-gold', threshold: 44 },
  },
  {
    id: 'difficulty-conqueror',
    metric: 'difficultyTierClears',
    bronze: { id: 'ms-diff-bronze', threshold: 5 },
    silver: { id: 'ms-diff-silver', threshold: 15 },
    gold: { id: 'ms-diff-gold', threshold: 15 },
  },
  {
    id: 'atelier-art-patron',
    metric: 'illustratedArtPlatesCompleted',
    bronze: { id: 'ms-art-bronze', threshold: 2 },
    silver: { id: 'ms-art-silver', threshold: 6 },
    gold: { id: 'ms-art-gold', threshold: 12 },
  },
  {
    id: 'vault-archivist',
    metric: 'backCoverVaultsUnsealed',
    bronze: { id: 'ms-vault-bronze', threshold: 1 },
    silver: { id: 'ms-vault-silver', threshold: 3 },
    gold: { id: 'ms-vault-gold', threshold: 5 },
  },
];

export function normalizeDifficultyBucket(difficulty?: string): DifficultyBucket {
  const rank = getDifficultyTierRank(difficulty);
  if (rank === 0) return 'easy';
  if (rank <= 2) return 'medium';
  return 'hard';
}

export function inferBoardDifficultyBucket(
  boardId?: string,
  fallbackDifficulty?: string,
): DifficultyBucket {
  if (boardId) {
    const known = RETROACTIVE_ARCADE_BOARD_BUCKETS[boardId];
    if (known) return known;
    const lower = boardId.toLowerCase();
    if (/(^|[-_])(breezy|easy)([-_]|$)/.test(lower)) return 'easy';
    if (/(^|[-_])(spicy|master|expert|grandmaster)([-_]|$)/.test(lower)) return 'hard';
    if (/(^|[-_])(medium|sharp)([-_]|$)/.test(lower)) return 'medium';
  }
  return normalizeDifficultyBucket(fallbackDifficulty);
}

function isFramedFreeColorData(
  kind: PuzzleKind,
  data: unknown,
  progressPercent?: number,
): boolean {
  if (kind !== 'coloring' && kind !== 'dot-to-dot') return false;
  if (typeof progressPercent === 'number' && progressPercent <= 0) return false;
  if (!data || typeof data !== 'object' || Array.isArray(data)) return false;
  const rec = data as Record<string, unknown>;
  const nestedCs =
    rec.coloringState && typeof rec.coloringState === 'object' && !Array.isArray(rec.coloringState)
      ? (rec.coloringState as Record<string, unknown>)
      : rec.coloring && typeof rec.coloring === 'object' && !Array.isArray(rec.coloring)
        ? (rec.coloring as Record<string, unknown>)
        : null;
  const hasArtwork =
    (typeof rec.artworkDataUrl === 'string' && rec.artworkDataUrl.startsWith('data:image/')) ||
    (typeof nestedCs?.artworkDataUrl === 'string' &&
      nestedCs.artworkDataUrl.startsWith('data:image/'));
  const isFramed =
    rec.freeFramed === true ||
    rec.framed === true ||
    nestedCs?.freeFramed === true ||
    nestedCs?.framed === true;
  return hasArtwork || isFramed;
}

function extractSavedBoardIds(
  rec: TrophyPageSaveLike<unknown> | null | undefined,
  puzzleId?: string,
): string[] {
  const out = new Set<string>();
  if (puzzleId) {
    for (const id of getSolvedBoardIdsForPuzzle(puzzleId)) {
      if (typeof id === 'string' && id.trim().length > 0) out.add(id.trim());
    }
  }
  if (!rec) return Array.from(out);
  if (Array.isArray(rec.everSolvedBoardIds)) {
    for (const id of rec.everSolvedBoardIds) {
      if (typeof id === 'string' && id.trim().length > 0) out.add(id.trim());
    }
  }
  if (rec.data && typeof rec.data === 'object' && !Array.isArray(rec.data)) {
    const obj = rec.data as Record<string, unknown>;
    for (const rawIds of [
      obj.solvedBoardIds,
      obj.completedBoardIds,
      obj.completedBoards,
      obj.solvedCases,
    ]) {
      if (Array.isArray(rawIds)) {
        for (const id of rawIds) {
          if (typeof id === 'string' && id.trim().length > 0) out.add(id.trim());
        }
      }
    }
  }
  return Array.from(out);
}

function createEmptyByKindStats(): Record<TrophyDisciplineKey, GenreProgressStats> {
  const map = {} as Record<TrophyDisciplineKey, GenreProgressStats>;
  for (const kind of ALL_44_TROPHY_DISCIPLINES) {
    map[kind] = {
      totalSolved: 0,
      easySolved: 0,
      mediumSolved: 0,
      hardSolved: 0,
      pristineSolved: 0,
      publishedPageCount: 0,
    };
  }
  return map;
}

/**
 * Purely extracts cumulative & per-genre statistics across all volumes, giving
 * 100% retroactive credit to existing pre-Sprint-7 `localStorage` saves.
 */
export function collectTrophyProgressStats(
  input: TrophyEvaluationInput,
): TrophyProgressStats {
  const byKind = createEmptyByKindStats();
  let totalSolvedPuzzles = 0;
  let illustratedArtPlatesCompleted = 0;
  const difficultyClears: SolvedDifficultyTally = { easy: 0, medium: 0, hard: 0 };
  const crackedVolumeIds = new Set<string>();

  for (const vol of input.volumes) {
    if (vol.vaultCracked) {
      crackedVolumeIds.add(vol.volumeId);
    }
    for (const page of vol.pages) {
      const discipline = resolveTrophyDisciplineForPage(page);
      const g = byKind[discipline];
      if (!g) continue;
      g.publishedPageCount += 1;

      const rec = vol.puzzles[page.puzzleId];
      const stamped = Boolean(rec?.solved || rec?.everSolved);
      const rawBoardIds = extractSavedBoardIds(rec, page.puzzleId);
      // On `maze-zip` pages, strictly keep only boards belonging to THIS page's mode (`maze` vs `zip`)
      // so solving Maze #1 can NEVER bleed into Zip (0/43) or vice versa!
      const uniqueBoardIds =
        discipline === 'maze' || discipline === 'zip'
          ? rawBoardIds.filter((bid) => resolveTrophyDisciplineForBoardId(discipline, bid) === discipline)
          : rawBoardIds;
      const pageSolvedCount = stamped
        ? Math.max(1, uniqueBoardIds.length)
        : uniqueBoardIds.length;
      if (pageSolvedCount <= 0) continue;

      totalSolvedPuzzles += pageSolvedCount;
      g.totalSolved += pageSolvedCount;

      if (ILLUSTRATED_ART_KINDS.has(page.kind)) {
        illustratedArtPlatesCompleted += 1;
        const isPristine =
          rec?.everPristineSolved === true ||
          (typeof rec?.hintsUsed === 'number' && rec.hintsUsed === 0) ||
          (page.kind === 'coloring' &&
            ((typeof rec?.progressPercent === 'number' && rec.progressPercent >= 100) ||
              isFramedFreeColorData(page.kind, rec?.data, rec?.progressPercent)));
        if (isPristine) {
          g.pristineSolved += 1;
        }
      }

      // Difficulty bucket extraction: prefer explicit Sprint 7 tally, merging any extra
      // bridge-recorded solves so Trophy Cabinet aligns 1-to-1 with Cover & Gallery!
      const tally = rec?.solvedDifficultyTally;
      const tallySum = tally
        ? Math.max(0, Math.floor(tally.easy)) +
          Math.max(0, Math.floor(tally.medium)) +
          Math.max(0, Math.floor(tally.hard))
        : 0;

      if (tally && tallySum > 0) {
        let e = Math.max(0, Math.floor(tally.easy));
        let m = Math.max(0, Math.floor(tally.medium));
        let h = Math.max(0, Math.floor(tally.hard));
        if (uniqueBoardIds.length > tallySum) {
          const recKnownIds = new Set(extractSavedBoardIds(rec));
          const extraIds = uniqueBoardIds.filter((bid) => !recKnownIds.has(bid));
          let remaining = uniqueBoardIds.length - tallySum;
          for (const bid of extraIds) {
            if (remaining <= 0) break;
            const bucket = inferBoardDifficultyBucket(bid, page.difficulty);
            if (bucket === 'easy') e += 1;
            else if (bucket === 'hard') h += 1;
            else m += 1;
            remaining -= 1;
          }
          if (remaining > 0) {
            const fallbackBucket = normalizeDifficultyBucket(page.difficulty);
            if (fallbackBucket === 'easy') e += remaining;
            else if (fallbackBucket === 'hard') h += remaining;
            else m += remaining;
          }
        }
        g.easySolved += e;
        g.mediumSolved += m;
        g.hardSolved += h;
        difficultyClears.easy += e;
        difficultyClears.medium += m;
        difficultyClears.hard += h;
      } else if (uniqueBoardIds.length > 0) {
        for (const bid of uniqueBoardIds) {
          const bucket = inferBoardDifficultyBucket(bid, page.difficulty);
          if (bucket === 'easy') {
            g.easySolved += 1;
            difficultyClears.easy += 1;
          } else if (bucket === 'hard') {
            g.hardSolved += 1;
            difficultyClears.hard += 1;
          } else {
            g.mediumSolved += 1;
            difficultyClears.medium += 1;
          }
        }
      } else {
        const bucket = normalizeDifficultyBucket(page.difficulty);
        if (bucket === 'easy') {
          g.easySolved += pageSolvedCount;
          difficultyClears.easy += pageSolvedCount;
        } else if (bucket === 'hard') {
          g.hardSolved += pageSolvedCount;
          difficultyClears.hard += pageSolvedCount;
        } else {
          g.mediumSolved += pageSolvedCount;
          difficultyClears.medium += pageSolvedCount;
        }
      }
    }
  }

  let distinctGenresSolved = 0;
  for (const kind of ALL_44_TROPHY_DISCIPLINES) {
    if (byKind[kind].totalSolved >= 1) distinctGenresSolved += 1;
  }

  return {
    totalSolvedPuzzles,
    distinctGenresSolved,
    difficultyClears,
    illustratedArtPlatesCompleted,
    backCoverVaultsUnsealed: crackedVolumeIds.size,
    byKind,
  };
}

function highestTierOf(bronze: boolean, silver: boolean, gold: boolean): TrophyTierOrNone {
  if (gold) return 'gold';
  if (silver) return 'silver';
  if (bronze) return 'bronze';
  return 'none';
}

function evaluateSingleGenre(
  kind: TrophyDisciplineKey,
  g: GenreProgressStats,
): EvaluatedGenreTrophy {
  const isArt = ILLUSTRATED_ART_KINDS.has(kind);
  let bronzeUnlocked: boolean;
  let silverUnlocked: boolean;
  let goldUnlocked: boolean;
  let bronzeTarget: number;
  let silverTarget: number;
  let goldTarget: number;

  if (isArt) {
    bronzeTarget = 1;
    silverTarget = g.publishedPageCount === 1 ? 1 : 2;
    goldTarget = g.publishedPageCount >= 1 && g.publishedPageCount < 3 ? g.publishedPageCount : 3;

    bronzeUnlocked = g.totalSolved >= 1;
    silverUnlocked =
      g.totalSolved >= 2 ||
      (g.publishedPageCount === 1 && g.totalSolved >= 1 && g.pristineSolved >= 1);
    goldUnlocked =
      g.totalSolved >= 3 ||
      (g.publishedPageCount >= 1 &&
        g.totalSolved >= g.publishedPageCount &&
        g.pristineSolved >= 1);
  } else {
    bronzeTarget = 1;
    silverTarget = 3;
    goldTarget = 8;

    // Strictly enforce BOTH minimum board count AND difficulty threshold matching plaque copy:
    //  - Bronze: >= 1 solve
    //  - Silver: >= 3 solves INCLUDING >= 1 Medium/Sharp (or Spicy/Master)
    //  - Gold:   >= 8 solves INCLUDING >= 1 Spicy/Master
    // A single Easy or Medium solve MUST NEVER prematurely award Silver or Gold!
    goldUnlocked = g.totalSolved >= 8 && g.hardSolved >= 1;
    silverUnlocked = goldUnlocked || (g.totalSolved >= 3 && g.mediumSolved + g.hardSolved >= 1);
    bronzeUnlocked = silverUnlocked || g.totalSolved >= 1;
  }

  // Enforce tier monotonicity (Gold implies Silver & Bronze; Silver implies Bronze)
  if (goldUnlocked) {
    silverUnlocked = true;
    bronzeUnlocked = true;
  } else if (silverUnlocked) {
    bronzeUnlocked = true;
  }

  return {
    kind,
    isIllustratedArtGenre: isArt,
    highestTier: highestTierOf(bronzeUnlocked, silverUnlocked, goldUnlocked),
    totalSolved: g.totalSolved,
    bronze: {
      tierId: `tr-${kind}-bronze`,
      tier: 'bronze',
      unlocked: bronzeUnlocked,
      progressCurrent: bronzeUnlocked ? bronzeTarget : Math.min(g.totalSolved, bronzeTarget),
      progressTarget: bronzeTarget,
    },
    silver: {
      tierId: `tr-${kind}-silver`,
      tier: 'silver',
      unlocked: silverUnlocked,
      progressCurrent: silverUnlocked ? silverTarget : Math.min(g.totalSolved, silverTarget),
      progressTarget: silverTarget,
    },
    gold: {
      tierId: `tr-${kind}-gold`,
      tier: 'gold',
      unlocked: goldUnlocked,
      progressCurrent: goldUnlocked ? goldTarget : Math.min(g.totalSolved, goldTarget),
      progressTarget: goldTarget,
    },
  };
}

/**
 * Full deterministic evaluation of all 5 overall milestones (`15` tiers) and
 * all 35 locked `PuzzleKind` genres (`105` tiers) = `120` medallions total.
 */
export function evaluateTrophyCabinet(
  input: TrophyEvaluationInput,
): TrophyEvaluationSnapshot {
  const stats = collectTrophyProgressStats(input);
  const unlockedIds = new Set<string>();
  let bronzeEarned = 0;
  let silverEarned = 0;
  let goldEarned = 0;

  const track = (t: EvaluatedTrophyTierState) => {
    if (!t.unlocked) return;
    unlockedIds.add(t.tierId);
    if (t.tier === 'bronze') bronzeEarned += 1;
    else if (t.tier === 'silver') silverEarned += 1;
    else goldEarned += 1;
  };

  const overall = {} as Record<OverallMilestoneId, EvaluatedOverallMilestone>;
  for (const def of OVERALL_MILESTONE_THRESHOLDS) {
    let bCur = 0;
    let sCur = 0;
    let gCur = 0;

    if (def.metric === 'totalSolvedPuzzles') {
      bCur = sCur = gCur = stats.totalSolvedPuzzles;
    } else if (def.metric === 'distinctGenresSolved') {
      bCur = sCur = gCur = stats.distinctGenresSolved;
    } else if (def.metric === 'difficultyTierClears') {
      bCur = stats.difficultyClears.easy;
      sCur = stats.difficultyClears.medium;
      gCur = stats.difficultyClears.hard;
    } else if (def.metric === 'illustratedArtPlatesCompleted') {
      bCur = sCur = gCur = stats.illustratedArtPlatesCompleted;
    } else {
      bCur = sCur = gCur = stats.backCoverVaultsUnsealed;
    }

    const bronze: EvaluatedTrophyTierState = {
      tierId: def.bronze.id,
      tier: 'bronze',
      unlocked: bCur >= def.bronze.threshold,
      progressCurrent: Math.min(bCur, def.bronze.threshold),
      progressTarget: def.bronze.threshold,
    };
    const silver: EvaluatedTrophyTierState = {
      tierId: def.silver.id,
      tier: 'silver',
      unlocked: sCur >= def.silver.threshold,
      progressCurrent: Math.min(sCur, def.silver.threshold),
      progressTarget: def.silver.threshold,
    };
    const gold: EvaluatedTrophyTierState = {
      tierId: def.gold.id,
      tier: 'gold',
      unlocked: gCur >= def.gold.threshold,
      progressCurrent: Math.min(gCur, def.gold.threshold),
      progressTarget: def.gold.threshold,
    };

    track(bronze);
    track(silver);
    track(gold);

    overall[def.id] = {
      id: def.id,
      metric: def.metric,
      highestTier: highestTierOf(bronze.unlocked, silver.unlocked, gold.unlocked),
      bronze,
      silver,
      gold,
    };
  }

  const genres = {} as Record<TrophyDisciplineKey, EvaluatedGenreTrophy>;
  for (const kind of ALL_44_TROPHY_DISCIPLINES) {
    const evalGenre = evaluateSingleGenre(kind, stats.byKind[kind]);
    track(evalGenre.bronze);
    track(evalGenre.silver);
    track(evalGenre.gold);
    genres[kind] = evalGenre;
  }

  return {
    __kind: 'trophy-snapshot',
    stats,
    overall,
    genres,
    unlockedIds,
    counts: {
      earned: unlockedIds.size,
      total: 147,
      bronzeEarned,
      silverEarned,
      goldEarned,
    },
  };
}

function isSnapshot(
  value: TrophyEvaluationSnapshot | TrophyEvaluationInput,
): value is TrophyEvaluationSnapshot {
  return (value as TrophyEvaluationSnapshot).__kind === 'trophy-snapshot';
}

const TIER_RANK_OR_NONE: Record<TrophyTierOrNone, number> = {
  none: 0,
  bronze: 1,
  silver: 2,
  gold: 3,
};

/**
 * Exact O(1) per-discipline highest-medal lookup for Puzzle Gallery cards!
 * Accepts standalone `'maze'`, `'zip'`, any of the 34 other locked `PuzzleKind`s,
 * or legacy `'maze-zip'` (max of `maze` & `zip`).
 */
export function getHighestTrophyTierForKind(
  kind: TrophyGenreLookupKey,
  progressOrSnapshot: TrophyEvaluationSnapshot | TrophyEvaluationInput,
): TrophyTierOrNone {
  const snap = isSnapshot(progressOrSnapshot)
    ? progressOrSnapshot
    : evaluateTrophyCabinet(progressOrSnapshot);
  if (kind === 'maze-zip') {
    const m = snap.genres.maze?.highestTier ?? 'none';
    const z = snap.genres.zip?.highestTier ?? 'none';
    return TIER_RANK_OR_NONE[m] >= TIER_RANK_OR_NONE[z] ? m : z;
  }
  return snap.genres[kind]?.highestTier ?? 'none';
}

const TIER_PRESTIGE_RANK: Record<TrophyTier, number> = {
  gold: 3,
  silver: 2,
  bronze: 1,
};

/**
 * Computes newly crossed Bronze/Silver/Gold tiers between `prev` and `next` snapshots
 * (excluding any `alreadyAcknowledgedIds`), sorted highest-prestige-first:
 *   gold > silver > bronze, then overall milestones before genre plaques.
 */
export function diffUnlockedTrophies(
  prev: TrophyEvaluationSnapshot,
  next: TrophyEvaluationSnapshot,
  alreadyAcknowledgedIds?: ReadonlySet<string>,
): UnlockedTrophyEvent[] {
  const events: UnlockedTrophyEvent[] = [];

  for (const def of OVERALL_MILESTONE_THRESHOLDS) {
    const evalMs = next.overall[def.id];
    for (const tier of ['gold', 'silver', 'bronze'] as const) {
      const state = evalMs[tier];
      if (
        state.unlocked &&
        !prev.unlockedIds.has(state.tierId) &&
        !alreadyAcknowledgedIds?.has(state.tierId)
      ) {
        events.push({
          tierId: state.tierId,
          scope: 'overall',
          familyId: def.id,
          tier,
          foleyCue: tier === 'gold' ? 'vault_unlock' : 'success_chime',
        });
      }
    }
  }

  for (const kind of ALL_44_TROPHY_DISCIPLINES) {
    const evalG = next.genres[kind];
    for (const tier of ['gold', 'silver', 'bronze'] as const) {
      const state = evalG[tier];
      if (
        state.unlocked &&
        !prev.unlockedIds.has(state.tierId) &&
        !alreadyAcknowledgedIds?.has(state.tierId)
      ) {
        events.push({
          tierId: state.tierId,
          scope: 'genre',
          familyId: kind,
          tier,
          foleyCue: tier === 'gold' ? 'vault_unlock' : 'success_chime',
        });
      }
    }
  }

  events.sort((a, b) => {
    const rankDiff = TIER_PRESTIGE_RANK[b.tier] - TIER_PRESTIGE_RANK[a.tier];
    if (rankDiff !== 0) return rankDiff;
    if (a.scope !== b.scope) return a.scope === 'overall' ? -1 : 1;
    return a.tierId.localeCompare(b.tierId);
  });

  return events;
}

/**
 * Pure idempotent updater for `PageSaveRecord` called by `BookShell` on `onSolved(payload)`.
 * Re-solving the exact same `boardId` NEVER double-increments `everSolvedBoardIds` or `solvedDifficultyTally`!
 */
export function recordSolveForTrophyLedger<
  TState,
  TRec extends TrophyPageSaveLike<TState> = TrophyPageSaveLike<TState>,
>(
  existing: TRec,
  payload: TrophySolvedPayloadLike,
  fallbackDifficulty?: string,
): TRec {
  const solveKey = (payload.boardId?.trim() || payload.puzzleId.trim() || 'primary');
  const prevBoardIds = extractSavedBoardIds(existing);
  const alreadyRecorded = prevBoardIds.includes(solveKey);

  const nextBoardIds = alreadyRecorded
    ? prevBoardIds
    : [...prevBoardIds, solveKey].slice(-MAX_STORED_SOLVED_BOARD_IDS);

  const prevTally: SolvedDifficultyTally = existing.solvedDifficultyTally
    ? { ...existing.solvedDifficultyTally }
    : { easy: 0, medium: 0, hard: 0 };

  // If upgrading from a legacy stamped record with no prior tally, backfill existing solved boards once
  if (
    !existing.solvedDifficultyTally &&
    prevBoardIds.length > 0 &&
    !alreadyRecorded
  ) {
    for (const oldBid of prevBoardIds) {
      const b = inferBoardDifficultyBucket(oldBid, fallbackDifficulty);
      prevTally[b] += 1;
    }
  }

  if (!alreadyRecorded) {
    const bucket = payload.difficulty
      ? normalizeDifficultyBucket(payload.difficulty)
      : inferBoardDifficultyBucket(solveKey, fallbackDifficulty);
    prevTally[bucket] += 1;
  }

  const isPristineNow =
    existing.everPristineSolved === true ||
    payload.hintsUsed === 0 ||
    (existing.kind === 'coloring' &&
      ((typeof existing.progressPercent === 'number' && existing.progressPercent >= 100) ||
        isFramedFreeColorData(existing.kind, existing.data, existing.progressPercent)));

  return {
    ...existing,
    everSolved: true,
    everSolvedBoardIds: nextBoardIds,
    solvedDifficultyTally: prevTally,
    ...(isPristineNow ? { everPristineSolved: true } : {}),
  };
}

/**
 * Builds the silent initial Sprint 7 retroactive baseline (`gm_trophy_meta_v1`) so
 * returning players with 68/68 solved pages NEVER get hit by 45 stacked boot toasts.
 */
export function buildInitialRetroactiveMeta(
  snapshot: TrophyEvaluationSnapshot,
  nowIso = new Date().toISOString(),
): PersistedTrophyMeta {
  return {
    schemaVersion: 1,
    acknowledgedTrophyIds: Array.from(snapshot.unlockedIds).sort(),
    retroactiveSyncedAtIso: nowIso,
  };
}

/**
 * Purely merges newly toasted trophy tier IDs into `PersistedTrophyMeta` (deduped).
 */
export function mergeAcknowledgedTrophyIds(
  meta: PersistedTrophyMeta | null | undefined,
  newIds: readonly string[],
): PersistedTrophyMeta {
  const merged = new Set<string>(meta?.acknowledgedTrophyIds ?? []);
  for (const id of newIds) {
    if (id) merged.add(id);
  }
  return {
    schemaVersion: 1,
    acknowledgedTrophyIds: Array.from(merged).sort(),
    ...(meta?.retroactiveSyncedAtIso
      ? { retroactiveSyncedAtIso: meta.retroactiveSyncedAtIso }
      : {}),
  };
}
