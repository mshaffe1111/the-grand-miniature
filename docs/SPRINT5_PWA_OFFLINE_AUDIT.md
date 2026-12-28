# SPRINT 5 PWA, OFFLINE RELIABILITY & UPDATE-CHECK AUDIT

**Author:** UI Director (`dceb3527-125e-4a39-a918-4c1cb2df6415`)  
**Status:** Read-Only Forensic Audit (Authored During Sprint 4 Gold Freeze — Zero `src/`/`tests/`/`public/`/`content/` Edits)  
**Files Audited:** `public/sw.js`, `public/manifest.webmanifest`, `public/version.json`, `index.html`, `src/shell/registerSw.ts`, `src/shell/updateCheck.ts`, and `src/shell/UpdateCheckControl.tsx`.

---

## 1. Verified Strong Baseline (Sprint 4 Gold Master)
- **Production-Only SW Gating (`registerSw.ts:12`):** Strictly gated behind `import.meta.env.PROD` so localhost dev (`:4173`) and Playwright test runs never suffer stale Service Worker hijacks.
- **Subpath-Safe GitHub Pages Routing (`sw.js:3–4, 76`):** Uses relative `./` URLs across `manifest.webmanifest`, `registerSw.ts`, `updateCheck.ts`, and `sw.js` (`DIST_ROOT_LEAKS=0`).
- **Save-Preserving Update Flow (`updateCheck.ts:102–169`):**
  - Reads baked `<meta name="gm-build-id" content="sprint-4-0.4.0">` from `index.html` (`readBakedBuildIdFromDocument`) so a stale cached bundle never mistakes a live `version.json` for its own boot version.
  - Fetches `./version.json?t=<ms>` with `{ cache: 'no-store' }`, mirrored by network-only bypass in `sw.js:104–106`.
  - Reports `UP TO DATE • <buildId>` cleanly with **zero blind reload** when current.
  - When updating (`applyAppUpdatePreservingSaves`), unregisters Service Workers and flushes `CacheStorage` while strictly **preserving `100%` of `localStorage`** (`folded_back_save_v1*`, `gm_active_volume_v1`, `gm_artwork_*`).

---

## 2. Six High-Value Sprint 5 Reliability & Installability Upgrades

### A. `public/manifest.webmanifest` & `index.html` (iOS + Android Install Polish)
1. **Real Square PNG App Icons & iOS `apple-touch-icon` Fix (`manifest.webmanifest:18–23`, `index.html:39`):**
   - **Finding:** `manifest.webmanifest` declares `./assets/art/vol1-cover.webp` as `"sizes": "512x512"`, even though `vol1-cover.webp` is a portrait cover plate, and `index.html:39` points `<link rel="apple-touch-icon">` at `.webp` (iOS Safari requires `.png` for home-screen icons and ignores `.webp`!).
   - **Sprint 5 Fix:** Export crisp square PNG icons from our bespoke pocket-watch emblem (`./assets/icons/icon-192.png`, `./assets/icons/icon-512.png`, `./assets/icons/icon-512-maskable.png` with 20% safe-zone rag margin, and `./assets/icons/apple-touch-icon-180.png`) and update `manifest.webmanifest` + `index.html`.
2. **Timeless Anthology Description + `mobile-web-app-capable` Meta:**
   - Update `manifest.webmanifest:4` from single-issue *"Issue No. 01: Inside the Brass Pocket Watch"* to timeless anthology copy (*"A tactile illustrated collector's puzzle & activity almanac across miniature worlds and 35 classic puzzle genres."*).
   - Add `<meta name="mobile-web-app-capable" content="yes" />` beside `apple-mobile-web-app-capable` in `index.html:15` to clear Chrome PWA deprecation warnings.

