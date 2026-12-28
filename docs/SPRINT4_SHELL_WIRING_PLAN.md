# Sprint 4 UI Shell Wiring Plan — 35-Game, 9-Volume & Brass Arcade Vol. 2 Integration Checklist

> **Prepared During Sprint 3 (`sprint-3-0.3.0`) Gold Master Publish Freeze**
> **Owner:** UI Director (`src/shell/`, `src/components/`, `src/styles/`, `vite.config.ts`, `tests/contracts/shell-*.test.ts`)
> **Trigger:** Execute immediately after PM flips `src/contracts/puzzle.ts` (`PuzzleKind` union expanded to 35 kinds) and lifts the Sprint 3 `src/` freeze.
> **Target Execution Time:** ~10 minutes end-to-end, keeping `dist/assets/index-*.js < 430 kB` (strictly `< 500 kB`, `0` Vite warnings, `0` static audit findings).

---

## 1. Pre-Staged Assets Already Ready (Zero Re-Work Needed)

Every piece below is already built, typechecked, and verified against Puzzle Writer's certified JSONs (`65/65` contract tests passing):

- **9/9 Sprint 4 Classics Pre-Stage (`#27–#35`):**
  - `src/shell/sprint4GuidesPrestage.ts` (100% JSON-backed across all 6 copy catalogs: `sprint4-new-games-copy.json`, `brass-kakuro-copy.json`, `lantern-tents-copy.json`, `sprint4-games-31-32-copy.json`, `clockwork-tectonic-copy.json`, `brass-hitori-copy.json`, `brass-nurikabe-copy.json` — zero fallback copy).
  - `src/shell/sprint4DiagramsPrestage.tsx` (9 mathematically verified, zero-emoji engraved editorial SVG diagrams, `viewBox="0 0 280 86"`).
- **Back-Cover Vaults & Marginalia Vols 1–7:** Already live in `src/shell/vaultContent.ts` (`CHIME`, `CHART`, `TEMPO`, `RAILS`, `PETAL`, `FLARE`, `WALTZ`), `KeepsakeDrawer.tsx` (`GoldenEscapementStamp` Issues 1–7), `keepsakeAwards.ts` (24 brass stamps across 2 frameless folio tabs), and `issueShelfCopy.ts` (`I`–`VII`).
- **Pass 14 Active-Run Chrome Isolation:** `BookShell.tsx` already separates live active-run `savedEnvelope.solved` from sticky `everSolved` (`isPageStamped`) across multi-board switches and Play Again resets.

---

## 2. 10-Minute Sprint 4 Activation Sequence (Games `#27–#35`)

Execute in strict order the moment `PuzzleKind` in `src/contracts/puzzle.ts` includes the 9 new kinds:

### Step 1 — `src/shell/genreTheme.ts` (1 min)
- Expand `GenreIconKey` with the 9 pre-staged icon keys (`'filigree' | 'thread' | 'kakuro' | 'tents' | 'skyscrapers' | 'starlight' | 'tectonic' | 'hitori' | 'nurikabe'`) — or map through `SPRINT4_GENRE_THEMES` directly.
- Merge all 9 entries from `SPRINT4_GENRE_THEMES` into `GENRE_THEMES: Record<PuzzleKind, GenreThemeMeta>`:

| # | `PuzzleKind` | Badge | Seal Motto | Primary (WCAG AA) | Secondary | Mood |
|---|---|---|---|---|---|---|
| 27 | `brass-filigree` | `FILIGREE` | `LOOPED` | `#8F5E1E` | `#1B6B6E` | `clockwork-logic` |
| 28 | `golden-thread` | `STRANDS` | `WOVEN` | `#1B6B6E` | `#D49A2A` | `ink-and-wit` |
| 29 | `brass-kakuro` | `KAKURO` | `BALANCED` | `#1D4E89` | `#D49A2A` | `clockwork-logic` |
| 30 | `lantern-tents` | `TENTS` | `PITCHED` | `#266541` | `#F0B841` | `clockwork-logic` |
| 31 | `clockwork-skyscrapers` | `SKYSCRAPERS` | `TOWERED` | `#1D4E89` | `#D49A2A` | `clockwork-logic` |
| 32 | `starlight-battle` | `STAR BATTLE` | `STARRED` | `#653C78` | `#F0B841` | `clockwork-logic` |
| 33 | `clockwork-tectonic` | `TECTONIC` | `CHAMBERED` | `#C23B2B` | `#1B6B6E` | `clockwork-logic` |
| 34 | `brass-hitori` | `HITORI` | `ETCHED` | `#8F5E1E` | `#5B4636` | `clockwork-logic` |
| 35 | `brass-nurikabe` | `NURIKABE` | `STREAMED` | `#1B6B6E` | `#D49A2A` | `clockwork-logic` |

