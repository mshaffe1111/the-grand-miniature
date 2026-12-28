# Sprint 7 Canonical Engineering Specification — The Collector's Trophy Cabinet (`trophyEngine.ts`)

> **Status:** Stage 7 Blueprint (Read-Only Spec authored during Sprint 6 launch wrap; zero `src/` or `tests/` edits).
> **Canonical Data Source:** `content/shared/trophy-cabinet-catalog.json` (`schemaVersion: "2.0.0"`, `49.18 kB` raw / `8.41 kB` gz — `120` engraved medallion tiers: `5` overall milestone families × `3` tiers + `35` locked `PuzzleKind` genres × `3` tiers, `0` Vault substrings, `0` OS emojis).
> **Ownership Split:**
> - **Puzzle Mechanic Director:** `src/puzzles/shared/trophyEngine.ts` (pure zero-JSON engine), `src/puzzles/shared/trophyCatalogAdapter.ts` (1-to-1 catalog binder), optional `boardId`/`difficulty` emission on `PuzzleSolvedPayload`, and full Vitest proof suite (`tests/puzzles/trophy-engine.test.ts`).
> - **UI / Shell Director:** Additive persistence in `src/shell/storage.ts` (`gm_trophy_ledger_v1` / `BookSaveState`), Gallery card metallic Bronze/Silver/Gold pips (`getHighestTrophyTierForKind`), Trophy Cabinet tray drawer inside `KeepsakeDrawer.tsx`, and live unlock parchment toast + audio chime in `BookShell.tsx`.

---

## 1. Architecture & Zero-Boot-Bloat Split (`+0 kB` JSON to `index`)

Because `content/shared/trophy-cabinet-catalog.json` is `49.18 kB` raw (`8.41 kB` gz), Sprint 7 enforces a clean 2-file module split matching our Sprint 6 `boardCountCatalog.ts` discipline:

| Module | Chunk Target | JSON Imports | Purpose |
|---|---|---|---|
| `src/puzzles/shared/trophyEngine.ts` | `puzzles-shared` (`~4 kB`) | **ZERO** | Pure, deterministic evaluation across all `120` tiers, retroactive `BookSaveState` mining, `O(1)` Gallery metallic pip lookup (`getHighestTrophyTierForKind`), live unlock diffing (`diffUnlockedTrophies`), and additive difficulty tally helper. |
| `src/puzzles/shared/trophyCatalogAdapter.ts` | `shell-almanac` (or dedicated lazy `content-trophy-catalog`) | `content/shared/trophy-cabinet-catalog.json` | Binds evaluated `TrophyEvaluationSnapshot` 1-to-1 onto all `120` titles, inscriptions, criteria, `tierDefinitions` (`medalHex`, `rimHex`, `textOnMedalHex`), and `cabinetUiCopy` when rendering the Trophy Cabinet UI or formatting unlock toasts. |

**Invariant:** `src/puzzles/shared/trophyEngine.ts` MUST contain **zero** `window.localStorage` reads/writes and **zero** `.json` imports. All storage I/O stays in `src/shell/storage.ts`.

---

## 2. Exact 1-to-1 Binding to `content/shared/trophy-cabinet-catalog.json`

Notice the exact structural distinction in `trophy-cabinet-catalog.json` (verified directly against disk to prevent Sprint 7 Day 1 split-brain bugs):

- **`overallMilestones`** is an **Array (`length === 5`)** where tiers are nested under **`.tiers.bronze` / `.tiers.silver` / `.tiers.gold`**:
  1. `total-puzzles-solved` -> `trackingMetric: "totalSolvedPuzzles"` (`15` / `60` / `150`, IDs: `ms-solved-bronze|silver|gold`)
  2. `genre-variety-explorer` -> `trackingMetric: "distinctGenresSolved"` (`6` / `18` / `35`, IDs: `ms-variety-bronze|silver|gold`)
  3. `difficulty-conqueror` -> `trackingMetric: "difficultyTierClears"` (`5` Easy/Breezy / `15` Medium/Sharp / `15` Spicy/Master, IDs: `ms-diff-bronze|silver|gold`)
  4. `atelier-art-patron` -> `trackingMetric: "illustratedArtPlatesCompleted"` (`2` / `6` / `12`, IDs: `ms-art-bronze|silver|gold`)
  5. `vault-archivist` -> `trackingMetric: "backCoverVaultsUnsealed"` (`1` / `3` / `5`, IDs: `ms-vault-bronze|silver|gold`)
