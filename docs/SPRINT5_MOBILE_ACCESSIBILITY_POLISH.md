# SPRINT 5 MOBILE ERGONOMICS & ACCESSIBILITY POLISH AUDIT (`9.5 → 9.8/10`)

**Author:** UI Director (`dceb3527-125e-4a39-a918-4c1cb2df6415`)  
**Status:** Read-Only Forensic Audit (Authored During Sprint 4 Gold Freeze — Zero `src/`/`tests/`/`public/`/`content/` Edits)  
**Scope Audited:** `CoverView.tsx`, `TocSheet.tsx`, `BookShell.tsx`, `KeepsakeDrawer.tsx`, `HowToPlaySheet.tsx`, `PreferencesSheet.tsx`, `SolvedStampOverlay.tsx`, `PaperKeyboard.tsx`, `PaperLogicPad.tsx`, `PencilTray.tsx`, `MarginNote.tsx`, and `src/styles/book.css`.

---

## 1. `:focus-visible` Keyboard Navigation & Modal Focus Lifecycle

### Verified Solid Baseline
- Explicit high-contrast `:focus-visible` outlines already exist for `.fb-btn` / `.fb-key-hit` (`2.5px solid var(--cobalt)`, `book.css:664–668`), `.fb-desk-ribbon-btn` (`2.5px solid #F0B841`, `book.css:670–673`), `.fb-cover-open-blade` (double inset cream/ink frame, `book.css:675–678`), and `.fb-volume-pips` (`2px solid var(--cobalt)`, `book.css:6257–6258`).
- `KeepsakeDrawer`, `PreferencesSheet`, and `HowToPlaySheet` all render `role="dialog" aria-modal="true"`, auto-focus their Close/Done/Got It button on mount (`preventScroll: true`), and close cleanly on `Escape`.

### Concrete Sprint 5 Upgrades
1. **Restore Trigger Focus on Modal Close (`BookShell.tsx`):**
   - **Finding:** Opening `Keepsake`, `Comfort`, or `? Guide` moves focus inside the modal, but dismissing via `Escape` or backdrop click drops focus back onto `document.body` instead of returning it to the originating button.
   - **Fix:** Capture `lastTriggerRef.current = document.activeElement as HTMLElement | null` before opening any sheet in `BookShell.tsx` and invoke `lastTriggerRef.current?.focus({ preventScroll: true })` inside a post-close effect when the sheet unmounts.
2. **Explicit `:focus-visible` Rings on All Non-`.fb-btn` Interactive Controls (`src/styles/book.css`):**
   - **Finding:** Custom button/card classes such as `.fb-almanac-row`, `.fb-field-ledger-curio-btn`, `.fb-hub-card`, and `.fb-pencil-slot` should explicitly share the `2.5px solid var(--cobalt); outline-offset: 2px;` `:focus-visible` rule (and `var(--ink)` / `3px` in `High Contrast Ink`) so keyboard tabbing never hits a faint browser-default halo.
3. **WAI-ARIA Arrow-Key Navigation on `role="tablist"` (`TocSheet.tsx` & `KeepsakeDrawer.tsx`):**
   - **Finding:** Both Mood Filter tabs (`TocSheet.tsx:614–655`) and Collector Stamp Folio tabs (`KeepsakeDrawer.tsx:2115–2140`) expose clean `role="tab"` + `aria-selected`, but rely on `Tab` rather than standard `ArrowLeft` / `ArrowRight` / `Home` / `End` tablist navigation.
   - **Fix:** Add a shared 12-line `handleTablistKeyDown()` helper so keyboard users can arrow smoothly across tabs with roving `tabIndex`.
4. **`CompletionRibbon` Landmark Semantics (`SolvedStampOverlay.tsx:216`):**
   - **Finding:** `CompletionRibbon` currently declares `role="dialog"` without `aria-modal` or initial button focus while keeping the solved puzzle board visible behind it.
   - **Fix:** Either change to `role="region" aria-label="Puzzle Completed"` (matching a non-blocking editorial celebration ribbon) OR auto-focus the primary `Next Page` / `Admire Page` button on reveal when solved via keyboard.

---

## 2. `aria-live` Announcements & Screen-Reader Ergonomics

### Verified Solid Baseline
- `BookShell.tsx:1840` mounts a dedicated `role="status" aria-live="polite"` announcer; `MarginNote.tsx`, `KeepsakeDrawer.tsx` (vault dial feedback & award detail slip), `UpdateCheckControl.tsx`, and `PencilTray.tsx` (selected pigment swatch) all announce cleanly.

