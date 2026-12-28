# Sprint 5 Arcade Vol. 2 Wave 6 & Issue No. 04 Replay Plan (`116 -> 192` Arcade 2 Boards + Vol. 4 Hardening)

**Author:** Puzzle Mechanic Director (Blue Team)  
**Target Release:** Sprint 5 (Post-Sprint 4 Gold Master Flip & Wave 5)  
**Roster Lock:** Permanently locked at **35 puzzle engines** (Games `#27–#35` remain the complete Brass Arcade Vol. 2 roster).  
**Scope:**
1. Lazy dynamic `import()` expansion for **Games `#27–#35` (*Brass Arcade Vol. 2*)** consuming incoming `content/arcade/mega-puzzle-pack10.json` (`+76` boards -> scaling Arcade Vol. 2 from **`116 -> 192` unique boards**) via a single dedicated async chunk **`content-mega-arcade2`** (`+0 kB` initial boot!).
2. Deep-index safe hydration & `useStaleSolvedSelfHeal` pause architecture verified across all 9 Sprint 4 views.
3. Full **Issue No. 04 (*The Midnight Express Dining Car*)** live replay bank wiring & sight-pun fixes (`content/vol4/vol4-replay-bank.json` -> `src/puzzles/shared/vol4ReplayBank.ts`), strictly guarded by `vaultWordGuard.ts` so **`RAILS`** (and all 9 other anthology vault codes) never leak into Wordle secret targets.

---

## 1. Read-Only Audit of All 9 Arcade Vol. 2 Engines & Views (Baseline Verified)

All 9 Sprint 4 games (`#27–#35`) were audited read-only on disk during the Sprint 4 freeze:

| # | Game / Module | Seed Pool Export | Sprint 4 Boards | `primary.boards` Dedup Guard | `useStaleSolvedSelfHeal` | Deep-Index Clamp Risk (Wave 6) |
| :-: | :--- | :--- | :---: | :---: | :---: | :--- |
| 27 | `brass-filigree` | `getBrassFiligreeSeedPool` | `12` | Fixed (`[S4-A2-DUPLICATE-BOARD1]`) | Wired (`L85`) | `L53-55` clamps `savedState.replayIndex` to `seedPool.length - 1` |
| 28 | `golden-thread` | `getGoldenThreadSeedPool` | `20` | Fixed (`[S4-A2-DUPLICATE-BOARD1]`) | Wired | `L53-55` clamps `savedState.replayIndex` |
| 29 | `brass-kakuro` | `getBrassKakuroSeedPool` | `12` | Fixed (`[S4-A2-DUPLICATE-BOARD1]`) | Wired | `L48-50` clamps `savedState.replayIndex` |
| 30 | `lantern-tents` | `getLanternTentsSeedPool` | `12` | Fixed (`[S4-A2-DUPLICATE-BOARD1]`) | Wired | `L135-137` clamps `savedState.replayIndex` |
| 31 | `clockwork-skyscrapers` | `getClockworkSkyscrapersSeedPool` | `12` | Fixed (`[S4-A2-DUPLICATE-BOARD1]`) | Wired | `L51-53` clamps `savedState.replayIndex` |
| 32 | `starlight-battle` | `getStarlightBattleSeedPool` | `12` | Native | Wired | `L166-168` clamps `savedState.replayIndex` |
| 33 | `clockwork-tectonic` | `getClockworkTectonicSeedPool` | `12` | Native | Wired | `L101-103` clamps `savedState.replayIndex` |
| 34 | `brass-hitori` | `getBrassHitoriSeedPool` | `12` | Native | Wired | `L46-48` clamps `savedState.replayIndex` |
| 35 | `brass-nurikabe` | `getBrassNurikabeSeedPool` | `12` | Native | Wired | `L107-109` clamps `savedState.replayIndex` |
| | **Total Baseline** | | **`116`** | **9/9 Verified (`116` unique)** | **9/9 Wired** | **All 9 share identical pattern -> 1 shared hook fixes all 9!** |

---

## 2. Wave 6 Lazy Chunk Architecture (`content-mega-arcade2`, `+0 kB` Initial Boot)