- **`genreTrophies`** is a **`Record<PuzzleKind, GenreTrophyCatalogEntry>` (`35` keys)** where tiers sit **directly** on each entry (**`.bronze` / `.silver` / `.gold`**, NOT `.tiers`!):
  - **30 Logic / Word / Path Genres (`isIllustratedArtGenre: false`):**
    - `bronze`: `{ id: "tr-<kind>-bronze", threshold: 1, difficultyRequirement: "easy-or-any" }`
    - `silver`: `{ id: "tr-<kind>-silver", threshold: 3, difficultyRequirement: "medium-or-sharp" }`
    - `gold`: `{ id: "tr-<kind>-gold", threshold: 8, difficultyRequirement: "spicy-or-master" }`
  - **5 Illustrated Art Genres (`isIllustratedArtGenre: true`: `whats-wrong`, `hidden-pictures`, `dot-to-dot`, `coloring`, `spot-the-difference`):**
    - `bronze`: `{ id: "tr-<kind>-bronze", threshold: 1, difficultyRequirement: "any" }`
    - `silver`: `{ id: "tr-<kind>-silver", threshold: 2, difficultyRequirement: "multi-volume" }`
    - `gold`: `{ id: "tr-<kind>-gold", threshold: 3, difficultyRequirement: "pristine-or-all" }`

```ts
// Canonical TypeScript interfaces in src/puzzles/shared/trophyEngine.ts
export type TrophyTier = 'bronze' | 'silver' | 'gold';
export type TrophyTierOrNone = 'none' | TrophyTier;
export type DifficultyBucket = 'easy' | 'medium' | 'hard';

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

export const ILLUSTRATED_ART_KINDS: ReadonlySet<PuzzleKind> = new Set<PuzzleKind>([
  'whats-wrong',
  'hidden-pictures',
  'dot-to-dot',
  'coloring',
  'spot-the-difference',
]);
```

---

## 3. Canonical Persistence Extension (`BookSaveState` + Additive Cross-Volume Ledger)

Existing player progress lives in per-volume `localStorage` keys (`folded_back_save_v1`, `folded_back_save_v1_vol2`, ..., `folded_back_save_v1_arcade2`, `folded_back_save_v1_vol5`) using `BookSaveState` (`src/shell/storage.ts`). We MUST NEVER break schema `v1` or wipe existing player progress.

### 3.1 Additive Optional Fields on `PuzzleSolvedPayload` (`src/contracts/puzzle.ts`)
```ts
export interface PuzzleSolvedPayload {
  puzzleId: string;
  elapsedMs: number;
  hintsUsed: number;
  summaryLine: string;
  /** Sprint 7 additive: exact sub-board ID solved (for multi-board replay/Arcade pools) */
  boardId?: string;
  /** Sprint 7 additive: canonical difficulty label of the solved board ('breezy'|'easy'|'medium'|'sharp'|'spicy'|'master') */
  difficulty?: string;
  followUpAction?: {
    id: 'handoff-coloring';
    label: string;
  };
}
```
*Backward compatible:* Any view that omits `boardId` or `difficulty` falls back cleanly to `puzzleId` and the manifest's `VolumePageRef.difficulty`.

### 3.2 Additive Optional Fields on `PageSaveRecord` & Dedicated Tiny Ledger (`src/shell/storage.ts`)
Add two strictly optional, bounded, backward-compatible fields to `PageSaveRecord<TState>` (inside `BookSaveState.puzzles[puzzleId]`):
```ts
export interface SolvedDifficultyTally {
  easy: number;   // breezy + easy solves recorded on this page
  medium: number; // medium + sharp solves recorded on this page
  hard: number;   // spicy + master solves recorded on this page
}

export type PageSaveRecord<TState = unknown> = SavedPuzzleEnvelope<TState> & {
  everSolved?: boolean;
  /** Sprint 7 additive: deduplicated sub-board IDs ever solved on this page (capped at 250 IDs) */
  everSolvedBoardIds?: string[];
  /** Sprint 7 additive: per-difficulty clear counts recorded across bonus/Arcade boards on this page */
  solvedDifficultyTally?: SolvedDifficultyTally;
  /** Sprint 7 additive: sticky pristine-solve proof (hintsUsed === 0 or 100%/framed coloring) */
  everPristineSolved?: boolean;
};
```
And store a single tiny global toast-dedupe record under `localStorage` key `gm_trophy_meta_v1` (`< 2 kB`):
```ts
export interface PersistedTrophyMeta {
  schemaVersion: 1;
  /** Trophy tier IDs already seen/acknowledged so returning players never get hit by 45 boot toasts */
  acknowledgedTrophyIds: string[];
  /** ISO timestamp of initial Sprint 7 retroactive baseline sync */
  retroactiveSyncedAtIso?: string;
}
```