### Concrete Sprint 5 Upgrades
1. **Confirm Comfort Setting Toggles via Live Announcer (`BookShell.tsx`):**
   - Fire `announce('High contrast ink enabled')` / `'Standard ink restored'` and `'Reduced motion enabled'` / `'System motion restored'` when toggled in `PreferencesSheet`, giving instant screen-reader confirmation alongside `aria-pressed`.
2. **De-Chatter Rapid Progress Ticks in `.fb-context-strip` (`BookShell.tsx:2579`):**
   - **Finding:** `.fb-context-strip` currently wraps the entire clue + live progress counter (`1/8`, `2/8`, `3/8`) in `role="status" aria-live="polite"`. On fast letter-by-letter typing or multi-tap logic grids, screen readers queue rapid redundant counter announcements.
   - **Fix:** Remove `aria-live="polite"` from the high-frequency numeric counter badge and keep live announcements strictly on meaningful transitions (active clue text change, hint reveal, solve, and non-spoiler retry) routed through `BookShell`'s central polite announcer.
3. **Add `aria-live="polite"` to Curated Playlist Tagline (`TocSheet.tsx:763`):**
   - `.fb-curated-playlist-note` has `role="status"` — add explicit `aria-live="polite"` for cross-browser assistive-tech consistency when switching between the 12 Curated Mini-Books.
4. **Verify Full Keyboard Parity on `PaperKeyboard` (`PaperKeyboard.tsx`):**
   - `PaperLogicPad.tsx` already guards keyboard activation cleanly (`onClick={(e) => { if (e.detail === 0) trigger... }}`). Audit every button in `PaperKeyboard.tsx` (letter keys, Backspace, Primary Action) to confirm `Enter` / `Space` activation (`e.detail === 0`) emits identical `KeyboardEventPayload` events without double-firing on touch pointerup.

---

## 3. `prefers-reduced-motion: reduce` & Explicit `[data-reduced-motion='true']` Parity

### Verified Solid Baseline
- `src/styles/book.css:6846–6917` maintains full parity between OS `@media (prefers-reduced-motion: reduce)` and the persisted user Comfort override `.fb-root[data-reduced-motion='true']` across page flips, stamp slams, confetti/ripples, vault bursts, buttons, keycaps, pencils, and medallions.

### Concrete Sprint 5 Upgrades
1. **Include Sprint 3/4 Transitioned Selectors in Both Reduced-Motion Blocks (`book.css:6863` & `6901`):**
   - Add `.fb-almanac-row-fill`, `.fb-hub-card`, `.fb-volume-tab`, `.fb-key-pop`, and `.fb-shelf-nudge` to `transition: none; animation: none;` under BOTH `.fb-root[data-reduced-motion='true']` and `@media (prefers-reduced-motion: reduce)`.
2. **Respect Reduced Motion on Programmatic `scrollIntoView` (`CoverView.tsx:62`, `TocSheet.tsx:144`):**
   - Ensure any Sprint 5 horizontal shelf centering passes `behavior: isReducedMotion ? 'auto' : 'smooth'` so the active volume snaps instantaneously when reduced motion is active.

---

## 4. `High Contrast Ink` (`[data-high-contrast='true']`) Audit

### Verified Solid Baseline
- Pass 17 & Pass 23 visual torture sweeps locked darkened ink (`#0B0A09`), pure cotton paper (`#FFFDF8`), WCAG-AAA darkened accent inks (`#9E2418`, `#103766`, `#174B2E`, `#4A330B`), and crisp ink borders across keycaps, number pads, stamp tools, gallery cards, vault slots, and Almanac badges (`book.css:495–554`).

### Concrete Sprint 5 Upgrades
1. **Strengthen Locked Brass Medallions & Disabled Button Contrast in High Contrast Mode:**
   - **Finding:** Visual inspection of `keepsake32_hc_390x844.png` showed earned medallions pop brilliantly, while locked SVG medallion strokes (`#C7BDAA`) and `.fb-btn:disabled` (`opacity: 0.36`, `book.css:681`) are noticeably faint under High Contrast Ink.
   - **Fix:** Under `.fb-root[data-high-contrast='true']`, raise `.fb-btn:disabled` opacity to `0.52`, darken locked `.fb-award-plaque[data-unlocked='false']` border/text contrast, darken `.fb-custom-preset-btn` & `.fb-howto-diagram-stage` borders to `var(--ink)`, and pass a `highContrast` prop (or CSS custom property `--howto-caption-ink`) into `HowToPlaySheet` so SVG diagram captions step from `#4A4E54` → `#1C1B19`.
