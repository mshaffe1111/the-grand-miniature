# SPRINT 6 — 7-VOLUME COVER SHELF & ISSUE NO. 05 UI ARCHITECTURE BLUEPRINT

**Author:** UI Director (`dceb3527-125e-4a39-a918-4c1cb2df6415`)  
**Status:** Freeze-Safe Design & Math Blueprint (Zero `src/` / `tests/` / `public/` / `content/` Edits)  
**Target Milestone:** Sprint 6 (`sprint-6-0.6.0`) — **7 Live Volumes** (`Vol. 01`, `Vol. 02`, `Vol. 03`, `Vol. 04`, `Vol. 05`, `Arcade`, `Arcade II`), scaling cleanly through **12 Volumes** (`Vol. 01..10` + `Arcade` + `Arcade II`) without ever rewriting the shelf again.

---

## 1. Rule-of-5 Evaluation & Pre-Mortem (Why Naive 7-Vol Layouts Break)

Before locking CSS geometry, we evaluated 5 distinct 7-volume layouts against our non-negotiable Mobile-First North Star (`360×660` Portrait Tight → `390×844` Portrait → `844×390` Landscape → `1280×800` Desktop, `>= 44×44px` tap targets, `>= 13px` typography, `0px` clipping, zero hero-art smothering):

| # | Candidate Architecture | `360×660` Pixel Math & Ergonomics Verdict | Decision |
|---|---|---|---|
| 1 | **3-Row Stacked Grid (`3 + 3 + 1`)** | `3 × 44px + 8px = 140px` vertical bite (`21%` of `660px` Cover!); lonely orphan tab on Row 3 collides with *The Cloud-Top Botanical Observatory* artwork. | **KILL** |
| 2 | **4-Column Dense Grid (`4 + 3`)** | Inner width `332px` → `(332 - 12)/4 = 80px`/tab. `"Arcade II"` at `13px` bold (`66px`) + `18px` thumb + `12px` pad/gap = **`96px > 80px`** → guaranteed mid-word clip! | **KILL** |
| 3 | **Collapsed Dropdown (`Issues (7) ▾`)** | Hides the tactile miniature-cover shelf and instant completion tallies; adds an extra tap tax on every issue switch. | **KILL** |
| 4 | **Single-Row Horizontal Scroll Strip Everywhere** | Frees `+47px` on Portrait, *but* hides `Vol. 04`, `Vol. 05`, `Arcade`, and `Arcade II` off-screen behind a single rail—making Bonus Arcades feel buried. | **KILL** |
| **5** | **🏆 Two-Tier Issues + Arcades Shelf (`>= 7` vols)** | **Portrait (`360/390`):** Row 1 horizontal scroll-snap Issues rail (`Vol. 01..05`, 3.2–3.4 tabs visible with right peek + directional brass feather) + Row 2 pinned `50/50` `Arcade \| Arcade II` (`91px` total — **100% identical** vertical footprint to Sprint 4/5!). **Landscape (`844×390`):** **ALL 7/7** fit in ONE zero-scroll `1×7` row (`638px / 796px`). **Desktop Cover (`1280×800`):** **ALL 7/7** fit simultaneously (`5×1` Issues + `2×1` Arcades, zero scroll!). | **BUILD** |

### Pre-Mortem (5 Failure Modes Designed Out Upfront)
1. **Orphan Row / Hero Cover Occlusion:** Locking Portrait & Desktop Cover to an exact **`91px` 2-row ceiling** preserves our proven `padding-top: 122px/126px` Cover daylight across Issues 01–10.
2. **Hidden Scrollable Rail ("Where did Vol. 05 go?"):** On `360px` & `390px` Portrait Row 1, sizing Issue tabs at `flex: 0 0 102px` (`360px`) / `108px` (`390px`) intentionally leaves a **~24px–32px visible edge peek** of the 4th Issue (`Vol. 04`) under a soft warm-parchment right feather (`data-can-scroll-right="true"`), plus automatic `scrollIntoView({ inline: 'nearest' })` whenever the active volume sits in slot 4+.
3. **`844×390` Landscape Single-Row Squeeze (`799px > 796px`):** Switching Landscape `7`-volume tabs from 1-line horizontal copy (`119px` wide) to our crisp **stacked 2-line copy inside `44px` height** (`Vol. 05` over `0/12`, `84–99px` wide) slashes total row width from `799px` → **`638px`** inside `796px` (`158px` spare margin, zero wrap, zero scroll!).
4. **High-Contrast Mode Active Tab Ambiguity:** Carry forward Sprint 5's `inset 0 -3px 0 var(--ink)` + `var(--paper-warm)` active-tab treatment AND swap parchment scroll feathers to pure `--paper` (`#FFFDF8`) in `[data-high-contrast='true']`.
5. **Almanac Ledger Vertical Bloat (`7–12` rows in Keepsake):** Auto-collapse Keepsake's Almanac Ledger above 6 entries with a frameless `Show All N Volumes ▾` underline toggle (keeping the active volume + top 5 always visible!).