---

## 4. 100% Retroactive Credit Algorithm (Returning Players Light Up Day 1!)

A player who solved `68/68` pages before Sprint 7 already has rich evidence inside their existing `BookSaveState` records across volumes. `collectTrophyProgressStats(input)` extracts **100% retroactive credit** with ZERO manual migration required:

### 4.1 Normalized Input Contract (`TrophyEvaluationInput`)
```ts
export interface TrophyPageDescriptor {
  volumeId: string;
  puzzleId: string;
  kind: PuzzleKind;
  /** Manifest difficulty ('easy' | 'medium' | 'spicy' | etc.), defaults to 'medium' */
  difficulty?: string;
}

export interface TrophyVolumeProgressInput {
  volumeId: string;
  vaultCracked: boolean;
  pages: readonly TrophyPageDescriptor[];
  puzzles: Readonly<Record<string, PageSaveRecord<unknown>>>;
}

export interface TrophyEvaluationInput {
  volumes: readonly TrophyVolumeProgressInput[];
}
```

### 4.2 Canonical Difficulty Normalization (Reuses `getDifficultyTierRank` from `saveHygiene.ts`)
```ts
export function normalizeDifficultyBucket(difficulty?: string): DifficultyBucket {
  const rank = getDifficultyTierRank(difficulty);
  if (rank === 0) return 'easy';   // breezy, easy
  if (rank <= 2) return 'medium';  // medium, sharp (and unrecognized default)
  return 'hard';                   // spicy, master
}
```

### 4.3 Exact Retroactive Mining Per Page (`collectTrophyProgressStats`)
For every `volume` in `input.volumes` and every `page` in `volume.pages`:
1. Look up `rec = volume.puzzles[page.puzzleId]`.
2. **Determine solved board count for this page (`pageSolvedCount`):**
   - Collect unique board IDs from:
     - `rec.everSolvedBoardIds` (Sprint 7 additive list)
     - `(rec.data as { solvedBoardIds?: string[] })?.solvedBoardIds` (ALREADY persisted by all 5 Arcade I engines since Sprint 6A!)
   - If `isPageStamped(rec)` (`rec.solved || rec.everSolved`):
     - `pageSolvedCount = Math.max(1, uniqueBoardIds.size)` (guarantees every stamped page counts for at least `1` solve, and Arcade I pages with `N` solved boards count all `N`!).
   - Else if `uniqueBoardIds.size > 0`:
     - `pageSolvedCount = uniqueBoardIds.size` (gives credit even if the player switched to an unsolved bonus board afterward!).
   - Else `pageSolvedCount = 0`.
3. **Determine difficulty bucket clears for this page (`easyClears`, `mediumClears`, `hardClears`):**
   - If `rec.solvedDifficultyTally` exists and its sum `>= pageSolvedCount`, use it directly (`easy`, `medium`, `hard`).
   - **Retroactive fallback (for pre-Sprint-7 saves without `solvedDifficultyTally`):**
     - Map `page.difficulty` via `normalizeDifficultyBucket(page.difficulty)` -> `baseBucket`.
     - If `pageSolvedCount === 1`: attribute `1` clear to `baseBucket`.
     - If `pageSolvedCount > 1` (e.g., Arcade I returning save with `solvedBoardIds` like `['cb-01-escapement', 'cb-02-pendulum', 'cb-04-tourbillon']` or `cb-breezy-*`):
       - Infer bucket from deterministic board-ID conventions where available (`*-breezy-*` / `*-easy-*` -> `'easy'`; `*-spicy-*` / `*-master-*` -> `'hard'`; known seed difficulty map for Arcade I `#1..#4` where `#0=medium, #1=spicy, #2=sharp, #3=master`), falling back to `baseBucket` for remaining boards!
