# SPRINT 5 UI POLISH PLAN — ISSUE NO. 04 (*THE MIDNIGHT EXPRESS DINING CAR*) & 6–10 VOLUME SCALING

**Author:** UI Director (`dceb3527-125e-4a39-a918-4c1cb2df6415`)  
**Status:** Pre-Staged Blueprint (Authored During Sprint 4 Gold Freeze — Zero `src/`/`tests/`/`public/`/`content/` Edits)  
**Target Milestone:** Sprint 5 (`sprint-5-0.5.0`) — 6-Volume Collector Anthology (`Vol. 01..04`, `Arcade`, `Arcade II`), `36` Collector's Brass Stamps, Zero-Spoiler `RAILS` Back-Cover Vault, & Permanent `< 500 kB` Chunk Headroom through Issue No. 10.

---

## 1. 6-Volume Collector Shelf Ergonomics (`Vol. 01..04`, `Arcade`, `Arcade II`)

When Issue No. 04 (*The Midnight Express Dining Car*) publishes alongside `Vol. 01–03`, `Arcade`, and `Arcade II`, the anthology shelf reaches **6 live volumes** (`~795–830px` cumulative tab strip width at `~128px/tab`). Right now (`src/styles/book.css:1070–1204`), `.fb-volume-switcher-shell[data-scrollable='true']::after` paints a static right-edge feather whenever `publishedVolumes.length >= 4`, with no left-edge feather and no mouse-friendly scroll affordance on Desktop Cover (`~540px` book width).

### Viewport-by-Viewport Blueprint (Mobile Portrait FIRST → Landscape SECOND → PC THIRD)

| Viewport | Visible Width | 6-Volume Behavior & Ergonomic Upgrades |
| :--- | :--- | :--- |
| **Mobile Portrait (`360×660`, `390×844`)** | `336–366px` (~2.6–2.9 tabs visible) | Keep single-row `44×44px` tactile scroll-snap strip (`scroll-snap-type: x proximity`, `scroll-padding-inline: 14px`). Upgrade `CoverView.tsx` & `TocSheet.tsx` with **bidirectional scroll-edge tracking** (`data-can-scroll-left`, `data-can-scroll-right` driven by `onScroll` + `ResizeObserver`) so a subtle cotton-rag feather appears ONLY on edges with hidden offscreen volumes (left feather appears as soon as `scrollLeft > 4`; right feather disappears at `scrollLeft + clientWidth >= scrollWidth - 4`). Center active tab cleanly via `scrollIntoView({ block: 'nearest', inline: 'center', behavior: reducedMotion ? 'auto' : 'smooth' })`. Preserve Cover touch-swipe guard (`.fb-volume-switcher-shell` pointerdown exclusion) so horizontal shelf swipes NEVER trigger accidental Vol. 01 cover peel! |
| **Mobile Landscape (`844×390`)** | `~780–808px` (6 tabs sit right at the overflow threshold) | Tighten `[data-overflow-shelf='true']` tab gap from `8px` → `6px` and horizontal padding to `2px 8px 2px 4px`, keeping every tab `>= 44×44px` tap height. Attach subtle frameless brass `‹` / `›` nudge buttons (`.fb-vol-shelf-nudge`, `36×44px` visual / `44×44px` tap target, zero boxy backgrounds) ONLY when `canScrollLeft` or `canScrollRight` is true. |
| **PC / Desktop (`1280×800+`)** | Cover folio `~540px` (**overflows at 6 vols!**); Gallery `~1040px` (fits 6 vols; overflows at 8+ vols) | Desktop mouse users cannot easily swipe horizontally. Add (a) clean `‹` / `›` frameless brass ink arrows pinned to the left/right fade edges of `.fb-volume-switcher-shell` ONLY when `scrollWidth > clientWidth + 2`, and (b) gentle horizontal `onWheel` translation (vertical scroll wheel over an overflowing switcher scrolls horizontally by `deltaY` without hijacking page scroll when not overflowing). Never show the right-edge feather when all tabs fit inside `clientWidth`! |

### Zero-Wrap 1-Line Almanac Short Subtitles (`Vol. 01..10`)
Extend `formatAlmanacShortSubtitle()` in `src/shell/KeepsakeDrawer.tsx` so every Almanac Progress Ledger row stays a crisp, balanced 1-liner on `360×660` & `390×844` Portrait:
- `vol1` → `Pocket Watch`
- `vol2` → `Archipelago`
- `vol3` → `Conservatory`
- `vol4` → `Dining Car` (or `Midnight Express`)
- `vol5` → `Botanical Dome`
- `vol6` → `Sunken Library`
- `vol7` → `Cloud Ballroom`
- `vol8` → `Boulangerie`
- `vol9` → `Cedar Pagoda`
- `vol10` → `Grand Carnival`
- `arcade` → `Brass Arcade`
- `arcade2` → `Brass Arcade II`

