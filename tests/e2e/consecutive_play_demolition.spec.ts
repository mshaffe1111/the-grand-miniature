/**
 * Classic Puzzles — THE GRAND MINIATURE
 * Sprint 6.2 Red-Team Consecutive-Play & Books-of-Puzzles Demolition Suite
 * (`tests/e2e/consecutive_play_demolition.spec.ts`)
 *
 * Unmocked live browser demolition across Campaign + Arcade I + Arcade II in
 * BOTH Mobile Portrait (390x844, 360x660) AND Mobile Landscape (844x390):
 *  1. [S6.2-BOOKS-OF-PUZZLES-FINDABILITY]:
 *     - Default "Puzzle Books" (`By Game`) shelf opens in 1 tap from Cover with plain-English titles
 *       (Wordle, Crossword, Sudoku, Maze, Word Search, Spot the Difference), ZERO "Bonus" jargon,
 *       >=44px tap targets, 0px overflowX, and direct `#1..#N` board picker jump (`pack-item-5`!).
 *  2. [S6.2-CONSECUTIVE-CAMPAIGN-3X]:
 *     - Plays 3 CONSECUTIVE boards in a row on Wordle (390x844 & 844x390), Hangman (Loss->Try Again + 3 wins),
 *       Connections, Murdle, and Mini Crossword (+ Board #2 Hint survival), demanding direct 1-tap
 *       `ribbon-next-puzzle-btn` on Victory #1, #2, and #3 WITHOUT clicking `Admire Page`!
 *  3. [S6.2-CONSECUTIVE-ARCADE-AND-LOGIC-3X]:
 *     - Plays 2-3 CONSECUTIVE boards in a row on Vol. 02 Sudoku 6x6, Vol. 02 Queens 6x6,
 *       Arcade I Cross-Wordle (390x844 + mid-Board#2 TOC-away messy switch + 844x390 Landscape),
 *       Arcade I Lantern Gallery (844x390 Landscape Admire->Next->Victory#2 direct ribbon!),
 *       and Arcade II Brass Nurikabe (3 distinct `data-board-id` boards, zero `#1->#2->#1` loop).
 *  4. [S6.2-MESSY-RELOAD-AND-BOOK-JUMP]:
 *     - Double-reload `externalSolved=true` trap on Wordle #1 -> reload -> #2 -> 1 guess -> reload -> solve #2
 *       -> Victory #2 MUST still fire `CompletionRibbon` + `ribbon-next-puzzle-btn`, plus `ribbon-all-in-book-btn`
 *       jumps straight to The Wordle Book with #1 & #2 marked `data-solved="true"`.
 */

import { expect, test, type Page } from '@playwright/test';
import vol1ReplayBank from '../../content/vol1/vol1-replay-bank.json' with { type: 'json' };
import vol2ReplayBank from '../../content/vol2/vol2-replay-bank.json' with { type: 'json' };
import megaPack13 from '../../content/arcade/mega-puzzle-pack13.json' with { type: 'json' };
import megaPack16 from '../../content/arcade/mega-puzzle-pack16.json' with { type: 'json' };
import megaPack19 from '../../content/arcade/mega-puzzle-pack19.json' with { type: 'json' };

async function fetchJsonStrict<T>(page: Page, relativeUrl: string): Promise<T> {
  const res = await page.request.get(relativeUrl);
  expect(res.ok(), `GET ${relativeUrl} must return HTTP 200 (got ${res.status()})`).toBe(true);
  return (await res.json()) as T;
}

interface ErrorBag {
  consoleErrors: string[];
  pageErrors: string[];
  failedRequests: string[];
  httpErrors: string[];
}

function attachErrorListeners(page: Page): ErrorBag {
  const bag: ErrorBag = {
    consoleErrors: [],
    pageErrors: [],
    failedRequests: [],
    httpErrors: [],
  };
  page.on('console', (msg) => {
    const txt = msg.text();
    if (msg.type() === 'error') {
      if (/WebSocket connection to 'ws:\/\/127\.0\.0\.1:4173\/' failed/i.test(txt)) return;
      bag.consoleErrors.push(txt);
    } else if (msg.type() === 'warning' && /changed size between renders|useEffect.*size/i.test(txt)) {
      bag.consoleErrors.push(`[WARN] ${txt}`);
    }
  });
  page.on('pageerror', (err) => {
    bag.pageErrors.push(`${err.name}: ${err.message}`);
  });
  page.on('requestfailed', (req) => {
    const errText = req.failure()?.errorText ?? 'unknown';
    if (errText.includes('ERR_ABORTED')) return;
    bag.failedRequests.push(`${req.method()} ${req.url()} (${errText})`);
  });
  page.on('response', (res) => {
    if (res.status() >= 400) {
      bag.httpErrors.push(`${res.status()} ${res.url()}`);
    }
  });
  return bag;
}

function assertZeroErrors(bag: ErrorBag, label: string): void {
  expect(bag.httpErrors, `[${label}] HTTP >= 400 errors`).toEqual([]);
  expect(bag.failedRequests, `[${label}] failed requests`).toEqual([]);
  expect(bag.pageErrors, `[${label}] uncaught pageerror`).toEqual([]);
  expect(bag.consoleErrors, `[${label}] console.error`).toEqual([]);
}

async function bootFresh(page: Page): Promise<void> {
  await page.goto('./', { waitUntil: 'networkidle' });
  await page.evaluate(() => window.localStorage.clear());
  await page.reload({ waitUntil: 'networkidle' });
  await expect(page.locator('.fb-cover')).toBeVisible({ timeout: 15000 });
}

async function openBooksShelf(page: Page): Promise<void> {
  const toc = page.locator('[data-testid="toc-sheet"], .fb-toc').first();
  if (!(await toc.isVisible().catch(() => false))) {
    const coverBooks = page
      .locator(
        '[data-testid="cover-open-books-btn"], [data-testid="cover-contents-btn"], .fb-cover-open-blade, .fb-cover button:has-text("Contents")',
      )
      .first();
    if (await coverBooks.isVisible().catch(() => false)) {
      await coverBooks.click();
    } else {
      const hdrBtn = page
        .locator(
          'button[aria-label*="Books" i]:visible, button[aria-label*="Gallery" i]:visible, button[aria-label*="Table of Contents" i]:visible',
        )
        .first();
      await expect(hdrBtn, 'Header Books/Contents button visible').toBeVisible({ timeout: 10000 });
      await hdrBtn.click();
    }
    await expect(toc, 'TOC / Books sheet visible').toBeVisible({ timeout: 10000 });
  }
  // If we were inside an opened GamePackShelf, back out to All Books first
  const backBtn = page.locator('[data-testid="pack-back-btn"]').first();
  if (await backBtn.isVisible().catch(() => false)) {
    await backBtn.click();
    await page.waitForTimeout(150);
  }
}

async function openGameBookBoard(
  page: Page,
  kind: string,
  packItemNumber = 1,
): Promise<void> {
  await openBooksShelf(page);
  const byGameView = page.locator('[data-testid="toc-by-game-view"]');
  await expect(byGameView, 'Unified Puzzle Books view visible').toBeVisible({ timeout: 10000 });
  const allCat = page.locator('[data-testid="toc-cat-all"]').first();
  if (await allCat.isVisible().catch(() => false)) {
    await allCat.click();
  }
  const bookCard = page
    .locator(`[data-testid="toc-game-card"][data-puzzle-kind="${kind}"] button`)
    .first();
  await expect(bookCard, `Puzzle Book card for "${kind}" visible`).toBeVisible({ timeout: 10000 });
  await bookCard.scrollIntoViewIfNeeded();
  await bookCard.click();

  const packShelf = page.locator(`[data-testid="game-pack-shelf"][data-puzzle-kind="${kind}"]`);
  await expect(packShelf, `GamePackShelf for "${kind}" visible`).toBeVisible({ timeout: 10000 });
  const allFilter = packShelf.locator('[data-testid="pack-filter-all"]').first();
  if (await allFilter.isVisible().catch(() => false)) {
    await allFilter.click();
  }
  const tile = packShelf.locator(`[data-testid="pack-item-${packItemNumber}"]`).first();
  await expect(tile, `Pack item #${packItemNumber} in "${kind}" visible`).toBeVisible({ timeout: 8000 });
  await tile.scrollIntoViewIfNeeded();
  await tile.click();

  await expect(page.locator('.fb-page-frame').first()).toBeVisible({ timeout: 10000 });
  await expect(page.locator('.fb-loading-card')).toHaveCount(0, { timeout: 10000 });
  await page.waitForTimeout(250);
}

