# Sprint 7 UI & Visual Craft Blueprint — The Collector's Trophy Cabinet

> **Status:** Sprint 7 Stage 7B UI Blueprint (authored read-only during Sprint 6 `src/` freeze; **zero** edits to `src/`, `tests/`, `public/`, or `content/`).
> **Author:** UI / Book Shell Director
> **Upstream Contracts Consumed (100% Verified Against Disk):**
> - Pure zero-JSON engine: `src/puzzles/shared/trophyEngine.ts` (`evaluateTrophyCabinet`, `getHighestTrophyTierForKind`, `diffUnlockedTrophies`, `recordSolveForTrophyLedger`, `buildInitialRetroactiveMeta`, `mergeAcknowledgedTrophyIds`)
> - Catalog binder: `src/puzzles/shared/trophyCatalogAdapter.ts` (`TROPHY_CABINET_CATALOG`, `hydrateOverallMilestonePlaques`, `hydrateGenreTrophyPlaques`, `formatUnlockedTrophyToast`, `getTrophyTierVisualMeta`)
> - Canonical copy & palette: `content/shared/trophy-cabinet-catalog.json` (`120` medallions: `5` overall milestones × `3` tiers + `35` locked `PuzzleKind` genres × `3` tiers; `0` Vault substrings, `0` OS emojis)
> - Engine spec: `docs/SPRINT7_TROPHY_CABINET_SPEC.md`

---

## 1. Zero-Boot-Bloat Chunking & Ownership Architecture (`+0.00 kB` JSON to `index`)

Our Sprint 6 `index-*.js` sits at **`319.43 kB`** (`85.51 kB` gzip). `content/shared/trophy-cabinet-catalog.json` is **`49.18 kB` raw** (`8.41 kB` gzip). **Hard Boot-Budget Law:** `index-*.js` MUST absorb **`+0.00 kB`** of trophy catalog JSON!

| Surface / Module | Imports Allowed | Vite Chunk Target | Boot Impact |
|---|---|---|---|
| `src/shell/storage.ts` | `PersistedTrophyMeta`, `SolvedDifficultyTally` types only (`gm_trophy_meta_v1` helpers) | `shell-almanac` | `+0.4 kB` |
| `src/shell/BookShell.tsx` | Pure `trophyEngine.ts` **ONLY**; lazy `await import('../puzzles/shared/trophyCatalogAdapter')` strictly inside `if (newlyUnlocked.length > 0)`! | `index` + `puzzles-shared` | **`+0.00 kB` JSON** |
| `src/shell/TocSheet.tsx` | Pure `getHighestTrophyTierForKind` + `TrophyEvaluationSnapshot` type from `trophyEngine.ts` **ONLY** + tiny inline geometric SVG pip (`TrophyTierPip`) | `shell-gallery` | **`+0.00 kB` JSON** |
| `src/shell/TrophyCabinetPanel.tsx` *(new)* | `trophyCatalogAdapter.ts` + `trophyEngine.ts` | `shell-almanac` *(or dedicated `shell-trophy-cabinet` lazy chunk loaded on tab open)* | **`+0.00 kB` boot** |
| `src/shell/KeepsakeDrawer.tsx` | Mounts `TrophyCabinetPanel` on Tab 3 (`awardsTab === 'trophies'`) | `shell-almanac` | **`+0.00 kB` boot** |

**Critical Pre-Caught Trap:** Never statically import `formatUnlockedTrophyToast` at the top of `BookShell.tsx`! Dynamic `import('../puzzles/shared/trophyCatalogAdapter')` fires only on the rare frame a player actually crosses a Bronze/Silver/Gold threshold (already async behind the `+420ms` chime delay!), keeping cold boot blazingly fast on Mobile 4G.

---

## 2. Metallic Palette, Shape-Coded Silhouettes & WCAG Contrast Math

Zero plastic gaming badges, zero OS emojis (`🏆`/`🥇`/`🥈`/`🥉` permanently banned!), zero drop-shadowed pills (`border-radius: 999px` banned!). Every medallion is a sculpted, museum-engraved **inline SVG** differentiated by **BOTH** archival metallic ink **AND** unmistakable geometric silhouette (100% colorblind- & monochrome-safe):