---

## 2. Exact 4-Viewport Pixel Geometry Contract (7 Volumes: `Vol. 01..05` + `Arcade` + `Arcade II`)

| Viewport | Container Width | Shelf Structure (`data-vol-count="7"`) | Tab Dimensions | Row Height | Total Width Used | Overflow / Clip |
|---|---|---|---|---|---|---|
| **Portrait Tight `360×660`** | `332px` inner | **Row 1 (Issues):** Scroll-snap rail (`Vol. 01..05`), `flex: 0 0 100px`, `gap: 4px`, stacked copy (`3.15` tabs visible + right peek) <br> **Row 2 (Arcades):** 2-col grid (`Arcade` \| `Arcade II`), `164px` each | `100×44px` (Row 1) <br> `164×44px` (Row 2) | `91px` (`44 + 3 + 44`) | Contained (`0px` page overflow) | `0` clipped glyphs |
| **Portrait `390×844`** | `362px` inner | **Row 1 (Issues):** Scroll-snap rail (`Vol. 01..05`), `flex: 0 0 106px`, `gap: 5px`, stacked copy (`3.25` tabs visible + right peek) <br> **Row 2 (Arcades):** 2-col grid (`Arcade` \| `Arcade II`), `178px` each | `106×44px` (Row 1) <br> `178×44px` (Row 2) | `91px` | Contained (`0px` page overflow) | `0` clipped glyphs |
| **Landscape `844×390`** | `796px` inner | **Single `1×7` Row:** `Vol. 01..05` (`84px` each) + `1px` brass group divider (`9px`) + `Arcade` (`80px`) + `Arcade II` (`99px`), stacked 2-line copy | `80–99px × 44px` | `44px` | **`638px / 796px`** (`158px` spare!) | `0px` scroll, **ALL 7/7 visible** |
| **Desktop Cover `1280×800`** | `536px` book sheet | **Row 1 (Issues):** `5`-col grid (`Vol. 01..05`), stacked 2-line copy (`104px` each) <br> **Row 2 (Arcades):** `2`-col grid (`Arcade` \| `Arcade II`), inline 1-line copy (`266px` each) | `104×44px` (Row 1) <br> `266×44px` (Row 2) | `91px` | **`536px / 536px`** | `0px` scroll, **ALL 7/7 visible** |
| **Desktop Gallery `1280×800`** | `1080px` spread | **Single `1×7` Row:** inline 1-line copy + `1px × 22px` brass `.fb-volume-group-rule` between `Vol. 05` and `Arcade` | `104–120px × 44px` | `44px` | **`~800px / 1080px`** | `0px` scroll, **ALL 7/7 visible** |

### Scaling Beyond 7 Volumes (`8–12` Volumes: Issues No. 06–10)
- **Portrait (`360×660`, `390×844`):** Identical Two-Tier structure! Row 1 scrolls cleanly through `Vol. 01..10`; Row 2 keeps `Arcade | Arcade II` pinned in 1 tap.
- **Desktop Cover (`536px`) at `8+` volumes (`6+` numbered Issues):** Row 1 upgrades seamlessly from a 5-col grid to a smooth horizontal scroll rail with frameless `‹` / `›` antique-brass edge buttons (`44×44px`, mounted ONLY when `canScrollLeft` / `canScrollRight` is true!) + mouse-wheel horizontal mapping (`onWheel` translating vertical wheel to `scrollLeft`).
- **Landscape (`844×390`) at `8+` volumes:** Uses the same single horizontal rail with bidirectional scroll-edge feathers (`data-can-scroll-left` / `data-can-scroll-right`) + `scroll-snap-type: x proximity` so active issues snap cleanly into view.

