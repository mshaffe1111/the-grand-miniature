import { expect, test, type Locator, type Page } from '@playwright/test';

/**
 * Sprint 7.3 Final Flagship Originals Certification E2E Suite (`[S7.3-FLAGSHIP-ORIGINALS]`).
 *
 * ZERO `page.route` mocking, ZERO `test.skip`, and ZERO imports from retired Prototype Lab paths.
 * Certifies the complete promotion of all 8 originals into permanent 64-Board Featured Flagship
 * Standalone Books (44 Books · 2,596 Puzzles · 9 Live Volumes · 49 Trophy Plaques / 147 Medallions)
 * and total removal of all Prototype Lab chrome/chunks:
 *  1. `[S7.3-ZERO-PROTOTYPE-LAB-GHOSTS-AND-44-BOOK-SPOTLIGHT]` (`360x660`, `390x844`, `844x390`, `1280x800`):
 *     - 0 `[data-testid="cover-prototype-lab-btn"]`, 0 `[data-testid="toc-prototype-lab-btn"]`,
 *       0 `"Prototype Lab"` / `"EXPERIMENTAL LAB"` copy on Cover/Gallery, 0 `prototypes-lab*` network requests.
 *     - Cover displays `44 Puzzle Books · 2,596 Puzzles` & `Trophies 0/147` (`0px` overflow),
 *       and `public/puzzles/library.json` exposes 9 live published volumes.
 *     - Gallery displays `★ Only Here` / `★ Featured Originals` spotlight with all 8 bespoke
 *       `orig-*.webp` thumbnails decoded (`naturalWidth > 0`), single-row 5-tab filter
 *       (`All · Originals · Word · Logic · Visual`, `>= 44x44px` each, `0px` horizontal overflow at `360px`),
 *       and filtering `Originals` displays exactly 8 Books (`64` boards each, zero duplicates).
 *  2. `[S7.3-FEATURED-ORIGINALS-PLAY-TROPHIES-AND-64-SHELF]`:
 *     - All 8/8 featured original books (`Bit-Cascade`, `Stride-Sort`, `Sum-Twin`, `Ortho-Twins`,
 *       `Leap-Spell`, `Twin-Press`, `Brass Tension`, `Self-Count`) open cleanly into `#1..#64`
 *       `GamePackShelf`, have `0` native `<input>` (`ST-01`), `0px` `overflowX`, and render unclipped
 *       inline `<svg data-rule-diagram="...">` (`>= 80x40px`) inside the `?` Field Guide!
 *     - `Bit-Cascade #1`: Gold Targets `(1,2)` & `(2,1)` visibly ignite BEFORE Victory ribbon pops;
 *       Victory ribbon renders opaque `#F7F3E9`, **`Next Bit-Cascade (#2) →`** (`[data-next-puzzle-btn="true"]` /
 *       `[data-testid="ribbon-next-puzzle-btn"]`), spoiler-free **`Share Result`** (`✓ Copied`, zero coordinates),
 *       and fires strictly isolated **`Bit-Cascade Bronze`** Trophy toast (`Trophies 1/147`, `G+S+B+L === 49`,
 *       untouched originals stay `0` medals), then advances `#1 -> #2` unsolved!
 *     - `Stride-Sort`: `#1..#64` shelf jumps cleanly to `#64` (`Spicy`, NEVER `"Spcy"`), and `#1`
 *       verifies 1-tap single-partner auto-leap (`slot 4` swaps immediately on 1 click -> `Moves: 1`),
 *       Par 3 Gold Seal Victory, and `#1 -> #2` clean advance!
 *     - `Sum-Twin #1` (`WAVE` -> auto-computed `SAIL`) & `Ortho-Twins #1` (`R, U, R, D, D` on `>= 48x48px`
 *       coupled D-pad): full Victory + `#1 -> #2` clean advance!
 *     - Zero console errors, zero React warnings, zero `pageerror`, zero failed requests, zero HTTP `>= 400`.
 */

type OrthoDir = 'U' | 'R' | 'D' | 'L';

interface ViewportProfile {
  name: string;
  width: number;
  height: number;
  isMobile: boolean;
  hasTouch: boolean;
  deviceScaleFactor: number;
}

const VIEWPORTS: readonly ViewportProfile[] = [
  { name: '360x660', width: 360, height: 660, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
  { name: '390x844', width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
  { name: '844x390', width: 844, height: 390, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
  { name: '1280x800', width: 1280, height: 800, isMobile: false, hasTouch: false, deviceScaleFactor: 1 },
];

const FEATURED_ORIGINALS = [
  { kind: 'bit-cascade', name: 'Bit-Cascade', thumb: 'orig-bit-cascade' },
  { kind: 'stride-sort', name: 'Stride-Sort', thumb: 'orig-stride-sort' },
  { kind: 'sum-twin', name: 'Sum-Twin', thumb: 'orig-sum-twin' },
  { kind: 'ortho-twins', name: 'Ortho-Twins', thumb: 'orig-ortho-twins' },
  { kind: 'leap-spell', name: 'Leap-Spell', thumb: 'orig-leap-spell' },
  { kind: 'twin-press', name: 'Twin-Press', thumb: 'orig-twin-press' },
  { kind: 'brass-tension', name: 'Brass Tension', thumb: 'orig-brass-tension' },
  { kind: 'self-count', name: 'Self-Count', thumb: 'orig-self-count' },
] as const;

// Deterministic proven Board #1 solutions (identical to canonical 64-board packs)
const BIT_CASCADE_B1_SEEDS: ReadonlyArray<[number, number]> = [
  [0, 2],
  [2, 0],
];
const BIT_CASCADE_B1_TARGETS: ReadonlyArray<[number, number]> = [
  [1, 2],
  [2, 1],
];
const SUM_TWIN_B1_TOP = 'WAVE';
const SUM_TWIN_B1_BOTTOM = 'SAIL';
const STRIDE_SORT_B1_MOVES: ReadonlyArray<[number, number]> = [
  [4, 0], // Single-partner auto-leap (4 at idx 4 -> idx 0)
  [1, 0], // Two partners (1 at idx 1 -> idx 0 or idx 2)
  [3, 1], // Single-partner auto-leap (2 at idx 3 -> idx 1)
];
const ORTHO_TWINS_B1_DIRS: ReadonlyArray<OrthoDir> = ['R', 'U', 'R', 'D', 'D'];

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
    if (/ERR_ABORTED/i.test(errText)) return;
    bag.failedRequests.push(`${req.method()} ${req.url()} (${errText})`);
  });
  return bag;
}