| Tier | Engraved Ink (`medalHex`) | Rim Highlight (`rimHex`) | Ink on Metal (`textOnMedalHex`) | Contrast vs Warm Parchment `#F7F3E9` | Contrast in High Contrast (`#0B0A09` / `#FFFDF8`) | Unique Geometric Silhouette (No Color-Only Dependence) |
|---|---|---|---|---:|---:|---|
| **Bronze** | `#7D4722` *(Antique Bronze)* | `#B57342` | `#F7F3E9` | **`6.81:1`** *(WCAG AA+)* | **`19.46:1`** *(AAA)* | **8-Facet Octagon Coin** with single engraved Roman numeral **`I`** / single serif notch |
| **Silver** | `#4A5662` *(Brushed Sterling)* | `#8D99A6` | `#F7F3E9` | **`6.82:1`** *(WCAG AA+)* | **`19.46:1`** *(AAA)* | **12-Scallop Rosette Seal** with twin engraved bars **`II`** / inner concentric hairline |
| **Gold** | `#75520A` *(Burnished 24k Gold)* | `#D4A438` | `#F7F3E9` | **`6.43:1`** *(WCAG AA+)* | **`19.46:1`** *(AAA)* | **Sunburst Laurel Crown Coin** with engraved 4-point star **`✦`** + triple outer beading |
| **Locked** | `var(--graphite)` `#4A4E54` | `rgba(154,114,40,0.45)` | — | **`7.60:1`** | **`19.46:1`** *(AAA)* | **Dashed Engraved Socket** (`stroke-dasharray="3 2.5"`) with subtle empty crosshair — zero muddy gray blobs |

**High-Contrast Ink (`[data-high-contrast='true']`) Override:**
- Every plaque border steps up to `1.5px solid var(--ink)`; active filter buttons invert cleanly (`background: var(--ink); color: var(--paper)`); medallion ink text and progress readouts clamp to `var(--ink)` (`19.46:1`); geometric silhouettes (Octagon vs Rosette vs Laurel Star) + crisp `I / II / III` engraving remain immediately distinguishable without color cues.

---

## 3. Deliverable 1 — 3-Tab Keepsake Drawer (`Issue Seals` · `Omnibus Stamps` · `Trophy Cabinet`)

### 3.1 Tab Bar Integration (`KeepsakeDrawer.tsx:2481-2516`)
Expand `awardsTab` from `'issue1' | 'omnibus'` to **`'issue1' | 'omnibus' | 'trophies'`** inside the existing `.fb-awards-tabs` hairline tablist (preserving every legacy `data-testid`!):

| Tab | `data-testid` | Display Label (Desktop / Portrait) | Roving / ARIA |
|---|---|---|---|
| Tab 1 | `awards-tab-issue1` *(preserved)* | `Issue Seals ({earnedIssue1Count}/12)` *(or `Issue No. 01` when Vol. 1)* | `role="tab"`, `aria-selected`, `min-height: 44px` |
| Tab 2 | `awards-tab-omnibus` *(preserved)* | `Omnibus Stamps ({earnedOmnibusCount}/{omnibusAwards.length})` | `role="tab"`, `aria-selected`, `min-height: 44px` |
| Tab 3 *(NEW)* | `awards-tab-trophies` | `Trophy Cabinet ({trophySnapshot.counts.earned}/120)` | `role="tab"`, `aria-selected`, `min-height: 44px` |

- **Portrait `360×660` Ergonomics:** Make `.fb-awards-tabs` a clean single-row flex bar (`flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none; gap: 6px;`) with `flex: 0 0 auto; min-height: 44px; font-size: 13px;` so all 3 tabs fit without clipping or ugly 2-row wrapping on `360px` phones.
- **Deep-Link Support:** Add optional `initialAwardsTab?: 'issue1' | 'omnibus' | 'trophies'` + `initialTrophyFamilyId?: string` props on `KeepsakeDrawerProps` so tapping the live unlock toast opens `KeepsakeDrawer` straight onto **`Trophy Cabinet`** with that newly struck plaque highlighted!

### 3.2 Trophy Cabinet Layout (`src/shell/TrophyCabinetPanel.tsx`, `data-testid="trophy-cabinet-section"`)