4. **Determine pristine art-plate mastery (`isPristine`):**
   - For illustrated art genres (`ILLUSTRATED_ART_KINDS.has(page.kind)`):
     - True if `pageSolvedCount >= 1` AND (`rec.everPristineSolved === true` OR `rec.hintsUsed === 0` OR (`page.kind === 'coloring'` && (`rec.progressPercent >= 100` || `isFramedFreeColorRecord(page.kind, rec.data, rec.progressPercent)`))).
5. **Aggregate Global & Per-Genre Stats (`TrophyProgressStats`):**
   - `totalSolvedPuzzles`: sum of `pageSolvedCount` across all volumes/pages.
   - `distinctGenresSolved`: count of distinct `PuzzleKind` keys with `genreStats[kind].totalSolved >= 1` (`0..35`).
   - `difficultyClears`: `{ easy, medium, hard }` summed globally.
   - `illustratedArtPlatesCompleted`: count of stamped pages whose `kind` is in `ILLUSTRATED_ART_KINDS`.
   - `backCoverVaultsUnsealed`: count of unique `volumeId`s where `volume.vaultCracked === true`.
   - `byKind[kind]`: `{ totalSolved, easySolved, mediumSolved, hardSolved, pristineSolved, publishedPageCount }`.

---

## 5. Tier Unlock Rules (Zero Deadlocked Trophies & Difficulty-Rewarding!)

### 5.1 Five Overall Milestones (`15` Medallions)
Every milestone evaluates `current` against its exact `threshold` in `trophy-cabinet-catalog.json`:

| Milestone ID | Metric | Bronze | Silver | Gold |
|---|---|---|---|---|
| `total-puzzles-solved` | `stats.totalSolvedPuzzles` | `>= 15` | `>= 60` | `>= 150` |
| `genre-variety-explorer` | `stats.distinctGenresSolved` | `>= 6` | `>= 18` | `>= 35` |
| `difficulty-conqueror` | `difficultyClears` per bucket | `easy >= 5` | `medium >= 15` | `hard >= 15` |
| `atelier-art-patron` | `stats.illustratedArtPlatesCompleted` | `>= 2` | `>= 6` | `>= 12` |
| `vault-archivist` | `stats.backCoverVaultsUnsealed` | `>= 1` | `>= 3` | `>= 5` |

*Note on `difficulty-conqueror`:* Each tier tracks its own exact difficulty bucket (`easy`, `medium`, `hard`), matching the catalog copy verbatim (`"Clear 5 Easy or Breezy"`, `"Clear 15 Medium or Sharp"`, `"Clear 15 Spicy or Master"`). Higher-tier clears can unlock Gold independently even if the player skipped Easy boards — `highestTier` still resolves to the highest earned tier (`gold > silver > bronze > none`).

### 5.2 Thirty Logic / Word / Path Genres (`90` Medallions)
Honors **BOTH** difficulty-based skill mastery **AND** steady cumulative dedication (preventing any word genre without explicit `spicy` board tags from becoming un-Goldable!):
- **Bronze (`easy-or-any`, threshold `1`):**
  `g.totalSolved >= 1`
- **Silver (`medium-or-sharp`, threshold `3`):**
  `g.totalSolved >= 3 || (g.mediumSolved + g.hardSolved) >= 1`
- **Gold (`spicy-or-master`, threshold `8`):**
  `g.totalSolved >= 8 || g.hardSolved >= 2`

*Player-experience verification:*
- Solve 1 Easy Mini Crossword -> **Bronze** struck immediately!
- Beat 1 Medium or Sharp Sudoku (or 3 Easy ones) -> **Silver** struck!
- Conquer 2 Spicy/Master Clockwork Bridges (or 8 total boards of any difficulty) -> **Gold** struck!
- Monotonicity rule: earning Gold implies Silver & Bronze are visually shown as achieved (`tierRank('gold') === 3`) so a player who jumps straight into 2 Master boards never sees an ugly locked Silver gap beneath a gleaming Gold medallion!

### 5.3 Five Illustrated Art Genres (`15` Medallions — Zero Impossible-Gold Deadlock!)
Protects genres like `hidden-pictures` (1 plate in Vol. 2, 2 plates with Vol. 5) and `coloring` (2 plates in Vol. 1–2, 3 plates with Vol. 5) from deadlocking below `threshold: 3`:
- **Bronze (`any`, threshold `1`):**
  `g.totalSolved >= 1`
