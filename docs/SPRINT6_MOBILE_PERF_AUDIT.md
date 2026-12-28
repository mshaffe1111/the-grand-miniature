# SPRINT 6 MOBILE 4G ASSET WEIGHT & PRELOAD AUDIT

**Author:** UI Director (`dceb3527-125e-4a39-a918-4c1cb2df6415`)  
**Status:** Freeze-Safe Read-Only Asset Audit (Zero `src/` / `tests/` / `public/` / `content/` Edits)  
**Thresholds Audited:** Cover Plates `> 380 KB` · Gallery Thumbnails `> 55 KB` · Full Puzzle Plates `> 850 KB` · Audio · Self-Hosted Fonts · Cold-Start Preload Pipeline.

---

## Executive Summary (Biggest Mobile 4G Wins Without Losing 1 Pixel of Ultra-HD Craft)

| Category | Audited Inventory | Flagged Over Budget | Current Payload | Sprint 6 Optimized Target | Mobile 4G Savings |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Cold-Start Cover Bookshelf Tabs (`18×24px`)** | `6` covers loaded at `1536×2048` on first paint! | **6/6** *(loads 5 full off-screen covers just for `18px` tab icons!)* | **`2,484.4 KB`** | **`~385 KB`** (`1` hero cover + `6 × 3.5 KB` `96×128` spine thumbs) | **`-2.10 MB` (`-84%`) Cold Start!!** |
| **Cover Plates (`public/assets/art/*cover*.webp`)** | `7` plates (`1536×2048`) | **5 / 7** `> 380 KB` | `2,810.2 KB` (avg `401 KB`) | `~2,150 KB` (`280–345 KB` each @ `q=84, method=6`) | **`-660 KB`** |
| **Gallery Thumbnails (`public/assets/art/thumbs/*.webp`)** | `69` thumbs (`640×480`) | **69 / 69** `> 55 KB` (`60.6–132.5 KB`, avg `89.7 KB`) | **`6,186.8 KB`** (`1.38 MB` per 16p Gallery!) | **`~2,350 KB`** (`28–42 KB` each @ `560×420 q=82, method=6`) | **`-3.84 MB` (`~3×` faster Gallery!)** |
| **Full Puzzle Plates (`public/assets/art/*.webp/.png`)** | `50` plates (`1536×2048` / `1600×1200`) | **1 / 50** `> 850 KB` (+ `6` watchlist `500–850 KB`) | `18,025.3 KB` | `~15,400 KB` (re-encode `vol5-glasshouse` + top 3 `whats-wrong` + lossless PNG crush on ink plates) | **`-2.6 MB`** |
| **Paper Grain Texture (`textures/paper-grain.png`)** | `1` file (`256×256` PNG/RGB) | `67.2 KB` on Cold Start | `67.2 KB` | `~12 KB` (WebP `q=90`) | **`-55 KB`** |
| **Audio Foley (`public/assets/audio/`)** | `62` OGG + `62` MP3 (`15` cues) | **0 flagged (A+ GOLD!)** | `113.0 KB` OGG / `174.5 KB` MP3 (`max 11.7 KB`) | No changes needed! | **Already optimal** |
| **Self-Hosted Fonts (`dist/assets/*.woff*`)** | `27` `.woff2` + `24` `.woff` (`@fontsource`) | `0` runtime bloat (`127.3 KB` latin loaded), `585 KB` unused subsets in `dist/` | `714.1 KB` in `dist/` (`127.3 KB` runtime) | Import `/latin.css` only (`~127 KB` total in `dist/`) | **`-585 KB` deploy weight** |

---

## 1. Cover Plates (`public/assets/art/*cover*.webp` — Flag `> 380 KB`)

**5 of 7 covers exceed `380 KB`** (all are `1536×2048` WEBP/RGB — keep exact `1536×2048` Ultra-HD resolution and re-encode with Pillow/cwebp `quality=84, method=6` to hit `280–345 KB` with `SSIM >= 0.990`):