1. **Cabinet Summary Header Strip (Walnut-Hairline Ledger, Zero Box Soup):**
   - Headline: `Royal Collector's Medallions` (`cabinetUiCopy.drawerHeading`)
   - Live count: **`{earned} of 120 Medallions Struck`** (`data-testid="trophy-earned-summary"`)
   - Compact 3-metal tally bar (`data-testid="trophy-metal-tally"`):
     - `[Gold Star SVG] {goldEarned} Gold · [Silver Rosette SVG] {silverEarned} Silver · [Bronze Octagon SVG] {bronzeEarned} Bronze`
   - When `earned === 0`: displays warm editorial line `cabinetUiCopy.emptyCabinetLine` (`"Solve your first page to strike an opening Bronze medallion."`).

2. **5-Mode Frameless Filter Strip (`data-testid="trophy-filter-bar"`, `>= 44px` tap targets):**
   - **`All`** (`data-testid="trophy-filter-all"`, default — shows all `5` Overall Milestones + all `35` Genre Mastery Plaques)
   - **`Gold`** (`data-testid="trophy-filter-gold"`, filters to families where `highestTier === 'gold'` — shows count `(N)`)
   - **`Silver`** (`data-testid="trophy-filter-silver"`, filters to families where `highestTier === 'silver'` — shows count `(N)`)
   - **`Bronze`** (`data-testid="trophy-filter-bronze"`, filters to families where `highestTier === 'bronze'` — shows count `(N)`)
   - **`Locked`** (`data-testid="trophy-filter-locked"`, filters to families where `highestTier === 'none'` OR still chasing higher tiers — specifically `highestTier === 'none'` so players immediately spot unplayed disciplines!)
   - **Zero Dead-End Filter Rule:** If a filter (e.g. `Gold` on Day 1) matches `0` plaques, show a warm 1-line archival message + 1-tap `Show All Plaques` button (never a blank empty cabinet!).

3. **Section A — Grand Anthology Milestones (`5` Master Plaques, `data-testid="trophy-overall-grid"`):**
   - Heading: `Grand Anthology Milestones` (`5 × 3 = 15` tiers)
   - Responsive Grid: `1-col` clean horizontal ledger rows on `360×660` / `390×844` Portrait; `2-col` editorial spread on `844×390` Landscape & `1280×800` Desktop.
   - Each Milestone Card (`data-trophy-family-id={ms.id}`, `data-highest-tier={ms.highestTier}`):
     - Left: `44×44px` engraved `TrophyMedallionSvg` rendered in its `highestTier` (or crisp dashed socket when `'none'`).
     - Center: `ms.displayName` (`14.5px` Fraunces bold) + active next-tier progress line (e.g., `42 / 60 toward Silver` or `✦ All 3 Tiers Struck` when Gold!).
     - Right: **3 mini tier pips (`B · S · G`)** rendered as `14×14px` geometric SVGs (struck in solid antique metal when unlocked, hairline outline when locked) so players see all 3 rungs at a single glance!

4. **Section B — Thirty-Five Discipline Plaques (`35` Genre Plaques, `data-testid="trophy-genre-grid"`):**
   - Heading: `Thirty-Five Discipline Plaques` (`35 × 3 = 105` tiers)
   - Responsive Grid:
     - `360×660` & `390×844` Portrait: `2-column` (`repeat(2, minmax(0, 1fr))`, `gap: 8px`) — crisp, scannable, zero horizontal scroll, `min-height: 92px` tap-safe buttons!
     - `844×390` Landscape & `1280×800` Desktop: `3-to-4-column` (`repeat(auto-fill, minmax(156px, 1fr))`, `gap: 10px`).
   - Each Genre Plaque (`data-trophy-kind={g.kind}`, `data-highest-tier={g.highestTier}`):
     - Top row: `32×32px` `TrophyMedallionSvg` (`highestTier`) + right-aligned `B · S · G` micro-trio pips (`11×11px` geometric strokes).
     - Middle: `g.displayName` (`13.5px` Fraunces bold, `var(--ink)`).
     - Bottom: Crisp next-step readout (`13px` tabular, zero `< 13px` fonts!):
       - If `highestTier === 'gold'`: `✦ Solid Gold` (`#75520A`)
       - Else: `{nextTier.progressCurrent}/{nextTier.progressTarget} → {NextLabel}` (e.g. `2/3 → Silver` or `0/1 → Bronze`).