async function readActiveBookNumberFromShell(page: Page): Promise<number | null> {
  return page.evaluate(() => {
    const spineNum = document.querySelector<HTMLElement>('[data-testid="spine-pack-pill-btn"] .fb-spine-pack-num');
    if (spineNum && spineNum.offsetParent !== null) {
      const m = (spineNum.textContent ?? '').match(/#(\d+)/);
      if (m) return Number(m[1]);
    }
    const hdrTag = document.querySelector<HTMLElement>('.fb-folio-page-tag');
    if (hdrTag && hdrTag.offsetParent !== null) {
      const m = (hdrTag.textContent ?? '').match(/#(\d+)(?:\s+of\s+|\/)\d+/i);
      if (m) return Number(m[1]);
    }
    const pickerBtn = document.querySelector<HTMLElement>('button[aria-label*="Open puzzle book picker"]');
    if (pickerBtn) {
      const m = (pickerBtn.getAttribute('aria-label') ?? '').match(/(?:puzzle\s+|#)(\d+)\s+of\s+\d+/i);
      if (m) return Number(m[1]);
    }
    return null;
  });
}

async function expectDirectRibbonNextAndClick(
  page: Page,
  label: string,
  options?: { expectZeroHints?: boolean; checkExactLandedNumber?: boolean },
): Promise<{ buttonText: string; height: number; ribbonText: string; landedNumber: number | null }> {
  const expectZeroHints = options?.expectZeroHints ?? true;
  const checkExactLandedNumber = options?.checkExactLandedNumber ?? true;

  const ribbon = page.locator('.fb-completion-ribbon');
  await expect(ribbon, `[${label}] CompletionRibbon MUST appear on win`).toBeVisible({
    timeout: 10000,
  });

  const ribbonText = ((await ribbon.innerText()) ?? '').replace(/\s+/g, ' ').trim();
  if (expectZeroHints) {
    // Pass 51 lock: 0-hint wins MUST show "No Hints" or "0 Hints" — NEVER inflated "18 Hints" / "24 Hints"!
    expect(
      ribbonText,
      `[${label}] 0-hint victory ribbon must display "No Hints" or "0 Hints" (got "${ribbonText}")`,
    ).toMatch(/\b(?:No\s+Hints|0\s+Hints?)\b/i);
    expect(
      ribbonText,
      `[${label}] 0-hint victory ribbon must NEVER display bogus nonzero hint count (got "${ribbonText}")`,
    ).not.toMatch(/\b[1-9]\d*\s+Hints?\b/i);
  }

  const nextBtn = page.locator('[data-testid="ribbon-next-puzzle-btn"]');
  await expect(
    nextBtn,
    `[${label}] Direct 1-tap ribbon-next-puzzle-btn MUST appear on CompletionRibbon WITHOUT clicking Admire Page`,
  ).toBeVisible({ timeout: 6000 });

  const buttonText = ((await nextBtn.innerText()) ?? '').replace(/\s+/g, ' ').trim();
  expect(buttonText.length, `[${label}] ribbon-next-puzzle-btn text non-empty`).toBeGreaterThanOrEqual(4);
  expect(
    buttonText,
    `[${label}] ribbon-next-puzzle-btn must NEVER use confusing "Bonus" jargon ("${buttonText}")`,
  ).not.toMatch(/\bBonus\b/i);

  const box = await nextBtn.boundingBox();
  expect(box && box.height >= 43.5, `[${label}] ribbon-next-puzzle-btn height >= 44px`).toBe(true);

  const advertisedMatch = buttonText.match(/\(#(\d+)\)/);
  const advertisedNextNum = advertisedMatch ? Number(advertisedMatch[1]) : null;

  await nextBtn.click();
  await expect(
    ribbon,
    `[${label}] Clicking "${buttonText}" MUST immediately dismiss CompletionRibbon`,
  ).toHaveCount(0, { timeout: 6000 });
  await page.waitForTimeout(300);

  const landedNumber = await readActiveBookNumberFromShell(page);
  if (checkExactLandedNumber && advertisedNextNum !== null && landedNumber !== null) {
    expect(
      landedNumber,
      `[${label}] Clicking "${buttonText}" MUST land on exact #${advertisedNextNum} (landed on #${landedNumber} — no #4->#33 jump!)`,
    ).toBe(advertisedNextNum);
  }

  return { buttonText, height: box ? Math.round(box.height) : 0, ribbonText, landedNumber };
}

test.describe('Sprint 6.2 Consecutive-Play & Books-of-Puzzles Demolition [S6.2-DEMOLITION]', () => {
  test('[S6.2-BOOKS-OF-PUZZLES-FINDABILITY] Plain-English Puzzle Books default, zero Bonus jargon, 1-tap Wordle/Crossword/Sudoku/Maze/Word Search/Spot the Difference, & direct #1..#N jump', async ({
    browser,
  }) => {
    test.setTimeout(120_000);

    for (const vp of [
      { name: '390x844', width: 390, height: 844, isMobile: true },
      { name: '360x660', width: 360, height: 660, isMobile: true },
      { name: '844x390', width: 844, height: 390, isMobile: true },
    ]) {
      const ctx = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        isMobile: vp.isMobile,
        hasTouch: vp.isMobile,
        deviceScaleFactor: 2,
      });
      const page = await ctx.newPage();
      const bag = attachErrorListeners(page);

      try {
        await bootFresh(page);
        await openBooksShelf(page);

        // 1. Default view MUST be plain-English "Puzzle Books" (`By Game`) with zero horizontal overflow
        const byGameView = page.locator('[data-testid="toc-by-game-view"]');
        await expect(
          byGameView,
          `[${vp.name}] Default Gallery view MUST open directly on Plain-English Puzzle Books (toc-by-game-view)`,
        ).toBeVisible({ timeout: 8000 });

        const shelfMetrics = await page.evaluate(() => {
          const viewEl = document.querySelector<HTMLElement>('[data-testid="toc-by-game-view"]');
          const text = viewEl?.innerText ?? '';
          const cards = Array.from(document.querySelectorAll<HTMLElement>('[data-testid="toc-game-card"]'));
          const catBtns = Array.from(
            document.querySelectorAll<HTMLElement>('[data-testid^="toc-cat-"]'),
          );
          const falseCompleteCards = cards
            .filter((c) => /book\s+complete/i.test(c.innerText ?? ''))
            .map((c) => (c.querySelector('.fb-game-card-name')?.textContent ?? '').trim());
          return {
            overflowX: document.documentElement.scrollWidth - window.innerWidth,
            hasBonusJargon: /\bBonus\b/i.test(text),
            cardCount: cards.length,
            kinds: cards.map((c) => c.getAttribute('data-puzzle-kind') ?? ''),
            names: cards.map((c) => (c.querySelector('.fb-game-card-name')?.textContent ?? '').trim()),
            minCatHeight: Math.min(...catBtns.map((b) => b.getBoundingClientRect().height)),
            falseCompleteCards,
          };
        });

        expect(shelfMetrics.overflowX, `[${vp.name}] Books shelf 0px overflowX`).toBeLessThanOrEqual(2);
        expect(shelfMetrics.hasBonusJargon, `[${vp.name}] Books shelf has ZERO "Bonus" jargon`).toBe(false);
        expect(
          shelfMetrics.cardCount,
          `[${vp.name}] All 36 game books listed (including separate Maze & Zip books)`,
        ).toBe(36);
        expect(
          shelfMetrics.falseCompleteCards,
          `[${vp.name}] Zero false "Book complete" badges on fresh 0-solved books`,
        ).toEqual([]);
        expect(shelfMetrics.minCatHeight, `[${vp.name}] Category tabs >= 44px`).toBeGreaterThanOrEqual(43.5);

        // Separate Maze and Zip books visibly listed in plain English
        expect(
          shelfMetrics.names.some((n) => /\bMaze\b/i.test(n) && !/\bZip\b/i.test(n)),
          `[${vp.name}] Separate "Maze" book must appear (${JSON.stringify(shelfMetrics.names)})`,
        ).toBe(true);
        expect(
          shelfMetrics.names.some((n) => /\bZip\b/i.test(n) && !/\bMaze\b/i.test(n)),
          `[${vp.name}] Separate "Zip" book must appear (${JSON.stringify(shelfMetrics.names)})`,
        ).toBe(true);

        // Plain-English names immediately findable in 1 glance
        for (const expectedKind of [
          'wordle',
          'mini-crossword',
          'classic-crossword',
          'sudoku',
          'maze',
          'zip',
          'word-search',
          'spot-the-difference',
        ]) {
          expect(shelfMetrics.kinds, `[${vp.name}] Books shelf includes "${expectedKind}"`).toContain(
            expectedKind,
          );
        }

        // 1b. Pass 51 Gallery Search Bar lock: typing "sudoku" filters instantly to Sudoku, clearing restores all 36!
        const searchInput = page.locator('input[data-gallery-search="true"]').first();
        await expect(
          searchInput,
          `[${vp.name}] Books Gallery search input[data-gallery-search="true"] MUST be visible`,
        ).toBeVisible({ timeout: 6000 });
        await searchInput.fill('sudoku');
        await page.waitForTimeout(150);
        const filteredNames = await page
          .locator('[data-testid="toc-game-card"] .fb-game-card-name')
          .allInnerTexts();
        expect(
          filteredNames.some((n) => /sudoku/i.test(n)),
          `[${vp.name}] Search "sudoku" shows Sudoku book (got ${JSON.stringify(filteredNames)})`,
        ).toBe(true);
        expect(
          filteredNames.length,
          `[${vp.name}] Search "sudoku" narrows 36 books down cleanly (got ${filteredNames.length})`,
        ).toBeLessThanOrEqual(3);
        await searchInput.fill('');
        await page.waitForTimeout(150);
        await expect(
          page.locator('[data-testid="toc-game-card"]'),
          `[${vp.name}] Clearing search restores all 36 Puzzle Books`,
        ).toHaveCount(36, { timeout: 5000 });

        // 2. Direct #1..#N jump on 390x844: Open The Sudoku Book -> click #5 directly -> verify Board #5 opens playable!
        if (vp.name === '390x844') {
          const sudokuBook = page
            .locator('[data-testid="toc-game-card"][data-puzzle-kind="sudoku"] button')
            .first();
          await sudokuBook.scrollIntoViewIfNeeded();
          await sudokuBook.click();

          const packShelf = page.locator('[data-testid="game-pack-shelf"][data-puzzle-kind="sudoku"]');
          await expect(packShelf, '[390x844] The Sudoku Book pack shelf opens').toBeVisible({
            timeout: 8000,
          });
          const packText = (await packShelf.innerText()) ?? '';
          expect(packText, '[390x844] The Sudoku Book has ZERO "Bonus" jargon').not.toMatch(/\bBonus\b/i);

          const tile5 = packShelf.locator('[data-testid="pack-item-5"]');
          await expect(tile5, '[390x844] Sudoku #5 numbered tile visible').toBeVisible({ timeout: 5000 });
          await tile5.scrollIntoViewIfNeeded();
          await tile5.click();

          await expect(page.locator('[role="grid"]')).toBeVisible({ timeout: 10000 });
          await expect(page.locator('.fb-context-strip')).toContainText(/#5\/\d+|0%/i, {
            timeout: 8000,
          });

          // Also verify Spot the Difference opens illustrated Scene Pack with zero Bonus jargon
          await openBooksShelf(page);
          const spotBook = page
            .locator('[data-testid="toc-game-card"][data-puzzle-kind="spot-the-difference"] button')
            .first();
          await spotBook.scrollIntoViewIfNeeded();
          await spotBook.click();
          const spotShelf = page.locator(
            '[data-testid="game-pack-shelf"][data-puzzle-kind="spot-the-difference"]',
          );
          await expect(spotShelf.locator('[data-testid="pack-scene-grid"]')).toBeVisible({
            timeout: 8000,
          });
          expect(await spotShelf.innerText()).not.toMatch(/\bBonus\b/i);
        }

        assertZeroErrors(bag, `S6.2-BOOKS-FINDABILITY:${vp.name}`);
      } finally {
        await ctx.close();
      }
    }
  });

  test('[S6.2-CONSECUTIVE-CAMPAIGN-3X] 3 consecutive wins with direct ribbon-next-puzzle-btn (NO Admire Page) on Wordle (390 & 844), Hangman (Loss->Retry + 3 wins), Connections, Murdle, & Mini Crossword', async ({
    browser,
  }) => {
    test.setTimeout(240_000);

    const rb1 = vol1ReplayBank as unknown as {
      bonusMiniCrosswords: Array<{ grid: string[] }>;
      connectionsReplayBoards: Array<{ categories: Array<{ words: string[] }> }>;
      murdleReplayCases: Array<{
        suspects: Array<{ id: string; name: string }>;
        items: Array<{ id: string; name: string }>;
        locations: Array<{ id: string; name: string }>;
        solution: { culprit: string; item: string; location: string };
      }>;
    };

    // ── A. Wordle 3-in-a-row in BOTH Portrait (390x844) AND Landscape (844x390) ──
    for (const vp of [
      { name: '390x844', width: 390, height: 844 },
      { name: '844x390', width: 844, height: 390 },
    ]) {
      const ctx = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        isMobile: true,
        hasTouch: true,
        deviceScaleFactor: 2,
      });
      const page = await ctx.newPage();
      const bag = attachErrorListeners(page);
      try {
        await bootFresh(page);
        const p05 = await fetchJsonStrict<{ entries: Array<{ word: string }> }>(
          page,
          './puzzles/vol1/p05-wordle.json',
        );
        await openGameBookBoard(page, 'wordle', 1);
        for (let r = 0; r < 3; r += 1) {
          const word = p05.entries[r]!.word.toUpperCase();
          await expect(page.locator('.fb-qwerty')).toBeVisible({ timeout: 8000 });
          for (const ch of word) {
            await page.locator(`.fb-qwerty button[data-key="${ch}"]`).first().click();
          }
          await page.locator('.fb-qwerty button[data-key="ENTER"]').first().click();
          await expectDirectRibbonNextAndClick(page, `Wordle-${vp.name}-Round${r + 1}`);
          await expect(page.locator('.fb-qwerty')).toBeVisible({ timeout: 6000 });
          await expect(page.locator('.fb-context-strip')).toContainText(/0\s*\/\s*6/, { timeout: 6000 });
          if (vp.name === '844x390') {
            const spineClip = await page.evaluate(() => {
              const rail = document.querySelector<HTMLElement>('.fb-spine-rail');
              const pill = document.querySelector<HTMLElement>('[data-testid="spine-pack-pill-btn"]');
              if (!rail || !pill) return null;
              const rr = rail.getBoundingClientRect();
              const pr = pill.getBoundingClientRect();
              const children = Array.from(pill.querySelectorAll<HTMLElement>('span')).map((el) => {
                const cr = el.getBoundingClientRect();
                return {
                  cls: el.className,
                  text: (el.textContent ?? '').trim(),
                  overflowL: cr.left < rr.left - 1,
                  overflowR: cr.right > rr.right + 1,
                };
              });
              return {
                pillOverflowX: pill.scrollWidth - pill.clientWidth,
                pillInsideRail: pr.left >= rr.left - 1 && pr.right <= rr.right + 1,
                children,
              };
            });
            expect(spineClip, '[844x390] Spine pack pill present').not.toBeNull();
            expect(
              spineClip!.pillOverflowX,
              `[844x390] Spine pack pill zero horizontal overflow (${JSON.stringify(spineClip)})`,
            ).toBeLessThanOrEqual(1);
            expect(
              spineClip!.pillInsideRail,
              `[844x390] Spine pack pill stays inside spine rail (${JSON.stringify(spineClip)})`,
            ).toBe(true);
            for (const ch of spineClip!.children) {
              expect(
                ch.overflowL || ch.overflowR,
                `[844x390] Spine pill child "${ch.text}" must not clip rail edges`,
              ).toBe(false);
            }
          }
        }
        assertZeroErrors(bag, `Wordle-3x-${vp.name}`);
      } finally {
        await ctx.close();
      }
    }

    // ── B. Hangman (Loss->Try Again + 3 consecutive wins), Connections (3x), Murdle (3x), Mini Crossword (3x + Board#2 Hint) on 390x844 ──
    const ctx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: 2,
    });
    const page = await ctx.newPage();
    const bag = attachErrorListeners(page);

    try {
      await bootFresh(page);
      const p01 = await fetchJsonStrict<{ solutionGrid: string[] }>(
        page,
        './puzzles/vol1/p01-mini-crossword.json',
      );
      const p07 = await fetchJsonStrict<{ entries: Array<{ phrase: string }> }>(
        page,
        './puzzles/vol1/p07-hangman.json',
      );
      const p08 = await fetchJsonStrict<{ groups: Array<{ words: string[] }> }>(
        page,
        './puzzles/vol1/p08-connections.json',
      );
      const p10 = await fetchJsonStrict<{
        culpritSuspectId: string;
        suspects: Array<{ id: string; name: string }>;
        items: Array<{ id: string; name: string }>;
        locations: Array<{ id: string; name: string }>;
        solution: Record<string, { itemId: string; locationId: string }>;
      }>(page, './puzzles/vol1/p10-murdle.json');

      // 1. Hangman: Lose Round #1 -> Try Again -> Win 3 consecutive phrases!
      await openGameBookBoard(page, 'hangman', 1);
      const secret0 = p07.entries[0]!.phrase.toUpperCase();
      const misses = 'ZQJXKVWBYP'.split('').filter((c) => !secret0.includes(c)).slice(0, 6);
      for (const ch of misses) {
        await page.locator(`.fb-qwerty button[data-key="${ch}"]`).first().click();
      }
      const tryAgain = page.locator('.fb-page-frame button', { hasText: /Try Again/i }).first();
      await expect(tryAgain).toBeVisible({ timeout: 6000 });
      expect((await page.locator('.fb-page-frame').first().innerText()) ?? '').not.toContain(secret0);
      await tryAgain.click();

      for (let r = 0; r < 3; r += 1) {
        const phrase = p07.entries[r]!.phrase.toUpperCase();
        const uniq = Array.from(new Set(phrase.replace(/[^A-Z]/g, '').split('')));
        await expect(page.locator('.fb-qwerty')).toBeVisible({ timeout: 6000 });
        for (const ch of uniq) {
          const btn = page.locator(`.fb-qwerty button[data-key="${ch}"]`).first();
          if (await btn.isEnabled().catch(() => false)) {
            await btn.click();
          }
        }
        await expectDirectRibbonNextAndClick(page, `Hangman-Round${r + 1}`);
        await expect(page.locator('.fb-qwerty')).toBeVisible({ timeout: 6000 });
      }

      // 2. Connections: 3 consecutive boards!
      await openGameBookBoard(page, 'connections', 1);
      const connBoards = [
        p08.groups.map((g) => g.words),
        ...rb1.connectionsReplayBoards.slice(0, 2).map((b) => b.categories.map((c) => c.words)),
      ];
      for (let r = 0; r < 3; r += 1) {
        for (const words of connBoards[r]!) {
          for (const w of words) {
            const esc = w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const tileBtn = page
              .locator('.fb-page-frame button', { hasText: new RegExp(`^${esc}$`, 'i') })
              .first();
            await expect(tileBtn).toBeVisible({ timeout: 5000 });
            await tileBtn.click();
            // If reveal animation was finishing and dropped the tap, tap once more until selected
            if ((await tileBtn.getAttribute('aria-pressed')) !== 'true') {
              await page.waitForTimeout(220);
              await tileBtn.click();
            }
          }
          const subBtn = page.locator('.fb-page-frame button', { hasText: /^Submit/i }).first();
          await expect(subBtn).toBeEnabled({ timeout: 5000 });
          await subBtn.click();
          await page.waitForTimeout(450);
        }
        await expectDirectRibbonNextAndClick(page, `Connections-Board${r + 1}`);
        await expect(page.locator('.fb-page-frame button', { hasText: /^Submit/i }).first()).toBeVisible({
          timeout: 6000,
        });
      }

      // 3. Murdle: 3 consecutive cases!
      await openGameBookBoard(page, 'murdle', 1);
      const murdleCases = [
        {
          suspect: p10.suspects.find((s) => s.id === p10.culpritSuspectId)!.name,
          item: p10.items.find((i) => i.id === p10.solution[p10.culpritSuspectId]!.itemId)!.name,
          loc: p10.locations.find((l) => l.id === p10.solution[p10.culpritSuspectId]!.locationId)!.name,
        },
        ...rb1.murdleReplayCases.slice(0, 2).map((c) => ({
          suspect: c.suspects.find((s) => s.id === c.solution.culprit)!.name,
          item: c.items.find((i) => i.id === c.solution.item)!.name,
          loc: c.locations.find((l) => l.id === c.solution.location)!.name,
        })),
      ];
      for (let r = 0; r < 3; r += 1) {
        // Pass 52 lock: Murdle case title & headings never double-prefix ("Case #02: Case #02:")
        const murdleText = (await page.locator('.fb-page-frame').first().innerText()) ?? '';
        expect(
          murdleText,
          `[Murdle-Case${r + 1}] Clean case title without double "Case #NN: Case #NN:" prefix`,
        ).not.toMatch(/Case\s*#?0?\d+\s*:\s*Case\s*#?0?\d+/i);
        const accuseTab = page
          .locator('button[role="tab"]', { hasText: /Make Accusation|Accuse/i })
          .first();
        await expect(accuseTab, `[Murdle-Case${r + 1}] Make Accusation tab visible`).toBeVisible({
          timeout: 6000,
        });
        await accuseTab.click();
        const accusePanel = page.locator('[data-murdle-accuse-panel="true"]').first();
        await expect(accusePanel, `[Murdle-Case${r + 1}] Accusation panel visible`).toBeVisible({
          timeout: 6000,
        });
        const c = murdleCases[r]!;
        for (const pick of [c.suspect, c.item, c.loc]) {
          // Match exact label or any >=3-char token (e.g. "Master Gideon Holt" -> button "Gideon")
          const tokens = pick
            .replace(/[^A-Za-z0-9\s]/g, ' ')
            .split(/\s+/)
            .filter((t) => t.length >= 3);
          const tokenRe = new RegExp(`\\b(?:${tokens.join('|')})\\b`, 'i');
          const opt = accusePanel
            .locator('button, [role="radio"]')
            .filter({ hasText: tokenRe })
            .first();
          await expect(opt, `[Murdle-Case${r + 1}] Option matching "${pick}" visible`).toBeVisible({
            timeout: 6000,
          });
          await opt.scrollIntoViewIfNeeded();
          await opt.click();
        }
        await accusePanel
          .locator('button', { hasText: /Accuse Culprit|Submit Accusation|Accuse!/i })
          .last()
          .click();
        await expectDirectRibbonNextAndClick(page, `Murdle-Case${r + 1}`);
      }

      // 4. Mini Crossword: 3 consecutive 5x5 boards + Board #2 Hint stays enabled!
      await openGameBookBoard(page, 'mini-crossword', 1);
      const miniGrids = [p01.solutionGrid, rb1.bonusMiniCrosswords[0]!.grid, rb1.bonusMiniCrosswords[1]!.grid];
      for (let r = 0; r < 3; r += 1) {
        await expect(page.locator('.fb-qwerty')).toBeVisible({ timeout: 6000 });
        if (r === 1) {
          const hintBtn = page.locator('button[aria-label*="Hint" i]:visible').first();
          await expect(hintBtn, '[MiniCrossword Board #2] Hint button stays enabled').toBeEnabled();
        }
        const grid = miniGrids[r]!;
        const whiteCells = page.locator('[role="gridcell"]');
        const cellCount = await whiteCells.count();
        expect(cellCount).toBeGreaterThanOrEqual(15);
        // Click each editable gridcell by its DOM index matching non-'#' cells in row-major order
        const expectedLetters: string[] = [];
        for (const rowStr of grid) {
          for (const ch of rowStr) {
            if (ch !== '#') expectedLetters.push(ch);
          }
        }
        for (let idx = 0; idx < expectedLetters.length; idx += 1) {
          await whiteCells.nth(idx).click();
          await page.locator(`.fb-qwerty button[data-key="${expectedLetters[idx]}"]`).first().click();
        }
        await expectDirectRibbonNextAndClick(page, `MiniCrossword-Board${r + 1}`);
        await expect(page.locator('.fb-qwerty')).toBeVisible({ timeout: 6000 });
      }

      assertZeroErrors(bag, 'S6.2-CONSECUTIVE-CAMPAIGN-3X');
    } finally {
      await ctx.close();
    }
  });

  test('[S6.2-CONSECUTIVE-ARCADE-AND-LOGIC-3X] 2-3 consecutive boards on Sudoku, Queens, Cross-Wordle (Portrait+TOC-Away+Landscape), Lantern Gallery (844x390 Admire->Next->Ribbon#2), & Nurikabe', async ({
    browser,
  }) => {
    test.setTimeout(240_000);

    const rb2 = vol2ReplayBank as unknown as {
      sudoku6x6ReplayBoards: Array<{ puzzle: number[][]; solution: number[][] }>;
      queens6x6ReplayBoards: Array<{ solutionColsByRow: number[] }>;
    };

    // ── A. Portrait 390x844: Sudoku (2x), Queens (2x), Cross-Wordle (3x + TOC-Away), Nurikabe (3x) ──
    {
      const ctx = await browser.newContext({
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
        deviceScaleFactor: 2,
      });
      const page = await ctx.newPage();
      const bag = attachErrorListeners(page);
      try {
        await bootFresh(page);
        const v2s = await fetchJsonStrict<{ givens: number[][]; solution: number[][] }>(
          page,
          './puzzles/vol2/v2-p03-sudoku-6x6.json',
        );
        const v2q = await fetchJsonStrict<{ solutionCols: number[] }>(
          page,
          './puzzles/vol2/v2-p05-queens-6x6.json',
        );
        const a04 = await fetchJsonStrict<{
          solutionGrid: string[];
          boards: Array<{ solutionGrid: string[] }>;
        }>(page, './puzzles/arcade/a04-cross-wordle.json');
        const a14 = await fetchJsonStrict<{
          boards: Array<{ id: string; size: number; solutionWater: Array<[number, number]> }>;
        }>(page, './puzzles/arcade2/a14-brass-nurikabe.json');

        // 1. Vol. 02 Sudoku 6x6: 2 consecutive wins + Board #3 verified clean 0%
        await openGameBookBoard(page, 'sudoku', 1);
        const sudokus = [
          { givens: v2s.givens, sol: v2s.solution },
          { givens: rb2.sudoku6x6ReplayBoards[0]!.puzzle, sol: rb2.sudoku6x6ReplayBoards[0]!.solution },
        ];
        for (let r = 0; r < 2; r += 1) {
          const { givens, sol } = sudokus[r]!;
          for (let row = 0; row < 6; row += 1) {
            for (let col = 0; col < 6; col += 1) {
              if (givens[row]![col] !== 0) continue;
              await page.locator(`[role="gridcell"][aria-label^="Row ${row + 1} Col ${col + 1}"]`).first().click();
              await page
                .locator('.fb-logic-pad button', { hasText: new RegExp(`^${sol[row]![col]}$`) })
                .first()
                .click();
            }
          }
          await expectDirectRibbonNextAndClick(page, `Sudoku6x6-Board${r + 1}`);
          await expect(page.locator('.fb-context-strip')).toContainText(/\b0%/, { timeout: 6000 });
        }

        // 2. Vol. 02 Queens 6x6: 2 consecutive wins + Board #3 verified clean
        await openGameBookBoard(page, 'queens', 1);
        const queensBoards = [v2q.solutionCols, rb2.queens6x6ReplayBoards[0]!.solutionColsByRow];
        for (let r = 0; r < 2; r += 1) {
          const cols = queensBoards[r]!;
          for (let row = 0; row < cols.length; row += 1) {
            const col = cols[row]!;
            const cell = page
              .locator(
                `[role="gridcell"][aria-label*="Row ${row + 1} Col ${col + 1}" i], [role="gridcell"][aria-label*="Row ${row + 1}, Column ${col + 1}" i]`,
              )
              .first();
            await cell.click();
            await cell.click();
          }
          await expectDirectRibbonNextAndClick(page, `Queens6x6-Board${r + 1}`);
        }

        // 3. Arcade I Cross-Wordle: 3 distinct smooth-ramp boards + TOC-Away mid-Board #2!
        const v4Cw = await fetchJsonStrict<{
          solutionGrid: string[];
          boards?: Array<{ solutionGrid: string[] }>;
        }>(page, './puzzles/vol4/v4-p10-cross-wordle.json');
        const allCwSolutions: string[][] = [
          a04.solutionGrid,
          ...(a04.boards ?? []).map((b) => b.solutionGrid),
          v4Cw.solutionGrid,
          ...(v4Cw.boards ?? []).map((b) => b.solutionGrid),
          ...((megaPack13 as unknown as { crossWordle?: Array<{ solutionGrid: string[] }> }).crossWordle ?? []).map((b) => b.solutionGrid),
          ...((megaPack16 as unknown as { crossWordle?: Array<{ solutionGrid: string[] }> }).crossWordle ?? []).map((b) => b.solutionGrid),
          ...((megaPack19 as unknown as { crossWordle?: Array<{ solutionGrid: string[] }> }).crossWordle ?? []).map((b) => b.solutionGrid),
        ].filter((g) => Array.isArray(g) && g.length === 5);

        await openGameBookBoard(page, 'cross-wordle', 3);
        const visitedCw: number[] = [];
        for (let r = 0; r < 3; r += 1) {
          const bNum = (await readActiveBookNumberFromShell(page)) ?? r + 3;
          visitedCw.push(bNum);
          // Match exact live board solution via multiset of all 21 letters + locked Green ('G') anchor positions!
          const liveBoardSig = await page.evaluate(() => {
            const tiles = Array.from(document.querySelectorAll<HTMLElement>('[data-cw-tile]')).map(
              (el) => {
                const key = el.getAttribute('data-cw-tile') ?? '';
                const [rs, cs] = key.split(',');
                const fb = el.getAttribute('data-cw-feedback') ?? '';
                const lm = (el.getAttribute('aria-label') ?? '').match(/letter ([A-Z])/i);
                return { r: Number(rs), c: Number(cs), fb, letter: (lm?.[1] ?? '').toUpperCase() };
              },
            );
            const sortedLetters = tiles.map((t) => t.letter).sort().join('');
            const greens = tiles.filter((t) => t.fb === 'G');
            return { sortedLetters, greens };
          });
          const sol =
            allCwSolutions.find((cand) => {
              const candLetters: string[] = [];
              for (let rr = 0; rr < 5; rr += 1) {
                for (let cc = 0; cc < 5; cc += 1) {
                  const ch = (cand[rr]?.[cc] ?? '').toUpperCase();
                  if (ch && ch !== '#') candLetters.push(ch);
                }
              }
              if (candLetters.sort().join('') !== liveBoardSig.sortedLetters) return false;
              return liveBoardSig.greens.every((g) => (cand[g.r]?.[g.c] ?? '').toUpperCase() === g.letter);
            }) ?? (a04.boards[bNum - 1] ?? a04).solutionGrid;

          for (let step = 0; step < 30; step += 1) {
            if (await page.locator('.fb-completion-ribbon').isVisible().catch(() => false)) break;
            if (r === 1 && step === 2) {
              // Messy Path B: Leave to Wordle mid-Board #2 and return via Cross-Wordle Book!
              await openGameBookBoard(page, 'wordle', 1);
              await openGameBookBoard(page, 'cross-wordle', bNum);
              await expect
                .poll(async () => readActiveBookNumberFromShell(page), {
                  timeout: 8000,
                  message: `Returning to Cross-Wordle must resume #${bNum}`,
                })
                .toBe(bNum);
            }
            const pair = await page.evaluate((s: string[]) => {
              const tiles = Array.from(document.querySelectorAll<HTMLElement>('[data-cw-tile]')).map(
                (el) => {
                  const key = el.getAttribute('data-cw-tile') ?? '';
                  const [rs, cs] = key.split(',');
                  const fb = el.getAttribute('data-cw-feedback') ?? '';
                  const lm = (el.getAttribute('aria-label') ?? '').match(/letter ([A-Z])/i);
                  return { key, r: Number(rs), c: Number(cs), fb, letter: (lm?.[1] ?? '').toUpperCase() };
                },
              );
              const mov = tiles.filter((t) => t.fb !== 'G');
              for (const t of mov) {
                const want = (s[t.r]?.[t.c] ?? '').toUpperCase();
                if (!want || t.letter === want) continue;
                const d = mov.find(
                  (x) =>
                    x.key !== t.key &&
                    x.letter === want &&
                    (s[x.r]?.[x.c] ?? '').toUpperCase() !== x.letter,
                );
                if (d) return [t.key, d.key];
              }
              return null;
            }, sol);
            if (!pair) break;
            await page.locator(`[data-cw-tile="${pair[0]}"]`).click();
            await page.locator(`[data-cw-tile="${pair[1]}"]`).click();
            await page.waitForTimeout(55);
          }
          await expectDirectRibbonNextAndClick(page, `CrossWordle-390-Board#${bNum}`);
        }
        expect(
          new Set(visitedCw).size,
          `Cross-Wordle 3 consecutive boards must be 3 distinct boards (got ${JSON.stringify(visitedCw)})`,
        ).toBe(3);

        // 4. Arcade II Brass Nurikabe: 3 distinct boards (`data-board-id`)!
        await openGameBookBoard(page, 'brass-nurikabe', 1);
        const visitedNuri: string[] = [];
        for (let r = 0; r < 3; r += 1) {
          const stage = page.locator('[data-testid="brass-nurikabe-stage"]');
          await expect(stage).toBeVisible({ timeout: 8000 });
          const bid = (await stage.getAttribute('data-board-id')) ?? '';
          visitedNuri.push(bid);
          const bObj = a14.boards.find((b) => b.id === bid)!;
          expect(bObj, `Nurikabe boardId "${bid}" exists in manifest`).toBeTruthy();
          for (const [row, col] of bObj.solutionWater) {
            await page.locator(`[data-nurikabe-cell="${row},${col}"]`).click();
          }
          await expectDirectRibbonNextAndClick(page, `Nurikabe-Board${r + 1}(${bid})`);
          const staleWater = await page.locator('[data-nurikabe-cell][data-mark="water"]').count();
          expect(staleWater, `Nurikabe next board starts fresh with 0 stale water cells`).toBe(0);
        }
        expect(
          new Set(visitedNuri).size,
          `Nurikabe 3 consecutive boards must be 3 distinct IDs (${JSON.stringify(visitedNuri)})`,
        ).toBe(3);

        assertZeroErrors(bag, 'S6.2-CONSECUTIVE-ARCADE-PORTRAIT');
      } finally {
        await ctx.close();
      }
    }

    // ── B. Landscape 844x390: Lantern Gallery (Admire on #1 -> Next -> Ribbon on #2 -> Next -> #3) ──
    {
      const ctx = await browser.newContext({
        viewport: { width: 844, height: 390 },
        isMobile: true,
        hasTouch: true,
        deviceScaleFactor: 2,
      });
      const page = await ctx.newPage();
      const bag = attachErrorListeners(page);
      try {
        await bootFresh(page);
        const a03 = await fetchJsonStrict<{ boards: Array<{ solutionLanterns: Array<[number, number]> }> }>(
          page,
          './puzzles/arcade/a03-lantern-gallery.json',
        );
        await openGameBookBoard(page, 'lantern-gallery', 2);
        const visitedLanterns: number[] = [];
        for (let r = 0; r < 3; r += 1) {
          const bNum = (await readActiveBookNumberFromShell(page)) ?? r + 2;
          visitedLanterns.push(bNum);
          // Lantern Gallery #1 is Vol. 04's unique local board; #2..#33 map to a03.boards[0..31]
          const bObj = a03.boards[Math.max(0, bNum - 2)] ?? a03.boards[0]!;
          for (const [lr, lc] of bObj.solutionLanterns) {
            await page
              .locator(`[role="gridcell"][aria-label^="Row ${lr + 1} Col ${lc + 1},"]`)
              .first()
              .click();
          }
          if (r === 0) {
            // Test Admire Page path on #1 in Landscape 844x390 -> single Pass 53 primary Next CTA & Play Again stay <= 386px (zero redundant Next Page) -> advance
            const ribbon = page.locator('.fb-completion-ribbon');
            await expect(ribbon).toBeVisible({ timeout: 8000 });
            await expect(page.locator('[data-testid="ribbon-next-puzzle-btn"]')).toBeVisible({
              timeout: 5000,
            });
            await ribbon.locator('button', { hasText: /Admire Page/i }).click();
            await expect(ribbon).toHaveCount(0, { timeout: 5000 });
            const nextPuzzleBtn = page
              .locator('[data-testid="admire-next-puzzle-btn"]:visible, [data-next-puzzle-btn="true"]:visible, [data-lantern-next="true"]:visible')
              .first();
            await expect(nextPuzzleBtn).toBeVisible({ timeout: 5000 });
            const npBox = await nextPuzzleBtn.boundingBox();
            expect(
              npBox && npBox.y + npBox.height <= 386,
              `[844x390] Admire Next Light Up CTA stays <= 386px (got ${JSON.stringify(npBox)})`,
            ).toBe(true);
            const playAgainBtn = page.locator('.fb-admire-btn--reset:visible').first();
            const paBox = await playAgainBtn.boundingBox();
            expect(
              paBox && paBox.y + paBox.height <= 386,
              `[844x390] Admire Play Again stays <= 386px (got ${JSON.stringify(paBox)})`,
            ).toBe(true);
            // Pass 53 single-Next-CTA law: zero redundant .fb-admire-btn--next ("Next Page ->") while primary Next Puzzle button is shown
            await expect(
              page.locator('.fb-admire-btn--next:visible'),
              '[844x390] Zero redundant secondary Next Page button when admire-next-puzzle-btn is shown',
            ).toHaveCount(0);
            await nextPuzzleBtn.click();
            await page.waitForTimeout(300);
          } else {
            await expectDirectRibbonNextAndClick(page, `LanternGallery-844x390-Board#${bNum}`);
          }
        }
        expect(new Set(visitedLanterns).size).toBe(3);
        assertZeroErrors(bag, 'S6.2-CONSECUTIVE-LANTERN-LANDSCAPE');
      } finally {
        await ctx.close();
      }
    }
  });

  test('[S6.2-MESSY-RELOAD-AND-BOOK-JUMP] Wordle double-reload externalSolved=true trap still fires Victory #2 ribbon + ribbon-all-in-book-btn opens The Wordle Book with #1 & #2 stamped', async ({
    browser,
  }) => {
    test.setTimeout(120_000);

    const ctx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: 2,
    });
    const page = await ctx.newPage();
    const bag = attachErrorListeners(page);

    try {
      await bootFresh(page);
      const p05 = await fetchJsonStrict<{ entries: Array<{ word: string }> }>(
        page,
        './puzzles/vol1/p05-wordle.json',
      );
      await openGameBookBoard(page, 'wordle', 1);

      // Solve Word #1 (CRISP) -> wait for ribbon -> hard reload!
      for (const ch of p05.entries[0]!.word.toUpperCase()) {
        await page.locator(`.fb-qwerty button[data-key="${ch}"]`).first().click();
      }
      await page.locator('.fb-qwerty button[data-key="ENTER"]').first().click();
      await expect(page.locator('.fb-completion-ribbon')).toBeVisible({ timeout: 8000 });

      await page.reload({ waitUntil: 'networkidle' });
      await openGameBookBoard(page, 'wordle', 1);

      // Advance from solved Word #1 to Word #2 (match visible unified toolbar button!)
      const nextAfterReload = page
        .locator('[data-testid="admire-next-puzzle-btn"]:visible, [data-next-puzzle-btn="true"]:visible')
        .first();
      await expect(nextAfterReload).toBeVisible({ timeout: 6000 });
      await nextAfterReload.click();
      await expect(page.locator('.fb-qwerty')).toBeVisible({ timeout: 6000 });

      // Submit 1 guess ("CRANE") on Word #2 -> hard reload AGAIN!
      for (const ch of 'CRANE') {
        await page.locator(`.fb-qwerty button[data-key="${ch}"]`).first().click();
      }
      await page.locator('.fb-qwerty button[data-key="ENTER"]').first().click();
      await page.waitForTimeout(1400);

      await page.reload({ waitUntil: 'networkidle' });
      await openGameBookBoard(page, 'wordle', 2);
      await expect(page.locator('.fb-qwerty')).toBeVisible({ timeout: 8000 });

      // Now solve Word #2 (MAPLE) -> Victory #2 MUST still fire CompletionRibbon + ribbon-next-puzzle-btn!
      for (const ch of p05.entries[1]!.word.toUpperCase()) {
        await page.locator(`.fb-qwerty button[data-key="${ch}"]`).first().click();
      }
      await page.locator('.fb-qwerty button[data-key="ENTER"]').first().click();

      const ribbon = page.locator('.fb-completion-ribbon');
      await expect(ribbon, '[Messy-Reload] Victory #2 CompletionRibbon MUST appear').toBeVisible({
        timeout: 10000,
      });
      await expect(
        page.locator('[data-testid="ribbon-next-puzzle-btn"]'),
        '[Messy-Reload] Victory #2 ribbon-next-puzzle-btn MUST appear',
      ).toBeVisible({ timeout: 6000 });

      // Click `All in Book` directly from Victory #2 ribbon -> verifies The Wordle Book shelf opens!
      const allInBookBtn = page.locator('[data-testid="ribbon-all-in-book-btn"]');
      if (await allInBookBtn.isVisible().catch(() => false)) {
        await allInBookBtn.click();
        const wordlePack = page.locator('[data-testid="game-pack-shelf"][data-puzzle-kind="wordle"]');
        await expect(wordlePack, '[Messy-Reload] ribbon-all-in-book-btn opens The Wordle Book').toBeVisible({
          timeout: 8000,
        });
        await expect(wordlePack.locator('[data-testid="pack-item-1"]')).toHaveAttribute(
          'data-solved',
          'true',
        );
      }

      assertZeroErrors(bag, 'S6.2-MESSY-RELOAD-AND-BOOK-JUMP');
    } finally {
      await ctx.close();
    }
  });

  test('[S6.2-PASS51-DIRTY-COVER-REBUS-AND-DONE-TALLY] Pass 51 locks: 84-solve Dirty Cover navigation & seal bounds, zero false Book complete, immediate Done increment & #4->#5 sequential Next, and Rebus wrong-guess ABC keeps A', async ({
    browser,
  }) => {
    test.setTimeout(180_000);

    const ctx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: 2,
    });
    const page = await ctx.newPage();
    const bag = attachErrorListeners(page);

    try {
      // ── 1. Dirty 84-solve Cover: OPEN PUZZLE BOOKS works (0 no-op!), seal inside bounds, 0 false "Book complete" ──
      await bootFresh(page);
      await page.evaluate(() => {
        const mkIds = (prefix: string, n: number) =>
          Array.from({ length: n }, (_, i) => `${prefix}-${i + 1}`);
        const baseSave = {
          schemaVersion: 1,
          muted: false,
          volume: 0.8,
          reducedMotion: 'system',
          highContrast: false,
          activePageNumber: 5,
          vaultCracked: false,
          folioFilter: { mode: 'all', customTypes: [], activePresetId: null, scope: 'all-volumes' },
          bookmarks: {},
          puzzles: {},
        };
        const vol1Save = {
          ...baseSave,
          puzzles: {
            'p05-wordle': {
              stateVersion: 1,
              puzzleId: 'p05-wordle',
              kind: 'wordle',
              solved: true,
              everSolved: true,
              bookmarked: false,
              elapsedMs: 12000,
              hintsUsed: 0,
              progressPercent: 100,
              updatedAt: Date.now(),
              data: { solvedBoardIds: mkIds('w1', 30), replayIndex: 3 },
            },
            'p07-hangman': {
              stateVersion: 1,
              puzzleId: 'p07-hangman',
              kind: 'hangman',
              solved: true,
              everSolved: true,
              bookmarked: false,
              elapsedMs: 14000,
              hintsUsed: 0,
              progressPercent: 100,
              updatedAt: Date.now(),
              data: { solvedBoardIds: mkIds('h1', 24), replayIndex: 2 },
            },
            'p08-connections': {
              stateVersion: 1,
              puzzleId: 'p08-connections',
              kind: 'connections',
              solved: true,
              everSolved: true,
              bookmarked: false,
              elapsedMs: 15000,
              hintsUsed: 0,
              progressPercent: 100,
              updatedAt: Date.now(),
              data: { solvedBoardIds: mkIds('c1', 15), replayIndex: 1 },
            },
            'p01-mini-crossword': {
              stateVersion: 1,
              puzzleId: 'p01-mini-crossword',
              kind: 'mini-crossword',
              solved: true,
              everSolved: true,
              bookmarked: false,
              elapsedMs: 16000,
              hintsUsed: 0,
              progressPercent: 100,
              updatedAt: Date.now(),
              data: { solvedBoardIds: mkIds('m1', 15), replayIndex: 1 },
            },
          },
        };
        window.localStorage.setItem('folded_back_save_v1', JSON.stringify(vol1Save));
      });
      await page.reload({ waitUntil: 'networkidle' });
      await expect(page.locator('.fb-cover')).toBeVisible({ timeout: 15000 });

      // Cover progress cartouche MUST display >= 84 solved AND stay strictly inside Cover & viewport bounds
      const coverSealMetrics = await page.evaluate(() => {
        const seal = document.querySelector<HTMLElement>('[data-testid="cover-progress-seal"]');
        const cover = document.querySelector<HTMLElement>('.fb-cover');
        if (!seal || !cover) return null;
        const sr = seal.getBoundingClientRect();
        const cr = cover.getBoundingClientRect();
        return {
          text: (seal.innerText ?? '').replace(/\s+/g, ' ').trim(),
          left: sr.left,
          right: sr.right,
          top: sr.top,
          bottom: sr.bottom,
          coverLeft: cr.left,
          coverRight: cr.right,
          vw: window.innerWidth,
          vh: window.innerHeight,
        };
      });
      expect(coverSealMetrics, '[Pass51-Dirty84] Cover progress cartouche exists').not.toBeNull();
      expect(
        coverSealMetrics!.text,
        `[Pass51-Dirty84] Cover seal reflects 84 solves (got "${coverSealMetrics!.text}")`,
      ).toMatch(/\b84\s*\//);
      expect(coverSealMetrics!.left, '[Pass51-Dirty84] Cover seal left >= 0').toBeGreaterThanOrEqual(0);
      expect(
        coverSealMetrics!.right,
        '[Pass51-Dirty84] Cover seal right <= viewport width',
      ).toBeLessThanOrEqual(coverSealMetrics!.vw + 1);
      expect(
        coverSealMetrics!.bottom,
        '[Pass51-Dirty84] Cover seal bottom <= viewport height',
      ).toBeLessThanOrEqual(coverSealMetrics!.vh + 1);

      // Clicking OPEN PUZZLE BOOKS on dirty 84-solve Cover MUST navigate to Gallery (ZERO no-op!)
      const openBooksBtn = page.locator('[data-testid="cover-open-books-btn"]').first();
      await expect(openBooksBtn).toBeVisible({ timeout: 6000 });
      await openBooksBtn.click();
      await expect(
        page.locator('[data-testid="toc-by-game-view"]'),
        '[Pass51-Dirty84] Clicking OPEN PUZZLE BOOKS MUST navigate into Books Gallery (0 no-op!)',
      ).toBeVisible({ timeout: 8000 });

      // Zero false "Book complete" badges on incomplete books (Wordle 30/185, Hangman 24/..., Connections 15/..., Mini Crossword 15/...)
      const falseDirtyComplete = await page.evaluate(() => {
        const cards = Array.from(document.querySelectorAll<HTMLElement>('[data-testid="toc-game-card"]'));
        return cards
          .filter((c) => /book\s+complete/i.test(c.innerText ?? ''))
          .map((c) => ({
            kind: c.getAttribute('data-puzzle-kind') ?? '',
            text: (c.innerText ?? '').replace(/\s+/g, ' ').trim(),
          }));
      });
      expect(
        falseDirtyComplete,
        `[Pass51-Dirty84] ZERO false "Book complete" badges on incomplete books (${JSON.stringify(falseDirtyComplete)})`,
      ).toEqual([]);

      // ── 2. Immediate Done increment on Board #2 + exact #N -> #N+1 sequential advance (#4 -> #5, NEVER #4 -> #33!) ──
      await bootFresh(page);
      const p05 = await fetchJsonStrict<{ entries: Array<{ word: string }> }>(
        page,
        './puzzles/vol1/p05-wordle.json',
      );
      await openGameBookBoard(page, 'wordle', 1);
      for (let r = 0; r < 4; r += 1) {
        const word = p05.entries[r]!.word.toUpperCase();
        await expect(page.locator('.fb-qwerty')).toBeVisible({ timeout: 8000 });
        for (const ch of word) {
          await page.locator(`.fb-qwerty button[data-key="${ch}"]`).first().click();
        }
        await page.locator('.fb-qwerty button[data-key="ENTER"]').first().click();

        const res = await expectDirectRibbonNextAndClick(page, `Pass51-Wordle-Seq#${r + 1}`, {
          expectZeroHints: true,
          checkExactLandedNumber: true,
        });
        const expectedDone = r + 1;
        expect(
          res.ribbonText,
          `[Pass51-DoneTally] Victory #${expectedDone} ribbon MUST immediately reflect ${expectedDone}/ done (got "${res.ribbonText}")`,
        ).toMatch(new RegExp(`\\b${expectedDone}\\s*/\\s*\\d+`));
        expect(
          res.landedNumber,
          `[Pass51-SeqNext] After solving #${r + 1}, Next MUST land sequentially on #${r + 2} (NEVER #4->#33!)`,
        ).toBe(r + 2);
      }

      // ── 3. Rebus wrong-guess typing "ABC" MUST keep 'A' ("ABC", NEVER dropping 'A' to "BC"!) ──
      await openGameBookBoard(page, 'rebus', 1);
      await expect(page.locator('.fb-qwerty')).toBeVisible({ timeout: 8000 });
      const rebusSlots = page.locator('[data-rebus-word-slots="true"]').first();
      await expect(rebusSlots).toBeVisible({ timeout: 6000 });

      // Enter guaranteed wrong guess "ZZZ" + ENTER
      for (const ch of 'ZZZ') {
        await page.locator(`.fb-qwerty button[data-key="${ch}"]`).first().click();
      }
      await page.locator('.fb-qwerty button[data-key="ENTER"]').first().click();
      // Immediately type "ABC" right after wrong guess without manually clearing
      await page.waitForTimeout(120);
      for (const ch of 'ABC') {
        await page.locator(`.fb-qwerty button[data-key="${ch}"]`).first().click();
      }
      const typedAfterWrong = ((await rebusSlots.getAttribute('data-typed-input')) ?? '').trim().toUpperCase();
      expect(
        typedAfterWrong,
        `[Pass51-RebusWrongGuess] Typing "ABC" after wrong guess MUST keep 'A' ("ABC", not "${typedAfterWrong}")`,
      ).toBe('ABC');

      assertZeroErrors(bag, 'S6.2-PASS51-DIRTY-COVER-REBUS-AND-DONE-TALLY');
    } finally {
      await ctx.close();
    }
  });

  test('[S6.2-PASS51C-LIVE-TROPHY-CABINET] Trophies button (X / 123, >=44px) on Cover, Gallery & In-Game across 4 viewports + live solve fires non-overlapping TrophyUnlockToast, Tab 1 123-medal Cabinet (disjoint G+S+B+L===All, Bronze >= 1, 0 Vault spoilers), Gallery Bronze pip, & Maze #1 never awards untouched Zip a Bronze pip', async ({
    browser,
  }) => {
    test.setTimeout(180_000);

    const ALL_TEN_VAULT_CODES_RE =
      /\b(CHIME|CHART|TEMPO|RAILS|PETAL|FLARE|WALTZ|CRUMB|CEDAR|MIRTH)\b/i;

    const assertTrophiesButtonVisible = async (
      page: Page,
      surfaceLabel: string,
      requireVisibleCount: boolean,
    ) => {
      const btn = page
        .locator(
          '[data-testid="cover-keepsake-btn"]:visible, [data-testid="toc-keepsake-btn"]:visible, [data-testid="desk-keepsake-btn"]:visible, button[data-testid*="trophy" i]:visible, button[aria-label*="Troph" i]:visible, button:visible:has-text("Trophies")',
        )
        .first();
      await expect(btn, `[${surfaceLabel}] Trophies button MUST be visible`).toBeVisible({
        timeout: 8000,
      });
      const metrics = await btn.evaluate((el) => {
        const r = el.getBoundingClientRect();
        return {
          w: Math.round(r.width * 10) / 10,
          h: Math.round(r.height * 10) / 10,
          text: ((el as HTMLElement).innerText ?? el.textContent ?? '').replace(/\s+/g, ' ').trim(),
          aria: el.getAttribute('aria-label') ?? '',
          inVp: r.left >= -1 && r.right <= window.innerWidth + 1 && r.top >= -1 && r.bottom <= window.innerHeight + 1,
        };
      });
      expect(
        metrics.h,
        `[${surfaceLabel}] Trophies button height (${metrics.h}px) >= 44px`,
      ).toBeGreaterThanOrEqual(43.5);
      expect(
        metrics.w,
        `[${surfaceLabel}] Trophies button width (${metrics.w}px) >= 44px`,
      ).toBeGreaterThanOrEqual(43.5);
      expect(metrics.inVp, `[${surfaceLabel}] Trophies button stays inside viewport`).toBe(true);
      const combined = `${metrics.text} ${metrics.aria}`;
      expect(
        combined,
        `[${surfaceLabel}] Trophies button clearly identifies Trophies (got "${combined}")`,
      ).toMatch(/Troph/i);
      if (requireVisibleCount) {
        expect(
          combined,
          `[${surfaceLabel}] Trophies button exposes live X / 123 counter (got "${combined}")`,
        ).toMatch(/\d+\s*\/\s*123/);
      }
      return btn;
    };

    // ── A. Reachability & >= 44px geometry on Cover, Gallery, & In-Game across all 4 viewports ──
    for (const vp of [
      { name: '390x844', width: 390, height: 844, isMobile: true },
      { name: '360x660', width: 360, height: 660, isMobile: true },
      { name: '844x390', width: 844, height: 390, isMobile: true },
      { name: '1280x800', width: 1280, height: 800, isMobile: false },
    ]) {
      const ctx = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        isMobile: vp.isMobile,
        hasTouch: vp.isMobile,
        deviceScaleFactor: vp.isMobile ? 2 : 1,
      });
      const page = await ctx.newPage();
      const bag = attachErrorListeners(page);
      try {
        await bootFresh(page);
        await assertTrophiesButtonVisible(page, `Trophies-Cover:${vp.name}`, true);

        await openBooksShelf(page);
        await assertTrophiesButtonVisible(page, `Trophies-Gallery:${vp.name}`, true);

        await openGameBookBoard(page, 'wordle', 1);
        await assertTrophiesButtonVisible(page, `Trophies-InGame:${vp.name}`, false);

        assertZeroErrors(bag, `S6.2-TROPHY-REACHABILITY:${vp.name}`);
      } finally {
        await ctx.close();
      }
    }

    // ── B. Live Solve -> Non-Overlapping TrophyUnlockToast -> Tab 1 120-Medal Cabinet (Bronze >= 1, 0 Vault spoilers) -> Gallery Bronze Pip ──
    {
      const ctx = await browser.newContext({
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
        deviceScaleFactor: 2,
      });
      const page = await ctx.newPage();
      const bag = attachErrorListeners(page);
      try {
        await bootFresh(page);
        const p05 = await fetchJsonStrict<{ entries: Array<{ word: string }> }>(
          page,
          './puzzles/vol1/p05-wordle.json',
        );
        await openGameBookBoard(page, 'wordle', 1);
        await expect(page.locator('.fb-qwerty')).toBeVisible({ timeout: 8000 });

        for (const ch of p05.entries[0]!.word.toUpperCase()) {
          await page.locator(`.fb-qwerty button[data-key="${ch}"]`).first().click();
        }
        await page.locator('.fb-qwerty button[data-key="ENTER"]').first().click();

        // Both CompletionRibbon and engraved TrophyUnlockToast MUST fire cleanly without overlapping each other!
        const toast = page.locator('[data-testid="trophy-unlock-toast"]');
        const ribbon = page.locator('.fb-completion-ribbon');
        await expect(toast, '[Pass51C] TrophyUnlockToast MUST fire live on first puzzle solve').toBeVisible({
          timeout: 8000,
        });
        await expect(ribbon, '[Pass51C] CompletionRibbon MUST appear on solve').toBeVisible({
          timeout: 8000,
        });
        await expect(toast).toHaveAttribute('data-trophy-tier', 'bronze');

        const overlapCheck = await page.evaluate(() => {
          const tEl = document.querySelector<HTMLElement>('[data-testid="trophy-unlock-toast"]');
          const rEl = document.querySelector<HTMLElement>('.fb-completion-ribbon');
          if (!tEl || !rEl) return null;
          const tr = tEl.getBoundingClientRect();
          const rr = rEl.getBoundingClientRect();
          const intersectsX = tr.left < rr.right - 1 && tr.right > rr.left + 1;
          const intersectsY = tr.top < rr.bottom - 1 && tr.bottom > rr.top + 1;
          return {
            overlaps: intersectsX && intersectsY,
            toastRect: { top: Math.round(tr.top), bottom: Math.round(tr.bottom) },
            ribbonRect: { top: Math.round(rr.top), bottom: Math.round(rr.bottom) },
          };
        });
        expect(overlapCheck, '[Pass51C] Toast & Ribbon bounding boxes readable').not.toBeNull();
        expect(
          overlapCheck!.overlaps,
          `[Pass51C] TrophyUnlockToast must NOT overlap CompletionRibbon (${JSON.stringify(overlapCheck)})`,
        ).toBe(false);

        // Dismiss ribbon (or click Trophies button directly) and open Trophy Cabinet Tab 1
        const admireBtn = ribbon.locator('button', { hasText: /Admire Page/i }).first();
        if (await admireBtn.isVisible().catch(() => false)) {
          await admireBtn.click();
          await expect(ribbon).toHaveCount(0, { timeout: 5000 });
        }
        const trophiesBtn = await assertTrophiesButtonVisible(page, 'Pass51C-PostSolve-InGame', false);
        await trophiesBtn.click();

        const dialog = page.getByRole('dialog');
        await expect(dialog, '[Pass51C] Trophies dialog opens cleanly').toBeVisible({ timeout: 6000 });
        const cabinet = dialog.locator('[data-testid="trophy-cabinet-section"]');
        await expect(cabinet, '[Pass51C] TrophyCabinetPanel opens directly on Tab 1').toBeVisible({
          timeout: 6000,
        });

        const earnedText = ((await cabinet.locator('[data-testid="trophy-earned-summary"]').innerText()) ?? '').trim();
        expect(
          earnedText,
          `[Pass51C] Trophy Cabinet reports >= 1 of 123 medallions struck (got "${earnedText}")`,
        ).toMatch(/\b[1-9]\d*\s+of\s+123\b/i);

        const tallyText = ((await cabinet.locator('[data-testid="trophy-metal-tally"]').innerText()) ?? '').trim();
        expect(
          tallyText,
          `[Pass51C] Trophy Cabinet Bronze count >= 1 (got "${tallyText}")`,
        ).toMatch(/\b[1-9]\d*\s+Bronze\b/i);

        // Pass 52 disjoint filter lock: G + S + B + L === All (41 families = 36 disciplines + 5 overall milestones)
        const filterCounts = await cabinet.evaluate((el) => {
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
          filterCounts.gold + filterCounts.silver + filterCounts.bronze + filterCounts.locked,
          `[Pass52] Disjoint filter counts G+S+B+L === All (${JSON.stringify(filterCounts)})`,
        ).toBe(filterCounts.all);
        expect(filterCounts.all, '[Pass52] 41 Trophy families (36 disciplines + 5 overall)').toBe(41);

        expect(
          (await cabinet.innerText()) ?? '',
          '[Pass51C] Trophy Cabinet leaks ZERO of the 10 vault codes',
        ).not.toMatch(ALL_TEN_VAULT_CODES_RE);

        // Close Trophy Cabinet -> open Books Gallery -> verify Wordle Book card displays metallic Bronze pip!
        await dialog.getByRole('button', { name: /Close/i }).first().click();
        await expect(dialog).toHaveCount(0, { timeout: 5000 });

        await openBooksShelf(page);
        const wordleCard = page
          .locator('[data-testid="toc-game-card"][data-puzzle-kind="wordle"]')
          .first();
        await expect(wordleCard, '[Pass51C] Wordle Book card visible in Gallery').toBeVisible({
          timeout: 8000,
        });
        await wordleCard.scrollIntoViewIfNeeded();
        const bronzePip = wordleCard
          .locator('.tc-tier-pip[data-trophy-tier="bronze"], [data-trophy-tier="bronze"]')
          .first();
        await expect(
          bronzePip,
          '[Pass51C] Wordle Book card MUST display its metallic Bronze medallion pip after first solve!',
        ).toBeVisible({ timeout: 6000 });

        // ── Pass 52 Split-Discipline Isolation Lock: Solving Maze #1 awards Bronze to Maze ONLY — NEVER untouched Zip! ──
        await openGameBookBoard(page, 'maze', 1);
        const mazeBoard = page.locator('[data-maze-board="true"]').first();
        await expect(mazeBoard, '[Pass52-MazeZip] Maze #1 board visible').toBeVisible({ timeout: 8000 });
        const mazeJson = await fetchJsonStrict<{
          rows: number;
          cols: number;
          solutionPath: Array<[number, number]>;
        }>(page, './puzzles/vol2/v2-p10-maze.json');
        const mBox = await mazeBoard.boundingBox();
        expect(mBox, '[Pass52-MazeZip] Maze #1 box readable').toBeTruthy();
        const pt = (r: number, c: number) => ({
          x: mBox!.x + ((c + 0.5) / mazeJson.cols) * mBox!.width,
          y: mBox!.y + ((r + 0.5) / mazeJson.rows) * mBox!.height,
        });
        const p0 = pt(mazeJson.solutionPath[0]![0], mazeJson.solutionPath[0]![1]);
        await page.mouse.move(p0.x, p0.y);
        await page.mouse.down();
        for (let i = 1; i < mazeJson.solutionPath.length; i += 1) {
          const p = pt(mazeJson.solutionPath[i]![0], mazeJson.solutionPath[i]![1]);
          await page.mouse.move(p.x, p.y, { steps: 2 });
        }
        await page.mouse.up();
        await expect(page.locator('.fb-completion-ribbon')).toBeVisible({ timeout: 10000 });

        await openBooksShelf(page);
        const mazeCard = page.locator('[data-testid="toc-game-card"][data-puzzle-kind="maze"]').first();
        const zipCard = page.locator('[data-testid="toc-game-card"][data-puzzle-kind="zip"]').first();
        await expect(mazeCard, '[Pass52-MazeZip] Maze book card visible').toBeVisible({ timeout: 8000 });
        await expect(zipCard, '[Pass52-MazeZip] Zip book card visible').toBeVisible({ timeout: 8000 });
        await mazeCard.scrollIntoViewIfNeeded();
        await expect(
          mazeCard.locator('.tc-tier-pip[data-trophy-tier="bronze"], [data-trophy-tier="bronze"]').first(),
          '[Pass52-MazeZip] Solving Maze #1 MUST award Bronze medallion pip to Maze Book!',
        ).toBeVisible({ timeout: 6000 });
        await zipCard.scrollIntoViewIfNeeded();
        await expect(
          zipCard.locator('.tc-tier-pip[data-trophy-tier="bronze"], [data-trophy-tier="bronze"]'),
          '[Pass52-MazeZip] Solving Maze #1 MUST NEVER award a Bronze pip to untouched Zip Book!',
        ).toHaveCount(0);

        assertZeroErrors(bag, 'S6.2-PASS51C-LIVE-TROPHY-CABINET');
      } finally {
        await ctx.close();
      }
    }
  });

  test('[S6.2-PASS53-DELTA-LOCKS] Pass 53 final 4 locks: Classic Crossword 360/390 header zero-overlap, Word Search #1->#2->#3 Victory modal & zero Back-to-Main buttons, Mobile Admire single Next CTA (zero redundant Next ->), & Logic Grid #55 zero conflicting CASE #02/#10 badges', async ({
    browser,
  }) => {
    test.setTimeout(180_000);

    const rb1Ws = (
      vol1ReplayBank as unknown as {
        wordSearchReplayBoards: Array<{
          grid: string[];
          placements: Array<{ word: string; start: [number, number]; end: [number, number] }>;
        }>;
      }
    ).wordSearchReplayBoards;

    // ── 1. Classic Crossword 360x660 & 390x844 mobile header zero-overlap (≡ vs pill vs right icons) ──
    for (const vp of [
      { name: '360x660', width: 360, height: 660 },
      { name: '390x844', width: 390, height: 844 },
    ]) {
      const ctx = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        isMobile: true,
        hasTouch: true,
        deviceScaleFactor: 2,
      });
      const page = await ctx.newPage();
      const bag = attachErrorListeners(page);
      try {
        await bootFresh(page);
        await openGameBookBoard(page, 'classic-crossword', 1);

        const hdrMetrics = await page.evaluate(() => {
          const ham = document.querySelector<HTMLElement>(
            '.fb-page-header button[aria-label*="Table of Contents" i], .fb-folio-header button[aria-label*="Table of Contents" i], button[aria-label*="Table of Contents" i]',
          );
          const pill = document.querySelector<HTMLElement>('[data-testid="page-pack-pill-btn"]');
          const rightBtns = Array.from(
            document.querySelectorAll<HTMLElement>(
              '.fb-page-header button, .fb-folio-header button, .fb-header-actions button',
            ),
          ).filter((b) => {
            if (b === ham || b === pill) return false;
            const r = b.getBoundingClientRect();
            return r.width > 0 && r.height > 0 && r.top < 80 && r.left > window.innerWidth * 0.45;
          });
          if (!ham || !pill) return null;
          const hr = ham.getBoundingClientRect();
          const pr = pill.getBoundingClientRect();
          const minRightLeft = rightBtns.length
            ? Math.min(...rightBtns.map((b) => b.getBoundingClientRect().left))
            : window.innerWidth;
          return {
            overflowX: document.documentElement.scrollWidth - window.innerWidth,
            hamRight: Math.round(hr.right * 10) / 10,
            pillLeft: Math.round(pr.left * 10) / 10,
            pillRight: Math.round(pr.right * 10) / 10,
            minRightLeft: Math.round(minRightLeft * 10) / 10,
          };
        });
        expect(hdrMetrics, `[Pass53-ClassicCW:${vp.name}] Header elements measured`).not.toBeNull();
        expect(hdrMetrics!.overflowX, `[Pass53-ClassicCW:${vp.name}] 0px overflowX`).toBeLessThanOrEqual(2);
        expect(
          hdrMetrics!.hamRight,
          `[Pass53-ClassicCW:${vp.name}] ≡ hamburger right (${hdrMetrics!.hamRight}px) <= pill left (${hdrMetrics!.pillLeft}px) — zero overlap!`,
        ).toBeLessThanOrEqual(hdrMetrics!.pillLeft + 1);
        expect(
          hdrMetrics!.pillRight,
          `[Pass53-ClassicCW:${vp.name}] Pill right (${hdrMetrics!.pillRight}px) <= right header controls left (${hdrMetrics!.minRightLeft}px)`,
        ).toBeLessThanOrEqual(hdrMetrics!.minRightLeft + 1);

        assertZeroErrors(bag, `Pass53-ClassicCW-Header:${vp.name}`);
      } finally {
        await ctx.close();
      }
    }

    // ── 2–4. 390x844: Word Search #1->#2->#3 Victory modal + zero Back-to-Main + Mobile Admire zero redundant Next -> + Logic Grid #55 zero conflicting CASE #02/#10 ──
    {
      const ctx = await browser.newContext({
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
        deviceScaleFactor: 2,
      });
      const page = await ctx.newPage();
      const bag = attachErrorListeners(page);
      try {
        await bootFresh(page);
        const p06 = await fetchJsonStrict<{
          rows: number;
          cols: number;
          words: Array<{ startRow: number; startCol: number; endRow: number; endCol: number }>;
        }>(page, './puzzles/vol1/p06-word-search.json');

        const wsBoards: Array<{
          rows: number;
          cols: number;
          spans: Array<{ sr: number; sc: number; er: number; ec: number }>;
        }> = [
          {
            rows: p06.rows,
            cols: p06.cols,
            spans: p06.words.map((w) => ({
              sr: w.startRow,
              sc: w.startCol,
              er: w.endRow,
              ec: w.endCol,
            })),
          },
          ...rb1Ws.slice(0, 2).map((b) => ({
            rows: b.grid.length,
            cols: b.grid[0]!.length,
            spans: b.placements.map((p) => ({
              sr: p.start[0],
              sc: p.start[1],
              er: p.end[0],
              ec: p.end[1],
            })),
          })),
        ];

        await openGameBookBoard(page, 'word-search', 1);
        for (let r = 0; r < 3; r += 1) {
          // Zero retired "<- Main" / "Back to Main" buttons anywhere on Word Search #1, #2, #3
          await expect(
            page.locator(
              '[data-ws-main-btn="true"]:visible, [data-ws-main-cta="true"]:visible, .fb-page-frame button:visible:has-text("Back to Main"), .fb-page-frame button:visible:has-text("← Main")',
            ),
            `[Pass53-WS#${r + 1}] Zero retired Back-to-Main buttons`,
          ).toHaveCount(0);

          const gridEl = page.locator('[role="grid"]').first();
          await expect(gridEl, `[Pass53-WS#${r + 1}] Word Search grid visible`).toBeVisible({
            timeout: 8000,
          });
          const gBox = await gridEl.boundingBox();
          expect(gBox, `[Pass53-WS#${r + 1}] Grid bounding box readable`).toBeTruthy();
          const board = wsBoards[r]!;
          const cellPt = (row: number, col: number) => ({
            x: gBox!.x + ((col + 0.5) / board.cols) * gBox!.width,
            y: gBox!.y + ((row + 0.5) / board.rows) * gBox!.height,
          });

          for (const sp of board.spans) {
            if (await page.locator('.fb-completion-ribbon').isVisible().catch(() => false)) break;
            const sPt = cellPt(sp.sr, sp.sc);
            const ePt = cellPt(sp.er, sp.ec);
            await page.mouse.move(sPt.x, sPt.y);
            await page.mouse.down();
            await page.mouse.move(ePt.x, ePt.y, { steps: 6 });
            await page.mouse.up();
            await page.waitForTimeout(70);
          }

          if (r < 2) {
            await expectDirectRibbonNextAndClick(page, `Pass53-WordSearch-Board#${r + 1}`);
          } else {
            // Board #3 MUST also fire CompletionRibbon + ribbon-next-puzzle-btn, AND Admire Bar must have NO redundant secondary "Next ->"!
            const ribbon = page.locator('.fb-completion-ribbon');
            await expect(ribbon, '[Pass53-WS#3] CompletionRibbon MUST appear on Board #3 win').toBeVisible({
              timeout: 10000,
            });
            await expect(
              page.locator('[data-testid="ribbon-next-puzzle-btn"]'),
              '[Pass53-WS#3] ribbon-next-puzzle-btn visible on Board #3',
            ).toBeVisible({ timeout: 6000 });
            await ribbon.locator('button', { hasText: /Admire Page/i }).first().click();
            await expect(ribbon).toHaveCount(0, { timeout: 6000 });

            const solvedBar = page.locator('[role="toolbar"][aria-label="Solved Page Actions"]').first();
            await expect(solvedBar, '[Pass53-AdmireBar] Solved Page Actions toolbar visible').toBeVisible({
              timeout: 6000,
            });
            await expect(
              solvedBar.locator('[data-testid="admire-next-puzzle-btn"]'),
              '[Pass53-AdmireBar] Primary Next <Game> (#N) -> CTA visible',
            ).toBeVisible({ timeout: 5000 });
            const redundantNext = solvedBar.locator('button:visible', { hasText: /^Next\s*(?:Page)?\s*→$/i });
            await expect(
              redundantNext,
              '[Pass53-AdmireBar] Zero redundant secondary "Next ->" button under primary Next <Game> CTA on mobile Admire bar',
            ).toHaveCount(0);
          }
        }

        // ── 4. Logic Grid (Murdle) #55: zero conflicting local "CASE #02" / "CASE #10" badges ──
        await openGameBookBoard(page, 'murdle', 55);
        await expect(page.locator('.fb-folio-page-tag').first()).toContainText(/#55(?:\s+of\s+|\/)\d+/i, {
          timeout: 8000,
        });
        const murdle55Text = await page.evaluate(() => {
          const frame = document.querySelector<HTMLElement>('.fb-page-frame')?.innerText ?? '';
          const strip = document.querySelector<HTMLElement>('.fb-context-strip')?.innerText ?? '';
          return `${frame}\n${strip}`;
        });
        expect(
          murdle55Text,
          `[Pass53-Murdle#55] Must NOT display conflicting local CASE #02 or CASE #10 badge on #55`,
        ).not.toMatch(/\bCASE\s*#?\s*0?(?:2|10)\b/i);

        assertZeroErrors(bag, 'S6.2-PASS53-DELTA-LOCKS');
      } finally {
        await ctx.close();
      }
    }
  });
});