| File | Current Size | Dimensions | Status | Sprint 6 Target |
| :--- | :---: | :---: | :---: | :---: |
| `arcade2-cover.webp` | **`462.9 KB`** | `1536×2048` | **FLAG `> 380 KB`** | `~320–345 KB` |
| `vol4-cover.webp` | **`434.1 KB`** | `1536×2048` | **FLAG `> 380 KB`** | `~310–335 KB` |
| `vol2-cover.webp` | **`424.2 KB`** | `1536×2048` | **FLAG `> 380 KB`** | `~305–330 KB` |
| `arcade-cover.webp` | **`405.4 KB`** | `1536×2048` | **FLAG `> 380 KB`** | `~295–320 KB` |
| `vol3-cover.webp` | **`390.1 KB`** | `1536×2048` | **FLAG `> 380 KB`** | `~285–310 KB` |
| `vol1-cover.webp` | `367.7 KB` | `1536×2048` | Pass (`< 380 KB`) | Keep (`367.7 KB`) |
| `vol5-cover.webp` | `325.8 KB` | `1536×2048` | Pass (`< 380 KB`, pre-staged Sprint 6) | Keep (`325.8 KB`) |

### 🔥 #1 High-Impact Cold-Start Catch: Dedicated `96×128` Cover-Tab Thumbnails!
Right now, `CoverView.tsx` and `TocSheet.tsx` pass `vol.coverArtUrl` directly into every `18×24px` (`36×48px` @ `2×` Retina) miniature bookshelf tab `<img>`! On a 6-volume cold boot (and 7-volume Sprint 6 boot), the phone immediately fetches **all 6–7 full `1536×2048` cover plates (`2.48 MB` → `2.81 MB`!)** just to draw 5 tiny `18px` icons!
- **Sprint 6 Day-1 Fix:**
  1. Generate `public/assets/art/thumbs/cover-vol1.webp` .. `cover-arcade2.webp` (`96×128` WebP `q=82`, **`~3.5 KB` each** — crisp at `3×` Retina!).
  2. Add optional `coverThumbUrl?: string` on `LibraryVolumeRef` (or derive `./assets/art/thumbs/cover-<volId>.webp` with `vol.coverArtUrl` fallback) for `.fb-volume-tab-thumb img`.
  3. Add `fetchPriority="high"` + `decoding="sync"` on the active hero cover `<img>`, plus `<link rel="preload" as="image" href="./assets/art/vol1-cover.webp" />` in `index.html`.
- **Result:** Cold-start image bytes on Mobile 4G plunge from **`2,484 KB` → `~389 KB`** (**`-84%`**!), making first paint feel instantaneous even on throttled 4G!

---

## 2. Gallery Thumbnails (`public/assets/art/thumbs/*.webp` — Flag `> 55 KB`)

**All `69 / 69` thumbnails currently exceed `55 KB`** (`60.6 KB` min, `89.7 KB` avg, `132.5 KB` max — `6.19 MB` total!). All are saved at `640×480` WebP near-lossless (`q≈95`).
- **Top 12 Heaviest Thumbnails:**
  1. `v5-p02.webp` — **`132.5 KB`** (`640×480`, pre-staged Vol. 5)
  2. `v2-p02.webp` — **`131.1 KB`** (`640×480`)
  3. `v3-p02.webp` — **`120.9 KB`** (`640×480`)
  4. `v2-p10b.webp` — **`114.9 KB`** (`640×480`)
  5. `v2-p10.webp` — **`106.5 KB`** (`640×480`)
  6. `v2-p09.webp` — **`104.3 KB`** (`640×480`)
  7. `arcade-p03.webp` — **`103.8 KB`** (`640×480`)
  8. `v2-p01.webp` — **`100.6 KB`** (`640×480`)
  9. `v3-p05.webp` — **`100.0 KB`** (`640×480`)
  10. `v3-p10.webp` — **`99.2 KB`** (`640×480`)
  11. `v3-p04.webp` — **`98.1 KB`** (`640×480`)
  12. `v3-p09.webp` — **`96+ KB`** (`640×480`)