5. **Tap-to-Inspect Detail Slip (`data-testid="trophy-detail-slip"`, zero nested buttons!):**
   - Tapping ANY of the `5` Overall Milestones or `35` Genre Plaques smoothly reveals an archival parchment slip right above its section (reusing our proven `.fb-award-detail-slip` pattern + `scrollIntoView({ block: 'nearest' })`!):
     - Displays the family title, overall description/discipline note, and **all 3 tier rows (`Bronze` · `Silver` · `Gold`)**:
       - Each tier row shows its `24×24px` geometric `TrophyMedallionSvg`, tier title (e.g. `"Pocket-Grid Virtuoso"`), unlocked badge (`✦ Struck`) or exact progress (`3 / 8`), `criteria` string, AND — **strictly when `tier.unlocked === true`** — its italicized `inscription` (`"Eight rapid minis conquered without a single wrong cross."`).
       - **No-Spoiler Parity:** Locked tiers show `criteria` + numeric progress ONLY (never premature inscriptions, zero Vault password leaks — `ST-12` clean!).

---

## 4. Deliverable 2 — Subtle Metallic Trophy Pip on Puzzle Gallery Cards (`TocSheet.tsx`)

### 4.1 Zero-Bloat `O(1)` Data Flow
- `BookShell.tsx` computes `trophySnapshot` once via `useMemo(() => evaluateTrophyCabinet(trophyEvalInput), [trophyEvalInput])` and passes `trophySnapshot` into `TocSheet`.
- Inside `TocSheet.tsx`, every Gallery card performs a single `O(1)` read:
  ```ts
  const trophyTier = trophySnapshot
    ? getHighestTrophyTierForKind(page.kind, trophySnapshot)
    : 'none';
  ```
- When `trophyTier === 'none'`: renders **`null`** (zero visual noise on fresh/unplayed cards!).

### 4.2 Exact Pixel-Safe Placement (Zero Height Bloat on `360×660`!)
Inside `.fb-hub-card-top` (which already sits cleanly as a horizontal row on Desktop/Spotlight and a 2-line eyebrow on Portrait/Landscape):

```tsx
<div className="fb-hub-card-top">
  <span className="fb-toc-genre-tag" style={{ color: theme.primary }}>
    {theme.badge}
  </span>
  {(cardBoardCount || trophyTier !== 'none') && (
    <span className="fb-hub-card-count-cluster">
      {trophyTier !== 'none' && (
        <TrophyTierPip
          tier={trophyTier}
          size={14}
          testId="toc-card-trophy-pip"
        />
      )}
      {cardBoardCount && (
        <span
          className="fb-hub-card-board-count fb-tabular"
          data-testid="toc-card-board-count"
          data-board-total={cardBoardCount.total}
          data-has-progress={cardBoardCount.hasProgress ? 'true' : 'false'}
          aria-label={cardBoardCount.ariaLabel}
        >
          {cardBoardCount.label}
        </span>
      )}
    </span>
  )}
</div>
```

**4-Viewport Geometry Verification:**
- **Portrait Tight (`360×660`, inner card width `150px`):** `.fb-hub-card-count-cluster` sits on Line 2 of `.fb-hub-card-top` (`14px` pip + `4px` gap + `~78px` `"3/74 solved"` = **`96px <= 150px`** → **`+0px` vertical height**, `54px` horizontal breathing room, ZERO collision with `PICTURE LOGIC`!). Even on single-plate art cards (`cardBoardCount === null`), the `14×14px` engraved pip sits cleanly on the card top row without bloating height!
- **Portrait (`390×844`):** Same crisp `96px <= 166px` alignment, `+0px` vertical bloat.
- **Landscape (`844×390`):** `.fb-hub-card-top` is `flex-direction: column`, so pip + count sit cleanly together on Line 2 (`+0px` extra height).
- **Desktop (`1280×800`, inner card width `212px+`):** Left: `PICTURE LOGIC` (`94px`) · Right: `[14px Gold Star] 55 puzzles` (`86px`) = `180px <= 212px` → stays on ONE crisp baseline with **`+0px` vertical height**!
- **Cross-Edition Group Headers (`data-testid="toc-type-group-header"`):** When browsing Cross-Edition `Word` / `Logic` / `Visual` / `Studio`, render the genre's `16×16px` `TrophyTierPip` right beside the group title (`[Gold Star] CROSSWORDS · 6 editions · 102 puzzles`) for an immediate pride-of-collection signal!
- **DOM Contract:** `data-testid="toc-card-trophy-pip"`, `data-trophy-tier="bronze" | "silver" | "gold"`, `role="img"`, `aria-label="{Bronze|Silver|Gold} Medallion earned"`.

