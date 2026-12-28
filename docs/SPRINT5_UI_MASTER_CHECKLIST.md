# SPRINT 5 UI MASTER IMPLEMENTATION CHECKLIST (`sprint-5-0.5.0`)

**Author:** UI Director (`dceb3527-125e-4a39-a918-4c1cb2df6415`)  
**Status:** Freeze-Safe Master Execution Plan (Synthesizes all 8 Sprint 5 UI Audit & Blueprint Docs — Zero `src/`/`tests/`/`public/`/`content/` Edits)  
**North Star:** Preserve Sprint 4's `10/10` visual print craft (`69/69` contracts, `ST-01`–`ST-12` = `0`, `0` native inputs, `0` `<13px` fonts, `0` spoilers on loss or locked stamps) while launching **Issue No. 04 (*The Midnight Express Dining Car*)**, scaling cleanly to **6–10 volumes**, dropping main JS bundle from `459.87 kB` → `~300 kB`, and pushing mobile/desktop UX from `9.5` → `9.8/10`.

---

## Source Blueprints Synthesized
1. [SPRINT5_VOL4_UI_POLISH_PLAN.md](file:///c:/Users/mshaf/Downloads/AntiGravity/Classic%20Puzzles/docs/SPRINT5_VOL4_UI_POLISH_PLAN.md) — Vol. 04 hookup, `32 → 36` Brass Stamps, `shell-almanac` split, 6–10 vol scaling
2. [SPRINT5_VAULT_AND_COVER_AUDIT.md](file:///c:/Users/mshaf/Downloads/AntiGravity/Classic%20Puzzles/docs/SPRINT5_VAULT_AND_COVER_AUDIT.md) — 10-vol vault audit (`CHIME..MIRTH`), SVG medallion clearance, Vol. 02/04 parity
3. [SPRINT5_MOBILE_ACCESSIBILITY_POLISH.md](file:///c:/Users/mshaf/Downloads/AntiGravity/Classic%20Puzzles/docs/SPRINT5_MOBILE_ACCESSIBILITY_POLISH.md) — Focus return, ARIA tablist arrows, High Contrast AAA, `44×44px` micro-polish
4. [SPRINT5_CSS_TOKEN_HYGIENE.md](file:///c:/Users/mshaf/Downloads/AntiGravity/Classic%20Puzzles/docs/SPRINT5_CSS_TOKEN_HYGIENE.md) — Dead selectors, 5 mismatched HC classes, `--vol-accent`/`--vol-ink` WCAG split
5. [SPRINT5_GALLERY_EXPORT_POLISH.md](file:///c:/Users/mshaf/Downloads/AntiGravity/Classic%20Puzzles/docs/SPRINT5_GALLERY_EXPORT_POLISH.md) — Multi-plate exhibition layouts, `composeArchivalPrintPng`, WebP quota guard
6. [SPRINT5_DESKTOP_SPREAD_POLISH.md](file:///c:/Users/mshaf/Downloads/AntiGravity/Classic%20Puzzles/docs/SPRINT5_DESKTOP_SPREAD_POLISH.md) — Conflict-free shortcuts, `?` Desktop `<kbd>` colophon, `1440×900` spread scaling
7. [SPRINT5_PWA_OFFLINE_AUDIT.md](file:///c:/Users/mshaf/Downloads/AntiGravity/Classic%20Puzzles/docs/SPRINT5_PWA_OFFLINE_AUDIT.md) — Auto `gm-build-id`, trailing-slash offline boot, SWR media LRU, square PNG icons
8. [SPRINT5_AUDIO_AND_MOTION_AUDIT.md](file:///c:/Users/mshaf/Downloads/AntiGravity/Classic%20Puzzles/docs/SPRINT5_AUDIO_AND_MOTION_AUDIT.md) — First-tap foley fix, iOS `'interrupted'` resume, hero voice protection, volume scrub

---

## STAGE 5A — Bundle Headroom, 6-Volume Bookshelf & Issue No. 04 (`RAILS`) Launch *(Day 1–2 · P0 Foundation)*

### 5A.1 Preemptive Vite Bundle Split (`459.87 kB` → `~300 kB`)
- [ ] **`vite.config.ts` & `src/shell/BookShell.tsx`:** Extract secondary modal sheets and anthology reference catalogs (`KeepsakeDrawer.tsx`, `HowToPlaySheet.tsx`, `sprint4DiagramsPrestage.tsx`, `keepsakeAwards.ts`, `vaultContent.ts`, `content/vol*/margin-reactions-and-vault.json`) into a dedicated **`shell-almanac`** chunk (with `React.lazy` on `KeepsakeDrawer` / `HowToPlaySheet` and instant warm preload on idle).
  - *Target:* Main `index-*.js` drops `459.87 kB` → **`<= 340 kB`** (`~300 kB` goal), `shell-almanac-*.js` lands **`<= 200 kB`**, guaranteeing `> 160 kB` permanent chunk headroom through Issue No. 10.

### 5A.2 6-Volume Symmetrical Bookshelf Grid & 7–10 Volume Future-Proofing
- [ ] **`src/styles/book.css`, `src/shell/CoverView.tsx`, `src/shell/TocSheet.tsx`:**
  - **Harmonize with Pass 25 2-Row Shelf:** At **6 live volumes** (`Vol. 01..04`, `Arcade`, `Arcade II`), render an exact symmetrical **`3 × 2` editorial bookshelf grid** (`Row 1: Vol. 01 | Vol. 02 | Vol. 03`; `Row 2: Vol. 04 | Arcade | Arcade II`) on Portrait (`360×660`, `390×844`) & Desktop Cover (`560px`) — `0px` horizontal overflow, `0` clipped tabs, matching our Pass 25 `padding-top: 122px/126px` Cover daylight framing!
  - **Landscape (`844×390`) & Desktop Gallery (`1280×800`, `1440×900`):** Fit all 6 volumes cleanly in **1 single centered row** (`gap: 5px`, compact `2px 7px 2px 4px` padding on `844×390`, `>= 44×44px` tap height), adding a subtle `1px × 22px` antique-brass `.fb-volume-group-rule` divider between numbered Issues (`Vol. 01..04`) and Bonus Arcades (`Arcade`, `Arcade II`).
  - **7+ Volume Overflow Architecture (Sprint 6–10 Ready):** Add bidirectional scroll-edge tracking (`data-can-scroll-left`, `data-can-scroll-right` via `onScroll` + `ResizeObserver`), frameless brass `‹`/`›` arrows + mouse-wheel horizontal mapping strictly when `scrollWidth > clientWidth + 2` (never painted when all tabs fit!), and `KeepsakeDrawer` collapsible ledger (`Show All N Volumes ▾`) when `volumes.length > 6`.
  - **Zero-Wrap 1-Line Almanac Subtitles (`KeepsakeDrawer.tsx`):** Extend `formatAlmanacShortSubtitle()` for `vol4` (`Dining Car`) through `vol10` (`Botanical Dome`, `Sunken Library`, `Cloud Ballroom`, `Boulangerie`, `Cedar Pagoda`, `Grand Carnival`).

### 5A.3 Issue No. 04 (*The Midnight Express Dining Car*) Vault, Cover & Marginalia Parity
- [ ] **`src/shell/issueShelfCopy.ts` & `content/shared/issue-shelf-copy.json`:**
  - Register `'vol4-cover-midnight-express': './assets/art/vol4-cover.webp'` in `VERIFIED_SHELF_COVERS` (ONLY after Art verifies the Ultra-HD plate on disk).
  - Add Issue No. 04 (`id: 'issue-04-midnight-express'`, `accentHex: '#1D4E89'`, `availability: 'sprint5-live'`) to `content/shared/issue-shelf-copy.json` and sync `DEFAULT_ISSUE_PAGE_COUNTS.vol4` to `public/puzzles/vol4/manifest.json`.
- [ ] **`src/shell/vaultContent.ts`, `content/vol4/margin-reactions-and-vault.json`, `content/vol2/margin-reactions-and-vault.json`:**
  - Add `'v4-p10-cross-wordle': 'v4-p10a-cross-wordle-dining'` to `PAGE_ID_ALIASES` in `vaultContent.ts`.
  - Add missing `v4-p13-rebus` Royal Pocket Press reaction (`stampLabel: "DECODED"`, `<= 66c`) and ensure `v4-p02-spot-diff` + `v4-p12-coloring-route-plate` resolve cleanly in `findPageMarginalia()`.
  - Sync Vol. 02 `margin-reactions-and-vault.json` from `11` → `13` pages (`requiredPages: 13`, `MASTER NAVIGATOR 13/13`, + 2 missing page reactions).
- [ ] **`src/shell/KeepsakeDrawer.tsx` (`GoldenEscapementStamp` SVG Clearance):**
  - Normalize `shortHeader` for tight 12–13c labels (`GOLDEN NEEDLE` → `NEEDLE`, `GOLDEN TICKET` → `TICKET`, `GOLDEN BATON` → `BATON`) OR scale `fontSize: 5.8` when `length > 10` so `0` SVG `<text>` nodes touch the `r=28` inner circle border.
  - Tighten `.fb-vault-box` vertical rhythm on Landscape (`844×390`) so Prompt + 5-Slot Brass Tray + 5 Seals + Reset/Nudge stay simultaneously visible without mid-dial scrolling.

### 5A.4 Collector's Brass Stamps Expansion (`32 → 36`, `award-33..36`)
- [ ] **`src/shell/keepsakeAwards.ts` & `src/shell/KeepsakeDrawer.tsx`:**
  - Append `SPRINT5_COLLECTOR_STAMPS` (`award-33-express-conductor`, `award-34-dining-car-vault`, `award-35-art-deco-plate-artist`, `award-36-express-hawkeye`) with live `vol4` save triggers and 4 bespoke geometric SVG horological medallions.
  - Strictly verify **`ST-12` PASS (`0` occurrences of `CHIME/CHART/TEMPO/RAILS/PETAL/FLARE/WALTZ/CRUMB/CEDAR/MIRTH` in any locked stamp title, criteria, or tooltip)**.
- [ ] **Stage 5A Gate:** `vitest` contracts + `audit_static.py` (`0` findings) + `npm run build` (`index <= 340 kB`, all chunks `< 500 kB`) + Live Edge 4-viewport verification of 6-volume shelf, Vol. 04 Cover + `RAILS` Vault + `award-33..36`, and **35/35 SVG `getBBox()` Field Guide + Escapement Stamp clip check**.

---

## STAGE 5B — Mobile A11y, CSS Token Hygiene & 12-Volume WCAG Contrast Split *(Day 3 · Craft & Hardening)*

### 5B.1 CSS Token Hygiene & Dead-Selector Cleanup (`src/styles/book.css`)
- [ ] **Fix 5 Mismatched High-Contrast Selectors (`book.css:515–518, 542`):** Replace `.fb-action-btn`, `.fb-folio-btn`, `.fb-rail-btn`, `.fb-prefs-seg-btn`, `.fb-hub-tab` with live rendered classes (`.fb-folio-action-btn`, `.fb-desk-ribbon-btn`, `.fb-mood-tab`, `.fb-segmented-btn`, `.fb-custom-preset-btn`).
- [ ] **Prune Dead Code & Duplicates:** Remove 3 unused prototype classes (`.fb-hub-svg-art`, `.fb-logic-stage`, `.fb-spot-diff-divider`), wire `var(--card-border-width)` into `.fb-hub-card`/`.fb-award-plaque`/`.fb-vault-slot` (prune the remaining 5 zero-consumer `:root` tokens), and consolidate same-scope duplicate selector blocks.
- [ ] **Tokenize Recurring Raw Hexes:** Replace top recurring body literals (`#FFFDF8`, `#FAF7F0`, `#266541`, `#C23B2B`, `#1C1B19`, `#E5DEC9`, `#96261A`, `#1A6B6A`) with semantic print tokens (`131` → `< 40` raw hexes) so High Contrast Ink cascades globally.

### 5B.2 Dual `--vol-accent` / `--vol-ink` WCAG Contrast Architecture (All 12 Volumes!)
- [ ] **`src/shell/keepsakeAwards.ts`, `CoverView.tsx`, `TocSheet.tsx`, `KeepsakeDrawer.tsx`, `src/styles/book.css`:**
  - Split every volume accent into `--vol-accent` (decorative 3px spine stripes/progress bars) and `--vol-ink` (guaranteed `>= 4.5:1` Std / `>= 7.0:1` HC text via shared `getLegibleParchmentInk()`).
  - Fix the 2 failing text accents caught by audit: **Arcade Vol. 1** (`#B87A1F` `3.24:1` → `--brass-ink` `#735318` `6.5:1` Std / `#4A330B` `11.5:1` HC) and **Vol. 10 Grand Carnival** (`#B85A1A` `4.20:1` → `#9C4510` `5.65:1` Std / `#6E2D06` `10.2:1` HC).
  - Add automated contrast-ratio unit test covering all 12 volumes (`Vol. 01..10`, `Arcade`, `Arcade II`) in `tests/contracts/shell-components.test.ts`.

### 5B.3 Mobile Accessibility, Focus Lifecycle & Tap-Target Micro-Polish
- [ ] **Focus Restoration & Ring Parity (`BookShell.tsx`, `book.css`):** Restore focus to `lastTriggerRef` on modal close (`Keepsake`, `Comfort`, `? Guide`); extend `:focus-visible` ring to `.fb-almanac-row`, `.fb-field-ledger-curio-btn`, `.fb-hub-card`, `.fb-pencil-slot`.
- [ ] **WAI-ARIA Tablist & Live-Region Hygiene (`TocSheet.tsx`, `KeepsakeDrawer.tsx`, `SolvedStampOverlay.tsx`, `BookShell.tsx`):**
  - Add `ArrowLeft`/`ArrowRight`/`Home`/`End` roving-tabindex navigation on Mood Filter & Stamp Folio `role="tablist"`.
  - Stop rapid numeric counter chatter inside `.fb-context-strip`; announce Comfort toggles (`High contrast ink enabled`, `Reduced motion enabled`) via central polite announcer; add `aria-live="polite"` to `.fb-curated-playlist-note`; refine `CompletionRibbon` landmark (`role="region"` or explicit focus).
  - Verify `PaperKeyboard.tsx` keyboard `Enter`/`Space` (`e.detail === 0`) parity without double-firing on touch.
- [ ] **High Contrast, Reduced Motion & `360×660` Ergonomics (`book.css`, `HowToPlaySheet.tsx`):**
  - Raise HC `.fb-btn:disabled` opacity (`0.36 → 0.52`), darken locked stamp plaques & `--howto-caption-ink`, enforce `>= 7:1` HC contrast on `present`/`absent` QWERTY keycaps.
  - Add Sprint 3/4 selectors (`.fb-almanac-row-fill`, `.fb-hub-card`, `.fb-volume-tab`, `.fb-key-pop`, `.fb-shelf-nudge`) to BOTH reduced-motion blocks.
  - Bump `.fb-field-ledger-curio-btn` to `44px` on coarse pointers; trim `portrait-tight` QWERTY/Artist Tin horizontal padding (`+1.4px/key`); add bottom parchment fade inside scrollable `Pick ▾` genre list + **`Hide Stamped`** frameless underline filter; verify `env(safe-area-inset-*)` notch clearances.
- [ ] **Stage 5B Gate:** Automated Playwright A11y + High-Contrast + Reduced-Motion sweep across `360×660`, `390×844`, `844×390` (`0` sub-44px coarse targets, `12/12` volume contrast PASS, visually inspected HC/RM screenshots).

---

## STAGE 5C — Archival Gallery Export, Desktop Craft, PWA & Foley Hardening *(Day 4–5 · Polish & Gold Cert)*

### 5C.1 Hand-Colored Keepsakes Salon & `composeArchivalPrintPng` Export
- [ ] **`src/shell/KeepsakeDrawer.tsx`, `src/shell/storage.ts`, `src/styles/book.css`:**
  - Upgrade `.fb-studio-masterpiece-gallery` for `3–10+` plates: **2-col matted grid** on Portrait (`4:5` `object-fit: contain`), **horizontal snap-scroll salon rail** on Landscape (`844×390`), **3-col salon + 1-click Full-Mat Lightbox** (`Esc` restores focus) on Desktop, plus `All Prints (N) · This Issue` underline filter at `>= 6` plates.
  - Build client-side **`composeArchivalPrintPng()`** (`#F7F3E9` cotton-rag sheet, engraved charcoal + antique-brass double bevel, serif titleplate + `THE GRAND MINIATURE · VOL. XX · P. XX · ROYAL POCKET PRESS` colophon, lossless `.png` download with raw fallback + polite `aria-live` confirmation).
  - Switch `gm_artwork_<puzzleId>` persistence in `localStorage` to high-craft `image/webp` (`quality: 0.92`, PNG fallback) so 10–20 plates stay safely below browser `5 MB` quotas.

### 5C.2 Desktop Open-Book Spread & Conflict-Free Keyboard Shortcuts (`1280×800` / `1440×900+`)
- [ ] **`src/shell/BookShell.tsx`, `src/shell/HowToPlaySheet.tsx`, `src/styles/book.css`:**
  - Add conflict-free shortcuts: `Alt+←`/`Alt+→` Page Flip, `?` Toggle Field Guide, `Alt+H` (and bare `H` on non-QWERTY pages) Hint, `P` Pencil candidate mode on `logic-pad` grids, plus native shortcut `title` tooltips on Desktop ribbon buttons.
  - Render frameless **Desktop-only `<kbd>` Shortcut Colophon** (`.fb-howto-kbd-bar`) inside `HowToPlaySheet` + mirror `[ ] Flip Page · ? Guide · Ctrl+Z Undo` in Desktop companion margin.
  - Add `@media (min-width: 1400px) and (min-height: 860px)` wide-monitor spread scaling (`1120px → 1240px` book spread, clamped companion rail `clamp(304px, 27vw, 368px)`) and verify 4×3 symmetry on 12-page Vol. 03/04 Galleries.

### 5C.3 PWA Offline Reliability & Foley / Comfort Hardening
- [ ] **`vite.config.ts`, `public/sw.js`, `public/manifest.webmanifest`, `index.html`, `src/shell/updateCheck.ts`:**
  - Auto-stamp `<meta name="gm-build-id">` from `public/version.json` via Vite `transformIndexHtml` plugin (eliminates manual build-ID drift forever).
  - Fix trailing-slash offline boot (`./` + `./index.html` fallback + lightweight app-shell precache), split hashed Vite assets (`cacheFirst`) vs un-hashed `assets/art/*` & `assets/audio/*` (`staleWhileRevalidate` + ~160-entry LRU cap, `grand-miniature-offline-v5`), and add `5000ms` `AbortController` timeout on `checkForAppUpdate()`.
  - Install square PNG app icons (`192`, `512`, `512-maskable`, iOS `apple-touch-icon-180.png`), timeless anthology manifest description, and `<meta name="mobile-web-app-capable" content="yes" />`.
- [ ] **`src/audio/foleyEngine.ts` & `src/shell/PreferencesSheet.tsx`:**
  - Pre-fetch `manifest.json` on mount (zero `AudioContext` until gesture) + play first-tap cue if decoded within `140ms`; clear empty `decodePromises` on transient offline failure so cues recover automatically.
  - Auto-resume iOS Safari `'interrupted'` `AudioContext` state + `visibilitychange` recovery.
  - Protect `'hero'` victory voices (`stamp_slam`, `success_chime`, `vault_unlock`) from being culled by `'tactile'` drag cues + `45ms` debounce on `pencil_stroke`/`pencil_tap`.
  - Add pointer-capture drag scrubbing + `ui_click` audition tick on the 5-pip volume slider in `PreferencesSheet.tsx`.
- [ ] **Stage 5C Final Gold Gate:** Full contract + new `shell-audio.test.ts` + `composeArchivalPrintPng` unit tests green; `audit_static.py` `TOTAL FINDINGS: 0 (P0=0, P1=0)`; `npm run build` (`DIST_ROOT_LEAKS=0`, `ANTI_GOAL_HITS=0`, `TINY_CSS_FONT_HITS=0`, all chunks `< 500 kB`); offline SW relaunch + 5-viewport (`360×660`, `390×844`, `844×390`, `1280×800`, `1440×900`) live Edge visual certification!
