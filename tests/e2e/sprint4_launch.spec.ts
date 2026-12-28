import { expect, test, type Page } from '@playwright/test';

/**
 * Sprint 4 Unmocked Launch Certification E2E Suite (`[S4-VOL3-ARCADE2-LIVE]`).
 *
 * ZERO `page.route` mocking anywhere in this file:
 * - Proves the live 5-volume anthology (`vol1`, `vol2`, `vol3`, `arcade`, `arcade2`)
 *   boots cold from `public/puzzles/library.json` with zero 4xx/5xx, console, or page errors.
 * - Verifies all 12 pages of Issue No. 03 (*The Brass Gramophone Conservatory*) across all
 *   4 priority viewports (`390x844`, `360x660`, `844x390`, `1280x800`), including deep
 *   content/layout assertions on Murdle (`v3-p07`), Dragonfly (`v3-p03`), Jazz Maestra Hangman
 *   (`v3-p08`), Rebus (`v3-p09`), and Apothecary Spot-the-Difference (`v3-p11`).
 * - Verifies all 9 locked classics of Brass Arcade Vol. 2 (`a06..a14`) unmocked across all
 *   4 priority viewports with genuine interactive moves and bespoke engraved `?` Field Guides.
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

interface Arcade2GameCheck {
  puzzleId: string;
  kind: string;
  shortTitle: string;
  rootSelector: string;
  interactSelector: string;
  needsLogicDigit?: number;
}

const ARCADE2_NINE_GAMES: Arcade2GameCheck[] = [
  {
    puzzleId: 'a06-brass-filigree',
    kind: 'brass-filigree',
    shortTitle: 'Brass Filigree',
    rootSelector: '[data-puzzle-view="brass-filigree"]',
    interactSelector: '[data-filigree-edge]',
  },
  {
    puzzleId: 'a07-golden-thread',
    kind: 'golden-thread',
    shortTitle: 'Golden Thread',
    rootSelector: '[data-puzzle-view="golden-thread"]',
    interactSelector: '[data-thread-tile]',
  },
  {
    puzzleId: 'a08-brass-kakuro',
    kind: 'brass-kakuro',
    shortTitle: 'Brass Kakuro',
    rootSelector: '[data-puzzle-view="brass-kakuro"]',
    interactSelector: '[data-kakuro-cell][data-cell-kind="open"]',
    needsLogicDigit: 4,
  },
  {
    puzzleId: 'a09-lantern-tents',
    kind: 'lantern-tents',
    shortTitle: 'Lantern Tents',
    rootSelector: '[data-puzzle-view="lantern-tents"]',
    interactSelector: '[data-tent-cell][data-cell-kind="meadow"]',
  },
  {
    puzzleId: 'a10-clockwork-skyscrapers',
    kind: 'clockwork-skyscrapers',
    shortTitle: 'Skyscrapers',
    rootSelector: '[data-puzzle-view="clockwork-skyscrapers"]',
    interactSelector: '[data-sky-cell]',
    needsLogicDigit: 2,
  },
  {
    puzzleId: 'a11-starlight-battle',
    kind: 'starlight-battle',
    shortTitle: 'Starlight Battle',
    rootSelector: '[data-puzzle-view="starlight-battle"]',
    interactSelector: '[data-star-cell]',
  },
  {
    puzzleId: 'a12-clockwork-tectonic',
    kind: 'clockwork-tectonic',
    shortTitle: 'Tectonic',
    rootSelector: '[data-puzzle-view="clockwork-tectonic"]',
    interactSelector: '[data-tectonic-cell][data-given="false"]',
    needsLogicDigit: 1,
  },
  {
    puzzleId: 'a13-brass-hitori',
    kind: 'brass-hitori',
    shortTitle: 'Brass Hitori',
    rootSelector: '[data-puzzle-view="brass-hitori"]',
    interactSelector: '[data-hitori-cell]',
  },
  {
    puzzleId: 'a14-brass-nurikabe',
    kind: 'brass-nurikabe',
    shortTitle: 'Brass Nurikabe',
    rootSelector: '[data-testid="brass-nurikabe-stage"]',
    interactSelector: '[data-nurikabe-cell][data-mark="open"]',
  },
];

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

async function assertImageAssetLive(page: Page, assetUrl: string, label: string): Promise<void> {
  expect(assetUrl, `[${label}] assetUrl must be non-empty`).toBeTruthy();
  const res = await page.request.get(assetUrl);
  expect(res.ok(), `[${label}] GET ${assetUrl} must return HTTP 200 (got ${res.status()})`).toBe(true);
  const ct = res.headers()['content-type'] ?? '';
  expect(ct, `[${label}] ${assetUrl} must be image/* (got "${ct}")`).toMatch(/^image\//i);
  const body = await res.body();
  expect(body.byteLength, `[${label}] ${assetUrl} byteLength must be > 512`).toBeGreaterThan(512);
}

async function waitForCoverReady(page: Page): Promise<void> {
  await expect(page.locator('.fb-cover')).toBeVisible({ timeout: 15000 });
  await expect(page.locator('.fb-cover-open-blade')).toBeVisible({ timeout: 15000 });
}

async function selectVolumeFromCover(page: Page, volumeId: string): Promise<void> {
  const tab = page.locator(`.fb-cover-volume-switcher [data-volume-id="${volumeId}"]`);
  await expect(tab, `Cover volume switcher tab "${volumeId}" must be visible`).toBeVisible({
    timeout: 10000,
  });
  await tab.scrollIntoViewIfNeeded();
  if ((await tab.getAttribute('data-active')) !== 'true') {
    await tab.click();
    await expect(tab).toHaveAttribute('data-active', 'true', { timeout: 10000 });
  }
}

async function openTocFromAnywhere(page: Page): Promise<void> {
  const toc = page.locator('.fb-toc');
  if (await toc.isVisible().catch(() => false)) {
    return;
  }
  const coverBtn = page.locator('.fb-cover button', { hasText: 'Contents' }).first();
  if (await coverBtn.isVisible().catch(() => false)) {
    await coverBtn.click();
    await expect(toc).toBeVisible({ timeout: 10000 });
    return;
  }
  const headerTocBtn = page.locator('button[aria-label*="Table of Contents"]:visible').first();
  await expect(headerTocBtn).toBeVisible({ timeout: 10000 });
  await headerTocBtn.click();
  await expect(toc).toBeVisible({ timeout: 10000 });
}

async function openPageByPuzzleIdOrTitle(
  page: Page,
  puzzleId: string,
  shortTitleFallback: string,
): Promise<void> {
  await openTocFromAnywhere(page);
  const allTab = page.locator('.fb-toc button', { hasText: /^All$/i }).first();
  if (await allTab.isVisible().catch(() => false)) {
    await allTab.click();
  }
  let card = page.locator(`.fb-toc [data-puzzle-id="${puzzleId}"]`).first();
  if ((await card.count()) === 0) {
    card = page.locator('.fb-toc button.fb-hub-card', { hasText: shortTitleFallback }).first();
  }
  if ((await card.count()) === 0) {
    card = page.locator('.fb-toc button, .fb-toc li button', { hasText: shortTitleFallback }).first();
  }
  await expect(card, `TOC card for ${puzzleId} (${shortTitleFallback}) must exist`).toBeVisible({
    timeout: 10000,
  });
  await card.scrollIntoViewIfNeeded();
  await card.click();
  await expect(page.locator('.fb-page-frame').first()).toBeVisible({ timeout: 10000 });
  await expect(page.locator('.fb-loading-card')).toHaveCount(0, { timeout: 10000 });
  await expect(page.locator('.fb-page-frame[data-flip], .fb-page-sheet[data-flip]')).toHaveCount(0, {
    timeout: 5000,
  });
}

async function assertLaunchPageInvariants(
  page: Page,
  vp: ViewportProfile,
  label: string,
): Promise<void> {
  // Never render unregistered fallback notice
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

    // Detect any visible <canvas> inside the puzzle stage that collapsed to 0px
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

    // Verify primary stage host has real non-collapsed geometry
    const stageHost = document.querySelector('.fb-stage-canvas-host') ?? document.querySelector('.fb-page-frame');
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

  expect(
    metrics.docOverflowX,
    `[${vp.name}][${label}] document horizontal overflow (${metrics.docOverflowX}px)`,
  ).toBeLessThanOrEqual(2);
  expect(
    metrics.bodyOverflowX,
    `[${vp.name}][${label}] body horizontal overflow (${metrics.bodyOverflowX}px)`,
  ).toBeLessThanOrEqual(2);
  expect(
    metrics.badInputs,
    `[${vp.name}][${label}] native OS keyboard <input>/<textarea> banned during play`,
  ).toEqual([]);
  expect(
    metrics.emptySrcImgs,
    `[${vp.name}][${label}] zero empty <img src=""> tags allowed`,
  ).toEqual([]);
  expect(
    metrics.brokenImgs,
    `[${vp.name}][${label}] all visible <img> plates must load cleanly`,
  ).toEqual([]);
  expect(
    metrics.collapsedCanvases,
    `[${vp.name}][${label}] zero collapsed <canvas> elements allowed`,
  ).toEqual([]);
  expect(
    metrics.stageW,
    `[${vp.name}][${label}] stage width must be > 200px`,
  ).toBeGreaterThan(200);
  expect(
    metrics.stageH,
    `[${vp.name}][${label}] stage height must be > 140px`,
  ).toBeGreaterThan(140);
}

test.describe('Sprint 4 Unmocked Launch Certification [S4-VOL3-ARCADE2-LIVE]', () => {
  test('[S4-LAUNCH-5VOL-COLD] Live 5-volume anthology boots cold with zero 4xx/5xx and every cover, paper-grain, Vol 3 thumb (12/12), and Arcade 2 thumb (9/9) verified', async ({
    browser,
  }) => {
    test.setTimeout(120_000);
    const vp = VIEWPORTS[0]!; // 390x844 Flagship Mobile Portrait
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

      // 1. Live library.json MUST publish all 5 volumes (zero route mocks!)
      const library = await fetchJsonStrict<{
        schemaVersion: number;
        defaultVolumeId: string;
        volumes: LibraryVolumeEntry[];
      }>(page, './puzzles/library.json');

      const publishedVols = library.volumes.filter((v) => v.published === true);
      const publishedIds = publishedVols.map((v) => v.volumeId);
      for (const reqId of ['vol1', 'vol2', 'vol3', 'arcade', 'arcade2']) {
        expect(
          publishedIds,
          `Live public/puzzles/library.json must publish "${reqId}" (found: ${publishedIds.join(', ')})`,
        ).toContain(reqId);
      }

      // 2. Verify paper-grain absolute URL hydration & HTTP 200 (zero /assets/assets/)
      await expect
        .poll(
          async () =>
            page.evaluate(() =>
              document.documentElement.style.getPropertyValue('--paper-grain-url').trim(),
            ),
          { timeout: 8000, message: '--paper-grain-url must resolve via resolveAssetUrl' },
        )
        .toMatch(/^url\(["']https?:\/\/.+\/assets\/textures\/paper-grain\.(webp|png)["']\)$/);
      const livePaperGrainUrl = await page.evaluate(() => {
        const raw = document.documentElement.style.getPropertyValue('--paper-grain-url').trim();
        const m = raw.match(/url\(["']?([^"')]+)["']?\)/i);
        return m?.[1] ?? '';
      });
      await assertImageAssetLive(page, livePaperGrainUrl, 'paper-grain texture');

      // 3. Verify cover plates for ALL 5 volumes, specifically locking vol3-cover.webp & arcade2-cover.webp
      const vol3Entry = publishedVols.find((v) => v.volumeId === 'vol3')!;
      const arcade2Entry = publishedVols.find((v) => v.volumeId === 'arcade2')!;
      expect(vol3Entry.coverArtUrl, 'Vol 3 must declare vol3-cover.webp').toContain('vol3-cover.webp');
      expect(arcade2Entry.coverArtUrl, 'Arcade 2 must declare arcade2-cover.webp').toContain(
        'arcade2-cover.webp',
      );
      for (const vol of publishedVols) {
        await assertImageAssetLive(page, vol.coverArtUrl ?? '', `cover:${vol.volumeId}`);
      }

      // 4. Verify Vol. 3 manifest (12/12 thumbs) and Arcade 2 manifest (9/9 thumbs) HTTP 200 image/*
      const vol3Manifest = await fetchJsonStrict<VolumeManifestJson>(page, vol3Entry.manifestUrl);
      expect(vol3Manifest.pages.length, 'Vol 3 manifest must have 12 pages').toBe(12);
      for (const p of vol3Manifest.pages) {
        await assertImageAssetLive(page, p.thumbnailUrl ?? '', `vol3-thumb:${p.puzzleId}`);
      }

      const arcade2Manifest = await fetchJsonStrict<VolumeManifestJson>(
        page,
        arcade2Entry.manifestUrl,
      );
      expect(arcade2Manifest.pages.length, 'Arcade 2 manifest must have 9 pages').toBe(9);
      for (const p of arcade2Manifest.pages) {
        await assertImageAssetLive(page, p.thumbnailUrl ?? '', `arcade2-thumb:${p.puzzleId}`);
      }

      // 5. Switch live Cover -> Vol. 3 -> TOC and verify rendered hero cover + all 12 thumbs load
      await selectVolumeFromCover(page, 'vol3');
      const vol3HeroLoaded = await page.evaluate(() => {
        const imgs = Array.from(document.querySelectorAll<HTMLImageElement>('.fb-cover img'));
        return imgs.some(
          (img) =>
            img.src.includes('vol3-cover.webp') && img.complete && img.naturalWidth >= 800,
        );
      });
      expect(vol3HeroLoaded, 'Vol 3 hero cover plate vol3-cover.webp must render cleanly').toBe(true);

      await openTocFromAnywhere(page);
      const vol3AllTab = page.locator('.fb-toc button', { hasText: /^All$/i }).first();
      if (await vol3AllTab.isVisible().catch(() => false)) {
        await vol3AllTab.click();
      }
      const vol3Cards = page.locator('.fb-toc button.fb-hub-card');
      expect(
        await vol3Cards.count(),
        'Vol 3 TOC must display all 12 puzzle cards',
      ).toBe(12);
      for (let i = 0; i < 12; i += 1) {
        await vol3Cards.nth(i).scrollIntoViewIfNeeded();
      }
      await page.waitForTimeout(250);
      const vol3TocBroken = await page.evaluate(() =>
        Array.from(document.querySelectorAll<HTMLImageElement>('.fb-toc button.fb-hub-card img'))
          .filter((img) => {
            const s = window.getComputedStyle(img);
            return s.display !== 'none' && s.visibility !== 'hidden' && (!img.complete || img.naturalWidth === 0);
          })
          .map((img) => img.getAttribute('src') ?? '(empty)'),
      );
      expect(vol3TocBroken, 'Vol 3 TOC must have 0 broken thumbnail images').toEqual([]);
      const vol3RenderedThumbs = await page.evaluate(() =>
        Array.from(document.querySelectorAll<HTMLImageElement>('.fb-toc button.fb-hub-card img'))
          .filter((img) => img.complete && img.naturalWidth > 0)
          .map((img) => img.src),
      );
      for (const p of vol3Manifest.pages) {
        const expectedFile = (p.thumbnailUrl ?? '').split('/').pop() ?? '';
        expect(
          vol3RenderedThumbs.some((src) => src.includes(expectedFile)),
          `Vol 3 TOC must visibly load thumbnail ${expectedFile}`,
        ).toBe(true);
      }

      // 6. Switch live to Arcade 2 Cover -> TOC and verify rendered arcade2-cover.webp + all 9 thumbs load
      await page.goto('./', { waitUntil: 'networkidle' });
      await waitForCoverReady(page);
      await selectVolumeFromCover(page, 'arcade2');
      const arcade2HeroLoaded = await page.evaluate(() => {
        const imgs = Array.from(document.querySelectorAll<HTMLImageElement>('.fb-cover img'));
        return imgs.some(
          (img) =>
            img.src.includes('arcade2-cover.webp') && img.complete && img.naturalWidth >= 800,
        );
      });
      expect(arcade2HeroLoaded, 'Arcade 2 hero cover plate arcade2-cover.webp must render cleanly').toBe(
        true,
      );

      await openTocFromAnywhere(page);
      const arcade2AllTab = page.locator('.fb-toc button', { hasText: /^All$/i }).first();
      if (await arcade2AllTab.isVisible().catch(() => false)) {
        await arcade2AllTab.click();
      }
      const arcade2Cards = page.locator('.fb-toc button.fb-hub-card');
      expect(
        await arcade2Cards.count(),
        'Arcade 2 TOC must display all 9 classic cards',
      ).toBe(9);
      for (let i = 0; i < 9; i += 1) {
        await arcade2Cards.nth(i).scrollIntoViewIfNeeded();
      }
      await page.waitForTimeout(250);
      const arcade2TocBroken = await page.evaluate(() =>
        Array.from(document.querySelectorAll<HTMLImageElement>('.fb-toc button.fb-hub-card img'))
          .filter((img) => {
            const s = window.getComputedStyle(img);
            return s.display !== 'none' && s.visibility !== 'hidden' && (!img.complete || img.naturalWidth === 0);
          })
          .map((img) => img.getAttribute('src') ?? '(empty)'),
      );
      expect(arcade2TocBroken, 'Arcade 2 TOC must have 0 broken thumbnail images').toEqual([]);
      const arcade2RenderedThumbs = await page.evaluate(() =>
        Array.from(document.querySelectorAll<HTMLImageElement>('.fb-toc button.fb-hub-card img'))
          .filter((img) => img.complete && img.naturalWidth > 0)
          .map((img) => img.src),
      );
      for (const p of arcade2Manifest.pages) {
        const expectedFile = (p.thumbnailUrl ?? '').split('/').pop() ?? '';
        expect(
          arcade2RenderedThumbs.some((src) => src.includes(expectedFile)),
          `Arcade 2 TOC must visibly load thumbnail ${expectedFile}`,
        ).toBe(true);
      }

      assertZeroErrors(bag, 'S4-LAUNCH-5VOL-COLD');
    } finally {
      await context.close();
    }
  });

  test('[S4-LAUNCH-VOL3-12PAGES] Issue No. 03 (Brass Gramophone Conservatory) all 12 pages pass 4 viewports + deep locks on Dragonfly, Murdle, Hangman, Rebus & Spot Diff', async ({
    browser,
  }) => {
    test.setTimeout(300_000);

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

        const vol3Manifest = await fetchJsonStrict<VolumeManifestJson>(
          page,
          './puzzles/vol3/manifest.json',
        );
        expect(vol3Manifest.pages.length, `[${vp.name}] Vol 3 must contain 12 pages`).toBe(12);

        await selectVolumeFromCover(page, 'vol3');

        for (const p of vol3Manifest.pages) {
          await openPageByPuzzleIdOrTitle(page, p.puzzleId, p.shortTitle);
          await assertLaunchPageInvariants(page, vp, p.puzzleId);

          // ── Deep Lock 1: v3-p03 Glass Dragonfly (36 dots, 47 regions, Dot-to-Dot -> Coloring) ──
          if (p.puzzleId === 'v3-p03-dot-to-dot-dragonfly') {
            if (vp.name === 'portrait_390x844') {
              const dragonflyJson = await fetchJsonStrict<{
                dots: unknown[];
                coloringPlate: { regions: unknown[] };
              }>(page, p.dataUrl);
              expect(dragonflyJson.dots.length, 'Dragonfly must have 36 dots').toBe(36);
              expect(dragonflyJson.coloringPlate.regions.length, 'Dragonfly must have 47 regions').toBe(
                47,
              );
            }
            const dotCanvasBox = await page.locator('.fb-page-frame canvas').first().boundingBox();
            expect(
              dotCanvasBox?.width ?? 0,
              `[${vp.name}] Dragonfly dot-to-dot canvas width > 120px`,
            ).toBeGreaterThan(120);
            expect(
              dotCanvasBox?.height ?? 0,
              `[${vp.name}] Dragonfly dot-to-dot canvas height > 120px`,
            ).toBeGreaterThan(120);

            // Switch to Coloring studio on flagship & verify non-collapsed coloring canvas
            if (vp.name === 'portrait_390x844') {
              const colorNowBtn = page.locator('button', { hasText: /Color Now|Color →/i }).first();
              await expect(colorNowBtn).toBeVisible({ timeout: 6000 });
              await colorNowBtn.click();
              await expect(page.locator('.fb-page-frame canvas').first()).toBeVisible({ timeout: 8000 });
              const colorCanvasBox = await page
                .locator('.fb-page-frame canvas')
                .first()
                .boundingBox();
              expect(
                colorCanvasBox?.width ?? 0,
                `[${vp.name}] Dragonfly coloring canvas width > 120px`,
              ).toBeGreaterThan(120);
              expect(
                colorCanvasBox?.height ?? 0,
                `[${vp.name}] Dragonfly coloring canvas height > 120px`,
              ).toBeGreaterThan(120);
            }
          }

          // ── Deep Lock 2: v3-p07 Murdle (non-empty Finnegan / Duchess Ivy / Barnaby headers & accusation buttons, ZERO undefined) ──
          if (p.puzzleId === 'v3-p07-murdle') {
            const stageText = (await page.locator('.fb-page-frame').first().innerText()) ?? '';
            expect(stageText, `[${vp.name}] v3-p07 Murdle must NEVER render "undefined"`).not.toContain(
              'undefined',
            );
            for (const label of [
              'Finnegan',
              'Duchess Ivy',
              'Barnaby',
              'Needle',
              'Shears',
              'Duster',
              'Gallery',
              'Turntable',
              'Glasshouse',
            ]) {
              expect(
                stageText,
                `[${vp.name}] v3-p07 Murdle grid must display shortLabel "${label}"`,
              ).toContain(label);
            }

            // Open Make Accusation tab and verify all 9 accusation buttons render non-empty shortLabels
            const accuseTab = page
              .locator('button[role="tab"]', { hasText: /Make Accusation/i })
              .first();
            await expect(accuseTab).toBeVisible({ timeout: 6000 });
            await accuseTab.click();
            const accusePanel = page.locator('[data-murdle-accuse-panel="true"]');
            await expect(accusePanel).toBeVisible({ timeout: 6000 });
            const accuseText = (await accusePanel.innerText()) ?? '';
            expect(accuseText, `[${vp.name}] Murdle accuse panel must NEVER contain "undefined"`).not.toContain(
              'undefined',
            );
            for (const label of ['Finnegan', 'Duchess Ivy', 'Barnaby', 'Needle', 'Shears', 'Duster']) {
              expect(
                accuseText,
                `[${vp.name}] Murdle accuse panel must show button "${label}"`,
              ).toContain(label);
            }
          }

          // ── Deep Lock 3: v3-p08 Jazz Maestra Hangman (Stage 0 plate loads cleanly) ──
          if (p.puzzleId === 'v3-p08-hangman') {
            const stageImg = page.locator('[data-bezel="vaudeville-proscenium"] img').first();
            await expect(stageImg, `[${vp.name}] Jazz Maestra Stage 0 img visible`).toBeVisible({
              timeout: 8000,
            });
            const hmMetrics = await stageImg.evaluate((el) => {
              const img = el as HTMLImageElement;
              return {
                src: img.src,
                complete: img.complete,
                naturalWidth: img.naturalWidth,
                naturalHeight: img.naturalHeight,
              };
            });
            expect(hmMetrics.src, `[${vp.name}] Stage 0 must load hangman-maestra-0.webp`).toContain(
              'hangman-maestra-0.webp',
            );
            expect(hmMetrics.complete, `[${vp.name}] Stage 0 img complete`).toBe(true);
            expect(
              hmMetrics.naturalWidth,
              `[${vp.name}] Stage 0 img naturalWidth >= 1000`,
            ).toBeGreaterThanOrEqual(1000);
            await expect(page.locator('[aria-label="Secret phrase"]').first()).toBeVisible({
              timeout: 5000,
            });
          }

          // ── Deep Lock 4: v3-p09 Rebus (Card 2 renders JUST inside TIME, zero yellow color-word) ──
          if (p.puzzleId === 'v3-p09-rebus') {
            const card2Tab = page
              .locator('[role="tablist"][aria-label="Rebus cards"] button[role="tab"]')
              .nth(1);
            await expect(card2Tab, `[${vp.name}] Rebus Card 2 tab visible`).toBeVisible({
              timeout: 6000,
            });
            await card2Tab.click();
            const plate = page.locator('[data-curio-frame="mahogany-brass"]').first();
            await expect(plate).toBeVisible({ timeout: 5000 });
            const plateText = ((await plate.innerText()) ?? '').toUpperCase();
            expect(plateText, `[${vp.name}] Rebus Card 2 must show TIME`).toContain('TIME');
            expect(plateText, `[${vp.name}] Rebus Card 2 must show JUST`).toContain('JUST');
          }

          // ── Deep Lock 5: v3-p11 Apothecary Spot Diff (twin plates loaded, zero drift, 10 diffs) ──
          if (p.puzzleId === 'v3-p11-spot-diff') {
            const plateAImg = page
              .locator('.fb-spot-diff-plate[data-plate="A"] img')
              .first();
            const plateBImg = page
              .locator('.fb-spot-diff-plate[data-plate="B"] img')
              .first();
            await expect(plateAImg, `[${vp.name}] Spot Diff Plate A img visible`).toBeVisible({
              timeout: 8000,
            });
            await expect(plateBImg, `[${vp.name}] Spot Diff Plate B img visible`).toBeVisible({
              timeout: 8000,
            });

            const twinStats = await page.evaluate(() => {
              const imgA = document.querySelector<HTMLImageElement>(
                '.fb-spot-diff-plate[data-plate="A"] img',
              );
              const imgB = document.querySelector<HTMLImageElement>(
                '.fb-spot-diff-plate[data-plate="B"] img',
              );
              if (!imgA || !imgB) return null;
              const rA = imgA.getBoundingClientRect();
              const rB = imgB.getBoundingClientRect();
              return {
                srcA: imgA.src,
                srcB: imgB.src,
                natWA: imgA.naturalWidth,
                natHA: imgA.naturalHeight,
                natWB: imgB.naturalWidth,
                natHB: imgB.naturalHeight,
                wA: rA.width,
                hA: rA.height,
                wB: rB.width,
                hB: rB.height,
              };
            });
            expect(twinStats, `[${vp.name}] Spot Diff twin plate stats available`).not.toBeNull();
            expect(twinStats!.srcA).toContain('vol3-apothecary-a.webp');
            expect(twinStats!.srcB).toContain('vol3-apothecary-b.webp');
            expect(twinStats!.natWA, `[${vp.name}] Plate A naturalWidth`).toBe(1600);
            expect(twinStats!.natHA, `[${vp.name}] Plate A naturalHeight`).toBe(1000);
            expect(twinStats!.natWB, `[${vp.name}] Plate B naturalWidth`).toBe(1600);
            expect(twinStats!.natHB, `[${vp.name}] Plate B naturalHeight`).toBe(1000);
            expect(
              Math.abs(twinStats!.wA - twinStats!.wB),
              `[${vp.name}] Twin plate rendered width drift <= 2px`,
            ).toBeLessThanOrEqual(2);
            expect(
              Math.abs(twinStats!.hA - twinStats!.hB),
              `[${vp.name}] Twin plate rendered height drift <= 2px`,
            ).toBeLessThanOrEqual(2);
            await expect(
              page.locator('[aria-label="0 of 10 differences found"]').first(),
              `[${vp.name}] Spot Diff 10-target counter visible`,
            ).toBeVisible({ timeout: 5000 });
          }
        }

        assertZeroErrors(bag, `S4-LAUNCH-VOL3-12PAGES:${vp.name}`);
      } finally {
        await context.close();
      }
    }
  });

  test('[S4-LAUNCH-ARCADE2-9GAMES] Brass Arcade Vol. 2 all 9 locked classics (a06..a14) boot unmocked, interact, and show bespoke ? Field Guides across all 4 viewports', async ({
    browser,
  }) => {
    test.setTimeout(240_000);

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

        // Confirm arcade2 manifest exists live on disk (ZERO mocks!)
        const arcade2Manifest = await fetchJsonStrict<VolumeManifestJson>(
          page,
          './puzzles/arcade2/manifest.json',
        );
        expect(arcade2Manifest.pages.length, `[${vp.name}] Arcade 2 must contain 9 classics`).toBe(
          9,
        );

        await selectVolumeFromCover(page, 'arcade2');

        for (const game of ARCADE2_NINE_GAMES) {
          await openPageByPuzzleIdOrTitle(page, game.puzzleId, game.shortTitle);

          const stageRoot = page.locator(game.rootSelector).first();
          await expect(
            stageRoot,
            `[${vp.name}][${game.kind}] unmocked game view must mount visibly`,
          ).toBeVisible({ timeout: 10000 });

          // Genuine tactile interaction on every engine
          const target = page.locator(game.interactSelector).first();
          await expect(
            target,
            `[${vp.name}][${game.kind}] interactive cell/edge must be visible`,
          ).toBeVisible({ timeout: 8000 });
          await target.click({ force: game.kind === 'brass-filigree' });
          if (game.needsLogicDigit !== undefined) {
            const digitBtn = page
              .locator(`.fb-logic-pad button[aria-label="Number ${game.needsLogicDigit}"]`)
              .first();
            await expect(
              digitBtn,
              `[${vp.name}][${game.kind}] PaperLogicPad digit ${game.needsLogicDigit} visible`,
            ).toBeVisible({ timeout: 5000 });
            await digitBtn.click();
          }

          await assertLaunchPageInvariants(page, vp, game.kind);

          // On flagship Portrait 390x844, verify bespoke engraved ? Field Guide SVG + rules text
          if (vp.name === 'portrait_390x844') {
            const helpBtn = page.locator('button[aria-label="How to Play"]:visible').first();
            await expect(helpBtn).toBeVisible({ timeout: 5000 });
            await helpBtn.click();
            const svg = page.locator('.fb-howto-diagram-svg:visible').first();
            await expect(svg, `[${game.kind}] bespoke ? Field Guide SVG visible`).toBeVisible({
              timeout: 5000,
            });
            const svgBox = await svg.boundingBox();
            expect(
              svgBox?.width ?? 0,
              `[${game.kind}] ? Field Guide SVG width >= 100px`,
            ).toBeGreaterThanOrEqual(100);
            expect(
              svgBox?.height ?? 0,
              `[${game.kind}] ? Field Guide SVG height >= 40px`,
            ).toBeGreaterThanOrEqual(40);
            const guideText =
              (await page.locator('[role="dialog"]:visible').first().innerText().catch(() => '')) ??
              '';
            expect(
              guideText.trim().length,
              `[${game.kind}] ? Field Guide rules copy must be non-empty`,
            ).toBeGreaterThan(40);
            await page.keyboard.press('Escape');
            await expect(svg).toHaveCount(0, { timeout: 5000 });
          }
        }

        assertZeroErrors(bag, `S4-LAUNCH-ARCADE2-9GAMES:${vp.name}`);
      } finally {
        await context.close();
      }
    }
  });

  test('[S4-PASS25-LOCK] All 5 Pass 25 P0 locks: 5-tab switcher zero clip (360/390), atomic Vol 2 tally across Vol 3 switch, a07 844x390 zero horizontal clip, a07 390x844 zero stamp/Next-Board overlap & Board #2 dedup, and Vol 3 Cover 360x660 zero focal overlap', async ({
    browser,
  }) => {
    test.setTimeout(180_000);

    // ── 1 & 5. [P0-VETO4-5TAB-CLIP] + [P0-VETO4-VOL3-COVER-360-STAMP] on 360x660 & 390x844 ──
    for (const vp of [VIEWPORTS[1]!, VIEWPORTS[0]!]) {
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

        const assertFiveTabsUnclipped = async (surface: 'cover' | 'toc') => {
          const sel =
            surface === 'cover'
              ? '.fb-cover-volume-switcher .fb-volume-tab'
              : '.fb-toc-volume-switcher .fb-volume-tab';
          const tabMetrics = await page.evaluate((tabSelector) => {
            const vw = window.innerWidth;
            const tabs = Array.from(document.querySelectorAll<HTMLElement>(tabSelector));
            const nav = tabs[0]?.parentElement;
            const navOverflowX = nav ? nav.scrollWidth - nav.clientWidth : 0;
            const details = tabs.map((tab) => {
              const r = tab.getBoundingClientRect();
              const label = tab.querySelector<HTMLElement>('.fb-volume-tab-label');
              const tally = tab.querySelector<HTMLElement>('.fb-volume-tab-tally');
              const lr = label?.getBoundingClientRect() ?? null;
              const tr = tally?.getBoundingClientRect() ?? null;
              return {
                id: tab.getAttribute('data-volume-id') ?? tab.getAttribute('data-toc-volume-id') ?? '',
                text: (tab.textContent ?? '').trim(),
                left: Math.round(r.left * 10) / 10,
                right: Math.round(r.right * 10) / 10,
                width: Math.round(r.width * 10) / 10,
                height: Math.round(r.height * 10) / 10,
                outsideVp: r.left < -1.5 || r.right > vw + 1.5,
                labelOverflowX: label ? label.scrollWidth - label.clientWidth : 0,
                tallyOverflowX: tally ? tally.scrollWidth - tally.clientWidth : 0,
                labelRightClip: lr ? lr.right - r.right : 0,
                tallyRightClip: tr ? tr.right - r.right : 0,
              };
            });
            return { vw, count: tabs.length, navOverflowX, details };
          }, sel);

          expect(
            tabMetrics.count,
            `[${vp.name}][${surface}] all live volume tabs must render (>= 5)`,
          ).toBeGreaterThanOrEqual(5);
          expect(
            tabMetrics.navOverflowX,
            `[${vp.name}][${surface}] 5-volume switcher must not clip horizontally (${tabMetrics.navOverflowX}px)`,
          ).toBeLessThanOrEqual(2);
          for (const t of tabMetrics.details) {
            expect(
              t.outsideVp,
              `[${vp.name}][${surface}] tab "${t.id}" (${t.text}) outside viewport [${t.left}..${t.right}]`,
            ).toBe(false);
            expect(
              t.labelOverflowX,
              `[${vp.name}][${surface}] tab "${t.id}" label text clipped (${t.labelOverflowX}px)`,
            ).toBeLessThanOrEqual(2);
            expect(
              t.tallyOverflowX,
              `[${vp.name}][${surface}] tab "${t.id}" tally text clipped (${t.tallyOverflowX}px)`,
            ).toBeLessThanOrEqual(2);
            expect(
              t.labelRightClip,
              `[${vp.name}][${surface}] tab "${t.id}" label overflows tab right edge (${t.labelRightClip}px)`,
            ).toBeLessThanOrEqual(2);
            expect(
              t.tallyRightClip,
              `[${vp.name}][${surface}] tab "${t.id}" tally overflows tab right edge (${t.tallyRightClip}px)`,
            ).toBeLessThanOrEqual(2);
          }
        };

        await assertFiveTabsUnclipped('cover');

        // On 360x660 Vol. 03 Cover, verify .fb-cover-seal sits cleanly in open upper-left sky clear of right-side dragonfly/riders & lower focal art
        if (vp.name === 'portrait_360x660') {
          await selectVolumeFromCover(page, 'vol3');
          const sealMetrics = await page.evaluate(() => {
            const seal = document.querySelector<HTMLElement>('.fb-cover-seal');
            const art =
              document.querySelector<HTMLElement>('.fb-cover-art-img') ??
              document.querySelector<HTMLElement>('.fb-cover-art-frame');
            const subtitle = document.querySelector<HTMLElement>('.fb-cover-subtitle');
            if (!seal || !art) return null;
            const sr = seal.getBoundingClientRect();
            const ar = art.getBoundingClientRect();
            let subR: DOMRect | null = null;
            if (subtitle) {
              const range = document.createRange();
              range.selectNodeContents(subtitle);
              subR = range.getBoundingClientRect();
            }
            // Right-half dragonfly/riders focal box on vol3-cover.webp (x >= 50%, y in 26%..56%)
            const dragonflyLeft = ar.left + ar.width * 0.5;
            const dragonflyTop = ar.top + ar.height * 0.26;
            const dragonflyBottom = ar.top + ar.height * 0.56;
            const overlapDragonflyX = Math.max(0, Math.min(sr.right, ar.right) - Math.max(sr.left, dragonflyLeft));
            const overlapDragonflyY = Math.max(
              0,
              Math.min(sr.bottom, dragonflyBottom) - Math.max(sr.top, dragonflyTop),
            );
            // Exact circle-vs-rect collision for the circular wax seal against rendered subtitle ink
            let sealTouchesSubtitle = false;
            if (subR) {
              const cx = (sr.left + sr.right) / 2;
              const cy = (sr.top + sr.bottom) / 2;
              const rad = Math.min(sr.width, sr.height) / 2;
              const closestX = Math.max(subR.left, Math.min(cx, subR.right));
              const closestY = Math.max(subR.top, Math.min(cy, subR.bottom));
              const dist = Math.hypot(cx - closestX, cy - closestY);
              sealTouchesSubtitle = dist < rad - 1;
            }
            return {
              sealTop: Math.round(sr.top),
              sealBottom: Math.round(sr.bottom),
              sealLeft: Math.round(sr.left),
              sealRight: Math.round(sr.right),
              sealWidth: Math.round(sr.width),
              vh: window.innerHeight,
              vw: window.innerWidth,
              overlapDragonflyArea: Math.round(overlapDragonflyX * overlapDragonflyY),
              sealTouchesSubtitle,
            };
          });
          expect(sealMetrics, '[360x660 Vol 3 Cover] .fb-cover-seal and cover art must mount').not.toBeNull();
          expect(sealMetrics!.sealTop, '[360x660 Vol 3 Cover] seal top >= 0').toBeGreaterThanOrEqual(0);
          expect(sealMetrics!.sealBottom, '[360x660 Vol 3 Cover] seal bottom <= 310 (upper sky)').toBeLessThanOrEqual(310);
          expect(sealMetrics!.sealRight, '[360x660 Vol 3 Cover] seal docked in left sky (<= 115px)').toBeLessThanOrEqual(115);
          expect(
            sealMetrics!.overlapDragonflyArea,
            '[360x660 Vol 3 Cover] 0/12 Solved badge must NOT overlap right-side dragonfly & riders',
          ).toBe(0);
          expect(
            sealMetrics!.sealTouchesSubtitle,
            '[360x660 Vol 3 Cover] Circular 0/12 Solved wax seal must NOT touch rendered cover subtitle ink',
          ).toBe(false);
        }

        await openTocFromAnywhere(page);
        await assertFiveTabsUnclipped('toc');
        assertZeroErrors(bag, `S4-PASS25-5TAB:${vp.name}`);
      } finally {
        await context.close();
      }
    }

    // ── 2. [P0-BLOCKER-VOL2-ZERO-GLITCH] Atomic Vol 2 tally preserved across live Vol 2 -> Vol 3 switch ──
    {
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
        await page.evaluate(() => {
          window.localStorage.clear();
          const nowIso = new Date().toISOString();
          const vol2Save = {
            schemaVersion: 1,
            volumeId: 'vol2',
            activePageNumber: 3,
            bookmarks: {},
            puzzles: {
              'v2-p03-sudoku-6x6': {
                stateVersion: 1,
                puzzleId: 'v2-p03-sudoku-6x6',
                kind: 'sudoku',
                solved: true,
                everSolved: true,
                solvedAtIso: nowIso,
                bookmarked: false,
                elapsedMs: 18000,
                hintsUsed: 0,
                progressPercent: 100,
                data: null,
              },
              'v2-p07-codeword': {
                stateVersion: 1,
                puzzleId: 'v2-p07-codeword',
                kind: 'codeword',
                solved: true,
                everSolved: true,
                solvedAtIso: nowIso,
                bookmarked: false,
                elapsedMs: 21000,
                hintsUsed: 0,
                progressPercent: 100,
                data: null,
              },
            },
            vaultCracked: false,
            preferences: { muted: false, highContrast: false, largeType: false },
          };
          window.localStorage.setItem('folded_back_save_v1_vol2', JSON.stringify(vol2Save));
        });
        await page.reload({ waitUntil: 'networkidle' });
        await waitForCoverReady(page);
        await selectVolumeFromCover(page, 'vol2');
        await expect(
          page.locator('.fb-cover-volume-switcher [data-volume-id="vol2"]'),
          'Cover Vol. 02 tab must show 2/13 before switch',
        ).toContainText('2/13');

        await openTocFromAnywhere(page);
        await expect(
          page.locator('.fb-toc [data-toc-volume-id="vol2"]'),
          'TOC Vol. 02 tab must show 2/13 before switch',
        ).toContainText('2/13');

        // Live-switch from Vol. 02 -> Vol. 03 WITHOUT reload!
        await page.locator('.fb-toc [data-toc-volume-id="vol3"]').click();
        await expect(page.locator('.fb-toc [data-toc-volume-id="vol3"]')).toHaveAttribute(
          'aria-current',
          'true',
          { timeout: 10000 },
        );
        // Vol. 02 tab MUST STILL show 2/13 immediately (ZERO 0/13 glitch!)
        await expect(
          page.locator('.fb-toc [data-toc-volume-id="vol2"]'),
          'Vol. 02 tally must stay 2/13 immediately after switching to Vol. 03 (no 0/13 glitch!)',
        ).toContainText('2/13');

        // Return to Cover and confirm Vol. 02 tab STILL shows 2/13
        await page.locator('.fb-toc button', { hasText: /Cover/i }).first().click();
        await waitForCoverReady(page);
        await expect(
          page.locator('.fb-cover-volume-switcher [data-volume-id="vol2"]'),
          'Cover Vol. 02 tab must keep 2/13 while Vol. 03 is active',
        ).toContainText('2/13');
        assertZeroErrors(bag, 'S4-PASS25-VOL2-TALLY');
      } finally {
        await context.close();
      }
    }

    // ── 3. [P0-VETO4-A2P02-STRANDS-844] a07 Golden Thread 844x390 zero horizontal progress clip ──
    {
      const vp = VIEWPORTS[2]!; // 844x390 Mobile Landscape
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
        await selectVolumeFromCover(page, 'arcade2');
        await openPageByPuzzleIdOrTitle(page, 'a07-golden-thread', 'Golden Thread');
        await expect(page.locator('[data-puzzle-view="golden-thread"]').first()).toBeVisible({
          timeout: 10000,
        });

        const strandsClip = await page.evaluate(() => {
          const root = document.querySelector<HTMLElement>('[data-puzzle-view="golden-thread"]');
          if (!root) return null;
          const rr = root.getBoundingClientRect();
          const vw = window.innerWidth;
          const vh = window.innerHeight;
          const clipped: string[] = [];
          const nodes = root.querySelectorAll<HTMLElement>(
            '[data-golden-word-ribbon], [data-golden-hint-spool], [data-golden-loom], button, p, span, div',
          );
          for (const el of nodes) {
            const style = window.getComputedStyle(el);
            if (style.display === 'none' || style.visibility === 'hidden') continue;
            const r = el.getBoundingClientRect();
            if (r.width <= 0 || r.height <= 0) continue;
            const txt = (el.textContent ?? '').trim();
            if (txt && el.children.length === 0) {
              if (r.left < rr.left - 2 || r.right > rr.right + 2 || r.left < -1.5 || r.right > vw + 1.5) {
                clipped.push(
                  `"${txt.slice(0, 32)}" box=[${Math.round(r.left)}..${Math.round(r.right)}] root=[${Math.round(rr.left)}..${Math.round(rr.right)}]`,
                );
              }
              if (el.scrollWidth - el.clientWidth > 2 && style.overflowX !== 'visible') {
                clipped.push(
                  `"${txt.slice(0, 32)}" scrollOverflowX=${el.scrollWidth - el.clientWidth}px`,
                );
              }
            }
          }
          const loom = root.querySelector<HTMLElement>('[data-golden-loom="true"]');
          const lr = loom?.getBoundingClientRect() ?? null;
          return {
            vw,
            vh,
            rootOverflowX: root.scrollWidth - root.clientWidth,
            loomOutside: lr ? lr.left < -1.5 || lr.right > vw + 1.5 || lr.bottom > vh + 2 : true,
            clipped,
          };
        });
        expect(strandsClip, '[844x390 a07] Golden Thread metrics available').not.toBeNull();
        expect(
          strandsClip!.rootOverflowX,
          `[844x390 a07] Golden Thread root horizontal overflow (${strandsClip!.rootOverflowX}px)`,
        ).toBeLessThanOrEqual(2);
        expect(strandsClip!.loomOutside, '[844x390 a07] Golden Thread loom inside viewport').toBe(false);
        expect(
          strandsClip!.clipped,
          '[844x390 a07] ZERO progress/theme text clipped horizontally on 844x390',
        ).toEqual([]);
        await assertLaunchPageInvariants(page, vp, 'pass25-a07-844x390');
        assertZeroErrors(bag, 'S4-PASS25-A07-844');
      } finally {
        await context.close();
      }
    }

    // ── 4. [P0-VETO4-A2P02-STAMP-COLLISION] a07 solved on 390x844: zero stamp vs Next Board overlap + Board #2 dedup ──
    {
      const vp = VIEWPORTS[0]!; // 390x844 Portrait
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
        await selectVolumeFromCover(page, 'arcade2');
        await openPageByPuzzleIdOrTitle(page, 'a07-golden-thread', 'Golden Thread');

        const gtJson = await fetchJsonStrict<{
          boards: Array<{
            id: string;
            spangram: { word: string; path: Array<[number, number]> };
            themeWords: Array<{ word: string; path: Array<[number, number]> }>;
          }>;
        }>(page, './puzzles/arcade2/a07-golden-thread.json');
        expect(
          gtJson.boards.length,
          'a07-golden-thread.json must ship >= 20 boards',
        ).toBeGreaterThanOrEqual(20);
        const board1 = gtJson.boards[0]!;
        const board2 = gtJson.boards[1]!;

        // Live-solve Board #1 via tap-to-chain + Submit (spangram + every theme word)
        const allPaths = [board1.spangram.path, ...board1.themeWords.map((w) => w.path)];
        for (const path of allPaths) {
          for (const [r, c] of path) {
            await page.locator(`[data-thread-tile="${r},${c}"]`).click();
          }
          await page.locator('[data-golden-submit="true"]').click();
        }

        // Dismiss completion ribbon to Admire view
        const ribbon = page.locator('.fb-completion-ribbon');
        await expect(ribbon).toBeVisible({ timeout: 8000 });
        await ribbon.locator('button', { hasText: /Admire Page/i }).click();
        await expect(ribbon).toHaveCount(0, { timeout: 5000 });

        // Verify Next Board (2/20) button is visible and has ZERO pixel overlap with any .fb-solved-stamp!
        const nextBtn = page.locator('[data-golden-next="true"]').first();
        await expect(nextBtn, '[390x844 a07 solved] Next Board button visible').toBeVisible({
          timeout: 5000,
        });
        await expect(nextBtn).toContainText(new RegExp(`2\\/${gtJson.boards.length}`));

        const overlapArea = await page.evaluate(() => {
          const btn = document.querySelector<HTMLElement>('[data-golden-next="true"]');
          const stamps = Array.from(document.querySelectorAll<HTMLElement>('.fb-solved-stamp')).filter(
            (el) => {
              const s = window.getComputedStyle(el);
              const r = el.getBoundingClientRect();
              return s.display !== 'none' && s.visibility !== 'hidden' && r.width > 0 && r.height > 0;
            },
          );
          if (!btn) return -1;
          const br = btn.getBoundingClientRect();
          let maxArea = 0;
          for (const st of stamps) {
            const sr = st.getBoundingClientRect();
            const ox = Math.max(0, Math.min(br.right, sr.right) - Math.max(br.left, sr.left));
            const oy = Math.max(0, Math.min(br.bottom, sr.bottom) - Math.max(br.top, sr.top));
            maxArea = Math.max(maxArea, ox * oy);
          }
          return Math.round(maxArea);
        });
        expect(
          overlapArea,
          '[390x844 a07 solved] Floating SOLVED! stamp must have 0px^2 overlap with Next Board button',
        ).toBe(0);

        // Click Next Board directly (proves zero pointer interception!) and confirm Board #2 is NOT duplicate Board #1!
        await nextBtn.click();
        await expect(
          page.locator('[data-puzzle-view="golden-thread"]').first(),
          '[390x844 a07] Next Board must advance to distinct Board #2 (zero duplicate Board #1!)',
        ).toHaveAttribute('data-board-id', board2.id, { timeout: 5000 });
        await expect(page.locator('.fb-solved-stamp:visible')).toHaveCount(0);
        assertZeroErrors(bag, 'S4-PASS25-A07-STAMP');
      } finally {
        await context.close();
      }
    }
  });

  test('[S4-PASS26-STARLIGHT-844] Starlight Battle at 844x390 keeps all 4 toolbar buttons (Star, Mark, Erase, Auto-X On) 100% unclipped inside viewport & container', async ({
    browser,
  }) => {
    test.setTimeout(60_000);
    const vp = VIEWPORTS[2]!; // 844x390 Mobile Landscape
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
      await selectVolumeFromCover(page, 'arcade2');
      await openPageByPuzzleIdOrTitle(page, 'a11-starlight-battle', 'Starlight Battle');
      await expect(page.locator('[data-puzzle-view="starlight-battle"]').first()).toBeVisible({
        timeout: 10000,
      });

      const toolbarMetrics = await page.evaluate(() => {
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const bar = document.querySelector<HTMLElement>('[aria-label="Starlight Battle drafting tools"]');
        const root = document.querySelector<HTMLElement>('[data-puzzle-view="starlight-battle"]');
        if (!bar || !root) return null;
        const br = bar.getBoundingClientRect();
        const rr = root.getBoundingClientRect();
        const btns = Array.from(bar.querySelectorAll<HTMLButtonElement>('button')).map((btn) => {
          const r = btn.getBoundingClientRect();
          return {
            text: (btn.textContent ?? '').replace(/\s+/g, ' ').trim(),
            left: Math.round(r.left * 10) / 10,
            right: Math.round(r.right * 10) / 10,
            top: Math.round(r.top * 10) / 10,
            bottom: Math.round(r.bottom * 10) / 10,
            width: Math.round(r.width * 10) / 10,
            height: Math.round(r.height * 10) / 10,
            scrollOverflowX: btn.scrollWidth - btn.clientWidth,
            outsideVp: r.left < -1.5 || r.right > vw + 1.5 || r.top < -1.5 || r.bottom > vh + 1.5,
            outsideBar: r.left < br.left - 2 || r.right > br.right + 2 || r.bottom > br.bottom + 2,
            outsideRoot: r.left < rr.left - 2 || r.right > rr.right + 2 || r.bottom > rr.bottom + 2,
          };
        });
        return {
          barOverflowX: bar.scrollWidth - bar.clientWidth,
          barOutsideVp: br.left < -1.5 || br.right > vw + 1.5 || br.bottom > vh + 1.5,
          btns,
        };
      });

      expect(toolbarMetrics, '[844x390 Starlight] drafting tools toolbar must mount').not.toBeNull();
      expect(toolbarMetrics!.btns.length, '[844x390 Starlight] all 4 toolbar buttons present').toBe(4);
      expect(
        toolbarMetrics!.barOverflowX,
        `[844x390 Starlight] toolbar horizontal overflow (${toolbarMetrics!.barOverflowX}px)`,
      ).toBeLessThanOrEqual(2);
      expect(toolbarMetrics!.barOutsideVp, '[844x390 Starlight] toolbar stays inside 844x390').toBe(false);

      const joinedLabels = toolbarMetrics!.btns.map((b) => b.text).join(' | ');
      expect(joinedLabels).toMatch(/Star/i);
      expect(joinedLabels).toMatch(/Mark/i);
      expect(joinedLabels).toMatch(/Erase/i);
      expect(joinedLabels).toMatch(/Auto-×\s*On/i);

      for (const b of toolbarMetrics!.btns) {
        expect(b.outsideVp, `[844x390 Starlight] button "${b.text}" clipped outside viewport`).toBe(false);
        expect(b.outsideBar, `[844x390 Starlight] button "${b.text}" clipped outside toolbar`).toBe(false);
        expect(b.outsideRoot, `[844x390 Starlight] button "${b.text}" clipped outside stage root`).toBe(false);
        expect(
          b.scrollOverflowX,
          `[844x390 Starlight] button "${b.text}" internal text overflow (${b.scrollOverflowX}px)`,
        ).toBeLessThanOrEqual(2);
      }

      await assertLaunchPageInvariants(page, vp, 'pass26-starlight-844x390');
      assertZeroErrors(bag, 'S4-PASS26-STARLIGHT-844');
    } finally {
      await context.close();
    }
  });

  test('[S4-PASS26-TECTONIC-CHAMBER15] Clockwork Tectonic Board #1/12 header truthfully displays CHAMBER 1–5 (matching actual max chamber size 5, never 1–4)', async ({
    browser,
  }) => {
    test.setTimeout(60_000);
    const vp = VIEWPORTS[0]!; // 390x844 Flagship Portrait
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
      await selectVolumeFromCover(page, 'arcade2');
      await openPageByPuzzleIdOrTitle(page, 'a12-clockwork-tectonic', 'Tectonic');
      await expect(page.locator('[data-puzzle-view="clockwork-tectonic"]').first()).toBeVisible({
        timeout: 10000,
      });

      const ctxLabel = page.locator('.fb-context-label:visible').first();
      await expect(ctxLabel, '[Tectonic #1/12] context header visible').toBeVisible({ timeout: 5000 });
      const labelText = (await ctxLabel.innerText()).trim();
      expect(
        labelText,
        `[Tectonic #1/12] context header must truthfully read CHAMBER 1–5 (got "${labelText}")`,
      ).toMatch(/CHAMBER\s+1[–-]5/i);
      expect(
        labelText,
        `[Tectonic #1/12] context header must NEVER lie with CHAMBER 1–4 (got "${labelText}")`,
      ).not.toMatch(/CHAMBER\s+1[–-]4/i);

      // PaperLogicPad must also expose digit 5 cleanly (1..5, zero dead 6)
      await expect(page.locator('.fb-logic-pad button[aria-label="Number 5"]').first()).toBeVisible({
        timeout: 5000,
      });
      await expect(page.locator('.fb-logic-pad button[aria-label="Number 6"]')).toHaveCount(0);

      await assertLaunchPageInvariants(page, vp, 'pass26-tectonic-chamber15');
      assertZeroErrors(bag, 'S4-PASS26-TECTONIC-CHAMBER15');
    } finally {
      await context.close();
    }
  });

  test('[S4-PASS27A-LOCK] Zero React depth errors cycling all 5 covers, zero stamp overlaps & zero 360px Wordle top-clip on solved v3-p04/v3-p05, truthful v3-p02 8/8 & Wordle guide copy', async ({
    browser,
  }) => {
    test.setTimeout(150_000);

    // ── 1. Cold reload -> Cover -> click ALL 5 volumes with ZERO console.error / Maximum update depth exceeded ──
    {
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

        for (const volId of ['vol1', 'vol2', 'vol3', 'arcade', 'arcade2', 'vol3', 'vol1']) {
          await selectVolumeFromCover(page, volId);
        }

        const depthErrors = [...bag.consoleErrors, ...bag.pageErrors].filter((e) =>
          /Maximum update depth/i.test(e),
        );
        expect(depthErrors, 'Zero React Maximum update depth exceeded errors on 5-volume Cover cycle').toEqual(
          [],
        );
        assertZeroErrors(bag, 'S4-PASS27A-5VOL-COVER-CYCLE');
      } finally {
        await context.close();
      }
    }

    // ── 2. Solved v3-p04 Nonogram on 844x390 Landscape: zero stamp overlap + "Play Bonus Picture" (never "Bonus Watch") ──
    {
      const vp = VIEWPORTS[2]!; // 844x390 Landscape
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
        await selectVolumeFromCover(page, 'vol3');
        await openPageByPuzzleIdOrTitle(page, 'v3-p04-nonogram', '8x8 Nonogram');

        const nonoJson = await fetchJsonStrict<{ rows: number; cols: number; solution: number[][] }>(
          page,
          './puzzles/vol3/v3-p04-nonogram.json',
        );

        // Locate the interactive 8x8 Nonogram grid (64 child cells with touchAction: none)
        const gridLoc = page
          .locator('.fb-page-frame div')
          .filter({ has: page.locator('> div') })
          .evaluateAll((els) => {
            for (const el of els) {
              const s = window.getComputedStyle(el);
              if (s.display === 'grid' && el.children.length === 64) {
                const r = el.getBoundingClientRect();
                if (r.width >= 150 && r.height >= 150) {
                  return { x: r.x, y: r.y, width: r.width, height: r.height };
                }
              }
            }
            return null;
          });
        const gridBox = await gridLoc;
        expect(gridBox, '[844x390 v3-p04] Nonogram 8x8 grid bounding box found').not.toBeNull();
        const innerW = gridBox!.width - 4;
        const innerH = gridBox!.height - 4;
        const cellW = innerW / nonoJson.cols;
        const cellH = innerH / nonoJson.rows;

        for (let r = 0; r < nonoJson.rows; r += 1) {
          for (let c = 0; c < nonoJson.cols; c += 1) {
            if (nonoJson.solution[r]?.[c] === 1) {
              await page.mouse.click(
                gridBox!.x + 2 + (c + 0.5) * cellW,
                gridBox!.y + 2 + (r + 0.5) * cellH,
              );
            }
          }
        }

        const ribbon = page.locator('.fb-completion-ribbon');
        await expect(ribbon, '[844x390 v3-p04] completion ribbon appears on solve').toBeVisible({
          timeout: 8000,
        });
        await ribbon.locator('button', { hasText: /Admire Page/i }).click();
        await expect(ribbon).toHaveCount(0, { timeout: 5000 });

        const stageText = (await page.locator('.fb-page-frame').first().innerText()) ?? '';
        expect(stageText, '[844x390 v3-p04] Vol 3 Nonogram must NEVER say "Bonus Watch"').not.toMatch(
          /Bonus Watch/i,
        );
        expect(stageText, '[844x390 v3-p04] Vol 3 Nonogram must say "Play Bonus Picture"').toMatch(
          /Play Bonus Picture/i,
        );

        const nonoOverlap = await page.evaluate(() => {
          const stamps = Array.from(document.querySelectorAll<HTMLElement>('.fb-solved-stamp')).filter(
            (el) => {
              const s = window.getComputedStyle(el);
              const r = el.getBoundingClientRect();
              return s.display !== 'none' && s.visibility !== 'hidden' && r.width > 0 && r.height > 0;
            },
          );
          if (stamps.length === 0) return 0;
          const targets = Array.from(
            document.querySelectorAll<HTMLElement>('.fb-page-frame button, .fb-page-frame h2, .fb-page-frame h3'),
          ).filter((el) => /Brass Gramophone|Play Bonus Picture/i.test(el.textContent ?? ''));
          let maxArea = 0;
          for (const st of stamps) {
            const sr = st.getBoundingClientRect();
            for (const tg of targets) {
              const tr = tg.getBoundingClientRect();
              const ox = Math.max(0, Math.min(sr.right, tr.right) - Math.max(sr.left, tr.left));
              const oy = Math.max(0, Math.min(sr.bottom, tr.bottom) - Math.max(sr.top, tr.top));
              maxArea = Math.max(maxArea, ox * oy);
            }
          }
          return Math.round(maxArea);
        });
        expect(
          nonoOverlap,
          '[844x390 v3-p04 solved] Floating SOLVED! stamp must have 0px^2 overlap with reveal heading/button',
        ).toBe(0);
        assertZeroErrors(bag, 'S4-PASS27A-V3P04-844');
      } finally {
        await context.close();
      }
    }

    // ── 3. Solved v3-p05 Wordle on 360x660 & 844x390: guide copy, 0px top clip on "Crisply solved!", 0 stamp overlap ──
    for (const vp of [VIEWPORTS[1]!, VIEWPORTS[2]!]) {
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
        await selectVolumeFromCover(page, 'vol3');
        await openPageByPuzzleIdOrTitle(page, 'v3-p05-wordle', 'Wordle');

        // Verify Wordle ? guide never falsely says "no target here ends in S" (BRASS ends in S!)
        if (vp.name === 'portrait_360x660') {
          const helpBtn = page.locator('button[aria-label="How to Play"]:visible').first();
          await expect(helpBtn).toBeVisible({ timeout: 5000 });
          await helpBtn.click();
          const dialogText = (await page.locator('[role="dialog"]:visible').first().innerText()) ?? '';
          expect(
            dialogText,
            'Wordle ? guide must NEVER claim "no target here ends in S"',
          ).not.toMatch(/no target(?: here)? ends in ['"]?S['"]?/i);
          await page.keyboard.press('Escape');
        }

        const wordleJson = await fetchJsonStrict<{ entries: Array<{ word: string }> }>(
          page,
          './puzzles/vol3/v3-p05-wordle.json',
        );
        const answer = wordleJson.entries[0]!.word.toUpperCase();
        for (const ch of answer) {
          await page.locator(`.fb-qwerty button[data-key="${ch}"]`).first().click();
        }
        await page.locator('.fb-qwerty button[data-key="ENTER"]').first().click();

        const ribbon = page.locator('.fb-completion-ribbon');
        await expect(ribbon, `[${vp.name} v3-p05] Wordle completion ribbon visible`).toBeVisible({
          timeout: 8000,
        });
        await ribbon.locator('button', { hasText: /Admire Page/i }).click();
        await expect(ribbon).toHaveCount(0, { timeout: 5000 });

        const wordleMetrics = await page.evaluate((ans) => {
          const host = document.querySelector<HTMLElement>('.fb-stage-canvas-host');
          const hr = host?.getBoundingClientRect() ?? null;
          const toastLane = document.querySelector<HTMLElement>('[data-wordle-toast-lane="true"]');
          const grid = document.querySelector<HTMLElement>('.fb-page-frame [role="grid"]');
          const revealCard = document.querySelector<HTMLElement>('[data-wordle-reveal-card="true"]');
          const tlRect = toastLane?.getBoundingClientRect() ?? null;
          const gridRect = grid?.getBoundingClientRect() ?? null;
          const rcRect = revealCard?.getBoundingClientRect() ?? null;
          const stamps = Array.from(document.querySelectorAll<HTMLElement>('.fb-solved-stamp')).filter(
            (el) => {
              const s = window.getComputedStyle(el);
              const r = el.getBoundingClientRect();
              return s.display !== 'none' && s.visibility !== 'hidden' && r.width > 0 && r.height > 0;
            },
          );
          let maxOverlap = 0;
          const checkRects = [tlRect, gridRect, rcRect].filter((r): r is DOMRect => Boolean(r));
          for (const cr of checkRects) {
            for (const st of stamps) {
              const sr = st.getBoundingClientRect();
              const ox = Math.max(0, Math.min(sr.right, cr.right) - Math.max(sr.left, cr.left));
              const oy = Math.max(0, Math.min(sr.bottom, cr.bottom) - Math.max(sr.top, cr.top));
              maxOverlap = Math.max(maxOverlap, ox * oy);
            }
          }
          const topMost = Math.min(
            tlRect ? tlRect.top : Infinity,
            gridRect ? gridRect.top : Infinity,
            rcRect ? rcRect.top : Infinity,
          );
          return {
            foundRevealCard: Boolean(rcRect) && (revealCard?.textContent ?? '').toUpperCase().includes(ans),
            topMost: Number.isFinite(topMost) ? Math.round(topMost * 10) / 10 : -999,
            revealBottom: rcRect ? Math.round(rcRect.bottom * 10) / 10 : -999,
            hostTop: hr ? Math.round(hr.top * 10) / 10 : 0,
            vh: window.innerHeight,
            maxOverlap: Math.round(maxOverlap),
          };
        }, answer);

        expect(wordleMetrics.foundRevealCard, `[${vp.name} v3-p05] Solved reveal card visible with "${answer}"`).toBe(
          true,
        );
        expect(
          wordleMetrics.topMost,
          `[${vp.name} v3-p05] Top-most solved Wordle element (${wordleMetrics.topMost}) >= hostTop (${wordleMetrics.hostTop}) — ZERO top clip!`,
        ).toBeGreaterThanOrEqual(wordleMetrics.hostTop - 1.5);
        expect(
          wordleMetrics.revealBottom,
          `[${vp.name} v3-p05] Solved reveal card bottom (${wordleMetrics.revealBottom}) inside viewport`,
        ).toBeLessThanOrEqual(wordleMetrics.vh + 2);
        expect(
          wordleMetrics.maxOverlap,
          `[${vp.name} v3-p05] Floating SOLVED! stamp must have 0px^2 overlap with solved banner/grid/definition`,
        ).toBe(0);
        assertZeroErrors(bag, `S4-PASS27A-V3P05:${vp.name}`);
      } finally {
        await context.close();
      }
    }

    // ── 4. v3-p02 Typewriter Hall live solve -> completion & margin note say 8/8 (NEVER 10/10!) ──
    {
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
        await selectVolumeFromCover(page, 'vol3');
        await openPageByPuzzleIdOrTitle(page, 'v3-p02-whats-wrong', 'Typewriter Hall');

        const wwJson = await fetchJsonStrict<{
          targets: Array<{ id: string; x: number; y: number }>;
        }>(page, './puzzles/vol3/v3-p02-whats-wrong.json');
        expect(wwJson.targets.length, 'v3-p02 must have 8 targets').toBe(8);

        const plateCanvas = page.locator('.fb-page-frame canvas').first();
        await expect(plateCanvas, 'v3-p02 Typewriter Hall plate canvas visible').toBeVisible({ timeout: 8000 });
        await expect(page.getByText(/Printing illustration plate/i)).toHaveCount(0, { timeout: 8000 });
        const imgBox = await plateCanvas.boundingBox();
        expect(imgBox, 'v3-p02 plate canvas bounding box available').not.toBeNull();

        for (const t of wwJson.targets) {
          await page.mouse.click(imgBox!.x + t.x * imgBox!.width, imgBox!.y + t.y * imgBox!.height);
        }

        const ribbon = page.locator('.fb-completion-ribbon');
        await expect(ribbon, 'v3-p02 completion ribbon visible after tapping 8/8 targets').toBeVisible({
          timeout: 8000,
        });
        const ribbonText = (await ribbon.innerText()) ?? '';
        expect(ribbonText, 'v3-p02 completion ribbon must NEVER say 10/10').not.toMatch(/10\s*\/\s*10/);
        expect(ribbonText, 'v3-p02 completion ribbon must say 8/8').toMatch(/8\s*\/\s*8/);
        await ribbon.locator('button', { hasText: /Admire Page/i }).click();
        await expect(ribbon).toHaveCount(0, { timeout: 5000 });

        const pageText = (await page.locator('.fb-page-frame').first().innerText()) ?? '';
        expect(pageText, 'v3-p02 solved page/margin note must NEVER say 10/10').not.toMatch(/10\s*\/\s*10/);
        assertZeroErrors(bag, 'S4-PASS27A-V3P02-8OF8');
      } finally {
        await context.close();
      }
    }
  });

  test('[S4-PASS27B-LOCK] Pass 27B polish locks: v3-p08 Conservatory loss copy (no octopus) & 844x390 zero clip/wrap, v3-p10 7x7 844x390 Row 1 zero top clip, award-24 Earned on 52/52, and v3-p09 BONUS 1/2 zero BROKEN RECORD dupe', async ({
    browser,
  }) => {
    test.setTimeout(150_000);

    // ── 1 & 2. v3-p08 Hangman (loss copy + 844x390 zero wrap/clip) AND v3-p10 7x7 Crossword (844x390 Row 1 zero top clip) ──
    {
      const vp = VIEWPORTS[2]!; // 844x390 Mobile Landscape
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
        await selectVolumeFromCover(page, 'vol3');

        // 1. v3-p08 Hangman at 844x390
        await openPageByPuzzleIdOrTitle(page, 'v3-p08-hangman', 'Hangman');
        const phraseMetrics = await page.evaluate(() => {
          const phrase = document.querySelector<HTMLElement>('[aria-label="Secret phrase"]');
          const pr = phrase?.getBoundingClientRect() ?? null;
          const stage = document.querySelector<HTMLElement>('.fb-page-frame');
          const txt = stage?.innerText ?? '';
          // Detect mid-word split like "Trapdoo\nr" by checking any span whose rendered text ends in "Trapdoo"
          const wrappedBad = /Trapdoo\s*\n\s*r/i.test(txt);
          return {
            found: Boolean(pr),
            bottom: pr ? Math.round(pr.bottom * 10) / 10 : 999,
            vh: window.innerHeight,
            wrappedBad,
          };
        });
        expect(phraseMetrics.found, '[844x390 v3-p08] Secret phrase visible').toBe(true);
        expect(
          phraseMetrics.bottom,
          `[844x390 v3-p08] Secret phrase bottom (${phraseMetrics.bottom}px) <= 390px (zero bottom clip)`,
        ).toBeLessThanOrEqual(phraseMetrics.vh + 2);
        expect(phraseMetrics.wrappedBad, '[844x390 v3-p08] ZERO "Trapdoo" mid-word wrap').toBe(false);

        // Trigger 6 misses on "FACE THE MUSIC" (Z, Q, X, J, K, V) -> verify Conservatory loss copy (ZERO "octopus"!)
        for (const miss of ['Z', 'Q', 'X', 'J', 'K', 'V']) {
          await page.locator(`.fb-qwerty button[data-key="${miss}"]`).first().click();
        }
        await expect(page.locator('.fb-page-frame button', { hasText: /Try Again/i }).first()).toBeVisible({
          timeout: 6000,
        });
        const lossText = (await page.locator('.fb-page-frame').first().innerText()) ?? '';
        expect(lossText, '[v3-p08 loss] Conservatory loss copy must NEVER mention "octopus"').not.toMatch(
          /octopus/i,
        );
        expect(lossText, '[v3-p08 loss] Must never reveal secret answer "FACE THE MUSIC" on loss').not.toMatch(
          /FACE THE MUSIC/i,
        );

        // 2. v3-p10 7x7 Classic Crossword at 844x390: Row 1 zero top clip!
        await openPageByPuzzleIdOrTitle(page, 'v3-p10-classic-crossword', '7x7 Crossword');
        const cwMetrics = await page.evaluate(() => {
          const host = document.querySelector<HTMLElement>('.fb-stage-canvas-host');
          const hr = host?.getBoundingClientRect() ?? null;
          const cells = Array.from(document.querySelectorAll<HTMLElement>('.fb-page-frame [role="gridcell"]'));
          if (cells.length === 0) return null;
          let minTop = Infinity;
          let maxBottom = -Infinity;
          for (const c of cells) {
            const r = c.getBoundingClientRect();
            if (r.width <= 0 || r.height <= 0) continue;
            if (r.top < minTop) minTop = r.top;
            if (r.bottom > maxBottom) maxBottom = r.bottom;
          }
          return {
            cellCount: cells.length,
            minTop: Math.round(minTop * 10) / 10,
            maxBottom: Math.round(maxBottom * 10) / 10,
            hostTop: hr ? Math.round(hr.top * 10) / 10 : 0,
            vh: window.innerHeight,
          };
        });
        expect(cwMetrics, '[844x390 v3-p10] 7x7 gridcells found').not.toBeNull();
        expect(cwMetrics!.cellCount, '[844x390 v3-p10] 7x7 grid has >= 40 white cells').toBeGreaterThanOrEqual(
          40,
        );
        expect(
          cwMetrics!.minTop,
          `[844x390 v3-p10] Row 1 top (${cwMetrics!.minTop}px) >= hostTop (${cwMetrics!.hostTop}px) — ZERO top clip!`,
        ).toBeGreaterThanOrEqual(cwMetrics!.hostTop - 1.5);
        expect(
          cwMetrics!.maxBottom,
          `[844x390 v3-p10] Bottom row (${cwMetrics!.maxBottom}px) <= 390px`,
        ).toBeLessThanOrEqual(cwMetrics!.vh + 2);

        assertZeroErrors(bag, 'S4-PASS27B-V3P08-V3P10-844');
      } finally {
        await context.close();
      }
    }

    // ── 3. award-24-grand-omnibus shows 5/5 Earned when all 5 live volumes (52/52) are stamped ──
    {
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
        const manifests: Record<string, VolumeManifestJson> = {
          vol1: await fetchJsonStrict<VolumeManifestJson>(page, './puzzles/vol1/manifest.json'),
          vol2: await fetchJsonStrict<VolumeManifestJson>(page, './puzzles/vol2/manifest.json'),
          vol3: await fetchJsonStrict<VolumeManifestJson>(page, './puzzles/vol3/manifest.json'),
          arcade: await fetchJsonStrict<VolumeManifestJson>(page, './puzzles/arcade/manifest.json'),
          arcade2: await fetchJsonStrict<VolumeManifestJson>(page, './puzzles/arcade2/manifest.json'),
        };

        await page.evaluate((allManifests) => {
          window.localStorage.clear();
          const nowIso = new Date().toISOString();
          for (const [volId, man] of Object.entries(allManifests)) {
            const puzzles: Record<string, unknown> = {};
            for (const pg of man.pages) {
              puzzles[pg.puzzleId] = {
                stateVersion: 1,
                puzzleId: pg.puzzleId,
                kind: pg.kind,
                solved: true,
                everSolved: true,
                solvedAtIso: nowIso,
                bookmarked: false,
                elapsedMs: 15000,
                hintsUsed: 0,
                progressPercent: 100,
                data: null,
              };
            }
            const storageKey = volId === 'vol1' ? 'folded_back_save_v1' : `folded_back_save_v1_${volId}`;
            window.localStorage.setItem(
              storageKey,
              JSON.stringify({
                schemaVersion: 1,
                muted: false,
                volume: 0.8,
                reducedMotion: 'system',
                activePageNumber: 1,
                bookmarks: {},
                puzzles,
                vaultCracked: false,
              }),
            );
          }
        }, manifests);

        await page.reload({ waitUntil: 'networkidle' });
        await waitForCoverReady(page);
        await page.locator('.fb-cover button', { hasText: /Keepsake/i }).first().click();
        await expect(page.locator('[data-testid="awards-tab-omnibus"]')).toBeVisible({ timeout: 8000 });
        await page.locator('[data-testid="awards-tab-omnibus"]').click();

        const omnibusCard = page
          .getByRole('dialog')
          .getByRole('button', { name: /Grand Omnibus Laureate/i })
          .first();
        await expect(omnibusCard, 'Grand Omnibus Laureate card visible').toBeVisible({ timeout: 5000 });
        await expect(
          omnibusCard,
          'award-24-grand-omnibus must unlock as Earned when all 5 live volumes (52/52) are solved',
        ).toContainText(/Earned/i);
        assertZeroErrors(bag, 'S4-PASS27B-AWARD24-52OF52');
      } finally {
        await context.close();
      }
    }

    // ── 4. v3-p09 Rebus BONUS 1/2 never duplicates "BROKEN RECORD" (REC / ORD) ──
    {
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
        await selectVolumeFromCover(page, 'vol3');
        await openPageByPuzzleIdOrTitle(page, 'v3-p09-rebus', 'Rebus');

        const rebusJson = await fetchJsonStrict<{
          items: Array<{ id: string; acceptedAnswers: string[] }>;
        }>(page, './puzzles/vol3/v3-p09-rebus.json');

        // Live-solve all 5 Vol. 3 Rebus cards using PaperKeyboard
        for (let i = 0; i < rebusJson.items.length; i += 1) {
          await page
            .locator('[role="tablist"][aria-label="Rebus cards"] button[role="tab"]')
            .nth(i)
            .click();
          const ans = rebusJson.items[i]!.acceptedAnswers[0]!.toUpperCase().replace(/[^A-Z]/g, '');
          for (const ch of ans) {
            await page.locator(`.fb-qwerty button[data-key="${ch}"]`).first().click();
          }
          await page.locator('.fb-qwerty button[data-key="ENTER"]').first().click();
        }

        const ribbon = page.locator('.fb-completion-ribbon');
        await expect(ribbon, '[v3-p09] completion ribbon visible after solving 5/5 cards').toBeVisible({
          timeout: 8000,
        });
        await ribbon.locator('button', { hasText: /Admire Page/i }).click();
        await expect(ribbon).toHaveCount(0, { timeout: 5000 });

        const bonusBtn = page.locator('[data-rebus-bonus-btn="true"]').first();
        await expect(bonusBtn, '[v3-p09] Bonus Rebus switcher visible').toBeVisible({ timeout: 5000 });
        await bonusBtn.click();

        const bonusTabs = page.locator('[role="tablist"][aria-label="Rebus cards"] button[role="tab"]');
        const tabCount = await bonusTabs.count();
        expect(tabCount, '[v3-p09 BONUS] must have >= 2 bonus rebus cards').toBeGreaterThanOrEqual(2);
        for (let i = 0; i < tabCount; i += 1) {
          await bonusTabs.nth(i).click();
          const plateText = ((await page.locator('[data-curio-frame="mahogany-brass"]').first().innerText()) ?? '')
            .replace(/\s+/g, '')
            .toUpperCase();
          expect(
            plateText,
            `[v3-p09 BONUS card #${i + 1}] must NEVER duplicate Vol. 3 main card "RECORD" (BROKEN RECORD)`,
          ).not.toBe('RECORD');
        }
        assertZeroErrors(bag, 'S4-PASS27B-V3P09-BONUS');
      } finally {
        await context.close();
      }
    }
  });

  test('[S4-PASS31-LOCK] Pass 30/31 locks: Murdle 844x390 Clues zero vertical overlap (v3-p07 & p10), Keepsake 390x844 tap-to-reveal locked-stamp caption, and Arcade II Gallery shelf copy (never "all five clockwork classics")', async ({
    browser,
  }) => {
    test.setTimeout(90_000);

    // ── 1. Murdle (v3-p07-murdle & p10-murdle) at 844x390 active Clues tab: zero intro/clue vertical overlap ──
    {
      const vp = VIEWPORTS[2]!; // 844x390 Mobile Landscape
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

        const cases: Array<{ volId: 'vol1' | 'vol3'; puzzleId: string; titleHint: string }> = [
          { volId: 'vol1', puzzleId: 'p10-murdle', titleHint: 'Murdle' },
          { volId: 'vol3', puzzleId: 'v3-p07-murdle', titleHint: 'Murdle' },
        ];

        for (const c of cases) {
          await page.goto('./', { waitUntil: 'networkidle' });
          await waitForCoverReady(page);
          await selectVolumeFromCover(page, c.volId);
          await openPageByPuzzleIdOrTitle(page, c.puzzleId, c.titleHint);

          const cluesTab = page.locator('button[role="tab"]', { hasText: /Clues/i }).first();
          await expect(cluesTab, `[844x390 ${c.puzzleId}] Clues tab visible`).toBeVisible({ timeout: 6000 });
          if ((await cluesTab.getAttribute('aria-selected')) !== 'true') {
            await cluesTab.click();
          }

          const layout = await page.evaluate(() => {
            const intro = document.querySelector<HTMLElement>('[data-murdle-intro="true"]');
            const clues = Array.from(document.querySelectorAll<HTMLElement>('[data-murdle-clue-item="true"]'));
            if (!intro || clues.length < 2) {
              return { ok: false, reason: `intro=${Boolean(intro)} clues=${clues.length}`, violations: [] as string[] };
            }
            const violations: string[] = [];
            const ir = intro.getBoundingClientRect();
            const c0 = clues[0]!.getBoundingClientRect();
            if (ir.bottom > c0.top + 1) {
              violations.push(`intro.bottom (${ir.bottom.toFixed(1)}) > clue[0].top (${c0.top.toFixed(1)}) + 1`);
            }
            for (let i = 0; i < clues.length - 1; i += 1) {
              const a = clues[i]!.getBoundingClientRect();
              const b = clues[i + 1]!.getBoundingClientRect();
              if (a.bottom > b.top + 1) {
                violations.push(
                  `clue[${i}].bottom (${a.bottom.toFixed(1)}) > clue[${i + 1}].top (${b.top.toFixed(1)}) + 1`,
                );
              }
            }
            return { ok: true, reason: '', clueCount: clues.length, violations };
          });

          expect(layout.ok, `[844x390 ${c.puzzleId}] Murdle intro & clues rendered (${layout.reason})`).toBe(true);
          expect(
            layout.violations,
            `[844x390 ${c.puzzleId}] Zero intro/clue overlap on Clues tab`,
          ).toEqual([]);
        }
        assertZeroErrors(bag, 'S4-PASS31-MURDLE-844');
      } finally {
        await context.close();
      }
    }

    // ── 2. Keepsake 390x844 locked-stamp tap reveals visible criteria caption + Arcade II shelf copy lock ──
    {
      const vp = VIEWPORTS[0]!; // 390x844 Mobile Portrait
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

        // Open Keepsake and tap a locked stamp on Issue No. 01 tab + Omnibus tab
        await page.locator('.fb-cover button', { hasText: /Keepsake/i }).first().click();
        const dialog = page.getByRole('dialog');
        await expect(dialog, '[390x844] Keepsake dialog visible').toBeVisible({ timeout: 6000 });

        const lockedIssue1 = dialog.locator('button.fb-award-plaque[data-unlocked="false"]').first();
        await expect(lockedIssue1, '[390x844] Issue 1 locked stamp plaque visible').toBeVisible({ timeout: 5000 });
        await lockedIssue1.click();
        const captionSlip = dialog.locator('[data-testid="award-detail-caption"]');
        await expect(captionSlip, '[390x844] Tapping locked stamp renders visible criteria slip').toBeVisible({
          timeout: 5000,
        });
        const criteriaText1 = ((await captionSlip.locator('.fb-award-detail-criteria').innerText()) ?? '').trim();
        expect(criteriaText1.length, '[390x844] Locked stamp visible criteria caption must be non-empty').toBeGreaterThanOrEqual(10);

        // Also check Almanac & Arcade tab
        await dialog.locator('[data-testid="awards-tab-omnibus"]').click();
        const lockedOmnibus = dialog.locator('button.fb-award-plaque[data-unlocked="false"]').first();
        await expect(lockedOmnibus, '[390x844] Omnibus locked stamp plaque visible').toBeVisible({ timeout: 5000 });
        await lockedOmnibus.click();
        await expect(captionSlip, '[390x844] Omnibus locked stamp renders visible criteria slip').toBeVisible({
          timeout: 5000,
        });
        const criteriaText2 = ((await captionSlip.locator('.fb-award-detail-criteria').innerText()) ?? '').trim();
        expect(criteriaText2.length, '[390x844] Omnibus locked stamp visible criteria must be non-empty').toBeGreaterThanOrEqual(10);

        // Close Keepsake, open Gallery (Vol. 01 TOC), verify Arcade II bottom shelf card never says "across all five clockwork classics"
        await dialog.getByRole('button', { name: /Close Keepsake/i }).click();
        await expect(dialog).toHaveCount(0, { timeout: 5000 });

        await openTocFromAnywhere(page);
        const arcade2ShelfCard = page.locator('li.fb-hub-vol2-item', {
          has: page.locator('button[data-open-volume="arcade2"]'),
        }).first();
        await expect(arcade2ShelfCard, '[390x844 Vol 1 Gallery] Arcade II bottom shelf card visible').toBeVisible({
          timeout: 6000,
        });
        const arcade2ShelfText = (await arcade2ShelfCard.innerText()) ?? '';
        expect(
          arcade2ShelfText,
          '[390x844] Arcade II bottom shelf card must NEVER say "across all five clockwork classics"',
        ).not.toMatch(/across all five clockwork classics/i);
        expect(
          arcade2ShelfText,
          '[390x844] Arcade II bottom shelf card must accurately describe 9 logic & word presses',
        ).toMatch(/Nine classic|115|116/i);

        // Switch into Arcade II Gallery and verify its header + cards never say "across all five clockwork classics"
        await arcade2ShelfCard.locator('button[data-open-volume="arcade2"]').click();
        await expect(page.locator('.fb-toc-title')).toContainText(/Brass Arcade II/i, { timeout: 6000 });
        const arcade2HeadingAndCards = await page.evaluate(() => {
          const header = document.querySelector<HTMLElement>('.fb-toc-header')?.innerText ?? '';
          const cards = Array.from(document.querySelectorAll<HTMLElement>('button.fb-hub-card'))
            .map((el) => el.innerText)
            .join('\n');
          return `${header}\n${cards}`;
        });
        expect(
          arcade2HeadingAndCards,
          '[390x844 Arcade II Gallery] Header & cards must NEVER say "across all five clockwork classics"',
        ).not.toMatch(/across all five clockwork classics/i);

        assertZeroErrors(bag, 'S4-PASS31-KEEPSAKE-AND-SHELF');
      } finally {
        await context.close();
      }
    }
  });
});