---

## 5. Deliverable 3 — Live Engraved Unlock Toast & Anti-Spam Baseline (`BookShell.tsx` + `storage.ts`)

### 5.1 Additive Storage Helpers (`src/shell/storage.ts`)
- Add constant `TROPHY_META_STORAGE_KEY = 'gm_trophy_meta_v1'` (`< 2 kB`).
- Add `loadTrophyMeta(): PersistedTrophyMeta | null` and `saveTrophyMeta(meta: PersistedTrophyMeta): void` with full try/catch + private-browsing safe fallback.
- Add optional Sprint 7 fields (`everSolvedBoardIds?`, `solvedDifficultyTally?`, `everPristineSolved?`) to `PageSaveRecord<TState>` (`100%` backward-compatible with `folded_back_save_v1` saves; preserved by `applyAppUpdatePreservingSaves()`!).

### 5.2 Silent Retroactive Baseline Sync (Zero Boot Toast Flood!)
1. In `BookShell.tsx`, build `trophyEvalInput: TrophyEvaluationInput` from ALL loaded published volumes (active volume from live `saveState` + sibling volumes from `loadedVolumeManifests` & `loadBookSave(volId)`).
2. **Wait-for-Hydration Guard (CRITICAL ANTI-SPAM RULE!):**
   - Do **NOT** trigger live unlock diffs until all `publishedVolumes` manifests have finished their initial background load (or on single-volume boot, immediately once `manifest` is ready)!
   - On the first ready tick where `loadTrophyMeta()?.retroactiveSyncedAtIso` is absent:
     - Call `const baseline = buildInitialRetroactiveMeta(initialSnapshot);`
     - Persist via `saveTrophyMeta(baseline)` silently!
     - **Zero boot toasts fire.** Returning players who already solved `68/68` pages immediately see their Bronze/Silver/Gold pips glowing across the Puzzle Gallery AND their medallions gleaming inside `Keepsake → Trophy Cabinet`, plus a subtle engraved medal tally on the Keepsake trigger tooltip/subtitle!

### 5.3 Live Solve Diffing, Single-Toast Dedupe & Delayed Audio Chime (`handlePuzzleSolved`)
When any puzzle engine fires `onSolved(payload)` (or when `handleVaultCracked` unseals a Back-Cover Vault!):
1. Capture `prevSnapshot = evaluateTrophyCabinet(buildEvalInput(beforeState))`.
2. Update the solved page record cleanly via `recordSolveForTrophyLedger(existingRec, payload, activePage.difficulty)` and persist immediately via `saveBookSave`.
3. Compute `nextSnapshot = evaluateTrophyCabinet(buildEvalInput(afterState))`.
4. Read `acknowledgedSet = new Set(loadTrophyMeta()?.acknowledgedTrophyIds ?? [])`.
5. Compute `const newlyUnlocked = diffUnlockedTrophies(prevSnapshot, nextSnapshot, acknowledgedSet)`.
6. If `newlyUnlocked.length > 0`:
   - **Acknowledge immediately BEFORE rendering toast** (`saveTrophyMeta(mergeAcknowledgedTrophyIds(meta, newlyUnlocked.map((e) => e.tierId)))`) so even a rapid refresh or double-solve can NEVER duplicate a toast!
   - **Lazy-load catalog adapter** (`const { formatUnlockedTrophyToast } = await import('../puzzles/shared/trophyCatalogAdapter');`) and compute `const toast = formatUnlockedTrophyToast(newlyUnlocked)`.
   - **Queue ONE sculpted parchment toast** (`setTrophyToast(toast)`):
     - Auto-dismisses after **`4800ms`** (timer cleaned up on unmount / manual dismiss / modal open; extended to **`6500ms`** when `reducedMotion` is enabled so readers never feel rushed!).
     - Plays **`toast.foleyCue`** (`'vault_unlock'` for Gold, `'success_chime'` for Bronze/Silver) after a **`+420ms` delay** so it harmonizes cleanly right after the puzzle's own completion chime instead of clipping!