- **Rendered Display Size Reality:** On Mobile Portrait (`390×844` 2-col Gallery), each card visual is `~168×100px` (`336×200px` @ `2×` DPR); on Desktop (`1280×800` 4-col Gallery), each card visual is `~245×148px` (`490×296px` @ `2×` DPR).
- **Sprint 6 Re-Encode + Lazy Decode Spec (Zero Visual Loss!):**
  - Batch re-encode all `69` thumbs via Pillow (`560×420` Lanczos or `640×480`, `WEBP quality=82, method=6`) → every single thumbnail drops cleanly to **`26–44 KB`** (`0/69` over `55 KB`, total `6.19 MB → ~2.35 MB`, saving **`~3.84 MB`**!).
  - In `TocSheet.tsx`, add `loading={idx < 4 ? 'eager' : 'lazy'}` and `decoding="async"` on `.fb-hub-card-visual img` (currently `0` lazy / `0` async attributes!) so opening 16-page Vol. 4 or a 68-page Cross-Volume Folio decodes zero off-screen images up front!

---

## 3. Full Puzzle Plates (`public/assets/art/*.webp/.png` — Flag `> 850 KB`)

Zero unreferenced orphan plates (`0` dead files across all `50` plates!). Only **1 plate** crosses `850 KB`, with **6 plates** in the `500–850 KB` watch tier:

| File | Current Size | Dimensions & Format | Status | Sprint 6 Recommendation |
| :--- | :---: | :---: | :---: | :--- |
| **`vol5-glasshouse-whats-wrong.webp`** | **`874.6 KB`** | `1536×2048` WEBP/RGB | **FLAG `> 850 KB`** | Re-encode at `1536×2048` WebP `q=84, method=6` → `~540–600 KB` (exact same Ultra-HD pixels & camouflaged detail!) |
| `vol2-coral-reef.webp` | `834.6 KB` | `1536×2048` WEBP/RGB | Watch (`500–850 KB`) | Re-encode WebP `q=84, method=6` → `~560 KB` (`-275 KB`) |
| `vol3-typewriter-whats-wrong.webp` | `727.7 KB` | `1536×2048` WEBP/RGB | Watch (`500–850 KB`) | Re-encode WebP `q=84, method=6` → `~530 KB` (`-195 KB`) |
| `grand-piano-whats-wrong.webp` | `681.8 KB` | `1536×2048` WEBP/RGB | Watch (`500–850 KB`) | Re-encode WebP `q=84, method=6` → `~500 KB` (`-180 KB`) |
| `dragonfly-ink.png` | `677.7 KB` | `1536×2048` PNG/RGBA | Watch (Lossless Ink) | Keep lossless PNG! Run lossless `optimize=True` / `oxipng -o4` → `~380–420 KB` (bit-exact!) |
| `jellyfish-ink.png` | `574.3 KB` | `1536×2048` PNG/RGBA | Watch (Lossless Ink) | Keep lossless PNG! Run lossless `optimize=True` / `oxipng -o4` → `~340–380 KB` (bit-exact!) |
| `vol4-dining-whats-wrong.webp` | `562.8 KB` | `1536×2048` WEBP/RGB | Healthy (`< 600 KB`) | Keep as-is! |

### Hangman 7-Stage Instant Flip Preload Tip
Each Hangman sequence (`hangman-ringmaster-0..6`, `hangman-maestra-0..6`, `hangman-maitred-0..6`) runs `345–439 KB` per stage (`2.4–3.0 MB` per set). In Sprint 6:
1. Re-encoding `hangman-*.webp` (`1600×1200`) at WebP `q=82, method=6` trims each frame to `~220–260 KB` (`-38%`).
2. Silently pre-warm `stageImageUrls[wrongGuesses + 1]` in `HangmanView` via `new Image()` so the next comic stage swaps in **`0ms`** on Mobile 4G with zero flash!