---

## 2. Issue No. 04 (*The Midnight Express Dining Car*) Vault & Marginalia Hookup Audit

Read-only inspection of `content/vol4/margin-reactions-and-vault.json`, `public/puzzles/vol4/`, and `src/shell/vaultContent.ts` revealed **4 concrete pre-launch hookup items** to seal cleanly on Day 1 of Sprint 5:

1. **Back-Cover Vault (`vol4-midnight-express-vault`, already wired into `VOL4_MARGINALIA_AND_VAULT`):**
   - **Vault Title:** *The Conductor's Back-Cover Vault*
   - **Dial & Answer:** `scrambledDialOrder: ["L", "S", "R", "A", "I"]` → answer `RAILS` → unlocks `GOLDEN TICKET` epilogue stamp + `CHIEF CONDUCTOR 12/12` full-issue honors.
   - **Five Brass Seal Source Pages:** `v4-p01-mini-crossword` (`R`), `v4-p03-clockwork-bridges` (`A`), `v4-p04-nonogram` (`I`), `v4-p05-wordle` (`L`), `v4-p06-connections` (`S`).
   - **Strict Anti-Spoiler Law (`ST-12`):** ZERO locked stamps, subtitles, shelf teasers, or UI copy may contain `RAILS` (or any of the 10 vault passwords: `CHIME, CHART, TEMPO, RAILS, PETAL, FLARE, WALTZ, CRUMB, CEDAR, MIRTH`).

