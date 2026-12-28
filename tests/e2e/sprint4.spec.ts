import { expect, test, type Page } from '@playwright/test';
import bridgesData from '../../public/puzzles/arcade/a01-clockwork-bridges.json' with { type: 'json' };
import vol1WordleData from '../../public/puzzles/vol1/p05-wordle.json' with { type: 'json' };
import sudoku9Data from '../../public/puzzles/vol2/v2-p04-sudoku-9x9.json' with { type: 'json' };
import codewordData from '../../public/puzzles/vol2/v2-p07-codeword.json' with { type: 'json' };
import zipData from '../../public/puzzles/vol2/v2-p10b-zip.json' with { type: 'json' };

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

interface Sprint4GameSpec {
  pageNumber: number;
  puzzleId: string;
  kind: string;
  title: string;
  shortTitle: string;
  dataUrl: string;
  rootSelector: string;
  interactSelector: string;
  needsLogicDigit?: number;
}

const SPRINT4_NINE_GAMES: Sprint4GameSpec[] = [
  {
    pageNumber: 1,
    puzzleId: 'a06-brass-filigree',
    kind: 'brass-filigree',
    title: 'Brass Filigree',
    shortTitle: 'Brass Filigree',
    dataUrl: './puzzles/arcade2/a06-brass-filigree.json',
    rootSelector: '[data-puzzle-view="brass-filigree"]',
    interactSelector: '[data-filigree-edge]',
  },
  {
    pageNumber: 2,
    puzzleId: 'a07-golden-thread',
    kind: 'golden-thread',
    title: 'Golden Thread',
    shortTitle: 'Golden Thread',
    dataUrl: './puzzles/arcade2/a07-golden-thread.json',
    rootSelector: '[data-puzzle-view="golden-thread"]',
    interactSelector: '[data-thread-tile]',
  },
  {
    pageNumber: 3,
    puzzleId: 'a08-brass-kakuro',
    kind: 'brass-kakuro',
    title: 'Brass Kakuro',
    shortTitle: 'Brass Kakuro',
    dataUrl: './puzzles/arcade2/a08-brass-kakuro.json',
    rootSelector: '[data-puzzle-view="brass-kakuro"]',
    interactSelector: '[data-kakuro-cell][data-cell-kind="open"]',
    needsLogicDigit: 4,
  },
  {
    pageNumber: 4,
    puzzleId: 'a09-lantern-tents',
    kind: 'lantern-tents',
    title: 'Lantern Tents',
    shortTitle: 'Lantern Tents',
    dataUrl: './puzzles/arcade2/a09-lantern-tents.json',
    rootSelector: '[data-puzzle-view="lantern-tents"]',
    interactSelector: '[data-tent-cell][data-cell-kind="meadow"]',
  },
  {
    pageNumber: 5,
    puzzleId: 'a10-clockwork-skyscrapers',
    kind: 'clockwork-skyscrapers',
    title: 'Clockwork Skyscrapers',
    shortTitle: 'Skyscrapers',
    dataUrl: './puzzles/arcade2/a10-clockwork-skyscrapers.json',
    rootSelector: '[data-puzzle-view="clockwork-skyscrapers"]',
    interactSelector: '[data-sky-cell]',
    needsLogicDigit: 2,
  },
  {
    pageNumber: 6,
    puzzleId: 'a11-starlight-battle',
    kind: 'starlight-battle',
    title: 'Starlight Battle',
    shortTitle: 'Starlight Battle',
    dataUrl: './puzzles/arcade2/a11-starlight-battle.json',
    rootSelector: '[data-puzzle-view="starlight-battle"]',
    interactSelector: '[data-star-cell]',
  },
  {
    pageNumber: 7,
    puzzleId: 'a12-clockwork-tectonic',
    kind: 'clockwork-tectonic',
    title: 'Clockwork Tectonic',
    shortTitle: 'Tectonic',
    dataUrl: './puzzles/arcade2/a12-clockwork-tectonic.json',
    rootSelector: '[data-puzzle-view="clockwork-tectonic"]',
    interactSelector: '[data-tectonic-cell][data-given="false"]',
    needsLogicDigit: 1,
  },
  {
    pageNumber: 8,
    puzzleId: 'a13-brass-hitori',
    kind: 'brass-hitori',
    title: 'Brass Hitori',
    shortTitle: 'Brass Hitori',
    dataUrl: './puzzles/arcade2/a13-brass-hitori.json',
    rootSelector: '[data-puzzle-view="brass-hitori"]',
    interactSelector: '[data-hitori-cell]',
  },
  {
    pageNumber: 9,
    puzzleId: 'a14-brass-nurikabe',
    kind: 'brass-nurikabe',
    title: 'Brass Nurikabe',
    shortTitle: 'Brass Nurikabe',
    dataUrl: './puzzles/arcade2/a14-brass-nurikabe.json',
    rootSelector: '[data-testid="brass-nurikabe-stage"]',
    interactSelector: '[data-nurikabe-cell][data-mark="open"]',
  },
];

/**
 * Auto-detects whether Sprint 4's 9-game Arcade Vol. 2 (`arcade2`) is already flipped live
 * in `public/puzzles/library.json`.
 * - Post-publish: ZERO route interception; every manifest, pack, and asset hits the live server.
 * - Pre-publish: keeps all 9 real compiled `public/puzzles/arcade2/a06..a14.json` files on disk
 *   100% live and unmocked, staging ONLY `library.json` (and `arcade2/manifest.json` if absent)
 *   so all 9 newly wired Sprint 4 classics can be regression-tested immediately.
 */
async function ensureSprint4Arcade2Available(
  page: Page,
): Promise<{ livePublished: boolean; volumeId: string }> {
  const libRes = await page.request.get('./puzzles/library.json');
  const rawLib = libRes.ok()
    ? ((await libRes.json()) as {
        schemaVersion?: number;
        defaultVolumeId?: string;
        volumes?: Array<Record<string, unknown>>;
      })
    : { schemaVersion: 1, defaultVolumeId: 'vol1', volumes: [] };

  const existingVols = Array.isArray(rawLib.volumes) ? rawLib.volumes : [];
  const liveArcade2 = existingVols.find(
    (v) =>
      v.published === true &&
      typeof v.volumeId === 'string' &&
      (v.volumeId === 'arcade2' || v.volumeId === 'arcade-vol2'),
  );

  if (liveArcade2 && typeof liveArcade2.volumeId === 'string') {
    return { livePublished: true, volumeId: liveArcade2.volumeId };
  }

  const manifestRes = await page.request.get('./puzzles/arcade2/manifest.json');
  const manifestCt = manifestRes.headers()['content-type'] ?? '';
  const manifestExistsOnDisk = manifestRes.ok() && manifestCt.includes('json');

  await page.route(
    (url) => url.pathname.endsWith('puzzles/library.json'),
    async (route) => {
      const mergedVolumes = [
        ...existingVols,
        {
          volumeId: 'arcade2',
          issueNumber: existingVols.length + 1,
          title: 'THE GRAND MINIATURE',
          subtitle: 'Brass Arcade Vol. 2 — Nine Classics',
          editionLabel: 'Bonus Arcade • 9 Classics',
          manifestUrl: './puzzles/arcade2/manifest.json',
          coverArtUrl: './assets/art/arcade-cover.webp',
          accentHex: '#8F5E1E',
          pageCount: SPRINT4_NINE_GAMES.length,
          shortBadge: 'Arcade II',
          published: true,
        },
      ];
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          schemaVersion: rawLib.schemaVersion ?? 1,
          defaultVolumeId: rawLib.defaultVolumeId ?? 'vol1',
          volumes: mergedVolumes,
        }),
      });
    },
  );

  if (!manifestExistsOnDisk) {
    await page.route(
      (url) => url.pathname.endsWith('puzzles/arcade2/manifest.json'),
      async (route) => {
        const stagedManifest = {
          schemaVersion: 1,
          volumeId: 'arcade2',
          issueNumber: existingVols.length + 1,
          title: 'THE GRAND MINIATURE',
          subtitle: 'Brass Arcade Vol. 2 — Nine Classics',
          editionLabel: 'Bonus Arcade • 9 Classics',
          coverArtUrl: './assets/art/arcade-cover.webp',
          pages: SPRINT4_NINE_GAMES.map((g) => ({
            pageNumber: g.pageNumber,
            puzzleId: g.puzzleId,
            kind: g.kind,
            title: g.title,
            shortTitle: g.shortTitle,
            subtitle: `Play ${g.title} from the Brass Arcade Vol. 2 folio.`,
            estimatedMinutes: 5,
            difficulty: 'medium',
            dataUrl: g.dataUrl,
          })),
        };
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(stagedManifest),
        });
      },
    );
  }

  return { livePublished: false, volumeId: 'arcade2' };
}