### A. Explicit `vite.config.ts` `manualChunks` Rule (Before Catch-All `/content/`)
Place directly alongside the Wave 5 rules in `vite.config.ts` strictly **before** `if (id.includes('/content/')) return 'content-arcade';`:

```ts
if (
  id.includes('/content/arcade/mega-puzzle-pack10.json') ||
  id.includes('/src/puzzles/content/wave6Arcade2Adapter')
) {
  return 'content-mega-arcade2';
}
```

### B. Projected Chunk Impact (`+76` Boards -> `192` Total Arcade 2 Boards)
| Chunk | Strategy | Projected Raw Size | Delta vs Sprint 4 |
| :--- | :--- | ---: | ---: |
| `index` | Initial | `<= 460 kB` | **`+0 kB`** |
| `content-arcade` | Initial | `319.06 kB` | **`+0 kB`** |
| `puzzles-sprint4-a` / `b` | Lazy per-game | `176 kB` / `112 kB` (`+0.5 kB` hook import) | **`< +1 kB`** |
| `content-mega-arcade2` | **Lazy `import()`** | **`~95–135 kB`** (`~25–35 kB` gzip) | Strictly `< 200 kB` (`<< 350 kB` ceiling!) |

### C. Canonical `mega-puzzle-pack10.json` Schema Contract (Zero Split-Brain Drift)
Before Content Director generates `content/arcade/mega-puzzle-pack10.json` (`+76` boards -> `192` total across Games `#27–#35`), lock these exact array keys & mandatory fields so `src/puzzles/content/wave6Arcade2Adapter.ts` compiles cleanly on drop-in:

| JSON Array Key | Game | Expected Type | Required Board Fields & Math Invariants |
| :--- | :--- | :--- | :--- |
| `brassFiligreeBoards` | #27 Brass Filigree | `BrassFiligreeBoard[]` | `id`, `difficulty`, `title`, `subtitle`, `rows`, `cols`, `clues`, `solutionH`, `solutionV`, `revealToast` — single closed non-branching loop matching all clues |
| `goldenThreadBoards` | #28 Golden Thread | `GoldenThreadBoard[]` | `id`, `difficulty`, `title`, `themeClue`, `rows: 6`, `cols: 8`, `grid`, `spangram`, `themeWords`, `revealToast` — exact 48-tile disjoint partition, `xings === 0`, edge-to-edge spangram |
| `brassKakuroBoards` | #29 Brass Kakuro | `BrassKakuroBoard[]` | `id`, `difficulty`, `title`, `subtitle`, `rows`, `cols`, `cells`, `revealToast` — unique valid digit sum runs (1–9, no repeats per run) |
| `lanternTentsBoards` | #30 Lantern Tents | `LanternTentsBoard[]` | `id`, `difficulty`, `title`, `subtitle`, `rows`, `cols`, `rowClues`, `colClues`, `trees`, `solutionTents`, `revealToast` — 1:1 orthogonal tree-tent pairing, zero diagonal/orthogonal tent adjacency |
| `clockworkSkyscrapersBoards` | #31 Skyscrapers | `ClockworkSkyscrapersBoard[]` | `id`, `difficulty`, `title`, `subtitle`, `size`, `top`, `bottom`, `left`, `right`, `solution`, `revealToast` — valid Latin square with exact visibility counts |
| `starlightBattleBoards` | #32 Starlight Battle | `StarlightBattleBoard[]` | `id`, `difficulty`, `title`, `subtitle`, `size`, `starsPerUnit`, `regions`, `solutionStars`, `revealToast` — `min(region_size) >= 2`, exact `starsPerUnit` per row/col/region, no 8-way star touching |
| `clockworkTectonicBoards` | #33 Tectonic | `ClockworkTectonicBoard[]` | `id`, `difficulty`, `title`, `subtitle`, `rows`, `cols`, `maxRegionSize`, `regions`, `givens`, `solution`, `revealToast` — `1..k` per region, zero 8-way identical adjacent digits |
| `brassHitoriBoards` | #34 Brass Hitori | `BrassHitoriBoard[]` | `id`, `difficulty`, `title`, `subtitle`, `size`, `numbers`, `solutionShaded`, `revealToast` — zero orthogonal adjacent shades, single connected unshaded component, unique row/col unshaded digits |
| `brassNurikabeBoards` | #35 Brass Nurikabe | `BrassNurikabeBoard[]` | `id`, `difficulty`, `title`, `subtitle`, `size`, `clues`, `solutionWater`, `revealToast` — single connected stream, zero `2×2` stream pools, exact island areas matching clues |