### Step 2 — `src/shell/howToPlayGuides.ts` & `src/shell/HowToPlaySheet.tsx` (1.5 min)
- **`howToPlayGuides.ts`:**
  - Spread `SPRINT4_HOW_TO_PLAY_GUIDES` into `HOW_TO_PLAY_GUIDES` (and map `CONTROLS_BY_KIND`) so `getHowToPlayGuide(kind)` covers all 35 `PuzzleKind` values with zero fallback collisions.
- **`HowToPlaySheet.tsx`:**
  - In `HowToPlayDiagram`, add one clean guard at the top of the switch:
    ```ts
    if (isSprint4PrestageKind(kind)) {
      return <Sprint4HowToPlayDiagram kind={kind} primaryHex={primaryHex} />;
    }
    ```
  - Result: Zero duplication of SVG markup; all 35 games immediately render bespoke zero-emoji engraved diagrams in the `?` Field Guide modal.

### Step 3 — `src/shell/gameModeCatalog.ts` (1.5 min)
- Add `SPRINT4_CATALOG_TYPES: CatalogPuzzleType[]` covering all 9 games with canonical aliases so Mood Filter tabs (`Logic` / `Word`), `Pick Your Genres`, and `canonicalizeCatalogType(...)` resolve cleanly:
  - `brass-filigree` (`['slitherlink', 'filigree', 'loop']`) → `clockwork-logic`
  - `golden-thread` (`['strands', 'spangram', 'thread']`) → `ink-and-wit`
  - `brass-kakuro` (`['kakuro', 'cross-sums']`) → `clockwork-logic`
  - `lantern-tents` (`['tents', 'tents-and-trees']`) → `clockwork-logic`
  - `clockwork-skyscrapers` (`['skyscrapers', 'towers']`) → `clockwork-logic`
  - `starlight-battle` (`['star-battle', 'stars']`) → `clockwork-logic`
  - `clockwork-tectonic` (`['suguru', 'tectonic']`) → `clockwork-logic`
  - `brass-hitori` (`['hitori']`) → `clockwork-logic`
  - `brass-nurikabe` (`['nurikabe', 'islands']`) → `clockwork-logic`
- Append `SPRINT4_CATALOG_TYPES` to `ALL_CATALOG_TYPES` (deduplicated against `GAME_MODE_CATALOG.puzzleTypes`). Because `getAvailableCatalogTypesForPages(pages)` strictly intersects with live manifest pages, unpublished Sprint 4 types will **never** create dead toggle chips.