async function waitForCoverReady(page: Page): Promise<void> {
  await expect(page.locator('.fb-cover')).toBeVisible({ timeout: 15000 });
  await expect(page.locator('.fb-cover-open-blade')).toBeVisible({ timeout: 15000 });
}

async function selectVolumeFromCover(page: Page, volumeId: string): Promise<void> {
  const tab = page.locator(`.fb-cover-volume-switcher [data-volume-id="${volumeId}"]`);
  await expect(tab).toBeVisible({ timeout: 10000 });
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

async function selectVolumeFromToc(
  page: Page,
  volumeId: string,
  labelPattern: RegExp,
): Promise<void> {
  await openTocFromAnywhere(page);
  const byIdBtn = page.locator(`.fb-toc [data-toc-volume-id="${volumeId}"]`).first();
  if ((await byIdBtn.count()) > 0) {
    await expect(byIdBtn).toBeVisible({ timeout: 10000 });
    await byIdBtn.scrollIntoViewIfNeeded();
    if ((await byIdBtn.getAttribute('aria-current')) !== 'true') {
      await byIdBtn.click();
      await expect(page.locator('.fb-toc')).toBeVisible({ timeout: 10000 });
      await expect(
        page.locator(`.fb-toc [data-toc-volume-id="${volumeId}"]`).first(),
      ).toHaveAttribute('aria-current', 'true', { timeout: 10000 });
    }
    return;
  }
  const switcherBtn = page
    .locator('.fb-toc .fb-volume-switcher-shell button')
    .filter({ hasText: labelPattern })
    .first();
  if ((await switcherBtn.count()) > 0) {
    await expect(switcherBtn).toBeVisible({ timeout: 10000 });
    await switcherBtn.scrollIntoViewIfNeeded();
    if ((await switcherBtn.getAttribute('aria-current')) !== 'true') {
      await switcherBtn.click();
      // Wait for manifest swap settle so .fb-toc is mounted with the target volume active
      await expect(page.locator('.fb-toc')).toBeVisible({ timeout: 10000 });
      await expect(
        page.locator('.fb-toc .fb-volume-switcher-shell button').filter({ hasText: labelPattern }).first(),
      ).toHaveAttribute('aria-current', 'true', { timeout: 10000 });
    }
    return;
  }
  const shelfBtn = page.locator(`.fb-toc button[data-open-volume="${volumeId}"]`).first();
  await expect(shelfBtn).toBeVisible({ timeout: 10000 });
  await shelfBtn.scrollIntoViewIfNeeded();
  await shelfBtn.click();
  await expect(page.locator('.fb-toc')).toBeVisible({ timeout: 10000 });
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
  await expect(card).toBeVisible({ timeout: 10000 });
  await card.scrollIntoViewIfNeeded();
  await card.click();
  await expect(page.locator('.fb-page-frame').first()).toBeVisible({ timeout: 10000 });
  await expect(page.locator('.fb-loading-card')).toHaveCount(0, { timeout: 10000 });
  await expect(page.locator('.fb-page-frame[data-flip], .fb-page-sheet[data-flip]')).toHaveCount(0, {
    timeout: 5000,
  });
}

async function dismissCompletionRibbonToAdmire(page: Page): Promise<void> {
  const ribbon = page.locator('.fb-completion-ribbon');
  await expect(ribbon).toBeVisible({ timeout: 6000 });
  const admireBtn = ribbon.locator('button', { hasText: /Admire Page/i });
  await expect(admireBtn).toBeVisible({ timeout: 5000 });
  await admireBtn.click();
  await expect(ribbon).toHaveCount(0, { timeout: 5000 });
}

async function assertCleanBoardTwoChrome(page: Page, label: string): Promise<void> {
  await expect(
    page.locator('.fb-solved-stamp:visible'),
    `[${label}] ZERO stale SOLVED! stamp on Board #2`,
  ).toHaveCount(0);
  await expect(
    page.locator('.fb-page-marginalia-slot:visible'),
    `[${label}] ZERO stale marginalia slot on Board #2`,
  ).toHaveCount(0);
  await expect(
    page.locator('.fb-margin-note:visible'),
    `[${label}] ZERO stale MarginNote on Board #2`,
  ).toHaveCount(0);
  await expect(
    page.locator('.fb-admire-bar:visible'),
    `[${label}] ZERO stale Admire Bar on Board #2`,
  ).toHaveCount(0);
  await expect(
    page.locator('.fb-completion-ribbon:visible'),
    `[${label}] ZERO stale Completion Ribbon on Board #2`,
  ).toHaveCount(0);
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
      'h1, h2, h3, p, [data-filigree-notice], [data-kakuro-notice], [data-tents-notice], [data-skyscrapers-notice], [data-starlight-notice], [data-tectonic-notice], [data-hitori-notice]',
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

test.describe('Sprint 4 Pass 17 Regression Locks & 9 New Classics', () => {
  test('[S4-PASS17-BOARD2-CLEAN] Vol. 02 Codeword #2/3, Vol. 02 Zip #2/3 & Arcade Bridges #2/8 have ZERO stale SOLVED! stamp or margin note', async ({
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
      await page.goto('./', { waitUntil: 'networkidle' });
      await page.evaluate(() => window.localStorage.clear());
      await page.reload({ waitUntil: 'networkidle' });
      await waitForCoverReady(page);

      // ── 1. Vol. 02 p.08 Codeword (#1/3 -> solve -> #2/3) ───────────────────
      await selectVolumeFromCover(page, 'vol2');
      await openPageByPuzzleIdOrTitle(page, 'v2-p07-codeword', 'Codeword');

      const starters = new Set(codewordData.starterLetters);
      for (const [letter, code] of Object.entries(codewordData.letterToCode)) {
        if (starters.has(letter)) continue;
        const cell = page.locator(`[role="gridcell"][aria-label="Code ${code}, blank"]`).first();
        await expect(cell).toBeVisible({ timeout: 5000 });
        await cell.click();
        const keyBtn = page.locator(`button.fb-key-hit[data-key="${letter}"]`).first();
        await expect(keyBtn).toBeVisible({ timeout: 5000 });
        await keyBtn.click();
      }

      await dismissCompletionRibbonToAdmire(page);
      const nextCodewordBtn = page.locator('[data-codeword-next="true"]');
      await expect(nextCodewordBtn).toBeVisible({ timeout: 5000 });
      await nextCodewordBtn.click();

      await expect(page.locator('.fb-context-label:visible').first()).toContainText(/#2\/\d+/, {
        timeout: 5000,
      });
      await assertCleanBoardTwoChrome(page, 'vol2-codeword-#2');
      await assertCoreLayoutInvariants(page, vp, 'vol2-codeword-#2');

      // Reload persistence check: Cover shows RESUME · p. 08 & resuming Board #2 stays clean!
      await page.reload({ waitUntil: 'networkidle' });
      await waitForCoverReady(page);
      await page.locator('.fb-cover-open-blade').click();
      await expect(page.locator('.fb-page-frame').first()).toBeVisible({ timeout: 10000 });
      await expect(page.locator('.fb-context-label:visible').first()).toContainText(/#2\/\d+/, {
        timeout: 10000,
      });
      await assertCleanBoardTwoChrome(page, 'vol2-codeword-#2-reload');

      // Sticky Gallery credit check: everSolved preserved!
      await openTocFromAnywhere(page);
      const cwCard = page.locator('.fb-toc button.fb-hub-card', { hasText: 'Codeword' }).first();
      await expect(cwCard).toContainText(/Stamped/i);

      // ── 2. Vol. 02 p.12 Tramway Zip (#1/3 -> solve -> #2/3) ───────────────
      await openPageByPuzzleIdOrTitle(page, 'v2-p10b-zip', 'Tramway Zip');

      const board = page.locator('[data-maze-board="true"]');
      await expect(board).toBeVisible({ timeout: 10000 });
      const box = await board.boundingBox();
      expect(box, 'Zip board bounding box must be non-null').not.toBeNull();
      const cellW = box!.width / zipData.cols;
      const cellH = box!.height / zipData.rows;

      const pathPts = zipData.solutionPath.map(([r, c]) => ({
        x: box!.x + (c! + 0.5) * cellW,
        y: box!.y + (r! + 0.5) * cellH,
      }));
      await page.mouse.move(pathPts[0]!.x, pathPts[0]!.y);
      await page.mouse.down();
      for (let i = 1; i < pathPts.length; i++) {
        await page.mouse.move(pathPts[i]!.x, pathPts[i]!.y, { steps: 2 });
      }
      await page.mouse.up();

      await dismissCompletionRibbonToAdmire(page);
      const nextZipBtn = page.locator('[data-maze-zip-next="true"]');
      await expect(nextZipBtn).toBeVisible({ timeout: 5000 });
      await nextZipBtn.click();

      await expect(page.locator('.fb-context-label:visible').first()).toContainText(/#2\/\d+/, {
        timeout: 5000,
      });
      await assertCleanBoardTwoChrome(page, 'vol2-zip-#2');
      await assertCoreLayoutInvariants(page, vp, 'vol2-zip-#2');

      await page.reload({ waitUntil: 'networkidle' });
      await waitForCoverReady(page);
      await page.locator('.fb-cover-open-blade').click();
      await expect(page.locator('.fb-page-frame').first()).toBeVisible({ timeout: 10000 });
      await expect(page.locator('.fb-context-label:visible').first()).toContainText(/#2\/\d+/, {
        timeout: 10000,
      });
      await assertCleanBoardTwoChrome(page, 'vol2-zip-#2-reload');

      await openTocFromAnywhere(page);
      const zipCard = page.locator('.fb-toc button.fb-hub-card', { hasText: 'Tramway Zip' }).first();
      await expect(zipCard).toContainText(/Stamped/i);

      // ── 3. Arcade p.01 Clockwork Bridges (#1/8 -> solve -> #2/8) ──────────
      await selectVolumeFromToc(page, 'arcade', /^Arcade\b/i);
      await openPageByPuzzleIdOrTitle(page, 'a01-clockwork-bridges', 'Clockwork Bridges');

      await expect(page.locator('g[data-island-id="0"]').first()).toBeVisible({ timeout: 10000 });
      for (const b of bridgesData.solutionBridges) {
        const key = b.from < b.to ? `${b.from}-${b.to}` : `${b.to}-${b.from}`;
        const hitLine = page.locator(`g[data-corridor="${key}"] line`).first();
        await expect(hitLine).toBeAttached({ timeout: 5000 });
        for (let tap = 0; tap < b.count; tap++) {
          await hitLine.dispatchEvent('click');
        }
      }

      await dismissCompletionRibbonToAdmire(page);
      const nextBridgesBtn = page.locator('[data-clockwork-next="true"]');
      await expect(nextBridgesBtn).toBeVisible({ timeout: 5000 });
      await nextBridgesBtn.click();

      await expect(page.locator('.fb-context-label:visible').first()).toContainText(/#2\/\d+/, {
        timeout: 5000,
      });
      await assertCleanBoardTwoChrome(page, 'arcade-bridges-#2');
      await assertCoreLayoutInvariants(page, vp, 'arcade-bridges-#2');

      await page.reload({ waitUntil: 'networkidle' });
      await waitForCoverReady(page);
      await page.locator('.fb-cover-open-blade').click();
      await expect(page.locator('.fb-page-frame').first()).toBeVisible({ timeout: 10000 });
      await expect(page.locator('.fb-context-label:visible').first()).toContainText(/#2\/\d+/, {
        timeout: 10000,
      });
      await assertCleanBoardTwoChrome(page, 'arcade-bridges-#2-reload');

      await openTocFromAnywhere(page);
      const bridgesCard = page
        .locator('.fb-toc button.fb-hub-card', { hasText: 'Clockwork Bridges' })
        .first();
      await expect(bridgesCard).toContainText(/Stamped/i);

      assertZeroErrors(bag, 'S4-PASS17-BOARD2-CLEAN');
    } finally {
      await context.close();
    }
  });

  test('[S4-PASS17-SUDOKU-LANDSCAPE] Vol. 02 p.04 Landscape 9x9 Sudoku has ZERO stamp overlap and ZERO duplicate Undo/Redo', async ({
    browser,
  }) => {
    test.setTimeout(120_000);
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

      await selectVolumeFromCover(page, 'vol2');
      await openPageByPuzzleIdOrTitle(page, 'v2-p04-sudoku-9x9', '9x9 Sudoku');

      // Playing state: strictly 1 visible Undo and 1 visible Redo (owned by left spine rail)
      await expect(page.locator('button[aria-label="Undo"]:visible')).toHaveCount(1);
      await expect(page.locator('button[aria-label="Redo"]:visible')).toHaveCount(1);

      const playingLayout = await page.evaluate(() => {
        const grid = document.querySelector('[role="grid"]')?.getBoundingClientRect();
        const pad = document.querySelector('[aria-label="Number Logic Pad"]')?.getBoundingClientRect();
        if (!grid || !pad) return null;
        const overlapX = Math.max(0, Math.min(grid.right, pad.right) - Math.max(grid.left, pad.left));
        const overlapY = Math.max(0, Math.min(grid.bottom, pad.bottom) - Math.max(grid.top, pad.top));
        return {
          gridRight: grid.right,
          gridBottom: grid.bottom,
          padRight: pad.right,
          padBottom: pad.bottom,
          overlapArea: overlapX * overlapY,
        };
      });
      expect(playingLayout, 'Landscape 9x9 Sudoku grid & pad must mount').not.toBeNull();
      expect(playingLayout!.overlapArea, 'Grid and Number Logic Pad must not overlap').toBe(0);
      expect(playingLayout!.gridBottom).toBeLessThanOrEqual(vp.height + 2);
      expect(playingLayout!.padBottom).toBeLessThanOrEqual(vp.height + 2);

      // Solve the 9x9 grid genuinely via cell taps + custom PaperLogicPad digit keys
      for (let r = 0; r < sudoku9Data.size; r++) {
        for (let c = 0; c < sudoku9Data.size; c++) {
          if (sudoku9Data.givens[r]![c]! !== 0) continue;
          const cell = page
            .locator(`[role="gridcell"][aria-label^="Row ${r + 1} Col ${c + 1}"]`)
            .first();
          await cell.click();
          const digit = sudoku9Data.solution[r]![c]!;
          await page.locator(`.fb-logic-pad button[aria-label="Number ${digit}"]`).first().click();
        }
      }

      await dismissCompletionRibbonToAdmire(page);

      // Solved Admire state on 844x390 Landscape:
      // 1) Floating circular SOLVED! stamp suppressed so it NEVER covers grid or flavor copy
      await expect(
        page.locator('.fb-solved-stamp:visible'),
        'Landscape 9x9 Sudoku must suppress floating SOLVED! stamp',
      ).toHaveCount(0);
      await expect(
        page.locator('.fb-admire-framed-seal:visible'),
        'Landscape 9x9 Sudoku Admire Bar must display inline ✦ framed seal',
      ).toHaveCount(1);

      // 2) Zero duplicate Undo/Redo buttons (left spine keeps single Undo/Redo; Admire Bar hides redundant pair)
      await expect(
        page.locator('button[aria-label="Undo"]:visible'),
        'Landscape solved 9x9 Sudoku must have strictly 1 visible Undo button',
      ).toHaveCount(1);
      await expect(
        page.locator('button[aria-label="Redo"]:visible'),
        'Landscape solved 9x9 Sudoku must have strictly 1 visible Redo button',
      ).toHaveCount(1);

      // 3) Zero geometric overlap between solved grid and Admire Bar
      const solvedLayout = await page.evaluate(() => {
        const grid = document.querySelector('[role="grid"]')?.getBoundingClientRect();
        const bar = document.querySelector('.fb-admire-bar')?.getBoundingClientRect();
        if (!grid || !bar) return null;
        const overlapX = Math.max(0, Math.min(grid.right, bar.right) - Math.max(grid.left, bar.left));
        const overlapY = Math.max(0, Math.min(grid.bottom, bar.bottom) - Math.max(grid.top, bar.top));
        return { overlapArea: overlapX * overlapY, barRight: bar.right, barBottom: bar.bottom };
      });
      expect(solvedLayout, 'Solved grid & Admire Bar must exist').not.toBeNull();
      expect(solvedLayout!.overlapArea, 'Admire Bar must not overlap solved 9x9 grid').toBe(0);
      expect(solvedLayout!.barRight).toBeLessThanOrEqual(vp.width + 2);
      expect(solvedLayout!.barBottom).toBeLessThanOrEqual(vp.height + 2);

      await assertCoreLayoutInvariants(page, vp, 'vol2-sudoku-9x9-landscape-solved');
      assertZeroErrors(bag, 'S4-PASS17-SUDOKU-LANDSCAPE');
    } finally {
      await context.close();
    }
  });

  test('[S4-PASS17-HP-360-ALL10] Vol. 02 p.02 360x660 Coral Reef shows 10/10 curios above fold with ZERO scrollbar', async ({
    browser,
  }) => {
    test.setTimeout(90_000);
    const vp = VIEWPORTS[1]!; // 360x660 Tight Portrait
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

      await selectVolumeFromCover(page, 'vol2');
      await openPageByPuzzleIdOrTitle(page, 'v2-p02-hidden-pictures', 'Coral Reef Hunt');

      const checklist = page.locator('[role="list"][aria-label="Hidden objects checklist"]');
      await expect(checklist).toBeVisible({ timeout: 10000 });
      const items = checklist.locator('[role="listitem"]');
      await expect(items).toHaveCount(10);

      const metrics = await page.evaluate(() => {
        const list = document.querySelector('[role="list"][aria-label="Hidden objects checklist"]');
        if (!list) return null;
        const listRect = list.getBoundingClientRect();
        const itemMetrics = Array.from(list.querySelectorAll('[role="listitem"]')).map((el, i) => {
          const r = el.getBoundingClientRect();
          return {
            index: i,
            name: (el.textContent || '').trim(),
            top: r.top,
            bottom: r.bottom,
            left: r.left,
            right: r.right,
            width: r.width,
            height: r.height,
          };
        });
        return {
          vh: window.innerHeight,
          vw: window.innerWidth,
          scrollHeight: list.scrollHeight,
          clientHeight: list.clientHeight,
          listTop: listRect.top,
          listBottom: listRect.bottom,
          itemMetrics,
        };
      });

      expect(metrics, 'Checklist metrics must resolve').not.toBeNull();
      expect(
        metrics!.scrollHeight - metrics!.clientHeight,
        `360x660 checklist must have ZERO scroll clipping (scrollHeight=${metrics!.scrollHeight}, clientHeight=${metrics!.clientHeight})`,
      ).toBeLessThanOrEqual(2);

      for (const item of metrics!.itemMetrics) {
        expect(item.width, `Curio #${item.index + 1} (${item.name}) width`).toBeGreaterThan(40);
        expect(item.height, `Curio #${item.index + 1} (${item.name}) height`).toBeGreaterThanOrEqual(28);
        expect(
          item.top,
          `Curio #${item.index + 1} (${item.name}) top inside checklist`,
        ).toBeGreaterThanOrEqual(metrics!.listTop - 2);
        expect(
          item.bottom,
          `Curio #${item.index + 1} (${item.name}) bottom inside checklist (${item.bottom} <= ${metrics!.listBottom})`,
        ).toBeLessThanOrEqual(metrics!.listBottom + 2);
        expect(
          item.bottom,
          `Curio #${item.index + 1} (${item.name}) bottom above 660px fold (${item.bottom} <= ${metrics!.vh})`,
        ).toBeLessThanOrEqual(metrics!.vh + 2);
      }

      // Tap curio #10 (the bottom-most item!) to prove it is genuinely clickable & reveals clue
      const tenthItem = items.nth(9);
      const tenthName = ((await tenthItem.textContent()) ?? '').replace(/[◇✦]/g, '').trim();
      await tenthItem.click();
      await expect(page.locator('.fb-context-label:visible').first()).toContainText(
        tenthName.toUpperCase(),
        { timeout: 5000 },
      );

      await assertCoreLayoutInvariants(page, vp, 'vol2-hp-360x660');
      assertZeroErrors(bag, 'S4-PASS17-HP-360-ALL10');
    } finally {
      await context.close();
    }
  });

  test('[S4-PASS17-HIGH-CONTRAST] High Contrast Ink comfort toggle activates, persists across reload, and clears cleanly', async ({
    browser,
  }) => {
    test.setTimeout(60_000);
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

      const root = page.locator('main.fb-root');
      await expect(root).not.toHaveAttribute('data-high-contrast', 'true');

      await page.locator('.fb-cover button', { hasText: /Comfort/i }).first().click();
      await expect(page.locator('.fb-prefs-sheet')).toBeVisible({ timeout: 5000 });
      await page.locator('[data-testid="pref-high-contrast-on"]').click();
      await expect(root).toHaveAttribute('data-high-contrast', 'true');
      await page.locator('button[aria-label="Close Preferences"]').click();

      // Reload & verify persistence
      await page.reload({ waitUntil: 'networkidle' });
      await waitForCoverReady(page);
      await expect(page.locator('main.fb-root')).toHaveAttribute('data-high-contrast', 'true');

      // Turn back off & verify clean reset
      await page.locator('.fb-cover button', { hasText: /Comfort/i }).first().click();
      await page.locator('[data-testid="pref-high-contrast-off"]').click();
      await expect(page.locator('main.fb-root')).not.toHaveAttribute('data-high-contrast', 'true');
      await page.locator('button[aria-label="Close Preferences"]').click();

      await assertCoreLayoutInvariants(page, vp, 'high-contrast-toggle');
      assertZeroErrors(bag, 'S4-PASS17-HIGH-CONTRAST');
    } finally {
      await context.close();
    }
  });

  test('[S4-NEW-GAMES-9] All 9 newly wired Sprint 4 classics (#27-#35) render, interact, show bespoke ? guides & pass 4-viewport invariants', async ({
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
        const { volumeId } = await ensureSprint4Arcade2Available(page);
        await page.goto('./', { waitUntil: 'networkidle' });
        await page.evaluate(() => window.localStorage.clear());
        await page.reload({ waitUntil: 'networkidle' });
        await waitForCoverReady(page);

        await selectVolumeFromCover(page, volumeId);

        for (const game of SPRINT4_NINE_GAMES) {
          await openPageByPuzzleIdOrTitle(page, game.puzzleId, game.shortTitle);

          // Must never show unregistered fallback notice
          await expect(
            page.locator('.fb-editorial-notice', { hasText: /is being bound/i }),
            `[${vp.name}][${game.kind}] engine must be registered live`,
          ).toHaveCount(0);

          const stageRoot = page.locator(game.rootSelector).first();
          await expect(stageRoot, `[${vp.name}][${game.kind}] view mounted`).toBeVisible({
            timeout: 10000,
          });

          // Perform 1 genuine tactile move on each engine
          const target = page.locator(game.interactSelector).first();
          await expect(target, `[${vp.name}][${game.kind}] interactive cell visible`).toBeVisible({
            timeout: 8000,
          });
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

          await assertCoreLayoutInvariants(page, vp, game.kind);

          // On flagship Portrait 390x844, verify bespoke engraved ? How-to-Play SVG renders cleanly
          if (vp.name === 'portrait_390x844') {
            const helpBtn = page.locator('button[aria-label="How to Play"]:visible').first();
            await expect(helpBtn).toBeVisible({ timeout: 5000 });
            await helpBtn.click();
            const svg = page.locator('.fb-howto-diagram-svg:visible').first();
            await expect(svg, `[${game.kind}] bespoke ? How-to-Play SVG visible`).toBeVisible({
              timeout: 5000,
            });
            const svgBox = await svg.boundingBox();
            expect(svgBox?.width ?? 0, `[${game.kind}] guide SVG width >= 100`).toBeGreaterThanOrEqual(100);
            expect(svgBox?.height ?? 0, `[${game.kind}] guide SVG height >= 40`).toBeGreaterThanOrEqual(40);
            await page.keyboard.press('Escape');
            await expect(svg).toHaveCount(0, { timeout: 5000 });
          }
        }

        assertZeroErrors(bag, `S4-NEW-GAMES-9:${vp.name}`);
      } finally {
        await context.close();
      }
    }
  });

  test('[S4-PASS18-LOCK] Paper-grain absolute URL, 360x660 zero top/bottom clip (Sudoku/Codeword/Jumble), ? Guide EASE & 1A-3D, and Keepsake Vol. 02 parity + zero empty img src', async ({
    browser,
  }) => {
    test.setTimeout(150_000);
    const vp = VIEWPORTS[1]!; // 360x660 Compact Portrait
    const context = await browser.newContext({
      viewport: { width: vp.width, height: vp.height },
      isMobile: vp.isMobile,
      hasTouch: vp.hasTouch,
      deviceScaleFactor: vp.deviceScaleFactor,
    });
    const page = await context.newPage();
    const bag = attachErrorListeners(page);

    const assertZeroVerticalClip = async (label: string, selectors: string[]) => {
      const report = await page.evaluate((sels) => {
        const vh = window.innerHeight;
        const vw = window.innerWidth;
        const host = document.querySelector('.fb-stage-canvas-host');
        const hostRect = host?.getBoundingClientRect() ?? null;
        const hostClipY = host ? host.scrollHeight - host.clientHeight : 0;
        const items: Array<{
          selector: string;
          found: boolean;
          top: number;
          bottom: number;
          left: number;
          right: number;
          outsideViewport: boolean;
          clippedByHost: boolean;
        }> = [];
        for (const sel of sels) {
          const el = document.querySelector(sel);
          if (!el) {
            items.push({
              selector: sel,
              found: false,
              top: 0,
              bottom: 0,
              left: 0,
              right: 0,
              outsideViewport: true,
              clippedByHost: false,
            });
            continue;
          }
          const r = el.getBoundingClientRect();
          const insideHost = Boolean(host && host.contains(el));
          const clippedByHost =
            insideHost && hostRect
              ? r.top < hostRect.top - 2 || r.bottom > hostRect.bottom + 2
              : false;
          items.push({
            selector: sel,
            found: true,
            top: Math.round(r.top * 10) / 10,
            bottom: Math.round(r.bottom * 10) / 10,
            left: Math.round(r.left * 10) / 10,
            right: Math.round(r.right * 10) / 10,
            outsideViewport: r.top < -1.5 || r.bottom > vh + 2 || r.left < -1.5 || r.right > vw + 2,
            clippedByHost,
          });
        }
        return {
          vh,
          vw,
          docScrollH: document.documentElement.scrollHeight,
          docClientH: document.documentElement.clientHeight,
          hostClipY,
          hostRect: hostRect
            ? { top: Math.round(hostRect.top), bottom: Math.round(hostRect.bottom) }
            : null,
          items,
        };
      }, selectors);

      expect(
        report.hostClipY,
        `[${label}] .fb-stage-canvas-host vertical overflow (${report.hostClipY}px) on 360x660`,
      ).toBeLessThanOrEqual(2);

      for (const item of report.items) {
        expect(item.found, `[${label}] element ${item.selector} must exist`).toBe(true);
        expect(
          item.outsideViewport,
          `[${label}] ${item.selector} clipped outside 360x660 (top=${item.top}, bottom=${item.bottom}, left=${item.left}, right=${item.right})`,
        ).toBe(false);
        expect(
          item.clippedByHost,
          `[${label}] ${item.selector} clipped by .fb-stage-canvas-host (el=[${item.top}..${item.bottom}], host=[${report.hostRect?.top}..${report.hostRect?.bottom}])`,
        ).toBe(false);
      }
      await assertCoreLayoutInvariants(page, vp, label);
    };

    try {
      await page.goto('./', { waitUntil: 'networkidle' });
      await page.evaluate(() => window.localStorage.clear());
      await page.reload({ waitUntil: 'networkidle' });
      await waitForCoverReady(page);

      // ── 1. --paper-grain-url absolute http(s):// check (ZERO /assets/assets/ 404s!) ──
      await expect
        .poll(
          async () =>
            page.evaluate(() =>
              document.documentElement.style.getPropertyValue('--paper-grain-url').trim(),
            ),
          { timeout: 8000, message: '--paper-grain-url must hydrate via resolveAssetUrl' },
        )
        .toMatch(/^url\(["']?https?:\/\/.+\/assets\/textures\/paper-grain\.(webp|png)["']?\)$/i);

      const paperGrainVar = await page.evaluate(() =>
        document.documentElement.style.getPropertyValue('--paper-grain-url').trim(),
      );
      expect(paperGrainVar, '--paper-grain-url must NEVER contain /assets/assets/').not.toMatch(
        /assets\/assets\//i,
      );

      // ── 2. Earn 1 real Issue No. 01 stamp (Vol. 01 Wordle) for non-vacuous Keepsake Vol. 02 parity ──
      await selectVolumeFromCover(page, 'vol1');
      await openPageByPuzzleIdOrTitle(page, 'p05-wordle', 'Wordle');
      const targetWord = vol1WordleData.entries[0]!.word.toUpperCase();
      for (const ch of targetWord) {
        await page.locator(`button.fb-key-hit[data-key="${ch}"]`).first().click();
      }
      await page.locator('button[aria-label="Submit"], button:has-text("ENTER")').first().click();
      await dismissCompletionRibbonToAdmire(page);

      // Capture Issue No. 01 stamp count when Keepsake is opened from Vol. 01
      await openTocFromAnywhere(page);
      await page.locator('.fb-toc button', { hasText: /Keepsake/i }).first().click();
      await expect(page.locator('.fb-keepsake-sheet')).toBeVisible({ timeout: 8000 });
      const vol1Issue1Tab = page
        .locator('.fb-keepsake-sheet button', { hasText: /Issue No\. 01\s*\(\d+\/12\)/i })
        .first();
      await expect(vol1Issue1Tab).toBeVisible({ timeout: 5000 });
      const vol1TabText = ((await vol1Issue1Tab.textContent()) ?? '').trim();
      const vol1Match = vol1TabText.match(/Issue No\. 01\s*\((\d+)\/12\)/i);
      expect(vol1Match, `Vol. 01 Keepsake tab must show Issue No. 01 (X/12), got "${vol1TabText}"`).not.toBeNull();
      const vol1EarnedCount = Number(vol1Match![1]);
      expect(vol1EarnedCount, 'Solving Vol. 01 Wordle must earn >= 1 Issue No. 01 stamp').toBeGreaterThanOrEqual(1);
      await page.locator('button[aria-label="Close Keepsake"], .fb-keepsake-sheet button:has-text("Done")').first().click();
      await expect(page.locator('.fb-keepsake-sheet')).toHaveCount(0, { timeout: 5000 });

      // ── 3. Switch to Vol. 02 -> verify Keepsake Issue No. 01 parity + ZERO empty <img src=""> ──
      await selectVolumeFromToc(page, 'vol2', /Vol\. 02/i);
      await page.locator('.fb-toc button', { hasText: /Keepsake/i }).first().click();
      await expect(page.locator('.fb-keepsake-sheet')).toBeVisible({ timeout: 8000 });

      const vol2Issue1Tab = page
        .locator('.fb-keepsake-sheet button', { hasText: /Issue No\. 01\s*\(\d+\/12\)/i })
        .first();
      await expect(vol2Issue1Tab).toBeVisible({ timeout: 5000 });
      const vol2TabText = ((await vol2Issue1Tab.textContent()) ?? '').trim();
      expect(
        vol2TabText,
        `Keepsake opened from Vol. 02 must match Vol. 01 Issue No. 01 stamp count (${vol1TabText})`,
      ).toBe(vol1TabText);

      // Click Issue No. 01 stamp tab & verify ZERO empty <img src=""> elements across Keepsake
      await vol2Issue1Tab.click();
      const keepsakeImgAudit = await page.evaluate(() => {
        const sheet = document.querySelector('.fb-keepsake-sheet');
        if (!sheet) return { emptySrcs: ['(no keepsake sheet)'], brokenImgs: [] as string[] };
        const emptySrcs: string[] = [];
        const brokenImgs: string[] = [];
        for (const img of sheet.querySelectorAll('img')) {
          const rawSrc = img.getAttribute('src');
          if (rawSrc === null || rawSrc.trim() === '') {
            emptySrcs.push(img.outerHTML.slice(0, 120));
            continue;
          }
          const style = window.getComputedStyle(img);
          if (style.display !== 'none' && style.visibility !== 'hidden') {
            if (!img.complete || img.naturalWidth === 0) {
              brokenImgs.push(rawSrc);
            }
          }
        }
        return { emptySrcs, brokenImgs };
      });
      expect(keepsakeImgAudit.emptySrcs, 'Keepsake must have ZERO empty <img src=""> elements').toEqual([]);
      expect(keepsakeImgAudit.brokenImgs, 'Keepsake visible images must all load cleanly').toEqual([]);

      await page.locator('button[aria-label="Close Keepsake"], .fb-keepsake-sheet button:has-text("Done")').first().click();
      await expect(page.locator('.fb-keepsake-sheet')).toHaveCount(0, { timeout: 5000 });

      // ── 4. 360x660 Compact Portrait ZERO top/bottom clipping: Vol. 02 p.04 9x9 Sudoku ──
      await openPageByPuzzleIdOrTitle(page, 'v2-p04-sudoku-9x9', '9x9 Sudoku');
      await assertZeroVerticalClip('pass18-360-sudoku-9x9', [
        '.fb-folio',
        '[data-bezel="walnut-brass"]',
        '[role="grid"]',
        '.fb-logic-pad',
      ]);

      // ── 5. 360x660 Compact Portrait ZERO top/bottom clipping: Vol. 02 p.08 Codeword + ? Guide "E A S E" ──
      await openPageByPuzzleIdOrTitle(page, 'v2-p07-codeword', 'Codeword');
      await assertZeroVerticalClip('pass18-360-codeword', [
        '.fb-folio',
        '[data-bezel="walnut-brass"]',
        '[role="grid"]',
        '.fb-qwerty',
      ]);

      await page.locator('button[aria-label="How to Play"]:visible').first().click();
      const cwGuide = page.locator('.fb-howto-sheet');
      await expect(cwGuide).toBeVisible({ timeout: 5000 });
      const cwGuideAudit = await page.evaluate(() => {
        const sheet = document.querySelector('.fb-howto-sheet');
        const svg = sheet?.querySelector('.fb-howto-diagram-svg');
        const tileLetters = svg
          ? Array.from(svg.querySelectorAll('text'))
              .filter((t) => parseFloat(t.getAttribute('font-size') || '0') >= 16)
              .map((t) => (t.textContent || '').trim())
          : [];
        return {
          tileLetters,
          joined: tileLetters.join(' '),
          fullText: (sheet?.textContent || '').trim(),
        };
      });
      expect(
        cwGuideAudit.joined,
        `Codeword ? guide diagram must spell "E A S E" (got "${cwGuideAudit.joined}")`,
      ).toBe('E A S E');
      expect(cwGuideAudit.fullText, 'Codeword ? guide must NEVER contain typo "EARE"').not.toMatch(
        /E\s*A\s*R\s*E/i,
      );
      await page.keyboard.press('Escape');
      await expect(cwGuide).toHaveCount(0, { timeout: 5000 });

      // ── 6. Arcade p.04 Cross-Wordle ? Guide ("1A–3D", NEVER "A1–D3") ──
      await selectVolumeFromToc(page, 'arcade', /^Arcade\b/i);
      await openPageByPuzzleIdOrTitle(page, 'a04-cross-wordle', 'Cross-Wordle');
      await page.locator('button[aria-label="How to Play"]:visible').first().click();
      const xwGuide = page.locator('.fb-howto-sheet');
      await expect(xwGuide).toBeVisible({ timeout: 5000 });
      const xwGuideText = ((await xwGuide.textContent()) ?? '').trim();
      expect(
        xwGuideText,
        'Cross-Wordle ? guide must reference "1A–3D" clue badges',
      ).toContain('1A–3D');
      expect(
        xwGuideText,
        'Cross-Wordle ? guide must NEVER contain inverted "A1–D3" / "A1-D3"',
      ).not.toMatch(/A1[–-]D3/i);
      await page.keyboard.press('Escape');
      await expect(xwGuide).toHaveCount(0, { timeout: 5000 });

      // ── 7. 360x660 Compact Portrait ZERO top/bottom clipping: Arcade p.05 Clockwork Jumble ──
      await openPageByPuzzleIdOrTitle(page, 'a05-clockwork-jumble', 'Clockwork Jumble');
      await assertZeroVerticalClip('pass18-360-clockwork-jumble', [
        '.fb-folio',
        '[data-jumble-stage="true"]',
        '[data-bezel="walnut-brass"]',
        '[data-jumble-row="0"]',
        '[data-jumble-row="3"]',
        '[data-jumble-punchline-card="true"]',
      ]);

      assertZeroErrors(bag, 'S4-PASS18-LOCK');
    } finally {
      await context.close();
    }
  });

  test('[S4-PASS20-DIRTYSAVE-LOCK] Corrupted legacy localStorage (both progress<100 AND pre-Pass-17 progress:100 on unsolved Board #2) auto-heals while keeping Gallery Stamped', async ({
    browser,
  }) => {
    test.setTimeout(120_000);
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

      // ── Phase A: Legacy solved:true + progressPercent < 100 (storage.ts loadBookSave healer) ──
      await page.evaluate(() => {
        window.localStorage.clear();
        const dirtyVol2 = {
          schemaVersion: 1,
          muted: false,
          volume: 0.8,
          reducedMotion: 'system',
          highContrast: false,
          activePageNumber: 8,
          vaultCracked: false,
          folioFilter: { mode: 'all', customTypes: [] },
          bookmarks: {},
          puzzles: {
            'v2-p07-codeword': {
              stateVersion: 1,
              puzzleId: 'v2-p07-codeword',
              kind: 'codeword',
              solved: true,
              solvedAtIso: '2026-12-28T00:00:00.000Z',
              bookmarked: false,
              elapsedMs: 14200,
              hintsUsed: 0,
              progressPercent: 18,
              data: {
                replayIndex: 1,
                assignments: {},
                lockedCodes: [],
                activeCode: null,
                activeCell: null,
                hintsUsed: 0,
                undoStack: [],
                redoStack: [],
              },
            },
          },
        };
        const dirtyArcade = {
          schemaVersion: 1,
          muted: false,
          volume: 0.8,
          reducedMotion: 'system',
          highContrast: false,
          activePageNumber: 1,
          vaultCracked: false,
          folioFilter: { mode: 'all', customTypes: [] },
          bookmarks: {},
          puzzles: {
            'a01-clockwork-bridges': {
              stateVersion: 1,
              puzzleId: 'a01-clockwork-bridges',
              kind: 'clockwork-bridges',
              solved: true,
              solvedAtIso: '2026-12-28T00:00:00.000Z',
              bookmarked: false,
              elapsedMs: 11800,
              hintsUsed: 0,
              progressPercent: 0,
              data: {
                replayIndex: 1,
                bridges: {},
                undoStack: [],
                redoStack: [],
                hintsUsed: 0,
              },
            },
          },
        };
        window.localStorage.setItem('folded_back_save_v1_vol2', JSON.stringify(dirtyVol2));
        window.localStorage.setItem('folded_back_save_v1_arcade', JSON.stringify(dirtyArcade));
        window.localStorage.setItem('gm_active_volume_v1', 'vol2');
      });

      await page.reload({ waitUntil: 'networkidle' });
      await waitForCoverReady(page);

      await openTocFromAnywhere(page);
      await expect(
        page.locator('.fb-toc button.fb-hub-card', { hasText: 'Codeword' }).first(),
        'Dirty-healed Vol. 02 Codeword must preserve Gallery Stamped ✓',
      ).toContainText(/Stamped/i);

      await openPageByPuzzleIdOrTitle(page, 'v2-p07-codeword', 'Codeword');
      await expect(page.locator('.fb-context-label:visible').first()).toContainText(/#2\/\d+/, {
        timeout: 8000,
      });
      await assertCleanBoardTwoChrome(page, 'pass20-dirty-pct18-vol2-codeword');

      const healedVol2A = await page.evaluate(() => {
        const raw = window.localStorage.getItem('folded_back_save_v1_vol2');
        return raw ? JSON.parse(raw).puzzles['v2-p07-codeword'] : null;
      });
      expect(healedVol2A?.solved, 'Healed Vol. 02 Codeword (pct<100) must persist solved=false').toBe(false);
      expect(healedVol2A?.everSolved, 'Healed Vol. 02 Codeword (pct<100) must persist everSolved=true').toBe(true);

      await selectVolumeFromToc(page, 'arcade', /^Arcade\b/i);
      await expect(
        page.locator('.fb-toc button.fb-hub-card', { hasText: 'Clockwork Bridges' }).first(),
        'Dirty-healed Arcade Bridges must preserve Gallery Stamped ✓',
      ).toContainText(/Stamped/i);

      await openPageByPuzzleIdOrTitle(page, 'a01-clockwork-bridges', 'Clockwork Bridges');
      await expect(page.locator('.fb-context-label:visible').first()).toContainText(/#2\/\d+/, {
        timeout: 8000,
      });
      await assertCleanBoardTwoChrome(page, 'pass20-dirty-pct0-arcade-bridges');

      const healedArcadeA = await page.evaluate(() => {
        const raw = window.localStorage.getItem('folded_back_save_v1_arcade');
        return raw ? JSON.parse(raw).puzzles['a01-clockwork-bridges'] : null;
      });
      expect(healedArcadeA?.solved, 'Healed Arcade Bridges (pct<100) must persist solved=false').toBe(false);
      expect(healedArcadeA?.everSolved, 'Healed Arcade Bridges (pct<100) must persist everSolved=true').toBe(true);

      // ── Phase B: Pre-Pass-17 EXACT legacy corruption (solved:true + clamped progressPercent:100 on unsolved Board #2!) ──
      // Proves Universal Engine-Truth Self-Heal catches solved && !isSolvedNow on frame 1!
      await page.evaluate(() => {
        window.localStorage.clear();
        const legacyPct100Vol2 = {
          schemaVersion: 1,
          muted: false,
          volume: 0.8,
          reducedMotion: 'system',
          highContrast: false,
          activePageNumber: 8,
          vaultCracked: false,
          folioFilter: { mode: 'all', customTypes: [] },
          bookmarks: {},
          puzzles: {
            'v2-p07-codeword': {
              stateVersion: 1,
              puzzleId: 'v2-p07-codeword',
              kind: 'codeword',
              solved: true,
              solvedAtIso: '2026-12-27T23:00:00.000Z',
              bookmarked: false,
              elapsedMs: 22000,
              hintsUsed: 0,
              progressPercent: 100,
              data: {
                replayIndex: 1,
                assignments: {},
                lockedCodes: [],
                activeCode: null,
                activeCell: null,
                hintsUsed: 0,
                undoStack: [],
                redoStack: [],
              },
            },
            'v2-p10b-zip': {
              stateVersion: 1,
              puzzleId: 'v2-p10b-zip',
              kind: 'maze-zip',
              solved: true,
              solvedAtIso: '2026-12-27T23:05:00.000Z',
              bookmarked: false,
              elapsedMs: 19000,
              hintsUsed: 0,
              progressPercent: 100,
              data: {
                replayIndex: 1,
                path: [{ row: 0, col: 0 }],
                undoStack: [],
                redoStack: [],
                hintsUsed: 0,
              },
            },
          },
        };
        const legacyPct100Arcade = {
          schemaVersion: 1,
          muted: false,
          volume: 0.8,
          reducedMotion: 'system',
          highContrast: false,
          activePageNumber: 1,
          vaultCracked: false,
          folioFilter: { mode: 'all', customTypes: [] },
          bookmarks: {},
          puzzles: {
            'a01-clockwork-bridges': {
              stateVersion: 1,
              puzzleId: 'a01-clockwork-bridges',
              kind: 'clockwork-bridges',
              solved: true,
              solvedAtIso: '2026-12-27T23:10:00.000Z',
              bookmarked: false,
              elapsedMs: 18500,
              hintsUsed: 0,
              progressPercent: 100,
              data: {
                replayIndex: 1,
                bridges: {},
                undoStack: [],
                redoStack: [],
                hintsUsed: 0,
              },
            },
          },
        };
        window.localStorage.setItem('folded_back_save_v1_vol2', JSON.stringify(legacyPct100Vol2));
        window.localStorage.setItem('folded_back_save_v1_arcade', JSON.stringify(legacyPct100Arcade));
        window.localStorage.setItem('gm_active_volume_v1', 'vol2');
      });

      await page.reload({ waitUntil: 'networkidle' });
      await waitForCoverReady(page);

      // 1) Vol. 02 Codeword (progressPercent:100 on unsolved Board #2)
      await openPageByPuzzleIdOrTitle(page, 'v2-p07-codeword', 'Codeword');
      await expect(page.locator('.fb-context-label:visible').first()).toContainText(/#2\/\d+/, {
        timeout: 8000,
      });
      await assertCleanBoardTwoChrome(page, 'pass20-legacy-pct100-codeword');
      const healedCwB = await page.evaluate(() => {
        const raw = window.localStorage.getItem('folded_back_save_v1_vol2');
        return raw ? JSON.parse(raw).puzzles['v2-p07-codeword'] : null;
      });
      expect(healedCwB?.solved, 'Engine-Truth Self-Heal must flip legacy pct100 Codeword solved=false').toBe(false);
      expect(healedCwB?.everSolved, 'Engine-Truth Self-Heal must preserve Codeword everSolved=true').toBe(true);

      // 2) Vol. 02 Tramway Zip (progressPercent:100 on unsolved Board #2)
      await openPageByPuzzleIdOrTitle(page, 'v2-p10b-zip', 'Tramway Zip');
      await expect(page.locator('.fb-context-label:visible').first()).toContainText(/#2\/\d+/, {
        timeout: 8000,
      });
      await assertCleanBoardTwoChrome(page, 'pass20-legacy-pct100-zip');
      const healedZipB = await page.evaluate(() => {
        const raw = window.localStorage.getItem('folded_back_save_v1_vol2');
        return raw ? JSON.parse(raw).puzzles['v2-p10b-zip'] : null;
      });
      expect(healedZipB?.solved, 'Engine-Truth Self-Heal must flip legacy pct100 Zip solved=false').toBe(false);
      expect(healedZipB?.everSolved, 'Engine-Truth Self-Heal must preserve Zip everSolved=true').toBe(true);

      // Verify Vol. 02 Gallery STILL shows Stamped ✓ for BOTH healed pages!
      await openTocFromAnywhere(page);
      await expect(page.locator('.fb-toc button.fb-hub-card', { hasText: 'Codeword' }).first()).toContainText(/Stamped/i);
      await expect(page.locator('.fb-toc button.fb-hub-card', { hasText: 'Tramway Zip' }).first()).toContainText(/Stamped/i);

      // 3) Arcade Clockwork Bridges (progressPercent:100 on unsolved Board #2)
      await selectVolumeFromToc(page, 'arcade', /^Arcade\b/i);
      await openPageByPuzzleIdOrTitle(page, 'a01-clockwork-bridges', 'Clockwork Bridges');
      await expect(page.locator('.fb-context-label:visible').first()).toContainText(/#2\/\d+/, {
        timeout: 8000,
      });
      await assertCleanBoardTwoChrome(page, 'pass20-legacy-pct100-bridges');
      const healedBrB = await page.evaluate(() => {
        const raw = window.localStorage.getItem('folded_back_save_v1_arcade');
        return raw ? JSON.parse(raw).puzzles['a01-clockwork-bridges'] : null;
      });
      expect(healedBrB?.solved, 'Engine-Truth Self-Heal must flip legacy pct100 Bridges solved=false').toBe(false);
      expect(healedBrB?.everSolved, 'Engine-Truth Self-Heal must preserve Bridges everSolved=true').toBe(true);

      await openTocFromAnywhere(page);
      await expect(
        page.locator('.fb-toc button.fb-hub-card', { hasText: 'Clockwork Bridges' }).first(),
      ).toContainText(/Stamped/i);

      await assertCoreLayoutInvariants(page, vp, 'pass20-dirty-save-healed');
      assertZeroErrors(bag, 'S4-PASS20-DIRTYSAVE-LOCK');
    } finally {
      await context.close();
    }
  });

  test('[S4-PASS21-BONUS-BOARD-CLEAN] Direct in-session Play Bonus Board / Next Board transition after solved revisit clears SOLVED! stamp, margin note & Admire Bar on Codeword, Zip & Bridges', async ({
    browser,
  }) => {
    test.setTimeout(150_000);
    const vp = VIEWPORTS[3]!; // 1280x800 Desktop (exposes stamp + sidebar marginalia + Admire Bar simultaneously!)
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

      // ── 1. Vol. 02 p.08 Codeword: Solve #1 -> revisit from Gallery -> click Play Bonus Board directly ──
      await selectVolumeFromCover(page, 'vol2');
      await openPageByPuzzleIdOrTitle(page, 'v2-p07-codeword', 'Codeword');
      const starters = new Set(codewordData.starterLetters);
      for (const [letter, code] of Object.entries(codewordData.letterToCode)) {
        if (starters.has(letter)) continue;
        await page.locator(`[role="gridcell"][aria-label="Code ${code}, blank"]`).first().click();
        await page.locator(`button.fb-key-hit[data-key="${letter}"]`).first().click();
      }
      await dismissCompletionRibbonToAdmire(page);

      // Revisit solved page from Gallery so solved chrome (stamp + marginalia + Admire Bar) is mounted cold
      await openTocFromAnywhere(page);
      await openPageByPuzzleIdOrTitle(page, 'v2-p07-codeword', 'Codeword');
      await expect(page.locator('.fb-solved-stamp:visible')).toHaveCount(1, { timeout: 5000 });
      await expect(page.locator('.fb-admire-bar:visible')).toHaveCount(1, { timeout: 5000 });

      // Click in-puzzle Play Bonus Board WITHOUT touching shell Play Again!
      await page.locator('[data-codeword-next="true"]').click();
      await expect(page.locator('.fb-context-label:visible').first()).toContainText(/#2\/\d+/, {
        timeout: 5000,
      });
      await assertCleanBoardTwoChrome(page, 'pass21-desktop-codeword-#2-immediate');

      // Revisit Board #2 from Gallery: Gallery stays Stamped ✓, active Board #2 stays 100% clean!
      await openTocFromAnywhere(page);
      await expect(
        page.locator('.fb-toc button.fb-hub-card', { hasText: 'Codeword' }).first(),
      ).toContainText(/Stamped/i);
      await openPageByPuzzleIdOrTitle(page, 'v2-p07-codeword', 'Codeword');
      await expect(page.locator('.fb-context-label:visible').first()).toContainText(/#2\/\d+/, {
        timeout: 5000,
      });
      await assertCleanBoardTwoChrome(page, 'pass21-desktop-codeword-#2-revisit');

      // ── 2. Vol. 02 p.12 Tramway Zip: Solve #1 -> revisit -> click Play Bonus Board directly ──
      await openPageByPuzzleIdOrTitle(page, 'v2-p10b-zip', 'Tramway Zip');
      const board = page.locator('[data-maze-board="true"]');
      await expect(board).toBeVisible({ timeout: 10000 });
      const box = await board.boundingBox();
      expect(box, 'Zip board boundingBox must exist').not.toBeNull();
      const cellW = box!.width / zipData.cols;
      const cellH = box!.height / zipData.rows;
      const pts = zipData.solutionPath.map(([r, c]) => ({
        x: box!.x + (c! + 0.5) * cellW,
        y: box!.y + (r! + 0.5) * cellH,
      }));
      await page.mouse.move(pts[0]!.x, pts[0]!.y);
      await page.mouse.down();
      for (let i = 1; i < pts.length; i++) {
        await page.mouse.move(pts[i]!.x, pts[i]!.y, { steps: 2 });
      }
      await page.mouse.up();
      await dismissCompletionRibbonToAdmire(page);

      await openTocFromAnywhere(page);
      await openPageByPuzzleIdOrTitle(page, 'v2-p10b-zip', 'Tramway Zip');
      await expect(page.locator('.fb-solved-stamp:visible')).toHaveCount(1, { timeout: 5000 });

      await page.locator('[data-maze-zip-next="true"]').click();
      await expect(page.locator('.fb-context-label:visible').first()).toContainText(/#2\/\d+/, {
        timeout: 5000,
      });
      await assertCleanBoardTwoChrome(page, 'pass21-desktop-zip-#2-immediate');

      await openTocFromAnywhere(page);
      await expect(
        page.locator('.fb-toc button.fb-hub-card', { hasText: 'Tramway Zip' }).first(),
      ).toContainText(/Stamped/i);
      await openPageByPuzzleIdOrTitle(page, 'v2-p10b-zip', 'Tramway Zip');
      await expect(page.locator('.fb-context-label:visible').first()).toContainText(/#2\/\d+/, {
        timeout: 5000,
      });
      await assertCleanBoardTwoChrome(page, 'pass21-desktop-zip-#2-revisit');

      // ── 3. Arcade p.01 Clockwork Bridges: Solve #1 -> revisit -> click Next Board directly ──
      await selectVolumeFromToc(page, 'arcade', /^Arcade\b/i);
      await openPageByPuzzleIdOrTitle(page, 'a01-clockwork-bridges', 'Clockwork Bridges');
      await expect(page.locator('g[data-island-id="0"]').first()).toBeVisible({ timeout: 10000 });
      for (const b of bridgesData.solutionBridges) {
        const key = b.from < b.to ? `${b.from}-${b.to}` : `${b.to}-${b.from}`;
        const hitLine = page.locator(`g[data-corridor="${key}"] line`).first();
        await expect(hitLine).toBeAttached({ timeout: 5000 });
        for (let tap = 0; tap < b.count; tap++) {
          await hitLine.dispatchEvent('click');
        }
      }
      await dismissCompletionRibbonToAdmire(page);

      await openTocFromAnywhere(page);
      await openPageByPuzzleIdOrTitle(page, 'a01-clockwork-bridges', 'Clockwork Bridges');
      await expect(page.locator('.fb-solved-stamp:visible')).toHaveCount(1, { timeout: 5000 });

      await page.locator('[data-clockwork-next="true"]').click();
      await expect(page.locator('.fb-context-label:visible').first()).toContainText(/#2\/\d+/, {
        timeout: 5000,
      });
      await assertCleanBoardTwoChrome(page, 'pass21-desktop-bridges-#2-immediate');

      await openTocFromAnywhere(page);
      await expect(
        page.locator('.fb-toc button.fb-hub-card', { hasText: 'Clockwork Bridges' }).first(),
      ).toContainText(/Stamped/i);
      await openPageByPuzzleIdOrTitle(page, 'a01-clockwork-bridges', 'Clockwork Bridges');
      await expect(page.locator('.fb-context-label:visible').first()).toContainText(/#2\/\d+/, {
        timeout: 5000,
      });
      await assertCleanBoardTwoChrome(page, 'pass21-desktop-bridges-#2-revisit');

      await assertCoreLayoutInvariants(page, vp, 'pass21-bonus-board-clean');
      assertZeroErrors(bag, 'S4-PASS21-BONUS-BOARD-CLEAN');
    } finally {
      await context.close();
    }
  });
});