### 5.4 Engraved Parchment Toast Presentation (`data-testid="trophy-unlock-toast"`)
- **Visual Craft (Zero Loud XP Popups!):**
  - Warm cotton-rag archival slip (`background: #FFFDF8`, `border: 1.5px solid var(--trophy-rim)`, `border-left: 4px solid var(--trophy-medal)`, subtle print lift shadow `0 6px 18px rgba(28, 27, 25, 0.18)` — in HC mode: `2px solid var(--ink)`).
  - Left: `34×34px` engraved `TrophyMedallionSvg` (Octagon / Rosette / Laurel Star).
  - Center:
    - Eyebrow (`13px` bold uppercase, `color: var(--trophy-medal)`): `MEDALLION STRUCK` (or `GOLD MEDALLION STRUCK`!)
    - Headline (`14.5px` Fraunces bold, `var(--ink)`): `{toast.headline}` (e.g. `Gold Medallion struck: Pocket-Grid Virtuoso!`)
    - Optional sub-line (`13px`, `var(--graphite)`): `+{toast.extraCount} more in Trophy Cabinet · Tap to view` (or `Tap to view in Trophy Cabinet`).
  - Right: `44×44px` frameless `×` dismiss button (`aria-label="Dismiss medallion notice"`).
  - Tapping the toast body opens `KeepsakeDrawer` straight to the **`Trophy Cabinet`** tab (`initialAwardsTab="trophies"`) and dismisses the toast!
- **Safe Non-Overlapping Placement Across All 4 Viewports (`z-index: 60`, below modal scrim `z-index: 80`):**
  - **Mobile Portrait (`360×660`, `390×844`):** Anchored cleanly at **`top: calc(52px + var(--safe-top))`**, horizontally centered (`width: min(344px, calc(100% - 20px))`) — strictly BELOW the `46px` top folio bar and completely CLEAR of the bottom thumb keyboard & `Admire Bar`!
  - **Mobile Landscape (`844×390`):** Anchored top-right (`top: 10px; right: 12px; width: min(340px, 50vw)`) — zero overlap with left spine rail or puzzle canvas!
  - **Desktop (`1280×800`):** Anchored top-right below the mahogany desk bar (`top: 58px; right: 20px; width: 360px`).
- **Accessibility:** `role="status"`, `aria-live="polite"`, `aria-atomic="true"`, zero focus steal (never interrupts typing/keyboard play!), zero motion jump under `data-reduced-motion="true"`.

---

## 6. Gary Klein Pre-Mortem (5 Failure Modes Designed Out Upfront) & Kill Criteria

| # | Pre-Mortem Failure Mode | Structural Architectural Prevention |
|---|---|---|
| **1** | **Boot Bloat Regression (`index-*.js` jumps `+50 kB` over `355 kB` cap)** | Static import of `trophyCatalogAdapter.ts` inside `BookShell.tsx` or `TocSheet.tsx` is **BANNED**. Only pure `trophyEngine.ts` (`~4 kB`) touches `BookShell`/`TocSheet`; `trophyCatalogAdapter.ts` is strictly inside `shell-almanac` + dynamic `import()` on unlock! |
| **2** | **Returning-Player Boot Toast Tsunami (`45` toasts firing on first Sprint 7 load)** | `buildInitialRetroactiveMeta(initialSnapshot)` runs silently once all published manifests hydrate on first Sprint 7 boot when `gm_trophy_meta_v1.retroactiveSyncedAtIso` is missing; `diffUnlockedTrophies` NEVER runs against an empty pre-hydration snapshot! |
| **3** | **Plastic / Boxy Mobile Game Slop or Color-Only Medals** | Banned `border-radius: 999px` badges, glossy gradients, OS emojis, and XP bars. Every medal uses bespoke flat-engraved geometric SVGs (Octagon / Rosette / Laurel Star) with `>= 6.43:1` parchment contrast & `19.46:1` HC AAA. |
| **4** | **360×660 Card Collision / Truncation from Adding Gallery Trophy Pip** | Pip (`14px`) + count (`~78px`) live together inside `.fb-hub-card-count-cluster` on Line 2 of `.fb-hub-card-top` on Portrait (`96px <= 150px` available, `+0px` vertical height!) and right-aligned on Desktop (`+0px` vertical height!). |
| **5** | **Split-Brain Vault Unseal Miss (Unsealing a Back-Cover Vault fails to trigger `Vault Archivist` toast)** | Wire the exact same `evaluateTrophyCabinet` → `diffUnlockedTrophies` hook into **BOTH** `handlePuzzleSolved` **AND** `handleVaultCracked` in `BookShell.tsx`! |

