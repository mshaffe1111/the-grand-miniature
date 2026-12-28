# Sprint 7.3 Promotion Engine Integration Plan (`★ Featured Originals — Only Here`)

**Status:** Pre-Implementation Integration Blueprint (Authored during `sprint-7-0.7.2` Code Freeze — **Zero `src/`, `public/`, `vite.config.ts`, or `tests/` edits made**)  
**Author:** Puzzle Mechanic Director (Blue Team)  
**Aligned Specifications:**
- UX & CSS Spotlight Blueprint: `docs/VIRAL_ORIGINALS_SPOTLIGHT_UX.md` (Section 4 Final Amendment: `64`-Board Flagship Books & Complete Prototype Lab Removal)
- Staging 64-Board Packs (`8 × 64 = 512` proven boards): `content/shared/originals-books-staging/*-64pack.json`
- Staging Flagship Copy, Trophies & Share Templates: `content/shared/viral-originals-book-copy-staging.json`

---

## 0. Design Goal: One-Pass Promotion for ANY Subset `S ⊆ {8 Originals}` (`|S| ∈ 1..8`)

Every single one of Solver's 8 pre-computed `*-64pack.json` staging files uses the **exact 1:1 board item schemas** already built and verified in our 8 pure engines (`twinPressEngine`, `brassTensionEngine`, `selfCountEngine`, `leapSpellEngine`, `bitCascadeEngine`, `sumTwinEngine`, `strideSortEngine`, `orthoTwinsEngine`). Every pack contains **`64` deterministic boards** (`16` Easy / `26` Medium / `22` Spicy) and minifies cleanly to **`32.9–62.5 kB`** (`3.7–8.1 kB` gzip).

Instead of duplicating `BookShell` plumbing across up to 8 separate views, we promote every winner in `S` through **one shared BookShell adapter (`OriginalBookPageFrame.tsx`)** + **one lazy per-game chunk (`puzzles-orig-<slug>`)**, then completely delete the Prototype Lab with zero dead code left behind.

---

## 1. Shared Wrapper & Full `BookShell` Integration Contract

### 1.1 Standalone Flagship Volume (`public/puzzles/originals/manifest.json`)
Register the promoted keepers `S` as a dedicated published flagship volume inside `public/puzzles/library.json` (identical pattern to `arcade` and `arcade2`, zero new shell loaders needed):
- `volumeId: "originals"`, `editionLabel: "ORIGINALS · ${S.length * 64} BOARDS"`, `shortBadge: "Originals"`, `pageCount: S.length`, `published: true`.
- Each promoted game `k ∈ S` gets 1 page in `public/puzzles/originals/manifest.json` (`o01-twin-press` .. `o08-ortho-twins`) pointing to a lightweight `< 0.5 kB` JSON stub (`./puzzles/originals/o0X-<slug>.json`) containing `{ id, kind, title, subtitle, packSize: 64 }`.
- **Board Count & Anthology Totals (`src/puzzles/content/boardCountCatalog.ts`):**
  - Add each promoted `kind ∈ S` to `SharedPoolKey`, `SHARED_POOL_SIZES[kind] = 64`, `PAGE_COUNT_CATALOG['o0X-<slug>'] = { total: 64, unit: 'puzzles', uniqueLocal: 0, sharedPoolKey: kind }`, and `KIND_FALLBACK_META[kind]`.
  - Automatically scales Gallery & Cover totals with **0 drift** (`2,084 + 64 × |S|` — up to **`2,596` unique puzzles** across **`44` Puzzle Books** when `|S| = 8`!), locked by `tests/puzzles/board-count-catalog.test.ts`.

### 1.2 Shared Adapter: `src/puzzles/originals/OriginalBookPageFrame.tsx`
Every promoted game exports a thin `~45`-line BookShell page view (`src/puzzles/originals/<slug>/<Pascal>BookView.tsx`) that plugs its pure engine + interactive board surface into `OriginalBookPageFrame<TBoard, TState>` (`implements PuzzlePageProps<OriginalStubData, OriginalSavedState<TState>>`).

`OriginalBookPageFrame` guarantees ALL 9 studio & `BookShell` invariants uniformly across every promoted original:

1. **Per-Board Hydrate, Draft Persistence & `StrictMode` Pass-2 Jump Guard:**
   - Hydrates initial board index via `resolveSavedBoardIndex(boards, savedState)` (`0..63`), persists per-board in-progress drafts via `saveBoardDraft` / `loadBoardDraft` (`boardSessionBridge.ts`), and stamps every save envelope with `withBoardSaveStamp({ ...state, replayIndex, boardId, parMet }, board.id)`.
   - Uses `useBoardSessionBridge({ puzzleId: puzzle.id, currentIndex: replayIndex, items, isCurrentSolved, onJumpToBoard })` so jumping directly to `#1..#64` from `GamePackShelf` or BookShell's in-game `#12/64` picker works on first click AND under `React.StrictMode` double-invocation (never wiping a hydrated board or dropping a pending jump!).
2. **Zero False-Solve Corruption (`DEF-S7-05` + Pass 53 Keyed Ref):**
   - Keeps `state.boardId === activeBoard.id` alignment guard AND tracks `solvedBoardKeyRef.current = "${puzzle.id}:${activeBoard.id}"`.
   - Fires `notifyBoardSolved(onSolved, ...)` **strictly once** per solve transition, synchronously updating `boardSessionBridge` BEFORE `BookShell.handleSolved` runs so `GamePackShelf`, `TocSheet`, and `TrophyEngine` increment immediately (`1/64 -> 2/64`) and advancing `#N -> #N+1` NEVER false-stamps `#N+1`.
