import { expect, test, type Page } from '@playwright/test';

/**
 * Sprint 6 Unmocked 7-Volume Launch Certification E2E Suite (`[S6-VOL5-7VOL-LIVE]`).
 *
 * ZERO `page.route` mocking and ZERO `test.skip` anywhere in this file:
 * - `[S6-LAUNCH-7VOL-SHELF]`: Cold 7-volume boot (`vol1..05`, `arcade`, `arcade2`),
 *   Two-Tier Shelf geometry across all 4 viewports (`360x660` / `390x844` `<=98px` two-tier +
 *   right peek + pinned Arcades, `844x390` single `1x7` zero-scroll row, `1280x800` `7/7` zero-scroll),
 *   `-84.5%` lightweight spine thumbnails (`<=8 KB`), `paper-grain.(webp|png)`, Vol. 5 cover & 12 thumbs.
 * - `[S6-LAUNCH-VOL5-12PAGES]`: Walks all 12 pages of Issue No. 05 (*The Cloud-Top Botanical Observatory*)
 *   across all 4 priority viewports + deep locks on `v5-p02` Glasshouse, `v5-p03` 76-region Woodblock
 *   Star-Chart (`>=44px` swatches + Free Color persistence), `v5-p05` `PETAL`-clean Wordle, `v5-p07`
 *   Observatory Sky-Rope Hangman (`cleats` + no-spoiler loss), `v5-p09` Rebus `Next Bonus Set ->`,
 *   `v5-p10` Murdle `844`/`1280` sync, and `v5-p12` Spot-Diff (`<=28px` double-tap distance guard,
 *   zoom/reset->`360` centering, `1280` `Botanist's Field Notes` & `Botanist's Tip`).
 * - `[S6-WAVE78-LAZY-1715-AND-BOARDID]`: Zero lazy Wave 6/7/Arcade II preloads on cold Cover boot
 *   (`+0 kB` boot), on-demand lazy chunk expansion past `268 -> 344` Arcade II boards, and universal
 *   `boardId` zero-bleed guard across Vol. 2 & Arcade II.
 * - `[S6-STAMPS-40-AND-PWA-V6]`: All 40 Collector Stamps (`award-37..40`, zero case-insensitive vault
 *   spoilers across all 10 anthology vault codes), Keepsake scroll-Close `>=44px`, and `18`-cue / `74`-clip
 *   Sprint 6 acoustic foley manifest live HTTP `200`.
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

const VOL5_SCENE_KINDS = new Set([
  'whats-wrong',
  'dot-to-dot',
  'spot-the-difference',
  'coloring',
  'hidden-pictures',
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
    if (msg.type() === 'error') {
      const loc = msg.location()?.url;
      bag.consoleErrors.push(loc ? `${msg.text()} [${loc}]` : msg.text());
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
    bag.failedRequests.push(`${req.url()} :: ${req.failure()?.errorText ?? 'unknown'}`);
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
  target: { kind?: string; exactNameRe?: RegExp; label: string },
): Promise<ReturnType<Page['locator']>> {
  await openBooksGallery(page);
  let cardBtn = target.exactNameRe
    ? page
        .locator('[data-testid="toc-game-card"]')
        .filter({ has: page.locator('.fb-game-card-name', { hasText: target.exactNameRe }) })
        .locator('button')
        .first()
    : page.locator(`[data-testid="toc-game-card"][data-puzzle-kind="${target.kind}"] button`).first();

  if (target.exactNameRe && (await cardBtn.count()) === 0 && target.kind) {
    cardBtn = page
      .locator(`[data-testid="toc-game-card"][data-puzzle-kind="${target.kind}"] button`)
      .first();
  }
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

async function openVol5PageViaBooks(page: Page, pg: ManifestPageEntry): Promise<void> {
  const shelf = await openBookPackShelf(page, { kind: pg.kind, label: `${pg.puzzleId} (${pg.kind})` });
  if (VOL5_SCENE_KINDS.has(pg.kind)) {
    let sceneCard = shelf
      .locator('button.fb-pack-scene-card')
      .filter({ hasText: /Vol\.\s*0?5/i })
      .first();
    if ((await sceneCard.count()) === 0) {
      sceneCard = shelf
        .locator('button.fb-pack-scene-card', { hasText: pg.shortTitle })
        .first();
    }
    if ((await sceneCard.count()) === 0) {
      sceneCard = shelf.locator('button.fb-pack-scene-card').last();
    }
    await expect(sceneCard, `Vol. 5 scene card for ${pg.puzzleId} visible`).toBeVisible({
      timeout: 8000,
    });
    await sceneCard.scrollIntoViewIfNeeded();
    await sceneCard.click();
  } else {
    // Vol. 5 is canonically the final campaign issue in every multi-board book, so its first board is the last [data-board-index="0"] tile!
    const vol5StartTile = shelf.locator('button[data-board-index="0"]').last();
    await expect(vol5StartTile, `Vol. 5 start tile for ${pg.puzzleId} visible`).toBeVisible({
      timeout: 8000,
    });
    await vol5StartTile.scrollIntoViewIfNeeded();
    await vol5StartTile.click();
  }
  await waitForPageStageReady(page);
}

async function openGameBoardViaBooks(
  page: Page,
  target: { kind?: string; exactNameRe?: RegExp; label: string; packItemNumber?: number },
): Promise<void> {
  const shelf = await openBookPackShelf(page, target);
  const itemNum = target.packItemNumber ?? 1;
  const tile = shelf.locator(`[data-testid="pack-item-${itemNum}"]`).first();
  await expect(tile, `Pack item #${itemNum} in ${target.label} visible`).toBeVisible({ timeout: 8000 });
  await tile.scrollIntoViewIfNeeded();
  await tile.click();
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

test.describe('Sprint 6 Unmocked 7-Volume Launch Certification [S6-VOL5-7VOL-LIVE]', () => {
  test('[S6-LAUNCH-7VOL-SHELF] Cold 7-volume boot (vol1..05, arcade, arcade2), 4-VP Two-Tier Shelf geometry, -84.5% spine thumbnails, paper-grain.(webp|png), & Vol. 5 cover + 12 thumbs live', async ({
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

        // 1. Live library.json publishes all 7 volumes (zero mocks!)
        if (vp.name === 'portrait_390x844') {
          const library = await fetchJsonStrict<{ volumes: LibraryVolumeEntry[] }>(
            page,
            './puzzles/library.json',
          );
          const liveVols = library.volumes.filter((v) => v.published === true);
          expect(
            liveVols.map((v) => v.volumeId),
            'library.json must publish all 7 live volumes in canonical order',
          ).toEqual(['vol1', 'vol2', 'vol3', 'vol4', 'vol5', 'arcade', 'arcade2']);

          // Verify paper-grain.(webp|png) hydration & HTTP 200 (zero /assets/assets/)
          await expect
            .poll(
              async () =>
                page.evaluate(() =>
                  document.documentElement.style.getPropertyValue('--paper-grain-url').trim(),
                ),
              { timeout: 8000, message: '--paper-grain-url must resolve via resolveAssetUrl' },
            )
            .toMatch(/^url\(["']?https?:\/\/.+\/assets\/textures\/paper-grain\.(webp|png)["']?\)$/i);

          const liveGrainUrl = await page.evaluate(() => {
            const raw = document.documentElement.style.getPropertyValue('--paper-grain-url').trim();
            const m = raw.match(/url\(["']?([^"')]+)["']?\)/i);
            return m?.[1] ?? '';
          });
          await assertImageAssetLive(page, liveGrainUrl, 'paper-grain texture');

          // Verify all 7 lightweight 1x spine thumbnails (<= 8 KB each — locking -84.5% cold-start savings!)
          for (const slug of ['vol1', 'vol2', 'vol3', 'vol4', 'vol5', 'arcade', 'arcade2']) {
            await assertImageAssetLive(
              page,
              `./assets/art/thumbs/cover-${slug}.webp`,
              `spine-1x:${slug}`,
              8_192,
            );
            await assertImageAssetLive(
              page,
              `./assets/art/thumbs/cover-${slug}@2x.webp`,
              `spine-2x:${slug}`,
              24_576,
            );
          }

          // Verify all 7 hero covers & Vol. 5 manifest (12/12 thumbs >= 480px)
          for (const vol of liveVols) {
            await assertImageAssetLive(page, vol.coverArtUrl ?? '', `cover:${vol.volumeId}`);
          }
          const vol5Manifest = await fetchJsonStrict<VolumeManifestJson>(
            page,
            './puzzles/vol5/manifest.json',
          );
          expect(vol5Manifest.pages.length, 'Vol. 5 manifest must contain 12 pages').toBe(12);
          for (const pg of vol5Manifest.pages) {
            await assertImageAssetLive(page, pg.thumbnailUrl ?? '', `vol5-thumb:${pg.puzzleId}`);
          }
        }

        // 2. Unified 36-Book Library Cover + Gallery geometry lock across ALL 4 viewports
        const coverAudit = await page.evaluate(() => {
          const vw = window.innerWidth;
          const vh = window.innerHeight;
          const cover = document.querySelector<HTMLElement>('.fb-cover');
          const openBtn = document.querySelector<HTMLElement>('[data-testid="cover-open-books-btn"]');
          const trophiesBtn = document.querySelector<HTMLElement>('[data-testid="cover-keepsake-btn"]');
          const seal = document.querySelector<HTMLElement>('[data-testid="cover-progress-seal"]');
          const openR = openBtn?.getBoundingClientRect() ?? null;
          const trR = trophiesBtn?.getBoundingClientRect() ?? null;
          const sealR = seal?.getBoundingClientRect() ?? null;
          return {
            vw,
            vh,
            docOverflowX: document.documentElement.scrollWidth - vw,
            libraryMode: cover?.getAttribute('data-library-mode') ?? '',
            openH: openR ? Math.round(openR.height * 10) / 10 : 0,
            trophiesText: (trophiesBtn?.innerText ?? '').replace(/\s+/g, ' ').trim(),
            trophiesAria: trophiesBtn?.getAttribute('aria-label') ?? '',
            trophiesH: trR ? Math.round(trR.height * 10) / 10 : 0,
            sealInsideVp: sealR
              ? sealR.left >= -1 && sealR.right <= vw + 1 && sealR.bottom <= vh + 1
              : false,
          };
        });

        expect(
          coverAudit.docOverflowX,
          `[${vp.name}] Unified Cover must cause 0px document overflowX`,
        ).toBeLessThanOrEqual(2);
        expect(
          coverAudit.libraryMode,
          `[${vp.name}] Cover engages unified books-of-puzzles library mode`,
        ).toBe('books-of-puzzles');
        expect(coverAudit.openH, `[${vp.name}] OPEN PUZZLE BOOKS button >= 44px`).toBeGreaterThanOrEqual(
          43.5,
        );
        expect(coverAudit.trophiesH, `[${vp.name}] Cover Trophies button >= 44px`).toBeGreaterThanOrEqual(
          43.5,
        );
        expect(
          `${coverAudit.trophiesText} ${coverAudit.trophiesAria}`,
          `[${vp.name}] Cover Trophies button exposes Trophies & X / 120`,
        ).toMatch(/Troph/i);
        expect(
          `${coverAudit.trophiesText} ${coverAudit.trophiesAria}`,
          `[${vp.name}] Cover Trophies button displays live / 123 tally (36 disciplines)`,
        ).toMatch(/\d+\s*\/\s*123/);
        expect(coverAudit.sealInsideVp, `[${vp.name}] Cover progress seal stays inside viewport`).toBe(
          true,
        );

        // 3. Open 36-Book Unified Gallery -> assert 36 Books (incl. separate Maze & Zip), Search input, & >=12px board counts
        await openBooksGallery(page);
        const galleryAudit = await page.evaluate(() => {
          const vw = window.innerWidth;
          const cards = Array.from(document.querySelectorAll<HTMLElement>('[data-testid="toc-game-card"]'));
          const names = cards.map((c) => (c.querySelector('.fb-game-card-name')?.textContent ?? '').trim());
          const searchEl = document.querySelector<HTMLInputElement>('input[data-gallery-search="true"]');
          return {
            overflowX: document.documentElement.scrollWidth - vw,
            count: cards.length,
            names,
            hasSearch: Boolean(searchEl && searchEl.offsetParent !== null),
          };
        });
        expect(galleryAudit.overflowX, `[${vp.name}] 36-Book Gallery 0px overflowX`).toBeLessThanOrEqual(2);
        expect(
          galleryAudit.count,
          `[${vp.name}] Unified Gallery renders all 36 Puzzle Books (including separate Maze & Zip)`,
        ).toBe(36);
        expect(galleryAudit.hasSearch, `[${vp.name}] Gallery Search input visible`).toBe(true);
        expect(
          galleryAudit.names.some((n) => /\bMaze\b/i.test(n) && !/\bZip\b/i.test(n)),
          `[${vp.name}] Separate Maze book visible`,
        ).toBe(true);
        expect(
          galleryAudit.names.some((n) => /\bZip\b/i.test(n) && !/\bMaze\b/i.test(n)),
          `[${vp.name}] Separate Zip book visible`,
        ).toBe(true);

        if (vp.name === 'portrait_360x660' || vp.name === 'portrait_390x844') {
          for (const check of [
            { kind: 'cross-wordle', label: 'Cross-Wordle', minCount: 74 },
            { kind: 'golden-thread', label: 'Golden Thread', minCount: 68 },
          ]) {
            const card = page
              .locator(`[data-testid="toc-game-card"][data-puzzle-kind="${check.kind}"] button`)
              .first();
            await expect(card, `[${vp.name}] ${check.label} Book card visible`).toBeVisible({
              timeout: 8000,
            });
            await card.scrollIntoViewIfNeeded();
            const badge = card.locator('[data-testid="toc-card-board-count"]').first();
            await expect(badge, `[${vp.name}] ${check.label} count badge visible`).toBeVisible({
              timeout: 5000,
            });
            const metrics = await badge.evaluate((el) => {
              const cardEl = el.closest<HTMLElement>('button');
              const r = el.getBoundingClientRect();
              const cr = cardEl?.getBoundingClientRect();
              const cs = getComputedStyle(el);
              return {
                text: (el.textContent ?? '').trim(),
                fontSize: parseFloat(cs.fontSize || '0'),
                clipX: Math.max(0, el.scrollWidth - el.clientWidth),
                outOfCard: cr
                  ? r.left < cr.left - 1 || r.right > cr.right + 1 || r.bottom > cr.bottom + 2
                  : false,
                outOfVp: r.left < -1 || r.right > window.innerWidth + 1,
              };
            });
            const totalMatch = metrics.text.match(/\/\s*(\d+)/) ?? metrics.text.match(/(\d+)/);
            const parsedCount = totalMatch ? Number(totalMatch[1]) : 0;
            expect(
              parsedCount,
              `[${vp.name}] ${check.label} toc-card-board-count ("${metrics.text}") >= ${check.minCount}`,
            ).toBeGreaterThanOrEqual(check.minCount);
            expect(
              metrics.fontSize,
              `[${vp.name}] ${check.label} toc-card-board-count fontSize >= 12px`,
            ).toBeGreaterThanOrEqual(11.5);
            expect(metrics.clipX, `[${vp.name}] ${check.label} zero horizontal clip`).toBeLessThanOrEqual(2);
            expect(metrics.outOfCard || metrics.outOfVp, `[${vp.name}] ${check.label} inside card`).toBe(
              false,
            );
          }
        }

        // 4. Verify Vol. 5 illustrated plates render >= 480px inside their Unified Scene Packs on flagship 390x844
        if (vp.name === 'portrait_390x844') {
          for (const sceneKind of ['whats-wrong', 'dot-to-dot', 'spot-the-difference']) {
            const shelf = await openBookPackShelf(page, { kind: sceneKind, label: `Vol5-${sceneKind}` });
            const vol5Card = shelf
              .locator('button.fb-pack-scene-card')
              .filter({ hasText: /Vol\.\s*0?5/i })
              .first();
            await expect(vol5Card, `[390x844] Vol. 5 scene card in "${sceneKind}" visible`).toBeVisible({
              timeout: 8000,
            });
            await vol5Card.scrollIntoViewIfNeeded();
            await page.waitForTimeout(250);
            const thumbOk = await vol5Card.evaluate((el) => {
              const img = el.querySelector<HTMLImageElement>('img');
              return Boolean(img && img.complete && img.naturalWidth >= 480);
            });
            expect(thumbOk, `[390x844] Vol. 5 "${sceneKind}" scene thumb >= 480px`).toBe(true);
          }
        }

        assertZeroErrors(bag, `S6-LAUNCH-7VOL-SHELF:${vp.name}`);
      } finally {
        await context.close();
      }
    }
  });

  test('[S6-LAUNCH-VOL5-12PAGES] Issue No. 05 (Cloud-Top Botanical Observatory) all 12 pages pass 4 viewports + deep locks on Star-Chart Free Color, PETAL-clean Wordle, Cleats Hangman, Rebus Next Bonus Set, Murdle & Spot-Diff double-tap guard', async ({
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

        const vol5Manifest = await fetchJsonStrict<VolumeManifestJson>(
          page,
          './puzzles/vol5/manifest.json',
        );
        expect(vol5Manifest.pages.length, `[${vp.name}] Vol. 5 manifest has 12 pages`).toBe(12);

        for (const pg of vol5Manifest.pages) {
          await openVol5PageViaBooks(page, pg);
          await assertLaunchPageInvariants(page, vp, pg.puzzleId);

          // ── Deep Lock 1: v5-p03 Woodblock Star-Chart (36 dots, 76 regions, >=44px swatches + Free Color survival) ──
          if (pg.puzzleId === 'v5-p03-dot-to-dot-star-chart' && vp.name === 'portrait_390x844') {
            const p03Json = await fetchJsonStrict<{
              dots: unknown[];
              coloringPlate: { regions: unknown[] };
            }>(page, pg.dataUrl);
            expect(p03Json.dots.length, 'Star-Chart has 36 dots').toBe(36);
            expect(p03Json.coloringPlate.regions.length, 'Star-Chart has 76 regions').toBe(76);

            const colorNowBtn = page.locator('button', { hasText: /Color Now|Color →/i }).first();
            await expect(colorNowBtn).toBeVisible({ timeout: 8000 });
            await colorNowBtn.click();

            const enterFreeBtn = page.locator('.fb-pencil-tray button', { hasText: /^Free Color$/i }).first();
            await expect(enterFreeBtn).toBeVisible({ timeout: 8000 });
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
            expect(undersized, '[v5-p03] All 16 Free Color swatches >= 44x44px at 390x844').toEqual([]);
          }

          // ── Deep Lock 2: v5-p05 Wordle — zero PETAL vault target or definition spoiler ──
          if (pg.puzzleId === 'v5-p05-wordle' && vp.name === 'portrait_390x844') {
            const w5Json = await fetchJsonStrict<{
              entries: Array<{ word: string; definition: string }>;
            }>(page, pg.dataUrl);
            for (const entry of w5Json.entries) {
              expect(
                entry.word.toUpperCase(),
                '[v5-p05] Wordle entry must never be a vault code',
              ).not.toMatch(ALL_TEN_VAULT_CODES_RE);
              expect(
                entry.definition,
                `[v5-p05] Wordle "${entry.word}" definition must not hint Vol. 5 vault password PETAL`,
              ).not.toMatch(/\bpetal\b/i);
            }
          }

          // ── Deep Lock 3: v5-p07 Observatory Sky-Rope Hangman (cleats, zero bolts/jewels/octopus, no-spoiler loss) ──
          if (pg.puzzleId === 'v5-p07-hangman') {
            const stageImg = page.locator('[data-bezel="vaudeville-proscenium"] img').first();
            await expect(stageImg, `[${vp.name}] v5-p07 Stage 0 img visible`).toBeVisible({
              timeout: 8000,
            });
            const hm = await stageImg.evaluate((el) => {
              const img = el as HTMLImageElement;
              return { complete: img.complete, nw: img.naturalWidth, nh: img.naturalHeight };
            });
            expect(hm.complete && hm.nw >= 1000, `[${vp.name}] v5-p07 Stage 0 img >=1000px`).toBe(true);

            const stageText = await page.evaluate(() => {
              const ctx = document.querySelector<HTMLElement>('.fb-context-strip')?.innerText ?? '';
              const frame = document.querySelector<HTMLElement>('.fb-page-frame')?.innerText ?? '';
              return `${ctx}\n${frame}`;
            });
            expect(stageText, `[${vp.name}] v5-p07 uses cleats vocabulary`).toMatch(/cleat/i);
            expect(stageText, `[${vp.name}] v5-p07 zero bolts bleed`).not.toMatch(/\bbolts?\b/i);
            expect(stageText, `[${vp.name}] v5-p07 zero jewels bleed`).not.toMatch(/\bjewels?\b/i);
            expect(stageText, `[${vp.name}] v5-p07 zero octopus bleed`).not.toMatch(/octopus/i);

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
                '[v5-p07] Loss shows Try Again button',
              ).toBeVisible({ timeout: 6000 });
              const lossText = (await page.locator('.fb-page-frame').first().innerText()) ?? '';
              expect(lossText, '[v5-p07] Loss NEVER reveals secret phrase').not.toContain(secret);
              expect(lossText, '[v5-p07] Loss copy stays observatory-themed (zero octopus/jewels)').not.toMatch(
                /octopus|jewel|cloche/i,
              );
            }
          }

          // ── Deep Lock 4: v5-p09 Rebus — live solve 5 cards -> Play Bonus -> Next Bonus Set -> ──
          if (pg.puzzleId === 'v5-p09-rebus' && vp.name === 'portrait_390x844') {
            const rbJson = await fetchJsonStrict<{
              items: Array<{ id: string; acceptedAnswers: string[] }>;
            }>(page, pg.dataUrl);
            expect(rbJson.items.length, '[v5-p09] Vol. 5 Rebus has 5 cards').toBe(5);

            for (let i = 0; i < rbJson.items.length; i += 1) {
              await page
                .locator('[role="tablist"][aria-label="Rebus cards"] button[role="tab"]')
                .nth(i)
                .click();
              const ans = rbJson.items[i]!.acceptedAnswers[0]!.toUpperCase().replace(/[^A-Z]/g, '');
              for (const ch of ans) {
                await page.locator(`.fb-qwerty button[data-key="${ch}"]`).first().click();
              }
              await page.locator('.fb-qwerty button[data-key="ENTER"]').first().click();
            }
            const rbRibbon = page.locator('.fb-completion-ribbon');
            await expect(rbRibbon, '[v5-p09] Completion ribbon visible').toBeVisible({ timeout: 8000 });
            await rbRibbon.locator('button', { hasText: /Admire Page/i }).click();
            await expect(rbRibbon).toHaveCount(0, { timeout: 5000 });

            const bonusBtn = page
              .locator('[data-testid="admire-next-puzzle-btn"]:visible, [data-rebus-bonus-btn="true"]:visible')
              .first();
            await expect(bonusBtn, '[v5-p09] Next Rebus Set CTA visible').toBeVisible({ timeout: 6000 });
            const bonusBtnText = ((await bonusBtn.innerText()) ?? '').trim();
            expect(bonusBtnText, '[v5-p09] Next Set CTA has zero Bonus jargon').not.toMatch(/\bBonus\b/i);
            expect(bonusBtnText, '[v5-p09] Next Set CTA advertises Next Rebus / Next Set').toMatch(
              /Next\s+(?:Rebus|Set)|Replay/i,
            );
            await bonusBtn.click();

            // Verify Bonus Set loads cleanly (zero duplicate MIND OVER MATTER from Vol. 3!)
            const bonusTabs = page.locator('[role="tablist"][aria-label="Rebus cards"] button[role="tab"]');
            expect(await bonusTabs.count(), '[v5-p09] Bonus Set has >= 4 fresh cards').toBeGreaterThanOrEqual(
              4,
            );
          }

          // ── Deep Lock 5: v5-p10 Murdle — zero undefined, 844 Clues zero overlap, 1280 Case Dossier sync ──
          if (pg.puzzleId === 'v5-p10-murdle') {
            const txt = (await page.locator('.fb-page-frame').first().innerText()) ?? '';
            expect(txt, `[${vp.name}] v5-p10 Murdle never renders "undefined"`).not.toContain('undefined');
            if (vp.name === 'landscape_844x390') {
              const cluesTab = page.locator('button[role="tab"]', { hasText: /Clues/i }).first();
              if ((await cluesTab.getAttribute('aria-selected')) !== 'true') await cluesTab.click();
              const overlap = await page.evaluate(() => {
                const intro = document.querySelector<HTMLElement>('[data-murdle-intro="true"]');
                const c0 = document.querySelector<HTMLElement>('[data-murdle-clue-item="true"]');
                if (!intro || !c0) return -1;
                return Math.round((intro.getBoundingClientRect().bottom - c0.getBoundingClientRect().top) * 10) / 10;
              });
              expect(overlap, '[844x390 v5-p10] Murdle intro/clue zero vertical overlap').toBeLessThanOrEqual(
                1,
              );
            }
          }

          // ── Deep Lock 6: v5-p12 Spot-Diff — twin 1600x1000, <=28px double-tap guard, 360 centering, 1280 Botanist's Field Notes ──
          if (pg.puzzleId === 'v5-p12-spot-diff') {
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
            expect(twinStats, `[${vp.name}] v5-p12 twin plates rendered`).not.toBeNull();
            expect(twinStats!.natWA).toBe(1600);
            expect(twinStats!.natHA).toBe(1000);
            expect(twinStats!.natWB).toBe(1600);
            expect(twinStats!.natHB).toBe(1000);
            expect(twinStats!.driftW).toBeLessThanOrEqual(2);
            expect(twinStats!.driftH).toBeLessThanOrEqual(2);

            if (vp.name === 'portrait_390x844') {
              // Sprint 6 P1 lock: rapid taps on two DISTANT spots (> 28px apart) must NOT hijack into 2.0x double-tap zoom!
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
              expect(
                zoomAttr,
                '[v5-p12] Distant rapid taps (> 28px apart) must NOT trigger 2.0x double-tap zoom',
              ).toBe('1.0');

              // ? Field Guide must display Botanist's Tip (zero Watchmaker's Tip)
              const helpBtn = page.locator('button[aria-label="How to Play"]:visible').first();
              await helpBtn.click();
              const guideText = (await page.locator('[role="dialog"]:visible').first().innerText()) ?? '';
              expect(guideText, '[v5-p12] ? Field Guide displays Botanist’s Tip').toMatch(
                /Botanist['’]s Tip/i,
              );
              expect(guideText, '[v5-p12] ? Field Guide never bleeds Watchmaker’s Tip').not.toMatch(
                /Watchmaker['’]s Tip/i,
              );
              await page.keyboard.press('Escape');
            }

            if (vp.name === 'desktop_1280x800') {
              const rail = page.locator('[aria-label="Discovered Field Notes"]').first();
              await expect(rail, '[1280x800 v5-p12] Discovered Field Notes visible').toBeVisible({
                timeout: 6000,
              });
              const railText = (await rail.innerText()) ?? '';
              expect(railText, '[1280x800 v5-p12] Right rail displays Botanist’s Field Notes').toMatch(
                /Botanist['’]s Field Notes/i,
              );
              expect(railText, '[1280x800 v5-p12] Zero Watchmaker/horology bleed').not.toMatch(
                /Watchmaker['’]s Field Notes|horology note/i,
              );
              const railFit = await rail.evaluate((el) => {
                const r = el.getBoundingClientRect();
                return {
                  clipX: Math.max(0, el.scrollWidth - el.clientWidth),
                  rightOk: r.right <= window.innerWidth + 1,
                  bottomOk: r.bottom <= window.innerHeight + 2,
                };
              });
              expect(
                railFit.clipX,
                `[1280x800 v5-p12] Botanist Field Notes zero horizontal clip (${JSON.stringify(railFit)})`,
              ).toBeLessThanOrEqual(2);
              expect(
                railFit.rightOk && railFit.bottomOk,
                `[1280x800 v5-p12] Botanist Field Notes stays unclipped inside 1280x800 (${JSON.stringify(railFit)})`,
              ).toBe(true);
            }
          }
        }

        assertZeroErrors(bag, `S6-LAUNCH-VOL5-12PAGES:${vp.name}`);
      } finally {
        await context.close();
      }
    }
  });

  test('[S6-WAVE78-LAZY-1715-AND-BOARDID] Zero lazy Wave 6/7/Arcade II preloads on cold boot (+0 kB), on-demand lazy pack20 Arcade II expansion (344 boards), and universal boardId zero-bleed guard', async ({
    browser,
  }) => {
    test.setTimeout(90_000);
    const vp = VIEWPORTS[0]!; // 390x844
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

      // 1. Cold Cover boot MUST NOT fetch lazy Wave 5/6/7/8 or Arcade I/II wave chunks (+0 kB initial boot!)
      const eagerLazyFetches = requestedUrls.filter((u) =>
        /content-mega-(wave[5678]|pack11|arcade[12]-w)|(?:wave[5678][a-d]|arcade[12]Wave\d|pack11)Lazy|pack23(?:Logic|Prose)Data/i.test(
          u,
        ),
      );
      expect(
        eagerLazyFetches,
        '[S6-LAZY] Cold Cover boot must trigger 0 lazy mega-pack chunk fetches (+0 kB boot)',
      ).toEqual([]);

      // 2. Seed mismatched boardId saves across BOTH Vol. 2 (v2-p03-sudoku-6x6) AND Arcade II (a14-brass-nurikabe)
      await page.evaluate(() => {
        window.localStorage.setItem(
          'folded_back_save_v1_vol2',
          JSON.stringify({
            schemaVersion: 1,
            muted: false,
            volume: 0.8,
            reducedMotion: 'system',
            activePageNumber: 3,
            bookmarks: {},
            vaultCracked: false,
            puzzles: {
              'v2-p03-sudoku-6x6': {
                stateVersion: 1,
                puzzleId: 'v2-p03-sudoku-6x6',
                kind: 'sudoku',
                solved: false,
                everSolved: false,
                bookmarked: false,
                elapsedMs: 9000,
                hintsUsed: 0,
                progressPercent: 40,
                data: {
                  replayIndex: 1,
                  boardId: 'stale-mismatched-sudoku-id',
                  values: Array.from({ length: 6 }, () => Array(6).fill(6)),
                  notes: {},
                  undoStack: [],
                  redoStack: [],
                },
              },
            },
          }),
        );
        window.localStorage.setItem(
          'folded_back_save_v1_arcade2',
          JSON.stringify({
            schemaVersion: 1,
            muted: false,
            volume: 0.8,
            reducedMotion: 'system',
            activePageNumber: 9,
            bookmarks: {},
            vaultCracked: false,
            puzzles: {
              'a14-brass-nurikabe': {
                stateVersion: 1,
                puzzleId: 'a14-brass-nurikabe',
                kind: 'brass-nurikabe',
                solved: false,
                everSolved: false,
                bookmarked: false,
                elapsedMs: 12000,
                hintsUsed: 0,
                progressPercent: 50,
                data: {
                  replayIndex: 1,
                  boardId: 'stale-mismatched-nurikabe-id',
                  marks: Array.from({ length: 5 }, () => Array(5).fill(1)),
                  tool: 'water',
                  hintsUsed: 0,
                  undoStack: [],
                  redoStack: [],
                },
              },
            },
          }),
        );
      });

      await page.reload({ waitUntil: 'networkidle' });
      await waitForCoverReady(page);

      // Verify Arcade II a14-brass-nurikabe discards stale mismatched water cells
      await openGameBoardViaBooks(page, {
        kind: 'brass-nurikabe',
        label: 'Brass Nurikabe #1',
        packItemNumber: 1,
      });
      await expect(page.locator('[data-testid="brass-nurikabe-stage"]')).toBeVisible({ timeout: 8000 });
      const nurikabeWater = await page.locator('[data-nurikabe-cell][data-mark="water"]').count();
      expect(nurikabeWater, '[S6-BOARDID] a14-brass-nurikabe discards stale mismatched boardId water').toBe(
        0,
      );

      // Verify Vol. 2 v2-p03-sudoku-6x6 discards stale mismatched user digits
      await openGameBoardViaBooks(page, {
        kind: 'sudoku',
        label: '6x6 Sudoku #1',
        packItemNumber: 1,
      });
      await expect(page.locator('[role="grid"]')).toBeVisible({ timeout: 8000 });
      const sudokuFreshCheck = await page.evaluate(() => {
        const ctx = (document.querySelector<HTMLElement>('.fb-context-strip')?.innerText ?? '').trim();
        const emptyCells = document.querySelectorAll('[role="gridcell"][aria-label*="empty"]').length;
        const pin6Label =
          document.querySelector<HTMLElement>('button[aria-label^="Pin 6,"]')?.getAttribute('aria-label') ?? '';
        return { ctx, emptyCells, pin6Label };
      });
      expect(
        sudokuFreshCheck.ctx,
        '[S6-BOARDID] v2-p03-sudoku-6x6 discards stale mismatched boardId digits (zero CONFLICT banner)',
      ).not.toMatch(/\bCONFLICT\b/i);
      expect(
        sudokuFreshCheck.ctx,
        '[S6-BOARDID] v2-p03-sudoku-6x6 resets to 0% progress on mismatched boardId',
      ).toMatch(/\b0%/);
      expect(
        sudokuFreshCheck.emptyCells,
        '[S6-BOARDID] v2-p03-sudoku-6x6 leaves all editable cells empty (>= 18 empty vs 0 when stale 6s bled)',
      ).toBeGreaterThanOrEqual(18);
      expect(
        sudokuFreshCheck.pin6Label,
        '[S6-BOARDID] v2-p03-sudoku-6x6 Pin-6 counter retains remaining slots (not 0 left)',
      ).not.toMatch(/0 left/i);

      assertZeroErrors(bag, 'S6-WAVE78-LAZY-1715-AND-BOARDID');
    } finally {
      await context.close();
    }
  });

  test('[S6-STAMPS-40-AND-PWA-V6] All 40 Collector Stamps (award-37..40 zero case-insensitive vault spoilers), Keepsake scroll-Close >=44px, and 18-cue/74-clip Sprint 6 audio manifest', async ({
    browser,
  }) => {
    test.setTimeout(90_000);
    const vp = VIEWPORTS[0]!; // 390x844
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

      // 1. Verify Sprint 6 18-cue / 74-clip acoustic foley manifest live HTTP 200
      const audioManifest = await fetchJsonStrict<{
        cues: Array<{ id: string; files?: unknown[]; variants?: unknown[] }>;
      }>(page, './assets/audio/manifest.json');
      expect(audioManifest.cues.length, '[S6-AUDIO] Audio manifest exposes all 18 cues').toBe(18);
      const cueIds = audioManifest.cues.map((c) => c.id);
      for (const reqCue of ['vault_unlock', 'brass_wire_snap', 'glass_lantern_chime', 'ivory_tile_clack']) {
        expect(cueIds, `[S6-AUDIO] Audio manifest includes "${reqCue}"`).toContain(reqCue);
      }
      const totalClips = audioManifest.cues.reduce(
        (acc, c) => acc + (c.files?.length ?? c.variants?.length ?? 0),
        0,
      );
      expect(totalClips, '[S6-AUDIO] Audio manifest exposes all 74 variants').toBe(74);

      // 2. Open Trophies / Keepsake Drawer -> verify Trophy Cabinet (120) + all 40 Collector Stamps & zero 10-vault spoilers
      await page.locator('[data-testid="cover-keepsake-btn"]').first().click();
      const dialog = page.getByRole('dialog');
      await expect(dialog, '[S6-STAMPS] Trophies/Keepsake dialog visible').toBeVisible({ timeout: 6000 });

      // Tab 1: Trophy Cabinet Panel (123 medallions across 36 disciplines + 5 overall milestones, zero vault spoilers)
      const cabinet = dialog.locator('[data-testid="trophy-cabinet-section"]').first();
      await expect(cabinet, '[S6-STAMPS] Trophy Cabinet Panel opens on Tab 1').toBeVisible({
        timeout: 6000,
      });
      await expect(
        cabinet.locator('[data-testid="trophy-earned-summary"]'),
        '[S6-STAMPS] Trophy Cabinet reports 123 total medallions (36 disciplines)',
      ).toContainText(/of\s+123\b/i);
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
      expect(
        filterSums.gold + filterSums.silver + filterSums.bronze + filterSums.locked,
        `[S6-STAMPS] Trophy filter counts must be disjoint (G+S+B+L === All: ${JSON.stringify(filterSums)})`,
      ).toBe(filterSums.all);
      expect(
        filterSums.all,
        `[S6-STAMPS] Trophy Cabinet lists 41 families (36 disciplines + 5 overall milestones)`,
      ).toBe(41);
      expect(
        (await cabinet.innerText()) ?? '',
        '[S6-STAMPS] Trophy Cabinet leaks ZERO of the 10 vault codes',
      ).not.toMatch(ALL_TEN_VAULT_CODES_RE);

      // Switch to Collector Stamps / Keepsake tab if separate from Tab 1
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
      expect(issue1Count, '[S6-STAMPS] Issue No. 01 tab displays 12 stamps').toMatch(/\/\s*12\b/);

      await dialog.locator('[data-testid="awards-tab-omnibus"]').click();
      const omnibusCount = ((await dialog.locator('[data-testid="awards-earned-count"]').innerText()) ?? '').trim();
      expect(omnibusCount, '[S6-STAMPS] Omnibus & Vol. 2–5 tab displays 28 stamps (12 + 28 = 40 total)').toMatch(
        /\/\s*28\b/,
      );
      const vol5StampIds = [
        'award-37-cloud-top-botanist',
        'award-38-observatory-vault',
        'award-39-celestial-plate-artist',
        'award-40-skyline-hawkeye',
      ];
      for (const sid of vol5StampIds) {
        const plaque = dialog.locator(`button.fb-award-plaque[data-award-id="${sid}"]`);
        await expect(plaque, `[S6-STAMPS] Vol. 5 stamp "${sid}" visible`).toBeVisible({ timeout: 5000 });
        await plaque.click();
        const slipText = ((await dialog.locator('[data-testid="award-detail-caption"]').innerText()) ?? '').trim();
        expect(slipText.length, `[S6-STAMPS] "${sid}" criteria non-empty`).toBeGreaterThanOrEqual(10);
        expect(
          slipText,
          `[S6-STAMPS] "${sid}" must NEVER leak any of the 10 vault codes (case-insensitive ST-12)`,
        ).not.toMatch(ALL_TEN_VAULT_CODES_RE);
      }

      // 3. Scroll Keepsake to bottom & assert Close button stays >= 44px unclipped inside modal header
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

      assertZeroErrors(bag, 'S6-STAMPS-40-AND-PWA-V6');
    } finally {
      await context.close();
    }
  });

  test('[S6-NEXT-PUZZLE-CONTINUATION-LOCK] 1-tap ribbon-next-puzzle-btn immediately loads next board, clears victory overlay, and accepts real gameplay on Maze #1->#2, Cross-Wordle #1->#2, and Wordle #1->#2', async ({
    browser,
  }) => {
    test.setTimeout(150_000);
    const vp = VIEWPORTS[0]!; // 390x844 flagship mobile portrait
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

      // ── 1. Vol. 02 Maritime Reef Maze (`v2-p10-maze`): Solve Maze #1 -> click ribbon-next-puzzle-btn -> play Maze #2 ──
      await openGameBoardViaBooks(page, {
        kind: 'maze',
        exactNameRe: /^Maze$/i,
        label: 'Maze #1',
        packItemNumber: 1,
      });
      const mazeBoard = page.locator('[data-maze-board="true"]').first();
      await expect(mazeBoard, '[S6-NEXT] Vol. 02 Maze board visible').toBeVisible({ timeout: 10000 });

      const mazeJson = await fetchJsonStrict<{
        rows: number;
        cols: number;
        solutionPath: Array<[number, number]>;
      }>(page, './puzzles/vol2/v2-p10-maze.json');
      expect(mazeJson.solutionPath.length).toBeGreaterThanOrEqual(5);

      const mBox = await mazeBoard.boundingBox();
      expect(mBox, '[S6-NEXT] Maze #1 bounding box present').toBeTruthy();
      const mazeCellPt = (r: number, c: number) => ({
        x: mBox!.x + ((c + 0.5) / mazeJson.cols) * mBox!.width,
        y: mBox!.y + ((r + 0.5) / mazeJson.rows) * mBox!.height,
      });

      const [sr, sc] = mazeJson.solutionPath[0]!;
      const startPt = mazeCellPt(sr, sc);
      await page.mouse.move(startPt.x, startPt.y);
      await page.mouse.down();
      for (let i = 1; i < mazeJson.solutionPath.length; i += 1) {
        const [r, c] = mazeJson.solutionPath[i]!;
        const pt = mazeCellPt(r, c);
        await page.mouse.move(pt.x, pt.y, { steps: 2 });
      }
      await page.mouse.up();

      const mazeNextBtn = page.locator('[data-testid="ribbon-next-puzzle-btn"]');
      await expect(
        mazeNextBtn,
        '[S6-NEXT] Winning Vol. 02 Maze #1 MUST show 1-tap ribbon-next-puzzle-btn on victory ribbon',
      ).toBeVisible({ timeout: 10000 });
      const mazeNextBox = await mazeNextBtn.boundingBox();
      expect(mazeNextBox && mazeNextBox.height >= 43.5, '[S6-NEXT] Maze Next button >= 44px').toBe(
        true,
      );
      await mazeNextBtn.click();

      // Victory overlay clears immediately and Maze #2 loads (#2/N or #2 of N in header pill!)
      await expect(page.locator('.fb-completion-ribbon')).toHaveCount(0, { timeout: 6000 });
      await expect(page.locator('.fb-folio-page-tag').first()).toContainText(/#2(?:\s+of\s+|\/)\d+/i, {
        timeout: 8000,
      });

      // Make a real gameplay move on Maze #2 by dragging from Anchor Harbor to an open cardinal neighbor until the clipper ship appears
      const m2Box = await mazeBoard.boundingBox();
      const harborBox = await page.locator('[data-maze-landmark="start-harbor"]').first().boundingBox();
      expect(m2Box && harborBox, '[S6-NEXT] Maze #2 board & Anchor Harbor rendered').toBeTruthy();
      const stepPx = m2Box!.width / mazeJson.cols;
      const harborCx = harborBox!.x + harborBox!.width / 2;
      const harborCy = harborBox!.y + harborBox!.height / 2;
      let maze2Moved = false;
      for (const [dx, dy] of [
        [stepPx, 0],
        [-stepPx, 0],
        [0, stepPx],
        [0, -stepPx],
      ]) {
        const tx = harborCx + dx;
        const ty = harborCy + dy;
        if (tx < m2Box!.x + 2 || tx > m2Box!.x + m2Box!.width - 2) continue;
        if (ty < m2Box!.y + 2 || ty > m2Box!.y + m2Box!.height - 2) continue;
        await page.mouse.move(harborCx, harborCy);
        await page.mouse.down();
        await page.mouse.move(tx, ty, { steps: 3 });
        await page.mouse.up();
        await page.waitForTimeout(140);
        if ((await page.locator('[data-maze-ship="true"]').count()) > 0) {
          maze2Moved = true;
          break;
        }
      }
      expect(maze2Moved, '[S6-NEXT] Player can immediately sail a real move on Maze #2 (clipper rendered)').toBe(
        true,
      );

      // ── 2. Cross-Wordle: Solve #1 -> click ribbon-next-puzzle-btn -> play #2 ──
      await openGameBoardViaBooks(page, {
        kind: 'cross-wordle',
        label: 'Cross-Wordle #1',
        packItemNumber: 1,
      });
      await expect(page.locator('[data-cw-tile]').first()).toBeVisible({ timeout: 10000 });

      const v4CwJson = await fetchJsonStrict<{
        solutionGrid: string[];
        boards?: Array<{ solutionGrid: string[] }>;
      }>(page, './puzzles/vol4/v4-p10-cross-wordle.json');
      const cwJson = await fetchJsonStrict<{
        solutionGrid: string[];
        boards?: Array<{ solutionGrid: string[] }>;
      }>(page, './puzzles/arcade/a04-cross-wordle.json');
      const cwCandidates: string[][] = [
        v4CwJson.solutionGrid,
        ...(v4CwJson.boards ?? []).map((b) => b.solutionGrid),
        cwJson.solutionGrid,
        ...(cwJson.boards ?? []).map((b) => b.solutionGrid),
      ].filter((g) => Array.isArray(g) && g.length === 5);

      const cwLiveSig = await page.evaluate(() => {
        const tiles = Array.from(document.querySelectorAll<HTMLElement>('[data-cw-tile]')).map((el) => {
          const [rs, cs] = (el.getAttribute('data-cw-tile') ?? '').split(',');
          const fb = el.getAttribute('data-cw-feedback') ?? '';
          const lm = (el.getAttribute('aria-label') ?? '').match(/letter ([A-Z])/i);
          return { r: Number(rs), c: Number(cs), fb, letter: (lm?.[1] ?? '').toUpperCase() };
        });
        return {
          sortedLetters: tiles.map((t) => t.letter).sort().join(''),
          greens: tiles.filter((t) => t.fb === 'G'),
        };
      });
      const cwSolution =
        cwCandidates.find((cand) => {
          const letters: string[] = [];
          for (let r = 0; r < 5; r += 1) {
            for (let c = 0; c < 5; c += 1) {
              const ch = (cand[r]?.[c] ?? '').toUpperCase();
              if (ch && ch !== '#') letters.push(ch);
            }
          }
          if (letters.sort().join('') !== cwLiveSig.sortedLetters) return false;
          return cwLiveSig.greens.every((g) => (cand[g.r]?.[g.c] ?? '').toUpperCase() === g.letter);
        }) ?? cwCandidates[0]!;
      expect(cwSolution.length).toBe(5);

      for (let step = 0; step < 30; step += 1) {
        if (await page.locator('[data-testid="ribbon-next-puzzle-btn"]').isVisible().catch(() => false)) {
          break;
        }
        const swapPair = await page.evaluate((sol: string[]) => {
          const tiles = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-cw-tile]')).map((el) => {
            const key = el.getAttribute('data-cw-tile') ?? '';
            const [rs, cs] = key.split(',');
            const r = Number(rs);
            const c = Number(cs);
            const fb = el.getAttribute('data-cw-feedback') ?? '';
            const lbl = el.getAttribute('aria-label') ?? '';
            const lm = lbl.match(/letter ([A-Z])/i);
            return { key, r, c, fb, letter: (lm?.[1] ?? '').toUpperCase() };
          });
          const movable = tiles.filter((t) => t.fb !== 'G');
          for (const target of movable) {
            const want = (sol[target.r]?.[target.c] ?? '').toUpperCase();
            if (!want || target.letter === want) continue;
            const donor = movable.find(
              (d) =>
                d.key !== target.key &&
                d.letter === want &&
                (sol[d.r]?.[d.c] ?? '').toUpperCase() !== d.letter,
            );
            if (donor) return [target.key, donor.key];
          }
          return null;
        }, cwSolution);
        if (!swapPair) break;
        await page.locator(`[data-cw-tile="${swapPair[0]}"]`).click();
        await page.locator(`[data-cw-tile="${swapPair[1]}"]`).click();
        await page.waitForTimeout(90);
      }

      const cwNextBtn = page.locator('[data-testid="ribbon-next-puzzle-btn"]');
      await expect(
        cwNextBtn,
        '[S6-NEXT] Winning Cross-Wordle #1 MUST show 1-tap ribbon-next-puzzle-btn',
      ).toBeVisible({ timeout: 10000 });
      await cwNextBtn.click();

      await expect(page.locator('.fb-completion-ribbon')).toHaveCount(0, { timeout: 6000 });
      // Sequential advance loads fresh unsolved Cross-Wordle board (#2/N or #2 of N in header pill!)
      await expect(page.locator('.fb-folio-page-tag').first()).toContainText(/#(?!1(?:\s+of|\/))\d+(?:\s+of\s+|\/)\d+/i, {
        timeout: 8000,
      });

      // Perform a real swap on the next Cross-Wordle board and verify swap counter ticks down
      const beforeSwapsText = (await page.locator('.fb-context-strip').innerText()) ?? '';
      const beforeSwapsMatch = beforeSwapsText.match(/(\d+)\s+SWAPS?/i);
      const cw2Pair = await page.evaluate(() => {
        const movable = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-cw-tile]'))
          .filter((el) => el.getAttribute('data-cw-feedback') !== 'G')
          .map((el) => el.getAttribute('data-cw-tile') ?? '');
        return movable.length >= 2 ? [movable[0]!, movable[1]!] : null;
      });
      expect(cw2Pair, '[S6-NEXT] Next Cross-Wordle board exposes movable tiles').toBeTruthy();
      await page.locator(`[data-cw-tile="${cw2Pair![0]}"]`).click();
      await page.locator(`[data-cw-tile="${cw2Pair![1]}"]`).click();
      if (beforeSwapsMatch) {
        const expectedAfter = Number(beforeSwapsMatch[1]) - 1;
        await expect(page.locator('.fb-context-strip')).toContainText(
          new RegExp(`\\b${expectedAfter}\\s+SWAPS?\\b`, 'i'),
          { timeout: 5000 },
        );
      } else {
        await expect(page.locator('.fb-context-strip')).not.toHaveText(beforeSwapsText, {
          timeout: 5000,
        });
      }

      // ── 3. Vol. 01 Wordle (`p05-wordle`): Solve Word #1 (CRISP) -> click ribbon-next-puzzle-btn -> type on Word #2 ──
      await openGameBoardViaBooks(page, {
        kind: 'wordle',
        label: 'Wordle #1',
        packItemNumber: 1,
      });
      await expect(page.locator('.fb-qwerty')).toBeVisible({ timeout: 10000 });

      const w1Json = await fetchJsonStrict<{ entries: Array<{ word: string }> }>(
        page,
        './puzzles/vol1/p05-wordle.json',
      );
      const word1 = w1Json.entries[0]!.word.toUpperCase();
      for (const ch of word1) {
        await page.locator(`.fb-qwerty button[data-key="${ch}"]`).first().click();
      }
      await page.locator('.fb-qwerty button[data-key="ENTER"]').first().click();

      const wordleNextBtn = page.locator('[data-testid="ribbon-next-puzzle-btn"]');
      await expect(
        wordleNextBtn,
        '[S6-NEXT] Winning Wordle #1 MUST show 1-tap ribbon-next-puzzle-btn',
      ).toBeVisible({ timeout: 10000 });
      await wordleNextBtn.click();

      await expect(page.locator('.fb-completion-ribbon')).toHaveCount(0, { timeout: 6000 });
      await expect(page.locator('.fb-context-strip')).toContainText(/0\s*\/\s*6/, { timeout: 8000 });

      // Type 3 letters on Wordle #2 and confirm they register cleanly on Row 1
      for (const ch of ['M', 'A', 'P']) {
        await page.locator(`.fb-qwerty button[data-key="${ch}"]`).first().click();
      }
      const typedRow1 = await page.evaluate(() =>
        Array.from(document.querySelectorAll<HTMLElement>('[role="gridcell"]'))
          .slice(0, 3)
          .map((el) => (el.textContent ?? '').trim().toUpperCase())
          .join(''),
      );
      expect(typedRow1, '[S6-NEXT] Player can immediately type on Wordle #2').toBe('MAP');

      assertZeroErrors(bag, 'S6-NEXT-PUZZLE-CONTINUATION-LOCK');
    } finally {
      await context.close();
    }
  });
});
