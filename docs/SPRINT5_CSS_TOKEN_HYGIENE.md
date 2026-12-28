# SPRINT 5 CSS TOKEN HYGIENE, DEAD-SELECTOR PRUNING & VOLS. 4–10 WCAG CONTRAST AUDIT

**Author:** UI Director (`dceb3527-125e-4a39-a918-4c1cb2df6415`)  
**Status:** Read-Only Forensic Audit (Authored During Sprint 4 Gold Freeze — Zero `src/`/`tests/`/`public/`/`content/` Edits)  
**Target File Audited:** `src/styles/book.css` (`6,917` lines · `164.7 kB` source · `136.34 kB` built / `21.56 kB` gzipped · `443` `.fb-*` class selectors).

---

## 1. Unused CSS Custom Properties & Phantom High-Contrast Selectors (High-Value Catches!)

### A. Six Defined CSS Variables With Zero `var()` Consumers
Automated parsing of `src/styles/book.css` found **6 declared custom properties never read anywhere**:
- `--card-border-width` *(notably set to `1.5px` inside `[data-high-contrast='true']` at `book.css:508`, yet zero rules reference `var(--card-border-width)`!)*
- `--card-shadow`
- `--genre-secondary`
- `--stamp-border-style`
- `--stamp-radius`
- `--wash-highlight`

**Sprint 5 Action:** Either wire `var(--card-border-width)` into `.fb-hub-card` / `.fb-award-plaque` / `.fb-vault-slot` so High Contrast Ink thickens borders automatically, or prune the remaining 5 dead theme variables to keep `:root` lean.

### B. Dead / Mismatched `.fb-*` Class Selectors (`8` Genuine Cleanup Targets out of `443`)
Cross-checking all `443` `.fb-*` classes in `book.css` against `src/**/*.ts(x)` and `index.html` identified `11` non-literal matches:
- **3 Intentional Dynamic Classes (KEEP!):** `fb-confetti-piece--diamond`, `fb-confetti-piece--fleuron`, `fb-confetti-piece--star` (built via template string in `SolvedStampOverlay.tsx`).
- **5 Mismatched High-Contrast Selectors (`book.css:515–518, 542` — FIX IN SPRINT 5!):**
  - `.fb-action-btn`, `.fb-folio-btn`, `.fb-rail-btn`, `.fb-prefs-seg-btn`, `.fb-hub-tab` do not match active JSX class names! Replace them with the actual rendered classes (`.fb-folio-action-btn`, `.fb-desk-ribbon-btn`, `.fb-mood-tab`, `.fb-segmented-btn`, `.fb-custom-preset-btn`) so High Contrast Ink border/fill overrides apply to 100% of live controls.
- **3 Legacy Unused Selectors (PRUNE IN SPRINT 5!):**
  - `.fb-hub-svg-art`, `.fb-logic-stage`, `.fb-spot-diff-divider` (leftover from early Sprint 1–2 prototypes).

### C. Duplicate Selector Blocks (`9` Exact Pairs to Audit & Consolidate)
Exact-match selector scan found `9` duplicate selector blocks:
1. Five grand-miniature cover selectors (`.fb-cover-art-frame`, `.fb-cover-art-img`, `.fb-cover-art-stage`, `.fb-cover-seal`, `.fb-cover[data-has-volume-switcher='true'] .fb-cover-seal`) — verify intentional `@media` overrides vs mergeable same-scope declarations.
2. Two Desktop blocks (`.fb-desk-chrome`, `.fb-landscape-body`) and two Landscape blocks (`.fb-custom-folio-panel`, `.fb-workbench-side > *`) — consolidate same-scope declarations cleanly in Sprint 5.

---

## 2. Hardcoded Hex Colors → Semantic Print CSS Tokens (`131` Occurrences)

Excluding lines `1–555` (where `:root`, theme variants, and `[data-high-contrast='true']` declare tokens), `book.css` contains **`131` hardcoded hex occurrences across `69` unique values**. Replacing the top recurring raw hex literals with semantic print tokens ensures **High Contrast Ink** and all 5 book themes cascade automatically without per-selector overrides:

| Raw Hex | Body Occurrences | Canonical Print Token Replacement | High Contrast Ink Override |
| :--- | :---: | :--- | :--- |
| `#FFFDF8` | `9` | `var(--paper-keycap)` | `#FFFFFF` |
| `#D49A2A` | `8` | `var(--brass-gold)` *(decorative rules/rims ONLY — never body text!)* | `#8F5E1E` |
| `#FAF7F0` | `6` | `var(--ink-on-accent)` / `var(--paper)` | `#FFFFFF` |
| `#266541` | `6` | `var(--press-green)` | `#174B2E` |
| `#C23B2B` | `6` | `var(--vermilion)` | `#9E2418` |
| `#1C1B19` | `4` | `var(--ink)` | `#0B0A09` |
| `#E5DEC9` | `4` | `var(--paper-warm)` | `#F4EFE2` |
| `#96261A` | `4` | `var(--vermilion-deep)` *(new shared seal/stamp token)* | `#7A190E` |
| `#1A6B6A` | `3` | `var(--peacock-teal)` *(new shared glaze/ocean token)* | `#114E51` |
| `#DF8234` / `#F0B841` | `6` | Decorative gold/amber fills ONLY (`--amber-accent` / `--gold-foil`) | Darkened stroke `var(--ink)` |

