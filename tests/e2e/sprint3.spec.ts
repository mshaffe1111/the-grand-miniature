import { expect, test, type Page } from '@playwright/test';
import bonusGamesSeed from '../../content/shared/bonus-games-seed.json' with { type: 'json' };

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

/**
 * Auto-detects whether Sprint 3 multi-volume publishing (`vol1` + `vol2` + `arcade`) is
 * already flipped live in `public/puzzles/library.json`.
 * - Post-flip: ZERO route interception; every JSON and asset hits the live server directly.
 * - Pre-flip: keeps live `vol1/`, live `vol2/` (13 pages), and live `arcade/` (5 pages)
 *   completely unmocked on disk, staging ONLY `library.json` so all 3 volumes appear on the bookshelf.
 */
async function ensureSprint3LibraryAvailable(page: Page): Promise<{ livePublished: boolean }> {
  const libRes = await page.request.get('./puzzles/library.json');
  let publishedIds: string[] = [];
  if (libRes.ok()) {
    const libJson = (await libRes.json()) as {
      volumes?: Array<{ volumeId: string; published?: boolean }>;
    };
    publishedIds = (libJson.volumes ?? [])
      .filter((v) => v.published === true)
      .map((v) => v.volumeId);
  }

  const livePublished =
    publishedIds.includes('vol1') &&
    publishedIds.includes('vol2') &&
    publishedIds.includes('arcade');

  if (livePublished) {
    return { livePublished: true };
  }

  await page.route(
    (url) => url.pathname.endsWith('puzzles/library.json'),
    async (route) => {
      const stagedLibrary = {
        schemaVersion: 1,
        defaultVolumeId: 'vol1',
        volumes: [
          {
            volumeId: 'vol1',
            issueNumber: 1,
            title: 'THE GRAND MINIATURE',
            subtitle: 'Inside the Brass Pocket Watch',
            editionLabel: 'Pocket Almanac • Vol. 1',
            manifestUrl: './puzzles/vol1/manifest.json',
            coverArtUrl: './assets/art/vol1-cover.webp',
            accentHex: '#C23B2B',
            pageCount: 13,
            shortBadge: 'Vol. 01',
            published: true,
          },
          {
            volumeId: 'vol2',
            issueNumber: 2,
            title: 'THE GRAND MINIATURE',
            subtitle: 'The Ship-in-a-Bottle Archipelago',
            editionLabel: 'Pocket Almanac • Vol. 2',
            manifestUrl: './puzzles/vol2/manifest.json',
            coverArtUrl: './assets/art/vol2-cover.webp',
            accentHex: '#1B6B6E',
            pageCount: 13,
            shortBadge: 'Vol. 02',
            published: true,
          },
          {
            volumeId: 'arcade',
            issueNumber: 3,
            title: 'THE GRAND MINIATURE',
            subtitle: "The Watchmaker's Brass Arcade",
            editionLabel: 'Bonus Arcade • 5 Classics',
            manifestUrl: './puzzles/arcade/manifest.json',
            coverArtUrl: './assets/art/arcade-cover.webp',
            accentHex: '#B67B1F',
            pageCount: 5,
            shortBadge: 'Arcade',
            published: true,
          },
        ],
      };
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(stagedLibrary),
      });
    },
  );

  return { livePublished: false };
}

async function waitForCoverReady(page: Page): Promise<void> {
  await expect(page.locator('.fb-cover')).toBeVisible({ timeout: 15000 });
  await expect(page.locator('.fb-cover-open-blade')).toBeVisible({ timeout: 15000 });
}

async function selectVolumeFromCover(page: Page, volumeId: string): Promise<void> {
  const tab = page.locator(`.fb-cover-volume-switcher [data-volume-id="${volumeId}"]`);
  await expect(tab).toBeVisible({ timeout: 10000 });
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
    card = page.locator('.fb-toc button, .fb-toc li button', { hasText: shortTitleFallback }).first();
  }
  await expect(card).toBeVisible({ timeout: 10000 });
  await card.scrollIntoViewIfNeeded();
  await card.click();
  await expect(page.locator('.fb-page-stage, main')).toBeVisible({ timeout: 10000 });
  await expect(page.locator('.fb-loading-card')).toHaveCount(0, { timeout: 10000 });
  // Wait for 300ms GPU page-flip CSS transform animation to finish so boundingBox measurements are exact 1.0x
  await expect(page.locator('.fb-page-sheet[data-flip]')).toHaveCount(0, { timeout: 5000 });
}

async function assertCoreLayoutInvariants(
  page: Page,
  vp: ViewportProfile,
  label: string,
): Promise<void> {
  const audit = await page.evaluate(() => {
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

    const subMinFonts: string[] = [];
    const copyNodes = document.querySelectorAll(
      'h1, h2, h3, p, [data-cw-notice], [data-jumble-notice], [data-wheel-toast]',
    );
    for (const el of copyNodes) {
      const style = window.getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden') continue;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) continue;
      const txt = (el.textContent || '').trim();
      if (!txt) continue;
      const px = parseFloat(style.fontSize);
      if (Number.isFinite(px) && px < 11.9) {
        subMinFonts.push(`"${txt.slice(0, 24)}"=${px.toFixed(1)}px`);
      }
    }

    const brokenImgs: string[] = [];
    for (const img of document.querySelectorAll('img')) {
      const style = window.getComputedStyle(img);
      if (style.display === 'none' || style.visibility === 'hidden') continue;
      const rect = img.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) continue;
      if (!img.complete || img.naturalWidth === 0) {
        brokenImgs.push(img.getAttribute('src') ?? '(no src)');
      }
    }

    return { docOverflowX, bodyOverflowX, badInputs, subMinFonts, brokenImgs };
  });

  expect(
    audit.docOverflowX,
    `[${vp.name}][${label}] document horizontal overflow (${audit.docOverflowX}px)`,
  ).toBeLessThanOrEqual(2);
  expect(
    audit.bodyOverflowX,
    `[${vp.name}][${label}] body horizontal overflow (${audit.bodyOverflowX}px)`,
  ).toBeLessThanOrEqual(2);
  expect(audit.badInputs, `[${vp.name}][${label}] zero native OS text inputs`).toEqual([]);
  expect(audit.subMinFonts, `[${vp.name}][${label}] zero sub-12px primary copy`).toEqual([]);
  expect(audit.brokenImgs, `[${vp.name}][${label}] zero broken images`).toEqual([]);
}