*All 76 boards MUST carry `noSpoilerOnLoss: true`, zero `beacon`, zero OS emojis, zero internal duplicate IDs, and zero collisions against `a06..a14` (`116` existing boards).*

### D. Deep-Index Safe Hydration & `useStaleSolvedSelfHeal` Pause Guard (Critical!)
Every one of the 9 Sprint 4 views currently runs:
```ts
const idx = Math.min(Math.max(0, savedState?.replayIndex ?? 0), Math.max(0, seedPool.length - 1));
```
If a returning player has `savedState.replayIndex = 15` (a Wave 6 board!) before `content-mega-arcade2` finishes its ~10ms async `import()`:
1. Clamping `15 -> 11` would hydrate their Board `#16` progress against Board `#12` (discarding saved edges/marks on mismatched grid dimensions!).
2. `useStaleSolvedSelfHeal` would compare `externalSolved: true` against empty Board `#12` and immediately fire `onStateChange(..., 0)`, **wiping their Wave 6 progress!**

**Exact Shared Solution (`src/puzzles/shared/useLazyReplayPool.ts` + 1-line `useStaleSolvedSelfHeal` extension):**
1. Add optional `paused?: boolean` to `UseStaleSolvedSelfHealOptions` in `src/puzzles/shared/useStaleSolvedSelfHeal.ts`:
   ```ts
   if (paused || !externalSolved || isSolvedNow) return;
   ```