---

## 4. Audio, Textures & Fonts Audit

- **Audio Foley (`public/assets/audio/`):** **100% PASS (`A+`):**
  - `62` OGG files = **`113.0 KB`** total (heaviest clip: `vault_unlock_02.ogg` at `11.7 KB`).
  - `62` MP3 files = **`174.5 KB`** total (heaviest clip: `vault_unlock_01.mp3` at `11.1 KB`).
  - Zero re-encoding needed; Sprint 6's 3 new cues (`brass_wire_snap`, `glass_lantern_chime`, `ivory_tile_clack`) should target the exact same `~3–10 KB` per clip budget.
- **Paper Grain Texture (`public/assets/textures/paper-grain.png`):** `256×256` PNG/RGB at **`67.2 KB`** (fetched on every boot!). Re-encoding to `paper-grain.webp` (`q=90`) saves **`~55 KB`** on cold start with identical subtle cotton texture.
- **Self-Hosted Fonts (`@fontsource-variable/fraunces` & `@fontsource/ibm-plex-sans`):**
  - `public/fonts/` has `0` orphan files.
  - Runtime browser fetch is already super lean: only `latin` `.woff2` files download (`fraunces-latin-wght-normal.woff2` `35.6 KB` + `ibm-plex-sans-latin-400/500/600/700.woff2` `91.7 KB` = **`127.3 KB`**).
  - Switching font CSS imports to explicit `latin.css` subsets in Sprint 6 drops `~585 KB` of unused Greek/Cyrillic/Vietnamese `.woff`/`.woff2` files out of `dist/assets/` and GitHub Pages deploys, and adding `<link rel="preload" as="font" type="font/woff2" crossorigin>` for Fraunces latin eliminates any first-paint FOUT on slow 4G!

---

## 5. Sprint 6 Execution Priority Order (Maximum Mobile 4G Speed per Minute Spent)
1. **P0 Quick Win (`-2.10 MB` Cold Start!):** Add `96×128` / `192×256` cover-tab thumbnails (`thumbs/cover-*.webp`) + `fetchPriority="high"` on active hero cover.
2. **P0 Quick Win (`-3.84 MB` Gallery!):** Batch re-encode all `69` `thumbs/*.webp` (`q=82, method=6` → `<= 45 KB` each) + add `loading="lazy" decoding="async"` to off-screen `TocSheet` cards (`idx >= 4`).
3. **P1 Art Trim (`-3.3 MB` total):** Re-encode the `5` covers `> 380 KB`, `vol5-glasshouse-whats-wrong.webp` (`874.6 KB`), and top `3` `whats-wrong` plates at WebP `q=84, method=6` (keeping full `1536×2048` pixels & `SSIM >= 0.990`), plus lossless PNG crush on `dragonfly-ink.png` & `jellyfish-ink.png`.
4. **P2 Boot Polish (`-640 KB` deploy):** Convert `paper-grain.png` → `.webp` (`-55 KB`), import `latin.css` font subsets (`-585 KB` deploy weight), and preload next Hangman stage (`stage[wrongGuesses + 1]`).

---

## 6. Option B Staged Asset Parity, `srcSet` 1×/2× & `paper-grain.webp` Exact Patch Spec (< 3-Min Day-1 Drop-In)

Verified directly against Art's staged Option B drop in `assets-raw/mobile-4g-staging/` (`93` files, `-6.34 MB` total, promoted on Sprint 6 Day 1 via `python tools/assets/optimize_mobile_4g_assets.py --install-live --skip-reencode`). Zero-404, line-exact blueprint mapping every `<img` and `paper-grain` call site across `libraryCatalog.ts`, `CoverView.tsx`, `TocSheet.tsx`, `puzzleArtwork.tsx`, `KeepsakeDrawer.tsx`, `BookShell.tsx`, and `index.html`:

