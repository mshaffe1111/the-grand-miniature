import { expect, test, type Page } from '@playwright/test';

/**
 * Sprint 5 Unmocked 6-Volume Launch Certification E2E Suite (`[S5-VOL4-6VOL-LIVE]`).
 *
 * ZERO `page.route` mocking and ZERO `test.skip` anywhere in this file:
 * - `[S5-LAUNCH-6VOL-COLD]`: Cold 6-volume boot (`vol1..04`, `arcade`, `arcade2`),
 *   zero console/page/HTTP 4xx/5xx errors, symmetrical `3x2` >= 44px 6-volume shelf
 *   with 0px glyph clipping on `360x660` & `390x844`, all 6 covers + all 16 Vol. 4 thumbs live.
 * - `[S5-LAUNCH-VOL4-16PAGES]`: Walks all 16 pages of Issue No. 04 (*The Midnight Express Dining Car*)
 *   across all 4 priority viewports (`390x844`, `360x660`, `844x390`, `1280x800`), with deep locks on
 *   Locomotive Coloring (`v4-p03`), Murdle (`v4-p07`), Maître d' Hangman (`v4-p14`), and Caboose Spot-Diff (`v4-p15`).
 * - `[S5-PASS34-LOCK]`: Locks Pass 34 (`v3-p04` 844x390 Nonogram `"8×8"` + `"Brass Gramophone Horn"`
 *   breathing room & `v3-p07` 1280x800 Desktop Case Dossier live sync across replay cases),
 *   `Arcade II` 268-board compilation, and all 36 Collector Stamps (`award-33..36`, zero vault spoilers).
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

  expect(metrics.docOverflowX, `[${vp.name}][${label}] document overflowX`).toBeLessThanOrEqual(2);
  expect(metrics.bodyOverflowX, `[${vp.name}][${label}] body overflowX`).toBeLessThanOrEqual(2);
  expect(metrics.badInputs, `[${vp.name}][${label}] zero native OS keyboard inputs`).toEqual([]);
  expect(metrics.emptySrcImgs, `[${vp.name}][${label}] zero empty <img src="">`).toEqual([]);
  expect(metrics.brokenImgs, `[${vp.name}][${label}] all visible <img> plates loaded`).toEqual([]);
  expect(metrics.collapsedCanvases, `[${vp.name}][${label}] zero collapsed <canvas>`).toEqual([]);
  expect(metrics.stageW, `[${vp.name}][${label}] stage width > 200px`).toBeGreaterThan(200);
  expect(metrics.stageH, `[${vp.name}][${label}] stage height > 140px`).toBeGreaterThan(140);
}

test.describe('Sprint 5 Unmocked 6-Volume Launch Certification [S5-VOL4-6VOL-LIVE]', () => {
  test('[S5-LAUNCH-6VOL-COLD] Cold 6-volume boot (vol1..04, arcade, arcade2), symmetrical 3x2 >=44px shelf with 0px glyph clip (360/390), all 6 covers & 16 Vol. 4 thumbs live', async ({
    browser,
  }) => {
    test.setTimeout(90_000);

    for (const vp of [VIEWPORTS[0]!, VIEWPORTS[1]!]) {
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

        // 1. Verify library.json publishes all Sprint 5 baseline volumes (vol1..vol4, arcade, arcade2) + any newer issues in ascending order
        const library = await fetchJsonStrict<{ volumes: LibraryVolumeEntry[] }>(page, './puzzles/library.json');
        const liveIds = library.volumes.filter((v) => v.published !== false).map((v) => v.volumeId);
        for (const reqId of ['vol1', 'vol2', 'vol3', 'vol4', 'arcade', 'arcade2']) {
          expect(liveIds, `[${vp.name}] library.json must publish ${reqId}`).toContain(reqId);
        }
        expect(liveIds.slice(-2), `[${vp.name}] arcade & arcade2 must trail issues`).toEqual([
          'arcade',
          'arcade2',
        ]);

        // Verify live paper-grain texture (supports Sprint 6 WebP upgrade OR PNG fallback)
        const liveGrainUrl = await page.evaluate(() => {
          const v = getComputedStyle(document.documentElement).getPropertyValue('--paper-grain-url').trim();
          const m = v.match(/url\(["']?([^"')]+)["']?\)/);
          return m ? m[1] : './assets/textures/paper-grain.webp';
        });
        await assertImageAssetLive(page, liveGrainUrl, 'paper-grain');

        // 2. Verify >=44px volume shelf with ZERO glyph clipping (3x2 grid for 6 vols; two-tier rail for 7+ vols)
        const shelfMetrics = await page.evaluate(() => {
          const vw = window.innerWidth;
          const switcher = document.querySelector<HTMLElement>('.fb-cover-volume-switcher');
          const isTwoTier = switcher?.getAttribute('data-two-row-shelf') === 'true';
          const tabs = Array.from(
            document.querySelectorAll<HTMLButtonElement>('.fb-cover-volume-switcher .fb-volume-tab'),
          );
          const rows = new Map<number, number>();
          const violations: string[] = [];
          for (const t of tabs) {
            const vid = t.getAttribute('data-volume-id') ?? '?';
            const r = t.getBoundingClientRect();
            const rowBucket = Math.round(r.top / 20);
            rows.set(rowBucket, (rows.get(rowBucket) ?? 0) + 1);
            if (r.height < 43.5) {
              violations.push(`${vid} height=${r.height.toFixed(1)}px (< 44px)`);
            }
            const inScrollRail = Boolean(t.closest('.fb-volume-tier-issues'));
            if (!inScrollRail && (r.left < -1 || r.right > vw + 1)) {
              violations.push(`${vid} clipped horizontally [${r.left.toFixed(1)}..${r.right.toFixed(1)}] vs vw=${vw}`);
            }
            if (t.scrollWidth > t.clientWidth + 2) {
              violations.push(`${vid} text/glyph overflow scrollW=${t.scrollWidth} > clientW=${t.clientWidth}`);
            }
            const copy = t.querySelector<HTMLElement>('.fb-volume-tab-copy');
            if (copy && copy.scrollWidth > copy.clientWidth + 2) {
              violations.push(`${vid} copy clipped scrollW=${copy.scrollWidth} > clientW=${copy.clientWidth}`);
            }
          }
          const rowCounts = Array.from(rows.entries())
            .sort((a, b) => a[0] - b[0])
            .map((e) => e[1]);
          return { count: tabs.length, isTwoTier, rowCounts, violations };
        });

        expect(shelfMetrics.count, `[${vp.name}] >= 6 cover volume tabs rendered`).toBeGreaterThanOrEqual(6);
        if (shelfMetrics.count === 6 && !shelfMetrics.isTwoTier) {
          expect(shelfMetrics.rowCounts, `[${vp.name}] 6-volume shelf must lay out as symmetrical 3x2 grid`).toEqual([
            3, 3,
          ]);
        }
        expect(shelfMetrics.violations, `[${vp.name}] volume shelf >=44px & zero clip`).toEqual([]);

        // 3. Cycle all 6 covers and verify each cover art loads cleanly (naturalWidth >= 1024)
        for (const vid of liveIds) {
          await selectVolumeFromCover(page, vid);
          const coverImg = page.locator('.fb-cover-art-img').first();
          await expect(coverImg, `[${vp.name}][${vid}] Cover art visible`).toBeVisible({ timeout: 8000 });
          const imgOk = await coverImg.evaluate((el) => {
            const img = el as HTMLImageElement;
            return {
              complete: img.complete,
              nw: img.naturalWidth,
              nh: img.naturalHeight,
              src: img.currentSrc || img.getAttribute('src') || '',
            };
          });
          expect(imgOk.complete && imgOk.nw >= 1024, `[${vp.name}][${vid}] Cover naturalWidth>=1024 (${JSON.stringify(imgOk)})`).toBe(true);
        }

        // 4. Open Vol. 4 Gallery and verify all 16 cards & 16 thumbnails load cleanly
        await selectVolumeFromCover(page, 'vol4');
        const vol4Manifest = await fetchJsonStrict<VolumeManifestJson>(page, './puzzles/vol4/manifest.json');
        expect(vol4Manifest.pages.length, 'Vol. 4 manifest must have 16 pages').toBe(16);

        await openTocFromAnywhere(page);
        const cards = page.locator('.fb-toc button.fb-hub-card');
        await expect(cards, `[${vp.name}] Vol. 4 Gallery renders all 16 puzzle cards`).toHaveCount(16, {
          timeout: 10000,
        });

        await page.evaluate(async () => {
          const imgs = Array.from(document.querySelectorAll<HTMLImageElement>('.fb-toc button.fb-hub-card img'));
          for (const img of imgs) {
            img.scrollIntoView({ behavior: 'instant', block: 'nearest' });
            if (!img.complete) {
              await new Promise((resolve) => {
                img.addEventListener('load', resolve, { once: true });
                img.addEventListener('error', resolve, { once: true });
                setTimeout(resolve, 4000);
              });
            }
          }
        });

        const thumbAudit = await page.evaluate(() => {
          const imgs = Array.from(document.querySelectorAll<HTMLImageElement>('.fb-toc button.fb-hub-card img'));
          return {
            count: imgs.length,
            broken: imgs.filter((i) => !i.complete || i.naturalWidth === 0).map((i) => i.getAttribute('src') ?? ''),
          };
        });
        expect(thumbAudit.count, `[${vp.name}] Vol. 4 Gallery renders 16 thumbnails`).toBe(16);
        expect(thumbAudit.broken, `[${vp.name}] Vol. 4 Gallery thumbnails all loaded`).toEqual([]);

        assertZeroErrors(bag, `S5-LAUNCH-6VOL-COLD:${vp.name}`);
      } finally {
        await context.close();
      }
    }
  });

  test('[S5-LAUNCH-VOL4-16PAGES] Issue No. 04 (Midnight Express Dining Car) all 16 pages pass 4 viewports + deep locks on Locomotive, Murdle, Hangman (jewels) & Caboose Spot-Diff', async ({
    browser,
  }) => {
    test.setTimeout(180_000);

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
        await selectVolumeFromCover(page, 'vol4');

        const manifest = await fetchJsonStrict<VolumeManifestJson>(page, './puzzles/vol4/manifest.json');
        expect(manifest.pages.length).toBe(16);

        for (const pg of manifest.pages) {
          await openPageByPuzzleIdOrTitle(page, pg.puzzleId, pg.shortTitle);
          await assertLaunchPageInvariants(page, vp, pg.puzzleId);

          // Deep lock: v4-p03 Locomotive Dot-to-Dot + Coloring
          if (pg.puzzleId === 'v4-p03-dot-to-dot-locomotive' && vp.name === 'portrait_390x844') {
            const locoJson = await fetchJsonStrict<{
              dots: unknown[];
              coloringPlate: { regions: Array<{ id: number }>; regionMapUrl: string };
            }>(page, './puzzles/vol4/v4-p03-dot-to-dot-locomotive.json');
            expect(locoJson.dots.length, 'v4-p03 Locomotive dots === 36').toBe(36);
            expect(
              locoJson.coloringPlate.regions.length,
              'v4-p03 Locomotive per-panel regions >= 45 (zero merged super-blobs)',
            ).toBeGreaterThanOrEqual(45);
            await assertImageAssetLive(page, locoJson.coloringPlate.regionMapUrl, 'vol4-locomotive-region-map');
          }

          // Deep lock: v4-p07 Mini Murdle non-empty shortLabels + 844x390 Clues zero overlap
          if (pg.puzzleId === 'v4-p07-murdle') {
            const murdleJson = await fetchJsonStrict<{
              suspects: Array<{ shortLabel?: string; blurb?: string }>;
              items: Array<{ shortLabel?: string; blurb?: string }>;
              locations: Array<{ shortLabel?: string; blurb?: string }>;
            }>(page, './puzzles/vol4/v4-p07-murdle.json');
            for (const arr of [murdleJson.suspects, murdleJson.items, murdleJson.locations]) {
              for (const entry of arr) {
                expect((entry.shortLabel ?? '').trim().length, 'v4-p07 Murdle shortLabel non-empty').toBeGreaterThan(0);
                expect((entry.blurb ?? '').trim().length, 'v4-p07 Murdle blurb non-empty').toBeGreaterThan(0);
              }
            }
            if (vp.name === 'landscape_844x390') {
              const clueViolations = await page.evaluate(() => {
                const intro = document.querySelector<HTMLElement>('[data-murdle-intro="true"]');
                const clues = Array.from(document.querySelectorAll<HTMLElement>('[data-murdle-clue-item="true"]'));
                const out: string[] = [];
                if (!intro || clues.length < 2) return ['missing intro or clues'];
                const ir = intro.getBoundingClientRect();
                const c0 = clues[0]!.getBoundingClientRect();
                if (ir.bottom > c0.top + 1) out.push(`intro overlaps clue0 (${ir.bottom} > ${c0.top})`);
                for (let i = 0; i < clues.length - 1; i += 1) {
                  const a = clues[i]!.getBoundingClientRect();
                  const b = clues[i + 1]!.getBoundingClientRect();
                  if (a.bottom > b.top + 1) out.push(`clue[${i}] overlaps clue[${i + 1}]`);
                }
                return out;
              });
              expect(clueViolations, '[844x390 v4-p07] Zero Murdle Clues vertical overlap').toEqual([]);
            }
          }

          // Deep lock: v4-p14 Maître d' Hangman uses emerald jewels copy (NEVER "bolts" or "octopus"!)
          if (pg.puzzleId === 'v4-p14-hangman' && vp.name === 'portrait_390x844') {
            const pageAndStripText = await page.evaluate(() => {
              const strip = document.querySelector<HTMLElement>('.fb-context-strip')?.innerText ?? '';
              const frame = document.querySelector<HTMLElement>('.fb-page-frame')?.innerText ?? '';
              return `${strip}\n${frame}`;
            });
            expect(pageAndStripText, '[v4-p14] Must use Vol. 4 emerald jewel theme copy').toMatch(/jewel/i);
            expect(pageAndStripText, '[v4-p14] Must NEVER bleed Vol. 1 "bolts" copy').not.toMatch(/\bbolts?\b/i);
            expect(pageAndStripText, '[v4-p14] Must NEVER bleed "octopus" copy').not.toMatch(/octopus/i);

            // Trigger 6 misses on "OFF THE RAILS" (Z, Q, X, J, K, V) -> verify Dining Car no-spoiler loss copy
            for (const miss of ['Z', 'Q', 'X', 'J', 'K', 'V']) {
              await page.locator(`.fb-qwerty button[data-key="${miss}"]`).first().click();
            }
            await expect(page.locator('.fb-page-frame button', { hasText: /Try Again/i }).first()).toBeVisible({
              timeout: 6000,
            });
            const lossText = await page.evaluate(() => {
              const strip = document.querySelector<HTMLElement>('.fb-context-strip')?.innerText ?? '';
              const frame = document.querySelector<HTMLElement>('.fb-page-frame')?.innerText ?? '';
              return `${strip}\n${frame}`;
            });
            expect(lossText, '[v4-p14 loss] Zero "bolts" bleed on loss').not.toMatch(/\bbolts?\b/i);
            expect(lossText, '[v4-p14 loss] Zero "octopus" bleed on loss').not.toMatch(/octopus/i);
            expect(lossText, '[v4-p14 loss] Never reveals secret phrase on loss').not.toMatch(/OFF THE RAILS/i);
          }

          // Deep lock: v4-p15 Caboose Spot-the-Difference twin 1600x1000 plates + 9:00 clock copy
          if (pg.puzzleId === 'v4-p15-spot-diff' && vp.name === 'portrait_390x844') {
            const sdJson = await fetchJsonStrict<{
              imageAUrl: string;
              imageBUrl: string;
              imageWidth: number;
              imageHeight: number;
              targets: Array<{ id: string; label: string; caption: string }>;
            }>(page, './puzzles/vol4/v4-p15-spot-diff.json');
            expect(sdJson.imageWidth).toBe(1600);
            expect(sdJson.imageHeight).toBe(1000);
            expect(sdJson.targets.length).toBe(10);
            await assertImageAssetLive(page, sdJson.imageAUrl, 'vol4-caboose-a');
            await assertImageAssetLive(page, sdJson.imageBUrl, 'vol4-caboose-b');
            const clockTarget = sdJson.targets.find((t) => t.id === 'cab-clock-hands');
            expect(clockTarget, 'v4-p15 must include cab-clock-hands').toBeTruthy();
            expect(
              `${clockTarget!.label} ${clockTarget!.caption}`,
              'v4-p15 clock copy must accurately say 9:00 (not 8:00)',
            ).not.toMatch(/8:00|Eight-O'Clock/i);
          }
        }

        assertZeroErrors(bag, `S5-LAUNCH-VOL4-16PAGES:${vp.name}`);
      } finally {
        await context.close();
      }
    }
  });

  test('[S5-PASS34-LOCK] Pass 34 locks (v3-p04 844x390 Nonogram 8x8 & Brass Gramophone Horn breathing room + v3-p07 1280x800 Desktop Case Dossier sync), Arcade II 268 boards & 36 Collector Stamps', async ({
    browser,
  }) => {
    test.setTimeout(120_000);

    // ── 1. Pass 34A: v3-p04 Nonogram at 844x390 solved: left "8×8" unclipped & right Brass Gramophone Horn breathing room ──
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
        await openPageByPuzzleIdOrTitle(page, 'v3-p04-nonogram', 'Nonogram');

        const nonoJson = await fetchJsonStrict<{ rows: number; cols: number; solution: number[][] }>(
          page,
          './puzzles/vol3/v3-p04-nonogram.json',
        );
        const gridBox = await page.locator('.fb-page-frame div').evaluateAll((els) => {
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
        expect(gridBox, '[844x390 v3-p04] Nonogram 8x8 grid bounding box found').not.toBeNull();
        const cellW = (gridBox!.width - 4) / nonoJson.cols;
        const cellH = (gridBox!.height - 4) / nonoJson.rows;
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
        await expect(ribbon, '[844x390 v3-p04] completion ribbon visible').toBeVisible({ timeout: 8000 });
        await ribbon.locator('button', { hasText: /Admire Page/i }).click();
        await expect(ribbon).toHaveCount(0, { timeout: 5000 });

        const nonoMetrics = await page.evaluate(() => {
          const host = document.querySelector<HTMLElement>('.fb-stage-canvas-host');
          const hr = host?.getBoundingClientRect() ?? null;
          const allEls = Array.from(document.querySelectorAll<HTMLElement>('.fb-page-frame *'));
          const corner8x8 = allEls.find((el) => el.children.length === 0 && /^\s*8×8\s*$/.test(el.textContent ?? ''));
          const cr = corner8x8?.getBoundingClientRect() ?? null;
          const solvedCol = document.querySelector<HTMLElement>('[data-nonogram-solved-col="true"]');
          const sr = solvedCol?.getBoundingClientRect() ?? null;
          return {
            hostLeft: hr ? Math.round(hr.left * 10) / 10 : 0,
            hostRight: hr ? Math.round(hr.right * 10) / 10 : window.innerWidth,
            found8x8: Boolean(cr),
            cornerLeft: cr ? Math.round(cr.left * 10) / 10 : -999,
            cornerTop: cr ? Math.round(cr.top * 10) / 10 : -999,
            foundSolvedCol: Boolean(sr),
            solvedColText: (solvedCol?.innerText ?? '').trim(),
            solvedColLeft: sr ? Math.round(sr.left * 10) / 10 : -999,
            solvedColRight: sr ? Math.round(sr.right * 10) / 10 : 9999,
            solvedColBottom: sr ? Math.round(sr.bottom * 10) / 10 : 9999,
            vh: window.innerHeight,
          };
        });

        expect(nonoMetrics.found8x8, '[844x390 v3-p04] Corner "8×8" badge visible').toBe(true);
        expect(
          nonoMetrics.cornerLeft,
          `[844x390 v3-p04] Corner "8×8" left (${nonoMetrics.cornerLeft}) >= hostLeft (${nonoMetrics.hostLeft})`,
        ).toBeGreaterThanOrEqual(nonoMetrics.hostLeft - 1);
        expect(nonoMetrics.foundSolvedCol, '[844x390 v3-p04] Solved caption column visible').toBe(true);
        expect(nonoMetrics.solvedColText, '[844x390 v3-p04] Shows Brass Gramophone Horn reveal').toMatch(
          /Brass Gramophone/i,
        );
        expect(
          nonoMetrics.solvedColRight,
          `[844x390 v3-p04] Right caption column (${nonoMetrics.solvedColRight}) <= hostRight (${nonoMetrics.hostRight}) with breathing room`,
        ).toBeLessThanOrEqual(nonoMetrics.hostRight - 2);
        expect(nonoMetrics.solvedColBottom, '[844x390 v3-p04] Solved column inside 390px height').toBeLessThanOrEqual(
          nonoMetrics.vh + 1,
        );

        assertZeroErrors(bag, 'S5-PASS34A-NONOGRAM-844');
      } finally {
        await context.close();
      }
    }

    // ── 2. Pass 34B: v3-p07 Murdle at 1280x800 Desktop — Case Dossier dynamically syncs to active replay case! ──
    {
      const vp = VIEWPORTS[3]!; // 1280x800 Desktop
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
        await openPageByPuzzleIdOrTitle(page, 'v3-p07-murdle', 'Murdle');

        const ledger = page.locator('.fb-desktop-field-ledger[aria-label="Case Dossier Clues"]').first();
        await expect(ledger, '[1280x800 v3-p07] Desktop Case Dossier ledger visible').toBeVisible({ timeout: 8000 });
        const initialTitle = ((await ledger.locator('.fb-field-ledger-title').innerText()) ?? '').trim();
        const initialClue0 = ((await ledger.locator('.fb-field-ledger-list li').first().innerText()) ?? '').trim();

        // Live-solve Case #01 via Make Accusation using v3-p07-murdle.json solution
        const mJson = await fetchJsonStrict<{
          culpritSuspectId: string;
          suspects: Array<{ id: string; name: string; shortLabel?: string }>;
          items: Array<{ id: string; name: string; shortLabel?: string }>;
          locations: Array<{ id: string; name: string; shortLabel?: string }>;
          solution: Record<string, { itemId: string; locationId: string }>;
        }>(page, './puzzles/vol3/v3-p07-murdle.json');
        const sol = mJson.solution[mJson.culpritSuspectId]!;
        const sObj = mJson.suspects.find((x) => x.id === mJson.culpritSuspectId)!;
        const iObj = mJson.items.find((x) => x.id === sol.itemId)!;
        const lObj = mJson.locations.find((x) => x.id === sol.locationId)!;

        await page.locator('button[role="tab"]', { hasText: /Make Accusation/i }).first().click();
        await page.locator('.fb-page-frame button', { hasText: new RegExp(sObj.shortLabel || sObj.name, 'i') }).first().click();
        await page.locator('.fb-page-frame button', { hasText: new RegExp(iObj.shortLabel || iObj.name, 'i') }).first().click();
        await page.locator('.fb-page-frame button', { hasText: new RegExp(lObj.shortLabel || lObj.name, 'i') }).first().click();
        await page.locator('.fb-page-frame button', { hasText: /Accuse|Submit/i }).first().click();

        const ribbon = page.locator('.fb-completion-ribbon');
        await expect(ribbon, '[1280x800 v3-p07] completion ribbon visible').toBeVisible({ timeout: 8000 });
        await ribbon.locator('button', { hasText: /Admire Page/i }).click();
        await expect(ribbon).toHaveCount(0, { timeout: 5000 });

        // Advance to Next Case -> verify Desktop Case Dossier dynamically syncs!
        const nextCaseBtn = page.locator('.fb-page-frame button', { hasText: /Next Case/i }).first();
        await expect(nextCaseBtn, '[1280x800 v3-p07] Next Case button visible').toBeVisible({ timeout: 6000 });
        await nextCaseBtn.click();
        await page.waitForTimeout(350);

        const nextTitle = ((await ledger.locator('.fb-field-ledger-title').innerText()) ?? '').trim();
        const nextClue0 = ((await ledger.locator('.fb-field-ledger-list li').first().innerText()) ?? '').trim();
        expect(
          nextTitle !== initialTitle || nextClue0 !== initialClue0,
          `[1280x800 v3-p07] Desktop Case Dossier must sync dynamically on Next Case (before="${initialTitle}" / "${initialClue0}", after="${nextTitle}" / "${nextClue0}")`,
        ).toBe(true);

        assertZeroErrors(bag, 'S5-PASS34B-MURDLE-DESKTOP-SYNC');
      } finally {
        await context.close();
      }
    }

    // ── 3. Arcade II 268-board count + 36 Collector Stamps (award-33..36, ST-12 spoiler-free) ──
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
        await waitForCoverReady(page);

        // Verify Arcade II compiled total === 268 boards across all 9 locked classics
        const a2Man = await fetchJsonStrict<VolumeManifestJson>(page, './puzzles/arcade2/manifest.json');
        expect(a2Man.pages.length).toBe(9);
        let totalBoards = 0;
        for (const pg of a2Man.pages) {
          const pack = await fetchJsonStrict<{ boards?: unknown[] }>(page, pg.dataUrl);
          totalBoards += Array.isArray(pack.boards) ? pack.boards.length : 0;
        }
        expect(totalBoards, 'Brass Arcade Vol. 2 total compiled boards must be >= 268').toBeGreaterThanOrEqual(268);

        // Open Keepsake Drawer and verify 36 total Collector Stamps (12 Issue 1 + 24 Almanac & Arcade incl. award-33..36)
        await page.locator('.fb-cover button', { hasText: /Keepsake/i }).first().click();
        const dialog = page.getByRole('dialog');
        await expect(dialog).toBeVisible({ timeout: 8000 });

        const issue1Count = await dialog.locator('button.fb-award-plaque').count();
        expect(issue1Count, 'Issue No. 01 collector tab has 12 stamps').toBe(12);

        await dialog.locator('[data-testid="awards-tab-omnibus"]').click();
        const omnibusCount = await dialog.locator('button.fb-award-plaque').count();
        expect(
          omnibusCount,
          'Almanac & Arcade collector tab has >= 24 stamps (36+ total across Sprint 5/6+)',
        ).toBeGreaterThanOrEqual(24);

        for (const id of [
          'award-33-express-conductor',
          'award-34-dining-car-vault',
          'award-35-art-deco-plate-artist',
          'award-36-express-hawkeye',
        ]) {
          const plaque = dialog.locator(`button.fb-award-plaque[data-award-id="${id}"]`);
          await expect(plaque, `Sprint 5 stamp ${id} visible`).toBeVisible({ timeout: 5000 });
          // Tap to reveal visible criteria slip and assert zero vault-password spoiler ("RAILS")
          await plaque.click();
          const slipText = ((await dialog.locator('[data-testid="award-detail-caption"]').innerText()) ?? '').trim();
          expect(slipText.length, `Stamp ${id} visible criteria non-empty`).toBeGreaterThanOrEqual(10);
          expect(slipText, `Stamp ${id} must NEVER spoil Vol. 4 vault password RAILS`).not.toMatch(/\bRAILS\b/);
        }

        assertZeroErrors(bag, 'S5-PASS34-ARCADE268-STAMPS36');
      } finally {
        await context.close();
      }
    }
  });

  test('[S5-PASS38-BOARDID-NO-BLEED] Arcade II 1bee2c7 append-only board IDs (116/116 verbatim) + mismatched boardId localStorage save on a14-brass-nurikabe discards stale coordinates cleanly', async ({
    browser,
  }) => {
    test.setTimeout(60_000);

    // Exact Sprint 4 Gold Master (1bee2c7) board ID prefixes for all 9 Brass Arcade Vol. 2 classics (0..11, and 0..19 for a07)
    const SPRINT4_1BEE2C7_ARCADE2_PREFIXES: Record<string, string[]> = {
      'a06-brass-filigree.json': [
        'bf-01-escapement-ring',
        'bf-02-brass-locket',
        'bf-03-pendulum-knot',
        'bf-09-pocket-watch-loop',
        'bf-04-chronometer-band',
        'bf-05-watchmakers-crest',
        'bf-06-mainspring-coil',
        'bf-10-balance-wheel',
        'bf-07-tourbillon-weave',
        'bf-08-grand-filigree',
        'bf-11-crown-filigree',
        'bf-12-sovereign-loop',
      ],
      'a07-golden-thread.json': [
        'gt-01-coffee-bar',
        'gt-02-clockmakers-bench',
        'gt-03-harbor-lights',
        'gt-04-jazz-club',
        'gt-05-dining-car',
        'gt-06-botanical-conservatory',
        'gt-07-farmers-market',
        'gt-08-stargazers-roof',
        'gt-09-alpine-chalet',
        'gt-10-sweet-confection',
        'gt-11-sleuth-dossier',
        'gt-12-atelier-easel',
        'gt-13-sunday-brunch',
        'gt-14-antique-bookshop',
        'gt-15-coastal-boardwalk',
        'gt-16-midnight-jazz',
        'gt-17-botanical-apothecary',
        'gt-18-world-cuisines',
        'gt-19-autumn-orchard',
        'gt-20-grand-architecture',
      ],
      'a08-brass-kakuro.json': [
        'bk-01-brass-ledger',
        'bk-02-counterweight-square',
        'bk-03-watchmakers-tally',
        'bk-09-teller-slip',
        'bk-04-chronometer-ledger',
        'bk-05-foundry-step',
        'bk-06-gilded-crossbeam',
        'bk-10-stepped-vault',
        'bk-07-horologists-balance',
        'bk-08-grand-treasury',
        'bk-11-butterfly-ledger',
        'bk-12-sovereign-sums',
      ],
      'a09-lantern-tents.json': [
        'lt-01-pine-clearing',
        'lt-02-lantern-grove',
        'lt-03-birch-meadow',
        'lt-09-cedar-meadow',
        'lt-04-cedar-terrace',
        'lt-05-timber-ridge',
        'lt-06-firefly-glade',
        'lt-10-spruce-hollow',
        'lt-07-alpine-encampment',
        'lt-08-grand-campground',
        'lt-11-alpine-ridge',
        'lt-12-sovereign-pines',
      ],
      'a10-clockwork-skyscrapers.json': [
        'cs-01-belfry-row',
        'cs-02-clocktower-quad',
        'cs-03-brass-skyline',
        'cs-09-lantern-row',
        'cs-04-observatory-spires',
        'cs-05-guildhall-towers',
        'cs-06-chronometer-peaks',
        'cs-10-foundry-spires',
        'cs-07-cathedral-horizon',
        'cs-08-grand-skyline',
        'cs-11-observatory-ridge',
        'cs-12-sovereign-skyline',
      ],
      'a11-starlight-battle.json': [
        'sb-01-brass-sextant',
        'sb-02-equinox-glass',
        'sb-09-vesper-ring',
        'sb-10-polar-arc',
        'sb-03-twilight-orrery',
        'sb-04-celestial-vault',
        'sb-05-meridian-chart',
        'sb-06-zodiac-plate',
        'sb-07-ecliptic-dome',
        'sb-08-grand-astrolabe',
        'sb-11-apogee-vault',
        'sb-12-sovereign-cosmos',
      ],
      'a12-clockwork-tectonic.json': [
        'ct-01-brass-plates',
        'ct-02-quartz-seams',
        'ct-03-watch-facets',
        'ct-09-amber-facets',
        'ct-04-gearbox-strata',
        'ct-05-foundry-tiles',
        'ct-06-compass-mosaic',
        'ct-10-escapement-slabs',
        'ct-07-cathedral-vaults',
        'ct-08-grand-tectonic',
        'ct-11-citadel-strata',
        'ct-12-sovereign-tectonic',
      ],
      'a13-brass-hitori.json': [
        'bh-01-brass-stamp',
        'bh-02-typeset-tray',
        'bh-03-walnut-press',
        'bh-09-proof-tray',
        'bh-04-chronicle-sheet',
        'bh-05-galley-ledger',
        'bh-06-inkwell-grid',
        'bh-10-linotype-sheet',
        'bh-07-folio-proof',
        'bh-08-grand-hitori',
        'bh-11-broadsheet-block',
        'bh-12-sovereign-hitori',
      ],
      'a14-brass-nurikabe.json': [
        'bn-01-brass-atoll',
        'bn-02-tidal-ledger',
        'bn-03-lantern-shoals',
        'bn-09-harbor-islets',
        'bn-04-channel-chart',
        'bn-05-canal-folio',
        'bn-06-brass-archipelago',
        'bn-10-mariner-cove',
        'bn-07-grand-estuary',
        'bn-08-royal-nurikabe',
        'bn-11-soundings-folio',
        'bn-12-sovereign-atoll',
      ],
    };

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

      // 1. Verify all 9 Arcade II packs preserve Sprint 4 1bee2c7 board IDs 100% verbatim (append-only)
      let board2Size = 5;
      for (const [fileName, expectedPrefix] of Object.entries(SPRINT4_1BEE2C7_ARCADE2_PREFIXES)) {
        const pack = await fetchJsonStrict<{
          boards: Array<{ id: string; size?: number }>;
        }>(page, `./puzzles/arcade2/${fileName}`);
        const actualPrefix = pack.boards.slice(0, expectedPrefix.length).map((b) => b.id);
        expect(
          actualPrefix,
          `[PASS38] ${fileName} indices 0..${expectedPrefix.length - 1} must match Sprint 4 1bee2c7 verbatim`,
        ).toEqual(expectedPrefix);
        if (fileName === 'a14-brass-nurikabe.json' && pack.boards[1]?.size) {
          board2Size = pack.boards[1].size;
        }
      }

      // 2. Seed mismatched boardId save on a14-brass-nurikabe (replayIndex: 1, boardId: 'wrong-old-board', polluted marks)
      await page.evaluate((size) => {
        window.localStorage.clear();
        const pollutedMarks = Array.from({ length: size }, () => Array(size).fill(1));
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
                  boardId: 'wrong-old-board',
                  marks: pollutedMarks,
                  tool: 'water',
                  hintsUsed: 0,
                  undoStack: [],
                  redoStack: [],
                },
              },
            },
          }),
        );
      }, board2Size);

      await page.reload({ waitUntil: 'networkidle' });
      await waitForCoverReady(page);
      await selectVolumeFromCover(page, 'arcade2');
      await openPageByPuzzleIdOrTitle(page, 'a14-brass-nurikabe', 'Brass Nurikabe');

      await expect(page.locator('[data-testid="brass-nurikabe-stage"]')).toBeVisible({ timeout: 8000 });
      const nurikabeCounts = await page.evaluate(() => {
        const water = document.querySelectorAll('[data-nurikabe-cell][data-mark="water"]').length;
        const dot = document.querySelectorAll('[data-nurikabe-cell][data-mark="dot"]').length;
        const open = document.querySelectorAll('[data-nurikabe-cell][data-mark="open"]').length;
        const clue = document.querySelectorAll('[data-nurikabe-cell][data-mark="clue"]').length;
        const strip = document.querySelector<HTMLElement>('.fb-context-strip')?.innerText ?? '';
        return { water, dot, open, clue, strip };
      });

      expect(nurikabeCounts.clue, '[PASS38] Board #2 rendered valid clue cells').toBeGreaterThan(0);
      expect(nurikabeCounts.open, '[PASS38] Board #2 rendered clean open cells').toBeGreaterThan(0);
      expect(
        nurikabeCounts.water,
        '[PASS38] Mismatched boardId save must discard stale water cells (0 bled onto Board #2)',
      ).toBe(0);
      expect(
        nurikabeCounts.dot,
        '[PASS38] Mismatched boardId save must discard stale dot cells (0 bled onto Board #2)',
      ).toBe(0);

      assertZeroErrors(bag, 'S5-PASS38-BOARDID-NO-BLEED');
    } finally {
      await context.close();
    }
  });

  test('[S5-PASS41-COLOR-COPY-CLIP-LOCK] Round 40/41A/41B/41C locks: 6-tab order, Keepsake scroll Close & 268 copy, Vol. 04 p.04/p.10/p.16 zero Vol. 1 bleed, p.09 8 clues, p.10 solved zero clip (360/844), p.14 Card 5 single-line & 5 Bonus CTA, p.16 zoom->360 centering, and p.03 Free Color >=44px swatches & stroke survival', async ({
    browser,
  }) => {
    test.setTimeout(210_000);

    const vp = VIEWPORTS[0]!; // 390x844 Flagship Mobile Portrait
    const context = await browser.newContext({
      viewport: { width: vp.width, height: vp.height },
      isMobile: vp.isMobile,
      hasTouch: vp.hasTouch,
      deviceScaleFactor: vp.deviceScaleFactor,
    });
    const page = await context.newPage();
    const bag = attachErrorListeners(page);

    const readPaintedPixels = async (): Promise<number> =>
      page.evaluate(() => {
        const canvases = Array.from(document.querySelectorAll<HTMLCanvasElement>('.fb-page-frame canvas')).filter(
          (c) => {
            const s = window.getComputedStyle(c);
            const r = c.getBoundingClientRect();
            return s.display !== 'none' && s.visibility !== 'hidden' && r.width >= 100 && r.height >= 100;
          },
        );
        const canvas = canvases[0];
        if (!canvas || canvas.width === 0 || canvas.height === 0) return -1;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return -1;
        const { data, width, height } = ctx.getImageData(0, 0, canvas.width, canvas.height);
        // Sample every 2nd pixel in x & y for fast deterministic pixel count (non-blank painted pigment)
        let count = 0;
        for (let y = 0; y < height; y += 2) {
          const row = y * width * 4;
          for (let x = 0; x < width; x += 2) {
            const i = row + x * 4;
            const a = data[i + 3] ?? 0;
            if (a <= 20) continue;
            const dr = Math.abs((data[i] ?? 0) - 247);
            const dg = Math.abs((data[i + 1] ?? 0) - 243);
            const db = Math.abs((data[i + 2] ?? 0) - 233);
            if (dr + dg + db > 24) count += 1;
          }
        }
        return count;
      });

    try {
      await page.goto('./', { waitUntil: 'networkidle' });
      await page.evaluate(() => window.localStorage.clear());
      await page.reload({ waitUntil: 'networkidle' });
      await waitForCoverReady(page);

      // ── 1. [P2-POLISH-6TAB-ORDER]: Exact visual tab order (Issues Vol. 01..04+ ascending, followed by Arcade | Arcade II) ──
      const a2Manifest = await fetchJsonStrict<VolumeManifestJson>(page, './puzzles/arcade2/manifest.json');
      let liveArcade2Boards = 0;
      for (const pg of a2Manifest.pages) {
        const pack = await fetchJsonStrict<{ boards?: unknown[] }>(page, pg.dataUrl);
        liveArcade2Boards += Array.isArray(pack.boards) ? pack.boards.length : 0;
      }
      expect(liveArcade2Boards, '[PASS41A] Live Arcade II compiled boards >= 268').toBeGreaterThanOrEqual(268);

      const coverTabOrder = await page.evaluate(() => {
        const tabs = Array.from(
          document.querySelectorAll<HTMLElement>('.fb-cover-volume-switcher .fb-volume-tab'),
        );
        const measured = tabs.map((el) => {
          const r = el.getBoundingClientRect();
          return {
            id: el.getAttribute('data-volume-id') ?? '',
            label: (el.querySelector('.fb-volume-tab-label')?.textContent ?? '').trim(),
            top: Math.round(r.top),
            left: Math.round(r.left),
          };
        });
        measured.sort((a, b) => (Math.abs(a.top - b.top) > 10 ? a.top - b.top : a.left - b.left));
        return measured;
      });
      expect(
        coverTabOrder.slice(0, 4).map((t) => t.id),
        '[PASS41A] Cover first 4 issue tabs must be vol1, vol2, vol3, vol4',
      ).toEqual(['vol1', 'vol2', 'vol3', 'vol4']);
      expect(
        coverTabOrder.slice(-2).map((t) => t.id),
        '[PASS41A] Cover final 2 arcade tabs must be arcade, arcade2',
      ).toEqual(['arcade', 'arcade2']);
      expect(
        coverTabOrder.slice(0, 4).map((t) => t.label),
        '[PASS41A] Cover first 4 issue labels must read Vol. 01..04',
      ).toEqual(['Vol. 01', 'Vol. 02', 'Vol. 03', 'Vol. 04']);
      expect(
        coverTabOrder.slice(-2).map((t) => t.label),
        '[PASS41A] Cover final 2 labels must read Arcade, Arcade II',
      ).toEqual(['Arcade', 'Arcade II']);

      // ── 2. [P2-POLISH-SPRINT5-KEEPSAKE-COPY] + [PASS41C-KEEPSAKE-SCROLL-CLOSE]: Keepsake Drawer reflects expanded Arcade II board count (420+ w/ lazy waves) & Close stays unclipped after scrolling to Conductor's Vault ──
      await page.locator('.fb-cover button', { hasText: /Keepsake/i }).first().click();
      const keepsakeDialog = page.getByRole('dialog');
      await expect(keepsakeDialog, '[PASS41A] Keepsake dialog visible').toBeVisible({ timeout: 6000 });
      const keepsakeText = (await keepsakeDialog.innerText()) ?? '';
      const keepsakeA2Match = keepsakeText.match(/Grand Brass Arcade[\s\S]{0,140}?(\d{3,4})\s+solver-proven\s+boards/i);
      const keepsakeA2Count = keepsakeA2Match ? Number(keepsakeA2Match[1]) : 0;
      expect(
        keepsakeA2Count,
        `[PASS41A] Keepsake Arcade II shelf must reflect >= 420 solver-proven boards (got ${keepsakeA2Count})`,
      ).toBeGreaterThanOrEqual(420);
      expect(
        keepsakeText,
        '[PASS41A] Keepsake shelf must NEVER show stale 115/116 board counts',
      ).not.toMatch(/\b11[56]\s+(?:solver-proven\s+)?boards/i);

      // Scroll Keepsake drawer down to Conductor's Vault / bottom and assert Close stays >=44px & unclipped inside modal header!
      await page.evaluate(() => {
        const dlg = document.querySelector<HTMLElement>('[role="dialog"]');
        if (!dlg) return;
        const scrollers = [dlg, ...Array.from(dlg.querySelectorAll<HTMLElement>('*'))].filter(
          (el) => el.scrollHeight > el.clientHeight + 8,
        );
        for (const el of scrollers) {
          el.scrollTop = el.scrollHeight;
        }
      });
      await page.waitForTimeout(200);
      const modalBox = await keepsakeDialog.boundingBox();
      const closeBtn = keepsakeDialog.getByRole('button', { name: /Close Keepsake/i }).first();
      await expect(closeBtn, '[PASS41C] Keepsake Close button visible after bottom scroll').toBeVisible({
        timeout: 5000,
      });
      const closeBox = await closeBtn.boundingBox();
      expect(modalBox && closeBox, '[PASS41C] Keepsake modal & Close bounding boxes available').toBeTruthy();
      expect(
        closeBox!.y,
        `[PASS41C] Keepsake Close top (${closeBox!.y.toFixed(1)}px) >= modal top (${modalBox!.y.toFixed(1)}px)`,
      ).toBeGreaterThanOrEqual(modalBox!.y - 1);
      expect(closeBox!.y, '[PASS41C] Keepsake Close top >= 0px (inside viewport)').toBeGreaterThanOrEqual(0);
      expect(
        closeBox!.height,
        `[PASS41C] Keepsake Close height (${closeBox!.height.toFixed(1)}px) >= 44px`,
      ).toBeGreaterThanOrEqual(43.5);

      await closeBtn.click();
      await expect(keepsakeDialog).toHaveCount(0, { timeout: 5000 });

      // Check TOC 6-tab order AND Vol. 1 Gallery Arcade II shelf card copy (268 boards)
      await openTocFromAnywhere(page);
      const tocTabOrder = await page.evaluate(() => {
        const tabs = Array.from(
          document.querySelectorAll<HTMLElement>('.fb-toc-volume-switcher .fb-volume-tab'),
        );
        const measured = tabs.map((el) => {
          const r = el.getBoundingClientRect();
          return {
            id: el.getAttribute('data-toc-volume-id') ?? '',
            top: Math.round(r.top),
            left: Math.round(r.left),
          };
        });
        measured.sort((a, b) => (Math.abs(a.top - b.top) > 10 ? a.top - b.top : a.left - b.left));
        return measured.map((t) => t.id);
      });
      expect(
        tocTabOrder.slice(0, 4),
        '[PASS41A] TOC first 4 issue tabs must be vol1, vol2, vol3, vol4',
      ).toEqual(['vol1', 'vol2', 'vol3', 'vol4']);
      expect(
        tocTabOrder.slice(-2),
        '[PASS41A] TOC final 2 arcade tabs must be arcade, arcade2',
      ).toEqual(['arcade', 'arcade2']);

      const arcade2ShelfCard = page
        .locator('li.fb-hub-vol2-item', {
          has: page.locator('button[data-open-volume="arcade2"]'),
        })
        .first();
      await expect(arcade2ShelfCard, '[PASS41A] Vol. 1 Gallery Arcade II shelf card visible').toBeVisible({
        timeout: 6000,
      });
      const shelfText = (await arcade2ShelfCard.innerText()) ?? '';
      const shelfA2Match = shelfText.match(/(\d{3,4})\s+(?:solver-proven\s+)?boards/i);
      const shelfA2Count = shelfA2Match ? Number(shelfA2Match[1]) : 0;
      expect(
        shelfA2Count,
        `[PASS41A] TOC Arcade II shelf card must show >= 420 boards (got ${shelfA2Count}, text=${JSON.stringify(shelfText)})`,
      ).toBeGreaterThanOrEqual(420);
      expect(shelfText, '[PASS41A] TOC Arcade II shelf card must NEVER say 115/116').not.toMatch(
        /\b11[56]\b/,
      );

      // Switch to Vol. 04 in TOC
      await page.locator('.fb-toc [data-toc-volume-id="vol4"]').click();
      await expect(page.locator('.fb-toc [data-toc-volume-id="vol4"]')).toHaveAttribute(
        'aria-current',
        'true',
        { timeout: 10000 },
      );

      // ── 3. [P1-MAJOR-VOL04-P04-COPY-BLEED]: Vol. 04 p.04 Viaduct Bridges has ZERO Vol. 1 GEARS / CLOCKWORK BRIDGES / pocket watch bleed ──
      await openPageByPuzzleIdOrTitle(page, 'v4-p03-clockwork-bridges', 'Viaduct Bridges');
      const viaductFullText = await page.evaluate(() => {
        const ctx = document.querySelector<HTMLElement>('.fb-context-strip')?.innerText ?? '';
        const frame = document.querySelector<HTMLElement>('.fb-page-frame')?.innerText ?? '';
        return `${ctx}\n${frame}`;
      });
      expect(viaductFullText, '[PASS41A] Vol. 04 p.04 must NEVER bleed "GEARS"').not.toMatch(/\bGEARS\b/i);
      expect(
        viaductFullText,
        '[PASS41A] Vol. 04 p.04 must NEVER bleed "CLOCKWORK BRIDGES"',
      ).not.toMatch(/CLOCKWORK BRIDGES/i);
      expect(
        viaductFullText,
        '[PASS41A] Vol. 04 p.04 must NEVER bleed "Watchmaker\'s Tip"',
      ).not.toMatch(/Watchmaker['’]s Tip/i);
      expect(
        viaductFullText,
        '[PASS41A] Vol. 04 p.04 must NEVER bleed "pocket watch"',
      ).not.toMatch(/pocket watch/i);

      // Open ? Field Guide on Vol. 04 p.04 and verify Viaduct Bridges + Conductor's Tip
      const helpBtn = page.locator('button[aria-label="How to Play"]:visible').first();
      await expect(helpBtn, '[PASS41A] ? How to Play button visible on Vol. 04 p.04').toBeVisible({
        timeout: 5000,
      });
      await helpBtn.click();
      const guideDialog = page.locator('[role="dialog"]:visible').first();
      await expect(guideDialog, '[PASS41A] Vol. 04 p.04 ? Field Guide dialog visible').toBeVisible({
        timeout: 5000,
      });
      const guideText = (await guideDialog.innerText()) ?? '';
      expect(guideText, '[PASS41A] ? Field Guide must display Viaduct title').toMatch(/Viaduct/i);
      expect(guideText, '[PASS41A] ? Field Guide must display Conductor\'s Tip').toMatch(
        /Conductor['’]s Tip/i,
      );
      expect(guideText, '[PASS41A] ? Field Guide must NEVER bleed Watchmaker\'s Tip').not.toMatch(
        /Watchmaker['’]s Tip/i,
      );
      expect(guideText, '[PASS41A] ? Field Guide must NEVER bleed CLOCKWORK BRIDGES').not.toMatch(
        /CLOCKWORK BRIDGES/i,
      );
      expect(guideText, '[PASS41A] ? Field Guide must NEVER bleed pocket watch').not.toMatch(
        /pocket watch/i,
      );
      await page.keyboard.press('Escape');
      await expect(guideDialog).toHaveCount(0, { timeout: 5000 });

      // ── 4 & 5. [P1-MAJOR-VOL04-P03-COLOR-WIPE] + [P2-POLISH-VOL04-P03-SWATCH-WIDTH]: Vol. 04 p.03 Express Crest ──
      await openPageByPuzzleIdOrTitle(page, 'v4-p03-dot-to-dot-locomotive', 'Express Crest');
      const colorNowBtn = page.locator('button', { hasText: /Color Now|Color →/i }).first();
      await expect(colorNowBtn, '[PASS41A] Color Now button visible on v4-p03').toBeVisible({
        timeout: 8000,
      });
      await colorNowBtn.click();

      const enterFreeBtn = page.locator('.fb-pencil-tray button', { hasText: /^Free Color$/i }).first();
      await expect(enterFreeBtn, '[PASS41A] Free Color toggle visible in By Number tray').toBeVisible({
        timeout: 8000,
      });
      await enterFreeBtn.click();

      const paletteGroup = page.locator('[role="radiogroup"][aria-label="16-Color Studio Artist Palette"]');
      await expect(paletteGroup, '[PASS41A] 16-Color Studio Artist Palette visible').toBeVisible({
        timeout: 8000,
      });
      await expect(page.getByText(/Printing illustration plate/i)).toHaveCount(0, { timeout: 10000 });

      // Lock 5: ALL 16 swatches at 390x844 MUST measure >= 44x44px (catching old 42.4x44 regression!)
      const swatchMetrics = await page.evaluate(() => {
        const btns = Array.from(
          document.querySelectorAll<HTMLElement>(
            '[role="radiogroup"][aria-label="16-Color Studio Artist Palette"] button[role="radio"]',
          ),
        );
        return btns.map((btn, idx) => {
          const r = btn.getBoundingClientRect();
          return {
            idx,
            label: btn.getAttribute('aria-label') ?? `#${idx + 1}`,
            width: Math.round(r.width * 10) / 10,
            height: Math.round(r.height * 10) / 10,
          };
        });
      });
      expect(swatchMetrics.length, '[PASS41A] Must render all 16 Free Color swatches').toBe(16);
      const undersizedSwatches = swatchMetrics.filter((s) => s.width < 43.9 || s.height < 43.9);
      expect(
        undersizedSwatches,
        '[PASS41A] All 16 Free Color swatches at 390x844 must measure >= 44x44px',
      ).toEqual([]);

      // Pick a bold pigment (swatch #0) + Watercolor Wash brush & paint two diagonal strokes across the canvas
      await paletteGroup.locator('button[role="radio"]').first().click();
      const washBtn = page.locator('button[aria-label*="Watercolor Wash" i]').first();
      if (await washBtn.isVisible().catch(() => false)) {
        await washBtn.click();
      }
      // Turn off Inside Lines if needed so continuous diagonal stroke paints boldly across multiple panels
      const linesBtn = page.locator('button[aria-label*="Inside Lines" i]').first();
      if (
        (await linesBtn.isVisible().catch(() => false)) &&
        (await linesBtn.getAttribute('aria-pressed')) === 'true'
      ) {
        await linesBtn.click();
      }

      const paintCanvas = page.locator('.fb-page-frame canvas').first();
      await expect(paintCanvas, '[PASS41A] Free Color paint canvas visible').toBeVisible({ timeout: 8000 });
      const box = await paintCanvas.boundingBox();
      expect(box, '[PASS41A] Paint canvas bounding box available').not.toBeNull();

      // Draw two bold strokes across the plate
      await page.mouse.move(box!.x + box!.width * 0.25, box!.y + box!.height * 0.35);
      await page.mouse.down();
      for (let i = 1; i <= 10; i += 1) {
        await page.mouse.move(
          box!.x + box!.width * (0.25 + 0.5 * (i / 10)),
          box!.y + box!.height * (0.35 + 0.3 * (i / 10)),
        );
      }
      await page.mouse.up();

      await page.mouse.move(box!.x + box!.width * 0.72, box!.y + box!.height * 0.38);
      await page.mouse.down();
      for (let i = 1; i <= 10; i += 1) {
        await page.mouse.move(
          box!.x + box!.width * (0.72 - 0.44 * (i / 10)),
          box!.y + box!.height * (0.38 + 0.28 * (i / 10)),
        );
      }
      await page.mouse.up();
      await page.waitForTimeout(350);

      const frameBtn = page.locator('button', { hasText: /Frame Artwork|Update Frame/i }).first();
      await expect(frameBtn, '[PASS41A] Frame Artwork enabled after painting strokes').toBeEnabled({
        timeout: 5000,
      });
      const paintedBefore = await readPaintedPixels();
      expect(
        paintedBefore,
        '[PASS41A] Painted Free Color canvas must have substantial non-blank pixels before mode/resize checks',
      ).toBeGreaterThan(200);

      // Lock 4A: Switch Free -> By # -> Free and verify painted pixels & Frame Artwork survive (ZERO 0% wipe!)
      const toByNumberBtn = page.locator('button[aria-label="Switch to By Number mode"]').first();
      await expect(toByNumberBtn, '[PASS41A] Switch to By Number button visible').toBeVisible({
        timeout: 5000,
      });
      await toByNumberBtn.click();
      await expect(page.locator('.fb-pencil-tray')).toBeVisible({ timeout: 8000 });

      const backToFreeBtn = page.locator('.fb-pencil-tray button', { hasText: /^Free Color$/i }).first();
      await expect(backToFreeBtn, '[PASS41A] Free Color button visible in By Number tray').toBeVisible({
        timeout: 5000,
      });
      await backToFreeBtn.click();
      await expect(paletteGroup, '[PASS41A] Free Color palette returned').toBeVisible({ timeout: 8000 });
      await expect(page.getByText(/Printing illustration plate/i)).toHaveCount(0, { timeout: 10000 });

      await expect
        .poll(readPaintedPixels, {
          timeout: 6000,
          message: '[PASS41A] Free Color strokes must survive Free -> By # -> Free round-trip without 0% wipe',
        })
        .toBeGreaterThanOrEqual(Math.floor(paintedBefore * 0.4));
      await expect(
        page.locator('button', { hasText: /Frame Artwork|Update Frame/i }).first(),
        '[PASS41A] Frame Artwork must remain enabled (non-0%) after Free -> By # -> Free',
      ).toBeEnabled({ timeout: 5000 });

      // Lock 4B: Live resize 390x844 -> 360x660 -> 844x390 and verify painted pixels survive EVERY orientation flip!
      await page.setViewportSize({ width: 360, height: 660 });
      await page.waitForTimeout(450);
      await expect
        .poll(readPaintedPixels, {
          timeout: 6000,
          message: '[PASS41A] Free Color strokes must survive 390x844 -> 360x660 resize without 0% wipe',
        })
        .toBeGreaterThanOrEqual(Math.floor(paintedBefore * 0.4));
      await expect(
        page.locator('button', { hasText: /Frame Artwork|Update Frame/i }).first(),
        '[PASS41A] Frame Artwork remains enabled at 360x660',
      ).toBeEnabled({ timeout: 5000 });

      await page.setViewportSize({ width: 844, height: 390 });
      await page.waitForTimeout(450);
      await expect
        .poll(readPaintedPixels, {
          timeout: 6000,
          message: '[PASS41A] Free Color strokes must survive 360x660 -> 844x390 Landscape Split Studio flip without 0% wipe',
        })
        .toBeGreaterThanOrEqual(Math.floor(paintedBefore * 0.4));
      await expect(
        page.locator('button', { hasText: /Frame Artwork|Update Frame/i }).first(),
        '[PASS41A] Frame Artwork remains enabled at 844x390 Landscape Split Studio',
      ).toBeEnabled({ timeout: 5000 });

      // ── 6. [P1-MAJOR-VOL04-P09-MISSING-CLUES]: Vol. 04 p.09 Sleeper Search CLUES tab renders 8 real clues, ZERO "Starts " stubs ──
      await page.setViewportSize({ width: 390, height: 844 });
      await openPageByPuzzleIdOrTitle(page, 'v4-p08-word-search', 'Sleeper Search');
      const wsJson = await fetchJsonStrict<{ words: string[] }>(
        page,
        './puzzles/vol4/v4-p08-word-search.json',
      );
      expect(wsJson.words.length, '[PASS41B] v4-p08 Sleeper Search has 8 words').toBe(8);
      const cluesTab = page.locator('[data-ws-mode="clues"]').first();
      await expect(cluesTab, '[PASS41B] Sleeper Search Clues tab visible').toBeVisible({ timeout: 6000 });
      await cluesTab.click();
      await expect(cluesTab).toHaveAttribute('aria-selected', 'true', { timeout: 5000 });
      const wsCluesAudit = await page.evaluate(() => {
        const frame = document.querySelector<HTMLElement>('.fb-page-frame');
        const fullText = frame?.innerText ?? '';
        const tablist = document.querySelector<HTMLElement>('[role="tablist"][aria-label="Word bank mode"]');
        const cluesContainer = tablist?.parentElement?.nextElementSibling;
        const items = Array.from(cluesContainer?.children ?? [])
          .map((el) => (el.textContent ?? '').trim())
          .filter((t) => t.length > 0);
        return { fullText, items };
      });
      expect(
        wsCluesAudit.fullText,
        '[PASS41B] Vol. 04 p.09 Sleeper Search CLUES tab must have ZERO "Starts " machine-fallback stubs',
      ).not.toMatch(/Starts\s+["'“]/i);
      expect(
        wsCluesAudit.items.length,
        '[PASS41B] Vol. 04 p.09 Sleeper Search CLUES tab must render all 8 handcrafted clues',
      ).toBe(8);
      for (const clueItem of wsCluesAudit.items) {
        expect(
          clueItem,
          `[PASS41B] Clue "${clueItem}" must be a real handcrafted clue (never a "Starts " stub)`,
        ).not.toMatch(/Starts\s+["'“]/i);
        expect(
          clueItem,
          `[PASS41B] Clue "${clueItem}" must display "(N)" letter-count format`,
        ).toMatch(/\(\d+\)\s*$/);
      }

      // ── 7 & 8. [P1-MAJOR-VOL04-WORLD-COPY-BLEED] + [P0-VETO4-VOL04-P10-SOLVED-CLIP]: Vol. 04 p.10 Berth Lanterns ──
      await openPageByPuzzleIdOrTitle(page, 'v4-p09-lantern-gallery', 'Berth Lanterns');
      const berthCopyAudit = await page.evaluate(() => {
        const ctx = document.querySelector<HTMLElement>('.fb-context-strip')?.innerText ?? '';
        const frame = document.querySelector<HTMLElement>('.fb-page-frame')?.innerText ?? '';
        const ariaLabels = Array.from(
          document.querySelectorAll<HTMLElement>('.fb-page-frame [aria-label]'),
        )
          .map((el) => el.getAttribute('aria-label') ?? '')
          .join('\n');
        return { ctx, combined: `${ctx}\n${frame}\n${ariaLabels}` };
      });
      expect(
        berthCopyAudit.ctx,
        '[PASS41B] Vol. 04 p.10 context strip must display BERTH LANTERNS',
      ).toMatch(/BERTH LANTERNS/i);
      expect(
        berthCopyAudit.combined,
        '[PASS41B] Vol. 04 p.10 must NEVER bleed "LANTERN GALLERY"',
      ).not.toMatch(/LANTERN GALLERY/i);
      expect(
        berthCopyAudit.combined,
        '[PASS41B] Vol. 04 p.10 must NEVER bleed "Stone gallery pillar"',
      ).not.toMatch(/Stone gallery pillar/i);

      // Live-solve v4-p09-lantern-gallery using exact solutionLanterns coordinates
      const lgJson = await fetchJsonStrict<{ solutionLanterns: Array<[number, number]> }>(
        page,
        './puzzles/vol4/v4-p09-lantern-gallery.json',
      );
      expect(lgJson.solutionLanterns.length, '[PASS41B] v4-p09 has 11 solution lanterns').toBe(11);
      for (const [r, c] of lgJson.solutionLanterns) {
        const cell = page.locator(`button[role="gridcell"][data-row="${r}"][data-col="${c}"]`).first();
        await expect(cell).toBeVisible({ timeout: 5000 });
        await cell.click();
      }

      const lgRibbon = page.locator('.fb-completion-ribbon');
      await expect(lgRibbon, '[PASS41B] Berth Lanterns completion ribbon appears on solve').toBeVisible({
        timeout: 8000,
      });
      await lgRibbon.locator('button', { hasText: /Admire Page/i }).click();
      await expect(lgRibbon).toHaveCount(0, { timeout: 5000 });

      // Verify Next Board AND Next Page -> stay 100% inside viewport (rect.bottom <= vp.height - 4) at BOTH 360x660 & 844x390!
      for (const checkVp of [
        { name: 'portrait_360x660', width: 360, height: 660 },
        { name: 'landscape_844x390', width: 844, height: 390 },
      ]) {
        await page.setViewportSize({ width: checkVp.width, height: checkVp.height });
        await page.waitForTimeout(350);

        const nextBoardBtn = page.locator('[data-lantern-next="true"]').first();
        const nextPageBtn = page.locator('button:visible', { hasText: /Next Page/i }).first();
        await expect(
          nextBoardBtn,
          `[PASS41B][${checkVp.name}] Solved Berth Lanterns Next Board button visible`,
        ).toBeVisible({ timeout: 8000 });
        await expect(
          nextPageBtn,
          `[PASS41B][${checkVp.name}] Solved Berth Lanterns Next Page button visible`,
        ).toBeVisible({ timeout: 8000 });

        const nbBox = await nextBoardBtn.boundingBox();
        const npBox = await nextPageBtn.boundingBox();
        expect(nbBox, `[PASS41B][${checkVp.name}] Next Board boundingBox present`).not.toBeNull();
        expect(npBox, `[PASS41B][${checkVp.name}] Next Page boundingBox present`).not.toBeNull();

        expect(
          nbBox!.y + nbBox!.height,
          `[PASS41B][${checkVp.name}] Next Board bottom (${(nbBox!.y + nbBox!.height).toFixed(1)}px) <= ${checkVp.height - 4}px`,
        ).toBeLessThanOrEqual(checkVp.height - 4);
        expect(
          nbBox!.x + nbBox!.width,
          `[PASS41B][${checkVp.name}] Next Board right (${(nbBox!.x + nbBox!.width).toFixed(1)}px) <= ${checkVp.width}px`,
        ).toBeLessThanOrEqual(checkVp.width + 1);
        expect(
          nbBox!.y,
          `[PASS41B][${checkVp.name}] Next Board top >= 0`,
        ).toBeGreaterThanOrEqual(0);

        expect(
          npBox!.height,
          `[PASS41B][${checkVp.name}] Next Page button preserves full >=44px tap height`,
        ).toBeGreaterThanOrEqual(43.5);
        expect(
          npBox!.y + npBox!.height,
          `[PASS41B][${checkVp.name}] Next Page bottom (${(npBox!.y + npBox!.height).toFixed(1)}px) <= ${checkVp.height - 4}px`,
        ).toBeLessThanOrEqual(checkVp.height - 4);
        expect(
          npBox!.x + npBox!.width,
          `[PASS41B][${checkVp.name}] Next Page right (${(npBox!.x + npBox!.width).toFixed(1)}px) <= ${checkVp.width}px`,
        ).toBeLessThanOrEqual(checkVp.width + 1);
        expect(
          npBox!.y,
          `[PASS41B][${checkVp.name}] Next Page top >= 0`,
        ).toBeGreaterThanOrEqual(0);

        // Zero pixel overlap between Next Board and Next Page ->
        const ox = Math.max(0, Math.min(nbBox!.x + nbBox!.width, npBox!.x + npBox!.width) - Math.max(nbBox!.x, npBox!.x));
        const oy = Math.max(0, Math.min(nbBox!.y + nbBox!.height, npBox!.y + npBox!.height) - Math.max(nbBox!.y, npBox!.y));
        expect(
          Math.round(ox * oy),
          `[PASS41B][${checkVp.name}] Next Board & Next Page must have 0px^2 overlap`,
        ).toBe(0);
      }

      // ── 9. [PASS41C-REBUS-CARD5-AND-CTA]: p.14 Express Rebus Card 5 GIVE GIVE GIVE GIVE single-line + solved "Play 5 Bonus Cards ->" ──
      await page.setViewportSize({ width: 360, height: 660 });
      await openPageByPuzzleIdOrTitle(page, 'v4-p13-rebus', 'Express Rebus');
      const v4RebusJson = await fetchJsonStrict<{
        items: Array<{ id: string; acceptedAnswers: string[] }>;
      }>(page, './puzzles/vol4/v4-p13-rebus.json');
      expect(v4RebusJson.items.length, '[PASS41C] v4-p13-rebus has 6 cards').toBe(6);

      const card5Tab = page
        .locator('[role="tablist"][aria-label="Rebus cards"] button[role="tab"]')
        .nth(4);
      await expect(card5Tab, '[PASS41C] Express Rebus Card 5 tab visible').toBeVisible({ timeout: 6000 });
      await card5Tab.click();
      const curioPlate = page.locator('[data-curio-frame="mahogany-brass"]').first();
      await expect(curioPlate, '[PASS41C] Express Rebus Card 5 plate visible').toBeVisible({ timeout: 5000 });

      const giveLineMetrics = await page.evaluate(() => {
        const plate = document.querySelector<HTMLElement>('[data-curio-frame="mahogany-brass"]');
        if (!plate) return null;
        const walker = document.createTreeWalker(plate, NodeFilter.SHOW_TEXT);
        const yCenters: number[] = [];
        let foundGive = false;
        let node: Node | null = walker.nextNode();
        while (node) {
          const text = (node.textContent ?? '').toUpperCase();
          if (text.includes('GIVE')) {
            foundGive = true;
            const range = document.createRange();
            range.selectNodeContents(node);
            for (const r of Array.from(range.getClientRects())) {
              if (r.width > 1 && r.height > 1) {
                yCenters.push((r.top + r.bottom) / 2);
              }
            }
          }
          node = walker.nextNode();
        }
        const distinctRows: number[] = [];
        for (const y of yCenters) {
          if (!distinctRows.some((ry) => Math.abs(ry - y) <= 6)) {
            distinctRows.push(y);
          }
        }
        return { foundGive, rowCount: distinctRows.length, yCenters };
      });
      expect(giveLineMetrics?.foundGive, '[PASS41C] Card 5 renders GIVE GIVE GIVE GIVE').toBe(true);
      expect(
        giveLineMetrics?.rowCount,
        `[PASS41C] Card 5 "GIVE GIVE GIVE GIVE" must stay on 1 single line at 360px (no 2-line orphan wrap; got ${giveLineMetrics?.rowCount} rows)`,
      ).toBe(1);

      // Live-solve all 6 Express Rebus cards and verify solved CTA says "Play 5 Bonus Cards ->"
      await page.setViewportSize({ width: 390, height: 844 });
      for (let i = 0; i < v4RebusJson.items.length; i += 1) {
        await page
          .locator('[role="tablist"][aria-label="Rebus cards"] button[role="tab"]')
          .nth(i)
          .click();
        const ans = v4RebusJson.items[i]!.acceptedAnswers[0]!.toUpperCase().replace(/[^A-Z]/g, '');
        for (const ch of ans) {
          await page.locator(`.fb-qwerty button[data-key="${ch}"]`).first().click();
        }
        await page.locator('.fb-qwerty button[data-key="ENTER"]').first().click();
      }
      const rbRibbon = page.locator('.fb-completion-ribbon');
      await expect(rbRibbon, '[PASS41C] Express Rebus completion ribbon visible').toBeVisible({
        timeout: 8000,
      });
      await rbRibbon.locator('button', { hasText: /Admire Page/i }).click();
      await expect(rbRibbon).toHaveCount(0, { timeout: 5000 });
      const bonusRebusBtn = page.locator('[data-rebus-bonus-btn="true"]').first();
      await expect(bonusRebusBtn, '[PASS41C] Express Rebus bonus CTA visible').toBeVisible({
        timeout: 6000,
      });
      await expect(
        bonusRebusBtn,
        '[PASS41C] Express Rebus solved CTA must say "Play 5 Bonus Cards ->"',
      ).toContainText(/Play\s+5\s+Bonus\s+Cards/i);

      // ── 10. [PASS41C-CABOOSE-ZOOM-CENTER-AND-FIELD-NOTES]: p.16 Caboose Pantry zoom/reset -> 360x660 centering & 1280x800 Conductor's Field Notes ──
      await page.setViewportSize({ width: 390, height: 844 });
      await openPageByPuzzleIdOrTitle(page, 'v4-p15-spot-diff', 'Caboose Pantry');
      await expect(page.locator('.fb-spot-diff-plate[data-plate="A"] img').first()).toBeVisible({
        timeout: 8000,
      });
      await expect(page.locator('.fb-spot-diff-plate[data-plate="B"] img').first()).toBeVisible({
        timeout: 8000,
      });

      const zoomInBtn = page.locator('button[aria-label="Zoom in"]:visible').first();
      await expect(zoomInBtn, '[PASS41C] Caboose Pantry Zoom in button visible').toBeVisible({
        timeout: 5000,
      });
      await zoomInBtn.click();
      await zoomInBtn.click();
      const resetZoomBtn = page.locator('button[data-live-zoom]:visible').first();
      await expect(resetZoomBtn, '[PASS41C] Caboose Pantry Reset zoom button enabled after zooming').toBeEnabled({
        timeout: 5000,
      });
      await resetZoomBtn.click();
      await page.waitForTimeout(250);

      // Resize 390x844 -> 360x660 and assert Plate A & Plate B stay flush-centered (zero 45px left offset bar!)
      await page.setViewportSize({ width: 360, height: 660 });
      await page.waitForTimeout(400);
      const plateAlignment = await page.evaluate(() => {
        const results: Array<{ plate: string; leftGap: number; rightGap: number; asym: number }> = [];
        for (const id of ['A', 'B']) {
          const wrap = document.querySelector<HTMLElement>(`.fb-spot-diff-plate[data-plate="${id}"]`);
          const img = wrap?.querySelector<HTMLImageElement>('img');
          if (!wrap || !img) continue;
          const wr = wrap.getBoundingClientRect();
          const ir = img.getBoundingClientRect();
          const leftGap = Math.round((ir.left - wr.left) * 10) / 10;
          const rightGap = Math.round((wr.right - ir.right) * 10) / 10;
          results.push({ plate: id, leftGap, rightGap, asym: Math.round(Math.abs(leftGap - rightGap) * 10) / 10 });
        }
        return results;
      });
      expect(plateAlignment.length, '[PASS41C] Both Plate A & Plate B measured after zoom/reset -> 360x660').toBe(2);
      for (const p of plateAlignment) {
        expect(
          p.asym,
          `[PASS41C] Caboose Plate ${p.plate} must stay centered at 360x660 (leftGap=${p.leftGap}px, rightGap=${p.rightGap}px, asym=${p.asym}px)`,
        ).toBeLessThanOrEqual(6);
        expect(
          Math.abs(p.leftGap),
          `[PASS41C] Caboose Plate ${p.plate} must have zero left offset bar (leftGap=${p.leftGap}px)`,
        ).toBeLessThanOrEqual(8);
      }

      // Desktop 1280x800: right rail displays "Conductor's Field Notes" (ZERO "Watchmaker's Field Notes" or "horology note"!)
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.waitForTimeout(350);
      const fieldNotesRegion = page.locator('[aria-label="Discovered Field Notes"]').first();
      await expect(
        fieldNotesRegion,
        '[PASS41C] Desktop 1280x800 Discovered Field Notes rail visible on Caboose Pantry',
      ).toBeVisible({ timeout: 6000 });
      const fieldNotesText = (await fieldNotesRegion.innerText()) ?? '';
      expect(
        fieldNotesText,
        '[PASS41C] Desktop 1280x800 Caboose Pantry rail must display "Conductor’s Field Notes"',
      ).toMatch(/Conductor['’]s Field Notes/i);
      expect(
        fieldNotesText,
        '[PASS41C] Desktop 1280x800 Caboose Pantry rail must NEVER bleed "Watchmaker\'s Field Notes"',
      ).not.toMatch(/Watchmaker['’]s Field Notes/i);
      expect(
        fieldNotesText,
        '[PASS41C] Desktop 1280x800 Caboose Pantry rail must NEVER bleed "horology note"',
      ).not.toMatch(/horology note/i);

      assertZeroErrors(bag, 'S5-PASS41-COLOR-COPY-CLIP-LOCK');
    } finally {
      await context.close();
    }
  });
});