2. Build `useLazyArcade2Pool<T extends { id: string }>(syncPool: T[], gameKey: Arcade2GameKey, savedReplayIndex: number)`:
   - Memoized single-flight `loadWave6Arcade2Pack()` dynamically imports `'../content/wave6Arcade2Adapter'`.
   - **Append-Only Dedup Contract:** `mergedPool` starts with `syncPool` (`0 .. syncPool.length - 1`, preserving Sprint 4 `pool[0].id !== pool[1].id` and every existing `localStorage` index!) and appends Wave 6 boards filtered by `!seen.has(b.id)`.
   - **Deep-Index Pause State:** Computes `isPendingDeepIndex = savedReplayIndex >= syncPool.length && !wave6Loaded`.
   - While `isPendingDeepIndex === true`:
     * `useStaleSolvedSelfHeal` receives `paused: isPendingDeepIndex` (zero premature clear!).
     * View renders lightweight parchment holding frame (or Board 0 read-only without emitting `onStateChange`).
   - The exact tick `wave6Loaded` flips `true` (~5–15ms):
     * A 1-shot `useEffect` re-hydrates `hydrate*State(mergedPool[savedReplayIndex], savedState, savedReplayIndex)` cleanly against the exact Wave 6 board, unpauses `useStaleSolvedSelfHeal`, and unlocks full play!
   - When `savedReplayIndex < syncPool.length` (normal Board #1–#12 entry): `isPendingDeepIndex === false` at `t = 0ms`, Board #1 renders immediately with zero flicker, and `Next Board (2/20) →` / `Next Board (2/28) →` seamlessly includes all Wave 6 boards!

---

## 3. Issue No. 04 (*The Midnight Express Dining Car*) Replay Bank Hardening Plan

### A. Current Coverage Audit (`public/puzzles/vol4/` vs `content/vol4/vol4-replay-bank.json`)
| Vol. 4 Page | Puzzle ID | Kind | Current Pool | Sprint 5 Action |
| :--- | :--- | :--- | :---: | :--- |
| Page 1 | `v4-p01-mini-crossword` | `mini-crossword` | `1 + 4 = 5` | **Already wired** (`vol4ReplayBank.ts`) — keep + verify dedup |
| Page 3 | `v4-p03-clockwork-bridges` | `clockwork-bridges` | `12` | Already wired (`getClockworkBridgesSeedPool`) |
| Page 4 | `v4-p04-nonogram` | `nonogram` | **`1` (GAP!)** | Wire `v4-` in `getNonogramReplayPool()` -> Vol. 4 nonograms (if added to `vol4-replay-bank.json`) + lazy Wave 5 Pack #7 nonograms |
| Page 5 | `v4-p05-wordle` | `wordle` | **`5` targets (LIGHT!)** | Add `getVol4WordleReplayData()` in `vol4ReplayBank.ts` + delegate `v4-` in `getWordleReplayData()`, consuming Vol. 4 railway targets + lazy Pack #9 fallback, **100% routed through `vaultWordGuard.ts` (`RAILS` + all 9 other vault codes strictly stripped from `entries`, preserved in `allowedGuesses`)!** |
| Page 6 | `v4-p06-connections` | `connections` | `1 + 4 = 5` | **Already wired** (`vol4ReplayBank.ts`) |
| Page 7 | `v4-p07-murdle` | `murdle` | `1 + 3 = 4` (incl. 4×4 Case #08) | **Already wired**; primary `missing_shortLabel=9` already protected by Sprint 4 `getEntityShortLabel` / `getMurdleHeaderLabel` |
| Page 8 | `v4-p08-word-search` | `word-search` | **`1` (GAP!)** | Wire `v4-` in `getWordSearchReplayPool()` -> Vol. 4 searches + lazy Wave 5 Pack #7 searches (with `adultClues`!) |
| Page 9 | `v4-p09-lantern-gallery` | `lantern-gallery` | `12` | Already wired (`getLanternGallerySeedPool`) |
| Page 10 | `v4-p10-cross-wordle` | `cross-wordle` | `32 -> 40` | Already wired (`getCrossWordleSeedPool`, Wave 5 scales to 40!) |
| Page 11 | `v4-p11-classic-crossword` | `classic-crossword` | **`1` (GAP!)** | Extend `getVol4MiniCrosswordReplayPool()` (`vol4ReplayBank.ts:336`) to accept `kind === 'classic-crossword'` -> Vol. 4 bonus classics + lazy Pack #7 7×7 Classics |
| Page 12 | `v4-p12-clockwork-jumble` | `clockwork-jumble` | `32 -> 40` | Already wired (`getClockworkJumbleSeedPool`, Wave 5 scales to 40!) |
| Page 13 | `v4-p13-rebus` | `rebus` | `1 + 1` gallery (`6` cards) | **FIX 2 REAL RENDER BUGS CAUGHT IN `vol4ReplayBank.ts` (below!)** |

### B. Two Real Vol. 4 Rebus Render Bugs Caught During Read-Only Audit
1. **`v4-rb05-round-of-applause` (`CIRCULAR_TEXT`, `word: 'APPLAUSE'`):**
   - Currently `vol4ReplayBank.ts:289-297` maps this to `layoutType: 'repeat'` with `secondaryText: undefined` -> **`RebusView.tsx` triple-stacks `"APPLAUSE"` 3× vertically!**
   - **Sprint 5 Fix:** Map to `layoutType: 'repeat', primaryText: spec.word ?? 'APPLAUSE', secondaryText: 'circular-ring'` + add a crisp SVG `<textPath>` brass medallion ring renderer (`data-rebus-mode="circular-ring"`) in `RebusView.tsx` curving `"APPLAUSE"` around a true circle (zero answer leak, 100% grayscale-solvable!).
2. **`v4-rb03-crossroads` (`INTERSECTED_CROSS`, `ROADS × ROADS` sharing `'A'` at index `2`):**
   - Currently `vol4ReplayBank.ts:256-267` maps this to `layoutType: 'crossed'` -> **`RebusView.tsx` renders brass tailor shears + cut-line** instead of two intersecting words!
   - **Sprint 5 Fix:** Map to `layoutType: 'repeat', primaryText: spec.horizontalWord ?? 'ROADS', secondaryText: 'cross:${spec.verticalWord ?? 'ROADS'}:${spec.sharedIndex ?? 2}'` + add a clean CSS Grid/SVG perpendicular word-cross renderer (`data-rebus-mode="intersected-cross"`) in `RebusView.tsx` intersecting `ROADS` horizontally and vertically on the shared gold-accented `'A'`!

### C. Strict Vol. 4 Vault-Code Guard (`RAILS` + All 10 Anthology Vault Codes)
- Route `getVol4WordleReplayData()` through `stripAnthologyVaultTargets()` + `isAnthologyVaultCode()` from `src/puzzles/shared/vaultWordGuard.ts`:
  - Guarantees **`RAILS`** (Issue No. 04's Back-Cover Vault code) and all 9 sibling codes (`CHIME`, `CHART`, `TEMPO`, `PETAL`, `FLARE`, `WALTZ`, `CRUMB`, `CEDAR`, `MIRTH`) are **100% excluded from `entries`** while remaining valid player guesses in `allowedGuesses`.
  - Add a dedicated Vol. 4 replay + `RAILS` injection unit test in `tests/puzzles/vol4-replay-bank.test.ts` (asserting 0 vault collisions even if `RAILS` is injected into `v4-p05-wordle` or `vol4-replay-bank.json`, AND asserting all 6 Vol. 4 bonus Rebuses render single-occurrence crisp layouts including `circular-ring` and `intersected-cross`!).

---

## 4. Binary Definition of Done (DoD) & Verification Matrix

| # | Gate | Binary Pass Criteria | Verification Command / Suite |
| :-: | :--- | :--- | :--- |
| 1 | **TypeScript Compile** | `TSC_EXIT=0` (0 errors) | `npx.cmd tsc --noEmit` |
| 2 | **Wave 6 Arcade 2 Math & Count Gate** | All 9 live `a06..a14` packs + `mega-puzzle-pack10.json` resolve to exact **`192` unique boards** (`+76` over `116`), `pool[0].id !== pool[1].id`, every board passes its engine's deterministic solver/validator (`0` errors, `0` duplicate IDs, `0` `beacon`, `0` OS emoji) | `tests/puzzles/wave6-arcade2-bank.test.ts` |
| 3 | **Deep-Index Hydration & Self-Heal Gate** | Hydrating `savedState.replayIndex = 14` (Wave 6 board) across Arcade 2 views with `solved: true` or `solved: false` pauses `useStaleSolvedSelfHeal` until chunk resolves, then restores exact Board `#15` with zero clamp-to-11 wipe and zero render loop | `tests/puzzles/wave6-arcade2-bank.test.ts` async JSDOM proof |
| 4 | **Vol. 4 Replay + `RAILS` Vault Guard + Rebus Fixes** | All Vol. 4 replayable pages resolve multi-board pools; `v4-p05-wordle` has **0** collisions with `RAILS` & all 10 `ANTHOLOGY_VAULT_CODES` (all 10 valid in `allowedGuesses`); `v4-rb03-crossroads` renders `data-rebus-mode="intersected-cross"` and `v4-rb05-round-of-applause` renders `data-rebus-mode="circular-ring"` (1 occurrence, zero triple-stack) | `tests/puzzles/vol4-replay-bank.test.ts` + `tests/puzzles/vol3-replay-vault-guard.test.ts` |
| 5 | **Vite Lazy Chunk Budget Gate** | `BUILD_EXIT=0`, 0 warnings; `index <= 460 kB`; `content-arcade <= 325 kB`; `content-mega-arcade2 < 200 kB` (every non-index chunk strictly `< 350 kB`) | `npm.cmd run build` |
| 6 | **Full Puzzle + Contracts Suite & Zero-Slop Audit** | `100%` pass across all `tests/puzzles/` & `tests/contracts/contracts.test.ts`; `SUB12_FONT_HITS=0`, `OS_EMOJI_HITS=0`, `REAL_JSX_INPUT_HITS=0`, `MURDLE_BARE_SHORTLABEL_HITS=0` | Full Vitest + comment-stripped Python scan |
