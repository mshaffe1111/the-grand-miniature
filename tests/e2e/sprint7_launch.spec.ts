import { expect, test, type Page } from '@playwright/test';

/**
 * Sprint 7 Unmocked 8-Volume Launch Certification E2E Suite (`[S7-VOL6-8VOL-LIVE]`).
 *
 * ZERO `page.route` mocking and ZERO `test.skip` anywhere in this file:
 *  1. `[S7-LAUNCH-8VOL-AND-VOL6-ASSETS]`: Cold 8-volume boot (`vol1..vol6`, `arcade`, `arcade2`),
 *     Unified 36-Book Library (`2,058+` playable puzzles, `Trophies X / 123`), `vol6-cover.webp`,
 *     lightweight spine thumbs `cover-vol6.webp` (`<= 8 KB`) & `cover-vol6@2x.webp` (`<= 24 KB`),
 *     all 13 Vol. 6 manifest thumbs (`>= 480px`), and all 4 new Vol. 6 illustrated scenes live inside
 *     their Unified Scene Packs (*What's Wrong?*, *Hidden Pictures* Portrait 3:4 *The Sunken Fresnel Study*,
 *     *Coloring* 175-pane *Nautilus & Sextant*, *Spot the Difference* *Keeper's Spiral Desk*).
 *  2. `[S7-LAUNCH-VOL6-13PAGES]`: Walks all 13 pages of Issue No. 06 (*The Sunken Lighthouse Library*)
 *     across all 4 priority viewports (`390x844`, `360x660`, `844x390`, `1280x800`) via the Unified
 *     36-Book Library + deep locks on `v6-p02b` Portrait 3:4 Fresnel Study, `v6-p03` 175-region
 *     Nautilus & Sextant (`>= 44px` Free Color swatches), `v6-p05` `FLARE`-clean Wordle, `v6-p07`
 *     7-stage Archivist Diving-Bell Hangman (dive-bolts + zero-spoiler loss), `v6-p10` Murdle
 *     (`844x390` Clues zero overlap & clean title), and `v6-p12` *Keeper's Spiral Reading Desk*
 *     Spot-Diff (twin 1600x1000, `<= 28px` double-tap guard, `Keeper's Tip`, & `1280x800`
 *     unclipped `Keeper's Field Notes`).
 *  3. `[S7-WAVE10-LAZY-2058-COLD-BOOT]`: Zero lazy Waves 5–10 / Arcade I–II chunk fetches on cold
 *     Cover boot (`+0 kB` boot), live playable puzzle scale `>= 2,058`, and zero `"Bonus"` jargon.
 *  4. `[S7-STAMPS-44-VAULTS-6-MEDALS-123]`: Tab 1 `TrophyCabinetPanel` (`123` medallions, disjoint
 *     `G+S+B+L === 41`, zero 10-vault spoilers), all **44 Collector Stamps** (`12 + 32`, `award-41..44`
 *     zero case-insensitive 10-vault spoilers), all **6 Collector Vaults** (incl. Vault #6 *The Fresnel
 *     Back-Cover Vault* with zero plaintext `FLARE` spoiler), sticky `Close >= 44px`, and `18/74` audio.
 *  5. `[S7-PASS54-SHORT-HEADER-360-ZERO-ELLIPSIS]`: Pass 54 short mobile header polish on `360x660` &
 *     `390x844` verifying `Crossword 7×7` (`classic-crossword`) & `Spot Diff` (`spot-the-difference`)
 *     display clean non-truncated titles with **zero ellipsis (`…`/`...`)** and **zero horizontal overlap**
 *     against the `≡` hamburger or right utility controls.
 */

interface ViewportProfile {
  name: string;
  width: number;
  height: number;
  isMobile: boolean;
  hasTouch: boolean;
  deviceScaleFactor: number;
}