2. **Guarantee `>= 7:1` Contrast on `PaperKeyboard` `present` (Amber) & `absent` (Slate) Keycaps:**
   - Under `[data-high-contrast='true']`, enforce `#0B0A09` ink on amber `#F0B841` (`present`) keys with a `2px solid #0B0A09` border, and `#FFFDF8` ink on deepened `#2B2E33` (`absent`) keys so Wordle / Cross-Wordle / Hangman key states remain effortless in direct sunlight.

---

## 5. Tap Targets (`>= 44×44px`) & Mobile Typography / Spacing Polish (`360×660`, `390×844`, `844×390`)

### Verified Tap-Target Audit Across All Shell Controls
- **Passing `>= 44×44px`:** Base `.fb-btn` (`44×44px`), `.fb-volume-tab` (`44×44px`), `.fb-key-hit` vertical height (`46px` standard / `44px` on `360×660` & `844×390`), Hangman 9-9-8 rack (`46px` / `44px`), `.fb-vault-action-link` (`44px`), `.fb-custom-preset-btn` (`45px` verified in live Edge across all 4 viewports), and zero CSS font rules `< 13px` (`TINY_CSS_FONT_HITS=0`).

### Five High-Leverage Micro-Polish Opportunities (`9.5 → 9.8/10`)
1. **`.fb-field-ledger-curio-btn` (`book.css:3988`, currently `min-height: 36px`):**
   - Desktop-only right now, but bump to `min-height: 40px` on fine pointers and `min-height: 44px` under `@media (pointer: coarse)` so touch-screen laptops and tablets never encounter a `< 44px` button.
2. **Edge-to-Edge QWERTY Breathability on `360×660` Portrait (`book.css:4280–4298`):**
   - On `360px` width minus `16px` spine and `8px` tray padding (`336px / 10` = `33.6px` per Row-1 key width), trimming `.fb-dock-region` horizontal padding to `2px` on `portrait-tight` QWERTY pages (matching Hangman's edge-to-edge layout at `book.css:4236`) gains **`+1.4px` per key (`~35px × 44px`)** with zero layout risk and works alongside GX-03 slide-to-correct + `+48px` keycap preview.
3. **16-Pigment Artist Tin Horizontal Touch Width on `360×660` (`book.css:4895–4898`):**
   - Eight swatches per row across `336px` yields `42×46px` per slot; trimming `.fb-pencil-tray` horizontal padding by `4px` on `portrait-tight` brings each Artist Tin slot to `43–44px × 46px`.
4. **Clean Bottom Fade Inside `Pick ▾` Curated Panel (`playlists12_std_360x660.png` & `playlists12_std_844x390.png`):**
   - Live Sprint 4 screenshots showed the scrollable `.fb-custom-genre-list` row grazing the bottom panel edge mid-glyph (`✓ Connections` on `360×660`, `✓ Queens` on `844×390`). Add `padding-bottom: 14px` + a subtle `14px` bottom paper gradient mask when scrollable so overflowing genre rows fade gracefully like printed parchment instead of slicing cleanly through baseline descenders.
5. **Hardware Notch & Home-Indicator Safe-Area Audit (`env(safe-area-inset-*)`):**
   - Confirm `padding-bottom: max(8px, env(safe-area-inset-bottom))` on `.fb-dock-region`, `.fb-cover-colophon`, and `.fb-keepsake-body`, plus `padding-inline: max(10px, env(safe-area-inset-left)) max(10px, env(safe-area-inset-right))` on `landscape` (`844×390`) headers and shelf arrows so notched phones in Landscape never clip `<` / `>` controls or top-bar icons.

---

## 6. Sprint 5 Verification Matrix (Binary Gates)
- **Automated Playwright A11y Pass:** Verify `:focus-visible` visibility + post-close focus restoration across all 3 modals (`Keepsake`, `Comfort`, `? Guide`), `ArrowLeft`/`ArrowRight` tablist switching, zero `aria-live` spam on rapid typing, and `0` sub-44px coarse-pointer tap targets across `360×660`, `390×844`, and `844×390`.
- **Visual High-Contrast & Reduced-Motion Diff:** Inspect live Edge screenshots of `KeepsakeDrawer` (locked + earned stamps), `PaperKeyboard` (absent/present/correct states), `HowToPlaySheet`, and `Pick ▾` (`360×660` & `844×390`) under `[data-high-contrast='true']` and `[data-reduced-motion='true']`.