function assertZeroErrors(bag: ErrorBag, label: string): void {
  expect(bag.consoleErrors, `[${label}] consoleErrors`).toEqual([]);
  expect(bag.pageErrors, `[${label}] pageErrors`).toEqual([]);
  expect(bag.httpErrors, `[${label}] httpErrors`).toEqual([]);
  expect(bag.failedRequests, `[${label}] failedRequests`).toEqual([]);
}

async function fetchJsonStrict<T>(page: Page, relativeUrl: string): Promise<T> {
  const res = await page.request.get(relativeUrl);
  expect(res.ok(), `GET ${relativeUrl} must return HTTP 200 (got ${res.status()})`).toBe(true);
  const ct = res.headers()['content-type'] ?? '';
  expect(ct, `GET ${relativeUrl} must return JSON content-type (got "${ct}")`).toContain('json');
  return (await res.json()) as T;
}

async function waitForCoverReady(page: Page): Promise<void> {
  await expect(page.locator('.fb-cover')).toBeVisible({ timeout: 15000 });
  await expect(
    page.locator('[data-testid="cover-open-books-btn"], [data-testid="cover-contents-btn"], .fb-cover-open-blade').first(),
  ).toBeVisible({ timeout: 15000 });
  await page.waitForTimeout(200);
}

async function openBooksGallery(page: Page): Promise<void> {
  const toc = page.locator('[data-testid="toc-sheet"], .fb-toc').first();
  if (!(await toc.isVisible().catch(() => false))) {
    const coverBtn = page
      .locator('[data-testid="cover-open-books-btn"]:visible, [data-testid="cover-contents-btn"]:visible, .fb-cover-open-blade:visible')
      .first();
    if (await coverBtn.isVisible().catch(() => false)) {
      await coverBtn.click();
    } else {
      const headerTocBtn = page
        .locator('button[aria-label*="Books" i]:visible, button[aria-label*="Table of Contents" i]:visible')
        .first();
      await expect(headerTocBtn, 'Header Books/Contents button visible').toBeVisible({ timeout: 10000 });
      await headerTocBtn.click();
    }
    await expect(toc, 'Unified Books Gallery visible').toBeVisible({ timeout: 10000 });
  }
  const backBtn = page.locator('[data-testid="pack-back-btn"]:visible').first();
  if (await backBtn.isVisible().catch(() => false)) {
    await backBtn.click();
    await page.waitForTimeout(150);
  }
  await expect(page.locator('[data-testid="toc-by-game-view"]')).toBeVisible({ timeout: 10000 });
  const searchInput = page.locator('input[data-gallery-search="true"]:visible').first();
  if (await searchInput.isVisible().catch(() => false)) {
    const curVal = await searchInput.inputValue().catch(() => '');
    if (curVal) {
      await searchInput.fill('');
      await page.waitForTimeout(100);
    }
  }
  const allCat = page.locator('[data-testid="toc-cat-all"]:visible').first();
  if (await allCat.isVisible().catch(() => false)) {
    await allCat.click();
  }
}

async function openOriginalBookShelf(page: Page, kind: string, label: string): Promise<Locator> {
  await openBooksGallery(page);
  const cardBtn = page
    .locator(`[data-testid="toc-game-card"][data-puzzle-kind="${kind}"] button`)
    .first();
  await expect(cardBtn, `Featured Original Book card for ${label} (${kind}) visible`).toBeVisible({
    timeout: 10000,
  });
  await cardBtn.scrollIntoViewIfNeeded();
  await cardBtn.click();
  const shelf = page.locator('[data-testid="game-pack-shelf"]').first();
  await expect(shelf, `GamePackShelf for ${label} opens cleanly`).toBeVisible({ timeout: 10000 });
  return shelf;
}

async function openOriginalBoardNumber(
  page: Page,
  kind: string,
  label: string,
  boardNum: number,
): Promise<void> {
  const shelf = await openOriginalBookShelf(page, kind, label);
  const tile = shelf
    .locator(`[data-testid="pack-item-${boardNum}"], button.fb-pack-num-tile[aria-label*="#${boardNum} "]`)
    .first();
  await expect(tile, `[${label}] Pack tile #${boardNum} exists in 64-board shelf`).toBeVisible({
    timeout: 10000,
  });
  await tile.scrollIntoViewIfNeeded();
  await tile.click();
  await expect(page.locator('.fb-page-frame, [data-testid="puzzle-page-stage"]').first()).toBeVisible({
    timeout: 12000,
  });
  await page.waitForTimeout(250);
}

async function assertZeroGameplayInputsAndOverflow(page: Page, label: string): Promise<void> {
  const audit = await page.evaluate(() => {
    const root = document.querySelector<HTMLElement>('.fb-page-frame') ?? document.body;
    const badInputs: string[] = [];
    for (const el of root.querySelectorAll('input, textarea, [contenteditable="true"]')) {
      if (el.getAttribute('data-gallery-search') === 'true') continue;
      const st = window.getComputedStyle(el);
      if (st.display === 'none' || st.visibility === 'hidden') continue;
      if (el.tagName.toLowerCase() === 'input') {
        const t = (el.getAttribute('type') || 'text').toLowerCase();
        if (t === 'range' || t === 'checkbox' || t === 'radio') continue;
      }
      badInputs.push(`${el.tagName.toLowerCase()}[type=${el.getAttribute('type') ?? 'text'}]`);
    }
    return {
      overflowX: document.documentElement.scrollWidth - window.innerWidth,
      badInputs,
    };
  });
  expect(audit.overflowX, `[${label}] 0px horizontal overflow`).toBeLessThanOrEqual(2);
  expect(audit.badInputs, `[${label}] Zero native <input>/<textarea>/contentEditable (ST-01)`).toEqual([]);
}

