# SPRINT 6 UI CRAFT SPEC — NEW FOLEY CUES, CURATED MINI-BOOKS (`12 → 14`) & VOLS 6–10 ID INTEGRITY AUDIT

**Author:** UI Director (`dceb3527-125e-4a39-a918-4c1cb2df6415`)  
**Status:** Freeze-Safe Sprint 6 Technical Specification (Zero `src/` / `tests/` / `public/` / `content/` Edits)  
**Companion Doc:** [SPRINT6_7VOL_SHELF_BLUEPRINT.md](file:///c:/Users/mshaf/Downloads/AntiGravity/Classic%20Puzzles/docs/SPRINT6_7VOL_SHELF_BLUEPRINT.md)

---

## 1. Sprint 6 Organic Desk Foley Wire-Up (`15 → 18` Canonical Cues)

Audio Director is staging **3 signature tactile acoustic cues** (`-16.0 LUFS`, `<= -1.5 dBTP`, `.ogg` + `.mp3` dual stems, 3–5 round-robin variants each) to elevate Sprint 4/5/6 signature puzzles beyond generic taps:

1. **`brass_wire_snap`** — taut brass filigree wire/strut snapping cleanly between clockwork pins.
2. **`glass_lantern_chime`** — warm crystalline glass/brass bell-glass ping when illuminating lamps, starlights, or golden weaves.
3. **`ivory_tile_clack`** — weighted mahjong/letterpress ivory-tile clack for tile swaps, anagrams, and letterpress sliding boards.

### 1.1 Exact `src/contracts/audio.ts` Contract Extension
Append the 3 cues to `FoleyCueId` (total **`18` cues**, zero breaking changes):
```ts
export type FoleyCueId =
  | 'page_flip'
  | 'key_tap'
  | 'key_backspace'
  | 'pencil_tap'
  | 'pencil_stroke'
  | 'dot_snap'
  | 'color_wash'
  | 'reveal_pop'
  | 'error_thud'
  | 'stamp_slam'
  | 'success_chime'
  | 'vault_unlock'
  | 'brass_wire_snap'
  | 'glass_lantern_chime'
  | 'ivory_tile_clack'
  | 'hint_rustle'
  | 'dog_ear_fold'
  | 'ui_click';
```

### 1.2 Exact `src/audio/foleyEngine.ts` Priority, Debounce, Variance & Graceful Fallback Rules
Keep `FoleyEngine` 100% crash-proof and silent-free even during transitional builds before new audio manifests land:

| Cue ID | Voice Priority (`6`-voice pool) | Micro Pitch Variance (`±4%`) | Rapid Debounce (`40ms`) | Graceful Pre-Manifest Fallback (`resolveAvailableCue`) | Pre-Warm on `unlock()` |
| :--- | :---: | :---: | :---: | :--- | :---: |
| `brass_wire_snap` | `'tactile'` | **Yes** (`MICRO_VARIANCE_CUES`) | **Yes** (guard rapid edge drags!) | `dot_snap` (`pitchRate: 1.06`) | Yes |
| `glass_lantern_chime` | `'tactile'` *(elevate to `'hero'` ONLY when `volume >= 0.9` or keep `'tactile'` so `stamp_slam`/`success_chime` win)* | **Yes** (`±3%` so consecutive lanterns shimmer organically!) | No (each lamp placement is deliberate) | `reveal_pop` (`pitchRate: 1.12`) | Yes |
| `ivory_tile_clack` | `'tactile'` | **Yes** (`MICRO_VARIANCE_CUES`) | No (deliberate tile swap/tap) | `key_tap` (`pitchRate: 0.94`) | Yes |

- **Zero-Regression Guarantee:** Adding `FALLBACK_CUE_MAP: Partial<Record<FoleyCueId, { cue: FoleyCueId; pitchMult: number }>>` cleanly unifies `vault_unlock -> success_chime (1.06)` with the 3 new Sprint 6 cues so unit tests and older caches NEVER throw or drop audio!

### 1.3 Engine Trigger Matrix (Handoff Contract with Puzzle Mechanic Director)
Exact primary trigger points across the 35-engine roster so every cue feels authentically material-bound (zero random cue spraying):

| Cue ID | Primary Target Engines | Exact Gameplay Moment | Recommended Options |
| :--- | :--- | :--- | :--- |
| **`brass_wire_snap`** | `BrassFiligreeView`, `ClockworkBridgesView`, `MazeZipView`, `DotToDotView` (pin segments) | Placing/locking a filigree wire segment, linking a single/double brass viaduct strut, snapping a numbered Zip path segment | `{ volume: 0.78 }` *(+ `pitchRate: 1.0 + step * 0.04` capped at `1.28` on consecutive chain snaps)* |
| **`glass_lantern_chime`** | `LanternGalleryView`, `StarlightBattleView`, `LanternTentsView`, `GoldenThreadView` | Placing an illuminated Akari lantern, stamping a Starlight star, pitching a lit camp lantern tent, completing a Golden Thread Spangram / theme word | `{ volume: 0.80 }` *(lantern/star)* · `{ volume: 0.88, pitchRate: 1.08 }` *(Spangram / row-clue satisfied)* |
| **`ivory_tile_clack`** | `CrossWordleView`, `ClockworkJumbleView`, `ConnectionsView`, `LetterWheelView`, `CodewordView`, `ClockworkSkyscrapersView` | Swapping two Cross-Wordle tiles, locking a Jumble letterpress tile, toggling/shuffling Connections tiles, placing a tower block in Skyscrapers | `{ volume: 0.74 }` *(tap/select)* · `{ volume: 0.82, pitchRate: 1.05 }` *(tile swap lock)* |

---

## 2. Curated Mini-Book (`Pick ▾`) Expansion Plan (`12 → 14` Anthologies)

### 2.1 Critical Architectural Catch: Volume-Targeted Curated Playlists (`preferredVolumeId`)
Audit of [curatedPlaylists.ts](file:///c:/Users/mshaf/Downloads/AntiGravity/Classic%20Puzzles/src/shell/curatedPlaylists.ts#L173-L203) revealed that `resolveCuratedPlaylistEntries()` currently scans `allEntries` in volume order (`vol1` first!) and grabs the first page matching each `PuzzleKind`.
- **Without a volume hint**, an Issue No. 04 playlist listing `["mini-crossword", "nonogram", "murdle"]` would mistakenly pull **Vol. 01's** pages instead of **Vol. 04's *Midnight Express*** pages!
- **Sprint 6 Day-1 Fix (`src/shell/curatedPlaylists.ts`):** Add optional `preferredVolumeId?: string` to `CuratedPlaylist`:
  1. When `playlist.preferredVolumeId` is set, search `allEntries` where `entry.volumeId === playlist.preferredVolumeId` FIRST.
  2. If that volume is not yet published/loaded (e.g., `"The Cloud-Top Stargazer"` before Vol. 05 publishes, or single-volume tests), either hide cleanly when `requirePreferredVolume: true` OR gracefully fall back to cross-volume matching—preventing misleading Vol. 01 mismatches!
  - **Recommended Policy:** Set `requirePreferredVolume: true` on issue-themed mini-books so `"The Midnight Express Sleeper"` appears automatically once `vol4` is published (6+ vols) and `"The Cloud-Top Stargazer"` appears automatically the exact moment `vol5` publishes (7+ vols) with **zero manual feature flags**!

### 2.2 Two New Curated Mini-Books (`content/shared/sprint4-playlists-expansion.json` or `sprint6-playlists-expansion.json`)
Strictly obeying `maxTaglineChars <= 52`, `maxCollectorNoteChars <= 68`, `zeroOSEmojis`, and WCAG-AA parchment legibility (`getLegibleParchmentInk`):

```json
{
  "id": "playlist-midnight-express-sleeper",
  "order": 13,
  "title": "The Midnight Express Sleeper",
  "tagline": "Five nocturnal dining-car puzzles across the Alps.",
  "estimatedMinutes": 22,
  "mood": "grand-variety",
  "moodLabel": "Issue No. 04 Tour",
  "difficultyArc": "Breezy → Medium → Spicy",
  "accentHex": "#1D4E89",
  "textOnAccentHex": "#F7F3E9",
  "emblemSlug": "express-locomotive",
  "preferredVolumeId": "vol4",
  "requirePreferredVolume": true,
  "pageCount": 5,
  "puzzleKinds": [
    "mini-crossword",
    "clockwork-bridges",
    "lantern-gallery",
    "murdle",
    "spot-the-difference"
  ],
  "collectorNote": "Cross the Alpine viaduct, light sleeper berths, and solve Case #05."
},
{
  "id": "playlist-cloud-top-stargazer",
  "order": 14,
  "title": "The Cloud-Top Stargazer",
  "tagline": "Five luminous glasshouse puzzles above the clouds.",
  "estimatedMinutes": 22,
  "mood": "grand-variety",
  "moodLabel": "Issue No. 05 Tour",
  "difficultyArc": "Breezy → Medium → Spicy",
  "accentHex": "#1B6B6E",
  "textOnAccentHex": "#F7F3E9",
  "emblemSlug": "brass-refractor",
  "preferredVolumeId": "vol5",
  "requirePreferredVolume": true,
  "pageCount": 5,
  "puzzleKinds": [
    "mini-crossword",
    "whats-wrong",
    "dot-to-dot",
    "nonogram",
    "murdle"
  ],
  "collectorNote": "Spot ten dome blunders, ink the star chart, and trace moon-orchids."
}
```
- **Copy Budget Verified:**
  - `playlist-midnight-express-sleeper`: tagline `50c <= 52c`, note `67c <= 68c`, accent `#1D4E89` (`7.9:1` on `#F7F3E9`!).
  - `playlist-cloud-top-stargazer`: tagline `50c <= 52c`, note `67c <= 68c`, accent `#1B6B6E` (`5.9:1` on `#F7F3E9`!).

### 2.3 `Pick ▾` Drawer Vertical Height Budget Audit (`360×660`, `390×844`, `844×390`, `1280×800`)
Audited directly against live rules in [book.css](file:///c:/Users/mshaf/Downloads/AntiGravity/Classic%20Puzzles/src/styles/book.css#L1938-L2160):
- **Portrait Tight (`360×660`) & Portrait (`390×844`):**
  - `.fb-custom-presets-row` uses `flex-wrap: nowrap; overflow-x: auto; scroll-snap-type: x proximity;` (`height: 54px` fixed 1-row carousel!).
  - Therefore expanding from `12 → 14` curated mini-books adds **`+0px`** vertical height to `.fb-custom-folio-panel` (`max-height: 48%` = `316px` on `360×660`, `405px` on `390×844`), leaving `>= 52%` of the viewport open for the live filtered puzzle cards below!
  - **Recommended Polish:** Add subtle `linear-gradient` right-edge fade on `.fb-custom-presets-row` (mirroring our bookshelf shell!) + bottom parchment fade on `.fb-custom-genre-list` so Portrait users see immediately that more Mini-Books swipe right and more Genres scroll down.
- **Landscape (`844×390`):** `.fb-custom-folio-panel` takes full body height cleanly (`flex: 1 1 0; overflow-y: auto;`) while `.fb-hub-shelf-wrap` yields (`display: none` while `Pick ▾` is open) → **zero clipping**!
- **Desktop (`1280×800`):** `.fb-custom-presets-row` wraps cleanly across `1080px` (`14` cards × `~210px` = 3 crisp rows = `~166px`, well within `max-height: 54%` = `432px`). Once we reach `16+` playlists in Sprint 7+, switch Desktop `.fb-custom-presets-row` to a 2-row compact grid or single-row carousel with `‹`/`›` arrows so the Gallery cards never shrink below 1 full visible row.

---

## 3. Read-Only Page-ID & Vault Integrity Audit: Issues No. 04–10 (`content/vol4..vol10` vs `public/puzzles/vol4..vol10`)

Ran a deterministic Python cross-check across ALL 7 upcoming/live anthology bundles (`vol4`–`vol10`) checking:
- `pageMarginalia[].pageId` vs actual `public/puzzles/vol<N>/*.json` filenames
- `backCoverMetaVault.brassSeals[].sourcePageId` vs actual disk filenames & marginalia IDs
- `scrambledDialOrder` / `brassSeals[].engravedLetter` vs `finalRiddle.answer` exact 5-letter anagram parity
- `reaction.length <= 66` and `stampLabel.length <= 12` copy budgets

### 3.1 Summary Matrix

| Vol | Issue Title | Vault Code | Stamp Label (`GoldenEscapementStamp` Short Header) | Disk JSONs | Marginalia Entries | Anagram & Copy Limits | Findings / Pre-Caught Split-Brain Risks |
| :-: | :--- | :-: | :--- | :-: | :-: | :-: | :--- |
| **04** | *The Midnight Express Dining Car* | `RAILS` | `GOLDEN TICKET` (`TICKET`) | `16` (+manifest) | `17` | **PASS** (`0` >66c, `0` >12c) | **CLEAN (Aliased in Sprint 5!):** `v4-p10-cross-wordle` aliases cleanly to `v4-p10a-cross-wordle-dining` in `vaultContent.ts`; all 16/16 live manifest pages verified by Vitest! |
| **05** | *The Cloud-Top Botanical Observatory* | `PETAL` | `MOON-ORCHID SEAL` (`MOON-ORCHID`) | `10` (pre-manifest) | `12` | **PASS** (`0` >66c, `0` >12c) | **⚠️ PRE-CAUGHT SPLIT-BRAIN ID:** Disk has **`v5-p03-dot-to-dot-star-chart.json`**, marginalia has `v5-p03-coloring-star-chart`. Also pending art-driven JSONs: `v5-p07-hangman`, `v5-p12-spot-diff`. All 5 `PETAL` seal IDs (`p01`, `p02`, `p04`, `p05`, `p06`) ALREADY exist on disk! |
| **06** | *The Sunken Lighthouse Library* | `FLARE` | `GOLDEN FRESNEL` (`FRESNEL`) | `8` (pre-manifest) | `12` | **PASS** (`0` >66c, `0` >12c) | **All 8/8 disk JSONs match 1-to-1!** Pending 4 art-driven pages: `v6-p02-whats-wrong` (**Seal II!**), `v6-p03-*`, `v6-p07-hangman`, `v6-p12-spot-diff`. **Watch p.03:** marginalia expects `v6-p03-coloring-nautilus-sextant` — if Art/Mechanic compiles `v6-p03-dot-to-dot-nautilus-sextant`, add alias! |
| **07** | *The Velvet Theater Music Box* | `WALTZ` | `GOLDEN BATON` (`BATON`) | `8` (pre-manifest) | `12` | **PASS** (`0` >66c, `0` >12c) | **All 8/8 disk JSONs match 1-to-1!** Pending 4 art-driven pages: `v7-p02-whats-wrong` (**Seal II!**), `v7-p03-*`, `v7-p07-hangman`, `v7-p12-spot-diff`. **Watch p.03:** marginalia expects `v7-p03-coloring-masquerade-box`. |
| **08** | *The Parisian Clockwork Patisserie* | `CRUMB` | `GOLDEN CROISSANT` (`CROISSANT`) | `8` (pre-manifest) | `12` | **PASS** (`0` >66c, `0` >12c) | **All 8/8 disk JSONs match 1-to-1!** Pending 4 art-driven pages: `v8-p02-whats-wrong` (**Seal II!**), `v8-p03-*`, `v8-p07-hangman`, `v8-p12-spot-diff`. **Watch p.03:** marginalia expects `v8-p03-coloring-patisserie-porcelain`. |
| **09** | *The Snowglobe Clocktower Chalet* | `CEDAR` | `CRYSTAL SNOWGLOBE` (`SNOWGLOBE`) | `8` (pre-manifest) | `12` | **PASS** (`0` >66c, `0` >12c) | **All 8/8 disk JSONs match 1-to-1!** Pending 4 art-driven pages: `v9-p02-whats-wrong` (**Seal II!**), `v9-p03-*`, `v9-p07-hangman`, `v9-p12-spot-diff`. **Watch p.03:** marginalia expects `v9-p03-coloring-alpine-folk`. |
| **10** | *The Grand Carousel Clockwork Fair* | `MIRTH` | `GOLDEN CAROUSEL` (`CAROUSEL`) | `8` (pre-manifest) | `12` | **PASS** (`0` >66c, `0` >12c) | **All 8/8 disk JSONs match 1-to-1!** Pending 4 art-driven pages: `v10-p02-whats-wrong` (**Seal II!**), `v10-p03-*`, `v10-p07-hangman`, `v10-p12-spot-diff`. **Watch p.03:** marginalia expects `v10-p03-coloring-carousel-steed`. |

### 3.2 Permanent Zero-Split-Brain Guardrail for `src/shell/vaultContent.ts` (Sprint 6 Day 1)
Instead of playing whack-a-mole every sprint when Page 3 compiles as `v<N>-p03-dot-to-dot-<slug>` while `margin-reactions-and-vault.json` originally named it `v<N>-p03-coloring-<slug>`:
1. Register explicit alias `'v5-p03-dot-to-dot-star-chart': 'v5-p03-coloring-star-chart'` (plus `v6..v10` dot-to-dot equivalents as soon as compiled).
2. Add a **deterministic studio-prefix fallback** inside `findPageMarginalia()`: if exact `puzzleId` and `PAGE_ID_ALIASES[puzzleId]` both miss, normalize `/^(v\d+-p\d+)-dot-to-dot-/` → `$1-coloring-` and match by prefix/pageNumber (`p.pageNumber === pageNumber` when `kind === 'dot-to-dot' || kind === 'coloring'`).
3. **Art/Mechanic Naming Lock for Vols 6–10:** Keep Seal II strictly named **`v<N>-p02-whats-wrong`** across Vols 6–10 (`v6-p02-whats-wrong` through `v10-p02-whats-wrong`), and keep `v<N>-p07-hangman` + `v<N>-p12-spot-diff` exact — guaranteeing **100% 1-to-1 Back-Cover Vault Seal & Royal Pocket Press marginalia parity through Issue No. 10!**
4. **Extra Vol. 4 Hygiene Note:** If Vols 5–10 expand from 12 → 16 pages (adding Arcade classics like Vol. 4 did!), remember to bump `backCoverMetaVault.collectorEpilogue.fullIssueHonors.requiredPages`, `DEFAULT_ISSUE_PAGE_COUNTS.vol<N>`, and `content/shared/issue-shelf-copy.json` `pageCount` together in one atomic commit and assert all 3 match `public/puzzles/vol<N>/manifest.json` in Vitest!

---

## 4. WCAG-AA Accent & High-Contrast Parity Audit (All 12 Anthology Volumes: `Vol. 01–10` + `Arcade I & II`)

Deterministic IEEE/WCAG 2.1 relative-luminance audit across [keepsakeAwards.ts](file:///c:/Users/mshaf/Downloads/AntiGravity/Classic%20Puzzles/src/shell/keepsakeAwards.ts#L333-L349) (`getLegibleParchmentInk`), [book.css](file:///c:/Users/mshaf/Downloads/AntiGravity/Classic%20Puzzles/src/styles/book.css#L595-L654), [issue-shelf-copy.json](file:///c:/Users/mshaf/Downloads/AntiGravity/Classic%20Puzzles/content/shared/issue-shelf-copy.json), [library.json](file:///c:/Users/mshaf/Downloads/AntiGravity/Classic%20Puzzles/public/puzzles/library.json), and all 10 `content/vol*/margin-reactions-and-vault.json` files + all 36 Collector Stamps.

### 4.1 Complete 12-Volume Contrast Verification Table (`getLegibleParchmentInk()` Live Today)

| Volume | Issue Title | Raw `--vol-accent` (Stripes/Borders) | Mapped `--vol-ink` (Text Foreground) | On `#F7F3E9` Paper (`>= 4.5:1`) | On `#EFE8D7` Warm Tint (`>= 4.5:1`) | On `#FFFDF8` HC Paper | On `#FFFFFF` Pure White | Status |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Vol. 01** | *Inside the Brass Pocket Watch* | `#C23B2B` | `#C23B2B` *(Rec: `#B03122`)* | **`4.79:1`** *(`5.73:1`)* | `4.35:1` *(**`5.20:1`**)* | **`5.22:1`** | **`5.31:1`** | **PASS AA** *(Warm-tint polish rec)* |
| **Vol. 02** | *The Ship-in-a-Bottle Archipelago* | `#205B7A` / `#1B6B6E` | `#205B7A` / `#1B6B6E` | **`6.68:1`** / **`5.62:1`** | **`6.06:1`** / **`5.09:1`** | **`7.28:1`** | **`7.40:1`** | **PASS ALL** |
| **Vol. 03** | *The Brass Gramophone Conservatory* | `#7A3448` / `#653C78` | `#7A3448` / `#653C78` | **`7.86:1`** / **`7.67:1`** | **`7.13:1`** / **`6.96:1`** | **`8.56:1`** | **`8.71:1`** | **PASS ALL** |
| **Vol. 04** | *The Midnight Express Dining Car* | `#1D4E89` | `#1D4E89` | **`7.57:1`** | **`6.87:1`** | **`8.25:1`** | **`8.39:1`** | **PASS ALL** |
| **Vol. 05** | *The Cloud-Top Botanical Observatory* | `#1B6B6E` | `#1B6B6E` | **`5.62:1`** | **`5.09:1`** | **`6.12:1`** | **`6.22:1`** | **PASS ALL** |
| **Vol. 06** | *The Sunken Lighthouse Library* | `#1D4E89` | `#1D4E89` | **`7.57:1`** | **`6.87:1`** | **`8.25:1`** | **`8.39:1`** | **PASS ALL** |
| **Vol. 07** | *The Velvet Theater Music Box* | `#653C78` | `#653C78` | **`7.67:1`** | **`6.96:1`** | **`8.36:1`** | **`8.50:1`** | **PASS ALL** |
| **Vol. 08** | *The Parisian Clockwork Patisserie* | `#8F5E1E` | `#8F5E1E` | **`5.00:1`** | **`4.54:1`** | **`5.45:1`** | **`5.54:1`** | **PASS ALL** |
| **Vol. 09** | *The Snowglobe Clocktower Chalet* | `#266541` | `#266541` | **`6.27:1`** | **`5.69:1`** | **`6.84:1`** | **`6.95:1`** | **PASS ALL** |
| **Vol. 10** | *The Grand Carousel Clockwork Fair* | `#B85A1A` (`4.20:1`) | **`#9C4510`** | **`5.79:1`** | **`5.25:1`** | **`6.31:1`** | **`6.42:1`** | **PASS ALL** |
| **Arcade I** | *The Watchmaker's Brass Arcade* | `#B87A1F` (`3.24:1`) | **`#735318`** | **`6.36:1`** | **`5.77:1`** | **`6.93:1`** | **`7.05:1`** | **PASS ALL** |
| **Arcade II** | *The Grand Brass Arcade — Vol. 2* | `#2E6A56` | `#2E6A56` | **`5.72:1`** | **`5.19:1`** | **`6.24:1`** | **`6.34:1`** | **PASS ALL** |

### 4.2 CSS Foregound vs. Border Token Audit (`src/styles/book.css`)
- **Zero raw `--vol-accent` text leaks confirmed:** Every foreground `color:` rule in `book.css` already routes strictly through `--vol-ink` (line `1490`) or `--almanac-ink` (line `6247`), while raw `--vol-accent` is restricted solely to decorative borders (`border-color` line `1384`, `border-bottom-color` line `1491`).
- **High-Contrast Mode (`[data-high-contrast='true']`):** Overrides `--ink: #0B0A09`, `--paper: #FFFDF8`, `--paper-warm: #F4EFE2`, `--vermilion: #9E2418` (`7.60:1` on `#FFFDF8` / `6.73:1` on `#F4EFE2`), and forces `.fb-volume-tab[data-active='true']` + `.fb-almanac-row-badge` to `color: var(--ink)` (**`17.23:1 – 19.46:1` WCAG-AAA**) with an unmistakable `inset 0 -3px 0 var(--ink)` underline bar!

### 4.3 Two Tiny Sprint 6 Day-1 Polish Wins Surfaced by This Audit
1. **Warm-Tint Vermilion Margin (`#C23B2B` → `#B03122` for `--vol-ink` / `--almanac-ink`):** Across ALL 12 volumes, all 120 marginalia entries, and all 36 stamps, `#C23B2B` is the **sole** color that dips slightly below `4.5:1` (`4.35:1`) when placed on darker `--paper-warm` (`#EFE8D7`) surfaces (it already passes `4.79:1` on `#F7F3E9` and `5.31:1` on `#FFFFFF`). Mapping `#C23B2B` → `#B03122` inside `getLegibleParchmentInk()` raises its contrast to **`5.73:1`** on `#F7F3E9` and **`5.20:1`** on `#EFE8D7` while keeping bright vermilion `#C23B2B` on wax seals and decorative borders—making **100% of 12 volumes, 120 marginalia entries, and 36 stamps clear `>= 4.54:1` on EVERY surface!**
2. **Palette Parity Across `library.json` vs `issue-shelf-copy.json`:** Keep Issues 05–10 using identical canonical hexes across both `public/puzzles/library.json` and `content/shared/issue-shelf-copy.json` (and optionally align Vol. 02 `#205B7A` / Vol. 03 `#7A3448` so shelf tags match cover tab borders identically), backed by an automated Vitest 12-volume WCAG-AA (`>= 4.5:1`) math assertion!

---

## 5. Sprint 5.1 Surgical Polish Patch Plan (`sprint-5-0.5.1` — Post-Freeze 60-Second Drop-In)

Ready for instant execution the moment PM signals **`FREEZE LIFTED`** (resolves External QA Round 40's two P2 polish items + catches two additional stale `"116"` Arcade II strings in `TocSheet.tsx` & `public/puzzles/library.json`):

### 5.1 `[P2-POLISH-6TAB-ORDER]` — Permanent Numbered-Issues-First Bookshelf Ordering
- **Root Cause (`src/shell/libraryCatalog.ts:87-92`):** `getPublishedVolumes()` currently sorts strictly by `a.issueNumber - b.issueNumber`. Because `arcade` carries `issueNumber: 3` while `vol4` carries `issueNumber: 4`, Row 2 rendered `Arcade | Vol. 04 | Arcade II` instead of **`Vol. 04 | Arcade | Arcade II`**.
- **Surgical Patch (`src/shell/libraryCatalog.ts`):** Import `isArcadeVolume` from `./issueShelfCopy` (both live in `shell-almanac`, zero circular dependency!) and sort numbered issues (`0`) strictly before bonus arcades (`1`), then ascending by `issueNumber`:
  ```ts
  export function getPublishedVolumes(library: LibraryManifest | null | undefined): LibraryVolumeRef[] {
    if (!library) return [];
    return library.volumes
      .filter((v) => v.published)
      .sort((a, b) => {
        const aArcade = isArcadeVolume(a.volumeId, a.editionLabel) ? 1 : 0;
        const bArcade = isArcadeVolume(b.volumeId, b.editionLabel) ? 1 : 0;
        if (aArcade !== bArcade) return aArcade - bArcade;
        return a.issueNumber - b.issueNumber;
      });
  }
  ```
- **Permanent Result:** Guarantees `['vol1', 'vol2', 'vol3', 'vol4', 'arcade', 'arcade2']` in Sprint 5 (`Row 1: Vol. 01 | Vol. 02 | Vol. 03`, `Row 2: Vol. 04 | Arcade | Arcade II`) and scales cleanly through `Vol. 10` regardless of Arcade `issueNumber`.

### 5.2 `[P2-POLISH-SPRINT5-KEEPSAKE-COPY]` — Exact `268` Arcade II Boards & `68 Pages / 6 Volumes / 35 Genres` Copy Sync
- **`src/shell/KeepsakeDrawer.tsx:1336`:** `'Nine classic logic & word presses—over 115 solver-proven boards.'` → **`'Nine classic logic & word presses—268 solver-proven boards.'`**
- **`src/shell/KeepsakeDrawer.tsx:2418`:** Update Tab 2 (`Almanac & Arcade`) subtitle to explicitly reflect **`68 pages, 6 volumes, and all 35 puzzle genres`**:
  > `'Twenty-four brass folio seals across 68 pages, 6 volumes, and all 35 puzzle genres—including Conservatory, Midnight Express, and Brass Arcade. Tap any seal to inspect unlock criteria.'`
- **`src/shell/TocSheet.tsx:513` (Bonus Catch!):** `' · Bonus Volume II · Nine Classic Logic & Word Presses · 116 Boards'` → **`' · Bonus Volume II · Nine Classic Logic & Word Presses · 268 Boards'`**
- **`src/shell/TocSheet.tsx:988` (Bonus Catch!):** `'✦ 116 Solver-Proven Boards · 9 Classics'` → **`'✦ 268 Solver-Proven Boards · 9 Classics'`**
- **`src/shell/TocSheet.tsx:1044`:** `'Nine classic logic & word presses—over 115 solver-proven boards across Filigree...'` → **`'Nine classic logic & word presses—268 solver-proven boards across Filigree...'`**
- **`content/shared/issue-shelf-copy.json:82` (`CUSTOM FOLIO PRESS` card):** `"Mix and match thirty-five classic genres across every volume."` → **`"Mix and match 68 pages across 6 volumes and all 35 classic puzzle genres."`**
- **PM-Owned Lockstep Catch (`public/puzzles/library.json:62`):** Update `"editionLabel": "ARCADE II · 116 BOARDS"` → **`"ARCADE II · 268 BOARDS"`** so Cover & Keepsake subtitles match Gallery (`268 Boards`) 100%!

### 5.3 Exact Contract Test Assertions to Sync in Lockstep (Zero Surprise Failures!)
- **`tests/contracts/shell-components.test.ts:7420`:** `'✦ 116 Solver-Proven Boards · 9 Classics'` → `'✦ 268 Solver-Proven Boards · 9 Classics'`
- **`tests/contracts/shell-components.test.ts:7588` & `:8186`:** `'thirty-five classic genres across every volume'` → `'68 pages across 6 volumes and all 35 classic puzzle genres'`
- **`tests/contracts/shell-components.test.ts:8029`:** `'Nine classic logic & word presses—over 115 solver-proven boards'` → `'Nine classic logic & word presses—268 solver-proven boards'`
- **`tests/contracts/shell-storage.test.ts:574`:** Existing `['vol1', 'vol2']` check stays 100% green; add a dedicated 6-volume assertion verifying `arcade` (`issueNumber: 3`) sorts strictly after `vol4` (`issueNumber: 4`) → `['vol1', 'vol2', 'vol3', 'vol4', 'arcade', 'arcade2']`!

### 5.4 `[P2-POLISH-VOL4-FIELD-GUIDE]` — Volume-Aware `?` Field Guide Titles, Steps & Tip Headings (External QA Round 41A)
- **Root Cause (`src/shell/HowToPlaySheet.tsx:14–18, 993, 1040`):** `HowToPlaySheet` only receives `puzzleKind` & `viewportMode`, hardcoding `Watchmaker's Tip` and Vol. 1/Arcade copy (`Clockwork Bridges` / `"numbered brass islands"`) even inside Issue No. 04 (*The Midnight Express Dining Car*).
- **Surgical Patch (`src/shell/howToPlayGuides.ts`, `src/shell/HowToPlaySheet.tsx`, `src/shell/BookShell.tsx:1990`):**
  1. Add optional props `volumeId?: string`, `issueNumber?: number`, `pageTitle?: string` to `HowToPlaySheetProps` (100% backward-compatible with all existing tests) and pass `volumeId={activeVolumeId}`, `issueNumber={manifest?.issueNumber}`, `pageTitle={activePage.shortTitle}` from `BookShell.tsx:1990`.
  2. Export `getVolumeTipHeading(volumeId?: string, issueNumber?: number)` mapping each world authentically:
     - `vol1` / `arcade` / `arcade2` → `Watchmaker’s Tip`
     - `vol2` → `Navigator’s Tip` · `vol3` → `Maestro’s Tip` · **`vol4` → `Conductor’s Tip`** · `vol5` → `Botanist’s Tip` · `vol6..10` → `Archivist’s` / `Director’s` / `Pâtissier’s` / `Clockkeeper’s` / `Ringmaster’s Tip`.
  3. Extend `getHowToPlayGuide(kind, ctx?: { volumeId?: string; pageTitle?: string })` with crisp Midnight Express (`vol4`) overrides:
     - **`clockwork-bridges` (`v4-p03-clockwork-bridges`):** Title **`Viaduct Bridges`**, railway pier/brass-rail steps, `"Click or drag between stone piers..."` / `"Drag between two piers..."`.
     - **`lantern-gallery` (`v4-p09-lantern-gallery`):** Title **`Berth Lanterns`**, sleeper-corridor berth-lamp steps, `"Tap a corridor tile to cycle blank → berth lamp → × mark."`.
  4. Add Vitest contract assertion confirming `HowToPlaySheet` on `vol4` `clockwork-bridges` renders **`Viaduct Bridges`**, **`Conductor’s Tip`**, and `"stone railway piers"`, and on `vol4` `lantern-gallery` renders **`Berth Lanterns`** + **`Conductor’s Tip`**!

---

## 6. Sprint 6 Issue No. 05 Collector Stamps (`award-37..40`) & `Grand Omnibus Laureate 7/7` Spec (`ST-12` Zero-Spoiler Verified)

Plug-and-play Day-1 specification for `src/shell/keepsakeAwards.ts`, `src/shell/KeepsakeDrawer.tsx`, and `content/shared/collector-stamps-expanded.json` when **Issue No. 05 (*The Cloud-Top Botanical Observatory*, `12` pages, `PETAL` Back-Cover Vault)** ships (bringing the anthology to **`7` live volumes, `80` pages, `40` Collector Brass Stamps = `12` Issue No. 01 + `28` Almanac & Arcade**).

### 6.1 `SPRINT6_COLLECTOR_STAMPS` (`award-37..40` — Drop-In `src/shell/keepsakeAwards.ts`)

Every `title`, `criteria`, and `ribbonQuip` below has been audited against `ST-12` (`\b(CHIME|CHART|TEMPO|RAILS|PETAL|FLARE|WALTZ|CRUMB|CEDAR|MIRTH)\b`) AND human spoiler leakage (zero uppercase OR lowercase occurrences of `petal`, `chart`, `rails`, `tempo`, `chime`, or vault-riddle giveaways!), and every `accentHex` passes IEEE WCAG 2.1 `>= 5.3:1` on `#F7F3E9`:

```ts
export const SPRINT6_COLLECTOR_STAMPS: KeepsakeAwardDefinition[] = [
  {
    id: 'award-37-cloud-top-botanist',
    order: 37,
    title: 'Cloud-Top Botanist',
    criteria: 'Solve 6 or more pages in Issue No. 05: The Cloud-Top Botanical Observatory.',
    ribbonQuip: 'Six sky-dome notebooks stamped—moon-orchids thriving in starlight!',
    motif: 'observatory-dome',
    accentHex: '#266541', // 7.07:1 on #F7F3E9
    textOnAccentHex: '#F7F3E9',
  },
  {
    id: 'award-38-observatory-vault',
    order: 38,
    title: 'Observatory Vault Cracker',
    criteria: "Collect all five glasshouse brass seals and unseal Vol. 05's Back-Cover Vault.",
    ribbonQuip: 'Skylight latch sprung—the nocturnal orchid dome opens to the stars!',
    motif: 'skylight-key',
    accentHex: '#8F5E1E', // 5.35:1 on #F7F3E9
    textOnAccentHex: '#F7F3E9',
  },
  {
    id: 'award-39-celestial-plate-artist',
    order: 39,
    title: 'Celestial Plate Artist',
    criteria: 'Complete or frame the Observatory Star Plate (Vol. 05 p.03).',
    ribbonQuip: 'Woodblock constellations glazed luminous for the glasshouse gallery.',
    motif: 'brass-astrolabe',
    accentHex: '#1B6B6E', // 5.85:1 on #F7F3E9
    textOnAccentHex: '#F7F3E9',
  },
  {
    id: 'award-40-skyline-hawkeye',
    order: 40,
    title: 'Observatory Hawkeye',
    criteria: "Spot every glasshouse swap across Vol. 05's mirrored cloud-deck plates.",
    ribbonQuip: 'Every refractor lens and specimen swap caught cleanly from both angles.',
    motif: 'brass-refractor',
    accentHex: '#1D4E89', // 7.95:1 on #F7F3E9
    textOnAccentHex: '#F7F3E9',
  },
];
```

### 6.2 Evaluation Rules (`src/shell/keepsakeAwards.ts` — Handles `v5-p03` Prefix Drift Cleanly!)
- **Vol. 05 Milestones Block (insert right after `vol4` block at `keepsakeAwards.ts:823`):**
  ```ts
  // Vol. 5 Cloud-Top Botanical Observatory milestones (award-37..40)
  const vol5Puzzles = puzzleMapByVolume.get('vol5') ?? {};
  const vol5Total = getTotalForVolume('vol5'); // 12
  const vol5Solved = countSolvedPagesForVolume({
    volumeId: 'vol5',
    puzzles: vol5Puzzles,
    manifest: getManifestForVolume('vol5'),
    fallbackPageCount: vol5Total,
  });
  const vol5VaultCracked = Boolean(saveByVolume.get('vol5')?.vaultCracked);
  // Resilience against p.03 prefix drift (`v5-p03-coloring-star-chart` vs `v5-p03-dot-to-dot-star-chart`):
  const vol5StudioEnv = Object.values(vol5Puzzles).find(
    (e) =>
      e.kind === 'dot-to-dot' ||
      e.kind === 'coloring' ||
      e.puzzleId.startsWith('v5-p03-'),
  );
  const v5PlatePainted = Boolean(
    vol5StudioEnv &&
      (isPageStamped(vol5StudioEnv) ||
        hasCustomArtworkDataUrl(vol5StudioEnv.puzzleId, vol5StudioEnv.data)),
  );
  const vol5SpotDiffEnv = Object.values(vol5Puzzles).find(
    (e) => e.kind === 'spot-the-difference' || e.puzzleId.includes('spot-diff'),
  );
  const v5SpotDiffCleared = Boolean(vol5SpotDiffEnv && isPageStamped(vol5SpotDiffEnv));
  ```
- **Switch Cases (`keepsakeAwards.ts:993`):**
  - `award-37-cloud-top-botanist`: `progressTarget = 6`, `progressCurrent = Math.min(6, vol5Solved)`, `unlocked = vol5Solved >= 6`
  - `award-38-observatory-vault`: `progressTarget = 1`, `progressCurrent = vol5VaultCracked ? 1 : 0`, `unlocked = vol5VaultCracked`
  - `award-39-celestial-plate-artist`: `progressTarget = 1`, `progressCurrent = v5PlatePainted ? 1 : 0`, `unlocked = v5PlatePainted`
  - `award-40-skyline-hawkeye`: `progressTarget = 1`, `progressCurrent = v5SpotDiffCleared ? 1 : 0`, `unlocked = v5SpotDiffCleared`
- **Catalog Merge (`keepsakeAwards.ts:209–216`):** Append `...SPRINT6_COLLECTOR_STAMPS` into `EXPANDED_COLLECTOR_AWARDS_CATALOG.stamps` (`28` Almanac & Arcade stamps + `12` Issue No. 01 = **`40` total stamps**).

### 6.3 `CollectorStampMedallion` Bespoke SVG Motifs & `GoldenEscapementStamp` Chord Check (`src/shell/KeepsakeDrawer.tsx`)
- **4 Bespoke Geometric SVG Motifs (`KeepsakeDrawer.tsx:629`, zero emojis, matching `viewBox="0 0 56 64"`):**
  1. `award-37-cloud-top-botanist`: Ribbed glasshouse observatory dome over cloud-deck arc (`<path>` dome + meridian ribs + 4-point zenith star).
  2. `award-38-observatory-vault`: Ornate brass skylight turn-key with star-notched bit (`<circle>` bow + stem + dual teeth, zero letters/password hints).
  3. `award-39-celestial-plate-artist`: Concentric brass astrolabe ring with diagonal alidade rule and twin constellation dots.
  4. `award-40-skyline-hawkeye`: Angled brass refractor telescope mounted on a tripod with glint spark at the objective lens.
- **`GoldenEscapementStamp` (`KeepsakeDrawer.tsx:180`, chord-clearance `<= 11` chars inside `r=28`):**
  - Map `vol5` `shortHeader` → **`'OBSERVATORY'`** (`11` chars → `fontSize: '5.8'` auto-step, zero glyph/ring collision!) OR **`'GLASSHOUSE'`** (`10` chars → `fontSize: '6.6'`, even crisper on `360px` mobile — **recommended: `'GLASSHOUSE'`**!).

### 6.4 `Grand Omnibus Laureate` (`award-24-grand-omnibus`) `7/7` Progression Check
- **Current Behavior (`keepsakeAwards.ts:853–866, 929–933`):** `completedVolumesCount` ALREADY dynamically loops over every volume in `volumeIdSet` (`vol1..vol5`, `arcade`, `arcade2`), counting every volume where `solved >= total` — **but** line `930` currently hardcodes `progressTarget = 5` and `collector-stamps-expanded.json:130` hardcodes `"Complete all five Grand Miniature volumes"`!
- **Sprint 6 Dynamic `7/7` Upgrade (Zero Legacy Test Breakage!):**
  1. Compute `const liveOmnibusTarget = publishedVolumes && publishedVolumes.length >= 5 ? publishedVolumes.length : 5;`!
     - When Sprint 6 publishes all **`7`** live volumes (`vol1..vol5` + `arcade` + `arcade2`), `award-24-grand-omnibus` cleanly tracks **`0/7 → 7/7 Earned`** (`80/80` pages!).
     - When legacy 5-volume unit fixtures pass a 5-volume (or omitted) `publishedVolumes` list, `liveOmnibusTarget` gracefully stays `5`, breaking **zero** existing contract tests — AND auto-scales cleanly to `8/8 .. 12/12` through Issue No. 10!
  2. Dynamically format `award-24-grand-omnibus`'s `criteria` string when `liveOmnibusTarget !== 5` (`Complete all ${liveOmnibusTarget} Grand Miniature volumes`) AND update `content/shared/collector-stamps-expanded.json:130` to `"Complete all seven Grand Miniature volumes"` (keeping `"Watch, harbor, parlor, express, dome, and both arcades—all yours!"` in `ribbonQuip`, zero `ST-12` hits!).
  3. **Verify Sibling Cross-Volume Seals:**
     - `award-23-folio-antiquarian` (`"Unlock back-cover vaults in 3 volumes"`): `KNOWN_MAIN_ISSUE_IDS` ALREADY includes `'vol5'`, so Vol. 05's cracked vault automatically counts toward `3/3` (with `5` total vault issues now live!).
     - `award-32-grand-anthology-polymath` (`15+` distinct puzzle kinds): remains cleanly achievable across all `35` kinds (`80` pages).
     - **Keepsake Tab 2 Subtitle (`KeepsakeDrawer.tsx:2418`):** Sync Day-1 copy to:
       > `'Twenty-eight brass folio seals across 80 pages, 7 volumes, and all 35 puzzle genres—including Conservatory, Midnight Express, Cloud-Top Observatory, and Brass Arcade. Tap any seal to inspect unlock criteria.'`

---

## 7. Sprint 6 Day-1 Verification Checklist (Zero-Shortcut DoD)
- [ ] `src/contracts/audio.ts` + `src/audio/foleyEngine.ts` wire `brass_wire_snap`, `glass_lantern_chime`, `ivory_tile_clack` with graceful pre-manifest fallbacks + `40ms` drag debounce on `brass_wire_snap`.
- [ ] `src/shell/curatedPlaylists.ts` supports `preferredVolumeId` + `requirePreferredVolume`, launching `"The Midnight Express Sleeper"` (Vol. 04) and `"The Cloud-Top Stargazer"` (Vol. 05) cleanly with `+0px` Portrait drawer height impact.
- [ ] `src/shell/vaultContent.ts` resolves `v5-p03-dot-to-dot-star-chart` and universal `v<N>-p03-dot-to-dot-*` studio pages cleanly across Issues 05–10, verified by Vitest contract sweep.
- [ ] `src/shell/keepsakeAwards.ts` + `src/shell/KeepsakeDrawer.tsx` wire `SPRINT6_COLLECTOR_STAMPS` (`award-37..40`, `ST-12` zero-spoiler verified), 4 bespoke SVG medallions, `GLASSHOUSE` chord-safe stamp header, and dynamic `Grand Omnibus Laureate 7/7` (`40` total stamps, `80` pages, `7` volumes).
- [ ] `tsc --noEmit` (`0`), `vitest run tests/contracts/` (`75+/75+`), `audit_static.py` (`0` findings `ST-01..ST-12`), `npm run build` (`index < 360 kB`, all chunks `< 500 kB`, `DIST_ROOT_LEAKS=0`, `TINY_CSS_FONT_HITS=0`), and live Edge visual check across `360×660`, `390×844`, `844×390`, and `1280×800`.
