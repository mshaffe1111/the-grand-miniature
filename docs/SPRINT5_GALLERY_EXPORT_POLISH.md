# SPRINT 5 KEEPSAKE ART GALLERY & ARCHIVAL PRINT EXPORT PLAN (4–10+ FRAMED PLATES)

**Author:** UI Director (`dceb3527-125e-4a39-a918-4c1cb2df6415`)  
**Status:** Read-Only Blueprint (Authored During Sprint 4 Gold Freeze — Zero `src/`/`tests/`/`public/`/`content/` Edits)  
**Target Surface:** `Your Hand-Colored Keepsakes` inside `src/shell/KeepsakeDrawer.tsx:976–1060, 1151–1163, 2219–2340` & `src/styles/book.css` across `Vol. 01` (*Sun-Moth*, *Brass Airship*), `Vol. 02` (*Glass Jellyfish*), `Vol. 03` (*Clockwork Dragonfly*), `Vol. 04` (*Art-Deco Route Plate*), through `Vol. 10`.

---

## 1. Responsive Archival Exhibition Layouts (`360×660`, `390×844`, `844×390`, `1280×800`)

Currently `.fb-studio-masterpiece-gallery` renders framed plates in a compact stack ideal for `1–3` paintings. Scaling gracefully to **`4–10+` hand-colored plates** across Issues `01–10` requires viewport-aware salon layouts that preserve zero-clip aspect ratios and `>= 44×44px` controls:

| Viewport | `1–2` Framed Plates | `3–10+` Framed Plates (`data-plate-count="many"`) |
| :--- | :--- | :--- |
| **Mobile Portrait (`360×660`, `390×844`)** | Generous single-column matted showcase with full-width caption & twin `44px` actions. | **2-column matted exhibition grid** (`grid-template-columns: repeat(2, minmax(0, 1fr))`, `gap: 10px`). Uniform `4:5` museum mat aperture (`object-fit: contain` on warm rag — NEVER crops wingtips, airship rigging, or jellyfish tendrils!). Compact side-by-side `44×44px` icon+label actions (`Save` / `Reopen`) cleanly beneath each mat. |
| **Mobile Landscape (`844×390`)** | 2-up centered museum shelf. | **Horizontal snap-scroll salon rail** (`scroll-snap-type: x proximity`, `2.5–3` matted prints visible side-by-side, frameless brass `‹` / `›` arrows on overflow) — prevents endless vertical scrolling inside a `390px`-tall sheet! |
| **PC / Desktop (`1280×800`, `1440×900+`)** | 2-up balanced collector plinth. | **3-column archival print salon** (centered 2-col symmetry for `4` plates; clean 3-col salon for `3, 5–10+` plates) + optional 1-click **Full-Mat Lightbox Preview** (`Esc` to close, focus restored) so desktop artists can admire high-DPI brushwork before saving. |

---

## 2. Archival Double-Bevel Mat Borders & WCAG-Legible Issue Provenance Badges

### Zero-Boxy Editorial Framing (Zero Pill Clutter!)
- **Double-Bevel Archival Mat (`.fb-studio-masterpiece-frame`):**
  - Outer thin letterpress border (`1px solid rgba(28, 27, 25, 0.32)`, `var(--ink)` in High Contrast) → `8px` warm cotton-rag mat (`var(--paper)`) → recessed `1px` antique-brass aperture bevel (`rgba(143, 94, 30, 0.55)`) → plate `<img>` (`decoding="async" loading="lazy"`).
  - Zero heavy drop-shadow SaaS cards or rounded-pill overlays over the player's artwork!
- **Issue Provenance Strip (`.fb-studio-masterpiece-vol`, `KeepsakeDrawer.tsx:2270`):**
  - **Audit Catch:** Currently sets `style={{ color: item.volumeAccentHex }}` directly, which drops below WCAG-AA `4.5:1` on bright volume hues (`Vol. 10 #B85A1A` = `4.20:1`) and needs darkened ink in High Contrast mode.
  - **Fix:** Pair a thin `2.5px` left-edge volume color rule (`--vol-accent`) with `getLegibleParchmentInk(item.volumeAccentHex)` for the tabular issue caption (`Vol. 01 · p. 03`, `Vol. 03 · p. 03`, `Vol. 04 · p. 12`) — overriding to `var(--ink)` in `[data-high-contrast='true']`.