### B. `public/sw.js` (Offline Airplane Relaunch & Un-Hashed Art Freshness)
3. **Trailing-Slash Offline Navigation Fallback (`sw.js:75–78`):**
   - **Finding:** When users load `/the-grand-miniature/` (trailing slash on GitHub Pages), `cache.put(request, ...)` stores the response under `./`, whereas offline fallback (`sw.js:76`) only looks up `./index.html`.
   - **Sprint 5 Fix:** Check `await cache.match(request) || await cache.match(new URL('./', self.registration.scope)) || await cache.match(new URL('./index.html', self.registration.scope))`, AND precache the lightweight app-shell frame (`./`, `./index.html`, `./manifest.webmanifest`, `./puzzles/library.json`, `./favicon.svg`) during `install` so a newly installed PWA launches cleanly even in airplane mode on its very first offline boot.
4. **`staleWhileRevalidate` for Un-Hashed Public Art & Audio (`sw.js:55–58, 84–95`):**
   - **Finding:** Currently `isImmutableAsset()` caches both Vite-hashed build bundles (`assets/index-<hash>.js`) AND un-hashed public plates (`assets/art/*.webp`, `assets/audio/*.mp3`) under permanent `cacheFirstWithNetwork`. If Art updates a plate or cover between releases without bumping `CACHE_NAME`, returning players keep stale art.
   - **Sprint 5 Fix:** Split `sw.js` cleanly:
     - **Hashed Vite Build Assets** (`assets/*-[A-Za-z0-9_-]{8}.(js|css|woff2?)`) → `cacheFirstWithNetwork` (instant, truly immutable).
     - **Un-hashed Public Media (`assets/art/*`, `assets/audio/*`)** → `staleWhileRevalidate` (instant `0ms` offline paint + silent background refresh when online) + bump `CACHE_NAME` to `grand-miniature-offline-v5` + enforce a lightweight media-cache LRU cap (`~160` entries) so 10-issue art growth never trips iOS Safari's 50 MB cache ceiling and evicts core JS chunks.

### C. `updateCheck.ts` & `vite.config.ts` (Zero Build-ID Drift & Flaky Wi-Fi Resilience)
5. **Single-Source-of-Truth `gm-build-id` Injection (`vite.config.ts`):**
   - **Finding:** `index.html:14` (`<meta name="gm-build-id" content="sprint-4-0.4.0">`) and `public/version.json` (`"buildId": "sprint-4-0.4.0"`) are currently synced manually — risking drift on Sprint 5–10 GitHub Pages publishes.
   - **Sprint 5 Fix:** Add a small Vite `transformIndexHtml` plugin in `vite.config.ts` that reads `public/version.json` at build time and automatically stamps `<meta name="gm-build-id" content="...">` into `dist/index.html`, making version drift impossible!
6. **5-Second `AbortController` Timeout on `checkForAppUpdate()` (`updateCheck.ts:113`):**
   - **Finding:** On captive-portal hotel/airplane Wi-Fi, `fetch(bustUrl, { cache: 'no-store' })` can hang for 30–60s leaving the user stuck on `Checking Edition…`.
   - **Sprint 5 Fix:** Wrap the fetch in a `5000ms` `AbortController` timeout that transitions cleanly into `{ status: 'offline' }` (`Offline • Retry Update Check`), and ensure `applyAppUpdatePreservingSaves()` preserves every `localStorage` volume key (`vol1..vol10`, `arcade`, `arcade2`, `gm_artwork_*`) with an automated regression test!

---

## 3. Sprint 5 Binary Definition of Done
- **Zero Drift & Offline Flight Test:** Verify Vite auto-stamps `gm-build-id` from `public/version.json`; simulate offline airplane relaunch under `/the-grand-miniature/` in Playwright with active SW (`0` blank screens, `0` console errors); verify `AbortController` 5s timeout transitions cleanly to `Offline • Retry Update Check`.
- **Save Preservation Lock:** Unit + E2E test confirming `applyAppUpdatePreservingSaves()` flushes SW + `CacheStorage` while preserving `100%` of `folded_back_save_v1*`, `gm_active_volume_v1`, and `gm_artwork_*`.
- **Lighthouse / PWA Icon Check:** Square `192×192`, `512×512` (any + maskable), and `180×180` PNG `apple-touch-icon` verified on disk with zero `404`s.