---

## 3. Clean Implementation Contract (Zero Split-Brain DOM)

### A. Partitioning Helper (Shared by `CoverView.tsx` & `TocSheet.tsx`)
Partition `publishedVolumes` cleanly into two semantic groups using our existing canonical `isArcadeVolume(vol.volumeId, vol.editionLabel)`:
- `numberedIssueVolumes`: all non-arcade volumes sorted by `issueNumber` ascending (`Vol. 01`, `Vol. 02`, `Vol. 03`, `Vol. 04`, `Vol. 05`...).
- `arcadeVolumes`: all bonus arcade volumes (`Arcade`, `Arcade II`).
- When `publishedVolumes.length <= 6`: preserve the existing single-`<nav>` `3×2` (or `3+2`) grid 100% untouched!
- When `publishedVolumes.length >= 7`:
  - On Portrait & Desktop Cover: render `data-shelf-tier="two-tier"` with `.fb-volume-tier-issues` (Row 1 horizontal scroll rail on Portrait / 5-col grid at `5` issues on Desktop Cover) and `.fb-volume-tier-arcades` (Row 2 pinned `2`-col grid).
  - On Landscape & Desktop Gallery: render single-row `data-shelf-tier="single-grouped"` with `<span className="fb-volume-group-rule" aria-hidden="true" />` separating `numberedIssueVolumes` from `arcadeVolumes`.
- Track bidirectional scroll state cleanly in a small shared hook `useHorizontalShelfScroll(ref)`:
  - Sets `data-can-scroll-left="true|false"` and `data-can-scroll-right="true|false"` via passive `scroll` listener + `ResizeObserver`.
  - Auto-scrolls `[data-active="true"]` smoothly into view on volume switch.

### B. Exact CSS Tokens & Zero-Regression Guardrails
- Keep ALL cover art daylight selectors (`:has(.fb-cover-volume-switcher[data-vol-count='7'])` or generalize to `:has(.fb-cover-volume-switcher[data-two-row-shelf='true'])` so Issues 05–10 NEVER need per-number selector duplication!).
  - **Key Refactor Win:** Replace repeated `[data-vol-count='5']` / `[data-vol-count='6']` rules in `src/styles/book.css` with a single declarative **`data-two-row-shelf="true"`** attribute set whenever `publishedVolumes.length >= 5`! That deletes ~80 lines of duplicated CSS selectors AND automatically covers volumes `5, 6, 7, 8, 9, 10, 11, 12` forever!

---

## 4. Issue No. 05 (*The Cloud-Top Botanical Observatory*, `PETAL` Vault) Day-1 Shell Hookup Checklist

Pre-verified directly against `content/vol5/margin-reactions-and-vault.json` and `public/puzzles/vol5/` on disk:

1. **Cover Registration (`src/shell/issueShelfCopy.ts` & `content/shared/issue-shelf-copy.json`):**
   - `public/assets/art/vol5-cover.webp` (`333.6 KB`) is ALREADY on disk! Register `'vol5-cover-observatory'` & `'vol5-cover-botanical-observatory'` → `'./assets/art/vol5-cover.webp'` in `VERIFIED_SHELF_COVERS`.
   - Append Issue No. 05 (`id: 'issue-05-cloud-observatory'`, `issueNumber: 5`, `accentHex: '#1B6B6E'`, `availability: 'sprint6-live'`, `pageCount: <manifest.pages.length>`) to `content/shared/issue-shelf-copy.json` (`designContract.totalIssues: 5`).
   - Sync `DEFAULT_ISSUE_PAGE_COUNTS.vol5` in `src/shell/keepsakeAwards.ts` to match `public/puzzles/vol5/manifest.json` (`12` or `16` once compiled).