### Pre-Committed Kill Criteria (Annie Duke Tripwires)
- **KILL / REWORK immediately** if `dist/assets/index-*.js` exceeds **`330 kB`** after Sprint 7B integration.
- **KILL / REWORK immediately** if any Trophy Cabinet text or label falls below **`13px`** (`TINY_CSS_FONT_HITS > 0`) or `4.5:1` WCAG AA contrast.
- **KILL / REWORK immediately** if any returning Sprint 6 save (`68/68` or `80/80` pages) triggers `> 0` unlock toasts on initial boot.
- **KILL / REWORK immediately** if adding the Gallery metallic pip causes `> 0` text collisions, clipped badges, or card height bloat on `360×660` Portrait.

---

## 7. Stage 7B Execution & Binary Definition of Done (Ready Once Freeze Lifts)

1. **Files Owned & Edited in Stage 7B:**
   - `src/shell/storage.ts` (`TROPHY_META_STORAGE_KEY`, `loadTrophyMeta`, `saveTrophyMeta`, additive `PageSaveRecord` fields)
   - `src/shell/TrophyMedallionSvg.tsx` *(new, pure zero-JSON inline geometric SVG medallions + `TrophyTierPip` — routed to `shell-gallery` / `puzzles-shared`)*
   - `src/shell/TrophyCabinetPanel.tsx` *(new, consumes `trophyCatalogAdapter.ts` — routed to `shell-almanac`)*
   - `src/shell/KeepsakeDrawer.tsx` (3-tab `Issue Seals | Omnibus Stamps | Trophy Cabinet` + `initialAwardsTab` deep link)
   - `src/shell/TocSheet.tsx` (`trophySnapshot` prop, `O(1)` `getHighestTrophyTierForKind` card pip + cross-edition group header pip)
   - `src/shell/BookShell.tsx` (memoized `trophySnapshot`, silent retroactive baseline sync, live solve + vault-crack diffing, lazy `formatUnlockedTrophyToast`, engraved parchment toast + `+420ms` chime)
   - `src/styles/book.css` (Trophy Cabinet tray, 5-mode filter bar, detail slip, gallery pip cluster, unlock toast, and full `[data-high-contrast='true']` AAA overrides)
   - `vite.config.ts` (verify `trophyCatalogAdapter.ts` + `trophy-cabinet-catalog.json` strictly isolated from `index`)
   - `tests/contracts/shell-components.test.ts` + `tests/contracts/shell-storage.test.ts`
2. **Binary Acceptance Gates (All Required Before Reporting Stage 7B Complete):**
   - `npx.cmd tsc --noEmit` → `0` errors
   - `npx.cmd vitest run tests/contracts/` → `100%` pass (locking 3-tab Keepsake, 5 filters, `5` overall + `35` genre plaques, `120` medallion states, Gallery `toc-card-trophy-pip`, silent retroactive boot sync, live unlock toast + `+420ms` chime, and High-Contrast rendering)
   - `npx.cmd vite build` → `index-*.js < 330 kB` (`+0.00 kB` trophy JSON in `index`!)
   - `python tests/e2e/audit_static.py` → `0` findings (`ST-01..ST-12`)
   - `TINY_CSS_FONT_HITS=0`, `DIST_ROOT_LEAKS=0`, `SW_CHECK_EXIT=0`
   - Live 4-Viewport Headless Edge visual inspection (`360×660`, `390×844`, `844×390`, `1280×800`) across Standard + High-Contrast Ink covering: Trophy Cabinet tab (Overall + 35 Genres + detail slip + filters), Puzzle Gallery with Bronze/Silver/Gold pips (`0` collisions/clipping), and live Bronze/Gold unlock toast!