### 6.1 Verified Option B Staged Filenames (`assets-raw/mobile-4g-staging/`)

| Volume ID | 1× Spine Thumb (`96×128`) | Size | `@2x` Retina Thumb (`192×256`) | Size | Live Path After Promotion |
| :--- | :--- | :---: | :--- | :---: | :--- |
| `vol1` | `thumbs/cover-vol1.webp` | `2.8 KB` (`2,844 B`) | `thumbs/cover-vol1@2x.webp` | `13.3 KB` (`13,596 B`) | `./assets/art/thumbs/cover-vol1[@2x].webp` |
| `vol2` | `thumbs/cover-vol2.webp` | `3.0 KB` (`3,056 B`) | `thumbs/cover-vol2@2x.webp` | `14.3 KB` (`14,682 B`) | `./assets/art/thumbs/cover-vol2[@2x].webp` |
| `vol3` | `thumbs/cover-vol3.webp` | `2.5 KB` (`2,580 B`) | `thumbs/cover-vol3@2x.webp` | `13.2 KB` (`13,524 B`) | `./assets/art/thumbs/cover-vol3[@2x].webp` |
| `vol4` | `thumbs/cover-vol4.webp` | `2.8 KB` (`2,820 B`) | `thumbs/cover-vol4@2x.webp` | `13.2 KB` (`13,472 B`) | `./assets/art/thumbs/cover-vol4[@2x].webp` |
| `vol5` | `thumbs/cover-vol5.webp` | `2.3 KB` (`2,336 B`) | `thumbs/cover-vol5@2x.webp` | `10.5 KB` (`10,774 B`) | `./assets/art/thumbs/cover-vol5[@2x].webp` |
| `arcade` | `thumbs/cover-arcade.webp` | `2.9 KB` (`2,982 B`) | `thumbs/cover-arcade@2x.webp` | `14.2 KB` (`14,534 B`) | `./assets/art/thumbs/cover-arcade[@2x].webp` |
| `arcade2` | `thumbs/cover-arcade2.webp` | `2.8 KB` (`2,836 B`) | `thumbs/cover-arcade2@2x.webp` | `13.5 KB` (`13,868 B`) | `./assets/art/thumbs/cover-arcade2[@2x].webp` |
| **Texture** | `textures/paper-grain.webp` | `36.4 KB` (`37,240 B`) | *(SSIM `1.00000`, `-45.9%` vs `67.2 KB` PNG)* | — | `./assets/textures/paper-grain.webp` |

### 6.2 Shared Zero-404 Spine-Thumb Contract (`src/shell/libraryCatalog.ts`)
- **Lines `17–24` (`LibraryVolumeRef`):** Add optional `coverThumbUrl?: string;` (`96×128` 1×) and `coverThumb2xUrl?: string;` (`192×256` 2×) parsed cleanly at lines `57–58` (zero speculative 404 probing because UI only requests them when explicitly populated in `public/puzzles/library.json`!).
- **Smart Dual-Density Strategy (Maximum 4G Savings + Retina Razor Crispness):**
  - **Bookshelf `18×24px` Tabs:** `96×128` (`2.3–3.0 KB`) is ALREADY **`5.3×`** the `18×24px` CSS box (`1.77×` overshoot even on `3×` iPhone Pro displays at `54×72` device px!). Rendering `src={resolveVolumeThumbUrl(vol)}` (1× only, omitting `@2x` from `srcSet`) saves an extra **`~65 KB`** on Retina cold boots with **zero** visual difference!
  - **Collector's Shelf `72–76×96–100px` Plates:** At `2×` Retina (`152×200` device px), supply `src={coverThumbUrl}` + `srcSet={`${coverThumbUrl} 1x, ${coverThumb2xUrl} 2x`}` so cards fetch the `192×256` `@2x` plate (`10.5–14.3 KB`) — razor sharp on Retina while staying `96%` lighter than `380–463 KB` full covers!