3. **Zero-Softlock Reset (`useStaleSolvedSelfHeal` + `Clear Page`):**
   - Calls `useStaleSolvedSelfHeal({ externalSolved, isSolvedNow, healKey: "${puzzle.id}:${replayIndex}", ... })` AND detects `prevSavedState !== null && savedState === null` resets, ensuring BOTH `handle.reset()` (BookShell's **`Clear Page`** button) AND external `savedState -> null` cleanly reset the active board with zero softlocks.
4. **Pure-Skill Capabilities (`0 Hints`, Topbar Undo & Clear Page):**
   - Calls `registerHandle({ undo, redo: () => {}, reset, requestHint: () => {}, zoomReset: () => {} })`.
   - Publishes `onCapabilitiesChange({ canUndo, canRedo: false, canHint: false, isZoomed: false })` — cleanly honoring **`0 Hints`** (`hintsUsed: 0` on every solve -> automatic pristine credit!) and wiring BookShell's topbar Undo & Clear Page directly to the engine.
   - Publishes `onKeyboardSpecChange({ kind: 'none' })` so BookShell never renders a duplicate bottom keyboard over `Sum-Twin`'s auto-dimming Paper QWERTY or `Self-Count`'s Paper Number Pad (`ST-01 = 0`, zero `<input>`).
5. **Folio Context Strip (`onContextStripChange`):**
   - Publishes `{ label: "#${replayIndex + 1} · ${diffLabel}", text: activeBoard.title, counter: "${replayIndex + 1}/64" }` (plus `Par ${board.par}` on `Stride-Sort` and `Ortho-Twins`), eliminating redundant title banners inside the play stage.
6. **Direct `CompletionRibbon` & `Admire` Progression (`SolvedStampOverlay.tsx`):**
   - Omits the old Prototype Lab inline victory box during Book play so **BookShell's opaque `#F7F3E9` `CompletionRibbon`** is the single authoritative victory ceremony (`Next <Game> (#N+1) →`, `data-next-puzzle-btn="true"`, `All <Games>`, `Share Result`, `Admire`).
   - When the ribbon is dismissed (`Admire`), renders a single fallback `[data-next-puzzle-btn="true"]` action bar hidden automatically while `[data-ribbon-open="true"]` (matching `book.css:7002`).
7. **Spoiler-Free `Share Result` Payload (`buildOriginalShareResultText`):**
   - Populates additive `shareResultText` & `parMet` on `PuzzleSolvedPayload` using the exact templates from `content/shared/viral-originals-book-copy-staging.json -> shareResultFooter[kind]`:
     - Line 1: e.g. `The Grand Miniature · Twin-Press #12 · 7 Teeth Carved` or `The Grand Miniature · Stride-Sort #12 · 5/5 Par Gold Seal`
     - Line 2: `https://mshaffe1111.github.io/the-grand-miniature/`
   - **Hard Anti-Spoiler Guarantee:** Never interpolates words (`Sum-Twin`/`Leap-Spell`), coordinates (`Twin-Press`/`Bit-Cascade`), grid digits (`Self-Count`), or move sequences (`Stride-Sort`/`Ortho-Twins`).
8. **Zero-Boilerplate `GamePackShelf` (`#1..#64` Selector + Par Gold Pips):**
   - Publishes all `64` items (`index`, `id`, `title`, `difficulty`, `solved`, plus optional additive `parGold?: boolean` persisted in `localStorage` for `Stride-Sort` and `Ortho-Twins`) via `publishBoardPoolSummary`.
   - Difficulty mapping (`easy -> breezy` `16`, `medium -> standard` `26`, `spicy -> spicy` `22`) matches `GamePackShelf`'s filter chips (`All (64) · Unsolved · Breezy (16) · Standard (26) · Spicy (22)`) automatically!
9. **Automatic `TrophyEngine` & `HowToPlaySheet` Wiring:**
   - **Trophies (`src/puzzles/shared/trophyEngine.ts` + `trophyCatalogAdapter.ts`):**
     - Append each `kind ∈ S` to `PuzzleKind` (`src/contracts/puzzle.ts`), `ALL_PUZZLE_KINDS`, and `ALL_TROPHY_DISCIPLINES` (`36 -> 36 + |S|` disciplines -> `41 + |S|` plaques & `123 + 3|S|` medallions).
     - Because `OriginalBookPageFrame` passes `{ boardId: activeBoard.id, difficulty: activeBoard.difficulty, hintsUsed: 0 }` through `notifyBoardSolved`, `trophyEngine.ts` **already** awards **Bronze (`>= 1` any)**, **Silver (`>= 3` incl. `>= 1` medium/hard)**, and **Gold (`>= 8` incl. `>= 1` spicy/hard)** with zero new threshold code!
     - `trophyCatalogAdapter.ts` hydrates plaque titles, criteria, and inscriptions directly from `content/shared/viral-originals-book-copy-staging.json -> trophyPlaques`.
   - **`HowToPlaySheet` + Unclipped Inline `<svg>` Diagrams:**
     - Relocate the promoted subset's unclipped inline `<svg>` components from `PrototypeRuleDiagramsWave{1,2}.tsx` into **`src/puzzles/originals/OriginalRuleDiagrams.tsx`** (all audited zero-clip `viewBox` widths from Audit 57/58!).
     - Wire `OriginalRuleDiagrams` into `HowToPlaySheet.tsx` (matching `sprint4DiagramsPrestage.tsx`'s exact pattern) + `howToPlayGuides.ts` (touchTip, desktopTip, tenSecondRule, 3 steps, proTip from staging copy).

---

## 2. Per-Game Lazy Chunk Split (`+0.00 kB` Cold Boot, Every Chunk `<= 85 kB`)

### Measured Exact Staging Pack Sizes (`content/shared/originals-books-staging/`)
Every promoted original pairs its own pure engine + BookShell view + `64`-board JSON into **one dedicated on-demand lazy chunk (`puzzles-orig-<slug>`)** loaded via `React.lazy` in `src/puzzles/registry.ts` (and `<Suspense>` in `BookShell.tsx`):

| Slug (`kind`) | 64-Pack Minified (`gzip`) | Engine + View Minified (est.) | Combined Chunk (`puzzles-orig-<slug>`) | Under `85 kB` Cap? |
|---|---:|---:|---:|---|
| `twin-press` | `36.3 kB` (`4.3 kB`) | `~12 kB` | **`~48 kB`** (`~8 kB gz`) | YES (`37 kB` headroom) |
| `brass-tension` | `59.4 kB` (`5.9 kB`) | `~11 kB` | **`~70 kB`** (`~10 kB gz`) | YES (`15 kB` headroom) |
| `self-count` | `32.9 kB` (`4.4 kB`) | `~10 kB` | **`~43 kB`** (`~8 kB gz`) | YES (`42 kB` headroom) |
| `leap-spell` | `62.5 kB` (`8.1 kB`) | `~13 kB` | **`~75 kB`** (`~12 kB gz`) | YES (`10 kB` headroom) |
| `bit-cascade` | `39.9 kB` (`4.5 kB`) | `~12 kB` | **`~52 kB`** (`~9 kB gz`) | YES (`33 kB` headroom) |
| `sum-twin` | `33.9 kB` (`5.4 kB`) | `~13 kB` | **`~47 kB`** (`~9 kB gz`) | YES (`38 kB` headroom) |
| `stride-sort` | `33.6 kB` (`3.7 kB`) | `~10 kB` | **`~44 kB`** (`~7 kB gz`) | YES (`41 kB` headroom) |
| `ortho-twins` | `40.5 kB` (`4.9 kB`) | `~12 kB` | **`~52 kB`** (`~9 kB gz`) | YES (`33 kB` headroom) |

*(Optional micro-diet if desired: stripping Solver-only `verification`/`proof` debug fields from `leap-spell` and `brass-tension` saves an additional `10–12 kB` per pack, bringing even the largest chunk down to `~60–63 kB`!)*

### Exact `src/puzzles/registry.ts` & `vite.config.ts` Chunk Pattern
1. **Shared Frame (`puzzles-shared`):** Place `OriginalBookPageFrame.tsx` + `originalShareFormatter.ts` (`~5 kB` total) in `src/puzzles/originals/shared/` -> routed into `puzzles-shared` (zero duplication across the 8 per-game chunks!).
2. **Per-Game Lazy Registration (`src/puzzles/registry.ts`):**
   ```ts
   // For each promoted slug in S:
   'twin-press': React.lazy(() => import('./originals/twin-press/TwinPressBookView')),
   'brass-tension': React.lazy(() => import('./originals/brass-tension/BrassTensionBookView')),
   // ... (exact subset S only!)
   ```
   Because `React.lazy` creates dynamic import boundaries, **`dist/assets/index-*.js` gains `+0.00 kB`** and **`BAD_LAZY_PRELOADS === 0`**.
3. **Exact `vite.config.ts` `manualChunks` Rules:**
   - For every promoted `slug ∈ S`:
     ```ts
     if (
       id.includes(`/src/puzzles/originals/${slug}/`) ||
       id.includes(`/content/shared/originals-books-staging/${slug}-64pack.json`) ||
       id.includes(`/content/originals/${slug}-64pack.json`)
     ) {
       return `puzzles-orig-${slug}`;
     }
     ```
   - `OriginalRuleDiagrams.tsx` (`~16–22 kB` for up to 8 SVGs) routes into `shell-almanac` alongside `HowToPlaySheet.tsx` & `sprint4DiagramsPrestage.tsx` (zero boot cost; loads only when opening Help!).
   - **`Sum-Twin` Zero-Bloat Lexicon:** Retains `sumTwinLexicon.ts` lazy fetching `./puzzles/vol2/v2-p08-word-ladder.json` (`allowedWords`) and `./puzzles/vol1/p05-wordle.json` (`allowedGuesses`) — **`+0.00 kB` JS bundle cost**!

---

## 3. Zero-Dead-Code Prototype Lab Teardown Checklist (`sprint-7-0.7.3`)

Every single Prototype Lab file, import, chunk rule, CSS block, and test across the entire repository was audited via full-repo grep. Execute this checklist in one atomic pass once promoted Featured Books are live:

### A. Puzzle Mechanic Director Ownership (`src/prototypes/**`, `vite.config.ts`, `tests/puzzles/`)
1. **Migrate promoted engines, views, and SVGs first** from `src/prototypes/` into `src/puzzles/originals/<slug>/` and `src/puzzles/originals/OriginalRuleDiagrams.tsx` (for promoted subset `S` ONLY; any rejected game is permanently dropped!).
2. **Delete the entire `src/prototypes/` directory:**
   - `src/prototypes/PrototypeLabView.tsx`
   - `src/prototypes/prototypeLabCatalog.ts`
   - `src/prototypes/wave1Stage.tsx` & `src/prototypes/wave2Stage.tsx`
   - `src/prototypes/PrototypeRuleDiagramsWave1.tsx` & `src/prototypes/PrototypeRuleDiagramsWave2.tsx`
   - `src/prototypes/types.ts`
   - All remaining `src/prototypes/*Prototype.tsx` and `src/prototypes/engines/*Engine.ts`
3. **Clean `vite.config.ts`:**
   - Remove `PROTOTYPE_WAVE1_SEGMENTS`, `PROTOTYPE_WAVE2_SEGMENTS`, and all `prototypes-lab` / `prototypes-lab-wave1` / `prototypes-lab-wave2` `manualChunks` branches.
   - Add per-game `puzzles-orig-<slug>` `manualChunks` branches strictly for promoted `S`.
4. **Replace `tests/puzzles/prototype-lab.test.tsx`** with **`tests/puzzles/originals-books.test.tsx`**:
   - Proves all **`|S| × 64` boards** (`512/512` if all 8 promoted!) deterministically through each pure engine.
   - Locks `OriginalBookPageFrame` BookShell contract (`notifyBoardSolved`, `publishBoardPoolSummary` `#1..#64`, `handle.reset()` zero-softlock, `0 Hints`, `DEF-S7-05` zero false-solve on `#1 -> #2 -> #3`, spoiler-free `Share Result`, `ST-01 = 0` zero `<input>`, zero OS emojis, and all `|S|` unclipped `OriginalRuleDiagrams` SVGs).
5. **Update `tests/puzzles/board-count-catalog.test.ts` & `tests/puzzles/trophy-engine.test.ts`** to lock the exact new totals (`2,084 + 64 × |S|` puzzles, `36 + |S|` disciplines, `41 + |S|` plaques, `123 + 3|S|` medallions).

### B. UI Director Ownership (`src/shell/**`, `src/styles/book.css`, `src/contracts/**`, `tests/contracts/`)
1. **`src/shell/BookShell.tsx`:** Remove `LazyPrototypeLabView` (line 185), `prototypeLabOpen` state (line 723), `.fb-prototype-lab-overlay` portal (lines 3011–3042), and `onOpenPrototypeLab` props passed to `CoverView` (line 3123) & `TocSheet` (line 3185). Wrap lazy puzzle component rendering in `<Suspense>` (for `puzzles-orig-<slug>` chunks).
2. **`src/shell/CoverView.tsx`:** Remove `onOpenPrototypeLab` prop and `[data-testid="cover-prototype-lab-btn"]` block (lines 39, 62, 392–406).
3. **`src/shell/TocSheet.tsx`:** Remove `onOpenPrototypeLab` prop and `[data-testid="toc-prototype-lab-btn"]` strip (lines 131, 169, 1047–1076); mount the **`★ Featured Originals — Only Here`** Spotlight Shelf + 5-tab `All · Originals · Word · Logic · Visual` filter per `docs/VIRAL_ORIGINALS_SPOTLIGHT_UX.md`.
4. **`src/styles/book.css`:** Remove `.fb-cover-lab-*`, `.fb-proto-lab-*`, and `.fb-prototype-lab-*` CSS blocks (around lines 7453–7495 + cover/toc lab blocks).
5. **`src/shell/HowToPlaySheet.tsx`, `howToPlayGuides.ts`, `genreTheme.ts`, `puzzleArtwork.tsx`, `gameModeCatalog.ts`, `keepsakeAwards.ts`:** Register promoted `S` entries (consuming `viral-originals-book-copy-staging.json` & `OriginalRuleDiagrams.tsx`).
6. **`src/shell/SolvedStampOverlay.tsx`:** Wire optional `shareResultText` button (`data-testid="ribbon-share-result-btn"`) on `CompletionRibbon`.
7. **`tests/contracts/shell-components.test.ts`:** Remove legacy `cover-prototype-lab-btn` / `toc-prototype-lab-btn` assertions (lines 10239–10285) and replace with `★ Featured Originals — Only Here` Spotlight Shelf + 5-tab filter + `Share Result` contract locks.

### C. Content & E2E Cleanup (Coordinated with PM / Solver / Red-Team)
1. **Retire obsolete Prototype Lab JSONs** once migrated: `content/shared/prototype-lab-boards.json`, `content/shared/prototype-lab-boards-wave2.json`, `content/shared/prototype-lab-copy.json`, `content/shared/prototype-lab-copy-wave2.json` (zero imports left anywhere in `src/` or `tests/`!).
2. **Retire/replace Prototype Lab E2E specs:** Remove `[S7-PROTOTYPE-LAB-4-GAMES]` in `tests/e2e/sprint7_launch.spec.ts` and replace `tests/e2e/sprint7_wave2_prototypes.spec.ts` with a flagship **`sprint7_originals_books.spec.ts`** verifying `★ Featured Originals — Only Here`, `#1..#64` direct picks, `CompletionRibbon` `Next <Game> (#2) →`, `TrophyCabinet` unlocks, `HowToPlay` SVGs, and `Share Result`.

### D. Hard Zero-Ghost Ship Gate (Must Pass `100%` Before `0.7.3` Stamp)
1. `rg -i "prototype.lab|prototypes-lab|experimental lab|cover-prototype-lab-btn|toc-prototype-lab-btn" src/ dist/` -> **`0` matches!**
2. `tsc --noEmit` -> **`0`**, `vitest run` (puzzles + contracts) -> **`100% PASS`**, `npm.cmd run build` -> **`0`**.
3. Chunk audit: `index-*.js < 360 kB`, EVERY `puzzles-orig-<slug>-*.js <= 85 kB`, `LAZY_OVER_95KB === 0`, `BAD_LAZY_PRELOADS === 0`, `DIST_ROOT_LEAKS === 0`.
4. `python tests/e2e/audit_static.py` -> **`12/12 PASS (ST-01..ST-12), TOTAL FINDINGS: 0 (P0=0, P1=0)`**.