test.describe('Sprint 3 Multi-Volume Bookshelf & 13 New Games Regression Lock', () => {
  test('[S3-SHELF] 3-Volume Bookshelf switching (vol1 <-> vol2 <-> arcade), isolated saves, mute sync & zero 404s', async ({
    browser,
  }) => {
    test.setTimeout(120_000);
    for (const vp of [VIEWPORTS[0]!, VIEWPORTS[3]!]) {
      const context = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        isMobile: vp.isMobile,
        hasTouch: vp.hasTouch,
        deviceScaleFactor: vp.deviceScaleFactor,
      });
      const page = await context.newPage();
      const bag = attachErrorListeners(page);

      try {
        await ensureSprint3LibraryAvailable(page);
        await page.goto('./', { waitUntil: 'networkidle' });
        await page.evaluate(() => window.localStorage.clear());
        await page.reload({ waitUntil: 'networkidle' });
        await waitForCoverReady(page);

        const switcher = page.locator('.fb-cover-volume-switcher');
        await expect(switcher).toBeVisible();
        for (const volId of ['vol1', 'vol2', 'arcade']) {
          const tab = switcher.locator(`[data-volume-id="${volId}"]`);
          await expect(tab, `[${vp.name}] volume tab ${volId} visible`).toBeVisible();
          const box = await tab.boundingBox();
          expect(box?.height ?? 0, `[${vp.name}] volume tab ${volId} height >= 44px`).toBeGreaterThanOrEqual(43.5);
        }
        await assertCoreLayoutInvariants(page, vp, 'cover-3vol');

        // Switch to Vol 2 -> make one real Sudoku move -> verify isolated storage key
        await selectVolumeFromCover(page, 'vol2');
        await expect(page.locator('.fb-cover-subtitle')).toContainText(/Ship-in-a-Bottle/i);
        await assertCoreLayoutInvariants(page, vp, 'cover-vol2');

        await openPageByPuzzleIdOrTitle(page, 'v2-p03-sudoku-6x6', '6x6 Sudoku');
        const sudokuEmptyCell = page
          .locator('[role="gridcell"]')
          .filter({ hasNotText: /^[1-6]$/ })
          .first();
        await expect(sudokuEmptyCell).toBeVisible({ timeout: 10000 });
        await sudokuEmptyCell.click();
        await page.locator('button', { hasText: /^1$/ }).first().click();

        await page.waitForTimeout(250);
        const storageAfterVol2 = await page.evaluate(() => ({
          vol1: window.localStorage.getItem('folded_back_save_v1'),
          vol2: window.localStorage.getItem('folded_back_save_v1_vol2'),
          arcade: window.localStorage.getItem('folded_back_save_v1_arcade'),
          activeVol: window.localStorage.getItem('gm_active_volume_v1'),
        }));
        expect(storageAfterVol2.activeVol).toBe('vol2');
        expect(storageAfterVol2.vol2 ?? '').toContain('v2-p03-sudoku-6x6');
        expect(storageAfterVol2.vol1 ?? '').not.toContain('v2-p03-sudoku-6x6');
        expect(storageAfterVol2.arcade ?? '').not.toContain('v2-p03-sudoku-6x6');

        // Return to Cover -> switch to Arcade -> make one real Clockwork Bridges move
        await openTocFromAnywhere(page);
        await page.locator('.fb-toc button', { hasText: /Cover/i }).first().click();
        await waitForCoverReady(page);
        await selectVolumeFromCover(page, 'arcade');
        await expect(page.locator('.fb-cover-subtitle')).toContainText(/Arcade|Parlor/i);

        await openPageByPuzzleIdOrTitle(page, 'a01-clockwork-bridges', 'Clockwork Bridges');
        const corridor = page.locator('[data-corridor]').first();
        await expect(corridor).toBeAttached({ timeout: 10000 });
        const corKey = (await corridor.getAttribute('data-corridor')) ?? '';
        const [idA, idB] = corKey.split('-');
        const boxA = await page.locator(`[data-island-id="${idA}"]`).boundingBox();
        const boxB = await page.locator(`[data-island-id="${idB}"]`).boundingBox();
        expect(boxA && boxB, 'Clockwork Bridges corridor endpoint islands must have bounding boxes').toBeTruthy();
        await page.mouse.click(
          (boxA!.x + boxA!.width / 2 + boxB!.x + boxB!.width / 2) / 2,
          (boxA!.y + boxA!.height / 2 + boxB!.y + boxB!.height / 2) / 2,
        );
        await page.waitForTimeout(250);

        const storageAfterArcade = await page.evaluate(() => ({
          vol1: window.localStorage.getItem('folded_back_save_v1'),
          vol2: window.localStorage.getItem('folded_back_save_v1_vol2'),
          arcade: window.localStorage.getItem('folded_back_save_v1_arcade'),
        }));
        expect(storageAfterArcade.arcade ?? '').toContain('a01-clockwork-bridges');
        expect(storageAfterArcade.vol2 ?? '').toContain('v2-p03-sudoku-6x6');
        expect(storageAfterArcade.vol2 ?? '').not.toContain('a01-clockwork-bridges');
        expect(storageAfterArcade.vol1 ?? '').not.toContain('a01-clockwork-bridges');

        // Toggle Mute on Cover -> verify mute persists when switching back to Vol 1
        await openTocFromAnywhere(page);
        await page.locator('.fb-toc button', { hasText: /Cover/i }).first().click();
        await waitForCoverReady(page);
        const muteBtn = page.locator('.fb-cover button[aria-label*="audio"]').first();
        await expect(muteBtn).toBeVisible();
        await muteBtn.click();
        await expect(muteBtn).toHaveAttribute('aria-pressed', 'true');
        await selectVolumeFromCover(page, 'vol1');
        await expect(page.locator('.fb-cover button[aria-label*="audio"]').first()).toHaveAttribute(
          'aria-pressed',
          'true',
        );

        assertZeroErrors(bag, `S3-SHELF-${vp.name}`);
      } finally {
        await context.close();
      }
    }
  });

  test('[S3-VOL2-4VP] Vol 2 newly unlocked 8 game types (incl. Letter Wheel) play cleanly across all 4 viewports', async ({
    browser,
  }) => {
    test.setTimeout(210_000);
    const vol2Targets = [
      { id: 'v2-p03-sudoku-6x6', shortTitle: '6x6 Sudoku', kind: 'sudoku' },
      { id: 'v2-p05-queens-6x6', shortTitle: '6x6 Queens', kind: 'queens' },
      { id: 'v2-p06-cryptogram', shortTitle: 'Cryptogram', kind: 'cryptogram' },
      { id: 'v2-p07-codeword', shortTitle: 'Codeword', kind: 'codeword' },
      { id: 'v2-p08-word-ladder', shortTitle: 'Word Ladder', kind: 'word-ladder' },
      { id: 'v2-p09-letter-wheel', shortTitle: 'Letter Wheel', kind: 'letter-wheel' },
      { id: 'v2-p10-maze', shortTitle: 'Bottle Maze', kind: 'maze-zip' },
    ] as const;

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
        await ensureSprint3LibraryAvailable(page);
        await page.goto('./', { waitUntil: 'networkidle' });
        await page.evaluate(() => window.localStorage.clear());
        await page.reload({ waitUntil: 'networkidle' });
        await waitForCoverReady(page);
        await selectVolumeFromCover(page, 'vol2');

        for (const target of vol2Targets) {
          await openPageByPuzzleIdOrTitle(page, target.id, target.shortTitle);
          await assertCoreLayoutInvariants(page, vp, target.id);

          if (target.kind === 'sudoku') {
            const cell = page.locator('[role="gridcell"]').filter({ hasNotText: /^[1-6]$/ }).first();
            await expect(cell).toBeVisible({ timeout: 8000 });
            await cell.click();
            await page.locator('button', { hasText: /^2$/ }).first().click();
          } else if (target.kind === 'queens') {
            const qCell = page.locator('[data-queens-cell]').first();
            await expect(qCell).toBeVisible({ timeout: 8000 });
            await qCell.click();
            await qCell.click();
          } else if (target.kind === 'cryptogram') {
            await expect(page.locator('[data-bezel]').first()).toBeVisible({ timeout: 8000 });
            const keyE = page.locator('.fb-qwerty button[data-key="E"]').first();
            if (await keyE.isVisible().catch(() => false)) {
              await keyE.click();
            }
          } else if (target.kind === 'codeword') {
            const cwCell = page.locator('[role="gridcell"]').first();
            await expect(cwCell).toBeVisible({ timeout: 8000 });
            await cwCell.click();
            const keyA = page.locator('.fb-qwerty button[data-key="A"]').first();
            if (await keyA.isVisible().catch(() => false)) {
              await keyA.click();
            }
          } else if (target.kind === 'word-ladder') {
            await expect(page.locator('[data-bezel]').first()).toBeVisible({ timeout: 8000 });
            const keyC = page.locator('.fb-qwerty button[data-key="C"]').first();
            if (await keyC.isVisible().catch(() => false)) {
              await keyC.click();
            }
          } else if (target.kind === 'letter-wheel') {
            const centerBtn = page.locator('[data-wheel-center]').first();
            await expect(centerBtn).toBeVisible({ timeout: 8000 });
            for (const btnSel of ['[data-wheel-delete]', '[data-wheel-shuffle]', '[data-wheel-submit]']) {
              const box = await page.locator(btnSel).boundingBox();
              expect(box?.height ?? 0, `[${vp.name}] LetterWheel ${btnSel} >= 44px`).toBeGreaterThanOrEqual(43.5);
            }
            const centerChar = (await centerBtn.getAttribute('data-wheel-center')) ?? 'G';
            if (centerChar === 'G') {
              await page.locator('[data-wheel-center="G"]').click();
              await page.locator('[data-wheel-outer="E"]').click();
              await page.locator('[data-wheel-outer="A"]').click();
              await page.locator('[data-wheel-outer="R"]').click();
              await page.locator('[data-wheel-submit="true"]').click();
              await expect(page.locator('[data-wheel-wordbank="true"]')).toContainText('GEAR', { timeout: 5000 });
            } else {
              await centerBtn.click();
              await page.locator('[data-wheel-shuffle="true"]').click();
              await page.locator('[data-wheel-delete="true"]').click();
            }
          } else if (target.kind === 'maze-zip') {
            const app = page.locator('[role="application"]').first();
            await expect(app).toBeVisible({ timeout: 8000 });
            const box = await app.boundingBox();
            expect(box?.width ?? 0, `[${vp.name}] Maze surface width >= 180px`).toBeGreaterThanOrEqual(180);
            expect(box?.height ?? 0, `[${vp.name}] Maze surface height >= 160px`).toBeGreaterThanOrEqual(160);
          }
        }

        assertZeroErrors(bag, `S3-VOL2-${vp.name}`);
      } finally {
        await context.close();
      }
    }
  });

  test('[S3-VOL2-HP] Vol 2 Hidden Pictures (Coral Reef Hunt) canvas & 10-object checklist stay visible across all 4 viewports', async ({
    browser,
  }) => {
    test.setTimeout(120_000);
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
        await ensureSprint3LibraryAvailable(page);
        await page.goto('./', { waitUntil: 'networkidle' });
        await page.evaluate(() => window.localStorage.clear());
        await page.reload({ waitUntil: 'networkidle' });
        await waitForCoverReady(page);
        await selectVolumeFromCover(page, 'vol2');

        await openPageByPuzzleIdOrTitle(page, 'v2-p02-hidden-pictures', 'Coral Reef Hunt');
        await assertCoreLayoutInvariants(page, vp, 'v2-p02-hidden-pictures');
        await expect(page.locator('button[data-live-zoom]')).toBeVisible({ timeout: 8000 });
        const canvasBox = await page.locator('canvas').first().boundingBox();
        expect(canvasBox?.width ?? 0, `[${vp.name}] Coral Reef canvas width >= 220px`).toBeGreaterThanOrEqual(220);
        expect(canvasBox?.height ?? 0, `[${vp.name}] Coral Reef canvas height >= 180px`).toBeGreaterThanOrEqual(180);

        const checklist =
          vp.name === 'desktop_1280x800'
            ? page.locator('section.fb-desktop-field-ledger[aria-label="Curio Field Notes"]')
            : page.locator('[role="list"][aria-label*="Hidden objects"]');
        const listBox = await checklist.boundingBox();
        expect(
          listBox?.height ?? 0,
          `[${vp.name}][P0-HP-COLLAPSE-01] Hidden Pictures checklist must be visible (>= 60px tall, got ${listBox?.height ?? 0}px)`,
        ).toBeGreaterThanOrEqual(60);

        assertZeroErrors(bag, `S3-VOL2-HP-${vp.name}`);
      } finally {
        await context.close();
      }
    }
  });

  test('[S3-ARCADE-4VP] Brass Arcade 5 newly unlocked game types play cleanly across all 4 viewports', async ({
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
        await ensureSprint3LibraryAvailable(page);
        await page.goto('./', { waitUntil: 'networkidle' });
        await page.evaluate(() => window.localStorage.clear());
        await page.reload({ waitUntil: 'networkidle' });
        await waitForCoverReady(page);
        await selectVolumeFromCover(page, 'arcade');

        // 1. Clockwork Bridges
        await openPageByPuzzleIdOrTitle(page, 'a01-clockwork-bridges', 'Clockwork Bridges');
        await assertCoreLayoutInvariants(page, vp, 'arcade-clockwork-bridges');
        const firstCorridor = page.locator('[data-corridor]').first();
        await expect(firstCorridor).toBeAttached({ timeout: 8000 });
        const firstCorKey = (await firstCorridor.getAttribute('data-corridor')) ?? '';
        const [cbIdA, cbIdB] = firstCorKey.split('-');
        const cbBoxA = await page.locator(`[data-island-id="${cbIdA}"]`).boundingBox();
        const cbBoxB = await page.locator(`[data-island-id="${cbIdB}"]`).boundingBox();
        expect(cbBoxA && cbBoxB, `[${vp.name}] Clockwork Bridges endpoint islands boundingBox`).toBeTruthy();
        const midX = (cbBoxA!.x + cbBoxA!.width / 2 + cbBoxB!.x + cbBoxB!.width / 2) / 2;
        const midY = (cbBoxA!.y + cbBoxA!.height / 2 + cbBoxB!.y + cbBoxB!.height / 2) / 2;
        await page.mouse.click(midX, midY);
        await expect(firstCorridor).toHaveAttribute('data-bridge-count', '1', { timeout: 5000 });
        await page.mouse.click(midX, midY);
        await expect(firstCorridor).toHaveAttribute('data-bridge-count', '2', { timeout: 5000 });

        // 2. Gilded Calcudoku
        await openPageByPuzzleIdOrTitle(page, 'a02-gilded-calcudoku', 'Gilded Calcudoku');
        await assertCoreLayoutInvariants(page, vp, 'arcade-gilded-calcudoku');
        const calcCell = page.locator('[data-calc-cell]').first();
        await expect(calcCell).toBeVisible({ timeout: 8000 });
        await calcCell.click();
        const calcDigit = page.locator('button', { hasText: /^3$/ }).first();
        await expect(calcDigit).toBeVisible({ timeout: 5000 });
        await calcDigit.click();
        await expect(calcCell).toContainText('3');

        // 3. Lantern Gallery
        await openPageByPuzzleIdOrTitle(page, 'a03-lantern-gallery', 'Lantern Gallery');
        await assertCoreLayoutInvariants(page, vp, 'arcade-lantern-gallery');
        const floorCell = page.locator('[data-cell-kind="open"]').first();
        await expect(floorCell).toBeVisible({ timeout: 8000 });
        await floorCell.click();
        await expect(floorCell).toHaveAttribute('data-cell-state', 'lantern', { timeout: 5000 });
        await expect(floorCell).toHaveAttribute('data-lit', 'true');

        // 4. Cross-Wordle
        await openPageByPuzzleIdOrTitle(page, 'a04-cross-wordle', 'Cross-Wordle');
        await assertCoreLayoutInvariants(page, vp, 'arcade-cross-wordle');
        const swapsCounter = page.locator('[data-swaps-left]').first();
        await expect(swapsCounter).toBeVisible({ timeout: 8000 });
        const beforeSwaps = Number(await swapsCounter.getAttribute('data-swaps-left'));
        const unlockedTiles = page.locator('[data-cw-tile][data-cw-feedback]:not([data-cw-feedback="G"])');
        expect(await unlockedTiles.count()).toBeGreaterThanOrEqual(2);
        await unlockedTiles.nth(0).click();
        await unlockedTiles.nth(1).click();
        const afterSwaps = Number(await swapsCounter.getAttribute('data-swaps-left'));
        expect(afterSwaps, `[${vp.name}] Cross-Wordle swap must decrement counter by 1`).toBe(beforeSwaps - 1);

        // 5. Clockwork Jumble
        await openPageByPuzzleIdOrTitle(page, 'a05-clockwork-jumble', 'Clockwork Jumble');
        await assertCoreLayoutInvariants(page, vp, 'arcade-clockwork-jumble');
        // Pass 18 [P0-VETO4-360-JUMBLE]: on 360x660, locked ? bank stays tucked until words solved or punchline focused
        if (vp.name === 'portrait_360x660') {
          const punchlineSlots = page.locator('[data-jumble-punchline-slots="true"]').first();
          await expect(punchlineSlots).toBeVisible({ timeout: 5000 });
          await punchlineSlots.click();
        }
        const shuffleJumbleBtn = page.locator('[data-jumble-shuffle="true"]');
        await expect(shuffleJumbleBtn).toBeVisible({ timeout: 8000 });
        const shuffleBox = await shuffleJumbleBtn.boundingBox();
        expect(shuffleBox?.height ?? 0, `[${vp.name}] Jumble Shuffle >= 44px`).toBeGreaterThanOrEqual(43.5);
        await shuffleJumbleBtn.click();
        const firstTile = page.locator('[data-jumble-tile]').first();
        await expect(firstTile).toBeVisible({ timeout: 5000 });
        await firstTile.click();

        assertZeroErrors(bag, `S3-ARCADE-${vp.name}`);
      } finally {
        await context.close();
      }
    }
  });

  test('[S3-NO-SPOILER] Cross-Wordle and Clockwork Jumble never leak secret answers on loss or wrong guess', async ({
    browser,
  }) => {
    test.setTimeout(120_000);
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
      await ensureSprint3LibraryAvailable(page);
      await page.goto('./', { waitUntil: 'networkidle' });
      await page.evaluate(() => window.localStorage.clear());
      await page.reload({ waitUntil: 'networkidle' });
      await waitForCoverReady(page);
      await selectVolumeFromCover(page, 'arcade');

      // --- Part A: Cross-Wordle exhaust parSwaps -> strict No-Spoiler + >= 44px Try Again ---
      await openPageByPuzzleIdOrTitle(page, 'a04-cross-wordle', 'Cross-Wordle');
      const cwStarter = bonusGamesSeed.bonusGames.find((g) => g.type === 'cross-wordle')
        ?.starterPuzzles?.[0] as {
        parSwaps: number;
        startGrid: string[];
        solutionGrid: string[];
        words: { across: Array<{ word: string }>; down: Array<{ word: string }> };
      };
      const targetWords = [
        ...cwStarter.words.across.map((w) => w.word.toUpperCase()),
        ...cwStarter.words.down.map((w) => w.word.toUpperCase()),
      ];

      // Find two mismatched unlocked tiles whose mutual swap NEVER lands either tile in its green solution spot
      const unlockedCoords: Array<[number, number, string, string]> = [];
      for (let r = 0; r < 5; r++) {
        for (let c = 0; c < 5; c++) {
          const sCh = cwStarter.startGrid[r]?.[c] ?? '#';
          const tCh = cwStarter.solutionGrid[r]?.[c] ?? '#';
          if (sCh !== '#' && sCh !== tCh) {
            unlockedCoords.push([r, c, sCh, tCh]);
          }
        }
      }
      let safePair: [string, string] | null = null;
      for (let i = 0; i < unlockedCoords.length && !safePair; i++) {
        for (let j = i + 1; j < unlockedCoords.length; j++) {
          const [r1, c1, s1, t1] = unlockedCoords[i]!;
          const [r2, c2, s2, t2] = unlockedCoords[j]!;
          if (s1 !== s2 && s1 !== t2 && s2 !== t1) {
            safePair = [`${r1},${c1}`, `${r2},${c2}`];
            break;
          }
        }
      }
      expect(safePair, 'Must find a non-locking tile swap pair to deterministically reach 0 swaps').not.toBeNull();
      const tileA = page.locator(`[data-cw-tile="${safePair![0]}"]`);
      const tileB = page.locator(`[data-cw-tile="${safePair![1]}"]`);

      for (let step = 0; step < cwStarter.parSwaps; step++) {
        await tileA.click();
        await tileB.click();
      }

      const retryCw = page.locator('[data-cw-retry="true"]');
      await expect(retryCw, 'Cross-Wordle Try Again button must appear on 0 swaps left').toBeVisible({
        timeout: 8000,
      });
      const retryCwBox = await retryCw.boundingBox();
      expect(retryCwBox?.height ?? 0, 'Cross-Wordle Try Again height >= 44px').toBeGreaterThanOrEqual(43.5);

      const cwBodyText = (await page.locator('body').innerText()).toUpperCase();
      for (const secretWord of targetWords) {
        expect(
          cwBodyText,
          `[NO-SPOILER] Cross-Wordle MUST NOT reveal secret word "${secretWord}" on loss`,
        ).not.toContain(secretWord);
      }

      await retryCw.click();
      await expect(page.locator('[data-swaps-left]').first()).toHaveAttribute(
        'data-swaps-left',
        String(cwStarter.parSwaps),
        { timeout: 5000 },
      );

      // --- Part B: Clockwork Jumble wrong guess + lost state -> strict No-Spoiler + >= 44px Try Again ---
      await openPageByPuzzleIdOrTitle(page, 'a05-clockwork-jumble', 'Clockwork Jumble');
      const cjStarter = bonusGamesSeed.bonusGames.find((g) => g.type === 'clockwork-jumble')
        ?.starterPuzzles?.[0] as {
        punchlineAnswer: string;
        words: Array<{ word: string; scrambled: string; circledIndices: number[] }>;
      };
      const secretPunchline = cjStarter.punchlineAnswer.toUpperCase();
      const firstSecretWord = cjStarter.words[0]!.word.toUpperCase();
      const firstScrambled = cjStarter.words[0]!.scrambled.toUpperCase();

      for (const ch of firstScrambled) {
        await page.locator(`.fb-qwerty button[data-key="${ch}"]`).first().click();
      }
      await page.waitForTimeout(250);
      const afterWrongWordText = (await page.locator('body').innerText()).toUpperCase();
      expect(
        afterWrongWordText,
        `[NO-SPOILER] Jumble wrong guess must not leak word "${firstSecretWord}"`,
      ).not.toContain(firstSecretWord);
      expect(
        afterWrongWordText,
        `[NO-SPOILER] Jumble wrong guess must not leak punchline "${secretPunchline}"`,
      ).not.toContain(secretPunchline);

      // Hydrate lost Jumble state under manifest puzzleId ('a05-clockwork-jumble') & reload
      await page.evaluate(() => {
        const key = 'folded_back_save_v1_arcade';
        const raw = window.localStorage.getItem(key);
        const parsed = raw
          ? JSON.parse(raw)
          : {
              schemaVersion: 1,
              muted: false,
              volume: 0.8,
              reducedMotion: 'system',
              activePageNumber: 5,
              vaultCracked: false,
              folioFilter: { mode: 'all', customTypes: [], activePresetId: null },
              bookmarks: {},
              puzzles: {},
            };
        parsed.activePageNumber = 5;
        parsed.puzzles['a05-clockwork-jumble'] = {
          stateVersion: 1,
          puzzleId: 'a05-clockwork-jumble',
          kind: 'clockwork-jumble',
          solved: false,
          bookmarked: false,
          elapsedMs: 12000,
          hintsUsed: 0,
          progressPercent: 0,
          data: {
            wordInputs: ['', '', '', ''],
            solvedWordIndices: [],
            punchlineInput: '',
            bankOrder: [0, 1, 2, 3, 4, 5, 6],
            focus: { kind: 'punchline' },
            solved: false,
            status: 'lost',
            undoStack: [],
            redoStack: [],
            hintsUsed: 0,
            replayIndex: 0,
          },
        };
        window.localStorage.setItem(key, JSON.stringify(parsed));
        window.localStorage.setItem('gm_active_volume_v1', 'arcade');
      });

      await page.reload({ waitUntil: 'networkidle' });
      await openPageByPuzzleIdOrTitle(page, 'a05-clockwork-jumble', 'Clockwork Jumble');

      const retryJumble = page.locator('[data-jumble-retry="true"]');
      await expect(retryJumble, 'Clockwork Jumble Try Again button must appear on lost state').toBeVisible({
        timeout: 8000,
      });
      const retryJumbleBox = await retryJumble.boundingBox();
      expect(retryJumbleBox?.height ?? 0, 'Clockwork Jumble Try Again height >= 44px').toBeGreaterThanOrEqual(43.5);

      const lostJumbleText = (await page.locator('body').innerText()).toUpperCase();
      expect(
        lostJumbleText,
        `[NO-SPOILER] Jumble lost state must NEVER leak punchline "${secretPunchline}"`,
      ).not.toContain(secretPunchline);
      expect(lostJumbleText).toContain('LOCKED');

      await retryJumble.click();
      await expect(retryJumble).toHaveCount(0, { timeout: 5000 });
      await expect(page.locator('[data-jumble-shuffle="true"]')).toBeVisible({ timeout: 5000 });

      assertZeroErrors(bag, 'S3-NO-SPOILER');
    } finally {
      await context.close();
    }
  });

  test('[S3-ROUND11-LOCK] Round 11 fixes: Crossword zero-softlock reset, Hangman Call-It Backspace, Connections Pin-lock Shuffle & Tier Emblems', async ({
    browser,
  }) => {
    test.setTimeout(120_000);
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

      // 1. [P0-BLOCKER-P11-SOFTLOCK]: Solve p.01 Mini Crossword -> Play Again -> verify fresh typing works (zero softlock!)
      await openPageByPuzzleIdOrTitle(page, 'p01-mini-crossword', 'Mini Crossword');
      const p01 = (await (await page.request.get('./puzzles/vol1/p01-mini-crossword.json')).json()) as {
        rows: number;
        cols: number;
        solutionGrid: string[];
      };
      // Type exact letters into every non-black cell via custom paper QWERTY
      for (let r = 0; r < p01.rows; r++) {
        for (let c = 0; c < p01.cols; c++) {
          const ch = p01.solutionGrid[r]?.[c] ?? '#';
          if (ch === '#' || ch === '.') continue;
          const cell = page.locator(`[role="gridcell"][aria-label*="Row ${r + 1} Column ${c + 1}"]`).first();
          await cell.click();
          await page.locator(`.fb-qwerty button[data-key="${ch.toUpperCase()}"]`).first().click();
        }
      }
      // Wait for solved ceremony -> click Play Again / Admire -> ensure fresh edit works without softlock
      const playAgainBtn = page.locator('button', { hasText: /Play Again|Admire Page/i }).first();
      await expect(playAgainBtn).toBeVisible({ timeout: 8000 });
      const btnText = (await playAgainBtn.innerText()).trim();
      if (/Play Again/i.test(btnText)) {
        await playAgainBtn.click();
      } else {
        await playAgainBtn.click();
        const resetBtn = page.locator('button[aria-label*="Reset"], button', { hasText: /Reset|Clear Page/i }).first();
        if (await resetBtn.isVisible().catch(() => false)) {
          await resetBtn.click();
          const confirmBtn = page.locator('button', { hasText: /Confirm|Clear/i }).first();
          if (await confirmBtn.isVisible().catch(() => false)) await confirmBtn.click();
        }
      }
      // Verify Page 11 Classic Crossword also opens & accepts live typing cleanly
      await openPageByPuzzleIdOrTitle(page, 'p11-classic-crossword', '7x7 Crossword');
      const firstOpenCell = page.locator('[role="gridcell"]').first();
      await expect(firstOpenCell).toBeVisible({ timeout: 8000 });
      await firstOpenCell.click();
      await page.locator('.fb-qwerty button[data-key="A"]').first().click();
      await expect(firstOpenCell).toContainText('A', { timeout: 5000 });

      // 2. [P1-MAJOR-P07-CALLIT]: Hangman Call-It Backspace >= 44px works cleanly
      await openPageByPuzzleIdOrTitle(page, 'p07-hangman', 'Hangman');
      const callItBtn = page.locator('[data-hangman-call-it="true"], button', { hasText: /Call It/i }).first();
      await expect(callItBtn).toBeVisible({ timeout: 8000 });
      await callItBtn.click();
      await page.locator('.fb-qwerty button[data-key="A"]').first().click();
      await page.locator('.fb-qwerty button[data-key="B"]').first().click();
      const callItBackspace = page.locator('[data-hangman-callit-backspace="true"]');
      await expect(callItBackspace).toBeVisible({ timeout: 5000 });
      const bsBox = await callItBackspace.boundingBox();
      expect(bsBox?.height ?? 0, 'Hangman Call-It Backspace height >= 44px').toBeGreaterThanOrEqual(43.5);
      await callItBackspace.click();

      // 3. [P1-MAJOR-P08-PIN-SYM]: Connections Pin-lock mode + Shuffle keeps pinned tile anchored
      await openPageByPuzzleIdOrTitle(page, 'p08-connections', 'Connections');
      const pinToggle = page.locator('[data-conn-pin-toggle="true"]');
      await expect(pinToggle).toBeVisible({ timeout: 8000 });
      await pinToggle.click();
      await expect(page.locator('[data-conn-pin-banner="true"]')).toBeVisible({ timeout: 5000 });
      const firstConnTile = page.locator('[role="gridcell"]').first();
      const firstTileWord = (await firstConnTile.innerText()).trim();
      await firstConnTile.click();
      await expect(page.locator('[data-pinned="true"]')).toHaveCount(1, { timeout: 5000 });
      // Exit pin mode and shuffle — pinned tile MUST stay in place at index 0!
      await pinToggle.click();
      const shuffleConnBtn = page.locator('button', { hasText: /^Shuffle$/i }).first();
      await expect(shuffleConnBtn).toBeVisible({ timeout: 5000 });
      await shuffleConnBtn.click();
      const afterShuffleWord = (await page.locator('[role="gridcell"]').first().innerText()).trim();
      expect(afterShuffleWord, '[P1-MAJOR-P08-PIN-SYM] Pinned tile must stay anchored on Shuffle').toBe(firstTileWord);

      assertZeroErrors(bag, 'S3-ROUND11-LOCK');
    } finally {
      await context.close();
    }
  });

  test('[S3-ROUND12-LOCK] Round 12 External QA Locks: clamped volume counters, zero wind CHIME on Vol 2, Jumble 0px right overflow & Play Again reset, Cryptogram zero top-clip, Calcudoku 5-key pad & single Undo', async ({
    browser,
  }) => {
    test.setTimeout(150_000);

    // 1. Mobile Portrait 390x844 + Compact 360x660 checks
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
        await ensureSprint3LibraryAvailable(page);
        await page.goto('./', { waitUntil: 'networkidle' });

        // Inject 13 real Vol 1 solved pages + 3 orphan/stale solved IDs to prove numerator NEVER exceeds 13/13!
        await page.evaluate(() => {
          window.localStorage.clear();
          const fakeSolved: Record<string, unknown> = {};
          const realIds = [
            'p01-mini-crossword', 'p02-whats-wrong', 'p03-dot-to-dot-moth', 'p04-nonogram-watch',
            'p05-wordle', 'p06-word-search', 'p07-hangman', 'p08-connections', 'p09-rebus',
            'p10-murdle', 'p11-classic-crossword', 'p12-showcase-coloring', 'p13-spot-diff',
            'orphan-legacy-01', 'orphan-legacy-02', 'orphan-legacy-03',
          ];
          for (const id of realIds) {
            fakeSolved[id] = {
              stateVersion: 1,
              puzzleId: id,
              kind: 'wordle',
              solved: true,
              bookmarked: false,
              elapsedMs: 1000,
              hintsUsed: 0,
              progressPercent: 100,
              data: {},
            };
          }
          window.localStorage.setItem(
            'folded_back_save_v1',
            JSON.stringify({
              schemaVersion: 1,
              muted: false,
              volume: 0.8,
              reducedMotion: 'system',
              activePageNumber: null,
              vaultCracked: false,
              folioFilter: { mode: 'all', customTypes: [], activePresetId: null },
              bookmarks: {},
              puzzles: fakeSolved,
            }),
          );
        });
        await page.reload({ waitUntil: 'networkidle' });
        await waitForCoverReady(page);

        // Assert every volume tab numerator <= denominator (Vol. 01 <= 13/13, Vol. 02 <= 13/13, Arcade <= 5/5)
        const tabTallies = await page.evaluate(() => {
          return Array.from(document.querySelectorAll('.fb-volume-tab')).map((el) => {
            const tallyEl = el.querySelector('.fb-volume-tab-tally');
            return {
              id: el.getAttribute('data-volume-id') ?? '',
              text: (tallyEl?.textContent || (el as HTMLElement).innerText || '').trim(),
            };
          });
        });
        for (const item of tabTallies) {
          const m = item.text.match(/(\d+)\s*\/\s*(\d+)/);
          expect(m, `[${vp.name}] Volume tab ${item.id} must show X/Y tally`).not.toBeNull();
          const num = Number(m![1]);
          const den = Number(m![2]);
          expect(
            num,
            `[${vp.name}] Volume ${item.id} numerator (${num}) must NEVER exceed denominator (${den})`,
          ).toBeLessThanOrEqual(den);
        }

        // Vol. 02 Gallery promo text MUST NEVER contain "wind CHIME"
        await selectVolumeFromCover(page, 'vol2');
        await openTocFromAnywhere(page);
        const vol2TocText = await page.locator('.fb-toc').innerText();
        expect(
          vol2TocText,
          `[${vp.name}] Vol. 02 Gallery promo copy must NEVER mention "wind CHIME"`,
        ).not.toMatch(/wind\s+CHIME/i);

        // Switch to Arcade -> check Clockwork Jumble 0px right-border overflow on 360x660 & 390x844
        await page.locator('.fb-toc button', { hasText: /Cover/i }).first().click();
        await waitForCoverReady(page);
        await selectVolumeFromCover(page, 'arcade');
        await openPageByPuzzleIdOrTitle(page, 'a05-clockwork-jumble', 'Clockwork Jumble');
        await assertCoreLayoutInvariants(page, vp, 'r12-jumble-overflow');
        const jumbleRightClip = await page.evaluate(() => {
          const vw = window.innerWidth;
          const bad: string[] = [];
          for (const el of document.querySelectorAll('[data-bezel], [data-jumble-row], [data-jumble-tile]')) {
            const r = el.getBoundingClientRect();
            if (r.width > 0 && r.right > vw + 1.5) {
              bad.push(`${el.tagName}[r=${r.right.toFixed(1)} > vw=${vw}]`);
            }
          }
          return bad;
        });
        expect(jumbleRightClip, `[${vp.name}] Clockwork Jumble must have 0px right-border overflow`).toEqual([]);

        if (vp.width === 390) {
          // 5x5 Calcudoku (a02): PaperLogicPad MUST have NO '6' key and NO duplicate Undo button!
          await openPageByPuzzleIdOrTitle(page, 'a02-gilded-calcudoku', 'Gilded Calcudoku');
          await expect(page.locator('[aria-label="Number Logic Pad"]')).toBeVisible({ timeout: 8000 });
          await expect(
            page.locator('[aria-label="Number Logic Pad"] button[aria-label="Number 6"]'),
            '[390x844] 5x5 Calcudoku PaperLogicPad must NOT render a "6" key',
          ).toHaveCount(0);
          await expect(
            page.locator('[aria-label="Number Logic Pad"] button[aria-label="Number 5"]'),
          ).toBeVisible();
          const visibleUndoCount = await page.locator('button[aria-label*="Undo"]:visible').count();
          expect(
            visibleUndoCount,
            `[390x844] 5x5 Calcudoku must NOT show duplicate Undo buttons (found ${visibleUndoCount})`,
          ).toBeLessThanOrEqual(1);

          // Play Again clean reset on Cross-Wordle (a04) and Clockwork Jumble (a05)
          await openPageByPuzzleIdOrTitle(page, 'a04-cross-wordle', 'Cross-Wordle');
          const cwSwapsBefore = Number(await page.locator('[data-swaps-left]').first().getAttribute('data-swaps-left'));
          const cwUnlocked = page.locator('[data-cw-tile][data-cw-feedback]:not([data-cw-feedback="G"])');
          await cwUnlocked.nth(0).click();
          await cwUnlocked.nth(1).click();
          const cwSwapsMid = Number(await page.locator('[data-swaps-left]').first().getAttribute('data-swaps-left'));
          expect(cwSwapsMid).toBe(cwSwapsBefore - 1);
          // Trigger Reset / Play Again via page ribbon
          await page.locator('button[aria-label*="Open page ribbon"]:visible').first().click();
          const clearBtnCw = page.locator('button:visible', { hasText: /Clear Page|Play Again|Reset/i }).first();
          await expect(clearBtnCw).toBeVisible({ timeout: 5000 });
          await clearBtnCw.click();
          const confirmCw = page
            .locator('button:visible', { hasText: /Tap again to reset|Confirm|Yes|Clear/i })
            .first();
          if (await confirmCw.isVisible().catch(() => false)) {
            await confirmCw.click();
          }
          await expect(page.locator('[data-swaps-left]').first()).toHaveAttribute(
            'data-swaps-left',
            String(cwSwapsBefore),
            { timeout: 5000 },
          );

          await openPageByPuzzleIdOrTitle(page, 'a05-clockwork-jumble', 'Clockwork Jumble');
          await page.locator('[data-jumble-tile]').first().click();
          await page.locator('button[aria-label*="Open page ribbon"]:visible').first().click();
          const clearBtnCj = page.locator('button:visible', { hasText: /Clear Page|Play Again|Reset/i }).first();
          await expect(clearBtnCj).toBeVisible({ timeout: 5000 });
          await clearBtnCj.click();
          const confirmCj = page
            .locator('button:visible', { hasText: /Tap again to reset|Confirm|Yes|Clear/i })
            .first();
          if (await confirmCj.isVisible().catch(() => false)) {
            await confirmCj.click();
          }
          await expect(page.locator('[data-jumble-shuffle="true"]')).toBeVisible({ timeout: 5000 });
        }

        assertZeroErrors(bag, `S3-ROUND12-${vp.name}`);
      } finally {
        await context.close();
      }
    }

    // 2. Cryptogram (Vol. 2 Page 7: v2-p06-cryptogram) Line 1 zero top clipping on BOTH 390x844 AND 844x390
    for (const vp of [VIEWPORTS[0]!, VIEWPORTS[2]!]) {
      const context = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        isMobile: vp.isMobile,
        hasTouch: vp.hasTouch,
        deviceScaleFactor: vp.deviceScaleFactor,
      });
      const page = await context.newPage();
      const bag = attachErrorListeners(page);

      try {
        await ensureSprint3LibraryAvailable(page);
        await page.goto('./', { waitUntil: 'networkidle' });
        await page.evaluate(() => window.localStorage.clear());
        await page.reload({ waitUntil: 'networkidle' });
        await waitForCoverReady(page);
        await selectVolumeFromCover(page, 'vol2');
        await openPageByPuzzleIdOrTitle(page, 'v2-p06-cryptogram', 'Cryptogram');
        await assertCoreLayoutInvariants(page, vp, 'r12-cryptogram-topclip');

        const clipInfo = await page.evaluate(() => {
          const bezel = document.querySelector('[data-bezel]') as HTMLElement | null;
          if (!bezel) return { ok: false, reason: 'missing bezel' };
          const bezelRect = bezel.getBoundingClientRect();
          const firstTile = bezel.querySelector('button') as HTMLElement | null;
          if (!firstTile) return { ok: false, reason: 'missing first cipher tile button' };
          const tileRect = firstTile.getBoundingClientRect();
          const scrollParent = firstTile.closest('[style*="overflow"]') as HTMLElement | null;
          const parentTop = scrollParent ? scrollParent.getBoundingClientRect().top : bezelRect.top;
          return {
            ok: tileRect.top >= 0 && tileRect.top >= parentTop - 1.5,
            tileTop: tileRect.top,
            parentTop,
            bezelTop: bezelRect.top,
            reason: `tileTop=${tileRect.top.toFixed(1)} parentTop=${parentTop.toFixed(1)} bezelTop=${bezelRect.top.toFixed(1)}`,
          };
        });
        expect(
          clipInfo.ok,
          `[${vp.name}] Cryptogram Line 1 must NOT clip at top (${clipInfo.reason})`,
        ).toBe(true);

        assertZeroErrors(bag, `S3-ROUND12-CRYPTO-${vp.name}`);
      } finally {
        await context.close();
      }
    }
  });

  test('[S3-ROUND13A-LOCK] Round 13A Locks: Coral Reef above-fold checklist & Desktop zero unfound clue leak, Codeword 18-code legend 0px clip & non-inflating duplicate progress, 9x9 Sudoku >=36px/38px cells', async ({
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
        await ensureSprint3LibraryAvailable(page);
        await page.goto('./', { waitUntil: 'networkidle' });
        await page.evaluate(() => window.localStorage.clear());
        await page.reload({ waitUntil: 'networkidle' });
        await waitForCoverReady(page);
        await selectVolumeFromCover(page, 'vol2');

        // 1. Vol. 02 p.02 (Coral Reef Hunt / v2-p02-hidden-pictures)
        if (vp.name === 'portrait_390x844' || vp.name === 'portrait_360x660') {
          await openPageByPuzzleIdOrTitle(page, 'v2-p02-hidden-pictures', 'Coral Reef Hunt');
          await assertCoreLayoutInvariants(page, vp, 'r13a-coral-reef-portrait');

          const checklist = page.locator('[aria-label="Hidden objects checklist"]');
          await expect(checklist, `[${vp.name}] Hidden objects checklist must be visible`).toBeVisible({
            timeout: 8000,
          });

          const hpStats = await page.evaluate(() => {
            const list = document.querySelector('[aria-label="Hidden objects checklist"]') as HTMLElement | null;
            if (!list) return null;
            const listRect = list.getBoundingClientRect();
            const items = Array.from(list.querySelectorAll('[role="listitem"]'));
            let visibleAboveFold = 0;
            for (const item of items) {
              const r = item.getBoundingClientRect();
              if (
                r.height >= 28 &&
                r.top >= listRect.top - 2 &&
                r.bottom <= Math.min(listRect.bottom, window.innerHeight) + 2
              ) {
                visibleAboveFold++;
              }
            }
            return {
              vh: window.innerHeight,
              top: listRect.top,
              bottom: listRect.bottom,
              height: listRect.height,
              totalItems: items.length,
              visibleAboveFold,
            };
          });
          expect(hpStats, `[${vp.name}] Hidden objects checklist bounding metrics must exist`).not.toBeNull();
          expect(
            hpStats!.bottom,
            `[${vp.name}] Coral Reef checklist bottom (${hpStats!.bottom.toFixed(1)}px) must sit 100% above fold (vh=${hpStats!.vh}px)`,
          ).toBeLessThanOrEqual(hpStats!.vh + 1.5);
          expect(
            hpStats!.height,
            `[${vp.name}] Coral Reef checklist height (${hpStats!.height.toFixed(1)}px) must be >= 80px`,
          ).toBeGreaterThanOrEqual(80);
          expect(
            hpStats!.visibleAboveFold,
            `[${vp.name}] Coral Reef checklist must show >= 6 items above the fold (saw ${hpStats!.visibleAboveFold}/${hpStats!.totalItems})`,
          ).toBeGreaterThanOrEqual(6);
        } else if (vp.name === 'desktop_1280x800') {
          await openPageByPuzzleIdOrTitle(page, 'v2-p02-hidden-pictures', 'Coral Reef Hunt');
          await assertCoreLayoutInvariants(page, vp, 'r13a-coral-reef-desktop');

          const hpData = (await (await page.request.get('./puzzles/vol2/v2-p02-hidden-pictures.json')).json()) as {
            objects: Array<{ id: string; name: string; clue: string }>;
          };
          const ledger = page.locator('section.fb-desktop-field-ledger[aria-label="Curio Field Notes"]');
          await expect(ledger, '[desktop_1280x800] Right-page Curio Checklist ledger must be visible').toBeVisible({
            timeout: 8000,
          });
          await expect(ledger).toContainText('Curio Checklist');
          await expect(
            ledger.locator('.fb-field-ledger-caption'),
            '[desktop_1280x800] Unfound Curio Checklist items must render 0 clue captions',
          ).toHaveCount(0);

          const ledgerText = await ledger.innerText();
          const bodyText = await page.locator('body').innerText();
          for (const obj of hpData.objects) {
            expect(ledgerText, `[desktop_1280x800] Curio Checklist must list "${obj.name}"`).toContain(obj.name);
            expect(
              ledgerText,
              `[desktop_1280x800] Curio Checklist MUST NOT leak unfound clue for "${obj.name}": "${obj.clue}"`,
            ).not.toContain(obj.clue);
            expect(
              bodyText,
              `[desktop_1280x800] Page body MUST NOT leak unfound clue for "${obj.name}" before tap/find`,
            ).not.toContain(obj.clue);
          }
        }

        // 2. Vol. 02 p.08 (Codeword / v2-p07-codeword) across ALL 4 viewports
        await openPageByPuzzleIdOrTitle(page, 'v2-p07-codeword', 'Codeword');
        await assertCoreLayoutInvariants(page, vp, 'r13a-codeword');

        const legend = page.locator('[aria-label="Cipher number legend"]');
        await expect(legend, `[${vp.name}] Codeword Cipher number legend must be visible`).toBeVisible({
          timeout: 8000,
        });
        await expect(
          legend.locator('button'),
          `[${vp.name}] Codeword Cipher number legend must render all 18 codes`,
        ).toHaveCount(18);

        const legendMetrics = await page.evaluate(() => {
          const el = document.querySelector('[aria-label="Cipher number legend"]') as HTMLElement | null;
          if (!el) return null;
          const lr = el.getBoundingClientRect();
          const vw = window.innerWidth;
          const btns = Array.from(el.querySelectorAll('button'));
          const clipped: string[] = [];
          const codes = new Set<number>();
          for (const btn of btns) {
            const br = btn.getBoundingClientRect();
            const m = (btn.textContent || '').trim().match(/^(\d+)/);
            if (m) codes.add(Number(m[1]));
            if (
              br.width <= 0 ||
              br.left < -1.5 ||
              br.right > vw + 1.5 ||
              br.right > lr.right + 1.5
            ) {
              clipped.push(`${(btn.textContent || '').trim()}[l=${br.left.toFixed(1)},r=${br.right.toFixed(1)},lr=${lr.right.toFixed(1)},vw=${vw}]`);
            }
          }
          const missingCodes: number[] = [];
          for (let c = 1; c <= 18; c++) {
            if (!codes.has(c)) missingCodes.push(c);
          }
          return {
            vw,
            left: lr.left,
            right: lr.right,
            scrollWidth: el.scrollWidth,
            clientWidth: el.clientWidth,
            codeCount: codes.size,
            missingCodes,
            clipped,
          };
        });
        expect(legendMetrics, `[${vp.name}] Codeword legend metrics must exist`).not.toBeNull();
        expect(legendMetrics!.missingCodes, `[${vp.name}] Codeword legend missing codes`).toEqual([]);
        expect(
          legendMetrics!.scrollWidth,
          `[${vp.name}] Codeword legend horizontal scrollWidth (${legendMetrics!.scrollWidth}) must <= clientWidth (${legendMetrics!.clientWidth})`,
        ).toBeLessThanOrEqual(legendMetrics!.clientWidth + 1.5);
        expect(
          legendMetrics!.right,
          `[${vp.name}] Codeword legend right (${legendMetrics!.right.toFixed(1)}) must <= vw (${legendMetrics!.vw})`,
        ).toBeLessThanOrEqual(legendMetrics!.vw + 1.5);
        expect(
          legendMetrics!.clipped,
          `[${vp.name}] Codeword legend buttons must have 0px horizontal clipping`,
        ).toEqual([]);

        if (vp.name === 'portrait_390x844') {
          // Verify duplicate letter (starter 'E') is REJECTED cleanly (stays blank, flags DUPLICATE, counter stays 3/18!)
          const counterEl = page.locator('.fb-context-counter:visible').first();
          await expect(counterEl).toHaveText('3/18', { timeout: 5000 });

          const blankCell = page.locator('[role="gridcell"][aria-label*=", blank"]').first();
          await expect(blankCell).toBeVisible({ timeout: 5000 });
          const blankLabelBefore = (await blankCell.getAttribute('aria-label')) ?? '';
          const codeMatch = blankLabelBefore.match(/Code\s+(\d+)/i);
          expect(codeMatch, '[390x844] Blank codeword cell must expose Code number').not.toBeNull();
          const targetCode = codeMatch![1]!;
          await blankCell.click();
          await page.locator('.fb-qwerty button[data-key="E"]').first().click();

          await expect(
            page.locator('.fb-context-label:visible').first(),
            '[390x844] Attempting duplicate starter letter E must flag DUPLICATE warning',
          ).toContainText('DUPLICATE', { timeout: 5000 });
          await expect(
            counterEl,
            '[390x844] Attempting duplicate letter E MUST NOT increment progress numerator past 3/18',
          ).toHaveText('3/18');
          await expect(
            page.locator(`[role="gridcell"][aria-label^="Code ${targetCode},"]`).first(),
            `[390x844] Rejected duplicate E must leave Code #${targetCode} cleanly blank (unpolluted)`,
          ).toHaveAttribute('aria-label', new RegExp(`^Code ${targetCode}, blank$`));

          // Sanity proof that a fresh distinct letter ('T') DOES fill Code #targetCode and advance 3/18 -> 4/18
          await page.locator('.fb-qwerty button[data-key="T"]').first().click();
          await expect(counterEl, '[390x844] Distinct letter T must increment numerator to 4/18').toHaveText('4/18', {
            timeout: 5000,
          });
        }

        // 3. Vol. 02 p.04 (9x9 Sudoku / v2-p04-sudoku-9x9) cell dimensions on Landscape (>=32px) & Portrait (>=38px)
        if (vp.name === 'landscape_844x390' || vp.name === 'portrait_390x844') {
          await openPageByPuzzleIdOrTitle(page, 'v2-p04-sudoku-9x9', '9x9 Sudoku');
          await assertCoreLayoutInvariants(page, vp, 'r13a-sudoku-9x9');

          const minRequiredPx = vp.name === 'landscape_844x390' ? 32 : 38;
          const cellStats = await page.evaluate(() => {
            const cells = Array.from(document.querySelectorAll('[role="gridcell"]'));
            let minW = Infinity;
            let minH = Infinity;
            for (const c of cells) {
              const r = c.getBoundingClientRect();
              if (r.width < minW) minW = r.width;
              if (r.height < minH) minH = r.height;
            }
            return { count: cells.length, minW, minH };
          });
          expect(cellStats.count, `[${vp.name}] 9x9 Sudoku must render all 81 gridcells`).toBe(81);
          expect(
            cellStats.minW,
            `[${vp.name}] 9x9 Sudoku cell width (${cellStats.minW.toFixed(1)}px) must be >= ${minRequiredPx}px`,
          ).toBeGreaterThanOrEqual(minRequiredPx - 0.1);
          expect(
            cellStats.minH,
            `[${vp.name}] 9x9 Sudoku cell height (${cellStats.minH.toFixed(1)}px) must be >= ${minRequiredPx}px`,
          ).toBeGreaterThanOrEqual(minRequiredPx - 0.1);
        }

        assertZeroErrors(bag, `S3-ROUND13A-${vp.name}`);
      } finally {
        await context.close();
      }
    }
  });

  test('[S3-VAULT-PARITY-LOCK] Round 13A everSolved + Play Again zero-ghost reload & Vol. 02 CHART Vault isolated GOLDEN ASTROLABE unlock', async ({
    browser,
  }) => {
    test.setTimeout(150_000);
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
      await ensureSprint3LibraryAvailable(page);
      await page.goto('./', { waitUntil: 'networkidle' });
      await page.evaluate(() => window.localStorage.clear());
      await page.reload({ waitUntil: 'networkidle' });
      await waitForCoverReady(page);

      // --- Part A: Solve Vol. 01 p.01 LIVE -> Play Again -> Zero-ghost reload WHILE Gallery keeps Stamped ✓ & 1/13 tally ---
      await openPageByPuzzleIdOrTitle(page, 'p01-mini-crossword', 'Mini Crossword');
      const p01 = (await (await page.request.get('./puzzles/vol1/p01-mini-crossword.json')).json()) as {
        rows: number;
        cols: number;
        solutionGrid: string[];
      };
      for (let r = 0; r < p01.rows; r++) {
        for (let c = 0; c < p01.cols; c++) {
          const ch = p01.solutionGrid[r]?.[c] ?? '#';
          if (ch === '#' || ch === '.') continue;
          const cell = page.locator(`[role="gridcell"][aria-label*="Row ${r + 1} Column ${c + 1}"]`).first();
          await cell.click();
          await page.locator(`.fb-qwerty button[data-key="${ch.toUpperCase()}"]`).first().click();
        }
      }

      // Dismiss ceremony via Admire Page (or click Play Again directly if surfaced)
      const admireOrReplay = page.locator('button', { hasText: /Admire Page|Play Again/i }).first();
      await expect(admireOrReplay).toBeVisible({ timeout: 8000 });
      if (/Admire Page/i.test(await admireOrReplay.innerText())) {
        await admireOrReplay.click();
      }

      // Click Play Again (with two-tap confirmation)
      const playAgainBtn = page.locator('button', { hasText: /^Play Again$/i }).first();
      await expect(playAgainBtn, 'Admire bar must expose Play Again after solve').toBeVisible({ timeout: 8000 });
      await playAgainBtn.click();
      const confirmResetBtn = page.locator('button', { hasText: /Tap again to reset/i }).first();
      if (await confirmResetBtn.isVisible().catch(() => false)) {
        await confirmResetBtn.click();
      }

      // Immediately verify storage: active run solved=false & progress=0 while sticky everSolved=true!
      await expect
        .poll(async () => {
          return page.evaluate(() => {
            const raw = window.localStorage.getItem('folded_back_save_v1');
            const parsed = raw ? JSON.parse(raw) : null;
            const rec = parsed?.puzzles?.['p01-mini-crossword'];
            return rec
              ? { solved: rec.solved, everSolved: rec.everSolved, progressPercent: rec.progressPercent }
              : null;
          });
        })
        .toEqual({ solved: false, everSolved: true, progressPercent: 0 });

      // Hard reload -> ZERO ghost solved state, zero Play Again Admire bar, fresh board stays blank & editable!
      await page.reload({ waitUntil: 'networkidle' });
      await expect(page.locator('.fb-page-stage, main')).toBeVisible({ timeout: 10000 });
      await expect(page.locator('button', { hasText: /^Play Again$/i })).toHaveCount(0);
      await expect(page.locator('button', { hasText: /Admire Page/i })).toHaveCount(0);

      const postReloadState = await page.evaluate(() => {
        const raw = window.localStorage.getItem('folded_back_save_v1');
        const parsed = raw ? JSON.parse(raw) : null;
        const rec = parsed?.puzzles?.['p01-mini-crossword'];
        return {
          solved: rec?.solved,
          everSolved: rec?.everSolved,
          progressPercent: rec?.progressPercent,
        };
      });
      expect(postReloadState, 'Hard reload after Play Again must keep solved=false & everSolved=true').toEqual({
        solved: false,
        everSolved: true,
        progressPercent: 0,
      });

      // Confirm Gallery keeps Stamped ✓ AND Volume tally stays 1/13!
      await openTocFromAnywhere(page);
      const p01Card = page.locator('.fb-toc button.fb-hub-card', { hasText: /Mini Crossword/i }).first();
      await expect(p01Card).toHaveAttribute('data-solved', 'true', { timeout: 5000 });
      await expect(p01Card).toContainText('Stamped ✓');
      await expect(page.locator('.fb-toc-tally').first()).toContainText('1 / 13 Stamped');

      await page.locator('.fb-toc button', { hasText: /Cover/i }).first().click();
      await waitForCoverReady(page);
      await expect(
        page.locator('.fb-cover-volume-switcher [data-volume-id="vol1"]'),
        'Vol. 01 Cover volume tab must keep earned 1/13 tally after Play Again',
      ).toContainText('1/13');

      // --- Part B: Switch to Vol. 02 -> Keepsake -> Crack CHART Vault -> GOLDEN ASTROLABE isolated to vol2 ---
      await selectVolumeFromCover(page, 'vol2');

      // Seed the 5 Vol. 02 brass-seal pages stamped (vaultCracked: false on BOTH vol2 & vol1!)
      await page.evaluate(() => {
        const sealIds = [
          { id: 'v2-p01-spot-diff', kind: 'spot-the-difference' },
          { id: 'v2-p02-hidden-pictures', kind: 'hidden-pictures' },
          { id: 'v2-p03-sudoku-6x6', kind: 'sudoku' },
          { id: 'v2-p04-sudoku-9x9', kind: 'sudoku' },
          { id: 'v2-p05-queens-6x6', kind: 'queens' },
        ];
        const puzzles: Record<string, unknown> = {};
        for (const s of sealIds) {
          puzzles[s.id] = {
            stateVersion: 1,
            puzzleId: s.id,
            kind: s.kind,
            solved: true,
            everSolved: true,
            bookmarked: false,
            elapsedMs: 12000,
            hintsUsed: 0,
            progressPercent: 100,
            data: {},
          };
        }
        window.localStorage.setItem(
          'folded_back_save_v1_vol2',
          JSON.stringify({
            schemaVersion: 1,
            muted: false,
            volume: 0.8,
            reducedMotion: 'system',
            activePageNumber: null,
            vaultCracked: false,
            folioFilter: { mode: 'all', customTypes: [], activePresetId: null },
            bookmarks: {},
            puzzles,
          }),
        );
        window.localStorage.setItem('gm_active_volume_v1', 'vol2');
      });
      await page.reload({ waitUntil: 'networkidle' });
      await waitForCoverReady(page);
      await selectVolumeFromCover(page, 'vol2');

      const coverKeepsakeBtn = page.locator('.fb-cover button', { hasText: /Keepsake/i }).first();
      await expect(coverKeepsakeBtn).toBeVisible({ timeout: 8000 });
      await coverKeepsakeBtn.click();

      const keepsakeSheet = page.locator('.fb-keepsake-sheet');
      await expect(keepsakeSheet).toBeVisible({ timeout: 8000 });
      await expect(keepsakeSheet).toContainText('Bottle-Harbor Back-Cover Vault');
      await expect(
        keepsakeSheet.locator('.fb-vault-slot[data-unlocked="true"]'),
        'Vol. 02 Vault must show all 5 brass dial seals unlocked',
      ).toHaveCount(5);

      // Dial C -> H -> A -> R -> T cleanly on the brass seal medallions
      for (const letter of ['C', 'H', 'A', 'R', 'T']) {
        const dialBtn = keepsakeSheet.locator(`.fb-vault-slot[data-seal-letter="${letter}"]`).first();
        await expect(dialBtn).toBeVisible({ timeout: 5000 });
        await dialBtn.click();
      }

      // Verify GOLDEN ASTROLABE unlocked on Vol. 02!
      await expect(keepsakeSheet, 'Vol. 02 Vault must unlock GOLDEN ASTROLABE on CHART').toContainText(
        'GOLDEN ASTROLABE',
        { timeout: 8000 },
      );
      await expect(keepsakeSheet).toContainText('THE BOTTLE HARBOR SALUTES!');

      // Verify storage isolation: vol2 vaultCracked === true while vol1 vaultCracked === false!
      const vaultStorage = await page.evaluate(() => {
        const v1 = JSON.parse(window.localStorage.getItem('folded_back_save_v1') || '{}');
        const v2 = JSON.parse(window.localStorage.getItem('folded_back_save_v1_vol2') || '{}');
        return {
          vol1Cracked: Boolean(v1.vaultCracked),
          vol2Cracked: Boolean(v2.vaultCracked),
        };
      });
      expect(vaultStorage, 'Cracking Vol. 02 CHART Vault must stay isolated to vol2 and NEVER crack vol1').toEqual({
        vol1Cracked: false,
        vol2Cracked: true,
      });

      // Switch back to Vol. 01 and open Keepsake to confirm UI renders Vol. 01 Vault uncracked!
      await page.locator('button[aria-label="Close Keepsake"]').first().click();
      await expect(keepsakeSheet).toHaveCount(0, { timeout: 5000 });
      await selectVolumeFromCover(page, 'vol1');
      await page.locator('.fb-cover button', { hasText: /Keepsake/i }).first().click();
      await expect(keepsakeSheet).toBeVisible({ timeout: 8000 });
      await expect(keepsakeSheet).not.toContainText('GOLDEN ASTROLABE');
      await expect(keepsakeSheet).not.toContainText('THE WATCHMAKER’S ESCAPEMENT');
      await expect(keepsakeSheet).not.toContainText('Vault unsealed — the Watchmaker');

      assertZeroErrors(bag, 'S3-VAULT-PARITY-LOCK');
    } finally {
      await context.close();
    }
  });

  test('[S3-ROUND13B-LOCK] Round 13B Locks: Letter Wheel Hive #1 accepts GREEN & ENGINE, Bottle Maze maritime reef chart corridors & zero stark #000, Landscape 844x390 Admire banner top >= 0', async ({
    browser,
  }) => {
    test.setTimeout(150_000);

    // 1. Mobile Portrait (390x844): Letter Wheel GREEN + ENGINE & Bottle Maze Maritime Reef Chart
    {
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
        await ensureSprint3LibraryAvailable(page);
        await page.goto('./', { waitUntil: 'networkidle' });
        await page.evaluate(() => window.localStorage.clear());
        await page.reload({ waitUntil: 'networkidle' });
        await waitForCoverReady(page);
        await selectVolumeFromCover(page, 'vol2');

        // A. Vol. 02 p.10 Letter Wheel Hive #1 accepts GREEN & ENGINE cleanly
        await openPageByPuzzleIdOrTitle(page, 'v2-p09-letter-wheel', 'Letter Wheel');
        await assertCoreLayoutInvariants(page, vp, 'r13b-letter-wheel');

        for (const word of ['GREEN', 'ENGINE']) {
          for (const ch of word) {
            const btn = page
              .locator(`[data-wheel-center="${ch}"], [data-wheel-outer="${ch}"]`)
              .first();
            await expect(btn, `[390x844] Letter Wheel tile "${ch}" must be visible`).toBeVisible({
              timeout: 5000,
            });
            await btn.click();
          }
          await page.locator('[data-wheel-submit="true"]').click();
          await expect(
            page.locator('[data-wheel-wordbank="true"]'),
            `[390x844] Letter Wheel Hive #1 must accept common English word "${word}"`,
          ).toContainText(word, { timeout: 5000 });
        }
        await expect(page.locator('[data-wheel-found-header="true"]')).toContainText('Found Words (2)');

        // B. Vol. 02 p.11 Bottle Maze renders generous corridors + maritime reef chart (zero stark #000)
        await openPageByPuzzleIdOrTitle(page, 'v2-p10-maze', 'Bottle Maze');
        await assertCoreLayoutInvariants(page, vp, 'r13b-bottle-maze-portrait');
        const mazeBezel = page.locator('[data-maze-theme="maritime-reef-chart"]');
        await expect(mazeBezel, '[390x844] Bottle Maze must render maritime-reef-chart theme').toBeVisible({
          timeout: 8000,
        });
        const mazeMetrics = await page.evaluate(() => {
          const bezel = document.querySelector('[data-maze-theme="maritime-reef-chart"]') as HTMLElement | null;
          const app = bezel?.querySelector('[role="application"]') as HTMLElement | null;
          if (!bezel || !app) return null;
          const cellPx = Number(app.getAttribute('data-cell-px') || '0');
          const cs = window.getComputedStyle(app);
          const starkBlackStrokes: string[] = [];
          for (const el of bezel.querySelectorAll('svg path, svg line, svg rect')) {
            const st = (el.getAttribute('stroke') || '').trim().toLowerCase();
            if (st === '#000' || st === '#000000' || st === 'black' || st === 'rgb(0, 0, 0)') {
              starkBlackStrokes.push(`${el.tagName}[stroke=${st}]`);
            }
          }
          return {
            cellPx,
            bgColor: cs.backgroundColor,
            bgImage: cs.backgroundImage,
            starkBlackStrokes,
          };
        });
        expect(mazeMetrics, '[390x844] Bottle Maze metrics must exist').not.toBeNull();
        expect(
          mazeMetrics!.cellPx,
          `[390x844] Bottle Maze corridor cellPx (${mazeMetrics!.cellPx}px) must be >= 34px`,
        ).toBeGreaterThanOrEqual(34);
        expect(
          mazeMetrics!.bgColor,
          '[390x844] Bottle Maze must NOT use stark #000 black background',
        ).not.toBe('rgb(0, 0, 0)');
        expect(
          mazeMetrics!.bgImage,
          '[390x844] Bottle Maze must render rich maritime gradient background',
        ).toContain('gradient');
        expect(
          mazeMetrics!.starkBlackStrokes,
          '[390x844] Bottle Maze SVG wall strokes must NOT use stark #000 black',
        ).toEqual([]);

        assertZeroErrors(bag, 'S3-ROUND13B-PORTRAIT');
      } finally {
        await context.close();
      }
    }

    // 2. Mobile Landscape (844x390): Bottle Maze corridors + Admire Page top-right status banner top >= 0!
    {
      const vp = VIEWPORTS[2]!;
      const context = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        isMobile: vp.isMobile,
        hasTouch: vp.hasTouch,
        deviceScaleFactor: vp.deviceScaleFactor,
      });
      const page = await context.newPage();
      const bag = attachErrorListeners(page);

      try {
        await ensureSprint3LibraryAvailable(page);
        await page.goto('./', { waitUntil: 'networkidle' });
        await page.evaluate(() => window.localStorage.clear());
        await page.reload({ waitUntil: 'networkidle' });
        await waitForCoverReady(page);
        await selectVolumeFromCover(page, 'vol2');

        // Bottle Maze generous corridors on Landscape
        await openPageByPuzzleIdOrTitle(page, 'v2-p10-maze', 'Bottle Maze');
        await assertCoreLayoutInvariants(page, vp, 'r13b-bottle-maze-landscape');
        const landCellPx = Number(
          (await page.locator('[data-maze-theme="maritime-reef-chart"] [role="application"]').getAttribute('data-cell-px')) ??
            '0',
        );
        expect(
          landCellPx,
          `[844x390] Bottle Maze Landscape corridor cellPx (${landCellPx}px) must be >= 34px`,
        ).toBeGreaterThanOrEqual(34);

        // Landscape Admire Page top-right status banner must NOT clip at top (top >= 0)!
        await openTocFromAnywhere(page);
        await page.locator('.fb-toc button', { hasText: /Cover/i }).first().click();
        await waitForCoverReady(page);
        await selectVolumeFromCover(page, 'vol1');
        await openPageByPuzzleIdOrTitle(page, 'p01-mini-crossword', 'Mini Crossword');

        const p01 = (await (await page.request.get('./puzzles/vol1/p01-mini-crossword.json')).json()) as {
          rows: number;
          cols: number;
          solutionGrid: string[];
        };
        for (let r = 0; r < p01.rows; r++) {
          for (let c = 0; c < p01.cols; c++) {
            const ch = p01.solutionGrid[r]?.[c] ?? '#';
            if (ch === '#' || ch === '.') continue;
            const cell = page.locator(`[role="gridcell"][aria-label*="Row ${r + 1} Column ${c + 1}"]`).first();
            await cell.click();
            await page.locator(`.fb-qwerty button[data-key="${ch.toUpperCase()}"]`).first().click();
          }
        }
        const admireBtn = page.locator('button', { hasText: /Admire Page/i }).first();
        await expect(admireBtn).toBeVisible({ timeout: 8000 });
        await admireBtn.click();
        await expect(page.locator('.fb-admire-bar')).toBeVisible({ timeout: 5000 });

        const bannerMetrics = await page.evaluate(() => {
          const strip = document.querySelector('.fb-workbench-side .fb-context-strip') as HTMLElement | null;
          const admire = document.querySelector('.fb-admire-bar') as HTMLElement | null;
          if (!strip || !admire) return null;
          const sr = strip.getBoundingClientRect();
          const ar = admire.getBoundingClientRect();
          return {
            vh: window.innerHeight,
            stripTop: sr.top,
            stripBottom: sr.bottom,
            stripHeight: sr.height,
            admireTop: ar.top,
            admireBottom: ar.bottom,
          };
        });
        expect(bannerMetrics, '[844x390] Landscape Admire banner metrics must exist').not.toBeNull();
        expect(
          bannerMetrics!.stripTop,
          `[844x390] Landscape Admire top-right status banner clipped above viewport (top=${bannerMetrics!.stripTop.toFixed(1)}px < 0)`,
        ).toBeGreaterThanOrEqual(-0.5);
        expect(
          bannerMetrics!.admireBottom,
          `[844x390] Landscape Admire action bar overflows viewport bottom (${bannerMetrics!.admireBottom.toFixed(1)}px > ${bannerMetrics!.vh}px)`,
        ).toBeLessThanOrEqual(bannerMetrics!.vh + 1.5);

        assertZeroErrors(bag, 'S3-ROUND13B-LANDSCAPE');
      } finally {
        await context.close();
      }
    }
  });
});