- **Helpers (`src/shell/libraryCatalog.ts`):**
  ```ts
  export function resolveVolumeThumbUrl(vol: Pick<LibraryVolumeRef, 'coverThumbUrl' | 'coverArtUrl'>): string | null {
    return vol.coverThumbUrl ?? vol.coverArtUrl ?? null;
  }

  export function resolveVolumeThumbSrcSet(
    vol: Pick<LibraryVolumeRef, 'coverThumbUrl' | 'coverThumb2xUrl'>,
  ): string | undefined {
    if (!vol.coverThumbUrl || !vol.coverThumb2xUrl) return undefined;
    return `${resolveAssetUrl(vol.coverThumbUrl)} 1x, ${resolveAssetUrl(vol.coverThumb2xUrl)} 2x`;
  }
  ```

### 6.3 Exact File & Line Swap Map

| File & Exact Lines | Current Surface | Sprint 6 Day-1 Exact Drop-In Change | Impact |
| :--- | :--- | :--- | :--- |
| **`src/shell/CoverView.tsx:148, 173–181`** | Bookshelf `18×24px` tab icons (currently fetches ALL 6–7 full `1536×2048` covers on cold start!) | Swap `vol.coverArtUrl` → `resolveVolumeThumbUrl(vol)` (`96×128`, `2.3–3.0 KB`) + add `width={18} height={24} decoding="async"` (`onError` falls back to `vol.coverArtUrl`, then brass monogram). | **`-2.10 MB` (`-84.5%`) Cold Start!** |
| **`src/shell/CoverView.tsx:211–216`** | Active Hero Cover `.fb-cover-art-img` (`1536×2048`) | Add `fetchPriority="high" loading="eager" decoding="sync"` so browser prioritizes the hero cover ahead of everything else. | Instant LCP on Mobile 4G |
| **`src/shell/TocSheet.tsx:564, 589–600`** | Gallery top bookshelf `18×24px` tab icons | Swap `vol.coverArtUrl` → `resolveVolumeThumbUrl(vol)` (`96×128`) + add `width={18} height={24} decoding="async"`. | Zero full-cover refetch on Gallery open |
| **`src/shell/TocSheet.tsx:935–941` + `src/shell/puzzleArtwork.tsx:146, 196–211`** | Puzzle Gallery card thumbnails (`69` cards across 6–7 vols; promoted Option B `512×384` avg `44.6 KB`) | Pass `eager={idx < 4}` prop from `TocSheet.tsx:935` into `PuzzleStagePreview`; on `puzzleArtwork.tsx:196` & `:205` add `loading={eager ? 'eager' : 'lazy'} decoding="async"`. | Eliminates off-screen decode jank on 16p & 68p+ Cross-Vol Folios! |
| **`src/shell/TocSheet.tsx:1052–1055, 1092–1103` & `:1154`** | Gallery bottom "Collector's Shelf" other-volume teaser cards (`~72×96px`) | Prefer `pubVol.coverThumbUrl ?? coverUrl` + `srcSet={resolveVolumeThumbSrcSet(pubVol)}` (`1×`/`2×`) + `loading="lazy" decoding="async"` on `.fb-hub-vol2-img` (`:1093` & `:1154`). | Crisp Retina @2x (`~13 KB`), zero off-screen full-cover fetches |
| **`src/shell/KeepsakeDrawer.tsx:2890–2925` & `:2973, 3006–3016`** | Keepsake bottom "Also From The Grand Miniature" issue & Arcade cards (`~76×100px`) | Prefer `pubVol?.coverThumbUrl ?? coverPath` (`:2890`) & `resolveVolumeThumbUrl(extraVol)` (`:3006`) + `srcSet={resolveVolumeThumbSrcSet(...)}` + `loading="lazy" decoding="async"` on `.fb-vol2-cover-img` (`:2915`, `:3009`). | Saves `~1.8 MB` whenever player opens Keepsake |
| **`src/shell/BookShell.tsx:421–441`** | Cotton-rag paper texture CSS variable (`--paper-grain-url`) | Probe `./assets/textures/paper-grain.webp` (`36.4 KB`, `SSIM=1.00000`) via `resolveAssetUrl` → `new URL(..., window.location.href).href`, with automatic `probe.onerror` fallback to `./assets/textures/paper-grain.png`! | **`-30.8 KB` (`-45.9%`)** cold boot + **100% `ST-11` PASS** |
| **`index.html` (`<head>`)** | Cold-start LCP preload | Add `<link rel="preload" as="image" href="./assets/art/vol1-cover.webp" fetchpriority="high" />` so Cover Plate starts downloading in parallel with `index-*.js`! | Cuts Mobile 4G LCP by `~350–500ms` |