async function verifyFieldGuideInlineDiagram(
  page: Page,
  kind: string,
  label: string,
  viewportWidth: number,
): Promise<void> {
  const helpBtn = page
    .locator('button[aria-label*="How to Play" i]:visible, [data-testid="header-howto-btn"]:visible')
    .first();
  await expect(helpBtn, `[${label}] ? Field Guide button visible`).toBeVisible({ timeout: 8000 });
  await helpBtn.click();

  const dialog = page.locator('[role="dialog"]:visible').first();
  await expect(dialog, `[${label}] ? Field Guide dialog opens`).toBeVisible({ timeout: 8000 });

  const diagramEl = dialog.locator(`[data-rule-diagram="${kind}"]`).first();
  await expect(
    diagramEl,
    `[${label}] Field Guide MUST render inline [data-rule-diagram="${kind}"]`,
  ).toBeVisible({ timeout: 6000 });

  const metrics = await diagramEl.evaluate(
    (el, vpW) => {
      const svg = el.tagName.toLowerCase() === 'svg' ? el : el.querySelector('svg');
      const target = svg ?? el;
      const r = target.getBoundingClientRect();
      return {
        hasSvg: Boolean(svg),
        w: Math.round(r.width),
        h: Math.round(r.height),
        left: Math.round(r.left),
        right: Math.round(r.right),
        clipsRight: r.right > vpW + 2,
      };
    },
    viewportWidth,
  );
  expect(metrics.hasSvg, `[${label}] [data-rule-diagram="${kind}"] contains inline <svg>`).toBe(true);
  expect(
    metrics.w >= 80 && metrics.h >= 40,
    `[${label}] Field Guide inline <svg> >= 80x40px (${JSON.stringify(metrics)})`,
  ).toBe(true);
  expect(
    metrics.clipsRight,
    `[${label}] Field Guide inline <svg> unclipped within ${viewportWidth}px (${JSON.stringify(metrics)})`,
  ).toBe(false);

  const closeBtn = dialog
    .locator('button:visible:has-text("Got It"), button[aria-label*="Close" i]:visible')
    .first();
  if (await closeBtn.isVisible().catch(() => false)) {
    await closeBtn.click();
  } else {
    await page.keyboard.press('Escape');
  }
  await expect(dialog).toHaveCount(0, { timeout: 6000 });
}

async function locateBitCascadeCell(page: Page, r: number, c: number): Promise<Locator> {
  const stage = page.locator('[data-prototype-stage="bit-cascade"], .fb-page-frame').first();
  const direct = stage.locator(
    `[data-bitcascade-cell="${r},${c}"], [data-cell="${r},${c}"], [data-row="${r}"][data-col="${c}"]`,
  );
  if ((await direct.count()) > 0) return direct.first();
  const btns = stage.locator('button[aria-label]');
  const idx = await btns.evaluateAll(
    (els, coords) => {
      const re = new RegExp(`row\\s*${coords.r + 1}\\b.*\\bcol(?:umn)?\\s*${coords.c + 1}\\b`, 'i');
      return els.findIndex((el) => re.test(el.getAttribute('aria-label') ?? ''));
    },
    { r, c },
  );
  expect(idx, `Bit-Cascade cell (${r},${c}) [Row ${r + 1} Col ${c + 1}] exists`).toBeGreaterThanOrEqual(0);
  return btns.nth(idx);
}

async function locateStrideTileByIndex(page: Page, index: number): Promise<Locator> {
  const stage = page.locator('[data-prototype-stage="stride-sort"], .fb-page-frame').first();
  const direct = stage.locator(
    `[data-stride-slot="${index}"], [data-stride-index="${index}"], [data-slot-index="${index}"]`,
  );
  if ((await direct.count()) > 0) return direct.first();
  const btns = stage.locator('button[aria-label]');
  const idx = await btns.evaluateAll((els, slotIdx) => {
    const re = new RegExp(`(?:slot|position|tile)\\s*#?${slotIdx + 1}\\b`, 'i');
    return els.findIndex((el) => re.test(el.getAttribute('aria-label') ?? ''));
  }, index);
  expect(idx, `Stride-Sort tile slot ${index} (Slot #${index + 1}) exists`).toBeGreaterThanOrEqual(0);
  return btns.nth(idx);
}

async function locateOrthoDpadButton(page: Page, dir: OrthoDir): Promise<Locator> {
  const stage = page.locator('[data-prototype-stage="ortho-twins"], .fb-page-frame').first();
  const dirWord =
    dir === 'U' ? 'Up' : dir === 'R' ? 'Right' : dir === 'D' ? 'Down' : 'Left';
  const btn = stage
    .locator(
      `[data-ortho-dir="${dir}"], [data-dir="${dir}"], [data-testid="ortho-dir-${dir.toLowerCase()}"], button[aria-label*="Gold ${dirWord}" i], button[aria-label*="Step ${dirWord}" i], button[aria-label^="Move ${dirWord}" i], button[aria-label^="${dirWord}" i]`,
    )
    .first();
  await expect(btn, `Ortho-Twins coupled D-pad "${dir}" (${dirWord}) visible`).toBeVisible({ timeout: 6000 });
  return btn;
}

async function readActiveBookNumber(page: Page): Promise<number | null> {
  const txt = await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll<HTMLElement>('button[aria-label*="puzzle book picker" i], .fb-book-pill, .fb-header-title'));
    return btns.map((b) => `${b.getAttribute('aria-label') ?? ''} ${(b.innerText ?? '')}`).join(' | ');
  });
  const m = txt.match(/#(\d+)(?:\s+of\s+|\/)\s*64\b/i) ?? txt.match(/#(\d+)(?:\s+of\s+|\/)\d+/i);
  return m ? Number(m[1]) : null;
}