### Step 4 — `src/shell/curatedPlaylists.ts` (1.5 min)
- Import `rawSprint4Playlists from '../../content/shared/sprint4-playlists-expansion.json'` (`order: 9..12`: *The New Presses Showcase*, *Logic Architect's Bench*, *Silk & Letterpress Salon*, *The Grand 30-Game Omnibus*).
- Merge into `CURATED_PLAYLISTS` sorted by `order` (deduplicated by `id`), and filter in `TocSheet.tsx` so any Sprint 4 expansion playlist only renders when `resolveCuratedPlaylistEntries(playlist, effectiveAllEntries).length >= Math.min(3, playlist.puzzleKinds.length)` (zero dead-end playlists before Sprint 4 volumes publish!).
- Verify `award-22-playlist-curator` in `keepsakeAwards.ts` automatically evaluates all 12 curated playlists (no extra code needed because it already iterates `CURATED_PLAYLISTS`).

### Step 5 — `src/shell/BookShell.tsx` & `src/shell/vaultContent.ts` Input/Undo/Wit Parity (1.5 min)
- **`UNDO_CAPABLE_KINDS` in `BookShell.tsx`:** Add all 9 new kinds (`brass-filigree`, `golden-thread`, `brass-kakuro`, `lantern-tents`, `clockwork-skyscrapers`, `starlight-battle`, `clockwork-tectonic`, `brass-hitori`, `brass-nurikabe`) so Portrait's steady Undo/Redo bar and global `Ctrl+Z` / `Ctrl+Y` work with zero CLS jump.
- **`PaperLogicPad` (`maxDigit`):** Confirm `brass-kakuro` (`maxDigit: 9`), `clockwork-skyscrapers` (`maxDigit: 4..5`), and `clockwork-tectonic` (`maxDigit: 5`) emit `spec.maxDigit` cleanly — our Round 12 `PaperLogicPad.tsx` and physical keyboard clamping in `BookShell.tsx` already support arbitrary `maxDigit` (`4..9`) automatically!
- **`findPageMarginalia` in `vaultContent.ts`:** Add a clean fallback using `getSprint4LivingWit(kind)` when a Sprint 4 mechanic appears inside *Brass Arcade Vol. 2* (or Vol. 4–9) without a volume-specific `pageId` override, so every one of the 9 new games immediately receives its dry-wit Royal Pocket Press margin stamp (`LOOPED`, `WOVEN`, `BALANCED`, `PITCHED`, `TOWERED`, `STARRED`, `CHAMBERED`, `ETCHED`, `STREAMED`).

---

## 3. Issue No. 08 (`CRUMB`), Issue No. 09 (`CEDAR`) & Brass Arcade Vol. 2 Wiring

### A. Vol. 8 & Vol. 9 Back-Cover Vaults (2 min)
Both JSON files are already certified in `content/vol8/` and `content/vol9/`:

| Volume | World Title | Vault ID | Scrambled Dial | Answer | Keepsake Stamp | SVG Center Emblem | Short SVG Header |
|---|---|---|---|---|---|---|---|
| **Vol. 8** | *The Parisian Clockwork Patisserie* | `vol8-parisian-patisserie-vault` | `M·B·C·R·U` | `CRUMB` | `GOLDEN CROISSANT` | `NO. 08` | `CROISSANT` |
| **Vol. 9** | *The Snowglobe Clocktower Chalet* | `vol9-snowglobe-chalet-vault` | `D·A·R·C·E` | `CEDAR` | `CRYSTAL SNOWGLOBE` | `NO. 09` | `SNOWGLOBE` |

Exact touchpoints:
1. **`src/shell/vaultContent.ts`:**
   - Import `content/vol8/margin-reactions-and-vault.json` (`VOL8_MARGINALIA_AND_VAULT`) and `content/vol9/margin-reactions-and-vault.json` (`VOL9_MARGINALIA_AND_VAULT`).
   - Add `8` & `9` to `VOLUME_MARGINALIA_AND_VAULTS`, `getVolumeMarginaliaAndVault` (`vol8` / `vol9`), and `findPageMarginalia` (`/^v8-/i`, `/^v9-/i` + fallback scan array).
2. **`src/shell/KeepsakeDrawer.tsx`:**
   - Extend `GoldenEscapementStamp` for `issueNumber === 8` (`centerEmblem: 'NO. 08'`, `shortHeader: 'CROISSANT'`) and `issueNumber === 9` (`centerEmblem: 'NO. 09'`, `shortHeader: 'SNOWGLOBE'`) — strictly zero OS emojis!
3. **`src/shell/keepsakeAwards.ts` & `src/shell/issueShelfCopy.ts`:**
   - Add `'vol8'`, `'vol9'` (and `'arcade2'` if *Brass Arcade Vol. 2* uses `volumeId: 'arcade2'`) to `KNOWN_MAIN_ISSUE_IDS` / `volumeIdSet` and `DEFAULT_ISSUE_PAGE_COUNTS` (`vol8: 12`, `vol9: 12`).
   - Extend `ROMAN_ISSUE_NUMERALS` in `issueShelfCopy.ts` to `['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X']`.
   - Ensure `isArcadeVolume(volumeId, editionLabel)` already matches `'arcade2'` (it uses `/arcade|bonus/i` — verified already compatible!) and support per-Arcade-volume spotlight callouts in `TocSheet.tsx` (e.g., showing `"✦ 16 Solver-Proven Boards"` dynamically when `arcade-expansion-pack2.json` expands Cross-Wordle & Jumble to 16 boards, or reading board counts from manifest metadata if provided).
4. **`src/shell/index.ts`:** Export `VOL8_MARGINALIA_AND_VAULT` and `VOL9_MARGINALIA_AND_VAULT`.

---

## 4. Bundle Size Guardrails (`< 500 kB` Main Chunk Budget)

Current Sprint 3 Gold Master baseline (measured):
- `dist/assets/index-*.js`: **`417.38 kB`** (`110.54 kB` gzip) — **`82.6 kB` headroom** below the `500 kB` warning limit.
- `dist/assets/content-banks-*.js`: **`264.81 kB`** (`80.87 kB` gzip).
- `dist/assets/puzzles-arcade-*.js`: **`129.79 kB`** (`35.51 kB` gzip).
- `dist/assets/puzzles-vol2-studio-*.js`: **`242.27 kB`** (`68.47 kB` gzip).

**Mandatory `vite.config.ts` Chunking Rules BEFORE registering the 9 Sprint 4 engines in `src/puzzles/registry.ts`:**
1. **Dedicated `puzzles-sprint4` Chunk (Zero Impact on `index-*.js`!):**
   Add two clean chunk buckets in `vite.config.ts` `manualChunks`:
   - `puzzles-sprint4-a` (`~140–180 kB`): `/src/puzzles/brass-filigree/`, `/src/puzzles/golden-thread/`, `/src/puzzles/brass-kakuro/`, `/src/puzzles/lantern-tents/`, `/src/puzzles/clockwork-skyscrapers/`
   - `puzzles-sprint4-b` (`~120–160 kB`): `/src/puzzles/starlight-battle/`, `/src/puzzles/clockwork-tectonic/`, `/src/puzzles/brass-hitori/`, `/src/puzzles/brass-nurikabe/`
   *(Splitting 5 + 4 prevents a single `puzzles-sprint4` chunk from ever crossing `500 kB`!)*
2. **Content Banks Split (`< 350 kB` per chunk):**
   All `content/**/*.json` currently route into `content-banks` (`264.81 kB`). Adding Vol. 8/9 vault JSONs (~13 kB) + `sprint4-playlists-expansion.json` (~5 kB) brings `content-banks` to only `~283 kB` — still `> 215 kB` below `500 kB`! If `arcade-expansion-pack2.json` or replay banks later push `content-banks` above `420 kB`, split `id.includes('/content/vol')` into `content-volumes` and `id.includes('/content/shared/') || id.includes('/content/arcade/')` into `content-shared`.
3. **Shell Main Chunk Stability:**
   Because all 9 Sprint 4 SVG diagrams live in `sprint4DiagramsPrestage.tsx` (`~18 kB` minified, already compiled), wiring them into `HowToPlaySheet.tsx` + `genreTheme.ts` + `gameModeCatalog.ts` + `curatedPlaylists.ts` + Vols 8–9 vaults adds **`< 10 kB`** to `index-*.js` — keeping `index-*.js` around **`~425–428 kB`**, safely under `500 kB` with **zero Vite chunk warnings**!

---

## 5. Verification Checklist Upon Unfreeze (Binary DoD)

1. `npx.cmd tsc --noEmit` → exit `0` across all 35 `PuzzleKind` values (zero casts/fallbacks).
2. `npx.cmd vitest run tests/contracts/` → 100% pass (add assertions for all 35 `GENRE_THEMES`, all 35 `HOW_TO_PLAY_GUIDES` + `HowToPlaySheet` SVG renders, 12 `CURATED_PLAYLISTS`, and Vol. 8 `CRUMB` & Vol. 9 `CEDAR` interactive vault cracks with non-spoiler wrong-order tests).
3. `python tests/e2e/audit_static.py` → `TOTAL FINDINGS: 0 (P0=0, P1=0)`.
4. `npm.cmd run build` → exit `0`, `0` chunk warnings, `index-*.js < 500 kB`, `DIST_ROOT_LEAKS=0`, `ANTI_GOAL_HITS=0`, `TINY_CSS_FONT_HITS=0`.
5. Headless Edge visual check across `360×660`, `390×844`, `844×390`, and `1280×800` verifying the 9-volume + Dual-Arcade horizontal scroll-snap bookshelf switcher (`0px` overflow) and `?` How-to-Play SVG legibility on the new Sprint 4 classics.