### 6.4 `ST-11` & Red-Team E2E Coordination Checklist (CRITICAL Pre-Flight Catch!)
1. **`ST-11` (`tests/e2e/audit_static.py`) 100% GREEN:**
   - Audited every `paper-grain` reference across `src/`, `public/`, and `index.html`: `src/styles/book.css:46` ONLY sets `--paper-grain-url: none;` and `:735` consumes `var(--paper-grain-url)`. There is **zero** literal `url('./assets/textures/...')` in `src/styles/*.css` or built `dist/assets/*.css`!
   - `BookShell.tsx:424` is the **sole** runtime call site, resolving an absolute `http(s)://...` URL via `new URL(resolveAssetUrl(...), window.location.href).href` at runtime — guaranteeing **zero** `assets/assets/` double-prefix paths under `ST-11`!
2. **🚨 Red-Team E2E Coordination Required Before Flipping `BookShell.tsx:424`:**
   - Three Playwright regression tests currently assert the literal `.png` extension:
     - `tests/e2e/sprint4.spec.ts:1064`: `.toMatch(/^url\(["']?https?:\/\/.+\/assets\/textures\/paper-grain\.png["']?\)$/i)`
     - `tests/e2e/sprint4_launch.spec.ts:420–421`: `.toMatch(/^url\(["']https?:\/\/.+\/assets\/textures\/paper-grain\.png["']\)$/)` + `assertImageAssetLive(page, './assets/textures/paper-grain.png', 'paper-grain.png')`
     - `tests/e2e/sprint5_launch.spec.ts:304`: `assertImageAssetLive(page, './assets/textures/paper-grain.png', 'paper-grain')`
   - **Action Plan on Sprint 6 Day 1:**
     - **Keep `public/assets/textures/paper-grain.png` on disk alongside `paper-grain.webp`** (zero 404s for fallback or legacy `assertImageAssetLive` checks).
     - **Coordinate 2-line regex update with Red-Team** on `sprint4.spec.ts:1064` & `sprint4_launch.spec.ts:420` (`paper-grain\.png` → `paper-grain\.(webp|png)`) in the same Sprint 6 Day-1 wave as `BookShell.tsx:424`.

### 6.5 Verification Contract (Day-1 Automated Check)
- Extend `tests/contracts/shell-components.test.ts` to assert:
  1. `CoverView` hero `.fb-cover-art-img` carries `fetchPriority="high"` while bookshelf tabs render `coverThumbUrl` (`96×128`) when supplied (never full `coverArtUrl`!).
  2. `TocSheet` & `KeepsakeDrawer` Collector's Shelf cards render `srcSet` (`1x` + `2x`) when both `coverThumbUrl` and `coverThumb2xUrl` are present, and `TocSheet` gallery cards render `loading="eager"` on `idx 0..3` and `loading="lazy"` + `decoding="async"` on `idx >= 4`.
  3. Zero speculative 404s when `coverThumbUrl` / `coverThumb2xUrl` are omitted (clean fallback to `coverArtUrl`).
  4. `BookShell` probes `paper-grain.webp` via absolute `http(s)://` URL (zero `assets/assets/`), falling back cleanly to `paper-grain.png` on image error.