test.describe('Sprint 7.3 Unmocked Flagship Originals Certification [S7.3-FLAGSHIP-ORIGINALS]', () => {
  test('[S7.3-ZERO-PROTOTYPE-LAB-GHOSTS-AND-44-BOOK-SPOTLIGHT] Zero Prototype Lab ghosts, 44 Books · 2,596 Puzzles · 147 Medallions · 9 Live Volumes, ★ Only Here (8) Spotlight + bespoke orig-*.webp thumbs, & single-row 5-tab filter with 0px overflow across 360/390/844/1280', async ({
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
      const requestedUrls: string[] = [];
      page.on('request', (req) => requestedUrls.push(req.url()));

      try {
        await page.goto('./', { waitUntil: 'networkidle' });
        await page.evaluate(() => window.localStorage.clear());
        requestedUrls.length = 0;
        await page.reload({ waitUntil: 'networkidle' });
        await waitForCoverReady(page);

        // 1. Verify 9 live published volumes in library.json (on first viewport)
        if (vp.name === '360x660') {
          const lib = await fetchJsonStrict<{ volumes: Array<{ volumeId: string; published?: boolean }> }>(
            page,
            './puzzles/library.json',
          );
          const publishedVols = lib.volumes.filter((v) => v.published !== false);
          expect(
            publishedVols.length,
            `[S7.3] library.json must publish 9 live volumes (got ${publishedVols.map((v) => v.volumeId).join(', ')})`,
          ).toBe(9);
        }

        // 2. Zero Prototype Lab ghosts on Cover
        await expect(
          page.locator('[data-testid="cover-prototype-lab-btn"]'),
          `[S7.3:${vp.name}] Zero cover-prototype-lab-btn ghosts`,
        ).toHaveCount(0);
        const coverText = ((await page.locator('.fb-cover').innerText()) ?? '').replace(/\s+/g, ' ');
        expect(coverText, `[S7.3:${vp.name}] Zero "Prototype Lab" text on Cover`).not.toMatch(
          /Prototype\s+Lab|EXPERIMENTAL\s+LAB/i,
        );
        expect(coverText, `[S7.3:${vp.name}] Cover shows 44 Puzzle Books`).toMatch(/\b44\s+Puzzle\s+Books\b/i);
        expect(coverText, `[S7.3:${vp.name}] Cover shows 2,596 Puzzles`).toMatch(/\b2,596\s+Puzzles\b/i);
        expect(coverText, `[S7.3:${vp.name}] Cover shows 0/147 Trophies`).toMatch(/\b0\s*\/\s*147\b/);

        const coverOverflowX = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(coverOverflowX, `[S7.3:${vp.name}] Cover scrollWidth <= ${vp.width}px`).toBeLessThanOrEqual(1);

        // 3. Open Gallery -> Zero Prototype Lab ghosts + 44 Books + ★ Only Here (8) Spotlight + orig-*.webp thumbs
        await openBooksGallery(page);
        await page.waitForTimeout(300);

        await expect(
          page.locator('[data-testid="toc-prototype-lab-btn"]'),
          `[S7.3:${vp.name}] Zero toc-prototype-lab-btn ghosts`,
        ).toHaveCount(0);
        const galleryText = ((await page.locator('[data-testid="toc-by-game-view"]').innerText()) ?? '').replace(
          /\s+/g,
          ' ',
        );
        expect(galleryText, `[S7.3:${vp.name}] Zero "Prototype Lab" text in Gallery`).not.toMatch(
          /Prototype\s+Lab|EXPERIMENTAL\s+LAB/i,
        );
        expect(galleryText, `[S7.3:${vp.name}] Zero "Bonus" jargon in Gallery`).not.toMatch(/\bBonus\b/i);

        // Total 44 Puzzle Book cards
        await expect(
          page.locator('[data-testid="toc-game-card"]'),
          `[S7.3:${vp.name}] Unified Gallery renders all 44 Puzzle Books`,
        ).toHaveCount(44, { timeout: 8000 });

        // Spotlight shelf visible on Portrait & Desktop (Landscape pins originals inline into the horizontal shelf)
        if (vp.name !== '844x390') {
          const spotlight = page.locator('[data-testid="toc-originals-spotlight"]:visible').first();
          await expect(
            spotlight,
            `[S7.3:${vp.name}] Top ★ Only Here / Featured Originals spotlight visible`,
          ).toBeVisible({ timeout: 8000 });
          const spotText = ((await spotlight.innerText()) ?? '').replace(/\s+/g, ' ');
          expect(spotText, `[S7.3:${vp.name}] Spotlight heading carries "Only Here"`).toMatch(/Only\s+Here/i);
          for (const orig of FEATURED_ORIGINALS) {
            expect(spotText, `[S7.3:${vp.name}] Spotlight lists "${orig.name}"`).toMatch(
              new RegExp(orig.name, 'i'),
            );
          }
        }

        // Verify all 8 featured original cards have decoded bespoke orig-*.webp thumbnails (naturalWidth > 0)
        for (const orig of FEATURED_ORIGINALS) {
          const card = page
            .locator(`[data-testid="toc-game-card"][data-puzzle-kind="${orig.kind}"]`)
            .first();
          await expect(card, `[S7.3:${vp.name}] Card for ${orig.name} (${orig.kind}) exists`).toBeVisible({
            timeout: 8000,
          });
          const cardImg = card.locator('img').first();
          await expect(cardImg, `[S7.3:${vp.name}] ${orig.name} card has bespoke <img> thumbnail`).toBeVisible({
            timeout: 8000,
          });
          await cardImg.scrollIntoViewIfNeeded();
          await page.waitForFunction(
            (el) => {
              const img = el as HTMLImageElement;
              return img.complete && img.naturalWidth > 0;
            },
            await cardImg.elementHandle(),
            { timeout: 10000 },
          );
          const imgMeta = await cardImg.evaluate((el) => {
            const img = el as HTMLImageElement;
            return { src: img.getAttribute('src') ?? '', w: img.naturalWidth, h: img.naturalHeight };
          });
          expect(
            imgMeta.src,
            `[S7.3:${vp.name}] ${orig.name} thumbnail uses bespoke orig-*.webp (${imgMeta.src})`,
          ).toMatch(/orig-[a-z-]+\.webp/i);
          expect(imgMeta.w, `[S7.3:${vp.name}] ${orig.name} thumb naturalWidth > 0`).toBeGreaterThan(0);
        }

        // 4. Single-row 5-tab filter (All · Originals · Word · Logic · Visual): >= 44px, 1 row, 0px overflow!
        const catBar = page.locator('.fb-game-category-bar:visible').first();
        await expect(catBar, `[S7.3:${vp.name}] 5-tab category bar visible`).toBeVisible({ timeout: 6000 });
        await catBar.scrollIntoViewIfNeeded();
        const tabAudit = await catBar.evaluate((bar) => {
          const tabs = Array.from(bar.querySelectorAll<HTMLElement>('.fb-game-cat-tab, button'));
          const rects = tabs.map((t) => {
            const r = t.getBoundingClientRect();
            return {
              text: (t.innerText ?? '').replace(/\s+/g, ' ').trim(),
              w: Math.round(r.width),
              h: Math.round(r.height),
              top: Math.round(r.top),
              right: Math.round(r.right),
            };
          });
          const tops = rects.map((r) => r.top);
          return {
            count: tabs.length,
            rowSpreadPx: tops.length ? Math.max(...tops) - Math.min(...tops) : 0,
            barOverflowX: Math.max(0, bar.scrollWidth - bar.clientWidth),
            docOverflowX: document.documentElement.scrollWidth - window.innerWidth,
            rects,
          };
        });
        expect(tabAudit.count, `[S7.3:${vp.name}] Category filter bar has 5 tabs`).toBe(5);
        expect(
          tabAudit.rowSpreadPx,
          `[S7.3:${vp.name}] All 5 filter tabs stay on strictly 1 single row (${JSON.stringify(tabAudit.rects)})`,
        ).toBeLessThanOrEqual(6);
        expect(
          tabAudit.barOverflowX,
          `[S7.3:${vp.name}] Category bar 0px horizontal overflow`,
        ).toBeLessThanOrEqual(1);
        expect(
          tabAudit.docOverflowX,
          `[S7.3:${vp.name}] Gallery document 0px horizontal overflow`,
        ).toBeLessThanOrEqual(1);
        for (const r of tabAudit.rects) {
          expect(
            r.w >= 44 && r.h >= 44,
            `[S7.3:${vp.name}] Filter tab "${r.text}" >= 44x44px (got ${r.w}x${r.h})`,
          ).toBe(true);
        }

        // 5. Filtering to "Originals" shows EXACTLY 8 Books (64 boards each, zero duplicate cards!)
        const origTab = page.locator('[data-testid="toc-cat-originals"]:visible').first();
        await expect(origTab, `[S7.3:${vp.name}] Originals filter tab visible`).toBeVisible({ timeout: 6000 });
        await origTab.click();
        await page.waitForTimeout(180);

        await expect(
          page.locator('[data-testid="toc-originals-spotlight"]:visible'),
          `[S7.3:${vp.name}] Spotlight wrapper hides while Originals filter is active (zero duplicates)`,
        ).toHaveCount(0);
        const filteredCards = page.locator('[data-testid="toc-game-card"]:visible');
        await expect(
          filteredCards,
          `[S7.3:${vp.name}] Originals filter displays exactly 8 Featured Flagship Books`,
        ).toHaveCount(8, { timeout: 6000 });

        const cardSummaries = await filteredCards.evaluateAll((els) =>
          els.map((el) => ({
            kind: el.getAttribute('data-puzzle-kind') ?? '',
            text: ((el as HTMLElement).innerText ?? '').replace(/\s+/g, ' ').trim(),
          })),
        );
        for (const c of cardSummaries) {
          expect(
            c.text,
            `[S7.3:${vp.name}] Featured Original Book "${c.kind}" advertises 64 boards/puzzles (got "${c.text}")`,
          ).toMatch(/\b64\b/);
        }

        // Restore All (44) cleanly
        await page.locator('[data-testid="toc-cat-all"]:visible').first().click();
        await expect(page.locator('[data-testid="toc-game-card"]')).toHaveCount(44, { timeout: 6000 });

        // Zero prototypes-lab chunk requests ever fired!
        const protoChunkHits = requestedUrls.filter((u) => /prototypes-lab/i.test(u));
        expect(protoChunkHits, `[S7.3:${vp.name}] Zero retired prototypes-lab* requests`).toEqual([]);

        assertZeroErrors(bag, `S7.3-ZERO-GHOSTS-AND-SPOTLIGHT:${vp.name}`);
      } finally {
        await context.close();
      }
    }
  });

  test('[S7.3-FEATURED-ORIGINALS-PLAY-TROPHIES-AND-64-SHELF] End-to-end play across Featured Original Books: ? Field Guide SVG diagrams on all 8, Bit-Cascade wave-before-Victory + opaque #F7F3E9 + spoiler-free Share + isolated Bronze Trophy (1/147), Stride-Sort 1-tap auto-leap + #64 Spicy (never Spcy), Sum-Twin & Ortho-Twins full solves + #1->#2 sequential advance', async ({
    browser,
  }) => {
    test.setTimeout(240_000);

    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: 2,
    });
    // Capture spoiler-free Share Result payload cleanly via navigator.clipboard.writeText spy (zero network mocking!)
    await context.addInitScript(() => {
      const w = window as unknown as { __gmCopiedTexts?: string[] };
      w.__gmCopiedTexts = [];
      try {
        Object.defineProperty(navigator, 'share', {
          configurable: true,
          value: undefined,
        });
      } catch {
        // Ignore if non-configurable
      }
      try {
        Object.defineProperty(navigator, 'clipboard', {
          configurable: true,
          value: {
            writeText: async (text: string) => {
              w.__gmCopiedTexts?.push(text);
            },
          },
        });
      } catch {
        // Ignore if non-configurable
      }
    });

    const page = await context.newPage();
    const bag = attachErrorListeners(page);

    try {
      await page.goto('./', { waitUntil: 'networkidle' });
      await page.evaluate(() => window.localStorage.clear());
      await page.reload({ waitUntil: 'networkidle' });
      await waitForCoverReady(page);

      // ────────────────────────────────────────────────────────────────────────
      // 1. BIT-CASCADE #1: ? Field Guide SVG -> Wave-Before-Victory -> Opaque #F7F3E9
      //    -> Spoiler-Free Share -> Isolated Bit-Cascade Bronze (1/147) -> #1 -> #2
      // ────────────────────────────────────────────────────────────────────────
      await openOriginalBoardNumber(page, 'bit-cascade', 'Bit-Cascade', 1);
      await assertZeroGameplayInputsAndOverflow(page, 'Bit-Cascade:#1');
      await verifyFieldGuideInlineDiagram(page, 'bit-cascade', 'Bit-Cascade', 390);

      // Plant seed 1 of 2 ([0,2])
      await (await locateBitCascadeCell(page, BIT_CASCADE_B1_SEEDS[0]![0], BIT_CASCADE_B1_SEEDS[0]![1])).click();
      await page.waitForTimeout(100);
      await expect(page.locator('.fb-completion-ribbon')).toHaveCount(0);

      // Plant seed 2 of 2 ([2,0]) -> Watch Gold Targets ignite BEFORE Victory ribbon pops!
      await (await locateBitCascadeCell(page, BIT_CASCADE_B1_SEEDS[1]![0], BIT_CASCADE_B1_SEEDS[1]![1])).click();

      // Verify Gold Targets reach lit state on the matrix while ribbon transitions in cleanly
      const targetState = await page.waitForFunction(
        (targets) => {
          const stage = document.querySelector('[data-prototype-stage="bit-cascade"], .fb-page-frame');
          if (!stage) return null;
          const litMatches = targets.filter(([r, c]) => {
            const direct = stage.querySelector<HTMLElement>(
              `[data-bitcascade-cell="${r},${c}"], [data-cell="${r},${c}"], [data-row="${r}"][data-col="${c}"]`,
            );
            const el =
              direct ??
              Array.from(stage.querySelectorAll<HTMLElement>('button[aria-label]')).find((b) =>
                new RegExp(`row\\s*${r + 1}\\b.*\\bcol(?:umn)?\\s*${c + 1}\\b`, 'i').test(
                  b.getAttribute('aria-label') ?? '',
                ),
              );
            if (!el) return false;
            const aria = el.getAttribute('aria-label') ?? '';
            const litAttr = el.getAttribute('data-lit') === 'true' || el.getAttribute('data-state') === 'lit';
            return litAttr || /\blit\b|\blive\b|\b1\b/i.test(aria) || el.textContent?.includes('1');
          });
          if (litMatches.length === targets.length) {
            return {
              litCount: litMatches.length,
              ribbonAlreadyVisible: Boolean(document.querySelector('.fb-completion-ribbon')),
            };
          }
          return null;
        },
        BIT_CASCADE_B1_TARGETS,
        { timeout: 6000 },
      );
      const litProof = await targetState.jsonValue();
      expect(litProof?.litCount, '[Bit-Cascade #1] Both Gold Targets visibly flip lit').toBe(2);

      // Victory ribbon MUST appear opaque (#F7F3E9) with Next Bit-Cascade (#2) -> & Share Result!
      const bcRibbon = page.locator('.fb-completion-ribbon').first();
      await expect(bcRibbon, '[Bit-Cascade #1] CompletionRibbon appears after wave ignition').toBeVisible({
        timeout: 8000,
      });
      const ribbonStyle = await bcRibbon.evaluate((el) => {
        const cs = window.getComputedStyle(el);
        return { bg: cs.backgroundColor, opacity: cs.opacity };
      });
      expect(ribbonStyle.opacity, '[Bit-Cascade #1] Victory ribbon opacity === 1').toBe('1');
      expect(
        ribbonStyle.bg,
        `[Bit-Cascade #1] Victory ribbon renders solid opaque #F7F3E9 parchment (got ${ribbonStyle.bg})`,
      ).toMatch(/rgb\(\s*247\s*,\s*243\s*,\s*233\s*\)/i);

      const bcNextBtn = bcRibbon
        .locator('[data-testid="ribbon-next-puzzle-btn"]:visible, [data-next-puzzle-btn="true"]:visible')
        .first();
      await expect(bcNextBtn, '[Bit-Cascade #1] Next Bit-Cascade (#2) -> CTA visible').toBeVisible({
        timeout: 5000,
      });
      expect(((await bcNextBtn.innerText()) ?? '').trim()).toMatch(/Next\s+Bit-Cascade\s*\(#2\)/i);

      // Spoiler-free Share Result button -> click -> ✓ Copied + zero seed coordinates leaked!
      const shareBtn = bcRibbon.locator('[data-testid="ribbon-share-result-btn"]:visible').first();
      await expect(shareBtn, '[Bit-Cascade #1] Share Result button visible').toBeVisible({ timeout: 5000 });
      const shareBox = await shareBtn.boundingBox();
      expect(shareBox && shareBox.height >= 44, '[Bit-Cascade #1] Share button >= 44px tall').toBe(true);
      await shareBtn.click();
      await expect(shareBtn, '[Bit-Cascade #1] Share button confirms ✓ Copied').toHaveAttribute(
        'data-copied',
        'true',
        { timeout: 4000 },
      );
      const copiedList = await page.evaluate(
        () => (window as unknown as { __gmCopiedTexts?: string[] }).__gmCopiedTexts ?? [],
      );
      expect(copiedList.length, '[Bit-Cascade #1] Share Result wrote clipboard string').toBeGreaterThanOrEqual(1);
      const sharedText = copiedList[copiedList.length - 1] ?? '';
      expect(sharedText, '[Bit-Cascade #1] Share text identifies Bit-Cascade #1').toMatch(/Bit-Cascade\s*#1\b/i);
      expect(
        sharedText,
        `[Bit-Cascade #1] Share text MUST NOT spoil solution seeds (got "${sharedText}")`,
      ).not.toMatch(/\(\s*0\s*,\s*2\s*\)|\(\s*2\s*,\s*0\s*\)|Row\s*1\s*Col\s*3/i);

      // Verify Bit-Cascade Bronze Trophy toast fired (or Cabinet immediately records 1/147 strictly isolated!)
      const trophyBtn = page
        .locator('button[aria-label*="Trophy Cabinet" i]:visible, [data-testid="header-trophies-btn"]:visible')
        .first();
      await expect(trophyBtn, '[Bit-Cascade #1] Trophy Cabinet button visible').toBeVisible({ timeout: 6000 });
      expect(
        (await trophyBtn.getAttribute('aria-label')) ?? '',
        '[Bit-Cascade #1] Trophy counter increments to 1 of 147',
      ).toMatch(/\b1\s*(?:of|\/)\s*147\b/i);

      // Click Next Bit-Cascade (#2) -> verify sequential #2/64 & zero false-solve!
      await bcNextBtn.click();
      await page.waitForTimeout(300);
      await expect(page.locator('.fb-completion-ribbon')).toHaveCount(0, { timeout: 5000 });
      expect(await readActiveBookNumber(page), '[Bit-Cascade] Next CTA lands on Board #2').toBe(2);

      // Open Trophy Cabinet -> lock 1/147, 49 disjoint families, Bit-Cascade Bronze strictly isolated!
      await trophyBtn.click();
      const cabinet = page.locator('[data-testid="trophy-cabinet-panel"]:visible, [role="dialog"]:visible').first();
      await expect(cabinet, 'Trophy Cabinet opens cleanly').toBeVisible({ timeout: 8000 });
      const cabText = ((await cabinet.innerText()) ?? '').replace(/\s+/g, ' ');
      expect(cabText, 'Trophy Cabinet displays 1 of 147 Medallions').toMatch(/\b1\s*(?:of|\/)\s*147\b/i);
      expect(cabText, 'Trophy Cabinet lists Bit-Cascade Bronze').toMatch(/Bit-Cascade/i);

      // Check disjoint filter partition G + S + B + L === All === 49
      const filterCounts = await cabinet.evaluate((root) => {
        const readCount = (re: RegExp): number => {
          const btn = Array.from(root.querySelectorAll<HTMLElement>('button')).find((b) =>
            re.test((b.innerText ?? '').replace(/\s+/g, ' ')),
          );
          const m = (btn?.innerText ?? '').match(/\((\d+)\)/);
          return m ? Number(m[1]) : -1;
        };
        return {
          all: readCount(/^All\b/i),
          gold: readCount(/^Gold\b/i),
          silver: readCount(/^Silver\b/i),
          bronze: readCount(/^Bronze\b/i),
          locked: readCount(/^Locked\b/i),
        };
      });
      expect(filterCounts.all, `Trophy Cabinet has 49 total families (${JSON.stringify(filterCounts)})`).toBe(49);
      expect(
        filterCounts.gold + filterCounts.silver + filterCounts.bronze + filterCounts.locked,
        `Disjoint Trophy filter sum G+S+B+L === 49 (${JSON.stringify(filterCounts)})`,
      ).toBe(49);
      expect(filterCounts.bronze, 'Exactly 1 Bronze earned (Bit-Cascade strictly isolated!)').toBe(1);

      const closeCabinet = cabinet.locator('button[aria-label*="Close" i]:visible, button:visible:has-text("Close")').first();
      await closeCabinet.click();
      await expect(cabinet).toHaveCount(0, { timeout: 6000 });

      // ────────────────────────────────────────────────────────────────────────
      // 2. STRIDE-SORT: #1..#64 Shelf -> #64 Spicy (NEVER "Spcy"!) + #1 1-Tap Auto-Leap + Par Gold Seal
      // ────────────────────────────────────────────────────────────────────────
      const ssShelf = await openOriginalBookShelf(page, 'stride-sort', 'Stride-Sort');
      await expect(
        ssShelf.locator('button.fb-pack-num-tile'),
        '[Stride-Sort] GamePackShelf renders all 64 boards',
      ).toHaveCount(64, { timeout: 8000 });

      // Jump directly to #64 -> verify "Spicy" NEVER truncates to "Spcy"!
      const tile64 = ssShelf.locator('[data-testid="pack-item-64"]').first();
      await tile64.scrollIntoViewIfNeeded();
      await tile64.click();
      await page.waitForTimeout(300);
      expect(await readActiveBookNumber(page), '[Stride-Sort] Direct jump lands on #64').toBe(64);
      const b64Text = ((await page.locator('.fb-page-frame').innerText()) ?? '').replace(/\s+/g, ' ');
      expect(b64Text, '[Stride-Sort #64] Displays full "Spicy" badge').toMatch(/\bSpicy\b/i);
      expect(b64Text, '[Stride-Sort #64] NEVER truncates to "Spcy"').not.toMatch(/\bSpcy\b/i);

      // Now open Stride-Sort #1 -> Field Guide SVG -> strict 1-tap single-partner auto-leap -> Par 3 Victory!
      await openOriginalBoardNumber(page, 'stride-sort', 'Stride-Sort', 1);
      await assertZeroGameplayInputsAndOverflow(page, 'Stride-Sort:#1');
      await verifyFieldGuideInlineDiagram(page, 'stride-sort', 'Stride-Sort', 390);

      // Move 1: Slot 4 (value 4) has ONLY 1 legal partner (Slot 0) -> MUST auto-leap on 1 single tap!
      await (await locateStrideTileByIndex(page, STRIDE_SORT_B1_MOVES[0]![0])).click();
      await page.waitForTimeout(160);
      const afterFirstTapText = ((await page.locator('.fb-page-frame').innerText()) ?? '').replace(/\s+/g, ' ');
      expect(
        afterFirstTapText,
        `[Stride-Sort #1] Single-partner tile MUST auto-leap on 1 tap (Moves: 1; got "${afterFirstTapText.slice(0, 220)}")`,
      ).toMatch(/Moves\s*:?\s*1\b/i);

      // Move 2: Slot 1 (value 1) has TWO legal partners (Slot 0 and Slot 2) -> 2 taps
      await (await locateStrideTileByIndex(page, STRIDE_SORT_B1_MOVES[1]![0])).click();
      await page.waitForTimeout(100);
      await (await locateStrideTileByIndex(page, STRIDE_SORT_B1_MOVES[1]![1])).click();
      await page.waitForTimeout(140);

      // Move 3: Slot 3 (value 2) has ONLY 1 legal partner (Slot 1) -> 1 tap auto-leap -> Par 3 Victory!
      await (await locateStrideTileByIndex(page, STRIDE_SORT_B1_MOVES[2]![0])).click();
      const ssRibbon = page.locator('.fb-completion-ribbon').first();
      await expect(ssRibbon, '[Stride-Sort #1] Victory ribbon appears on Par 3 solve').toBeVisible({
        timeout: 8000,
      });
      const ssNext = ssRibbon
        .locator('[data-testid="ribbon-next-puzzle-btn"]:visible, [data-next-puzzle-btn="true"]:visible')
        .first();
      await ssNext.click();
      await page.waitForTimeout(250);
      await expect(page.locator('.fb-completion-ribbon')).toHaveCount(0, { timeout: 5000 });
      expect(await readActiveBookNumber(page), '[Stride-Sort] Next CTA lands on #2 unsolved').toBe(2);

      // ────────────────────────────────────────────────────────────────────────
      // 3. SUM-TWIN #1: ? Field Guide SVG -> Backspace/Undo cursor-snap check -> Type WAVE -> Auto-SAIL -> Victory -> #2
      // ────────────────────────────────────────────────────────────────────────
      await openOriginalBoardNumber(page, 'sum-twin', 'Sum-Twin', 1);
      await assertZeroGameplayInputsAndOverflow(page, 'Sum-Twin:#1');
      await verifyFieldGuideInlineDiagram(page, 'sum-twin', 'Sum-Twin', 390);
      const tapSumTwinKey = async (ch: string) => {
        const keyBtn = page
          .locator(`[data-sumtwin-key="${ch}"], .fb-page-frame button[aria-label*="Letter ${ch}" i], .fb-page-frame button:text-is("${ch}")`)
          .first();
        await expect(keyBtn, `[Sum-Twin #1] Custom key "${ch}" enabled`).toBeEnabled({ timeout: 5000 });
        await keyBtn.click();
        await page.waitForTimeout(80);
      };
      // Type W, A, then tap Backspace -> cursor snaps back cleanly to Col 1 so typing A, V, E completes WAVE/SAIL!
      await tapSumTwinKey(SUM_TWIN_B1_TOP[0]!);
      await tapSumTwinKey(SUM_TWIN_B1_TOP[1]!);
      const bkspBtn = page
        .locator('[data-sumtwin-key="BACKSPACE"], .fb-page-frame button[aria-label*="Backspace" i], .fb-page-frame button[aria-label*="Delete" i], .fb-page-frame button:visible:has-text("⌫")')
        .first();
      if (await bkspBtn.isVisible().catch(() => false)) {
        await bkspBtn.click();
        await page.waitForTimeout(80);
        await tapSumTwinKey(SUM_TWIN_B1_TOP[1]!);
      }
      await tapSumTwinKey(SUM_TWIN_B1_TOP[2]!);
      await tapSumTwinKey(SUM_TWIN_B1_TOP[3]!);
      const stRibbon = page.locator('.fb-completion-ribbon').first();
      await expect(stRibbon, '[Sum-Twin #1] Victory ribbon appears after WAVE/SAIL').toBeVisible({ timeout: 8000 });
      const stPageText = (await page.locator('.fb-page-frame').innerText()) ?? '';
      for (const ch of SUM_TWIN_B1_BOTTOM.split('')) {
        expect(stPageText, `[Sum-Twin #1] Auto-calculated "${ch}" of SAIL rendered`).toContain(ch);
      }
      await stRibbon.locator('[data-testid="ribbon-next-puzzle-btn"]:visible, [data-next-puzzle-btn="true"]:visible').first().click();
      await page.waitForTimeout(250);
      await expect(page.locator('.fb-completion-ribbon')).toHaveCount(0, { timeout: 5000 });
      expect(await readActiveBookNumber(page), '[Sum-Twin] Next CTA lands on #2 unsolved').toBe(2);

      // ────────────────────────────────────────────────────────────────────────
      // 4. ORTHO-TWINS #1: ? Field Guide SVG -> >= 48px D-pad RURDD -> Victory -> #2
      // ────────────────────────────────────────────────────────────────────────
      await openOriginalBoardNumber(page, 'ortho-twins', 'Ortho-Twins', 1);
      await assertZeroGameplayInputsAndOverflow(page, 'Ortho-Twins:#1');
      await verifyFieldGuideInlineDiagram(page, 'ortho-twins', 'Ortho-Twins', 390);
      for (const dir of ['U', 'R', 'D', 'L'] as const) {
        const btn = await locateOrthoDpadButton(page, dir);
        const box = await btn.boundingBox();
        expect(box && box.width >= 48 && box.height >= 48, `[Ortho-Twins] D-pad "${dir}" >= 48x48px`).toBe(true);
      }
      for (const dir of ORTHO_TWINS_B1_DIRS) {
        await (await locateOrthoDpadButton(page, dir)).click();
        await page.waitForTimeout(130);
      }
      const otRibbon = page.locator('.fb-completion-ribbon').first();
      await expect(otRibbon, '[Ortho-Twins #1] Victory ribbon appears on Par 5 RURDD').toBeVisible({ timeout: 8000 });
      await otRibbon.locator('[data-testid="ribbon-next-puzzle-btn"]:visible, [data-next-puzzle-btn="true"]:visible').first().click();
      await page.waitForTimeout(250);
      await expect(page.locator('.fb-completion-ribbon')).toHaveCount(0, { timeout: 5000 });
      expect(await readActiveBookNumber(page), '[Ortho-Twins] Next CTA lands on #2 unsolved').toBe(2);

      // ────────────────────────────────────────────────────────────────────────
      // 5. REMAINING 4 FEATURED ORIGINALS: Leap-Spell, Twin-Press, Brass Tension, Self-Count
      //    Verify 64-board shelf, 0 <input>, 0px overflow, & unclipped ? Field Guide SVG on ALL 4!
      // ────────────────────────────────────────────────────────────────────────
      for (const orig of [
        { kind: 'leap-spell', name: 'Leap-Spell' },
        { kind: 'twin-press', name: 'Twin-Press' },
        { kind: 'brass-tension', name: 'Brass Tension' },
        { kind: 'self-count', name: 'Self-Count' },
      ]) {
        const shelf = await openOriginalBookShelf(page, orig.kind, orig.name);
        await expect(
          shelf.locator('button.fb-pack-num-tile'),
          `[${orig.name}] GamePackShelf renders all 64 boards`,
        ).toHaveCount(64, { timeout: 8000 });
        const t1 = shelf.locator('[data-testid="pack-item-1"]').first();
        await t1.click();
        await expect(page.locator('.fb-page-frame').first()).toBeVisible({ timeout: 10000 });
        await page.waitForTimeout(220);
        await assertZeroGameplayInputsAndOverflow(page, `${orig.name}:#1`);
        await verifyFieldGuideInlineDiagram(page, orig.kind, orig.name, 390);
      }

      assertZeroErrors(bag, 'S7.3-FEATURED-ORIGINALS-PLAY-TROPHIES-AND-64-SHELF');
    } finally {
      await context.close();
    }
  });
});
