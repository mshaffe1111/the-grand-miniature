import { expect, test, type Locator, type Page } from '@playwright/test';

interface ProofViewport {
  name: string;
  width: number;
  height: number;
  isMobile: boolean;
  hasTouch: boolean;
  deviceScaleFactor: number;
}

const PROOF_VIEWPORTS: ProofViewport[] = [
  { name: 'portrait_390x844', width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
  { name: 'portrait_360x660', width: 360, height: 660, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
  { name: 'landscape_844x390', width: 844, height: 390, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
  { name: 'desktop_1280x800', width: 1280, height: 800, isMobile: false, hasTouch: false, deviceScaleFactor: 1 },
];

async function firstVisible(candidates: Locator[]): Promise<Locator | null> {
  for (const loc of candidates) {
    const count = await loc.count();
    for (let i = 0; i < count; i++) {
      const item = loc.nth(i);
      if (await item.isVisible()) return item;
    }
  }
  return null;
}

async function openToc(page: Page): Promise<void> {
  const tocBtn = await firstVisible([
    page.getByTestId('folio-toc-button'),
    page.getByRole('button', { name: /contents|toc|open issue/i }),
  ]);
  if (tocBtn) {
    await tocBtn.click();
    await page.waitForTimeout(300);
  }
}

async function openPageByTestIdOrRegex(page: Page, testId: string, text: RegExp): Promise<boolean> {
  const findEntry = async (): Promise<Locator | null> =>
    firstVisible([
      page.getByTestId(testId),
      page.getByRole('button', { name: text }),
      page.locator('[data-page-id], [data-puzzle-id]').filter({ hasText: text }),
    ]);

  let entry = await findEntry();
  if (!entry) {
    await openToc(page);
    entry = await findEntry();
  }
  if (!entry) return false;
  await entry.click();
  await page.waitForTimeout(450);
  return true;
}

/**
 * Sprint 2 ("THE GRAND MINIATURE") 4-Viewport Visual Proof Capture Suite.
 *
 * Run on demand once sprint-2-grand-miniature-0.2.0 lands:
 *   npx.cmd playwright test tests/e2e/capture_sprint2_proofs.spec.ts --grep @proof --reporter=list
 *
 * Outputs high-DPI PNGs to reports/sprint2-proofs/ for mandatory side-by-side Gate T comparison
 * against GOLDEN_BENCHMARK_COVER.png and GOLDEN_BENCHMARK_MOTH.png.
 */
test.describe('@proof Sprint 2 4-Viewport Visual Proof Capture', () => {
  test.setTimeout(90_000);

  for (const vp of PROOF_VIEWPORTS) {
    test(`@proof ${vp.name}: capture Cover, AAA Menu, How-to-Play, Keepsake Vault, Piano, Moth, Watch, Wordle & Ringmaster`, async ({
      browser,
    }) => {
      const context = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        deviceScaleFactor: vp.deviceScaleFactor,
        isMobile: vp.isMobile,
        hasTouch: vp.hasTouch,
      });
      const page = await context.newPage();
      const runtimeErrors: string[] = [];

      page.on('console', (msg) => {
        if (msg.type() === 'error') runtimeErrors.push(`console.error: ${msg.text()}`);
      });
      page.on('pageerror', (err) => runtimeErrors.push(`pageerror: ${String(err)}`));
      page.on('response', (res) => {
        if (res.status() >= 400) runtimeErrors.push(`HTTP ${res.status()} ${res.url()}`);
      });

      const outDir = 'reports/sprint2-proofs';
      const snap = async (slug: string) => {
        await page.waitForTimeout(250);
        await page.screenshot({ path: `${outDir}/${vp.name}_${slug}.png`, fullPage: false });
      };

      // 1. Cover
      await page.goto('/', { waitUntil: 'networkidle' });
      await expect(page.locator('#root')).toBeVisible();
      await snap('01_cover');

      // 2. Keepsake / CHIME Vault drawer (reachable straight from Cover or active page)
      const keepsakeBtn = await firstVisible([
        page.getByRole('button', { name: /keepsake|vault/i }),
        page.locator('[data-testid*="keepsake"]'),
      ]);
      if (keepsakeBtn) {
        await keepsakeBtn.click();
        await page.waitForTimeout(280);
        await snap('04_keepsake_vault');
        const vaultBox = page.locator('.fb-vault-box').first();
        if (await vaultBox.isVisible()) {
          await vaultBox.scrollIntoViewIfNeeded();
          await page.waitForTimeout(200);
          await snap('04b_keepsake_chime_dial');
        }
        const closeVault = await firstVisible([
          page.locator('button[aria-label="Close Keepsake"]'),
          page.getByRole('button', { name: /close|back|done/i }),
          page.locator('[aria-label*="close" i]'),
        ]);
        if (closeVault) {
          await closeVault.click();
          await page.waitForTimeout(220);
        } else {
          await page.keyboard.press('Escape');
          await page.waitForTimeout(220);
        }
      }

      // 3. Illustrated AAA Menu (TocSheet) + Mood Filter & Custom Folio Picker
      await openToc(page);
      await snap('02_toc_menu');

      const customFolioTab = await firstVisible([
        page.getByRole('tab', { name: /custom folio/i }),
        page.locator('button.fb-hub-filter-tab--custom'),
      ]);
      if (customFolioTab) {
        await customFolioTab.click();
        await page.waitForTimeout(240);
        await snap('02b_toc_custom_folio');
        const moodTab = await firstVisible([
          page.locator('button.fb-hub-filter-tab[data-mood]').first(),
        ]);
        if (moodTab) {
          await moodTab.click();
          await page.waitForTimeout(200);
          await snap('02c_toc_mood_filter');
        }
        const allTab = await firstVisible([page.getByRole('tab', { name: /^all$/i })]);
        if (allTab) {
          await allTab.click();
          await page.waitForTimeout(200);
        }
      }

      // 4. Page 1 Crossword + "?" How-to-Play Modal
      if (await openPageByTestIdOrRegex(page, 'toc-page-1', /mini crossword|pocket-press/i)) {
        const helpBtn = await firstVisible([page.locator('button[aria-label="How to Play"]')]);
        if (helpBtn) {
          await helpBtn.click();
          await page.waitForTimeout(250);
          await snap('03_how_to_play');
          const closeHelp = await firstVisible([page.locator('button[aria-label="Close How to Play"]')]);
          if (closeHelp) {
            await closeHelp.click();
            await page.waitForTimeout(200);
          }
        }
      }

      // 5. Page 2 What's Wrong? (Grand Piano)
      if (await openPageByTestIdOrRegex(page, 'toc-page-2', /grand piano|what'?s wrong|maplewood/i)) {
        await page.waitForTimeout(350);
        await snap('05_p02_grand_piano');
      }

      // 6 & 7. Page 3 Clockwork Sun-Moth (Dot-to-Dot + Stained Glass Coloring)
      if (await openPageByTestIdOrRegex(page, 'toc-page-3', /sun-moth|dot[- ]to[- ]dot|greenhouse/i)) {
        await page.waitForTimeout(350);
        await snap('06_p03_sun_moth_dots');
        const colorToggle = await firstVisible([
          page.getByTestId('toggle-coloring-mode'),
          page.getByRole('button', { name: /paint your|color(ing)?( plate| mode| page)?/i }),
        ]);
        if (colorToggle) {
          await colorToggle.click();
          await page.waitForTimeout(400);
          await snap('07_p03_sun_moth_stained_glass');
        }
      }

      // 8. Page 4 Pocket Watch 8x8 Nonogram
      if (await openPageByTestIdOrRegex(page, 'toc-page-4', /nonogram|pocket watch|picture logic/i)) {
        await snap('08_p04_pocket_watch_nonogram');
      }

      // 9. Page 5 Wordle
      if (await openPageByTestIdOrRegex(page, 'toc-page-5', /wordle|brass stamp|five-letter/i)) {
        await snap('09_p05_wordle');
      }

      // 10. Page 7 Vaudeville Ringmaster Hangman (auto-captures once wired into vol1/manifest.json)
      if (await openPageByTestIdOrRegex(page, 'toc-page-7', /hangman|ringmaster|mooring/i)) {
        await page.waitForTimeout(350);
        await snap('10_p07_ringmaster_hangman');
      }

      // 11. Page 12 Nautilus Adult Coloring Showcase
      if (await openPageByTestIdOrRegex(page, 'toc-page-12', /brass airship|nautilus/i)) {
        await page.waitForTimeout(350);
        await snap('11_p12_nautilus_coloring');
      }

      // 12. Page 13 Watchmaker's Observatory Desk (Two-Picture Spot the Difference)
      if (await openPageByTestIdOrRegex(page, 'toc-page-13', /observatory desk|spot the diff/i)) {
        await page.waitForTimeout(350);
        await snap('12_p13_observatory_spot_diff');
      }

      expect(runtimeErrors, `[${vp.name} @proof] zero runtime/HTTP errors during proof capture`).toEqual([]);
      await context.close();
    });
  }
});