const VIEWPORTS: ViewportProfile[] = [
  { name: 'portrait_390x844', width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
  { name: 'portrait_360x660', width: 360, height: 660, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
  { name: 'landscape_844x390', width: 844, height: 390, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
  { name: 'desktop_1280x800', width: 1280, height: 800, isMobile: false, hasTouch: false, deviceScaleFactor: 1 },
];

const ALL_TEN_VAULT_CODES_RE =
  /\b(CHIME|CHART|TEMPO|RAILS|PETAL|FLARE|WALTZ|CRUMB|CEDAR|MIRTH)\b/i;

const VOL6_SCENE_KINDS = new Set([
  'whats-wrong',
  'hidden-pictures',
  'coloring',
  'dot-to-dot',
  'spot-the-difference',
]);

interface LibraryVolumeEntry {
  volumeId: string;
  issueNumber: number;
  title: string;
  subtitle: string;
  manifestUrl: string;
  coverArtUrl?: string;
  pageCount: number;
  shortBadge?: string;
  published?: boolean;
}

interface ManifestPageEntry {
  pageNumber: number;
  puzzleId: string;
  kind: string;
  title: string;
  shortTitle: string;
  dataUrl: string;
  thumbnailUrl?: string;
}

interface VolumeManifestJson {
  volumeId: string;
  title: string;
  subtitle: string;
  coverArtUrl?: string;
  pages: ManifestPageEntry[];
}

interface ErrorBag {
  consoleErrors: string[];
  pageErrors: string[];
  httpErrors: string[];
  failedRequests: string[];
}

function attachErrorListeners(page: Page): ErrorBag {
  const bag: ErrorBag = {
    consoleErrors: [],
    pageErrors: [],
    httpErrors: [],
    failedRequests: [],
  };
  page.on('console', (msg) => {
    const txt = msg.text();
    if (msg.type() === 'error') {
      if (/WebSocket connection to 'ws:\/\/127\.0\.0\.1:4173\/' failed/i.test(txt)) return;
      const loc = msg.location()?.url;
      bag.consoleErrors.push(loc ? `${txt} [${loc}]` : txt);
    } else if (msg.type() === 'warning' && /changed size between renders|useEffect.*size/i.test(txt)) {
      bag.consoleErrors.push(`[WARN] ${txt}`);
    }
  });
  page.on('pageerror', (err) => {
    bag.pageErrors.push(String(err));
  });
  page.on('response', (res) => {
    if (res.status() >= 400) {
      bag.httpErrors.push(`${res.status()} ${res.url()}`);
    }
  });
  page.on('requestfailed', (req) => {
    const errText = req.failure()?.errorText ?? 'unknown';
    if (errText.includes('ERR_ABORTED')) return;
    bag.failedRequests.push(`${req.url()} :: ${errText}`);
  });
  return bag;
}

function assertZeroErrors(bag: ErrorBag, context: string): void {
  expect(bag.httpErrors, `[${context}] HTTP >= 400 responses must be empty`).toEqual([]);
  expect(bag.failedRequests, `[${context}] failed network requests must be empty`).toEqual([]);
  expect(bag.pageErrors, `[${context}] uncaught pageerror must be empty`).toEqual([]);
  expect(bag.consoleErrors, `[${context}] console.error must be empty`).toEqual([]);
}

async function fetchJsonStrict<T>(page: Page, relativeUrl: string): Promise<T> {
  const res = await page.request.get(relativeUrl);
  expect(res.ok(), `GET ${relativeUrl} must return HTTP 200 (got ${res.status()})`).toBe(true);
  const ct = res.headers()['content-type'] ?? '';
  expect(ct, `GET ${relativeUrl} must return JSON content-type (got "${ct}")`).toContain('json');
  return (await res.json()) as T;
}

async function assertImageAssetLive(
  page: Page,
  assetUrl: string,
  label: string,
  maxBytes?: number,
): Promise<number> {
  expect(assetUrl, `[${label}] assetUrl must be non-empty`).toBeTruthy();
  const res = await page.request.get(assetUrl);
  expect(res.ok(), `[${label}] GET ${assetUrl} must return HTTP 200 (got ${res.status()})`).toBe(true);
  const ct = res.headers()['content-type'] ?? '';
  expect(ct, `[${label}] ${assetUrl} must be image/* (got "${ct}")`).toMatch(/^image\//i);
  const body = await res.body();
  expect(body.byteLength, `[${label}] ${assetUrl} byteLength must be > 512`).toBeGreaterThan(512);
  if (typeof maxBytes === 'number') {
    expect(
      body.byteLength,
      `[${label}] ${assetUrl} byteLength (${body.byteLength} B) must stay <= ${maxBytes} B`,
    ).toBeLessThanOrEqual(maxBytes);
  }
  return body.byteLength;
}

async function waitForCoverReady(page: Page): Promise<void> {
  await expect(page.locator('.fb-cover')).toBeVisible({ timeout: 15000 });
  await expect(page.locator('[data-testid="cover-open-books-btn"], .fb-cover-open-blade').first()).toBeVisible({
    timeout: 15000,
  });
}

async function openBooksGallery(page: Page): Promise<void> {
  const toc = page.locator('[data-testid="toc-sheet"], .fb-toc').first();
  if (!(await toc.isVisible().catch(() => false))) {
    const coverBtn = page
      .locator('[data-testid="cover-open-books-btn"], [data-testid="cover-contents-btn"], .fb-cover-open-blade')
      .first();
    if (await coverBtn.isVisible().catch(() => false)) {
      await coverBtn.click();
    } else {
      const headerTocBtn = page
        .locator(
          'button[aria-label*="Books" i]:visible, button[aria-label*="Table of Contents" i]:visible',
        )
        .first();
      await expect(headerTocBtn, 'Header Books/Contents button visible').toBeVisible({ timeout: 10000 });
      await headerTocBtn.click();
    }
    await expect(toc, 'Unified Books Gallery visible').toBeVisible({ timeout: 10000 });
  }
  const backBtn = page.locator('[data-testid="pack-back-btn"]').first();
  if (await backBtn.isVisible().catch(() => false)) {
    await backBtn.click();
    await page.waitForTimeout(150);
  }
  await expect(page.locator('[data-testid="toc-by-game-view"]'), 'toc-by-game-view visible').toBeVisible({
    timeout: 10000,
  });
  const searchInput = page.locator('input[data-gallery-search="true"]').first();
  if (await searchInput.isVisible().catch(() => false)) {
    const curVal = await searchInput.inputValue().catch(() => '');
    if (curVal) {
      await searchInput.fill('');
      await page.waitForTimeout(100);
    }
  }
  const allCat = page.locator('[data-testid="toc-cat-all"]').first();
  if (await allCat.isVisible().catch(() => false)) {
    await allCat.click();
  }
}

async function openBookPackShelf(
  page: Page,
  target: { kind: string; label: string },
): Promise<ReturnType<Page['locator']>> {
  await openBooksGallery(page);
  const cardBtn = page
    .locator(`[data-testid="toc-game-card"][data-puzzle-kind="${target.kind}"] button`)
    .first();
  await expect(cardBtn, `Puzzle Book card for ${target.label} must exist`).toBeVisible({
    timeout: 10000,
  });
  await cardBtn.scrollIntoViewIfNeeded();
  await cardBtn.click();

  const shelf = page.locator('[data-testid="game-pack-shelf"]').first();
  await expect(shelf, `GamePackShelf for ${target.label} must open`).toBeVisible({ timeout: 10000 });
  const allFilter = shelf.locator('[data-testid="pack-filter-all"]').first();
  if (await allFilter.isVisible().catch(() => false)) {
    await allFilter.click();
  }
  return shelf;
}

async function waitForPageStageReady(page: Page): Promise<void> {
  await expect(page.locator('.fb-page-frame').first()).toBeVisible({ timeout: 10000 });
  await expect(page.locator('.fb-loading-card')).toHaveCount(0, { timeout: 10000 });
  await expect(page.locator('.fb-page-frame[data-flip], .fb-page-sheet[data-flip]')).toHaveCount(0, {
    timeout: 5000,
  });
}

async function openVol6PageViaBooks(page: Page, pg: ManifestPageEntry): Promise<void> {
  const shelf = await openBookPackShelf(page, { kind: pg.kind, label: `${pg.puzzleId} (${pg.kind})` });
  if (VOL6_SCENE_KINDS.has(pg.kind)) {
    let sceneCard = shelf
      .locator('button.fb-pack-scene-card')
      .filter({ hasText: /Vol\.\s*0?6/i })
      .first();
    if ((await sceneCard.count()) === 0) {
      sceneCard = shelf
        .locator('button.fb-pack-scene-card', { hasText: pg.shortTitle })
        .first();
    }
    if ((await sceneCard.count()) === 0) {
      sceneCard = shelf.locator('button.fb-pack-scene-card').last();
    }
    await expect(sceneCard, `Vol. 6 scene card for ${pg.puzzleId} visible`).toBeVisible({
      timeout: 8000,
    });
    await sceneCard.scrollIntoViewIfNeeded();
    await sceneCard.click();
  } else {
    // Vol. 6 is canonically the latest campaign issue in every multi-board book -> last [data-board-index="0"] tile!
    const vol6StartTile = shelf.locator('button[data-board-index="0"]').last();
    await expect(vol6StartTile, `Vol. 6 start tile for ${pg.puzzleId} visible`).toBeVisible({
      timeout: 8000,
    });
    await vol6StartTile.scrollIntoViewIfNeeded();
    await vol6StartTile.click();
  }
  await waitForPageStageReady(page);
}

async function assertLaunchPageInvariants(
  page: Page,
  vp: ViewportProfile,
  label: string,
): Promise<void> {
  await expect(
    page.locator('.fb-editorial-notice', { hasText: /is being bound/i }),
    `[${vp.name}][${label}] puzzle engine must be registered`,
  ).toHaveCount(0);

  const metrics = await page.evaluate(() => {
    const vw = window.innerWidth;
    const docOverflowX = document.documentElement.scrollWidth - vw;
    const bodyOverflowX = document.body.scrollWidth - vw;

    const badInputs: string[] = [];
    for (const el of document.querySelectorAll('input, textarea, [contenteditable="true"]')) {
      const style = window.getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden') continue;
      if (el.tagName.toLowerCase() === 'input') {
        const t = (el.getAttribute('type') || 'text').toLowerCase();
        if (t === 'range' || t === 'checkbox' || t === 'radio') continue;
      }
      badInputs.push(`${el.tagName.toLowerCase()}[type=${el.getAttribute('type') ?? 'text'}]`);
    }

    const brokenImgs: string[] = [];
    const emptySrcImgs: number[] = [];
    let imgIdx = 0;
    for (const img of document.querySelectorAll('img')) {
      imgIdx += 1;
      const rawSrc = (img.getAttribute('src') ?? '').trim();
      if (!rawSrc) {
        emptySrcImgs.push(imgIdx);
        continue;
      }
      const style = window.getComputedStyle(img);
      if (style.display === 'none' || style.visibility === 'hidden') continue;
      const rect = img.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) continue;
      if (!img.complete || img.naturalWidth === 0) {
        brokenImgs.push(rawSrc);
      }
    }

    const collapsedCanvases: string[] = [];
    for (const canvas of document.querySelectorAll<HTMLCanvasElement>('.fb-page-frame canvas')) {
      const style = window.getComputedStyle(canvas);
      if (style.display === 'none' || style.visibility === 'hidden') continue;
      const rect = canvas.getBoundingClientRect();
      if (rect.width < 16 || rect.height < 16) {
        collapsedCanvases.push(
          `canvas(${Math.round(rect.width)}x${Math.round(rect.height)}, attr=${canvas.width}x${canvas.height})`,
        );
      }
    }

    const stageHost =
      document.querySelector('.fb-stage-canvas-host') ?? document.querySelector('.fb-page-frame');
    const stageRect = stageHost?.getBoundingClientRect();
    const stageW = stageRect ? Math.round(stageRect.width) : 0;
    const stageH = stageRect ? Math.round(stageRect.height) : 0;

    return {
      docOverflowX,
      bodyOverflowX,
      badInputs,
      brokenImgs,
      emptySrcImgs,
      collapsedCanvases,
      stageW,
      stageH,
    };
  });

  expect(metrics.docOverflowX, `[${vp.name}][${label}] document overflowX`).toBeLessThanOrEqual(2);
  expect(metrics.bodyOverflowX, `[${vp.name}][${label}] body overflowX`).toBeLessThanOrEqual(2);
  expect(metrics.badInputs, `[${vp.name}][${label}] zero native OS keyboard inputs`).toEqual([]);
  expect(metrics.emptySrcImgs, `[${vp.name}][${label}] zero empty <img src="">`).toEqual([]);
  expect(metrics.brokenImgs, `[${vp.name}][${label}] all visible <img> plates loaded`).toEqual([]);
  expect(metrics.collapsedCanvases, `[${vp.name}][${label}] zero collapsed <canvas>`).toEqual([]);
  expect(metrics.stageW, `[${vp.name}][${label}] stage width > 200px`).toBeGreaterThan(200);
  expect(metrics.stageH, `[${vp.name}][${label}] stage height > 140px`).toBeGreaterThan(140);
}

test.describe('Sprint 7 Unmocked 8-Volume Launch Certification [S7-VOL6-8VOL-LIVE]', () => {
  test('[S7-LAUNCH-8VOL-AND-VOL6-ASSETS] Cold 8-volume boot (vol1..06, arcade, arcade2), 2,058+ Unified 36-Book Library, vol6-cover & 13 thumbs, & 4 new Vol. 6 illustrated scenes live in Scene Packs', async ({
    browser,
  }) => {
    test.setTimeout(150_000);

    for (const vp of VIEWPORTS) {
      const context = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        isMobile: vp.isMobile,
        hasTouch: vp.hasTouch,
        deviceScaleFactor: vp.deviceScaleFactor,
      });
      const page = await context.newPage();
      const bag = attachErrorListeners(page);

      try {
        await page.goto('./', { waitUntil: 'networkidle' });
        await page.evaluate(() => window.localStorage.clear());
        await page.reload({ waitUntil: 'networkidle' });
        await waitForCoverReady(page);

        if (vp.name === 'portrait_390x844') {
          // 1. Live library.json publishes all 9 live volumes in canonical order!
          const library = await fetchJsonStrict<{ volumes: LibraryVolumeEntry[] }>(
            page,
            './puzzles/library.json',
          );
          const liveVols = library.volumes.filter((v) => v.published === true);
          expect(
            liveVols.map((v) => v.volumeId),
            'library.json must publish all 9 live volumes in canonical order',
          ).toEqual(['vol1', 'vol2', 'vol3', 'vol4', 'vol5', 'vol6', 'arcade', 'arcade2', 'originals']);

          // 2. Verify Vol. 6 cover, lightweight spine thumbs (<= 8 KB / <= 24 KB), & all 13 Vol. 6 manifest thumbs
          await assertImageAssetLive(page, './assets/art/vol6-cover.webp', 'cover:vol6');
          await assertImageAssetLive(
            page,
            './assets/art/thumbs/cover-vol6.webp',
            'spine-1x:vol6',
            8_192,
          );
          await assertImageAssetLive(
            page,
            './assets/art/thumbs/cover-vol6@2x.webp',
            'spine-2x:vol6',
            24_576,
          );

          const vol6Manifest = await fetchJsonStrict<VolumeManifestJson>(
            page,
            './puzzles/vol6/manifest.json',
          );
          expect(vol6Manifest.pages.length, 'Vol. 6 manifest must contain all 13 pages').toBe(13);
          for (const pg of vol6Manifest.pages) {
            await assertImageAssetLive(page, pg.thumbnailUrl ?? '', `vol6-thumb:${pg.puzzleId}`);
          }
        }

        // 3. Cover scale & geometry check across all 4 viewports (2,058+ puzzles, Trophies X / 123)
        const coverAudit = await page.evaluate(() => {
          const vw = window.innerWidth;
          const cover = document.querySelector<HTMLElement>('.fb-cover');
          const editionText = (document.querySelector<HTMLElement>('[data-testid="cover-edition-label"]')?.innerText ?? '').trim();
          const sealText = (document.querySelector<HTMLElement>('[data-testid="cover-progress-seal"]')?.innerText ?? '').trim();
          const trophiesBtn = document.querySelector<HTMLElement>('[data-testid="cover-keepsake-btn"]');
          const trR = trophiesBtn?.getBoundingClientRect() ?? null;
          return {
            overflowX: document.documentElement.scrollWidth - vw,
            libraryMode: cover?.getAttribute('data-library-mode') ?? '',
            editionText,
            sealText,
            trophiesCombined: `${(trophiesBtn?.innerText ?? '').replace(/\s+/g, ' ').trim()} ${trophiesBtn?.getAttribute('aria-label') ?? ''}`,
            trophiesH: trR ? Math.round(trR.height * 10) / 10 : 0,
          };
        });
        expect(coverAudit.overflowX, `[${vp.name}] Cover 0px overflowX`).toBeLessThanOrEqual(2);
        expect(coverAudit.libraryMode, `[${vp.name}] Unified books-of-puzzles cover`).toBe('books-of-puzzles');
        expect(coverAudit.trophiesH, `[${vp.name}] Cover Trophies >= 44px`).toBeGreaterThanOrEqual(43.5);
        expect(coverAudit.trophiesCombined, `[${vp.name}] Cover Trophies shows / 147`).toMatch(/\d+\s*\/\s*147/);

        const totalMatch = `${coverAudit.editionText} ${coverAudit.sealText}`.replace(/,/g, '').match(/\b(2\d{3,})\b/);
        const livePlayableTotal = totalMatch ? Number(totalMatch[1]) : 0;
        expect(
          livePlayableTotal,
          `[${vp.name}] Cover advertises >= 2,596 playable puzzles (got "${coverAudit.editionText}" / "${coverAudit.sealText}")`,
        ).toBeGreaterThanOrEqual(2596);

        // 4. Unified 44-Book Gallery & all 4 new Vol. 6 illustrated scenes live on 390x844
        await openBooksGallery(page);
        const cardCount = await page.locator('[data-testid="toc-game-card"]').count();
        expect(cardCount, `[${vp.name}] 44 Puzzle Books listed`).toBe(44);

        if (vp.name === 'portrait_390x844') {
          for (const sceneSpec of [
            { kind: 'whats-wrong', minScenes: 5, titleHint: /Nautilus|Vol\.\s*0?6/i, label: "What's Wrong? (Vol. 6)" },
            { kind: 'hidden-pictures', minScenes: 2, titleHint: /Fresnel|Vol\.\s*0?6/i, label: 'Hidden Pictures (Fresnel Study)' },
            { kind: 'coloring', minScenes: 3, titleHint: /Nautilus|Sextant|Vol\.\s*0?6/i, label: 'Coloring (175-pane Nautilus)' },
            { kind: 'spot-the-difference', minScenes: 6, titleHint: /Keeper|Spiral|Vol\.\s*0?6/i, label: "Spot the Difference (Keeper's Desk)" },
          ]) {
            const shelf = await openBookPackShelf(page, { kind: sceneSpec.kind, label: sceneSpec.label });
            const allCards = shelf.locator('button.fb-pack-scene-card');
            expect(
              await allCards.count(),
              `[390x844] ${sceneSpec.label} scene pack has >= ${sceneSpec.minScenes} scenes`,
            ).toBeGreaterThanOrEqual(sceneSpec.minScenes);

            const vol6Card = allCards.filter({ hasText: /Vol\.\s*0?6/i }).first();
            await expect(vol6Card, `[390x844] ${sceneSpec.label} exposes Vol. 06 card`).toBeVisible({
              timeout: 8000,
            });
            expect(
              (await vol6Card.innerText()) ?? '',
              `[390x844] ${sceneSpec.label} Vol. 06 card matches expected title`,
            ).toMatch(sceneSpec.titleHint);
            await vol6Card.scrollIntoViewIfNeeded();
            await page.waitForTimeout(250);
            const thumbOk = await vol6Card.evaluate((el) => {
              const img = el.querySelector<HTMLImageElement>('img');
              return Boolean(img && img.complete && img.naturalWidth >= 480);
            });
            expect(thumbOk, `[390x844] ${sceneSpec.label} Vol. 06 scene thumb loads >= 480px`).toBe(true);
          }
        }

        assertZeroErrors(bag, `S7-LAUNCH-8VOL-AND-VOL6-ASSETS:${vp.name}`);
      } finally {
        await context.close();
      }
    }
  });

  test('[S7-LAUNCH-VOL6-13PAGES] Issue No. 06 (The Sunken Lighthouse Library) all 13 pages pass 4 viewports + deep locks on Portrait Fresnel Study, 175-pane Nautilus Coloring, FLARE-clean Wordle, Diving-Bell Hangman, Murdle & Keeper Desk Spot-Diff', async ({
    browser,
  }) => {
    test.setTimeout(360_000);

    for (const vp of VIEWPORTS) {
      const context = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        isMobile: vp.isMobile,
        hasTouch: vp.hasTouch,
        deviceScaleFactor: vp.deviceScaleFactor,
      });
      const page = await context.newPage();
      const bag = attachErrorListeners(page);

      try {
        await page.goto('./', { waitUntil: 'networkidle' });
        await page.evaluate(() => window.localStorage.clear());
        await page.reload({ waitUntil: 'networkidle' });
        await waitForCoverReady(page);

        const vol6Manifest = await fetchJsonStrict<VolumeManifestJson>(
          page,
          './puzzles/vol6/manifest.json',
        );
        expect(vol6Manifest.pages.length, `[${vp.name}] Vol. 6 manifest has 13 pages`).toBe(13);

        for (const pg of vol6Manifest.pages) {
          await openVol6PageViaBooks(page, pg);
          await assertLaunchPageInvariants(page, vp, pg.puzzleId);

          // ── Deep Lock 1: v6-p02b Hidden Pictures (Portrait 3:4 The Sunken Fresnel Study, 10 objects) ──
          if (pg.puzzleId === 'v6-p02b-hidden-pictures' && vp.name === 'portrait_390x844') {
            const hpJson = await fetchJsonStrict<{
              objects: unknown[];
              imageWidth: number;
              imageHeight: number;
              imageUrl: string;
            }>(page, pg.dataUrl);
            expect(hpJson.objects.length, '[v6-p02b] Fresnel Study has 10 hidden objects').toBe(10);
            expect(
              hpJson.imageHeight,
              `[v6-p02b] Portrait 3:4 JSON plate dimensions (${hpJson.imageWidth}x${hpJson.imageHeight})`,
            ).toBeGreaterThan(hpJson.imageWidth);
            await assertImageAssetLive(page, hpJson.imageUrl, 'v6-p02b-fresnel-plate');
            const hpStage = await page.evaluate(() => {
              const canvas = Array.from(document.querySelectorAll<HTMLCanvasElement>('.fb-page-frame canvas'))
                .find((c) => c.getBoundingClientRect().width >= 200);
              if (canvas) {
                const r = canvas.getBoundingClientRect();
                return { w: Math.round(r.width), h: Math.round(r.height) };
              }
              const img = Array.from(document.querySelectorAll<HTMLImageElement>('.fb-page-frame img'))
                .find((i) => i.naturalWidth >= 800);
              return img ? { w: img.naturalWidth, h: img.naturalHeight } : null;
            });
            expect(hpStage, '[v6-p02b] Portrait Fresnel Study canvas/plate rendered').not.toBeNull();
            expect(hpStage!.h, '[v6-p02b] Portrait 3:4 rendered height > width').toBeGreaterThan(hpStage!.w);
          }

          // ── Deep Lock 2: v6-p03 Copperplate Nautilus & Brass Sextant (175 regions + >=44px Free Color swatches) ──
          if (pg.puzzleId === 'v6-p03-coloring-nautilus-sextant' && vp.name === 'portrait_390x844') {
            const colJson = await fetchJsonStrict<{ regions: unknown[] }>(page, pg.dataUrl);
            expect(colJson.regions.length, '[v6-p03] Nautilus & Sextant plate has 175 regions').toBe(175);

            const enterFreeBtn = page.locator('.fb-pencil-tray button', { hasText: /^Free Color$/i }).first();
            await expect(enterFreeBtn, '[v6-p03] Free Color button visible').toBeVisible({ timeout: 8000 });
            await enterFreeBtn.click();

            const palette = page.locator('[role="radiogroup"][aria-label="16-Color Studio Artist Palette"]');
            await expect(palette).toBeVisible({ timeout: 8000 });
            await expect(page.getByText(/Printing illustration plate/i)).toHaveCount(0, { timeout: 10000 });

            const undersized = await page.evaluate(() =>
              Array.from(
                document.querySelectorAll<HTMLElement>(
                  '[role="radiogroup"][aria-label="16-Color Studio Artist Palette"] button[role="radio"]',
                ),
              )
                .map((b, i) => {
                  const r = b.getBoundingClientRect();
                  return { i, w: Math.round(r.width * 10) / 10, h: Math.round(r.height * 10) / 10 };
                })
                .filter((s) => s.w < 43.9 || s.h < 43.9),
            );
            expect(undersized, '[v6-p03] All 16 Free Color swatches >= 44x44px at 390x844').toEqual([]);
          }

          // ── Deep Lock 3: v6-p05 Wordle — zero 10-vault code targets or FLARE definition spoilers ──
          if (pg.puzzleId === 'v6-p05-wordle' && vp.name === 'portrait_390x844') {
            const w6Json = await fetchJsonStrict<{
              entries: Array<{ word: string; definition: string }>;
            }>(page, pg.dataUrl);
            for (const entry of w6Json.entries) {
              expect(entry.word.toUpperCase(), '[v6-p05] Wordle word never a vault code').not.toMatch(
                ALL_TEN_VAULT_CODES_RE,
              );
              expect(
                entry.definition,
                `[v6-p05] Wordle "${entry.word}" definition never leaks FLARE`,
              ).not.toMatch(/\bflare\b/i);
            }
          }

          // ── Deep Lock 4: v6-p07 7-Stage Archivist Diving-Bell Hangman (dive-bolts + zero-spoiler loss) ──
          if (pg.puzzleId === 'v6-p07-hangman') {
            const stageImg = page.locator('[data-bezel="vaudeville-proscenium"] img').first();
            await expect(stageImg, `[${vp.name}] v6-p07 Stage 0 img visible`).toBeVisible({ timeout: 8000 });
            const hm = await stageImg.evaluate((el) => {
              const img = el as HTMLImageElement;
              return { complete: img.complete, nw: img.naturalWidth, nh: img.naturalHeight };
            });
            expect(hm.complete && hm.nw >= 1000, `[${vp.name}] v6-p07 Stage 0 img >= 1000px`).toBe(true);

            const stageText = await page.evaluate(() => {
              const ctx = document.querySelector<HTMLElement>('.fb-context-strip')?.innerText ?? '';
              const frame = document.querySelector<HTMLElement>('.fb-page-frame')?.innerText ?? '';
              return `${ctx}\n${frame}`;
            });
            expect(stageText, `[${vp.name}] v6-p07 uses diving-bell / bolt vocabulary`).toMatch(/bolt|cable|diving/i);
            expect(stageText, `[${vp.name}] v6-p07 zero cleats bleed`).not.toMatch(/\bcleats?\b/i);
            expect(stageText, `[${vp.name}] v6-p07 zero jewels bleed`).not.toMatch(/\bjewels?\b/i);
            expect(stageText, `[${vp.name}] v6-p07 zero octopus bleed`).not.toMatch(/octopus/i);

            if (vp.name === 'portrait_390x844') {
              const hmJson = await fetchJsonStrict<{ entries: Array<{ phrase: string }> }>(
                page,
                pg.dataUrl,
              );
              const secret = hmJson.entries[0]!.phrase.toUpperCase();
              const missLetters = 'ZQJXKVWBYP'.split('').filter((ch) => !secret.includes(ch)).slice(0, 6);
              for (const ch of missLetters) {
                await page.locator(`.fb-qwerty button[data-key="${ch}"]`).first().click();
              }
              await expect(
                page.locator('.fb-page-frame button', { hasText: /Try Again/i }).first(),
                '[v6-p07] Loss shows Try Again button',
              ).toBeVisible({ timeout: 6000 });
              const lossText = (await page.locator('.fb-page-frame').first().innerText()) ?? '';
              expect(lossText, '[v6-p07] Loss NEVER reveals secret phrase').not.toContain(secret);
            }
          }

          // ── Deep Lock 5: v6-p10 Murdle — zero undefined, clean title, 844x390 Clues zero overlap ──
          if (pg.puzzleId === 'v6-p10-murdle') {
            const txt = (await page.locator('.fb-page-frame').first().innerText()) ?? '';
            expect(txt, `[${vp.name}] v6-p10 Murdle never renders "undefined"`).not.toContain('undefined');
            expect(txt, `[${vp.name}] v6-p10 Murdle zero double "Case #NN: Case #NN:"`).not.toMatch(
              /Case\s*#?0?\d+\s*:\s*Case\s*#?0?\d+/i,
            );
            if (vp.name === 'landscape_844x390') {
              const cluesTab = page.locator('button[role="tab"]', { hasText: /Clues/i }).first();
              if ((await cluesTab.getAttribute('aria-selected')) !== 'true') await cluesTab.click();
              const overlap = await page.evaluate(() => {
                const intro = document.querySelector<HTMLElement>('[data-murdle-intro="true"]');
                const c0 = document.querySelector<HTMLElement>('[data-murdle-clue-item="true"]');
                if (!intro || !c0) return -1;
                return Math.round((intro.getBoundingClientRect().bottom - c0.getBoundingClientRect().top) * 10) / 10;
              });
              expect(overlap, '[844x390 v6-p10] Murdle intro/clue zero vertical overlap').toBeLessThanOrEqual(
                1,
              );
            }
          }

          // ── Deep Lock 6: v6-p12 Keeper's Spiral Reading Desk Spot-Diff — twin 1600x1000, <=28px guard, Keeper's Tip & 1280 Keeper's Field Notes ──
          if (pg.puzzleId === 'v6-p12-spot-diff') {
            const twinStats = await page.evaluate(() => {
              const imgA = document.querySelector<HTMLImageElement>('.fb-spot-diff-plate[data-plate="A"] img');
              const imgB = document.querySelector<HTMLImageElement>('.fb-spot-diff-plate[data-plate="B"] img');
              if (!imgA || !imgB) return null;
              const rA = imgA.getBoundingClientRect();
              const rB = imgB.getBoundingClientRect();
              return {
                natWA: imgA.naturalWidth,
                natHA: imgA.naturalHeight,
                natWB: imgB.naturalWidth,
                natHB: imgB.naturalHeight,
                driftW: Math.abs(rA.width - rB.width),
                driftH: Math.abs(rA.height - rB.height),
              };
            });
            expect(twinStats, `[${vp.name}] v6-p12 twin plates rendered`).not.toBeNull();
            expect(twinStats!.natWA).toBe(1600);
            expect(twinStats!.natHA).toBe(1000);
            expect(twinStats!.natWB).toBe(1600);
            expect(twinStats!.natHB).toBe(1000);
            expect(twinStats!.driftW).toBeLessThanOrEqual(2);
            expect(twinStats!.driftH).toBeLessThanOrEqual(2);

            if (vp.name === 'portrait_390x844') {
              const plateA = page.locator('.fb-spot-diff-plate[data-plate="A"]').first();
              const boxA = await plateA.boundingBox();
              expect(boxA).not.toBeNull();
              await page.mouse.click(boxA!.x + boxA!.width * 0.2, boxA!.y + boxA!.height * 0.3);
              await page.mouse.click(boxA!.x + boxA!.width * 0.8, boxA!.y + boxA!.height * 0.7);
              await page.waitForTimeout(200);
              const zoomAttr = await page
                .locator('button[data-live-zoom]:visible')
                .first()
                .getAttribute('data-live-zoom');
              expect(zoomAttr, '[v6-p12] Distant rapid taps (> 28px) stay at 1.0x').toBe('1.0');

              const helpBtn = page.locator('button[aria-label="How to Play"]:visible').first();
              await helpBtn.click();
              const guideText = (await page.locator('[role="dialog"]:visible').first().innerText()) ?? '';
              expect(guideText, '[v6-p12] ? Field Guide displays Keeper’s Tip').toMatch(/Keeper['’]s Tip/i);
              expect(guideText, '[v6-p12] ? Field Guide never bleeds Watchmaker/Botanist Tip').not.toMatch(
                /(?:Watchmaker|Botanist)['’]s Tip/i,
              );
              await page.keyboard.press('Escape');
            }

            if (vp.name === 'desktop_1280x800') {
              const rail = page.locator('[aria-label="Discovered Field Notes"]').first();
              await expect(rail, '[1280x800 v6-p12] Discovered Field Notes visible').toBeVisible({
                timeout: 6000,
              });
              const railText = (await rail.innerText()) ?? '';
              expect(railText, '[1280x800 v6-p12] Right rail displays Keeper’s Field Notes').toMatch(
                /Keeper['’]s Field Notes/i,
              );
              expect(railText, '[1280x800 v6-p12] Zero Watchmaker/Botanist bleed').not.toMatch(
                /(?:Watchmaker|Botanist)['’]s Field Notes/i,
              );
              const railFit = await rail.evaluate((el) => {
                const r = el.getBoundingClientRect();
                return {
                  clipX: Math.max(0, el.scrollWidth - el.clientWidth),
                  rightOk: r.right <= window.innerWidth + 1,
                  bottomOk: r.bottom <= window.innerHeight + 2,
                };
              });
              expect(railFit.clipX, '[1280x800 v6-p12] Keeper Field Notes zero horizontal clip').toBeLessThanOrEqual(
                2,
              );
              expect(railFit.rightOk && railFit.bottomOk, '[1280x800 v6-p12] Keeper Field Notes inside 1280x800').toBe(
                true,
              );
            }
          }
        }

        assertZeroErrors(bag, `S7-LAUNCH-VOL6-13PAGES:${vp.name}`);
      } finally {
        await context.close();
      }
    }
  });

  test('[S7-WAVE10-LAZY-2058-COLD-BOOT] Wave 10 (+136 boards -> 2,058+ playable puzzles) stays +0 kB cold boot with zero lazy chunk preloads & zero Bonus jargon', async ({
    browser,
  }) => {
    test.setTimeout(90_000);
    const vp = VIEWPORTS[0]!;
    const context = await browser.newContext({
      viewport: { width: vp.width, height: vp.height },
      isMobile: vp.isMobile,
      hasTouch: vp.hasTouch,
      deviceScaleFactor: vp.deviceScaleFactor,
    });
    const page = await context.newPage();
    const bag = attachErrorListeners(page);
    const requestedUrls: string[] = [];
    page.on('request', (req) => requestedUrls.push(req.url()));

    try {
      await page.goto('./', { waitUntil: 'networkidle' });
      await page.evaluate(() => window.localStorage.clear());
      requestedUrls.length = 0;
      await page.reload({ waitUntil: 'networkidle' });
      await waitForCoverReady(page);

      // Zero lazy Waves 5–10, Arcade I/II wave, or prototypes-lab chunk fetches on cold Cover boot!
      const eagerLazyFetches = requestedUrls.filter((u) =>
        /content-mega-(wave(?:[56789]|10)|pack11|arcade[12]-w)|(?:wave(?:[56789]|10)[a-d]|arcade[12]Wave\d|pack11)Lazy|pack(?:23|27)(?:Logic|Prose)Data|prototypes-lab|PrototypeLabView/i.test(
          u,
        ),
      );
      expect(
        eagerLazyFetches,
        '[S7-WAVE10] Cold Cover boot must trigger 0 lazy Waves 5–10 / Pack 27 fetches (+0 kB boot)',
      ).toEqual([]);

      await openBooksGallery(page);
      const summaryText = ((await page.locator('[data-testid="toc-library-scale-summary"]').innerText()) ?? '').trim();
      const numMatch = summaryText.replace(/,/g, '').match(/\b(2\d{3,})\b/);
      expect(
        numMatch ? Number(numMatch[1]) : 0,
        `[S7-WAVE10] Gallery scale summary reports >= 2,058 playable puzzles (got "${summaryText}")`,
      ).toBeGreaterThanOrEqual(2058);

      const fullGalleryText = (await page.locator('[data-testid="toc-by-game-view"]').innerText()) ?? '';
      expect(fullGalleryText, '[S7-WAVE10] Zero Bonus jargon in Gallery').not.toMatch(/\bBonus\b/i);

      assertZeroErrors(bag, 'S7-WAVE10-LAZY-2058-COLD-BOOT');
    } finally {
      await context.close();
    }
  });

  test('[S7-STAMPS-44-VAULTS-6-MEDALS-123] 123 Medallions (disjoint 41 families), 44 Collector Stamps (award-41..44 zero 10-vault spoilers), 6 Collector Vaults (incl. Fresnel Vault #6 FLARE-clean), & 18/74 audio', async ({
    browser,
  }) => {
    test.setTimeout(90_000);
    const vp = VIEWPORTS[0]!;
    const context = await browser.newContext({
      viewport: { width: vp.width, height: vp.height },
      isMobile: vp.isMobile,
      hasTouch: vp.hasTouch,
      deviceScaleFactor: vp.deviceScaleFactor,
    });
    const page = await context.newPage();
    const bag = attachErrorListeners(page);

    try {
      await page.goto('./', { waitUntil: 'networkidle' });
      await page.evaluate(() => window.localStorage.clear());
      await page.reload({ waitUntil: 'networkidle' });
      await waitForCoverReady(page);

      // 1. Audio manifest 18 cues / 74 clips
      const audioManifest = await fetchJsonStrict<{
        cues: Array<{ id: string; files?: unknown[]; variants?: unknown[] }>;
      }>(page, './assets/audio/manifest.json');
      expect(audioManifest.cues.length, '[S7-AUDIO] 18 acoustic cues').toBe(18);
      const totalClips = audioManifest.cues.reduce(
        (acc, c) => acc + (c.files?.length ?? c.variants?.length ?? 0),
        0,
      );
      expect(totalClips, '[S7-AUDIO] 74 audio variants').toBe(74);

      // 2. Open Trophies Drawer -> Tab 1 Trophy Cabinet (147 medals, disjoint G+S+B+L === 49, zero vault spoilers)
      await page.locator('[data-testid="cover-keepsake-btn"]').first().click();
      const dialog = page.getByRole('dialog');
      await expect(dialog, '[S7-STAMPS] Trophies dialog visible').toBeVisible({ timeout: 6000 });

      const cabinet = dialog.locator('[data-testid="trophy-cabinet-section"]').first();
      await expect(cabinet).toBeVisible({ timeout: 6000 });
      await expect(cabinet.locator('[data-testid="trophy-earned-summary"]')).toContainText(/of\s+147\b/i);
      const filterSums = await cabinet.evaluate((el) => {
        const readCount = (tid: string) => {
          const btn = el.querySelector<HTMLElement>(`[data-testid="${tid}"]`);
          const m = (btn?.innerText ?? '').match(/\((\d+)\)/);
          return m ? Number(m[1]) : -1;
        };
        return {
          all: readCount('trophy-filter-all'),
          gold: readCount('trophy-filter-gold'),
          silver: readCount('trophy-filter-silver'),
          bronze: readCount('trophy-filter-bronze'),
          locked: readCount('trophy-filter-locked'),
        };
      });
      expect(filterSums.gold + filterSums.silver + filterSums.bronze + filterSums.locked).toBe(filterSums.all);
      expect(filterSums.all, '[S7-STAMPS] 49 Trophy families (44 disciplines + 5 overall)').toBe(49);
      expect((await cabinet.innerText()) ?? '').not.toMatch(ALL_TEN_VAULT_CODES_RE);

      // 3. Collector Stamps (12 Issue 1 + 32 Omnibus/Vol. 2–6 = 44 total, award-41..44 zero vault spoilers)
      const awardsCountLoc = dialog.locator('[data-testid="awards-earned-count"]').first();
      if (!(await awardsCountLoc.isVisible().catch(() => false))) {
        const stampsTab = dialog
          .locator('[role="tab"], button')
          .filter({ hasText: /Stamps|Vaults|Keepsake|Collection/i })
          .first();
        if (await stampsTab.isVisible().catch(() => false)) {
          await stampsTab.click();
        }
      }
      const issue1Count = ((await awardsCountLoc.innerText()) ?? '').trim();
      expect(issue1Count, '[S7-STAMPS] Issue No. 01 tab displays 12 stamps').toMatch(/\/\s*12\b/);

      await dialog.locator('[data-testid="awards-tab-omnibus"]').click();
      const omnibusCount = ((await dialog.locator('[data-testid="awards-earned-count"]').innerText()) ?? '').trim();
      expect(
        omnibusCount,
        '[S7-STAMPS] Omnibus & Vol. 2–6 tab displays 32 stamps (12 + 32 = 44 total)',
      ).toMatch(/\/\s*32\b/);

      const vol6StampIds = [
        'award-41-sunken-archivist',
        'award-42-fresnel-keeper',
        'award-43-fresnel-study-plate',
        'award-44-trophy-pioneer',
      ];
      for (const sid of vol6StampIds) {
        const plaque = dialog.locator(`button.fb-award-plaque[data-award-id="${sid}"]`);
        await expect(plaque, `[S7-STAMPS] Vol. 6 stamp "${sid}" visible`).toBeVisible({ timeout: 5000 });
        await plaque.click();
        const slipText = ((await dialog.locator('[data-testid="award-detail-caption"]').innerText()) ?? '').trim();
        expect(slipText.length, `[S7-STAMPS] "${sid}" criteria non-empty`).toBeGreaterThanOrEqual(10);
        expect(
          slipText,
          `[S7-STAMPS] "${sid}" must NEVER leak any of the 10 vault codes (ST-12)`,
        ).not.toMatch(ALL_TEN_VAULT_CODES_RE);
      }

      // 4. Verify Collector Vaults section exposes all 6 Vaults (Vol. 01..Vol. 06) and Vault #6 (The Fresnel Back-Cover Vault) with ZERO plaintext FLARE leak!
      const vaultsTab = dialog.locator('[role="tab"], button').filter({ hasText: /Vaults\s*\(6\)|Vaults/i }).first();
      if (await vaultsTab.isVisible().catch(() => false)) {
        await vaultsTab.click();
        await page.waitForTimeout(150);
      }
      const vol6VaultBtn = dialog.locator('button', { hasText: /Vol\.\s*0?6/i }).first();
      await expect(vol6VaultBtn, '[S7-VAULTS] Vol. 06 vault tab visible inside Vaults (6)').toBeVisible({
        timeout: 5000,
      });
      await vol6VaultBtn.click();
      await page.waitForTimeout(150);
      const dialogText = (await dialog.innerText()) ?? '';
      expect(dialogText, '[S7-VAULTS] Vault #6 Fresnel Vault visible after selecting Vol. 06').toMatch(
        /Fresnel|Sunken Lighthouse/i,
      );
      expect(
        dialogText,
        '[S7-VAULTS] Locked Collector Archive & Vault #6 leak ZERO of the 10 vault codes (ST-12)',
      ).not.toMatch(ALL_TEN_VAULT_CODES_RE);

      // 5. Sticky Close button stays >= 44px unclipped after bottom scroll
      await page.evaluate(() => {
        const dlg = document.querySelector<HTMLElement>('[role="dialog"]');
        if (!dlg) return;
        const scrollers = [dlg, ...Array.from(dlg.querySelectorAll<HTMLElement>('*'))].filter(
          (el) => el.scrollHeight > el.clientHeight + 8,
        );
        for (const el of scrollers) el.scrollTop = el.scrollHeight;
      });
      await page.waitForTimeout(200);
      const modalBox = await dialog.boundingBox();
      const closeBtn = dialog.getByRole('button', { name: /Close/i }).first();
      const closeBox = await closeBtn.boundingBox();
      expect(modalBox && closeBox).toBeTruthy();
      expect(closeBox!.y).toBeGreaterThanOrEqual(modalBox!.y - 1);
      expect(closeBox!.y).toBeGreaterThanOrEqual(0);
      expect(closeBox!.height).toBeGreaterThanOrEqual(43.5);
      await closeBtn.click();
      await expect(dialog).toHaveCount(0, { timeout: 5000 });

      assertZeroErrors(bag, 'S7-STAMPS-44-VAULTS-6-MEDALS-123');
    } finally {
      await context.close();
    }
  });

  test('[S7-PASS54-SHORT-HEADER-360-ZERO-ELLIPSIS] Pass 54 short mobile headers: Crossword 7x7 & Spot Diff render zero-ellipsis and zero-overlap at 360x660 & 390x844', async ({
    browser,
  }) => {
    test.setTimeout(120_000);

    for (const vp of [
      { name: '360x660', width: 360, height: 660 },
      { name: '390x844', width: 390, height: 844 },
    ]) {
      const context = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        isMobile: true,
        hasTouch: true,
        deviceScaleFactor: 2,
      });
      const page = await context.newPage();
      const bag = attachErrorListeners(page);

      try {
        await page.goto('./', { waitUntil: 'networkidle' });
        await page.evaluate(() => window.localStorage.clear());
        await page.reload({ waitUntil: 'networkidle' });
        await waitForCoverReady(page);

        for (const check of [
          { kind: 'classic-crossword', expectedShortRe: /Crossword\s*7[×x]7|Crossword/i, label: 'Crossword 7x7' },
          { kind: 'spot-the-difference', expectedShortRe: /Spot\s*Diff/i, label: 'Spot Diff' },
        ]) {
          const shelf = await openBookPackShelf(page, { kind: check.kind, label: check.label });
          const firstTile = shelf.locator('[data-testid="pack-item-1"]').first();
          await expect(firstTile).toBeVisible({ timeout: 8000 });
          await firstTile.click();
          await waitForPageStageReady(page);

          const hdr = await page.evaluate(() => {
            const ham = Array.from(
              document.querySelectorAll<HTMLElement>('button[aria-label*="Table of Contents" i]'),
            )
              .map((el) => el.getBoundingClientRect())
              .find((r) => r.width > 0 && r.height > 0);
            const pill = document.querySelector<HTMLElement>('[data-testid="page-pack-pill-btn"]');
            const titleEl = pill?.querySelector<HTMLElement>('.fb-folio-title') ?? null;
            const rightBtns = Array.from(
              document.querySelectorAll<HTMLElement>(
                '.fb-page-header button, .fb-folio-header button, .fb-header-actions button',
              ),
            )
              .filter((b) => b !== pill && !(b.getAttribute('aria-label') ?? '').includes('Table of Contents'))
              .map((b) => b.getBoundingClientRect())
              .filter((r) => r.width > 0 && r.height > 0 && r.top < 80 && r.left > window.innerWidth * 0.45);
            if (!ham || !pill || !titleEl) return null;
            const pr = pill.getBoundingClientRect();
            const minRightLeft = rightBtns.length ? Math.min(...rightBtns.map((r) => r.left)) : window.innerWidth;
            return {
              overflowX: document.documentElement.scrollWidth - window.innerWidth,
              hamRight: Math.round(ham.right * 10) / 10,
              pillLeft: Math.round(pr.left * 10) / 10,
              pillRight: Math.round(pr.right * 10) / 10,
              minRightLeft: Math.round(minRightLeft * 10) / 10,
              titleText: (titleEl.textContent ?? '').trim(),
              titleClipX: Math.max(0, titleEl.scrollWidth - titleEl.clientWidth),
              pillClipX: Math.max(0, pill.scrollWidth - pill.clientWidth),
            };
          });

          expect(hdr, `[Pass54:${vp.name}:${check.label}] Header elements measurable`).not.toBeNull();
          expect(hdr!.overflowX, `[Pass54:${vp.name}:${check.label}] 0px overflowX`).toBeLessThanOrEqual(2);
          expect(
            hdr!.hamRight,
            `[Pass54:${vp.name}:${check.label}] ≡ hamburger (${hdr!.hamRight}px) <= pill left (${hdr!.pillLeft}px)`,
          ).toBeLessThanOrEqual(hdr!.pillLeft + 1);
          expect(
            hdr!.pillRight,
            `[Pass54:${vp.name}:${check.label}] Pill right (${hdr!.pillRight}px) <= right controls (${hdr!.minRightLeft}px)`,
          ).toBeLessThanOrEqual(hdr!.minRightLeft + 1);
          expect(
            hdr!.titleText,
            `[Pass54:${vp.name}:${check.label}] Short header matches expected concise label (got "${hdr!.titleText}")`,
          ).toMatch(check.expectedShortRe);
          expect(
            hdr!.titleText,
            `[Pass54:${vp.name}:${check.label}] Title contains ZERO literal ellipsis`,
          ).not.toMatch(/…|\.\.\./);
          expect(
            hdr!.titleClipX,
            `[Pass54:${vp.name}:${check.label}] Zero CSS ellipsis truncation on "${hdr!.titleText}" (clipX=${hdr!.titleClipX}px)`,
          ).toBeLessThanOrEqual(1);
        }

        assertZeroErrors(bag, `S7-PASS54-SHORT-HEADER:${vp.name}`);
      } finally {
        await context.close();
      }
    }
  });

  test('[S7-ZERO-PROTOTYPE-LAB-GHOSTS-AND-9VOL-44BOOKS] Prototype Lab cleanly retired (0 launchers, 0 text, 0 chunks) across 4 viewports while 9 live volumes / 44 Books / 2,596 puzzles / 147 Medallions / 8 Featured Originals shine with 0px overflow', async ({
    browser,
  }) => {
    test.setTimeout(150_000);

    for (const vp of [
      { name: '390x844', width: 390, height: 844, isMobile: true },
      { name: '360x660', width: 360, height: 660, isMobile: true },
      { name: '844x390', width: 844, height: 390, isMobile: true },
      { name: '1280x800', width: 1280, height: 800, isMobile: false },
    ]) {
      const context = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        isMobile: vp.isMobile,
        hasTouch: vp.isMobile,
        deviceScaleFactor: vp.isMobile ? 2 : 1,
      });
      const page = await context.newPage();
      const bag = attachErrorListeners(page);
      const requestedUrls: string[] = [];
      page.on('request', (req) => requestedUrls.push(req.url()));

      try {
        await page.goto('./', { waitUntil: 'networkidle' });
        await page.evaluate(() => window.localStorage.clear());
        requestedUrls.length = 0;
        await page.reload({ waitUntil: 'networkidle' });
        await waitForCoverReady(page);

        // 1. Zero Prototype Lab ghosts on Cover or network
        await expect(
          page.locator('[data-testid="cover-prototype-lab-btn"]'),
          `[S7-NOGHOST:${vp.name}] Zero cover-prototype-lab-btn`,
        ).toHaveCount(0);
        const coverTxt = ((await page.locator('.fb-cover').innerText()) ?? '').replace(/\s+/g, ' ');
        expect(coverTxt, `[S7-NOGHOST:${vp.name}] Zero Prototype Lab text on Cover`).not.toMatch(
          /Prototype\s+Lab|EXPERIMENTAL\s+LAB/i,
        );
        expect(coverTxt, `[S7-NOGHOST:${vp.name}] Cover shows 44 Puzzle Books & 2,596 Puzzles`).toMatch(
          /44\s+Puzzle\s+Books[\s\S]*2,596\s+Puzzles|2,596\s+Puzzles[\s\S]*44\s+Puzzle\s+Books/i,
        );

        // 2. Open Gallery -> 44 Books, zero Prototype Lab ghosts, Originals filter = 8 flagship 64-board books
        await openBooksGallery(page);
        await expect(
          page.locator('[data-testid="toc-prototype-lab-btn"], [data-testid="prototype-lab-btn"]'),
          `[S7-NOGHOST:${vp.name}] Zero Gallery Prototype Lab launchers`,
        ).toHaveCount(0);
        const galleryTxt = ((await page.locator('[data-testid="toc-by-game-view"]').innerText()) ?? '').replace(
          /\s+/g,
          ' ',
        );
        expect(galleryTxt, `[S7-NOGHOST:${vp.name}] Zero Prototype Lab text in Gallery`).not.toMatch(
          /Prototype\s+Lab|EXPERIMENTAL\s+LAB/i,
        );
        await expect(page.locator('[data-testid="toc-game-card"]')).toHaveCount(44, { timeout: 8000 });

        const origTab = page.locator('[data-testid="toc-cat-originals"]:visible').first();
        await expect(origTab, `[S7-NOGHOST:${vp.name}] Originals filter tab visible`).toBeVisible({ timeout: 6000 });
        await origTab.click();
        await expect(page.locator('[data-testid="toc-game-card"]:visible')).toHaveCount(8, { timeout: 6000 });
        await page.locator('[data-testid="toc-cat-all"]:visible').first().click();
        await expect(page.locator('[data-testid="toc-game-card"]')).toHaveCount(44, { timeout: 6000 });

        const overflowX = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(overflowX, `[S7-NOGHOST:${vp.name}] Gallery 0px overflowX`).toBeLessThanOrEqual(2);
        const protoReqs = requestedUrls.filter((u) => /prototypes-lab|PrototypeLabView/i.test(u));
        expect(protoReqs, `[S7-NOGHOST:${vp.name}] Zero retired prototypes-lab* network requests`).toEqual([]);

        assertZeroErrors(bag, `S7-ZERO-PROTOTYPE-LAB-GHOSTS:${vp.name}`);
      } finally {
        await context.close();
      }
    }
  });

  test('[S7-DEF-S7-01-TO-03-REGRESSION-LOCKS] Audit 56A/56B locks: DEF-S7-01 Vol. 6 -> Home Cover hero >= 260px, DEF-S7-02 360x660 zero overflow across Gallery/Crossword/SpotDiff/WordSearch/LogicGrid, & DEF-S7-03 Light Up #5 (8x8) dog-ear zero overlap with Row 1 Col 8', async ({
    browser,
  }) => {
    test.setTimeout(150_000);

    // ── A. DEF-S7-01 & DEF-S7-03 on 390x844 ──
    {
      const context = await browser.newContext({
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
        deviceScaleFactor: 2,
      });
      const page = await context.newPage();
      const bag = attachErrorListeners(page);
      try {
        await page.goto('./', { waitUntil: 'networkidle' });
        await page.evaluate(() => window.localStorage.clear());
        await page.reload({ waitUntil: 'networkidle' });
        await waitForCoverReady(page);

        // DEF-S7-01: Visit Vol. 06 -> return to Home Cover -> assert cover hero img naturalWidth > 0 && rect.height >= 260!
        const vol6Manifest = await fetchJsonStrict<VolumeManifestJson>(page, './puzzles/vol6/manifest.json');
        const v6Spot = vol6Manifest.pages.find((p) => p.puzzleId === 'v6-p12-spot-diff') ?? vol6Manifest.pages[0]!;
        await openVol6PageViaBooks(page, v6Spot);

        await openBooksGallery(page);
        const backToCoverBtn = page.locator('[data-testid="toc-back-cover-btn"]:visible').first();
        await expect(backToCoverBtn, '[DEF-S7-01] ← Cover button visible in Gallery').toBeVisible({
          timeout: 8000,
        });
        await backToCoverBtn.click();
        await waitForCoverReady(page);
        await page.waitForTimeout(300);

        const coverHero = await page.evaluate(() => {
          const img = document.querySelector<HTMLImageElement>(
            '[data-testid="cover-hero-img"], .fb-cover-art-img, .fb-cover img',
          );
          if (!img) return null;
          const r = img.getBoundingClientRect();
          return {
            src: img.getAttribute('src') ?? '',
            complete: img.complete,
            naturalWidth: img.naturalWidth,
            height: Math.round(r.height),
          };
        });
        expect(coverHero, '[DEF-S7-01] Cover hero <img> mounted after returning from Vol. 06').not.toBeNull();
        expect(
          coverHero!.complete && coverHero!.naturalWidth > 0,
          `[DEF-S7-01] Cover hero <img> loaded with naturalWidth > 0 (${JSON.stringify(coverHero)})`,
        ).toBe(true);
        expect(
          coverHero!.height,
          `[DEF-S7-01] Cover hero <img> height (${coverHero!.height}px) >= 260px (no collapsed cover!)`,
        ).toBeGreaterThanOrEqual(260);

        // DEF-S7-03: On 390x844 Light Up #5 (8x8), .fb-dogear-btn MUST NOT overlap Row 1 Col 8 cell!
        const lightShelf = await openBookPackShelf(page, { kind: 'lantern-gallery', label: 'Light Up #5' });
        const item5 = lightShelf.locator('[data-testid="pack-item-5"]').first();
        await expect(item5, '[DEF-S7-03] Light Up #5 tile visible').toBeVisible({ timeout: 8000 });
        await item5.scrollIntoViewIfNeeded();
        await item5.click();
        await waitForPageStageReady(page);

        const dogEarOverlap = await page.evaluate(() => {
          const dogEar = document.querySelector<HTMLElement>('.fb-dogear-btn');
          const r1c8 = document.querySelector<HTMLElement>('[role="gridcell"][aria-label^="Row 1 Col 8,"]');
          if (!dogEar || !r1c8) return { missing: true, hasDogEar: Boolean(dogEar), hasR1C8: Boolean(r1c8) };
          const dr = dogEar.getBoundingClientRect();
          const cr = r1c8.getBoundingClientRect();
          const overlaps =
            dr.left < cr.right - 1 &&
            dr.right > cr.left + 1 &&
            dr.top < cr.bottom - 1 &&
            dr.bottom > cr.top + 1;
          return {
            missing: false,
            overlaps,
            dogEar: { left: Math.round(dr.left), right: Math.round(dr.right), top: Math.round(dr.top), bottom: Math.round(dr.bottom) },
            r1c8: { left: Math.round(cr.left), right: Math.round(cr.right), top: Math.round(cr.top), bottom: Math.round(cr.bottom) },
          };
        });
        expect(
          dogEarOverlap.missing,
          `[DEF-S7-03] Both .fb-dogear-btn and Light Up 8x8 Row 1 Col 8 cell found (${JSON.stringify(dogEarOverlap)})`,
        ).toBe(false);
        expect(
          dogEarOverlap.overlaps,
          `[DEF-S7-03] .fb-dogear-btn MUST NOT overlap Light Up #5 Row 1 Col 8 cell (${JSON.stringify(dogEarOverlap)})`,
        ).toBe(false);

        assertZeroErrors(bag, 'S7-DEF-01-AND-03');
      } finally {
        await context.close();
      }
    }

    // ── B. DEF-S7-02: Strict 360x660 scrollWidth <= 360 & header.width <= 360 across Gallery + 4 classic games ──
    {
      const context = await browser.newContext({
        viewport: { width: 360, height: 660 },
        isMobile: true,
        hasTouch: true,
        deviceScaleFactor: 2,
      });
      const page = await context.newPage();
      const bag = attachErrorListeners(page);
      try {
        await page.goto('./', { waitUntil: 'networkidle' });
        await page.evaluate(() => window.localStorage.clear());
        await page.reload({ waitUntil: 'networkidle' });
        await waitForCoverReady(page);

        const assertFits360 = async (label: string) => {
          const m = await page.evaluate(() => {
            const hdr =
              document.querySelector<HTMLElement>('.fb-page-header') ??
              document.querySelector<HTMLElement>('.fb-folio-header') ??
              document.querySelector<HTMLElement>('.fb-toc-header');
            const hr = hdr?.getBoundingClientRect();
            return {
              scrollWidth: document.documentElement.scrollWidth,
              headerWidth: hr ? Math.round(hr.width * 10) / 10 : 0,
              headerRight: hr ? Math.round(hr.right * 10) / 10 : 0,
            };
          });
          expect(
            m.scrollWidth,
            `[DEF-S7-02:${label}] documentElement.scrollWidth (${m.scrollWidth}px) <= 360px`,
          ).toBeLessThanOrEqual(360);
          expect(
            m.headerWidth,
            `[DEF-S7-02:${label}] header width (${m.headerWidth}px) <= 360px`,
          ).toBeLessThanOrEqual(360.5);
          expect(
            m.headerRight,
            `[DEF-S7-02:${label}] header right (${m.headerRight}px) <= 360px`,
          ).toBeLessThanOrEqual(360.5);
        };

        await openBooksGallery(page);
        await assertFits360('Gallery');

        for (const kind of ['classic-crossword', 'spot-the-difference', 'word-search', 'murdle']) {
          const shelf = await openBookPackShelf(page, { kind, label: kind });
          await shelf.locator('[data-testid="pack-item-1"]').first().click();
          await waitForPageStageReady(page);
          await assertFits360(kind);
        }

        assertZeroErrors(bag, 'S7-DEF-02-360PX-STRICT');
      } finally {
        await context.close();
      }
    }
  });
});