2. **Pre-Caught Marginalia Alias Bug (`src/shell/vaultContent.ts`):**
   - **CAUGHT EARLY ON DISK:** `public/puzzles/vol5/` uses **`v5-p03-dot-to-dot-star-chart.json`**, while `content/vol5/margin-reactions-and-vault.json` currently lists `"pageId": "v5-p03-coloring-star-chart"`.
   - Fix Day 1: Add `'v5-p03-dot-to-dot-star-chart': 'v5-p03-coloring-star-chart'` to `PAGE_ID_ALIASES` in `src/shell/vaultContent.ts` AND align `content/vol5/margin-reactions-and-vault.json` with all final live `public/puzzles/vol5/manifest.json` page IDs + `fullIssueHonors.requiredPages`.
3. **Collector's Brass Stamps Expansion (`36 → 40`, `award-37..40`, 100% `ST-12` Zero-Spoiler!):**
   - `award-37-observatory-botanist`: *"Solve 6 or more pages in Issue No. 05: The Cloud-Top Botanical Observatory."* (`accentHex: '#1B6B6E'`, motif: `'brass-telescope'`)
   - `award-38-glasshouse-vault`: *"Collect all five conservatory brass seals and unseal Vol. 05's Back-Cover Vault."* (`accentHex: '#8F5E1E'`, motif: `'orchid-clasp'` — **strictly zero `PETAL` spoiler!**)
   - `award-39-star-chart-illuminator`: *"Complete or frame the Japanese Woodblock Star-Chart plate (Vol. 05 p.03)."* (`accentHex: '#1D4E89'`, motif: `'celestial-astrolabe'`)
   - `award-40-cloud-deck-hawkeye`: *"Spot every cloud-deck glasshouse swap across Vol. 05's mirrored brass plates."* (`accentHex: '#266541'`, motif: `'brass-eyepiece'`)
   - Verify `GoldenEscapementStamp` (`issueNumber === 5`): `centerEmblem = 'DOME'`, `shortHeader = 'MOON-ORCHID'` (`11` chars → automatic `fontSize: 5.8`, verified zero ring overlap!).
4. **Stage 5C.3 PWA & Comfort Carry-Over Polish (Sprint 6 Day 1):**
   - Auto-stamp `<meta name="gm-build-id">` from `public/version.json` in `vite.config.ts` via `transformIndexHtml` (eliminates manual build-ID drift forever).
   - Upgrade `public/sw.js` (`grand-miniature-offline-v6`) with trailing-slash `./` offline fallback, split hashed Vite assets (`cacheFirst`) vs un-hashed art/audio (`staleWhileRevalidate` + 160-entry LRU), and `5000ms` `AbortController` timeout in `src/shell/updateCheck.ts`.
   - Add pointer-capture drag scrubbing + `ui_click` audition tick on the 5-pip volume bar in `PreferencesSheet.tsx`, plus WAI-ARIA `ArrowLeft`/`ArrowRight`/`Home`/`End` roving tabindex on Mood Filter & Stamp Folio tablists.

---

## 5. Binary Definition of Done for Sprint 6 UI Certification
1. `npx.cmd tsc --noEmit` (`TSC_EXIT=0`), `npx.cmd vitest run tests/contracts/` (`75+/75+` passing, including automated 7-volume & 12-volume shelf geometry + 40-stamp `ST-12` spoiler guard + Vol. 5 100% live manifest marginalia coverage).
2. `python tests/e2e/audit_static.py` (`TOTAL FINDINGS: 0 (P0=0, P1=0)` across `ST-01..ST-12`).
3. `npm.cmd run build` (`index < 360 kB`, ALL chunks `< 500 kB`, `DIST_ROOT_LEAKS=0`, `TINY_CSS_FONT_HITS=0`, zero circular-chunk warnings).
4. Live headless Edge 4-viewport visual inspection (`360×660`, `390×844`, `844×390`, `1280×800`) proving `minH >= 44px`, `overflowX === false`, `anyTabClippedX === false`, Row 1 scroll-peek + pinned Arcades on Portrait, **7/7 single-row fit on `844×390` Landscape**, and **7/7 zero-scroll fit on `1280×800` Desktop Cover**.