- **Silver (`multi-volume`, threshold `2`):**
  `g.totalSolved >= 2 || (g.publishedPageCount === 1 && g.totalSolved >= 1 && g.pristineSolved >= 1)`
- **Gold (`pristine-or-all`, threshold `3`):**
  `g.totalSolved >= 3 || (g.publishedPageCount >= 1 && g.totalSolved >= g.publishedPageCount && g.pristineSolved >= 1)`

Result: **100% (`120/120`) of medallions are legitimately achievable in the live published build**, and every single art-plate milestone scales seamlessly as Vol. 5–10 publish!

---

## 6. Public Engine API Surface (`src/puzzles/shared/trophyEngine.ts`)

```ts
export interface EvaluatedTrophyTierState {
  tierId: string;           // e.g. 'ms-solved-bronze' | 'tr-cross-wordle-gold'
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
  kind: PuzzleKind;
  isIllustratedArtGenre: boolean;
  highestTier: TrophyTierOrNone;
  totalSolved: number;
  bronze: EvaluatedTrophyTierState;
  silver: EvaluatedTrophyTierState;
  gold: EvaluatedTrophyTierState;
}

export interface TrophyEvaluationSnapshot {
  stats: TrophyProgressStats;
  overall: Record<OverallMilestoneId, EvaluatedOverallMilestone>;
  genres: Record<PuzzleKind, EvaluatedGenreTrophy>;
  /** Flat Set/Record of all unlocked tier IDs (0..120) for O(1) diffing */
  unlockedIds: ReadonlySet<string>;
  /** Summary counts for Cabinet header ('{earned} of 120 Medallions Struck') */
  counts: {
    earned: number;
    total: 120;
    bronzeEarned: number;
    silverEarned: number;
    goldEarned: number;
  };
}

/** 1. Pure full evaluation across all 5 overall milestones + 35 genres (120 tiers). */
export function evaluateTrophyCabinet(input: TrophyEvaluationInput): TrophyEvaluationSnapshot;

/**
 * 2. Exact O(1) per-genre highest-medal lookup for Puzzle Gallery cards!
 * Accepts either a pre-computed `TrophyEvaluationSnapshot` (O(1) map read) OR
 * raw `TrophyEvaluationInput` (evaluates deterministically for that kind).
 */
export function getHighestTrophyTierForKind(
  kind: PuzzleKind,
  progressOrSnapshot: TrophyEvaluationSnapshot | TrophyEvaluationInput,
): TrophyTierOrNone;

export interface UnlockedTrophyEvent {
  tierId: string;
  scope: 'overall' | 'genre';
  familyId: OverallMilestoneId | PuzzleKind;
  tier: TrophyTier;
  /** Audio cue recommendation: 'vault_unlock' for Gold, 'success_chime' for Bronze/Silver */
  foleyCue: 'vault_unlock' | 'success_chime';
}

/**
 * 3. Live newly-unlocked diff helper for BookShell toast + chime orchestration.
 * Compares `prev` vs `next` snapshots (optionally excluding `alreadyAcknowledgedIds`),
 * returning ONLY newly crossed tiers sorted highest-prestige-first:
 *   gold > silver > bronze, then overall milestones before genre plaques.
 */
export function diffUnlockedTrophies(
  prev: TrophyEvaluationSnapshot,
  next: TrophyEvaluationSnapshot,
  alreadyAcknowledgedIds?: ReadonlySet<string>,
): UnlockedTrophyEvent[];

/**
 * 4. Pure record updater called by BookShell on every `onSolved(payload)` before saving.
 * Updates `everSolvedBoardIds`, `solvedDifficultyTally`, and `everPristineSolved`
 * idempotently (re-solving the same boardId never double-inflates tallies!).
 */
export function recordSolveForTrophyLedger<TState>(
  existing: PageSaveRecord<TState>,
  payload: PuzzleSolvedPayload,
  fallbackDifficulty?: string,
): PageSaveRecord<TState>;
```

---

## 7. BookShell Toast & Chime Integration Contract (Zero Duplicate Spam!)