2. **Page-ID Aliasing & Missing Marginalia Gaps Caught Early:**
   - **Gap A (`v4-p10-cross-wordle` mismatch):** `public/puzzles/vol4/` ships `v4-p10-cross-wordle.json`, whereas `content/vol4/margin-reactions-and-vault.json` defines `v4-p10a-cross-wordle-dining` and `v4-p10b-cross-wordle-sleeper`. Add `'v4-p10-cross-wordle': 'v4-p10a-cross-wordle-dining'` in `PAGE_ID_ALIASES` (`src/shell/vaultContent.ts`) so solving p.10 triggers its `PLATED` Royal Pocket Press reaction cleanly!
   - **Gap B (`v4-p13-rebus` missing marginalia):** `public/puzzles/vol4/v4-p13-rebus.json` exists on disk, but `content/vol4/margin-reactions-and-vault.json` has no `v4-p13-rebus` entry yet. Add a crisp 1-line `Royal Pocket Press` reaction (`stampLabel: "DECODED"`, `<= 66` chars) when Sprint 5 opens.
   - **Gap C (`v4-p02-spot-diff` & `v4-p12-coloring-route-plate`):** Currently listed under `bonusReplayMarginalia` in `content/vol4/margin-reactions-and-vault.json`. Verify `findPageMarginalia()` resolves `bonusReplayMarginalia` (or promote both into `pageMarginalia` once Art delivers Vol. 4's Ultra-HD plates and `public/puzzles/vol4/manifest.json` locks final page count) and sync `fullIssueHonors.requiredPages` + `DEFAULT_ISSUE_PAGE_COUNTS.vol4` to match `manifest.pages.length`.

3. **Verified Cover Registration (`src/shell/issueShelfCopy.ts` & `content/shared/issue-shelf-copy.json`):**
   - Once Art delivers `public/assets/art/vol4-cover.webp`, register `'vol4-cover-midnight-express': './assets/art/vol4-cover.webp'` in `VERIFIED_SHELF_COVERS`.
   - Append Issue No. 04 (`id: 'issue-04-midnight-express'`, `accentHex: '#1D4E89'`, `availability: 'sprint5-live'`) to `content/shared/issue-shelf-copy.json` so `getIssueShelfEntry(4)` powers the Cover, Keepsake Master Certificate postscript, and Collector Shelf cleanly.

---

## 3. Issue No. 04 Collector's Brass Stamps Expansion (`32 → 36`, `award-33..36`)

Expand `SPRINT5_COLLECTOR_STAMPS` in `src/shell/keepsakeAwards.ts` (appended into `EXPANDED_COLLECTOR_AWARDS_CATALOG` → Tab 2 `Almanac & Arcade` grows cleanly from `20` → `24` stamps; anthology total `12 + 24 = 36` engraved brass seals). Every stamp uses live `vol4` save evaluation, bespoke geometric SVG horological medallions in `KeepsakeDrawer.tsx`, zero OS emojis, and **strictly zero vault password spoilers (`ST-12` verified)**:

| Order & Canonical ID | Display Title (`<= 26` chars) | Unlock Criteria (Spoiler-Free!) | Live Save Trigger (`evaluateExpandedCollectorAwards`) | Bespoke Engraved SVG Medallion Motif | Accent Ink |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`33`** `award-33-express-conductor` | **Midnight Express Conductor** | Solve 6 or more pages in Issue No. 04: The Midnight Express Dining Car. | `vol4Solved >= 6` (`progressCurrent: min(6, vol4Solved)`, label `X/6`) | Wing-crested brass conductor's cap above a miniature twin-tone steam whistle | `#1D4E89` |
| **`34`** `award-34-dining-car-vault` | **Dining Car Vault Cracker** | Collect all five express brass seals and unseal Vol. 04's Back-Cover Vault. | `Boolean(saveByVolume.get('vol4')?.vaultCracked)` | Perforated Art-Deco golden express ticket flanked by brass punch notches | `#8F5E1E` |
| **`35`** `award-35-art-deco-plate-artist` | **Art Deco Plate Artist** | Complete or frame the Midnight Express Route Plate (Vol. 04 Studio). | `vol4` coloring/dot-to-dot page (`v4-p*-coloring*` or `kind === 'coloring' \| 'dot-to-dot'`) stamped OR has `artworkDataUrl` / `freeFramed` | Symmetrical Art-Deco sunburst arch framed in leaded brass stained-glass ribs | `#1B6B6E` |
| **`36`** `award-36-express-hawkeye` | **Express Hawkeye** | Spot every dining-car swap on Vol. 04's mirrored brass plates. | `vol4` spot-the-difference page (`v4-p02*` or `kind === 'spot-the-difference'`) `isPageStamped(env)` | Domed silver dining cloche inspected through a watchmaker's magnifying loupe | `#C23B2B` |

*Anti-Spoiler Verification:* None of `award-33..36` (`id`, `title`, `criteria`, `ribbonQuip`) contain `CHIME`, `CHART`, `TEMPO`, `RAILS`, `PETAL`, `FLARE`, `WALTZ`, `CRUMB`, `CEDAR`, or `MIRTH`.  
*Detail-Slip Copy (`ribbonQuip`, `<= 58` chars):*
- `award-33`: `"Six dining-car stations stamped—full steam through the pass!"`
- `award-34`: `"Brass brake clasp sprung—your golden express ticket shines!"`
- `award-35`: `"Art-Deco Alpine route plate glazed crisp for the parlor car."`
- `award-36`: `"Every silver cloche and goblet swap caught across both views."`

---

## 4. Scaling Audit: `KeepsakeDrawer`, `HowToPlaySheet`, `TocSheet` & Bundle Budget (6–10 Issues)

### A. `KeepsakeDrawer` Ergonomics at 6–10 Published Issues (`8–12` Total Volumes)
1. **Collapsible Compact Almanac Ledger (`> 6` volumes):**
   - At 5–6 volumes, all rows fit in `~290–340px` cleanly above the Back-Cover Vault.
   - Once the library exceeds `6` published volumes (`Vol. 01..05+` + both Arcades), 10–12 stacked ledger rows would bury the Back-Cover Vault & Collector Stamps far below the fold.
   - **Plan:** Keep the **Grand Anthology Progress Bar** pinned at the top, display the **Active Volume + 4 closest/in-progress volumes** by default when `volumes.length > 6`, and mount a frameless hairline toggle **`Show All N Volumes ▾`** (`>= 44px` tap target, zero pill boxes) to expand the full list on demand.
2. **Collector's Brass Stamps Tab Scalability (`36 → 60+` stamps):**
   - `36` stamps (`12` Issue 01 + `24` Almanac & Arcade) still fits comfortably in the 2-tab collector cabinet.
   - At `>= 40` stamps (Sprint 6 / Issue No. 05+), upgrade the stamp tab bar cleanly to **3 contextual editorial tabs**:
     - **`This Issue`** (shows stamps tied directly to `activeVolumeId` — e.g. Vol. 01's 12, Vol. 03's 5, Vol. 04's 4 — instant feedback right after solving a page!)
     - **`Anthology & Arcade`** (cross-volume & Arcade I/II milestones)
     - **`All Seals (X/N)`** (complete chronological cabinet with an inline underline filter `All | Earned | Remaining` so collectors hunting missing brass seals never scroll past 35 unlocked ones).
3. **Cross-Volume Hand-Colored Keepsakes Grid:**
   - Once a player frames `> 4` hand-colored plates across Vols. 1–10 (Sun-Moth, Airship, Jellyfish, Dragonfly, Route Plate, etc.), switch `.fb-framed-portfolio-list` to a crisp 2-column (Portrait) / 3-column (Desktop) matted exhibition layout with `decoding="async"` so Keepsake open stays instant (`< 16ms`).

### B. `HowToPlaySheet` & Locked 35-Engine SVG Integrity
1. **Promote Intra-SVG `getBBox()` Clip Guard to All 35/35 Diagrams:**
   - Our Sprint 4 live Edge visual audit proved DOM `getBoundingClientRect()` misses clipped SVG `<text>` nodes inside `viewBox="0 0 280 86"` (catching & sealing 8 clipped Sprint 4 captions + 7 tight Sprint 1–3 captions).
   - In Sprint 5, add an automated Playwright assertion iterating all **35/35** `PuzzleKind` Field Guides verifying every SVG `<text>` satisfies `bbox.x >= 1 && bbox.x + bbox.width <= viewBoxWidth - 1` across `360×660` Portrait and `1280×800` Desktop (both Standard and High Contrast Ink).
2. **Zero New Engines `#36+` Guarantee:**
   - Roster remains permanently locked at **35 canonical engines** — `HowToPlaySheet.tsx`, `howToPlayGuides.ts`, `genreTheme.ts`, and `puzzleArtwork.tsx` require zero structural expansion for Issues 04–10.

### C. `TocSheet` Custom Folio (`Pick ▾`) at 65–130+ Live Pages
1. **`Unsolved First` Toggle in `All Issues (N)` View:**
   - At 6 volumes (`~64–65` pages) scaling toward 10+ volumes (`~130+` pages), scrolling past stamped puzzles inside a curated playlist or multi-volume genre pick creates mobile friction. Add a clean frameless underline toggle **`Hide Stamped`** (`>= 44px` tap target) inside `.fb-custom-panel` so casual adult players jump straight to fresh pages.
2. **Coordinate 35-Game Omnibus Tour:**
   - `formatCuratedPlaylistTitle()` already syncs `"The Grand N-Game Omnibus"` dynamically from resolved page count. Coordinate with Writer Director in Sprint 5 to include `#31–#35` (`clockwork-skyscrapers`, `starlight-battle`, `clockwork-tectonic`, `brass-hitori`, `brass-nurikabe`) in `playlist-grand-30-game-omnibus` (or a sibling playlist) so players can launch a single 35-game anthology tour straight from `Pick ▾`.

### D. Preemptive Vite Bundle Budget Protection (`< 500 kB` Permanent Headroom)
- **Current Sprint 4 Baseline:** `dist/assets/index-*.js` is **`458.04 kB`** (`41.96 kB` below Vite's `500 kB` warning limit).
- **Risk at Sprint 5–10:** Adding Vol. 4–10 shelf/stamp metadata + `award-33..60` SVG medallions directly into the main entry chunk could push `index` past `485–500 kB`.
- **Clean Sprint 5 Split (`vite.config.ts`):** Extract secondary modal sheets and anthology reference catalogs (`KeepsakeDrawer.tsx`, `HowToPlaySheet.tsx`, `sprint4DiagramsPrestage.tsx`, `keepsakeAwards.ts`, `vaultContent.ts`, `content/vol*/margin-reactions-and-vault.json`) into a dedicated `shell-almanac` chunk (or `React.lazy` on `KeepsakeDrawer` & `HowToPlaySheet`).
  - **Projected Result:** Main `index` chunk drops from `458 kB` → **`~290–310 kB`**, `shell-almanac` lands at **`~160–185 kB`**, guaranteeing **`> 190 kB` permanent chunk headroom** through Issue No. 10 with zero perceptible modal latency!

---

## 5. Sprint 5 Binary Definition of Done (UI Scope)
1. **6-Volume Shelf & Almanac Torture Audit (`360×660`, `390×844`, `844×390`, `1280×800`, Std + High Contrast):** Bidirectional edge feathers, desktop `‹`/`›` arrows on overflow, zero clipped tabs, zero accidental cover swipe on shelf drag, 1-line `Vol. 04 · Dining Car` Almanac row, `0` console errors.
2. **36 Collector's Brass Stamps (`award-01..36`):** `ST-12` PASS (`0` vault password leaks across all 36 stamps), live Vol. 4 solve/vault/art/spot-diff unlock tests green, visually verified unlocked & locked SVG medallions via live Edge screenshots.
3. **Vol. 4 `RAILS` Vault & Marginalia Complete:** Every page in `public/puzzles/vol4/manifest.json` resolves a crisp Royal Pocket Press reaction (zero alias misses on `v4-p10-cross-wordle` or `v4-p13-rebus`), `vol4-cover.webp` registered in `VERIFIED_SHELF_COVERS`.
4. **35/35 SVG `getBBox()` Clip Lock + `< 500 kB` Chunks:** Zero clipped `<text>` elements across all 35 Field Guides; every `dist/assets/*.js` chunk `< 500 kB` (`index <= 350 kB` after `shell-almanac` split); `audit_static.py` `TOTAL FINDINGS: 0 (P0=0, P1=0)`.