---

## 3. WCAG 2.1 Contrast Audit Across All 10 Volumes + Both Arcades (Vols. 1–10 & High Contrast Overrides)

Computed exact WCAG 2.1 relative-luminance contrast ratios for every anthology volume accent hue against Standard Cotton-Rag Paper (`#F7F3E9`) and High Contrast Paper (`#FFFDF8`):

| Volume / Token | Primary Accent Hex | Std Paper (`#F7F3E9`) | HC Paper (`#FFFDF8`) | Status & Sprint 5 Text-Legibility Rule |
| :--- | :---: | :---: | :---: | :--- |
| **Vol. 01 · Pocket Watch** | `#C23B2B` | `4.79:1` | `5.22:1` | **PASS-AA** · Use `#9E2418` (`7.60:1` AAA) in `[data-high-contrast='true']` |
| **Vol. 02 · Archipelago** | `#205B7A` | `6.68:1` | `7.28:1` | **PASS-AAA (HC)** · Safe as direct ink & decorative accent |
| **Vol. 03 · Conservatory** | `#653C78` | `7.67:1` | `8.36:1` | **PASS-AAA** · Safe as direct ink & decorative accent |
| **Vol. 04 · Midnight Express** | `#1D4E89` | `7.57:1` | `8.25:1` | **PASS-AAA** · Safe as direct ink & decorative accent |
| **Vol. 05 · Botanical Dome** | `#266541` | `6.27:1` | `6.84:1` | **PASS-AA** · Use `#174B2E` (`9.52:1` AAA) in `[data-high-contrast='true']` |
| **Vol. 06 · Sunken Library** | `#1B6B6E` | `5.62:1` | `6.12:1` | **PASS-AA** · Use `#114E51` (`9.01:1` AAA) in `[data-high-contrast='true']` |
| **Vol. 07 · Cloud Ballroom** | `#7A3E65` | `7.01:1` | `7.64:1` | **PASS-AAA** · Safe as direct ink & decorative accent |
| **Vol. 08 · Boulangerie** | `#9A3424` | `6.56:1` | `7.15:1` | **PASS-AAA (HC)** · Safe as direct ink & decorative accent |
| **Vol. 09 · Cedar Pagoda** | `#2E5A44` | `7.12:1` | `7.76:1` | **PASS-AAA** · Safe as direct ink & decorative accent |
| **Vol. 10 · Grand Carnival** | `#B85A1A` | **`4.20:1`** | `4.57:1` | **FAIL-AA (Std Text!)** · Shift text ink to `#9C4510` (`5.65:1` Std) & `#6E2D06` (`10.2:1` HC AAA)! |
| **Arcade (Vol. 1)** | `#B87A1F` | **`3.24:1`** | **`3.54:1`** | **FAIL-AA (Text!)** · Keep `#B87A1F` strictly for 3px spine stripes/fills; route text labels to `--brass-ink` (`#735318` `6.5:1` Std / `#4A330B` `11.5:1` HC)! |
| **Arcade II** | `#8A5D22` | `5.16:1` | `5.63:1` | **PASS-AA** · Use `#4A330B` (`11.5:1` AAA) in `[data-high-contrast='true']` |
| **Decorative Golds (`#D49A2A`, `#F0B841`)** | `#D49A2A` / `#F0B841` | `2.24:1` / `1.63:1` | `2.44:1` / `1.78:1` | **DECORATIVE ONLY** · Banned as foreground text color on light paper; always pair with `--brass-ink` or `--ink` for text! |

### Recommended Sprint 5 Volume-Accent Architecture (`--vol-accent` vs `--vol-ink`)
- Split every volume switcher tab & Almanac row CSS variable into **two explicit tokens**:
  1. `--vol-accent`: luminous decorative spine stripe, progress fill, and active bottom rule (`#C23B2B`, `#B87A1F`, `#B85A1A`, etc.).
  2. `--vol-ink`: guaranteed `>= 5.0:1` Standard / `>= 7.5:1` High Contrast text ink (via shared `getLegibleParchmentInk()` helper, unified across `keepsakeAwards.ts`, `CoverView.tsx`, `TocSheet.tsx`, and `KeepsakeDrawer.tsx`)!
- Under `.fb-root[data-high-contrast='true']`, override `--vol-ink: var(--ink)` (or per-volume AAA ink map) globally so **all 10 issues + both Arcades pass WCAG-AAA (`>= 7.0:1`) automatically** with zero future regressions!

---

## 4. Sprint 5 Hygiene Definition of Done
- **Zero Unused Variables & Zero Mismatched High-Contrast Selectors:** `0` dead `.fb-*` selectors in `book.css`; High Contrast Ink selectors 100% matched to live DOM classes.
- **Top Hardcoded Hexes Tokenized:** Reduce body raw hex count from `131` → `< 40` (retaining only intentional bespoke seal/wax gradients).
- **12/12 Volume Text Accents `>= 4.5:1` (Std) & `>= 7.0:1` (HC):** Enforce automated contrast check across all published volumes (`Vol. 01..10`, `Arcade`, `Arcade II`) in `tests/contracts/shell-components.test.ts`.