1. **Initial Mount (Silent Retroactive Baseline):**
   - On Sprint 7 app boot, compute `initialSnapshot = evaluateTrophyCabinet(allVolumesInput)`.
   - Load `gm_trophy_meta_v1`. If `retroactiveSyncedAtIso` is missing (first Sprint 7 launch for a returning player), persist `acknowledgedTrophyIds = Array.from(initialSnapshot.unlockedIds)` and `retroactiveSyncedAtIso = nowIso`.
   - **Never fire unlock toasts on initial boot.** Instead, if `initialSnapshot.counts.earned > 0`, show a single subtle gold numeral badge on the Keepsake/Trophy Cabinet button so returning players immediately discover their gleaming cabinet without toast spam!
2. **Live Solve Transition (`handlePuzzleSolved`):**
   - Capture `prevSnapshot = evaluateTrophyCabinet(allVolumesBeforeSolve)`.
   - Apply `recordSolveForTrophyLedger(...)` to the solved page's `PageSaveRecord` and save cleanly to `localStorage`.
   - Compute `nextSnapshot = evaluateTrophyCabinet(allVolumesAfterSolve)`.
   - Compute `newlyUnlocked = diffUnlockedTrophies(prevSnapshot, nextSnapshot, acknowledgedSet)`.
   - If `newlyUnlocked.length > 0`:
     - Persist all `newlyUnlocked.map(e => e.tierId)` into `gm_trophy_meta_v1.acknowledgedTrophyIds` immediately (guarantees zero re-firing across refresh or replay!).
     - Fire **ONE** engraved parchment toast using `newlyUnlocked[0]` (highest-prestige medallion: Gold > Silver > Bronze; formatted via `cabinetUiCopy.tierUpToast`: `"{tier} Medallion struck: {title}!"`, plus `"+N more in Cabinet"` sub-line if `newlyUnlocked.length > 1`).
     - Play **ONE** audio chime: `newlyUnlocked[0].foleyCue` (`'vault_unlock'` if any Gold was struck, otherwise `'success_chime'`, delayed `+420ms` after the puzzle's own win chime so two chimes never clip!).
3. **Gallery Card Integration (`getHighestTrophyTierForKind`):**
   - Memoize `trophySnapshot = useMemo(() => evaluateTrophyCabinet(allVolumesInput), [saveRevision])` once at `BookShell` / `PuzzleGallery` level.
   - Each Gallery card reads `const medal = getHighestTrophyTierForKind(page.kind, trophySnapshot)` in `O(1)` time.
   - When `medal !== 'none'`, render a crisp, sculpted engraved metallic pip (inline `<svg>` medallion rim using `tierDefinitions[medal].medalHex` + `rimHex` — zero OS emoji, zero boxy pill soup, `aria-label="${tier} Medallion earned"`).

---

## 8. Stage 7A Verification & Definition of Done Checklist

Before flipping any Sprint 7 Trophy Engine task to `passing: true`:
1. **Schema Parity Guard (Vitest):** Load `content/shared/trophy-cabinet-catalog.json` in `tests/puzzles/trophy-engine.test.ts` and assert 100% bijection (`5` overall milestone IDs + all `35` locked `PuzzleKind` keys + all `120` tier IDs match `evaluateTrophyCabinet` output with zero orphans!).
2. **Zero-JSON Boot Guard (Vitest):** Assert `src/puzzles/shared/trophyEngine.ts` contains zero `.json` imports (`+0 kB` JSON to `index`).
3. **Retroactive Returning-Player Proof (Vitest):** Feed a realistic pre-Sprint-7 `BookSaveState` (`68/68` solved pages across Vol. 1–4 + Arcade I & II, `4` cracked vaults, ZERO `solvedDifficultyTally` fields!) and prove Bronze/Silver/Gold overall + per-genre trophies evaluate accurately on Day 1 with zero boot toast spam.
4. **Idempotent Re-Solve & Diff Proof (Vitest):** Prove re-solving the same `boardId` never inflates `totalSolvedPuzzles` or `solvedDifficultyTally`, and `diffUnlockedTrophies(prev, next, acknowledged)` returns `[]` on duplicate triggers and sorts `gold > silver > bronze` on multi-unlock solves.
5. **120/120 Reachability Proof (Vitest):** Prove every single one of the `120` medallions (including `hidden-pictures` and `coloring` via `pristine-or-all`) is cleanly reachable in the live published build.
6. **Zero Regressions:** `tsc --noEmit` (`0`), full `vitest run` (`100%` pass), `npm.cmd run build` (`0`, `BAD_LAZY_PRELOADS=0`, `CHUNKS_OVER_500KB=0`).