- **Optional Issue Filter Bar (`>= 6` plates):** Once a collector has framed `6+` plates across multiple volumes, mount a whisper-thin underline bar (`All Prints (N)` · `This Issue`) so finding a specific volume's masterpiece is instant.

---

## 3. Client-Side Archival Framed PNG Export (`Save Print`)

Today `handleSavePrint()` (`KeepsakeDrawer.tsx:1151–1163`) triggers an immediate local download of raw `artworkDataUrl` with clean filename `buildPrintDownloadFilename(shortTitle, artworkDataUrl)`.

### Sprint 5 Archival Print Compositor (`composeArchivalPrintPng`)
- On clicking **`Save Print`**, composite the player's `artworkDataUrl` client-side onto an offscreen `<canvas>` (zero network, instant `< 80ms`, automatic fallback to raw `artworkDataUrl` if offscreen canvas or image decode fails):
  1. **Archival Cotton-Rag Sheet:** `#F7F3E9` warm cotton-rag background with generous museum mat margins (`+8%` left/right/top, `+15%` weighted bottom gallery mat).
  2. **Engraved Aperture Hairlines:** Crisp `2px` charcoal outer rule + `1.5px` burnished-brass inner mat bevel (`#8F5E1E`) framing the hand-colored plate cleanly with zero crop.
  3. **Letterpress Titleplate Colophon (Bottom Mat):**
     - Title in serif (`Fraunces` / Georgia fallback): e.g. `THE CLOCKWORK GLASS DRAGONFLY`
     - Subtle tabular colophon beneath: `THE GRAND MINIATURE · VOL. 03 · P. 03 · ROYAL POCKET PRESS`
  4. **Clean Versioned Filename:** `grand-miniature-vol03-dragonfly.png` (preserving existing `buildPrintDownloadFilename` unit contract while adding volume slug cleanly).
  5. **Polite Live Confirmation:** Keep `✓ Print saved!` state (`2800ms`) + announce `"Saved framed print of <Title>"` via `BookShell`'s `aria-live="polite"` announcer.

---

## 4. 10-Volume `localStorage` Quota Hygiene (`gm_artwork_*` Scaling)

- **Real Risk Found:** Storing `10+` uncompressed high-resolution `data:image/png;base64,...` plates directly in `localStorage` (`gm_artwork_*`) can hit browser `5 MB` quotas (`QuotaExceededError`) around Issue No. 06–08.
- **Sprint 5 Safeguard:**
  - Persist `gm_artwork_<puzzleId>` at high-craft `image/webp` (`quality: 0.92`, `~110–220 kB/plate` → **10–20 full plates fit safely under `2.5 MB`**), falling back cleanly to `image/png` where WebP canvas encoding is unavailable.
  - Always export **lossless `.png`** via `composeArchivalPrintPng` when the user taps `Save Print`, so downloaded prints remain gallery-sharp while `localStorage` stays feather-light and 100% crash-proof!

---

## 5. Sprint 5 Binary Definition of Done
- **4-Viewport Visual Lock (`360×660`, `390×844`, `844×390`, `1280×800`, Std + High Contrast Ink):** Seed `6` cross-volume hand-colored plates (`Vol. 01` Sun-Moth & Airship, `Vol. 02` Jellyfish, `Vol. 03` Dragonfly, `Vol. 04` Route Plate, `Vol. 05` Botanical Plate) and verify 2-col Portrait grid, horizontal snap-scroll Landscape rail, 3-col Desktop salon, zero clipped artwork, `>= 44×44px` Save/Reopen buttons, and WCAG-AA/AAA issue badges.
- **Export Verification:** Unit + E2E test confirming `composeArchivalPrintPng` outputs a valid `data:image/png` with non-empty dimensions, zero nested `<button>` tags, zero native `<input>` elements, and graceful `QuotaExceededError` safety.
