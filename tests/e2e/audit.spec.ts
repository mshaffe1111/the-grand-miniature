import { expect, test, type Locator, type Page } from '@playwright/test';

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

async function collectViewportInvariants(
  page: Page,
  vp: ViewportProfile,
  stateLabel: string,
  options: { checkPrimaryButtons?: boolean; expectNoNativeInputs?: boolean } = {},
): Promise<string[]> {
  const { checkPrimaryButtons = true, expectNoNativeInputs = true } = options;
  const report = await page.evaluate(
    ({ isMobile, checkButtons, checkInputs }) => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const docOverflowX = document.documentElement.scrollWidth - vw;
      const bodyOverflowX = document.body.scrollWidth - vw;
      const docOverflowY = document.documentElement.scrollHeight - vh;

      const isVisible = (el: Element): boolean => {
        const style = window.getComputedStyle(el);
        if (style.display === 'none' || style.visibility === 'hidden' || parseFloat(style.opacity) === 0) {
          return false;
        }
        const rect = el.getBoundingClientRect();
        return rect.width > 0 || rect.height > 0;
      };

      const collapsed: string[] = [];
      const structural = document.querySelectorAll(
        'main, header, nav, footer, section, [role="dialog"], [role="toolbar"], canvas, button, [role="button"]',
      );
      for (const el of structural) {
        if (el.getAttribute('aria-hidden') === 'true' || el.getAttribute('data-decorative') === 'true') {
          continue;
        }
        if (!isVisible(el)) continue;
        const rect = el.getBoundingClientRect();
        if (rect.height < 28) {
          const idHint =
            el.getAttribute('data-testid') ||
            el.getAttribute('aria-label') ||
            el.textContent?.trim().slice(0, 28) ||
            el.tagName;
          collapsed.push(`${el.tagName.toLowerCase()}[${idHint}] w=${rect.width.toFixed(1)} h=${rect.height.toFixed(1)}px`);
        }
      }

      const truncated: string[] = [];
      const labelNodes = document.querySelectorAll(
        'header *, nav *, button, [role="button"], h1, h2, h3, [data-clue], [data-folio-title], [data-testid*="clue"], [data-testid*="folio"]',
      );
      const checked = new Set<Element>();
      for (const el of labelNodes) {
        if (checked.has(el) || !isVisible(el)) continue;
        checked.add(el);
        if (el.getAttribute('aria-hidden') === 'true' || el.getAttribute('data-decorative') === 'true') continue;
        const txt = (el.textContent || '').trim();
        if (!txt) continue;
        const style = window.getComputedStyle(el);
        const overflowX = style.overflowX === 'hidden' || style.textOverflow === 'ellipsis';
        const overflowY = style.overflowY === 'hidden';
        if (overflowX && el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 2) {
          truncated.push(`clipX("${txt.slice(0, 32)}" sw=${el.scrollWidth} cw=${el.clientWidth})`);
        } else if (overflowY && el.clientHeight > 0 && el.scrollHeight > el.clientHeight + 3) {
          truncated.push(`clipY("${txt.slice(0, 32)}" sh=${el.scrollHeight} ch=${el.clientHeight})`);
        } else if (/(?:\.\.\.|…)$/.test(txt) && !/"\s*$/.test(txt) && style.textOverflow === 'ellipsis') {
          truncated.push(`ellipsis("${txt.slice(0, 32)}")`);
        }
      }

      const brokenImages: string[] = [];
      const lowResHeroImages: string[] = [];
      for (const img of document.querySelectorAll('img')) {
        if (!isVisible(img)) continue;
        const src = img.getAttribute('src') || '<no-src>';
        if (!img.complete || img.naturalWidth === 0) {
          brokenImages.push(src);
          continue;
        }
        // Gate T Ultra-HD Runtime Floor:
        //  - Gallery thumbnails (.fb-hub-card-photo / assets/art/thumbs/) must meet Retina 2x >= 480px width
        //  - Full-page hero & Cover art plates (>= 100px rendered, non-SVG) must meet Ultra-HD >= 1200px longest edge
        const rect = img.getBoundingClientRect();
        const isSvg = /\.svg(\?|$)/i.test(src) || src.startsWith('data:image/svg');
        const isGalleryThumb =
          img.classList.contains('fb-hub-card-photo') || /\/assets\/art\/thumbs\//i.test(src);
        if (!isSvg && (rect.width >= 100 || rect.height >= 100)) {
          if (isGalleryThumb) {
            if (img.naturalWidth < 480) {
              lowResHeroImages.push(`${src} (${img.naturalWidth}x${img.naturalHeight}, w=${img.naturalWidth}px < 480px Gallery Retina floor)`);
            }
          } else {
            const longest = Math.max(img.naturalWidth, img.naturalHeight);
            if (longest < 1200) {
              lowResHeroImages.push(`${src} (${img.naturalWidth}x${img.naturalHeight}, max=${longest}px < 1200px Gate T Ultra-HD floor)`);
            }
          }
        }
      }

      // Gate T Zero-BBB Runtime Check: ban bubbly pill sprawl (border-radius >= 500px on non-circular rectangular badges/buttons)
      const pillSprawl: string[] = [];
      for (const el of document.querySelectorAll('button, [role="button"], span, div')) {
        if (!isVisible(el)) continue;
        if (el.getAttribute('aria-hidden') === 'true' || el.getAttribute('data-decorative') === 'true') continue;
        const rect = el.getBoundingClientRect();
        if (rect.width < 32 || rect.height < 18) continue;
        const aspect = Math.max(rect.width / rect.height, rect.height / rect.width);
        if (aspect < 1.25) continue; // Allow true circular medallions/stamps/pips
        const style = window.getComputedStyle(el);
        const tl = parseFloat(style.borderTopLeftRadius) || 0;
        const tr = parseFloat(style.borderTopRightRadius) || 0;
        if (tl >= 500 || tr >= 500) {
          const hint =
            el.getAttribute('data-testid') ||
            el.getAttribute('aria-label') ||
            (el.textContent || '').trim().slice(0, 24) ||
            el.tagName.toLowerCase();
          pillSprawl.push(`${el.tagName.toLowerCase()}[${hint}] radius=${tl.toFixed(0)}px (${rect.width.toFixed(0)}x${rect.height.toFixed(0)})`);
        }
      }

      const smallButtons: string[] = [];
      const narrowQwertyKeys: string[] = [];
      const clippedControls: string[] = [];
      if (isMobile && checkButtons) {
        for (const btn of document.querySelectorAll('button, [role="button"]')) {
          if (!isVisible(btn)) continue;
          if (btn.getAttribute('aria-hidden') === 'true' || btn.getAttribute('data-decorative') === 'true') continue;
          const rect = btn.getBoundingClientRect();
          const label =
            btn.getAttribute('data-testid') ||
            btn.getAttribute('aria-label') ||
            (btn.textContent || '').trim().slice(0, 20);
          const isMurdleMatrixCell = /^(suspect|location)-/i.test(label);
          const isDenseGridCell =
            btn.getAttribute('role') === 'gridcell' ||
            isMurdleMatrixCell ||
            Boolean(btn.closest('[role="grid"]'));
          // PM Ruling [PM-RULING-P10-40PX]: 6x6/8x8 Murdle logic-matrix buttons allow >=38px on 390x844
          // to preserve zero-scroll Accusation ergonomics ([PASS7-LOCK]), while all non-grid action buttons stay >=44px.
          const minTouchH =
            isDenseGridCell && (vh <= 420 || vw <= 365) ? 34 : isMurdleMatrixCell ? 38 : 44;
          if (rect.height < minTouchH) {
            smallButtons.push(`${label} (${rect.width.toFixed(1)}x${rect.height.toFixed(1)} < ${minTouchH}px)`);
          }
          // Check if button clips outside viewport bounds (allow intentionally scrollable horizontal/vertical containers)
          let inScrollContainer = Boolean(
            btn.closest('[data-scrollable], .toc-list, .fb-toc-list, .fb-pencil-rack, ul, ol'),
          );
          if (!inScrollContainer) {
            let anc: HTMLElement | null = btn.parentElement;
            while (anc && anc !== document.body) {
              const ast = window.getComputedStyle(anc);
              if (
                ((ast.overflowY === 'auto' || ast.overflowY === 'scroll') && anc.scrollHeight > anc.clientHeight + 4) ||
                ((ast.overflowX === 'auto' || ast.overflowX === 'scroll') && anc.scrollWidth > anc.clientWidth + 4)
              ) {
                inScrollContainer = true;
                break;
              }
              anc = anc.parentElement;
            }
          }
          if (!inScrollContainer && (rect.right > vw + 2 || rect.bottom > vh + 2 || rect.left < -2)) {
            clippedControls.push(`${label} rect=[${rect.left.toFixed(0)},${rect.top.toFixed(0)},${rect.right.toFixed(0)},${rect.bottom.toFixed(0)}] vs ${vw}x${vh}`);
          }
          const isQwertyKey =
            btn.hasAttribute('data-qwerty-key') ||
            btn.hasAttribute('data-key') ||
            (/^[A-Z]$/.test((btn.textContent || '').trim()) &&
              btn.closest('[data-testid*="keyboard"], [data-keyboard], [role="group"], .paper-keyboard'));
          if (isQwertyKey && rect.width < 32) {
            narrowQwertyKeys.push(`${label} w=${rect.width.toFixed(1)}px (< 32px GX-11 violation)`);
          }
        }
      }

      const nativeInputs: string[] = [];
      if (checkInputs) {
        for (const inp of document.querySelectorAll('input, textarea, [contenteditable="true"]')) {
          if (!isVisible(inp)) continue;
          const type = (inp.getAttribute('type') || '').toLowerCase();
          if (inp.tagName === 'INPUT' && ['range', 'checkbox', 'radio'].includes(type)) continue;
          nativeInputs.push(`${inp.tagName.toLowerCase()}[type=${type || 'text'}]`);
        }
        const active = document.activeElement;
        if (
          active &&
          (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || (active as HTMLElement).isContentEditable)
        ) {
          const type = (active.getAttribute('type') || '').toLowerCase();
          if (!(active.tagName === 'INPUT' && ['range', 'checkbox', 'radio'].includes(type))) {
            nativeInputs.push(`ACTIVE_FOCUS:${active.tagName.toLowerCase()}`);
          }
        }
      }

      return {
        docOverflowX,
        bodyOverflowX,
        docOverflowY,
        collapsed,
        truncated,
        brokenImages,
        lowResHeroImages,
        pillSprawl,
        smallButtons,
        narrowQwertyKeys,
        clippedControls,
        nativeInputs,
      };
    },
    { isMobile: vp.isMobile, checkButtons: checkPrimaryButtons, checkInputs: expectNoNativeInputs },
  );

  const tag = `${vp.name} :: ${stateLabel}`;
  const issues: string[] = [];
  if (report.docOverflowX > 1) issues.push(`[${tag}] docOverflowX=${report.docOverflowX}px`);
  if (report.bodyOverflowX > 1) issues.push(`[${tag}] bodyOverflowX=${report.bodyOverflowX}px`);
  for (const img of report.brokenImages) issues.push(`[${tag}] brokenImg: ${img}`);
  for (const img of report.lowResHeroImages) issues.push(`[${tag}] Gate-T-UltraHD: ${img}`);
  for (const pill of report.pillSprawl) issues.push(`[${tag}] Gate-T-ZeroBBB-Pill: ${pill}`);
  for (const c of report.collapsed) issues.push(`[${tag}] collapsed<28px: ${c}`);
  for (const t of report.truncated) issues.push(`[${tag}] truncated: ${t}`);
  for (const b of report.smallButtons) issues.push(`[${tag}] mobileBtn<44px: ${b}`);
  for (const k of report.narrowQwertyKeys) issues.push(`[${tag}] qwerty<32px: ${k}`);
  for (const cl of report.clippedControls) issues.push(`[${tag}] clippedControl: ${cl}`);
  for (const n of report.nativeInputs) issues.push(`[${tag}] nativeInput: ${n}`);
  return issues;
}

async function assertViewportInvariants(
  page: Page,
  vp: ViewportProfile,
  stateLabel: string,
  options: { checkPrimaryButtons?: boolean; expectNoNativeInputs?: boolean } = {},
): Promise<void> {
  const issues = await collectViewportInvariants(page, vp, stateLabel, options);
  expect(issues, `[${vp.name} :: ${stateLabel}] viewport invariant failures`).toEqual([]);
}

async function checkCrosswordRegressions(page: Page, vp: ViewportProfile): Promise<string[]> {
  const tag = `${vp.name} :: p01-crossword-regression`;
  const issues = await page.evaluate(
    ({ isDesktop }) => {
      const parseRgb = (css: string): [number, number, number, number] | null => {
        const m = css.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?\s*\)/i);
        if (!m) return null;
        return [Number(m[1]), Number(m[2]), Number(m[3]), m[4] !== undefined ? Number(m[4]) : 1];
      };
      const composite = (fg: [number, number, number, number], bg: [number, number, number]): [number, number, number] => {
        const a = fg[3];
        return [
          Math.round(fg[0] * a + bg[0] * (1 - a)),
          Math.round(fg[1] * a + bg[1] * (1 - a)),
          Math.round(fg[2] * a + bg[2] * (1 - a)),
        ];
      };
      const getEffectiveBg = (el: Element): [number, number, number] => {
        const chain: Array<[number, number, number, number]> = [];
        let cur: Element | null = el;
        while (cur) {
          const parsed = parseRgb(window.getComputedStyle(cur).backgroundColor);
          if (parsed && parsed[3] > 0) {
            chain.push(parsed);
            if (parsed[3] >= 0.999) break;
          }
          cur = cur.parentElement;
        }
        let rgb: [number, number, number] = [247, 243, 233];
        for (let i = chain.length - 1; i >= 0; i--) {
          rgb = composite(chain[i], rgb);
        }
        return rgb;
      };
      const toLin = (v: number): number => {
        const c = v / 255;
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      };
      const lum = (r: number, g: number, b: number): number => 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
      const contrastRatio = (c1: [number, number, number], c2: [number, number, number]): number => {
        const l1 = lum(c1[0], c1[1], c1[2]);
        const l2 = lum(c2[0], c2[1], c2[2]);
        return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
      };

      const out: string[] = [];
      const grid = document.querySelector('[role="grid"]');
      if (grid) {
        const gRect = grid.getBoundingClientRect();
        const cells = grid.querySelectorAll('[role="gridcell"]');
        for (const cell of cells) {
          const cRect = cell.getBoundingClientRect();
          if (cRect.right > gRect.right + 1.5) {
            out.push(`RT-101 Grid border overflow: cell.right=${cRect.right.toFixed(1)} > grid.right=${gRect.right.toFixed(1)}`);
            break;
          }
          const bg = getEffectiveBg(cell);
          // Check letter span or cell text contrast
          const letterSpan = Array.from(cell.querySelectorAll('span')).find((s) => /^[A-Z]$/.test((s.textContent || '').trim()));
          const targetEl = letterSpan || cell;
          const txt = (targetEl.textContent || '').trim();
          if (letterSpan || /^[A-Z]$/.test(txt)) {
            const fgParsed = parseRgb(window.getComputedStyle(targetEl).color);
            if (fgParsed) {
              const cr = contrastRatio([fgParsed[0], fgParsed[1], fgParsed[2]], bg);
              if (cr < 4.5) {
                out.push(`RT-101 Unreadable crossword cell '${txt}': effectiveBg=rgb(${bg.join(',')}) fg=${window.getComputedStyle(targetEl).color} contrast=${cr.toFixed(2)}:1 (< 4.5:1)`);
              }
            }
          }
          // Even empty active/word cells must stay warm paper-light (luminance > 0.45), never near-black!
          if (lum(bg[0], bg[1], bg[2]) < 0.45) {
            out.push(`RT-101 Pitch-dark active crossword cell detected: effectiveBg=rgb(${bg.join(',')})`);
          }
        }
      }

      // RT-103: On Desktop, ensure no crossword clue list item clips past its stage host right edge
      if (isDesktop) {
        const host = document.querySelector('.fb-stage-canvas-host');
        if (host) {
          const hRect = host.getBoundingClientRect();
          for (const btn of host.querySelectorAll('button')) {
            if (btn.getAttribute('role') === 'gridcell') continue;
            const r = btn.getBoundingClientRect();
            if (r.width > 0 && r.height > 0 && r.right > hRect.right + 2) {
              out.push(`RT-103 Desktop clue clipped right: "${(btn.textContent || '').trim().slice(0, 24)}" right=${r.right.toFixed(1)} > host.right=${hRect.right.toFixed(1)}`);
              break;
            }
          }
        }
      }
      return out;
    },
    { isDesktop: !vp.isMobile },
  );
  return issues.map((i) => `[${tag}] ${i}`);
}

async function checkInteractiveArtFraming(page: Page, vp: ViewportProfile, label: string): Promise<string[]> {
  // RT-102: Wait past 300ms 3D page flip and verify canvas is neither cropped nor shifted off-center
  await page.waitForTimeout(420);
  const issues = await page.evaluate(() => {
    const out: string[] = [];
    const host = document.querySelector('.fb-stage-canvas-host');
    const canvas = host?.querySelector('canvas');
    if (!host || !canvas) return out;
    const artViewport = canvas.closest('[data-viewport="interactive-paper"]') || host;
    const hRect = host.getBoundingClientRect();
    const vRect = artViewport.getBoundingClientRect();
    const cRect = canvas.getBoundingClientRect();
    if (cRect.width < 40 || cRect.height < 40) {
      out.push(`RT-102 Art canvas collapsed: ${cRect.width.toFixed(1)}x${cRect.height.toFixed(1)}`);
      return out;
    }
    if (cRect.left < hRect.left - 3 || cRect.right > hRect.right + 3 || cRect.top < hRect.top - 3 || cRect.bottom > hRect.bottom + 3) {
      out.push(
        `RT-102 Art canvas cropped outside stage host: canvas=[${cRect.left.toFixed(0)},${cRect.top.toFixed(0)},${cRect.right.toFixed(0)},${cRect.bottom.toFixed(0)}] vs host=[${hRect.left.toFixed(0)},${hRect.top.toFixed(0)},${hRect.right.toFixed(0)},${hRect.bottom.toFixed(0)}]`,
      );
    }
    const leftGap = cRect.left - vRect.left;
    const rightGap = vRect.right - cRect.right;
    if (Math.abs(leftGap - rightGap) > 20) {
      out.push(`RT-102 Art canvas off-center (3D flip sizing drift): leftGap=${leftGap.toFixed(1)}px vs rightGap=${rightGap.toFixed(1)}px`);
    }
    return out;
  });
  return issues.map((i) => `[${vp.name} :: ${label}] ${i}`);
}

async function checkColoringPencilTrayVisibility(page: Page, vp: ViewportProfile): Promise<string[]> {
  // RT-109: On Desktop & Landscape, ALL 8 colored pencils must be 100% visible inside viewport without clipping
  if (vp.name !== 'desktop_1280x800' && vp.name !== 'landscape_844x390') {
    return [];
  }
  const issues = await page.evaluate(() => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const out: string[] = [];
    const slots = document.querySelectorAll('.fb-pencil-slot');
    if (slots.length === 0) {
      out.push('RT-109 No .fb-pencil-slot swatches rendered in Coloring mode');
      return out;
    }
    for (const slot of slots) {
      const r = slot.getBoundingClientRect();
      const label = slot.getAttribute('aria-label') || (slot.textContent || '').trim();
      if (r.left < -1 || r.right > vw + 1 || r.bottom > vh + 1) {
        out.push(`RT-109 Pencil '${label}' clipped/hidden offscreen: rect=[${r.left.toFixed(0)},${r.top.toFixed(0)},${r.right.toFixed(0)},${r.bottom.toFixed(0)}] vs ${vw}x${vh}`);
      }
    }
    return out;
  });
  return issues.map((i) => `[${vp.name} :: p03-coloring-tray] ${i}`);
}

async function runWordSearchAudit(page: Page, vp: ViewportProfile, pageNum: number, violations: string[]): Promise<void> {
  await navigateToPage(page, { testId: `toc-page-${pageNum}`, text: /word search|junk drawer/i });
  await page.waitForTimeout(300);
  violations.push(...(await collectViewportInvariants(page, vp, `p${pageNum}-word-search`)));
  const grid = page.locator('[role="grid"], canvas').first();
  if (await grid.isVisible()) {
    const box = await grid.boundingBox();
    if (box && box.width > 80 && box.height > 80) {
      await page.mouse.move(box.x + box.width * 0.2, box.y + box.height * 0.2);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width * 0.6, box.y + box.height * 0.2, { steps: 6 });
      await page.mouse.up();
      await page.waitForTimeout(200);
    }
  }
  violations.push(...(await collectViewportInvariants(page, vp, `p${pageNum}-word-search-after-drag`)));
  await page.screenshot({ path: `reports/screenshots/${vp.name}_p${pageNum}_word_search.png` });
}

async function runHangmanAudit(page: Page, vp: ViewportProfile, pageNum: number, violations: string[]): Promise<void> {
  await navigateToPage(page, { testId: `toc-page-${pageNum}`, text: /hangman|ringmaster|mooring/i });
  await page.waitForTimeout(300);
  violations.push(...(await collectViewportInvariants(page, vp, `p${pageNum}-hangman`)));
  for (const ch of ['E', 'T', 'A']) {
    const keyBtn = await firstVisible([
      page.locator(`[data-qwerty-key="${ch}"], [data-key="${ch}"]`),
      page.getByRole('button', { name: new RegExp(`^${ch}$`) }),
    ]);
    if (keyBtn && (await keyBtn.isEnabled())) {
      await keyBtn.click();
      await page.waitForTimeout(120);
    }
  }
  violations.push(...(await collectViewportInvariants(page, vp, `p${pageNum}-hangman-after-input`)));
  await page.screenshot({ path: `reports/screenshots/${vp.name}_p${pageNum}_hangman.png` });
}

async function runConnectionsAudit(page: Page, vp: ViewportProfile, pageNum: number, violations: string[]): Promise<void> {
  await navigateToPage(page, { testId: `toc-page-${pageNum}`, text: /connections|lateral link/i });
  await page.waitForTimeout(300);
  violations.push(...(await collectViewportInvariants(page, vp, `p${pageNum}-connections`)));
  const cells = page.locator('[role="gridcell"]');
  const cellCount = await cells.count();
  if (cellCount < 16) {
    violations.push(`[${vp.name} :: p${pageNum}-connections] Expected 16 word tiles, found ${cellCount}`);
  } else {
    for (let i = 0; i < 4; i++) {
      await cells.nth(i).click();
      await page.waitForTimeout(60);
    }
  }
  violations.push(...(await collectViewportInvariants(page, vp, `p${pageNum}-connections-selected`)));
  await page.screenshot({ path: `reports/screenshots/${vp.name}_p${pageNum}_connections.png` });
}

async function runRebusAudit(page: Page, vp: ViewportProfile, pageNum: number, violations: string[]): Promise<void> {
  await navigateToPage(page, { testId: `toc-page-${pageNum}`, text: /rebus|sight-pun/i });
  await page.waitForTimeout(300);
  violations.push(...(await collectViewportInvariants(page, vp, `p${pageNum}-rebus`)));
  for (const ch of ['T', 'H', 'E']) {
    const keyBtn = await firstVisible([
      page.locator(`[data-qwerty-key="${ch}"], [data-key="${ch}"]`),
      page.getByRole('button', { name: new RegExp(`^${ch}$`) }),
    ]);
    if (keyBtn && (await keyBtn.isEnabled())) {
      await keyBtn.click();
      await page.waitForTimeout(70);
    }
  }
  const tabs = page.locator('[role="tablist"][aria-label="Rebus cards"] [role="tab"]');
  if ((await tabs.count()) > 1) {
    await tabs.nth(1).click();
    await page.waitForTimeout(150);
  }
  violations.push(...(await collectViewportInvariants(page, vp, `p${pageNum}-rebus-after-input`)));
  await page.screenshot({ path: `reports/screenshots/${vp.name}_p${pageNum}_rebus.png` });
}

async function runMurdleAudit(page: Page, vp: ViewportProfile, pageNum: number, violations: string[]): Promise<void> {
  await navigateToPage(page, { testId: `toc-page-${pageNum}`, text: /murdle|saffron tart|logic grid/i });
  await page.waitForTimeout(300);
  violations.push(...(await collectViewportInvariants(page, vp, `p${pageNum}-murdle`)));
  // S3-02 guard: catch duplicate "CASE CASE" prefix in context strip
  const ctxLabel = (await page.locator('.fb-context-label').first().textContent()) || '';
  if (/CASE\s+CASE/i.test(ctxLabel)) {
    violations.push(`[${vp.name} :: p${pageNum}-murdle :: S3-02] Duplicate CASE prefix rendered: '${ctxLabel.trim()}'`);
  }
  const gridBtn = page.locator('button[aria-label*="row 1 col 1"]').first();
  if (await gridBtn.isVisible()) {
    await gridBtn.click();
    await page.waitForTimeout(120);
  }
  const accuseTab = page.getByRole('tab', { name: /accuse/i }).first();
  if (await accuseTab.isVisible()) {
    await accuseTab.click();
    await page.waitForTimeout(150);
    violations.push(...(await collectViewportInvariants(page, vp, `p${pageNum}-murdle-accuse`)));
  }
  await page.screenshot({ path: `reports/screenshots/${vp.name}_p${pageNum}_murdle.png` });
}

async function runSudokuAudit(page: Page, vp: ViewportProfile, pageNum: number, violations: string[]): Promise<void> {
  await navigateToPage(page, { testId: `toc-page-${pageNum}`, text: /sudoku/i });
  await page.waitForTimeout(300);
  violations.push(...(await collectViewportInvariants(page, vp, `p${pageNum}-sudoku`)));
  const cells = page.locator('[role="gridcell"]');
  const count = await cells.count();
  if (count < 36) {
    violations.push(`[${vp.name} :: p${pageNum}-sudoku] Expected >= 36 Sudoku gridcells, found ${count}`);
  } else {
    await cells.first().click();
    await page.waitForTimeout(100);
    const digitBtn = await firstVisible([
      page.locator('[data-logic-digit="1"], [data-key="1"]'),
      page.getByRole('button', { name: /^1$/ }),
    ]);
    if (digitBtn) {
      await digitBtn.click();
      await page.waitForTimeout(120);
    }
  }
  violations.push(...(await collectViewportInvariants(page, vp, `p${pageNum}-sudoku-after-input`)));
  await page.screenshot({ path: `reports/screenshots/${vp.name}_p${pageNum}_sudoku.png` });
}

async function runQueensAudit(page: Page, vp: ViewportProfile, pageNum: number, violations: string[]): Promise<void> {
  await navigateToPage(page, { testId: `toc-page-${pageNum}`, text: /queens/i });
  await page.waitForTimeout(300);
  violations.push(...(await collectViewportInvariants(page, vp, `p${pageNum}-queens`)));
  const cells = page.locator('[role="gridcell"]');
  if ((await cells.count()) > 0) {
    await cells.first().click();
    await page.waitForTimeout(100);
    await cells.first().click();
    await page.waitForTimeout(120);
  }
  violations.push(...(await collectViewportInvariants(page, vp, `p${pageNum}-queens-after-tap`)));
  await page.screenshot({ path: `reports/screenshots/${vp.name}_p${pageNum}_queens.png` });
}

async function runCryptogramAudit(page: Page, vp: ViewportProfile, pageNum: number, violations: string[]): Promise<void> {
  await navigateToPage(page, { testId: `toc-page-${pageNum}`, text: /cryptogram|cipher/i });
  await page.waitForTimeout(300);
  violations.push(...(await collectViewportInvariants(page, vp, `p${pageNum}-cryptogram`)));
  const cipherTile = page.locator('button[aria-label^="Cipher "]').first();
  if (await cipherTile.isVisible()) {
    await cipherTile.click();
    await page.waitForTimeout(100);
  }
  const keyE = await firstVisible([
    page.locator('[data-qwerty-key="E"], [data-key="E"]'),
    page.getByRole('button', { name: /^E$/ }),
  ]);
  if (keyE && (await keyE.isEnabled())) {
    await keyE.click();
    await page.waitForTimeout(120);
  }
  violations.push(...(await collectViewportInvariants(page, vp, `p${pageNum}-cryptogram-after-input`)));
  await page.screenshot({ path: `reports/screenshots/${vp.name}_p${pageNum}_cryptogram.png` });
}

async function runClassicCrosswordAudit(page: Page, vp: ViewportProfile, pageNum: number, violations: string[]): Promise<void> {
  await navigateToPage(page, { testId: `toc-page-${pageNum}`, text: /classic crossword|7[x×]7|centerpiece/i });
  await page.waitForTimeout(300);
  violations.push(...(await collectViewportInvariants(page, vp, `p${pageNum}-classic-crossword`)));
  violations.push(...(await checkCrosswordRegressions(page, vp)));
  await page.screenshot({ path: `reports/screenshots/${vp.name}_p${pageNum}_classic_crossword.png` });
}

async function runSpotDiffAudit(page: Page, vp: ViewportProfile, pageNum: number, violations: string[]): Promise<void> {
  await navigateToPage(page, { testId: `toc-page-${pageNum}`, text: /observatory desk|spot the diff|difference/i });
  await page.waitForTimeout(450);
  violations.push(...(await collectViewportInvariants(page, vp, `p${pageNum}-spot-diff`)));
  // Orientation contract: Portrait = Top-vs-Bottom, Landscape/Desktop = Side-by-Side
  const orientErr = await page.evaluate((isPortrait) => {
    const plates = Array.from(document.querySelectorAll('[data-plate="A"], [data-plate="B"], [data-spot-panel]')).filter(
      (el) => el.getBoundingClientRect().width > 40 && el.getBoundingClientRect().height > 40,
    );
    if (plates.length < 2) return `SpotDiff missing dual plates (found ${plates.length})`;
    const rA = plates[0].getBoundingClientRect();
    const rB = plates[1].getBoundingClientRect();
    if (isPortrait && rB.top < rA.bottom - 4) {
      return `SpotDiff Portrait orientation violation: Panel B top=${rB.top.toFixed(0)} < Panel A bottom=${rA.bottom.toFixed(0)} (must stack Top-vs-Bottom)`;
    }
    if (!isPortrait && rB.left < rA.right - 4) {
      return `SpotDiff Landscape/PC orientation violation: Panel B left=${rB.left.toFixed(0)} < Panel A right=${rA.right.toFixed(0)} (must sit Side-by-Side)`;
    }
    return null;
  }, vp.width < vp.height);
  if (orientErr) violations.push(`[${vp.name} :: p${pageNum}-spot-diff] ${orientErr}`);
  await page.screenshot({ path: `reports/screenshots/${vp.name}_p${pageNum}_spot_diff.png` });
}

async function runHiddenPicturesAudit(page: Page, vp: ViewportProfile, pageNum: number, violations: string[]): Promise<void> {
  await navigateToPage(page, { testId: `toc-page-${pageNum}`, text: /hidden picture|hidden object/i });
  await page.waitForTimeout(350);
  violations.push(...(await collectViewportInvariants(page, vp, `p${pageNum}-hidden-pictures`)));
  violations.push(...(await checkInteractiveArtFraming(page, vp, `p${pageNum}-hidden-pictures`)));
  const checklistItems = page.locator('[role="list"][aria-label="Hidden objects checklist"] [role="listitem"]');
  if ((await checklistItems.count()) < 1) {
    violations.push(`[${vp.name} :: p${pageNum}-hidden-pictures] Hidden objects checklist missing or empty`);
  }
  await page.screenshot({ path: `reports/screenshots/${vp.name}_p${pageNum}_hidden_pictures.png` });
}

async function runWordLadderAudit(page: Page, vp: ViewportProfile, pageNum: number, violations: string[]): Promise<void> {
  await navigateToPage(page, { testId: `toc-page-${pageNum}`, text: /word ladder|ladder/i });
  await page.waitForTimeout(300);
  violations.push(...(await collectViewportInvariants(page, vp, `p${pageNum}-word-ladder`)));
  const startRail = page.locator('[aria-label^="Start word "]').first();
  const targetRail = page.locator('[aria-label^="Target word "]').first();
  if (!(await startRail.isVisible()) || !(await targetRail.isVisible())) {
    violations.push(`[${vp.name} :: p${pageNum}-word-ladder] Missing visible Start/Target word ladder rails`);
  }
  for (const ch of ['C', 'A', 'T']) {
    const keyBtn = await firstVisible([
      page.locator(`[data-qwerty-key="${ch}"], [data-key="${ch}"]`),
      page.getByRole('button', { name: new RegExp(`^${ch}$`) }),
    ]);
    if (keyBtn && (await keyBtn.isEnabled())) {
      await keyBtn.click();
      await page.waitForTimeout(80);
    }
  }
  violations.push(...(await collectViewportInvariants(page, vp, `p${pageNum}-word-ladder-after-input`)));
  await page.screenshot({ path: `reports/screenshots/${vp.name}_p${pageNum}_word_ladder.png` });
}

async function runMazeZipAudit(page: Page, vp: ViewportProfile, pageNum: number, violations: string[]): Promise<void> {
  await navigateToPage(page, { testId: `toc-page-${pageNum}`, text: /maze|zip|path/i });
  await page.waitForTimeout(300);
  violations.push(...(await collectViewportInvariants(page, vp, `p${pageNum}-maze-zip`)));
  const board = page.locator('[role="grid"], canvas, svg[data-maze-board]').first();
  if (await board.isVisible()) {
    const box = await board.boundingBox();
    if (!box || box.width < 80 || box.height < 80) {
      violations.push(`[${vp.name} :: p${pageNum}-maze-zip] Maze/Zip board collapsed or too small`);
    } else {
      await page.mouse.move(box.x + box.width * 0.2, box.y + box.height * 0.2);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width * 0.45, box.y + box.height * 0.2, { steps: 5 });
      await page.mouse.move(box.x + box.width * 0.45, box.y + box.height * 0.45, { steps: 5 });
      await page.mouse.up();
      await page.waitForTimeout(180);
    }
  }
  violations.push(...(await collectViewportInvariants(page, vp, `p${pageNum}-maze-zip-after-drag`)));
  await page.screenshot({ path: `reports/screenshots/${vp.name}_p${pageNum}_maze_zip.png` });
}

async function runCodewordAudit(page: Page, vp: ViewportProfile, pageNum: number, violations: string[]): Promise<void> {
  await navigateToPage(page, { testId: `toc-page-${pageNum}`, text: /codeword/i });
  await page.waitForTimeout(300);
  violations.push(...(await collectViewportInvariants(page, vp, `p${pageNum}-codeword`)));
  const cell = page.locator('[role="gridcell"]').first();
  if (await cell.isVisible()) {
    await cell.click();
    await page.waitForTimeout(100);
  }
  const keyE = await firstVisible([
    page.locator('[data-qwerty-key="E"], [data-key="E"]'),
    page.getByRole('button', { name: /^E$/ }),
  ]);
  if (keyE && (await keyE.isEnabled())) {
    await keyE.click();
    await page.waitForTimeout(100);
  }
  violations.push(...(await collectViewportInvariants(page, vp, `p${pageNum}-codeword-after-input`)));
  await page.screenshot({ path: `reports/screenshots/${vp.name}_p${pageNum}_codeword.png` });
}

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

async function openIssueOrToc(page: Page): Promise<void> {
  const openBtn = await firstVisible([
    page.getByTestId('cover-open-button'),
    page.getByTestId('open-issue'),
    page.getByRole('button', { name: /open (issue|volume|book)|resume|start|table of contents|contents/i }),
  ]);
  expect(openBtn, 'Cover screen must provide a visible Open Issue / TOC button').not.toBeNull();
  await openBtn!.click();
  await page.waitForTimeout(250);
}

async function navigateToPage(page: Page, pagePatterns: { testId: string; text: RegExp }): Promise<void> {
  // Open TOC if not already seeing target entry
  const findEntry = async (): Promise<Locator | null> =>
    firstVisible([
      page.getByTestId(pagePatterns.testId),
      page.locator('ol button, li button, [data-page-id], [data-puzzle-id]').filter({ hasText: pagePatterns.text }),
      page.locator('button:not([data-volume-id])').filter({ hasText: pagePatterns.text }),
    ]);

  let entry = await findEntry();
  if (!entry) {
    const tocBtn = await firstVisible([
      page.getByTestId('folio-toc-button'),
      page.getByRole('button', { name: /contents|toc|index|menu/i }),
    ]);
    if (tocBtn) {
      await tocBtn.click();
      await page.waitForTimeout(250);
      entry = await findEntry();
    }
  }
  expect(entry, `Expected reachable TOC/page entry matching ${pagePatterns.text}`).not.toBeNull();
  await entry!.click();
  await page.waitForTimeout(350);
}

test.describe('Shell Baseline Smoke (4 Viewports)', () => {
  for (const vp of VIEWPORTS) {
    test(`${vp.name}: loads cleanly with zero errors, zero overflow, zero collapsed nodes`, async ({ browser }) => {
      const context = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        deviceScaleFactor: vp.deviceScaleFactor,
        isMobile: vp.isMobile,
        hasTouch: vp.hasTouch,
      });
      const page = await context.newPage();
      const errors = attachErrorListeners(page);

      await page.goto('/', { waitUntil: 'networkidle' });
      await expect(page.locator('#root')).toBeVisible();
      await assertViewportInvariants(page, vp, 'initial-boot');
      await page.screenshot({ path: `reports/screenshots/smoke_${vp.name}.png`, fullPage: false });
      assertZeroErrors(errors, `${vp.name} smoke`);

      await context.close();
    });
  }
});

test.describe('Vertical Slice Interactive Torture Suite (4 Viewports)', () => {
  test.setTimeout(90_000);
  for (const vp of VIEWPORTS) {
    test(`${vp.name}: full 5-page walkthrough (incl. Wordle), QWERTY GX-11, dirty-save reload & corrupt storage recovery`, async ({
      browser,
    }) => {
      const context = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        deviceScaleFactor: vp.deviceScaleFactor,
        isMobile: vp.isMobile,
        hasTouch: vp.hasTouch,
      });
      const page = await context.newPage();
      const errors = attachErrorListeners(page);
      const violations: string[] = [];

      await page.goto('/', { waitUntil: 'networkidle' });
      violations.push(...(await collectViewportInvariants(page, vp, 'cover')));
      await page.screenshot({ path: `reports/screenshots/${vp.name}_01_cover.png` });

      // 1. Cover -> Open Issue / TOC
      await openIssueOrToc(page);
      violations.push(...(await collectViewportInvariants(page, vp, 'toc-or-first-page')));
      await page.screenshot({ path: `reports/screenshots/${vp.name}_02_toc.png` });

      // 2. Page 1: Mini Crossword + Custom Paper QWERTY + GX-11 + Dirty-Save Reload + Clean Hub
      await navigateToPage(page, { testId: 'toc-page-1', text: /mini crossword|crossword/i });
      violations.push(...(await collectViewportInvariants(page, vp, 'p01-mini-crossword')));

      // Verify custom QWERTY keys exist and enter letters via custom paper keyboard
      const keyC = await firstVisible([
        page.locator('[data-qwerty-key="C"], [data-key="C"]'),
        page.getByRole('button', { name: /^C$/ }),
      ]);
      const keyA = await firstVisible([
        page.locator('[data-qwerty-key="A"], [data-key="A"]'),
        page.getByRole('button', { name: /^A$/ }),
      ]);
      if (!keyC || !keyA) {
        violations.push(`[${vp.name} :: p01-mini-crossword] Custom Paper QWERTY keys 'C'/'A' missing`);
      } else {
        if (vp.isMobile) {
          const cBox = await keyC.boundingBox();
          if (!cBox) {
            violations.push(`[${vp.name} :: p01-mini-crossword] Key 'C' missing boundingBox`);
          } else {
            if (cBox.height < 44) violations.push(`[${vp.name} :: p01-mini-crossword] Key 'C' height=${cBox.height.toFixed(1)}px (< 44px)`);
            if (cBox.width < 32) violations.push(`[${vp.name} :: p01-mini-crossword] Key 'C' width=${cBox.width.toFixed(1)}px (< 32px GX-11)`);
          }
        }
        await keyC.click();
        await keyA.click();
        await page.waitForTimeout(250);
      }
      violations.push(...(await collectViewportInvariants(page, vp, 'p01-crossword-after-input')));
      violations.push(...(await checkCrosswordRegressions(page, vp)));

      // RT-108: Desktop Tab must step EXACTLY 1 clue forward and Shift+Tab back to original clue
      if (!vp.isMobile) {
        const labelBefore = await page.locator('.fb-context-label').first().textContent();
        await page.keyboard.press('Tab');
        await page.waitForTimeout(120);
        const labelAfterTab = await page.locator('.fb-context-label').first().textContent();
        await page.keyboard.press('Shift+Tab');
        await page.waitForTimeout(120);
        const labelAfterShiftTab = await page.locator('.fb-context-label').first().textContent();
        if (labelBefore && labelAfterTab === labelBefore) {
          violations.push(`[${vp.name} :: RT-108] Tab did not advance clue (stayed '${labelBefore}')`);
        }
        if (labelBefore && labelAfterShiftTab !== labelBefore) {
          violations.push(
            `[${vp.name} :: RT-108] Tab/Shift+Tab mismatch (possible double-fire!): start='${labelBefore}' -> Tab='${labelAfterTab}' -> Shift+Tab='${labelAfterShiftTab}'`,
          );
        }
      }

      await page.screenshot({ path: `reports/screenshots/${vp.name}_03_p01_crossword.png` });

      // Dirty-save persistence across reload
      const savedBeforeReload = await page.evaluate(() => JSON.stringify(window.localStorage));
      if (savedBeforeReload.length <= 2) {
        violations.push(`[${vp.name} :: p01-dirty-save] localStorage did not persist dirty crossword state`);
      }

      await page.reload({ waitUntil: 'networkidle' });
      violations.push(...(await collectViewportInvariants(page, vp, 'after-dirty-reload')));
      const savedAfterReload = await page.evaluate(() => JSON.stringify(window.localStorage));
      if (savedAfterReload !== savedBeforeReload) {
        violations.push(`[${vp.name} :: p01-dirty-save] localStorage changed/lost across reload`);
      }

      // Return to Cover/TOC cleanly and verify zero leaked keyboard
      const tocReturn = await firstVisible([
        page.getByTestId('folio-toc-button'),
        page.getByRole('button', { name: /contents|toc|cover/i }),
      ]);
      if (tocReturn) {
        await tocReturn.click();
        await page.waitForTimeout(250);
        violations.push(...(await collectViewportInvariants(page, vp, 'hub-clean-after-dirty-save')));
      }

      // 3. Page 2: What's Wrong? (Grand Piano)
      await navigateToPage(page, { testId: 'toc-page-2', text: /grand piano|what'?s wrong|maplewood/i });
      violations.push(...(await collectViewportInvariants(page, vp, 'p02-whats-wrong')));
      violations.push(...(await checkInteractiveArtFraming(page, vp, 'p02-whats-wrong')));
      await page.screenshot({ path: `reports/screenshots/${vp.name}_04_p02_whats_wrong.png` });

      // 4. Page 3: Dot-to-Dot & Color Toggle (Clockwork Sun-Moth)
      await navigateToPage(page, { testId: 'toc-page-3', text: /sun-moth|dot[- ]to[- ]dot|greenhouse|connect/i });
      violations.push(...(await collectViewportInvariants(page, vp, 'p03-dot-to-dot')));
      violations.push(...(await checkInteractiveArtFraming(page, vp, 'p03-dot-to-dot')));
      await page.screenshot({ path: `reports/screenshots/${vp.name}_05_p03_dot_to_dot.png` });

      const colorToggle = await firstVisible([
        page.getByTestId('toggle-coloring-mode'),
        page.getByRole('button', { name: /color(ing)?( plate| mode| drawing| now| page)?/i }),
      ]);
      if (!colorToggle) {
        violations.push(`[${vp.name} :: p03-dot-to-dot] No visible Coloring mode toggle button found`);
      } else {
        await colorToggle.click();
        await page.waitForTimeout(350);
        violations.push(...(await collectViewportInvariants(page, vp, 'p03-coloring-mode')));
        violations.push(...(await checkInteractiveArtFraming(page, vp, 'p03-coloring-mode')));
        violations.push(...(await checkColoringPencilTrayVisibility(page, vp)));
        await page.screenshot({ path: `reports/screenshots/${vp.name}_06_p03_coloring.png` });
      }

      // 5. Page 4: Nonogram (Grand Pocket Watch)
      await navigateToPage(page, { testId: 'toc-page-4', text: /nonogram|pocket watch|moka|picture logic/i });
      violations.push(...(await collectViewportInvariants(page, vp, 'p04-nonogram')));
      await page.screenshot({ path: `reports/screenshots/${vp.name}_07_p04_nonogram.png` });

      // 6. Page 5: Wordle (custom QWERTY, zero <input>, GX-11, + live WCAG Ochre-dark-ink check)
      await navigateToPage(page, { testId: 'toc-page-5', text: /wordle|brass stamp|five-letter/i });
      violations.push(...(await collectViewportInvariants(page, vp, 'p05-wordle-initial')));

      const probeGuess = await page.evaluate(async (): Promise<string> => {
        try {
          const mRes = await fetch('./puzzles/vol1/manifest.json');
          if (!mRes.ok) return 'CRANE';
          const manifest = (await mRes.json()) as { pages: Array<{ kind: string; dataUrl: string }> };
          const wPage = manifest.pages.find((p) => p.kind === 'wordle');
          if (!wPage) return 'CRANE';
          const wRes = await fetch(wPage.dataUrl);
          if (!wRes.ok) return 'CRANE';
          const wData = (await wRes.json()) as { entries: Array<{ word: string }>; allowedGuesses: string[] };
          const target = wData.entries[0]?.word ?? '';
          for (const g of wData.allowedGuesses) {
            if (g === target) continue;
            for (let i = 0; i < g.length; i++) {
              if (g[i] !== target[i] && target.includes(g[i])) {
                return g;
              }
            }
          }
          return wData.allowedGuesses[0] ?? 'CRANE';
        } catch {
          return 'CRANE';
        }
      });

      let wordleTyped = true;
      for (const ch of probeGuess) {
        const keyBtn = await firstVisible([
          page.locator(`[data-qwerty-key="${ch}"], [data-key="${ch}"]`),
          page.getByRole('button', { name: new RegExp(`^${ch}$`) }),
        ]);
        if (!keyBtn) {
          violations.push(`[${vp.name} :: p05-wordle] QWERTY key '${ch}' not visible`);
          wordleTyped = false;
          break;
        }
        await keyBtn.click();
      }
      const enterBtn = await firstVisible([
        page.locator('[data-qwerty-key="ENTER"], [data-key="ENTER"], [data-action="ENTER"]'),
        page.getByRole('button', { name: /^enter$|↵|submit/i }),
      ]);
      if (!enterBtn) {
        violations.push(`[${vp.name} :: p05-wordle] ENTER button not visible`);
      } else if (wordleTyped) {
        await enterBtn.click();
        await page.waitForTimeout(1700);
      }
      violations.push(...(await collectViewportInvariants(page, vp, 'p05-wordle-after-guess')));

      const contrastFailures = await page.evaluate(() => {
        const parseRgb = (css: string): [number, number, number, number] | null => {
          const m = css.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?\s*\)/i);
          if (!m) return null;
          return [Number(m[1]), Number(m[2]), Number(m[3]), m[4] !== undefined ? Number(m[4]) : 1];
        };
        const toLin = (v: number): number => {
          const c = v / 255;
          return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
        };
        const lum = (r: number, g: number, b: number): number => 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
        const ratio = (c1: [number, number, number], c2: [number, number, number]): number => {
          const l1 = lum(c1[0], c1[1], c1[2]);
          const l2 = lum(c2[0], c2[1], c2[2]);
          return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
        };

        const failures: string[] = [];
        const checkedEls = new Set<Element>();
        const candidates = document.querySelectorAll(
          '[data-wordle-tile], [data-tile-state], [data-testid*="wordle-tile"], [data-state="present"], [data-state="correct"], [data-state="absent"], main div, main span, button',
        );
        for (const el of candidates) {
          if (checkedEls.has(el)) continue;
          checkedEls.add(el);
          if (el.children.length > 1) continue;
          const text = (el.textContent || '').trim();
          if (!/^[A-Z]$/.test(text)) continue;
          const rect = el.getBoundingClientRect();
          if (rect.width < 20 || rect.height < 20) continue;
          const style = window.getComputedStyle(el);
          if (style.display === 'none' || style.visibility === 'hidden' || parseFloat(style.opacity) < 0.5) continue;
          const bg = parseRgb(style.backgroundColor);
          const fg = parseRgb(style.color);
          if (!bg || !fg || bg[3] < 0.5) continue;
          const cr = ratio([fg[0], fg[1], fg[2]], [bg[0], bg[1], bg[2]]);
          if (cr < 4.5) {
            failures.push(
              `Letter '${text}' (${el.getAttribute('data-state') || el.getAttribute('data-tile-state') || el.tagName.toLowerCase()}) fg=${style.color} bg=${style.backgroundColor} contrast=${cr.toFixed(2)}:1 (< 4.5:1 WCAG AA)`,
            );
          }
        }
        return failures;
      });
      for (const cf of contrastFailures) {
        violations.push(`[${vp.name} :: p05-wordle-wcag] ${cf}`);
      }
      await page.screenshot({ path: `reports/screenshots/${vp.name}_08_p05_wordle.png` });

      // Sprint 2–4 auto-activating checks: automatically sweep every newly registered puzzle page in vol1/manifest.json!
      const manifestPages = await page.evaluate(async (): Promise<Array<{ pageNumber: number; kind: string }>> => {
        try {
          const res = await fetch('./puzzles/vol1/manifest.json');
          if (!res.ok) return [];
          const m = (await res.json()) as { pages: Array<{ pageNumber: number; kind: string }> };
          return m.pages.map((p) => ({ pageNumber: p.pageNumber, kind: p.kind }));
        } catch {
          return [];
        }
      });
      for (const mp of manifestPages) {
        if (mp.pageNumber <= 5) continue;
        if (mp.kind === 'word-search') {
          await runWordSearchAudit(page, vp, mp.pageNumber, violations);
        } else if (mp.kind === 'hangman') {
          await runHangmanAudit(page, vp, mp.pageNumber, violations);
        } else if (mp.kind === 'connections') {
          await runConnectionsAudit(page, vp, mp.pageNumber, violations);
        } else if (mp.kind === 'rebus') {
          await runRebusAudit(page, vp, mp.pageNumber, violations);
        } else if (mp.kind === 'murdle') {
          await runMurdleAudit(page, vp, mp.pageNumber, violations);
        } else if (mp.kind === 'sudoku') {
          await runSudokuAudit(page, vp, mp.pageNumber, violations);
        } else if (mp.kind === 'queens') {
          await runQueensAudit(page, vp, mp.pageNumber, violations);
        } else if (mp.kind === 'cryptogram') {
          await runCryptogramAudit(page, vp, mp.pageNumber, violations);
        } else if (mp.kind === 'classic-crossword') {
          await runClassicCrosswordAudit(page, vp, mp.pageNumber, violations);
        } else if (mp.kind === 'spot-the-difference') {
          await runSpotDiffAudit(page, vp, mp.pageNumber, violations);
        } else if (mp.kind === 'hidden-pictures') {
          await runHiddenPicturesAudit(page, vp, mp.pageNumber, violations);
        } else if (mp.kind === 'word-ladder') {
          await runWordLadderAudit(page, vp, mp.pageNumber, violations);
        } else if (mp.kind === 'maze-zip') {
          await runMazeZipAudit(page, vp, mp.pageNumber, violations);
        } else if (mp.kind === 'codeword') {
          await runCodewordAudit(page, vp, mp.pageNumber, violations);
        }
      }

      // 7. Corrupt localStorage Recovery Test
      await page.evaluate(() => {
        const keys = Object.keys(window.localStorage);
        for (const k of keys) {
          window.localStorage.setItem(k, '{corrupt_redteam_json');
        }
        window.localStorage.setItem('folded-back-save', '{corrupt_redteam_json');
        window.localStorage.setItem('folded_back_v1', '{corrupt_redteam_json');
      });
      await page.reload({ waitUntil: 'networkidle' });
      await expect(page.locator('#root')).toBeVisible();
      violations.push(...(await collectViewportInvariants(page, vp, 'corrupt-storage-recovery')));
      await page.screenshot({ path: `reports/screenshots/${vp.name}_09_recovery.png` });

      const allFailures: string[] = [
        ...errors.httpErrors.map((e) => `[${vp.name}] HTTP_ERROR: ${e}`),
        ...errors.failedRequests.map((e) => `[${vp.name}] REQ_FAILED: ${e}`),
        ...errors.pageErrors.map((e) => `[${vp.name}] PAGE_ERROR: ${e}`),
        ...errors.consoleErrors.map((e) => `[${vp.name}] CONSOLE_ERROR: ${e}`),
        ...violations,
      ];
      expect(allFailures, `[${vp.name}] ALL collected Red-Team failures`).toEqual([]);
      await context.close();
    });
  }
});

test.describe('External Playtester Regressions ([EXT-01]–[EXT-06])', () => {
  test('[EXT-01] Live viewport resize (1280x800 -> 390x844 WITHOUT reload) preserves Wordle QWERTY >=32px & 0px overflow', async ({
    browser,
  }) => {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      deviceScaleFactor: 1,
    });
    const page = await context.newPage();
    const errors = attachErrorListeners(page);

    await page.goto('/', { waitUntil: 'networkidle' });
    await openIssueOrToc(page);
    await navigateToPage(page, { testId: 'toc-page-5', text: /wordle|five-letter|brass stamp/i });
    await page.waitForTimeout(250);

    // Dynamically resize Desktop -> Mobile Portrait WITHOUT reloading!
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(350);

    const resizeCheck = await page.evaluate(() => {
      const vw = window.innerWidth;
      const docOverflowX = document.documentElement.scrollWidth - vw;
      const bodyOverflowX = document.body.scrollWidth - vw;
      const badKeys: string[] = [];
      let foundKeys = 0;
      for (const btn of document.querySelectorAll('button')) {
        const txt = (btn.textContent || '').trim();
        const isLetterKey =
          btn.hasAttribute('data-qwerty-key') ||
          btn.hasAttribute('data-key') ||
          /^[A-Z]$/.test(txt);
        if (!isLetterKey) continue;
        const r = btn.getBoundingClientRect();
        if (r.width <= 0 || r.height <= 0) continue;
        foundKeys += 1;
        if (r.width < 32) badKeys.push(`key '${txt}' w=${r.width.toFixed(1)}px (< 32px)`);
        if (r.height < 44) badKeys.push(`key '${txt}' h=${r.height.toFixed(1)}px (< 44px)`);
        if (r.right > vw + 2 || r.left < -2) {
          badKeys.push(`key '${txt}' clipped horizontally [${r.left.toFixed(0)}..${r.right.toFixed(0)}] vs vw=${vw}`);
        }
      }
      return { docOverflowX, bodyOverflowX, foundKeys, badKeys };
    });

    expect(resizeCheck.foundKeys, '[EXT-01] Wordle QWERTY keys must stay mounted after live resize').toBeGreaterThanOrEqual(26);
    expect(resizeCheck.docOverflowX, '[EXT-01] Zero horizontal doc overflow after live resize').toBeLessThanOrEqual(1);
    expect(resizeCheck.bodyOverflowX, '[EXT-01] Zero horizontal body overflow after live resize').toBeLessThanOrEqual(1);
    expect(resizeCheck.badKeys, '[EXT-01] All Wordle QWERTY keys must remain >=32px wide, >=44px tall & unclipped').toEqual([]);
    assertZeroErrors(errors, '[EXT-01] live resize');
    await context.close();
  });

  test('[EXT-02] & [EXT-03] Wordle tile aria-labels, Clear Page keyboard/Hint survival, and 6-miss Loss never awards SOLVED/100%', async ({
    browser,
  }) => {
    test.setTimeout(60_000);
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
    });
    const page = await context.newPage();
    const errors = attachErrorListeners(page);

    await page.goto('/', { waitUntil: 'networkidle' });
    await openIssueOrToc(page);
    await navigateToPage(page, { testId: 'toc-page-5', text: /wordle|five-letter|brass stamp/i });
    await page.waitForTimeout(250);

    // [EXT-03] Every Wordle gridcell tile must expose a non-empty aria-label
    const tileAria = await page.evaluate(() => {
      const tiles = Array.from(document.querySelectorAll('[role="grid"] [role="gridcell"]'));
      const missing = tiles.filter((t) => !(t.getAttribute('aria-label') || '').trim()).length;
      return { total: tiles.length, missing };
    });
    expect(tileAria.total, '[EXT-03] Expected 30 Wordle tiles').toBeGreaterThanOrEqual(30);
    expect(tileAria.missing, '[EXT-03] Every Wordle tile must have a non-empty aria-label').toBe(0);

    // Fetch target word + 6 distinct valid WRONG guesses from live Wordle JSON
    const wordleMeta = await page.evaluate(async (): Promise<{ target: string; wrongGuesses: string[] }> => {
      const mRes = await fetch('./puzzles/vol1/manifest.json');
      const manifest = (await mRes.json()) as { pages: Array<{ kind: string; dataUrl: string }> };
      const wPage = manifest.pages.find((p) => p.kind === 'wordle');
      if (!wPage) return { target: 'CHIME', wrongGuesses: ['AARGH', 'ABACK', 'ABASE', 'ABATE', 'ABBEY', 'ABBOT'] };
      const wRes = await fetch(wPage.dataUrl);
      const wData = (await wRes.json()) as { entries: Array<{ word: string }>; allowedGuesses: string[] };
      const target = (wData.entries[0]?.word ?? '').toUpperCase();
      return {
        target,
        wrongGuesses: wData.allowedGuesses.filter((w) => w.toUpperCase() !== target).slice(0, 6),
      };
    });
    const wrongGuesses = wordleMeta.wrongGuesses;
    expect(wrongGuesses.length).toBe(6);

    const submitWord = async (word: string) => {
      for (const ch of word) {
        const keyBtn = await firstVisible([
          page.locator(`[data-qwerty-key="${ch}"], [data-key="${ch}"]`),
          page.getByRole('button', { name: new RegExp(`^${ch}$`) }),
        ]);
        expect(keyBtn, `QWERTY key '${ch}' must be visible`).not.toBeNull();
        await keyBtn!.click();
      }
      const enterBtn = await firstVisible([
        page.locator('[data-qwerty-key="ENTER"], [data-key="ENTER"], [data-action="ENTER"]'),
        page.getByRole('button', { name: /^enter$|↵|submit/i }),
      ]);
      expect(enterBtn, 'ENTER button must be visible').not.toBeNull();
      await enterBtn!.click();
      await page.waitForTimeout(1650);
    };

    // Submit 1 guess, then test Reset / Play Again (2-tap safety reset in Page Ribbon)
    await submitWord(wrongGuesses[0]);
    const ribbonTrigger = await firstVisible([
      page.locator('button[aria-label*="page ribbon" i], button[aria-label*="p. 05" i]'),
      page.locator('.fb-folio-page-btn'),
    ]);
    expect(ribbonTrigger, '[EXT-02] Quick Page Ribbon trigger must be visible').not.toBeNull();
    await ribbonTrigger!.click();
    await page.waitForTimeout(200);
    const clearBtn = page.getByRole('button', { name: /clear page|play again|reset page/i }).first();
    await expect(clearBtn, '[EXT-02] Reset / Play Again button must be visible inside Quick Page Ribbon').toBeVisible();
    await clearBtn.click();
    await page.waitForTimeout(120);
    const confirmClear = page.getByRole('button', { name: /tap to clear|tap again to reset/i }).first();
    await expect(confirmClear, '[EXT-02] 2-tap reset confirmation button must appear').toBeVisible();
    await confirmClear.click();
    await page.waitForTimeout(300);

    // [EXT-02] After Clear Page, custom QWERTY keyboard must stay mounted & Hint button must be enabled!
    const keyAfterClear = await firstVisible([
      page.locator('[data-qwerty-key="E"], [data-key="E"]'),
      page.getByRole('button', { name: /^E$/ }),
    ]);
    expect(keyAfterClear, '[EXT-02] Custom QWERTY keyboard must stay mounted after Clear Page').not.toBeNull();
    const hintBtn = page.locator('button[aria-label="Hint"]').first();
    if (await hintBtn.isVisible()) {
      expect(await hintBtn.isDisabled(), '[EXT-02] Hint button must stay enabled after Clear Page').toBe(false);
    }

    // Now exhaust all 6 wrong guesses to trigger a LOSS
    for (const guess of wrongGuesses) {
      await submitWord(guess);
    }

    // [EXT-02] & [NO-SPOILER] Losing 6 guesses MUST NOT mark solved=true/100%, MUST NOT spoil the secret target word, and MUST offer Try Again!
    const lossState = await page.evaluate((secretWord) => {
      const bodyText = document.body.innerText || '';
      const ctxText = (document.querySelector('.fb-context-strip')?.textContent || '').trim();
      const leakedSecret = Boolean(secretWord) && new RegExp(`\\b${secretWord}\\b`, 'i').test(bodyText);
      let savedWordleSolved = false;
      let savedWordleProgress = 0;
      for (let i = 0; i < window.localStorage.length; i++) {
        const raw = window.localStorage.getItem(window.localStorage.key(i) || '') || '';
        try {
          const parsed = JSON.parse(raw) as { puzzles?: Record<string, { solved?: boolean; progressPercent?: number }> };
          const w = parsed?.puzzles?.['p05-wordle'];
          if (w) {
            savedWordleSolved = Boolean(w.solved);
            savedWordleProgress = Number(w.progressPercent || 0);
          }
        } catch {
          // ignore non-JSON keys
        }
      }
      return { ctxText, leakedSecret, savedWordleSolved, savedWordleProgress };
    }, wordleMeta.target);
    expect(lossState.ctxText, '[EXT-02] Wordle 6-miss loss must NOT display SOLVED!').not.toMatch(/\bSOLVED\b/i);
    expect(
      lossState.leakedSecret,
      `[NO-SPOILER] Wordle 6-miss loss must NEVER spoil the secret target word ("${wordleMeta.target}") in the DOM!`,
    ).toBe(false);
    expect(lossState.savedWordleSolved, '[EXT-02] Wordle 6-miss loss must NOT persist solved=true').toBe(false);
    expect(lossState.savedWordleProgress, '[EXT-02] Wordle 6-miss loss must NOT persist 100% progress').toBeLessThan(100);
    const wordleTryAgain = await firstVisible([page.getByRole('button', { name: /try again/i })]);
    expect(wordleTryAgain, '[NO-SPOILER] Wordle loss must offer a visible "Try Again" button').not.toBeNull();
    await wordleTryAgain!.click();
    await page.waitForTimeout(220);
    assertZeroErrors(errors, '[EXT-02/03] Wordle reset & loss integrity');
    await context.close();
  });

  test('[EXT-05] Mini Crossword "Almost! Check Mistakes" flags wrong letter visibly (zero placebo button)', async ({
    browser,
  }) => {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      deviceScaleFactor: 1,
    });
    const page = await context.newPage();
    const errors = attachErrorListeners(page);

    await page.goto('/', { waitUntil: 'networkidle' });
    await openIssueOrToc(page);
    await navigateToPage(page, { testId: 'toc-page-1', text: /mini crossword|crossword/i });
    await page.waitForTimeout(250);

    const gridInfo = await page.evaluate(async () => {
      const res = await fetch('./puzzles/vol1/p01-mini-crossword.json');
      const data = (await res.json()) as { solutionGrid: string[] };
      const cells: Array<{ r: number; c: number; ch: string }> = [];
      for (let r = 0; r < data.solutionGrid.length; r++) {
        for (let c = 0; c < data.solutionGrid[r].length; c++) {
          const ch = data.solutionGrid[r][c];
          if (ch !== '#') cells.push({ r, c, ch });
        }
      }
      return cells;
    });
    expect(gridInfo.length).toBeGreaterThan(10);

    // Fill every white cell cleanly EXCEPT the final cell which receives an intentionally WRONG letter
    const wrongTarget = gridInfo[gridInfo.length - 1];
    const wrongChar = wrongTarget.ch === 'Z' ? 'Q' : 'Z';
    for (let i = 0; i < gridInfo.length; i++) {
      const cell = gridInfo[i];
      const cellBtn = page.locator(`button[role="gridcell"][aria-label^="Row ${cell.r + 1} Column ${cell.c + 1}"]`).first();
      await cellBtn.click();
      await page.keyboard.press(i === gridInfo.length - 1 ? wrongChar : cell.ch);
    }
    await page.waitForTimeout(200);

    const checkBtn = page.getByRole('button', { name: /check mistakes/i }).first();
    await expect(checkBtn, '[EXT-05] "Almost! Check Mistakes" CTA must appear when grid is full with 1 mistake').toBeVisible();

    const wrongCellSel = `button[role="gridcell"][aria-label^="Row ${wrongTarget.r + 1} Column ${wrongTarget.c + 1}"]`;
    const beforeState = await page.locator(wrongCellSel).first().evaluate((el) => {
      const letterSpan = Array.from(el.querySelectorAll('span')).find((s) => /^[A-Z]$/.test((s.textContent || '').trim()));
      return {
        color: letterSpan ? window.getComputedStyle(letterSpan).color : '',
        spanCount: el.querySelectorAll('span').length,
      };
    });

    await checkBtn.click();
    await page.waitForTimeout(250);

    const afterState = await page.locator(wrongCellSel).first().evaluate((el) => {
      const letterSpan = Array.from(el.querySelectorAll('span')).find((s) => /^[A-Z]$/.test((s.textContent || '').trim()));
      return {
        color: letterSpan ? window.getComputedStyle(letterSpan).color : '',
        spanCount: el.querySelectorAll('span').length,
      };
    });

    const feedbackChanged = afterState.color !== beforeState.color || afterState.spanCount > beforeState.spanCount;
    expect(
      feedbackChanged,
      `[EXT-05] Clicking "Almost! Check Mistakes" must visually highlight the wrong letter (before=${JSON.stringify(beforeState)} after=${JSON.stringify(afterState)})`,
    ).toBe(true);
    assertZeroErrors(errors, '[EXT-05] Mini Crossword Check Mistakes');
    await context.close();
  });

  test('[EXT-06] Art Puzzle on-screen +/-/1x zoom controls (>=44px mobile) & wheel-zoom keeps top status strip visible', async ({
    browser,
  }) => {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
    });
    const page = await context.newPage();
    const errors = attachErrorListeners(page);

    await page.goto('/', { waitUntil: 'networkidle' });
    await openIssueOrToc(page);
    await navigateToPage(page, { testId: 'toc-page-2', text: /what'?s wrong|maplewood|grand piano/i });
    await page.waitForTimeout(450);

    const zoomInBtn = await firstVisible([
      page.getByRole('button', { name: /zoom in|^\+$/i }),
      page.locator('button[aria-label*="zoom in" i]'),
    ]);
    const zoomOutBtn = await firstVisible([
      page.getByRole('button', { name: /zoom out|^[−-]$/i }),
      page.locator('button[aria-label*="zoom out" i]'),
    ]);
    const zoomResetBtn = await firstVisible([
      page.locator('button[data-live-zoom]'),
      page.getByRole('button', { name: /reset zoom|zoom at 1\.0x|1(\.0)?[×x]/i }),
      page.locator('button[aria-label*="reset zoom" i], button[aria-label*="zoom at 1" i]'),
    ]);

    expect(zoomInBtn, '[EXT-06] Visible on-screen Zoom In (+) button required on What\'s Wrong?').not.toBeNull();
    expect(zoomOutBtn, '[EXT-06] Visible on-screen Zoom Out (−) button required on What\'s Wrong?').not.toBeNull();
    expect(zoomResetBtn, '[EXT-06] Visible on-screen Zoom Reset (1×) button required on What\'s Wrong?').not.toBeNull();

    for (const [label, btn] of [
      ['Zoom In (+)', zoomInBtn!],
      ['Zoom Out (−)', zoomOutBtn!],
      ['Zoom Reset (1×)', zoomResetBtn!],
    ] as const) {
      const box = await btn.boundingBox();
      expect(box, `[EXT-06] ${label} must have a bounding box`).not.toBeNull();
      expect(box!.height, `[EXT-06] ${label} height must be >= 44px on mobile`).toBeGreaterThanOrEqual(44);
      expect(box!.width, `[EXT-06] ${label} width must be >= 44px on mobile`).toBeGreaterThanOrEqual(44);
    }

    // Tap Zoom In (+) AND dispatch wheel zoom, then verify top status strip stays strictly inside viewport
    await zoomInBtn!.click();
    await page.waitForTimeout(200);
    const canvas = page.locator('.fb-stage-canvas-host canvas').first();
    if (await canvas.isVisible()) {
      const cBox = await canvas.boundingBox();
      if (cBox) {
        await page.mouse.move(cBox.x + cBox.width / 2, cBox.y + cBox.height / 2);
        await page.mouse.wheel(0, -260);
        await page.waitForTimeout(200);
      }
    }

    const bannerBox = await page.locator('.fb-context-strip').first().boundingBox();
    expect(bannerBox, '[EXT-06] Top status strip (.fb-context-strip) must remain visible while zoomed').not.toBeNull();
    expect(bannerBox!.y, '[EXT-06] Top status strip must not scroll off top of viewport while zoomed').toBeGreaterThanOrEqual(-1);
    expect(bannerBox!.height, '[EXT-06] Top status strip must stay uncollapsed (>= 28px) while zoomed').toBeGreaterThanOrEqual(28);
    assertZeroErrors(errors, '[EXT-06] Art puzzle zoom controls & sticky banner');
    await context.close();
  });
});

test.describe('Pass 4 External Playtester Regression Locks', () => {
  for (const cfg of [
    { name: 'portrait_360x660', width: 360, height: 660, minCellPx: 34 },
    { name: 'portrait_390x844', width: 390, height: 844, minCellPx: 38 },
  ]) {
    test(`[P4-01] Nonogram Erase proof & cell size >=${cfg.minCellPx}px on ${cfg.name}`, async ({ browser }) => {
      const context = await browser.newContext({
        viewport: { width: cfg.width, height: cfg.height },
        deviceScaleFactor: 2,
        isMobile: true,
        hasTouch: true,
      });
      const page = await context.newPage();
      const errors = attachErrorListeners(page);

      await page.goto('/', { waitUntil: 'networkidle' });
      await openIssueOrToc(page);
      await navigateToPage(page, { testId: 'toc-page-4', text: /nonogram|pocket watch|moka|picture logic/i });
      await page.waitForTimeout(300);

      // Measure rendered 8x8 Nonogram cell size
      const gridMetrics = await page.evaluate(() => {
        const grids = Array.from(document.querySelectorAll('.fb-stage-canvas-host div')).filter((el) => {
          const st = window.getComputedStyle(el);
          return st.display === 'grid' && el.children.length === 64;
        });
        const gridEl = grids[0];
        if (!gridEl) return null;
        const firstCell = gridEl.children[0].getBoundingClientRect();
        return {
          cellW: firstCell.width,
          cellH: firstCell.height,
          x: firstCell.left + firstCell.width / 2,
          y: firstCell.top + firstCell.height / 2,
          filledCount: Array.from(gridEl.children).filter((c) => c.querySelector('div') !== null).length,
        };
      });
      const p401Failures: string[] = [];
      expect(gridMetrics, `[P4-01 ${cfg.name}] 8x8 Nonogram grid (64 cells) must render`).not.toBeNull();
      if (gridMetrics!.cellW < cfg.minCellPx) {
        p401Failures.push(`[P4-01 ${cfg.name}] Nonogram cell width=${gridMetrics!.cellW.toFixed(1)}px (< ${cfg.minCellPx}px required)`);
      }
      if (gridMetrics!.cellH < cfg.minCellPx) {
        p401Failures.push(`[P4-01 ${cfg.name}] Nonogram cell height=${gridMetrics!.cellH.toFixed(1)}px (< ${cfg.minCellPx}px required)`);
      }

      // Tap cell (0,0) in Fill mode -> assert filled count increases
      await page.mouse.click(gridMetrics!.x, gridMetrics!.y);
      await page.waitForTimeout(150);
      const afterFill = await page.evaluate(() => {
        const gridEl = Array.from(document.querySelectorAll('.fb-stage-canvas-host div')).find(
          (el) => window.getComputedStyle(el).display === 'grid' && el.children.length === 64,
        );
        return gridEl ? gridEl.children[0].querySelector('div') !== null : false;
      });
      if (!afterFill) p401Failures.push(`[P4-01 ${cfg.name}] Tapping cell (0,0) in Fill mode did not fill it`);

      // Tap Erase tool -> assert aria-pressed="true" -> tap cell (0,0) -> assert cleared!
      const eraseBtn = await firstVisible([page.locator('button[data-tool="erase"]')]);
      if (!eraseBtn) {
        p401Failures.push(`[P4-01 ${cfg.name}] Visible Erase tool button missing`);
      } else {
        await eraseBtn.click();
        await page.waitForTimeout(120);
        const pressed = await eraseBtn.getAttribute('aria-pressed');
        if (pressed !== 'true') {
          p401Failures.push(`[P4-01 ${cfg.name}] Erase tool aria-pressed='${pressed}' (expected 'true')`);
        }
        await page.mouse.click(gridMetrics!.x, gridMetrics!.y);
        await page.waitForTimeout(150);
        const afterErase = await page.evaluate(() => {
          const gridEl = Array.from(document.querySelectorAll('.fb-stage-canvas-host div')).find(
            (el) => window.getComputedStyle(el).display === 'grid' && el.children.length === 64,
          );
          return gridEl ? gridEl.children[0].querySelector('div') !== null : true;
        });
        if (afterErase) {
          p401Failures.push(`[P4-01 ${cfg.name}] Tapping filled cell (0,0) with Erase active did NOT clear it to empty`);
        }
      }
      expect(p401Failures, `[P4-01 ${cfg.name}] Nonogram Erase & cell-size failures`).toEqual([]);
      assertZeroErrors(errors, `[P4-01 ${cfg.name}] Nonogram Erase`);
      await context.close();
    });
  }

  test('[P4-02] Dot-to-Dot -> Coloring 2-stage reset, no premature 100%, and PencilTray survives 5 rapid taps', async ({
    browser,
  }) => {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
    });
    const page = await context.newPage();
    const errors = attachErrorListeners(page);

    await page.goto('/', { waitUntil: 'networkidle' });
    await openIssueOrToc(page);
    await navigateToPage(page, { testId: 'toc-page-3', text: /dot[- ]to[- ]dot|sun-moth|greenhouse|connect/i });
    await page.waitForTimeout(400);

    // Switch to Coloring mode
    const colorToggle = await firstVisible([
      page.getByTestId('toggle-coloring-mode'),
      page.getByRole('button', { name: /color(ing)?( plate| mode| drawing| now| page)?|paint your/i }),
    ]);
    expect(colorToggle, '[P4-02] Coloring mode toggle must be visible on Page 3').not.toBeNull();
    await colorToggle!.click();
    await page.waitForTimeout(350);

    const pencilCountBefore = await page.locator('.fb-pencil-slot').count();
    expect(pencilCountBefore, '[P4-02] PencilTray must render 8 colored pencils in Coloring mode').toBeGreaterThanOrEqual(8);

    // Perform 5 rapid taps across the canvas and verify PencilTray stays mounted & visible
    const canvas = page.locator('.fb-stage-canvas-host canvas').first();
    const cBox = await canvas.boundingBox();
    expect(cBox, '[P4-02] Coloring canvas must have a bounding box').not.toBeNull();
    for (let i = 0; i < 5; i++) {
      await page.mouse.click(cBox!.x + cBox!.width * (0.3 + i * 0.1), cBox!.y + cBox!.height * 0.5);
      await page.waitForTimeout(60);
    }
    await page.waitForTimeout(200);

    const visiblePencilsAfter = await page.evaluate(() => {
      return Array.from(document.querySelectorAll('.fb-pencil-slot')).filter((el) => {
        const r = el.getBoundingClientRect();
        return r.width > 10 && r.height > 10;
      }).length;
    });
    expect(
      visiblePencilsAfter,
      '[P4-02] All 8 PencilTray swatches must remain visible after 5 rapid canvas taps',
    ).toBeGreaterThanOrEqual(8);

    // Verify Page 3 is NOT prematurely marked solved/100% before coloring finishes
    const preResetSave = await page.evaluate(() => {
      for (let i = 0; i < window.localStorage.length; i++) {
        const raw = window.localStorage.getItem(window.localStorage.key(i) || '') || '';
        try {
          const parsed = JSON.parse(raw) as { puzzles?: Record<string, { solved?: boolean; progressPercent?: number }> };
          const p3Key = Object.keys(parsed?.puzzles || {}).find((k) => k.startsWith('p03-'));
          if (p3Key && parsed.puzzles) return parsed.puzzles[p3Key];
        } catch {
          // ignore
        }
      }
      return null;
    });
    if (preResetSave) {
      expect(preResetSave.solved, '[P4-02] Page 3 must NOT be prematurely marked solved before coloring completes').not.toBe(
        true,
      );
      expect(
        preResetSave.progressPercent ?? 0,
        '[P4-02] Page 3 must NOT hit 100% before coloring completes',
      ).toBeLessThan(100);
    }

    // Trigger Play Again / Clear Page from Coloring mode -> assert BOTH coloring AND Stage 1 dots reset cleanly back to Dot 1
    const ribbonTrigger = await firstVisible([
      page.locator('button[aria-label*="page ribbon" i], button[aria-label*="p. 03" i]'),
      page.locator('.fb-folio-page-btn'),
    ]);
    expect(ribbonTrigger, '[P4-02] Quick Page Ribbon button must be visible to trigger page reset').not.toBeNull();
    await ribbonTrigger!.click();
    await page.waitForTimeout(200);
    const clearBtn = page.getByRole('button', { name: /clear page|play again|reset page/i }).first();
    await expect(clearBtn, '[P4-02] Play Again / Clear Page button must be visible in Quick Page Ribbon').toBeVisible();
    await clearBtn.click();
    await page.waitForTimeout(120);
    const confirmClear = page.getByRole('button', { name: /tap to clear|tap again to reset/i }).first();
    await expect(confirmClear, '[P4-02] 2-tap reset confirmation button must appear').toBeVisible();
    await confirmClear.click();
    await page.waitForTimeout(350);

    // After Clear Page, Page 3 progress must reset cleanly to 0% and return to Dot 1
    const postReset = await page.evaluate(() => {
      const ctx = (document.querySelector('.fb-context-strip')?.textContent || '').trim();
      let progress = 0;
      for (let i = 0; i < window.localStorage.length; i++) {
        const raw = window.localStorage.getItem(window.localStorage.key(i) || '') || '';
        try {
          const parsed = JSON.parse(raw) as { puzzles?: Record<string, { progressPercent?: number }> };
          const p3Key = Object.keys(parsed?.puzzles || {}).find((k) => k.startsWith('p03-'));
          if (p3Key && parsed.puzzles) progress = Number(parsed.puzzles[p3Key]?.progressPercent || 0);
        } catch {
          // ignore
        }
      }
      return { ctx, progress };
    });
    expect(postReset.progress, '[P4-02] Clear Page from Coloring must reset Page 3 progress to 0%').toBe(0);
    expect(postReset.ctx, '[P4-02] Clear Page from Coloring must return Stage 1 counter to 0% or Dot 1').toMatch(/0\/|0%|dot 1/i);
    assertZeroErrors(errors, '[P4-02] Dot-to-Dot/Coloring 2-stage reset');
    await context.close();
  });

  test('[P4-03] SOLVED! Stamp vs Dog-Ear zero pixel intersection (Pass 27A: Mobile 390x844 Admire Seal & Desktop 1280x800 Margin Stamp)', async ({ browser }) => {
    // Helper to deterministically solve Page 1 Mini Crossword
    const solvePage1Mini = async (page: Page) => {
      await page.goto('/', { waitUntil: 'networkidle' });
      await openIssueOrToc(page);
      await navigateToPage(page, { testId: 'toc-page-1', text: /mini crossword|crossword/i });
      await page.waitForTimeout(250);

      const cells = await page.evaluate(async () => {
        const res = await fetch('./puzzles/vol1/p01-mini-crossword.json');
        const data = (await res.json()) as { solutionGrid: string[] };
        const out: Array<{ r: number; c: number; ch: string }> = [];
        for (let r = 0; r < data.solutionGrid.length; r++) {
          for (let c = 0; c < data.solutionGrid[r].length; c++) {
            if (data.solutionGrid[r][c] !== '#') out.push({ r, c, ch: data.solutionGrid[r][c] });
          }
        }
        return out;
      });

      for (const cell of cells) {
        const cellBtn = page.locator(`button[role="gridcell"][aria-label^="Row ${cell.r + 1} Column ${cell.c + 1}"]`).first();
        await cellBtn.click();
        const keyBtn = await firstVisible([
          page.locator(`[data-qwerty-key="${cell.ch}"], [data-key="${cell.ch}"]`),
          page.getByRole('button', { name: new RegExp(`^${cell.ch}$`) }),
        ]);
        if (keyBtn) await keyBtn.click();
      }
      await page.waitForTimeout(1050);
    };

    // 1. Mobile Portrait 390x844 (Pass 27A universal law): floating .fb-solved-stamp is suppressed (0px^2 dog-ear
    //    collision by construction) while Admire Bar renders the gleaming solved seal cleanly with 0px^2 dog-ear overlap!
    {
      const context = await browser.newContext({
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 2,
        isMobile: true,
        hasTouch: true,
      });
      const page = await context.newPage();
      const errors = attachErrorListeners(page);
      try {
        await solvePage1Mini(page);
        const ribbon = page.locator('.fb-completion-ribbon');
        if ((await ribbon.count()) > 0 && (await ribbon.first().isVisible())) {
          await ribbon.locator('button', { hasText: /Admire Page/i }).click();
          await expect(ribbon).toHaveCount(0, { timeout: 5000 });
        }

        const mobileCheck = await page.evaluate(() => {
          const floatingStamp = document.querySelector('.fb-solved-stamp');
          const admireBar = document.querySelector('.fb-admire-bar');
          const dogEar = document.querySelector('.fb-dogear-btn, .fb-dog-ear');
          let admireOverlap = 0;
          if (admireBar && dogEar) {
            const a = admireBar.getBoundingClientRect();
            const d = dogEar.getBoundingClientRect();
            const ow = Math.max(0, Math.min(a.right, d.right) - Math.max(a.left, d.left));
            const oh = Math.max(0, Math.min(a.bottom, d.bottom) - Math.max(a.top, d.top));
            admireOverlap = ow * oh;
          }
          return {
            hasFloatingStamp: Boolean(floatingStamp),
            hasAdmireBar: Boolean(admireBar),
            admireText: (admireBar?.textContent ?? '').trim(),
            admireOverlap,
          };
        });

        expect(
          mobileCheck.hasFloatingStamp,
          '[P4-03 Mobile 390x844] Pass 27A universal law suppresses floating .fb-solved-stamp on mobile',
        ).toBe(false);
        expect(mobileCheck.hasAdmireBar, '[P4-03 Mobile 390x844] .fb-admire-bar solved seal visible').toBe(true);
        expect(mobileCheck.admireText.length, '[P4-03 Mobile 390x844] .fb-admire-bar renders solved seal copy').toBeGreaterThan(0);
        expect(mobileCheck.admireOverlap, '[P4-03 Mobile 390x844] .fb-admire-bar has 0px^2 overlap with .fb-dogear-btn').toBe(0);
        assertZeroErrors(errors, '[P4-03] Mobile 390x844 solved seal vs Dog-Ear');
      } finally {
        await context.close();
      }
    }

    // 2. Desktop 1280x800: floating .fb-solved-stamp MUST appear upon solving Page 1 and have 0px^2 overlap with .fb-dogear-btn
    {
      const context = await browser.newContext({
        viewport: { width: 1280, height: 800 },
        deviceScaleFactor: 1,
        isMobile: false,
        hasTouch: false,
      });
      const page = await context.newPage();
      const errors = attachErrorListeners(page);
      try {
        await solvePage1Mini(page);
        const overlap = await page.evaluate(() => {
          const stamp = document.querySelector('.fb-solved-stamp');
          const dogEar = document.querySelector('.fb-dogear-btn, .fb-dog-ear');
          if (!stamp) return { hasStamp: false, hasDogEar: Boolean(dogEar), area: -1, stampRect: null, earRect: null };
          const s = stamp.getBoundingClientRect();
          if (!dogEar) return { hasStamp: true, hasDogEar: false, area: 0, stampRect: s, earRect: null };
          const d = dogEar.getBoundingClientRect();
          const ow = Math.max(0, Math.min(s.right, d.right) - Math.max(s.left, d.left));
          const oh = Math.max(0, Math.min(s.bottom, d.bottom) - Math.max(s.top, d.top));
          return {
            hasStamp: true,
            hasDogEar: true,
            area: ow * oh,
            stampRect: { l: s.left, t: s.top, r: s.right, b: s.bottom },
            earRect: { l: d.left, t: d.top, r: d.right, b: d.bottom },
          };
        });

        expect(overlap.hasStamp, '[P4-03 Desktop 1280x800] .fb-solved-stamp must appear upon solving Page 1').toBe(true);
        expect(
          overlap.area,
          `[P4-03 Desktop 1280x800] .fb-solved-stamp must have 0px overlap with .fb-dogear-btn (stamp=${JSON.stringify(overlap.stampRect)} dogEar=${JSON.stringify(overlap.earRect)})`,
        ).toBe(0);
        assertZeroErrors(errors, '[P4-03] Desktop 1280x800 SOLVED stamp vs Dog-Ear');
      } finally {
        await context.close();
      }
    }
  });

  test('[P4-04] "?" How-to-Play button (>=44x44px) opens non-empty visual guide & closes cleanly on puzzle pages', async ({
    browser,
  }) => {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
    });
    const page = await context.newPage();
    const errors = attachErrorListeners(page);

    await page.goto('/', { waitUntil: 'networkidle' });
    await openIssueOrToc(page);

    for (const target of [
      { testId: 'toc-page-1', text: /mini crossword|crossword/i, label: 'Page 1 Crossword' },
      { testId: 'toc-page-4', text: /nonogram|pocket watch|moka|picture logic/i, label: 'Page 4 Nonogram' },
    ]) {
      await navigateToPage(page, target);
      await page.waitForTimeout(250);

      const helpBtn = await firstVisible([page.locator('button[aria-label="How to Play"]')]);
      expect(helpBtn, `[P4-04 ${target.label}] Visible "?" How to Play button must exist`).not.toBeNull();
      const box = await helpBtn!.boundingBox();
      expect(box, `[P4-04 ${target.label}] Help button must have boundingBox`).not.toBeNull();
      expect(box!.width, `[P4-04 ${target.label}] Help button width must be >= 44px`).toBeGreaterThanOrEqual(44);
      expect(box!.height, `[P4-04 ${target.label}] Help button height must be >= 44px`).toBeGreaterThanOrEqual(44);

      await helpBtn!.click();
      await page.waitForTimeout(200);

      const dialog = page.locator('[role="dialog"][aria-label^="How to Play"]').first();
      await expect(dialog, `[P4-04 ${target.label}] How to Play guide sheet must open`).toBeVisible();
      const guideCheck = await dialog.evaluate((el) => {
        const textLen = (el.textContent || '').trim().length;
        const svgs = Array.from(el.querySelectorAll('svg')).filter((s) => {
          const r = s.getBoundingClientRect();
          return r.width >= 40 && r.height >= 24;
        });
        return { textLen, diagramCount: svgs.length };
      });
      expect(guideCheck.textLen, `[P4-04 ${target.label}] How to Play guide must have substantive instructions`).toBeGreaterThan(
        40,
      );
      expect(
        guideCheck.diagramCount,
        `[P4-04 ${target.label}] How to Play guide must include a visual SVG diagram`,
      ).toBeGreaterThanOrEqual(1);

      const closeBtn = page.locator('button[aria-label="Close How to Play"]').first();
      await expect(closeBtn, `[P4-04 ${target.label}] Close How to Play button must be visible`).toBeVisible();
      await closeBtn.click();
      await page.waitForTimeout(180);
      await expect(dialog, `[P4-04 ${target.label}] How to Play sheet must close cleanly`).toBeHidden();
    }

    assertZeroErrors(errors, '[P4-04] How-to-Play sheet');
    await context.close();
  });
});

test.describe('Watchlist & GT-08 Anti-Slop Gates', () => {
  test('[GT-08] & [WL-05] TocSheet zero procedural SVG thumbnails, >=480px <img> per card & zero text collision at 360x660', async ({
    browser,
  }) => {
    const context = await browser.newContext({
      viewport: { width: 360, height: 660 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
    });
    const page = await context.newPage();
    const errors = attachErrorListeners(page);

    await page.goto('/', { waitUntil: 'networkidle' });
    await openIssueOrToc(page);
    await page.waitForTimeout(300);

    const tocCheck = await page.evaluate(() => {
      const cards = Array.from(document.querySelectorAll('.fb-hub-card, [data-testid^="toc-page-"]'));
      const issues: string[] = [];
      for (let i = 0; i < cards.length; i++) {
        const card = cards[i];
        const cardRect = card.getBoundingClientRect();
        const label = (card.textContent || '').trim().slice(0, 28);
        const visual = card.querySelector('.fb-hub-card-visual') || card;

        // GT-08: Zero large/procedural <svg> thumbnail illustrations inside card visual slot
        const bigSvgs = Array.from(visual.querySelectorAll('svg')).filter((s) => {
          const r = s.getBoundingClientRect();
          return r.width >= 36 || r.height >= 36 || s.classList.contains('fb-hub-svg-art');
        });
        if (bigSvgs.length > 0) {
          issues.push(`[GT-08] Card #${i + 1} ("${label}") renders procedural <svg> thumbnail instead of Ultra-HD <img>`);
        }

        // GT-08: Every Gallery card must render a loaded <img> with naturalWidth >= 480
        const imgs = Array.from(visual.querySelectorAll('img'));
        const goodImg = imgs.find((im) => im.complete && im.naturalWidth >= 480);
        if (!goodImg) {
          const got = imgs.map((im) => `${im.getAttribute('src')}(${im.naturalWidth}x${im.naturalHeight})`).join(', ') || 'none';
          issues.push(`[GT-08] Card #${i + 1} ("${label}") missing loaded <img> >= 480px wide (found: ${got})`);
        }

        // WL-05: Zero horizontal overlap or right-edge overflow among text/meta chips inside 360px card
        const metaRow = card.querySelector('.fb-hub-card-meta, .fb-toc-meta, .fb-hub-card-footer');
        if (metaRow) {
          const children = Array.from(metaRow.children).filter((el) => {
            const r = el.getBoundingClientRect();
            return r.width > 0 && r.height > 0;
          });
          for (let a = 0; a < children.length; a++) {
            const rA = children[a].getBoundingClientRect();
            if (rA.right > cardRect.right + 2) {
              issues.push(`[WL-05] Card #${i + 1} meta "${(children[a].textContent || '').trim()}" clips past right edge (${rA.right.toFixed(0)} > ${cardRect.right.toFixed(0)})`);
            }
            for (let b = a + 1; b < children.length; b++) {
              const rB = children[b].getBoundingClientRect();
              const ow = Math.max(0, Math.min(rA.right, rB.right) - Math.max(rA.left, rB.left));
              const oh = Math.max(0, Math.min(rA.bottom, rB.bottom) - Math.max(rA.top, rB.top));
              if (ow * oh > 2) {
                issues.push(`[WL-05] Card #${i + 1} meta overlap between "${(children[a].textContent || '').trim()}" & "${(children[b].textContent || '').trim()}" (${(ow * oh).toFixed(0)}px²)`);
              }
            }
          }
        }
      }
      return { cardCount: cards.length, issues };
    });

    expect(tocCheck.cardCount, '[GT-08] TocSheet must render gallery cards').toBeGreaterThanOrEqual(5);
    expect(tocCheck.issues, '[GT-08/WL-05] TocSheet anti-slop & 360px zero-collision checks').toEqual([]);
    assertZeroErrors(errors, '[GT-08/WL-05] TocSheet');
    await context.close();
  });

  test('[WL-02] True 2-Stage Progress on p.03 (Stage-1 dots complete w/ 0 colored === strictly 50%, never 99%/100%)', async ({
    browser,
  }) => {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
    });
    const page = await context.newPage();
    const errors = attachErrorListeners(page);

    await page.goto('/', { waitUntil: 'networkidle' });
    await openIssueOrToc(page);
    await navigateToPage(page, { testId: 'toc-page-3', text: /dot[- ]to[- ]dot|sun-moth|greenhouse|connect/i });
    await page.waitForTimeout(450);

    // Connect all Stage-1 dots sequentially using exact normalized coordinates from the live Page 3 JSON
    const dotData = await page.evaluate(async () => {
      const mRes = await fetch('./puzzles/vol1/manifest.json');
      const m = (await mRes.json()) as { pages: Array<{ pageNumber: number; puzzleId: string; dataUrl: string }> };
      const p3 = m.pages.find((p) => p.pageNumber === 3);
      if (!p3) return null;
      const dRes = await fetch(p3.dataUrl);
      const d = (await dRes.json()) as { closedLoop?: boolean; dots: Array<{ number: number; x: number; y: number }> };
      return { puzzleId: p3.puzzleId, closedLoop: Boolean(d.closedLoop), dots: d.dots };
    });
    expect(dotData, '[WL-02] Page 3 dot-to-dot data must load').not.toBeNull();

    const canvas = page.locator('.fb-stage-canvas-host canvas').first();
    const cBox = await canvas.boundingBox();
    expect(cBox, '[WL-02] Page 3 canvas must be visible').not.toBeNull();
    const clickSequence = dotData!.closedLoop ? [...dotData!.dots, dotData!.dots[0]] : dotData!.dots;
    for (const dot of clickSequence) {
      await page.mouse.click(cBox!.x + dot.x * cBox!.width, cBox!.y + dot.y * cBox!.height);
      await page.waitForTimeout(20);
    }
    await page.waitForTimeout(450);

    const stage1State = await page.evaluate((pid) => {
      for (let i = 0; i < window.localStorage.length; i++) {
        const raw = window.localStorage.getItem(window.localStorage.key(i) || '') || '';
        try {
          const parsed = JSON.parse(raw) as { puzzles?: Record<string, { solved?: boolean; progressPercent?: number }> };
          if (parsed?.puzzles?.[pid]) return parsed.puzzles[pid];
        } catch {
          // ignore
        }
      }
      return null;
    }, dotData!.puzzleId);

    expect(stage1State, '[WL-02] Page 3 state must persist after Stage-1 completion').not.toBeNull();
    expect(stage1State!.solved, '[WL-02] Completing Stage-1 dots alone must NOT mark puzzle solved=true').toBe(false);
    expect(
      stage1State!.progressPercent,
      '[WL-02] Completing Stage-1 dots with 0 colored regions must report strictly 50% (never 99% or 100%)',
    ).toBe(50);
    assertZeroErrors(errors, '[WL-02] p.03 2-stage progress');
    await context.close();
  });

  test('[WL-03] Wordle evaluated tiles visibly display colorblind stamps (✓ / ◆ / ×)', async ({ browser }) => {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
    });
    const page = await context.newPage();
    const errors = attachErrorListeners(page);

    await page.goto('/', { waitUntil: 'networkidle' });
    await openIssueOrToc(page);
    await navigateToPage(page, { testId: 'toc-page-5', text: /wordle|brass stamp|five-letter/i });
    await page.waitForTimeout(250);

    const guess = await page.evaluate(async () => {
      const mRes = await fetch('./puzzles/vol1/manifest.json');
      const m = (await mRes.json()) as { pages: Array<{ kind: string; dataUrl: string }> };
      const wp = m.pages.find((p) => p.kind === 'wordle');
      if (!wp) return 'CRANE';
      const wRes = await fetch(wp.dataUrl);
      const w = (await wRes.json()) as { allowedGuesses: string[] };
      return w.allowedGuesses[0] || 'CRANE';
    });

    for (const ch of guess) {
      const keyBtn = await firstVisible([
        page.locator(`[data-qwerty-key="${ch}"], [data-key="${ch}"]`),
        page.getByRole('button', { name: new RegExp(`^${ch}$`) }),
      ]);
      if (keyBtn) await keyBtn.click();
    }
    const enterBtn = await firstVisible([
      page.locator('[data-qwerty-key="ENTER"], [data-key="ENTER"], [data-action="ENTER"]'),
      page.getByRole('button', { name: /^enter$|↵|submit/i }),
    ]);
    expect(enterBtn, '[WL-03] ENTER key must be visible').not.toBeNull();
    await enterBtn!.click();
    await page.waitForTimeout(1750);

    const row0Stamps = await page.evaluate(() => {
      const row0 = document.querySelector('[role="grid"] [role="row"]');
      if (!row0) return [];
      return Array.from(row0.querySelectorAll('[role="gridcell"]')).map((cell) => ({
        text: (cell.textContent || '').trim(),
        hasGlyph: /[✓◆×]/.test(cell.textContent || ''),
      }));
    });
    expect(row0Stamps.length, '[WL-03] Expected 5 evaluated tiles in row 0').toBe(5);
    const missingGlyphs = row0Stamps.filter((t) => !t.hasGlyph);
    expect(
      missingGlyphs,
      `[WL-03] Every evaluated Wordle tile must visibly display a colorblind stamp glyph (✓ / ◆ / ×); row0=${JSON.stringify(row0Stamps)}`,
    ).toEqual([]);
    assertZeroErrors(errors, '[WL-03] Wordle colorblind stamps');
    await context.close();
  });

  test('[WL-04] "?" Field Guide universal coverage (Pages 1, 2, 3) + 844x390 & 360x660 zero-clip + above toast z-index', async ({
    browser,
  }) => {
    test.setTimeout(60_000);
    for (const vp of [
      { name: 'landscape_844x390', width: 844, height: 390 },
      { name: 'portrait_360x660', width: 360, height: 660 },
    ]) {
      const context = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        deviceScaleFactor: 2,
        isMobile: true,
        hasTouch: true,
      });
      const page = await context.newPage();
      const errors = attachErrorListeners(page);

      await page.goto('/', { waitUntil: 'networkidle' });
      await openIssueOrToc(page);

      for (const target of [
        { testId: 'toc-page-1', text: /mini crossword|crossword/i, name: 'p01' },
        { testId: 'toc-page-2', text: /grand piano|what'?s wrong|maplewood/i, name: 'p02' },
        { testId: 'toc-page-3', text: /sun-moth|dot[- ]to[- ]dot|greenhouse/i, name: 'p03' },
      ]) {
        await navigateToPage(page, target);
        await page.waitForTimeout(300);

        const helpBtn = await firstVisible([page.locator('button[aria-label="How to Play"]')]);
        expect(helpBtn, `[WL-04 ${vp.name} ${target.name}] "?" How to Play button must be visible`).not.toBeNull();
        await helpBtn!.click();
        await page.waitForTimeout(220);

        const modalMetrics = await page.evaluate(() => {
          const dialog = document.querySelector('[role="dialog"][aria-label^="How to Play"]');
          if (!dialog) return null;
          const rect = dialog.getBoundingClientRect();
          const closeBtn = dialog.querySelector('button[aria-label="Close How to Play"]');
          const closeRect = closeBtn ? closeBtn.getBoundingClientRect() : null;
          // Resolve effective z-index on dialog or its backdrop ancestor
          let modalZ = 0;
          let cur: Element | null = dialog;
          while (cur) {
            const z = parseInt(window.getComputedStyle(cur).zIndex || '0', 10);
            if (!Number.isNaN(z) && z > modalZ) modalZ = z;
            cur = cur.parentElement;
          }
          let maxToastZ = 0;
          for (const t of document.querySelectorAll('.fb-toast, [role="status"], [aria-live="polite"]')) {
            if (dialog.contains(t)) continue;
            const z = parseInt(window.getComputedStyle(t).zIndex || '0', 10);
            if (!Number.isNaN(z) && z > maxToastZ) maxToastZ = z;
          }
          return {
            scrollHeight: dialog.scrollHeight,
            clientHeight: dialog.clientHeight,
            top: rect.top,
            bottom: rect.bottom,
            vh: window.innerHeight,
            closeVisibleInVp: closeRect ? closeRect.bottom <= window.innerHeight + 1 && closeRect.top >= -1 : false,
            modalZ,
            maxToastZ,
          };
        });

        expect(modalMetrics, `[WL-04 ${vp.name} ${target.name}] How to Play dialog must open`).not.toBeNull();
        expect(
          modalMetrics!.scrollHeight,
          `[WL-04 ${vp.name} ${target.name}] How to Play dialog must NOT vertically clip/scroll (sh=${modalMetrics!.scrollHeight} ch=${modalMetrics!.clientHeight})`,
        ).toBeLessThanOrEqual(modalMetrics!.clientHeight + 2);
        expect(
          modalMetrics!.bottom,
          `[WL-04 ${vp.name} ${target.name}] How to Play dialog must fit inside viewport height (${modalMetrics!.vh}px)`,
        ).toBeLessThanOrEqual(modalMetrics!.vh + 1);
        expect(modalMetrics!.closeVisibleInVp, `[WL-04 ${vp.name} ${target.name}] Close button must remain in viewport`).toBe(true);
        expect(
          modalMetrics!.modalZ,
          `[WL-04 ${vp.name} ${target.name}] How to Play modal z-index (${modalMetrics!.modalZ}) must sit strictly above toasts (${modalMetrics!.maxToastZ})`,
        ).toBeGreaterThan(modalMetrics!.maxToastZ);

        const closeBtn = page.locator('button[aria-label="Close How to Play"]').first();
        await closeBtn.click();
        await page.waitForTimeout(180);
      }

      assertZeroErrors(errors, `[WL-04 ${vp.name}] Field Guide`);
      await context.close();
    }
  });

  test('[WL-06] Cover Zero-Seam full-bleed on 390x844 & Zero-Legacy "FOLDED BACK" branding', async ({ browser }) => {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
    });
    const page = await context.newPage();
    const errors = attachErrorListeners(page);

    await page.goto('/', { waitUntil: 'networkidle' });
    await page.waitForTimeout(250);

    const coverAudit = await page.evaluate(() => {
      const bodyText = document.body.innerText || '';
      const coverSection = document.querySelector('section.fb-cover');
      const coverAria = coverSection?.getAttribute('aria-label') || '';
      const stage = document.querySelector('.fb-cover-art-stage') as HTMLElement | null;
      const frame = document.querySelector('.fb-cover-art-frame') as HTMLElement | null;
      const img = document.querySelector('img.fb-cover-art-img') as HTMLImageElement | null;
      const imgRect = img ? img.getBoundingClientRect() : null;
      const stageStyle = stage ? window.getComputedStyle(stage) : null;
      const frameStyle = frame ? window.getComputedStyle(frame) : null;
      const frameBorderPx = frameStyle
        ? (parseFloat(frameStyle.borderTopWidth) || 0) +
          (parseFloat(frameStyle.borderLeftWidth) || 0) +
          (parseFloat(frameStyle.borderRightWidth) || 0)
        : 0;
      const stageBorderPx = stageStyle
        ? (parseFloat(stageStyle.borderTopWidth) || 0) + (parseFloat(stageStyle.borderLeftWidth) || 0)
        : 0;
      return {
        hasGrandMiniature: /THE GRAND MINIATURE/i.test(bodyText),
        hasLegacyFoldedBackText: /FOLDED BACK/i.test(bodyText),
        hasLegacyFoldedBackAria: /FOLDED BACK/i.test(coverAria),
        imgComplete: Boolean(img && img.complete),
        imgNaturalW: img ? img.naturalWidth : 0,
        imgNaturalH: img ? img.naturalHeight : 0,
        imgLeft: imgRect ? imgRect.left : -999,
        imgRight: imgRect ? imgRect.right : 9999,
        imgHeight: imgRect ? imgRect.height : 0,
        hardBorderPx: frameBorderPx + stageBorderPx,
      };
    });

    expect(coverAudit.hasGrandMiniature, '[WL-06] Cover must display "THE GRAND MINIATURE"').toBe(true);
    expect(coverAudit.hasLegacyFoldedBackText, '[WL-06] Cover DOM text must contain ZERO legacy "FOLDED BACK"').toBe(false);
    expect(coverAudit.hasLegacyFoldedBackAria, '[WL-06] Cover aria-label must contain ZERO legacy "FOLDED BACK"').toBe(false);
    expect(coverAudit.imgComplete, '[WL-06] Cover image must finish loading cleanly').toBe(true);
    expect(coverAudit.imgNaturalW, '[WL-06] Cover image must be Ultra-HD >= 1200px').toBeGreaterThanOrEqual(1200);
    expect(coverAudit.imgLeft, '[WL-06] Cover image must not clip past left edge').toBeGreaterThanOrEqual(-1);
    expect(coverAudit.imgRight, '[WL-06] Cover image must not clip past right edge on 390px').toBeLessThanOrEqual(391);
    expect(coverAudit.imgHeight, '[WL-06] Cover art plate must occupy substantial vertical showcase height').toBeGreaterThanOrEqual(300);
    expect(coverAudit.hardBorderPx, '[WL-06] Seamless edge-feathered Cover art stage must have 0px hard box border seam').toBe(0);
    assertZeroErrors(errors, '[WL-06] Cover Zero-Seam & Zero-Legacy');
    await context.close();
  });

  test('[GT-09] True Adult Coloring Book Studio: tactile brushes + Smudger & Blender (>=44px), real pixels, Inside Lines, Undo/Redo & 0px Dog-Ear overlap', async ({
    browser,
  }) => {
    test.setTimeout(75_000);
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
    });
    const page = await context.newPage();
    const errors = attachErrorListeners(page);

    await page.goto('/', { waitUntil: 'networkidle' });
    await openIssueOrToc(page);
    await navigateToPage(page, { testId: 'toc-page-3', text: /sun-moth|dot[- ]to[- ]dot|greenhouse|connect/i });
    await page.waitForTimeout(400);

    // Enter Coloring mode, then switch to Free Color / Studio mode
    const colorToggle = await firstVisible([
      page.getByTestId('toggle-coloring-mode'),
      page.getByRole('button', { name: /paint your|color(ing)?( plate| mode| drawing| now| page)?/i }),
    ]);
    expect(colorToggle, '[GT-09] Coloring mode toggle must be visible on Page 3').not.toBeNull();
    await colorToggle!.click();
    await page.waitForTimeout(350);

    const freeColorBtn = await firstVisible([
      page.getByRole('button', { name: /free\s*color|studio|freehand/i }),
      page.locator('button[data-coloring-mode="free"]'),
    ]);
    expect(freeColorBtn, '[GT-09] Free Color studio toggle must be visible').not.toBeNull();
    await freeColorBtn!.click();
    await page.waitForTimeout(450);

    // 1. Assert Pencil, Crayon, Wash/Marker, Smudger, Blender, Eraser, Inside Lines, Undo, and Redo are visible with >= 44px tap targets
    const requiredTools: Array<[string, Locator[]]> = [
      ['Pencil', [page.locator('button[data-brush="pencil"]'), page.locator('button[aria-label*="pencil" i]'), page.getByRole('button', { name: /pencil/i })]],
      ['Crayon', [page.locator('button[data-brush="crayon"]'), page.locator('button[aria-label*="crayon" i]'), page.getByRole('button', { name: /crayon/i })]],
      ['Wash/Marker', [page.locator('button[data-brush="marker"], button[data-brush="watercolor"]'), page.locator('button[aria-label*="watercolor" i], button[aria-label*="wash" i]'), page.getByRole('button', { name: /wash|marker|watercolor/i })]],
      ['Smudger', [page.locator('button[data-brush="smudger"], button[data-brush="smudge"]'), page.locator('button[aria-label*="smudg" i], button[aria-label*="stump" i]'), page.getByRole('button', { name: /smudg|stump/i })]],
      ['Blender', [page.locator('button[data-brush="blender"], button[data-brush="blend"]'), page.locator('button[aria-label*="colorless" i], button[aria-label*="blender" i]'), page.getByRole('button', { name: /\bblend(er)?\b|colorless/i })]],
      ['Eraser', [page.locator('button[data-brush="eraser"]'), page.locator('button[aria-label*="eraser" i]'), page.getByRole('button', { name: /eraser/i })]],
      ['Inside Lines', [page.locator('button[data-inside-lines]'), page.locator('button[aria-label*="inside lines" i]'), page.getByRole('button', { name: /lines on|inside lines|stay inside/i })]],
      ['Undo', [page.locator('button[aria-label="Undo"]'), page.locator('button[aria-label*="undo" i]'), page.getByRole('button', { name: /undo/i })]],
      ['Redo', [page.locator('button[aria-label="Redo"]'), page.locator('button[aria-label*="redo" i]'), page.getByRole('button', { name: /redo/i })]],
    ];

    const missingOrSmallTools: string[] = [];
    const resolvedTools: Record<string, Locator> = {};
    for (const [label, candidates] of requiredTools) {
      const btn = await firstVisible(candidates);
      if (!btn) {
        missingOrSmallTools.push(`${label}: NOT visible`);
        continue;
      }
      resolvedTools[label] = btn;
      await btn.scrollIntoViewIfNeeded();
      const box = await btn.boundingBox();
      if (!box || box.height < 44 || box.width < 44) {
        missingOrSmallTools.push(`${label}: size=${box ? `${box.width.toFixed(1)}x${box.height.toFixed(1)}` : '0x0'}px (< 44x44px)`);
      }
      if (label === 'Undo' || label === 'Redo') {
        if (box && (box.x < -1 || box.x + box.width > 391 || box.y < -1 || box.y + box.height > 845)) {
          missingOrSmallTools.push(`${label}: clipped outside 390x844 viewport (${JSON.stringify(box)})`);
        }
      }
    }
    expect(missingOrSmallTools, '[GT-09] All 9 Adult Coloring Studio tools (incl. Smudger, Blender, Undo, Redo) must be visible & >= 44x44px').toEqual([]);

    // 2. Assert 0px overlap between top-right Dog-Ear (.fb-dogear-btn) and Studio toolbar / Undo / Redo buttons
    const dogEarOverlaps = await page.evaluate(() => {
      const ear = document.querySelector('.fb-dogear-btn, .fb-dog-ear');
      if (!ear) return [] as string[];
      const eRect = ear.getBoundingClientRect();
      if (eRect.width <= 0 || eRect.height <= 0) return [] as string[];
      const hits: string[] = [];
      const buttons = document.querySelectorAll(
        '[role="toolbar"] button, button[aria-label="Undo"], button[aria-label="Redo"]',
      );
      for (const btn of Array.from(buttons)) {
        const r = btn.getBoundingClientRect();
        if (r.width <= 0 || r.height <= 0) continue;
        const ow = Math.max(0, Math.min(r.right, eRect.right) - Math.max(r.left, eRect.left));
        const oh = Math.max(0, Math.min(r.bottom, eRect.bottom) - Math.max(r.top, eRect.top));
        if (ow * oh > 0.5) {
          const name = (btn.getAttribute('aria-label') || btn.textContent || '').trim();
          hits.push(`"${name}" overlaps Dog-Ear by ${(ow * oh).toFixed(1)}px²`);
        }
      }
      return hits;
    });
    expect(dogEarOverlaps, '[GT-09] Studio toolbar & Undo/Redo must have 0px² overlap with .fb-dogear-btn on 390x844').toEqual([]);

    // 3. Locate two distinct neighboring regions (regionA & regionB) directly from the live Page 3 regionMap PNG
    const regionTargets = await page.evaluate(async () => {
      const mRes = await fetch('./puzzles/vol1/manifest.json');
      const m = (await mRes.json()) as { pages: Array<{ pageNumber: number; dataUrl: string }> };
      const p3 = m.pages.find((p) => p.pageNumber === 3);
      if (!p3) return null;
      const dRes = await fetch(p3.dataUrl);
      const d = (await dRes.json()) as {
        coloringPlate?: { regionMapUrl?: string };
        regionMapUrl?: string;
      };
      const mapUrl = d.coloringPlate?.regionMapUrl || d.regionMapUrl;
      if (!mapUrl) return null;

      const img = new Image();
      img.crossOrigin = 'anonymous';
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('Failed to load regionMapUrl'));
        img.src = mapUrl;
      });
      const off = document.createElement('canvas');
      off.width = img.naturalWidth;
      off.height = img.naturalHeight;
      const octx = off.getContext('2d', { willReadFrequently: true });
      if (!octx) return null;
      octx.drawImage(img, 0, 0);
      const data = octx.getImageData(0, 0, off.width, off.height).data;
      const idAt = (x: number, y: number): number => {
        const px = Math.max(0, Math.min(off.width - 1, Math.round(x)));
        const py = Math.max(0, Math.min(off.height - 1, Math.round(y)));
        const idx = (py * off.width + px) * 4;
        if (data[idx + 3] < 200) return 0;
        const r = data[idx];
        const g = data[idx + 1];
        const b = data[idx + 2];
        if (r === 0 && g === 0 && b === 0) return 0;
        return (r << 16) | (g << 8) | b;
      };
      const hasSolidPatch = (cx: number, cy: number, rad: number, targetId: number): boolean => {
        if (targetId <= 0) return false;
        for (let dy = -rad; dy <= rad; dy += 4) {
          for (let dx = -rad; dx <= rad; dx += 4) {
            if (idAt(cx + dx, cy + dy) !== targetId) return false;
          }
        }
        return true;
      };

      // Find two solid interior spots in Region A + a nearby solid interior spot in distinct Region B
      const pointsByRegion = new Map<number, Array<{ x: number; y: number }>>();
      const step = Math.max(12, Math.floor(off.width / 42));
      for (let y = Math.floor(off.height * 0.2); y < Math.floor(off.height * 0.8); y += step) {
        for (let x = Math.floor(off.width * 0.15); x < Math.floor(off.width * 0.85); x += step) {
          const rid = idAt(x, y);
          if (rid > 0 && hasSolidPatch(x, y, 10, rid)) {
            const arr = pointsByRegion.get(rid) || [];
            arr.push({ x, y });
            pointsByRegion.set(rid, arr);
          }
        }
      }

      // Sort largest open regions first so regionA is ALWAYS a wide broad pane (never a concave sliver!)
      const entries = Array.from(pointsByRegion.entries())
        .filter(([, pts]) => pts.length >= 3)
        .sort((a, b) => b[1].length - a[1].length);
      for (const [ridA, ptsA] of entries) {
        const a1 = ptsA[0];
        // Pick an adjacent interior point inside the same broad pane (nearby so drag stays strictly inside regionA!)
        const a2 =
          ptsA.find((p) => {
            const dPx = Math.hypot(p.x - a1.x, p.y - a1.y);
            return dPx >= off.width * 0.03 && dPx <= off.width * 0.14;
          }) || ptsA[Math.min(2, ptsA.length - 1)];
        if (Math.hypot(a2.x - a1.x, a2.y - a1.y) < off.width * 0.025) continue;
        for (const [ridB, ptsB] of entries) {
          if (ridB === ridA) continue;
          const bPt = ptsB.find((p) => {
            const dPx = Math.hypot(p.x - a1.x, p.y - a1.y);
            return dPx >= off.width * 0.05 && dPx <= off.width * 0.25;
          });
          if (bPt) {
            return {
              nxA1: a1.x / off.width,
              nyA1: a1.y / off.height,
              nxA2: a2.x / off.width,
              nyA2: a2.y / off.height,
              nxB: bPt.x / off.width,
              nyB: bPt.y / off.height,
            };
          }
        }
      }
      return null;
    });
    expect(regionTargets, '[GT-09] Must resolve valid adjacent regions A & B from Page 3 regionMap').not.toBeNull();

    // Ensure Inside Lines is strictly ON
    const insideLinesBtn = resolvedTools['Inside Lines'];
    if ((await insideLinesBtn.getAttribute('aria-pressed')) !== 'true') {
      await insideLinesBtn.click();
      await page.waitForTimeout(120);
    }

    const canvas = page.locator('.fb-stage-canvas-host canvas').first();
    const cBox = await canvas.boundingBox();
    expect(cBox, '[GT-09] Coloring studio canvas must be visible').not.toBeNull();

    const sampleRegionBuffer = async (nxB: number, nyB: number) =>
      page.evaluate(
        ({ bx, by, ax1, ay1, ax2, ay2 }) => {
          const canvases = Array.from(document.querySelectorAll('.fb-stage-canvas-host canvas')) as HTMLCanvasElement[];
          const cvs = canvases[0] || null;
          if (!cvs) return { ok: false, canvasCount: 0, filter: '', data: [] as number[], neighborAlpha: 255 };
          const ctx = cvs.getContext('2d');
          if (!ctx) return { ok: false, canvasCount: canvases.length, filter: '', data: [] as number[], neighborAlpha: 255 };
          const out: number[] = [];
          const pad = Math.round(cvs.width * 0.08);
          const minX = Math.max(0, Math.floor(Math.min(ax1, ax2) * cvs.width) - pad);
          const maxX = Math.min(cvs.width - 1, Math.ceil(Math.max(ax1, ax2) * cvs.width) + pad);
          const minY = Math.max(0, Math.floor(Math.min(ay1, ay2) * cvs.height) - pad);
          const maxY = Math.min(cvs.height - 1, Math.ceil(Math.max(ay1, ay2) * cvs.height) + pad);
          const img = ctx.getImageData(0, 0, cvs.width, cvs.height).data;
          // Dense stride-4 sample inside the active stroke ROI so Smudge & Blender pixel changes are caught 100% deterministically
          for (let y = minY; y <= maxY; y += 4) {
            for (let x = minX; x <= maxX; x += 4) {
              const idx = (y * cvs.width + x) * 4;
              out.push(img[idx], img[idx + 1], img[idx + 2], img[idx + 3]);
            }
          }
          const bpx = Math.max(0, Math.min(cvs.width - 1, Math.round(bx * cvs.width)));
          const bpy = Math.max(0, Math.min(cvs.height - 1, Math.round(by * cvs.height)));
          const neighborAlpha = img[(bpy * cvs.width + bpx) * 4 + 3];
          return {
            ok: true,
            canvasCount: canvases.length,
            filter: window.getComputedStyle(cvs).filter || 'none',
            data: out,
            neighborAlpha,
          };
        },
        {
          bx: nxB,
          by: nyB,
          ax1: regionTargets!.nxA1,
          ay1: regionTargets!.nyA1,
          ax2: regionTargets!.nxA2,
          ay2: regionTargets!.nyA2,
        },
      );

    const countPixelDeltas = (a: number[], b: number[], threshold = 10): number => {
      let changed = 0;
      for (let i = 0; i < Math.min(a.length, b.length); i += 4) {
        const diff =
          Math.abs(a[i] - b[i]) +
          Math.abs(a[i + 1] - b[i + 1]) +
          Math.abs(a[i + 2] - b[i + 2]) +
          Math.abs(a[i + 3] - b[i + 3]);
        if (diff > threshold) changed += 1;
      }
      return changed;
    };

    const dragNormalized = async (x1: number, y1: number, x2: number, y2: number, steps = 12) => {
      await page.mouse.move(cBox!.x + cBox!.width * x1, cBox!.y + cBox!.height * y1);
      await page.mouse.down();
      await page.mouse.move(cBox!.x + cBox!.width * x2, cBox!.y + cBox!.height * y2, { steps });
      await page.mouse.up();
      await page.waitForTimeout(180);
    };

    const initialBuf = await sampleRegionBuffer(regionTargets!.nxB, regionTargets!.nyB);
    expect(initialBuf.ok, '[GT-09] Studio paint canvas must expose readable 2D pixel buffer').toBe(true);
    const baselineCanvasCount = initialBuf.canvasCount;

    // 4. Paint with Crayon inside Region A, dragging deliberately across border into Region B -> verify real stroke + Inside Lines + Undo/Redo
    await resolvedTools['Crayon'].scrollIntoViewIfNeeded();
    await resolvedTools['Crayon'].click();
    await page.waitForTimeout(100);
    const midAx = (regionTargets!.nxA1 + regionTargets!.nxA2) / 2;
    const midAy = (regionTargets!.nyA1 + regionTargets!.nyA2) / 2;
    await dragNormalized(regionTargets!.nxA1, regionTargets!.nyA1, regionTargets!.nxB, regionTargets!.nyB, 14);

    const afterCrayon = await sampleRegionBuffer(regionTargets!.nxB, regionTargets!.nyB);
    const crayonDelta = countPixelDeltas(initialBuf.data, afterCrayon.data);
    expect(crayonDelta, '[GT-09] Crayon stroke must paint real canvas RGBA pixels').toBeGreaterThan(0);
    expect(afterCrayon.neighborAlpha, '[GT-09] Inside Lines ON must prevent Crayon bleed into neighbor Region B').toBe(0);

    // Undo then Redo proof
    await resolvedTools['Undo'].click();
    await page.waitForTimeout(200);
    const afterUndo = await sampleRegionBuffer(regionTargets!.nxB, regionTargets!.nyB);
    expect(
      countPixelDeltas(initialBuf.data, afterUndo.data),
      '[GT-09] Undo must cleanly reverse the painted stroke',
    ).toBeLessThan(crayonDelta);

    await resolvedTools['Redo'].click();
    await page.waitForTimeout(200);
    const afterRedo = await sampleRegionBuffer(regionTargets!.nxB, regionTargets!.nyB);
    expect(
      countPixelDeltas(afterUndo.data, afterRedo.data),
      '[GT-09] Redo must cleanly restore the undone stroke',
    ).toBeGreaterThan(0);

    // Paint a second contrasting swatch on the A2 side of Region A so Smudger & Blender have two live pigments to blend
    const pigmentSwatches = page.locator('button[role="radio"][aria-label*="pigment" i], .fb-pencil-slot');
    if ((await pigmentSwatches.count()) >= 3) {
      await pigmentSwatches.nth(2).click();
      await page.waitForTimeout(100);
    }
    await dragNormalized(regionTargets!.nxA2, regionTargets!.nyA2, midAx, midAy, 10);

    // 5. Real SMUDGER (Paper Blending Stump) canvas pixel proof + zero placebo overlays + Inside Lines obedience
    const beforeSmudge = await sampleRegionBuffer(regionTargets!.nxB, regionTargets!.nyB);
    await resolvedTools['Smudger'].scrollIntoViewIfNeeded();
    await resolvedTools['Smudger'].click();
    await page.waitForTimeout(120);
    await dragNormalized(regionTargets!.nxA1, regionTargets!.nyA1, regionTargets!.nxA2, regionTargets!.nyA2, 14);
    await dragNormalized(regionTargets!.nxA1, regionTargets!.nyA1, regionTargets!.nxB, regionTargets!.nyB, 12);

    const afterSmudge = await sampleRegionBuffer(regionTargets!.nxB, regionTargets!.nyB);
    const smudgeDelta = countPixelDeltas(beforeSmudge.data, afterSmudge.data, 6);
    expect(smudgeDelta, '[GT-09] Smudger must modify real canvas RGBA pixels (zero placebo tool)').toBeGreaterThan(0);
    expect(afterSmudge.canvasCount, '[GT-09] Smudger must NOT inject placebo overlay canvases').toBe(baselineCanvasCount);
    expect(afterSmudge.filter, '[GT-09] Smudger must NOT use CSS blur filter placebo').toBe('none');
    expect(afterSmudge.neighborAlpha, '[GT-09] Smudger must strictly respect Inside Lines (0 bleed into Region B)').toBe(0);

    // 6. Real BLENDER (Colorless Blender Marker) canvas pixel proof + zero placebo overlays + Inside Lines obedience
    const beforeBlend = await sampleRegionBuffer(regionTargets!.nxB, regionTargets!.nyB);
    await resolvedTools['Blender'].scrollIntoViewIfNeeded();
    await resolvedTools['Blender'].click();
    await page.waitForTimeout(120);
    await dragNormalized(regionTargets!.nxA2, regionTargets!.nyA2, regionTargets!.nxA1, regionTargets!.nyA1, 14);
    await dragNormalized(regionTargets!.nxA1, regionTargets!.nyA1, regionTargets!.nxB, regionTargets!.nyB, 12);

    const afterBlend = await sampleRegionBuffer(regionTargets!.nxB, regionTargets!.nyB);
    const blendDelta = countPixelDeltas(beforeBlend.data, afterBlend.data, 4);
    expect(blendDelta, '[GT-09] Blender must modify real canvas RGBA pixels (zero placebo tool)').toBeGreaterThan(0);
    expect(afterBlend.canvasCount, '[GT-09] Blender must NOT inject placebo overlay canvases').toBe(baselineCanvasCount);
    expect(afterBlend.filter, '[GT-09] Blender must NOT use CSS blur filter placebo').toBe('none');
    expect(afterBlend.neighborAlpha, '[GT-09] Blender must strictly respect Inside Lines (0 bleed into Region B)').toBe(0);

    // 7. Capture live proof of DeepCoder's Prismacolor/Crayon/Smudger/Blender strokes + verify touch-reticle DOM mount (pointerEvents:none)
    const reticleMeta = await page.evaluate(() => {
      const el = document.querySelector('[data-touch-reticle]') as HTMLElement | null;
      if (!el) return null;
      const cs = window.getComputedStyle(el);
      return {
        state: el.getAttribute('data-touch-reticle'),
        pointerEvents: cs.pointerEvents,
        hasCanvas: Boolean(el.querySelector('canvas')),
      };
    });
    expect(reticleMeta, '[GT-09] Touch precision loupe ([data-touch-reticle]) must be mounted').not.toBeNull();
    expect(reticleMeta!.pointerEvents, '[GT-09] Touch loupe must never block input (pointer-events: none)').toBe('none');
    expect(reticleMeta!.hasCanvas, '[GT-09] Touch loupe must contain its magnified lens canvas').toBe(true);

    await page.screenshot({ path: 'reports/sprint2-proofs/portrait_390x844_p03_studio_brushes_proof.png' });

    assertZeroErrors(errors, '[GT-09] True Adult Coloring Book Studio (Smudger + Blender + Undo/Redo)');
    await context.close();
  });

  test('[P0-UNDO-REDO-ADMIRE] Always-visible >=44px Undo/Redo on Crossword, Nonogram & Dot-to-Dot + Page 3 Admire Page zero-trap reset flow', async ({
    browser,
  }) => {
    test.setTimeout(90_000);
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
    });
    const page = await context.newPage();
    const errors = attachErrorListeners(page);

    const assertVisibleUndoRedo = async (label: string) => {
      const undoBtn = await firstVisible([
        page.locator('button[aria-label="Undo"]'),
        page.getByRole('button', { name: /undo/i }),
      ]);
      const redoBtn = await firstVisible([
        page.locator('button[aria-label="Redo"]'),
        page.getByRole('button', { name: /redo/i }),
      ]);
      expect(undoBtn, `[P0-UNDO-REDO-ADMIRE ${label}] Always-visible Undo button must be mounted (not buried in dropdown)`).not.toBeNull();
      expect(redoBtn, `[P0-UNDO-REDO-ADMIRE ${label}] Always-visible Redo button must be mounted (not buried in dropdown)`).not.toBeNull();
      const uBox = await undoBtn!.boundingBox();
      const rBox = await redoBtn!.boundingBox();
      expect(uBox && uBox.width >= 44 && uBox.height >= 44, `[P0-UNDO-REDO-ADMIRE ${label}] Undo must be >=44x44px (got ${JSON.stringify(uBox)})`).toBe(true);
      expect(rBox && rBox.width >= 44 && rBox.height >= 44, `[P0-UNDO-REDO-ADMIRE ${label}] Redo must be >=44x44px (got ${JSON.stringify(rBox)})`).toBe(true);
      return { undoBtn: undoBtn!, redoBtn: redoBtn! };
    };

    // 1. Page 1 (Mini Crossword): Always-visible >=44x44px Undo & Redo work end-to-end
    await page.goto('/', { waitUntil: 'networkidle' });
    await openIssueOrToc(page);
    await navigateToPage(page, { testId: 'toc-page-1', text: /mini crossword|crossword/i });
    await page.waitForTimeout(300);

    const cwTools = await assertVisibleUndoRedo('Mini Crossword');
    const firstWhiteCell = page.locator('button[role="gridcell"]').first();
    await firstWhiteCell.click();
    const keyA = await firstVisible([
      page.locator('[data-qwerty-key="A"], [data-key="A"]'),
      page.getByRole('button', { name: /^A$/ }),
    ]);
    expect(keyA, '[P0-UNDO-REDO-ADMIRE Mini Crossword] Paper keyboard A key must be visible').not.toBeNull();
    await keyA!.click();
    await page.waitForTimeout(150);
    expect(await firstWhiteCell.textContent(), '[P0-UNDO-REDO-ADMIRE Mini Crossword] Cell should contain typed A').toContain('A');

    await cwTools.undoBtn.click();
    await page.waitForTimeout(150);
    expect(await firstWhiteCell.textContent(), '[P0-UNDO-REDO-ADMIRE Mini Crossword] Undo must clear typed letter').not.toContain('A');

    await cwTools.redoBtn.click();
    await page.waitForTimeout(150);
    expect(await firstWhiteCell.textContent(), '[P0-UNDO-REDO-ADMIRE Mini Crossword] Redo must restore undone letter').toContain('A');

    // 2. Page 4 (8x8 Nonogram): Always-visible >=44x44px Undo & Redo work end-to-end
    await navigateToPage(page, { testId: 'toc-page-4', text: /nonogram|pocket watch|picture logic/i });
    await page.waitForTimeout(300);

    const nonoTools = await assertVisibleUndoRedo('8x8 Nonogram');
    const cell0Pos = await page.evaluate(() => {
      const gridEl = Array.from(document.querySelectorAll('.fb-stage-canvas-host div')).find(
        (el) => window.getComputedStyle(el).display === 'grid' && el.children.length === 64,
      );
      if (!gridEl) return null;
      const r = gridEl.children[0].getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    });
    expect(cell0Pos, '[P0-UNDO-REDO-ADMIRE Nonogram] Cell (0,0) must render').not.toBeNull();
    const isCell0Filled = () =>
      page.evaluate(() => {
        const gridEl = Array.from(document.querySelectorAll('.fb-stage-canvas-host div')).find(
          (el) => window.getComputedStyle(el).display === 'grid' && el.children.length === 64,
        );
        return gridEl ? gridEl.children[0].querySelector('div') !== null : false;
      });

    await page.mouse.click(cell0Pos!.x, cell0Pos!.y);
    await page.waitForTimeout(150);
    expect(await isCell0Filled(), '[P0-UNDO-REDO-ADMIRE Nonogram] Tapping cell (0,0) must fill it').toBe(true);

    await nonoTools.undoBtn.click();
    await page.waitForTimeout(150);
    expect(await isCell0Filled(), '[P0-UNDO-REDO-ADMIRE Nonogram] Undo must clear cell (0,0)').toBe(false);

    await nonoTools.redoBtn.click();
    await page.waitForTimeout(150);
    expect(await isCell0Filled(), '[P0-UNDO-REDO-ADMIRE Nonogram] Redo must re-fill cell (0,0)').toBe(true);

    // 3. Page 3 (Dot-to-Dot -> Stage 2 -> Admire Page): Zero-Trap Proof!
    await navigateToPage(page, { testId: 'toc-page-3', text: /sun-moth|dot[- ]to[- ]dot|greenhouse|connect/i });
    await page.waitForTimeout(400);

    await assertVisibleUndoRedo('Dot-to-Dot Stage 1');

    const p3Meta = await page.evaluate(async () => {
      const mRes = await fetch('./puzzles/vol1/manifest.json');
      const m = (await mRes.json()) as { pages: Array<{ pageNumber: number; puzzleId: string; dataUrl: string }> };
      const p3 = m.pages.find((p) => p.pageNumber === 3);
      if (!p3) return null;
      const dRes = await fetch(p3.dataUrl);
      const d = (await dRes.json()) as { closedLoop?: boolean; dots: Array<{ number: number; x: number; y: number }> };
      return { puzzleId: p3.puzzleId, closedLoop: Boolean(d.closedLoop), dots: d.dots };
    });
    expect(p3Meta, '[P0-UNDO-REDO-ADMIRE Page 3] Dot-to-Dot JSON must load').not.toBeNull();

    const readP3Save = () =>
      page.evaluate((pid) => {
        for (let i = 0; i < window.localStorage.length; i++) {
          const raw = window.localStorage.getItem(window.localStorage.key(i) || '') || '';
          try {
            const parsed = JSON.parse(raw) as {
              puzzles?: Record<
                string,
                {
                  solved?: boolean;
                  progressPercent?: number;
                  data?: { connectedCount?: number; dotsCompleted?: boolean; phase?: string };
                }
              >;
            };
            if (parsed?.puzzles?.[pid]) return parsed.puzzles[pid];
          } catch {
            // ignore
          }
        }
        return null;
      }, p3Meta!.puzzleId);

    // Complete Stage 1 dots (including closing loop back to Dot 1 when closedLoop=true)
    const dotCanvas = page.locator('.fb-stage-canvas-host canvas').first();
    const dBox = await dotCanvas.boundingBox();
    expect(dBox, '[P0-UNDO-REDO-ADMIRE Page 3] Stage 1 canvas must render').not.toBeNull();
    const dotSeq = p3Meta!.closedLoop ? [...p3Meta!.dots, p3Meta!.dots[0]] : p3Meta!.dots;
    for (const dot of dotSeq) {
      await page.mouse.click(dBox!.x + dot.x * dBox!.width, dBox!.y + dot.y * dBox!.height);
      await page.waitForTimeout(18);
    }
    await page.waitForTimeout(400);

    // Enter Stage 2 Coloring -> Free Color -> paint a stroke -> Frame Artwork to complete Stage 2!
    const colorToggle = await firstVisible([
      page.getByTestId('toggle-coloring-mode'),
      page.getByRole('button', { name: /color drawing|color now|paint your|color(ing)?/i }),
    ]);
    expect(colorToggle, '[P0-UNDO-REDO-ADMIRE Page 3] Color transition CTA must be visible').not.toBeNull();
    await colorToggle!.click();
    await page.waitForTimeout(350);

    const freeBtn = await firstVisible([
      page.getByRole('button', { name: /free\s*color|studio|freehand/i }),
      page.locator('button[data-coloring-mode="free"]'),
    ]);
    expect(freeBtn, '[P0-UNDO-REDO-ADMIRE Page 3] Free Color button must be visible').not.toBeNull();
    await freeBtn!.click();
    await page.waitForTimeout(400);

    // Switch Inside Lines OFF briefly to guarantee center stroke paints cleanly regardless of center ink line
    const insideLinesToggle = await firstVisible([
      page.locator('button[aria-label*="inside lines" i]'),
      page.getByRole('button', { name: /lines on|inside lines/i }),
    ]);
    if (insideLinesToggle && (await insideLinesToggle.getAttribute('aria-pressed')) === 'true') {
      await insideLinesToggle.click();
      await page.waitForTimeout(100);
    }

    const paintCanvas = page.locator('.fb-stage-canvas-host canvas').first();
    const pBox = await paintCanvas.boundingBox();
    expect(pBox, '[P0-UNDO-REDO-ADMIRE Page 3] Free Color canvas must render').not.toBeNull();
    await page.mouse.move(pBox!.x + pBox!.width * 0.35, pBox!.y + pBox!.height * 0.45);
    await page.mouse.down();
    await page.mouse.move(pBox!.x + pBox!.width * 0.62, pBox!.y + pBox!.height * 0.52, { steps: 10 });
    await page.mouse.up();
    await page.waitForTimeout(250);

    const frameBtn = await firstVisible([page.getByRole('button', { name: /frame artwork|update frame/i })]);
    expect(frameBtn, '[P0-UNDO-REDO-ADMIRE Page 3] Frame Artwork button must be enabled after painting').not.toBeNull();
    await expect(frameBtn!).toBeEnabled();
    await frameBtn!.click();

    // Wait for Completion Ribbon and click "Admire Page"
    const admireBtn = page.getByRole('button', { name: /admire page/i }).first();
    await expect(admireBtn, '[P0-UNDO-REDO-ADMIRE Page 3] Admire Page button must appear on solved ceremony').toBeVisible({
      timeout: 5000,
    });
    await admireBtn.click();
    await page.waitForTimeout(300);

    // A. On Admire Page: Undo & Redo must remain visible (>=44x44px), Undo steps back from solved state, Redo restores
    const admireTools = await assertVisibleUndoRedo('Page 3 Admire Page');
    await expect(admireTools.undoBtn, '[P0-UNDO-REDO-ADMIRE Page 3] Undo must be enabled after Admire Page').toBeEnabled();
    await admireTools.undoBtn.click();
    await page.waitForTimeout(250);
    const saveAfterAdmireUndo = await readP3Save();
    expect(
      saveAfterAdmireUndo?.solved,
      '[P0-UNDO-REDO-ADMIRE Page 3] Clicking Undo from Admire Page must step back out of solved state cleanly',
    ).toBe(false);

    await expect(admireTools.redoBtn, '[P0-UNDO-REDO-ADMIRE Page 3] Redo must be enabled after Undo').toBeEnabled();
    await admireTools.redoBtn.click();
    await page.waitForTimeout(250);

    // B. Free Color canvas must stay live & editable after Admire Page!
    const samplePaintCount = () =>
      page.evaluate(() => {
        const cvs = document.querySelector('.fb-stage-canvas-host canvas') as HTMLCanvasElement | null;
        if (!cvs) return -1;
        const ctx = cvs.getContext('2d');
        if (!ctx) return -1;
        const img = ctx.getImageData(0, 0, cvs.width, cvs.height).data;
        let nonZero = 0;
        for (let i = 3; i < img.length; i += 64) {
          if (img[i] > 10) nonZero += 1;
        }
        return nonZero;
      });

    const paintBeforeAdmireEdit = await samplePaintCount();
    await page.mouse.move(pBox!.x + pBox!.width * 0.28, pBox!.y + pBox!.height * 0.65);
    await page.mouse.down();
    await page.mouse.move(pBox!.x + pBox!.width * 0.72, pBox!.y + pBox!.height * 0.68, { steps: 10 });
    await page.mouse.up();
    await page.waitForTimeout(220);
    const paintAfterAdmireEdit = await samplePaintCount();
    expect(
      paintAfterAdmireEdit,
      `[P0-UNDO-REDO-ADMIRE Page 3] Free Color canvas must stay live & editable after Admire Page (before=${paintBeforeAdmireEdit} after=${paintAfterAdmireEdit})`,
    ).toBeGreaterThan(paintBeforeAdmireEdit);

    // C. "Reset Coloring" clears Stage 2 back to 50% connected ink (Stage 1 preserved!)
    const resetOptionsBtn = await firstVisible([
      page.locator('button[aria-label="Reset options"]'),
      page.getByRole('button', { name: /^reset$/i }),
    ]);
    if (resetOptionsBtn) {
      await resetOptionsBtn.click();
      await page.waitForTimeout(160);
    }
    const resetColoringBtn = await firstVisible([
      page.getByRole('button', { name: /reset coloring|clear coloring|clear paint/i }),
    ]);
    expect(
      resetColoringBtn,
      '[P0-UNDO-REDO-ADMIRE Page 3] Dedicated "Reset Coloring" control must be accessible without trapping player',
    ).not.toBeNull();
    await resetColoringBtn!.click();
    await page.waitForTimeout(250);
    const afterColorReset = await readP3Save();
    expect(afterColorReset?.solved, '[P0-UNDO-REDO-ADMIRE Page 3] Reset Coloring must clear solved=false').toBe(false);
    expect(
      afterColorReset?.progressPercent,
      '[P0-UNDO-REDO-ADMIRE Page 3] Reset Coloring must leave Stage 1 connected ink intact at 50%',
    ).toBe(50);

    // D. "Start Over (Dot 1)" / "Play Again" resets Stage 1 ALL THE WAY BACK to 0 connected dots (0%)!
    if (resetOptionsBtn && (await resetOptionsBtn.isVisible())) {
      await resetOptionsBtn.click();
      await page.waitForTimeout(160);
    }
    const startOverBtn = await firstVisible([
      page.getByRole('button', { name: /start over|dot 1|play again/i }),
    ]);
    expect(
      startOverBtn,
      '[P0-UNDO-REDO-ADMIRE Page 3] Visible "Start Over (Dot 1)" / "Play Again" control must be accessible',
    ).not.toBeNull();
    await startOverBtn!.click();
    await page.waitForTimeout(150);
    const confirmFullReset = await firstVisible([
      page.getByRole('button', { name: /tap again to reset|tap to clear|confirm/i }),
    ]);
    if (confirmFullReset) {
      await confirmFullReset.click();
    }
    // Wait cleanly past BookShell's 250ms save throttle so localStorage reflects the full Stage-1 reset
    await page.waitForTimeout(550);
    const afterFullReset = await readP3Save();
    const finalProgress = afterFullReset?.progressPercent ?? 0;
    const finalDots = afterFullReset?.data?.connectedCount ?? 0;
    expect(finalProgress, '[P0-UNDO-REDO-ADMIRE Page 3] Start Over / Play Again must reset progress all the way back to 0%').toBe(0);
    expect(finalDots, '[P0-UNDO-REDO-ADMIRE Page 3] Start Over / Play Again must reset connectedCount back to 0 dots').toBe(0);

    assertZeroErrors(errors, '[P0-UNDO-REDO-ADMIRE] Undo/Redo & Page 3 Admire Zero-Trap');
    await context.close();
  });

  test('[GT-10] Two-Picture Spot the Difference (Page 13 Observatory Desk): Portrait Top-vs-Bottom, Landscape/PC Side-by-Side, 0px zoom overlap, lockstep zoom & dual-plate ring reveal', async ({
    browser,
  }) => {
    test.setTimeout(90_000);
    for (const vp of VIEWPORTS) {
      const context = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        deviceScaleFactor: vp.deviceScaleFactor,
        isMobile: vp.isMobile,
        hasTouch: vp.hasTouch,
      });
      const page = await context.newPage();
      const errors = attachErrorListeners(page);

      await page.goto('/', { waitUntil: 'networkidle' });
      await openIssueOrToc(page);
      await navigateToPage(page, { testId: 'toc-page-13', text: /observatory desk|spot the diff|difference/i });
      await page.waitForTimeout(450);

      // 1. Both Plate A & Plate B must load Ultra-HD (>= 1200px wide) with 0 HTTP 404s and follow strict orientation geometry
      const layoutCheck = await page.evaluate((isPortrait) => {
        const frameA = document.querySelector('[data-plate-frame="A"]');
        const frameB = document.querySelector('[data-plate-frame="B"]');
        const plateA = document.querySelector('[data-plate="A"]');
        const plateB = document.querySelector('[data-plate="B"]');
        const imgA = plateA?.querySelector('img') as HTMLImageElement | null;
        const imgB = plateB?.querySelector('img') as HTMLImageElement | null;
        if (!frameA || !frameB || !plateA || !plateB || !imgA || !imgB) {
          return { ok: false, reason: 'Missing Plate A or Plate B frame/image' };
        }
        const rA = frameA.getBoundingClientRect();
        const rB = frameB.getBoundingClientRect();
        const zoomBtns = Array.from(document.querySelectorAll('[role="group"][aria-label="Zoom controls"] button'));
        const zoomOverlaps: string[] = [];
        const smallZoomBtns: string[] = [];
        for (const btn of zoomBtns) {
          const br = btn.getBoundingClientRect();
          if (br.width < 44 || br.height < 44) {
            smallZoomBtns.push(`${btn.getAttribute('aria-label')}(${br.width.toFixed(0)}x${br.height.toFixed(0)})`);
          }
          for (const [label, pr] of [
            ['Plate A', rA],
            ['Plate B', rB],
          ] as const) {
            const ow = Math.max(0, Math.min(br.right, pr.right) - Math.max(br.left, pr.left));
            const oh = Math.max(0, Math.min(br.bottom, pr.bottom) - Math.max(br.top, pr.top));
            if (ow * oh > 0.5) {
              zoomOverlaps.push(`${btn.getAttribute('aria-label')} overlaps ${label} by ${(ow * oh).toFixed(1)}px²`);
            }
          }
        }
        const orientationOk = isPortrait ? rB.top >= rA.bottom - 2 : rB.left >= rA.right - 2;
        return {
          ok: true,
          imgALoaded: imgA.complete && imgA.naturalWidth >= 1200,
          imgBLoaded: imgB.complete && imgB.naturalWidth >= 1200,
          imgADims: `${imgA.naturalWidth}x${imgA.naturalHeight}`,
          imgBDims: `${imgB.naturalWidth}x${imgB.naturalHeight}`,
          orientationOk,
          rA: { l: rA.left, t: rA.top, r: rA.right, b: rA.bottom },
          rB: { l: rB.left, t: rB.top, r: rB.right, b: rB.bottom },
          zoomBtnCount: zoomBtns.length,
          zoomOverlaps,
          smallZoomBtns,
        };
      }, vp.width < vp.height);

      expect(layoutCheck.ok, `[GT-10 ${vp.name}] Dual Spot-Diff plates must mount`).toBe(true);
      expect(layoutCheck.imgALoaded, `[GT-10 ${vp.name}] Plate A must load Ultra-HD >=1200px (got ${layoutCheck.imgADims})`).toBe(true);
      expect(layoutCheck.imgBLoaded, `[GT-10 ${vp.name}] Plate B must load Ultra-HD >=1200px (got ${layoutCheck.imgBDims})`).toBe(true);
      expect(
        layoutCheck.orientationOk,
        `[GT-10 ${vp.name}] Expected ${vp.width < vp.height ? 'Top-vs-Bottom' : 'Side-by-Side'} layout (A=${JSON.stringify(layoutCheck.rA)} B=${JSON.stringify(layoutCheck.rB)})`,
      ).toBe(true);
      expect(layoutCheck.zoomBtnCount, `[GT-10 ${vp.name}] Expected 3 zoom controls (- / 1x / +)`).toBe(3);
      expect(layoutCheck.smallZoomBtns, `[GT-10 ${vp.name}] Zoom controls must be >=44x44px`).toEqual([]);
      expect(layoutCheck.zoomOverlaps, `[GT-10 ${vp.name}] Zoom controls must have 0px² overlap with Plate A & Plate B`).toEqual([]);

      // 2. Synchronized lockstep zoom proof: tapping "+" scales Plate A & Plate B identically, then "1×" resets both!
      const readTwinScales = () =>
        page.evaluate(() => {
          const getScale = (sel: string): number => {
            const inner = document.querySelector(sel) as HTMLElement | null;
            if (!inner) return -1;
            const tr = window.getComputedStyle(inner).transform;
            if (!tr || tr === 'none') return 1;
            const m = tr.match(/matrix\(([^)]+)\)/);
            if (!m) return 1;
            return parseFloat(m[1].split(',')[0]);
          };
          return {
            scaleA: getScale('[data-plate="A"] > div'),
            scaleB: getScale('[data-plate="B"] > div'),
          };
        });

      const zoomInBtn = page.locator('[role="group"][aria-label="Zoom controls"] button[aria-label="Zoom in"]').first();
      await zoomInBtn.click();
      await page.waitForTimeout(350);
      const zoomedScales = await readTwinScales();
      expect(zoomedScales.scaleA, `[GT-10 ${vp.name}] Plate A must zoom in when tapping +`).toBeGreaterThan(1.3);
      expect(zoomedScales.scaleB, `[GT-10 ${vp.name}] Plate B must zoom in when tapping +`).toBeGreaterThan(1.3);
      expect(
        Math.abs(zoomedScales.scaleA - zoomedScales.scaleB),
        `[GT-10 ${vp.name}] Plate A & Plate B zoom must stay strictly synchronized (A=${zoomedScales.scaleA}, B=${zoomedScales.scaleB})`,
      ).toBeLessThan(0.02);

      const zoomResetBtn = page
        .locator(
          '[role="group"][aria-label="Zoom controls"] button[data-live-zoom], [role="group"][aria-label="Zoom controls"] button[aria-label*="reset to 1x" i]',
        )
        .first();
      await zoomResetBtn.click();
      await page.waitForTimeout(350);
      const resetScales = await readTwinScales();
      expect(Math.abs(resetScales.scaleA - 1), `[GT-10 ${vp.name}] 1x reset must restore Plate A to 1.0`).toBeLessThan(0.02);
      expect(Math.abs(resetScales.scaleB - 1), `[GT-10 ${vp.name}] 1x reset must restore Plate B to 1.0`).toBeLessThan(0.02);

      // 3. Dual-plate ring reveal proof: tap Target #1 on Plate A -> BOTH Plate A and Plate B draw its emerald ring & counter increments!
      const firstTarget = await page.evaluate(async () => {
        const res = await fetch('./puzzles/vol1/p13-spot-diff.json');
        const data = (await res.json()) as { targets: Array<{ id: string; x: number; y: number }> };
        return data.targets[0] ?? null;
      });
      expect(firstTarget, `[GT-10 ${vp.name}] p13-spot-diff.json must supply target #1`).not.toBeNull();

      const imgABox = await page.locator('[data-plate="A"] img').first().boundingBox();
      expect(imgABox, `[GT-10 ${vp.name}] Plate A image bounding box required`).not.toBeNull();
      await page.mouse.click(imgABox!.x + firstTarget!.x * imgABox!.width, imgABox!.y + firstTarget!.y * imgABox!.height);
      await page.waitForTimeout(300);

      const ringReveal = await page.evaluate((tid) => {
        const ringA = document.querySelector(`[data-plate="A"] [data-diff-ring="${tid}"]`);
        const ringB = document.querySelector(`[data-plate="B"] [data-diff-ring="${tid}"]`);
        const bodyText = document.body.innerText || '';
        return {
          hasRingA: Boolean(ringA),
          hasRingB: Boolean(ringB),
          hasOneOfEight: /1\s*\/\s*8/i.test(bodyText),
        };
      }, firstTarget!.id);

      expect(ringReveal.hasRingA, `[GT-10 ${vp.name}] Tapping diff #1 must draw emerald ring on Plate A`).toBe(true);
      expect(ringReveal.hasRingB, `[GT-10 ${vp.name}] Tapping diff #1 must mirror emerald ring simultaneously on Plate B`).toBe(true);
      expect(ringReveal.hasOneOfEight, `[GT-10 ${vp.name}] Counter must increment to 1 / 8 after finding diff #1`).toBe(true);

      await page.screenshot({ path: `reports/sprint2-proofs/${vp.name}_11_p13_observatory_spot_diff.png`, fullPage: false });
      assertZeroErrors(errors, `[GT-10 ${vp.name}] Two-Picture Spot the Difference`);
      await context.close();
    }
  });

  test('[NO-SPOILER] Zero Answer Reveals on Loss (Hangman 6 popped bolts, Connections 4 mistakes & Murdle wrong accusation) + working Try Again button', async ({
    browser,
  }) => {
    test.setTimeout(90_000);
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
    });
    const page = await context.newPage();
    const errors = attachErrorListeners(page);

    await page.goto('/', { waitUntil: 'networkidle' });
    await openIssueOrToc(page);

    // 1. Hangman (p07-hangman): Pop all 6 bolts with 6 letters NOT in the secret phrase -> NEVER spoil phrase + offer Try Again!
    await navigateToPage(page, { testId: 'toc-page-7', text: /hangman|ringmaster/i });
    await page.waitForTimeout(350);

    const hmMeta = await page.evaluate(async () => {
      const res = await fetch('./puzzles/vol1/p07-hangman.json');
      const data = (await res.json()) as { entries: Array<{ phrase: string; category?: string }> };
      const phrase = (data.entries[0]?.phrase ?? '').toUpperCase();
      const letters = new Set(phrase.replace(/[^A-Z]/g, '').split(''));
      const wrongLetters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').filter((c) => !letters.has(c)).slice(0, 6);
      const phraseWords = phrase.split(/\s+/).filter((w) => w.length >= 4);
      return { phrase, wrongLetters, phraseWords };
    });
    expect(hmMeta.wrongLetters.length, '[NO-SPOILER Hangman] Need 6 wrong letters').toBe(6);

    for (const ch of hmMeta.wrongLetters) {
      const keyBtn = await firstVisible([
        page.locator(`[data-qwerty-key="${ch}"], [data-key="${ch}"]`),
        page.getByRole('button', { name: new RegExp(`^${ch}$`) }),
      ]);
      expect(keyBtn, `[NO-SPOILER Hangman] QWERTY key '${ch}' must be visible`).not.toBeNull();
      await keyBtn!.click();
      await page.waitForTimeout(140);
    }
    await page.waitForTimeout(300);

    const hmLossCheck = await page.evaluate(({ phrase, phraseWords }) => {
      const bodyText = (document.body.innerText || '').toUpperCase();
      const normalized = bodyText.replace(/\s+/g, ' ');
      const leakedFullPhrase = normalized.includes(phrase);
      const leakedWord = phraseWords.find((w) => new RegExp(`\\b${w}\\b`, 'i').test(bodyText)) || null;
      return { leakedFullPhrase, leakedWord };
    }, hmMeta);

    expect(
      hmLossCheck.leakedFullPhrase,
      `[NO-SPOILER Hangman] Losing all 6 bolts must NEVER reveal the secret phrase ("${hmMeta.phrase}")!`,
    ).toBe(false);
    expect(
      hmLossCheck.leakedWord,
      `[NO-SPOILER Hangman] Losing all 6 bolts must NEVER reveal secret answer word "${hmLossCheck.leakedWord}" on blanks or banner!`,
    ).toBeNull();

    const hmTryAgain = await firstVisible([page.getByRole('button', { name: /try again/i })]);
    expect(hmTryAgain, '[NO-SPOILER Hangman] Must offer a visible "Try Again" button on loss').not.toBeNull();
    const hmBox = await hmTryAgain!.boundingBox();
    expect(hmBox && hmBox.height >= 44, '[NO-SPOILER Hangman] Try Again button must be >= 44px tall').toBe(true);
    await hmTryAgain!.click();
    await page.waitForTimeout(250);
    // After Try Again, clicking a letter key must work cleanly again
    const hmRetryKey = await firstVisible([
      page.locator('[data-qwerty-key="E"], [data-key="E"]'),
      page.getByRole('button', { name: /^E$/ }),
    ]);
    expect(hmRetryKey, '[NO-SPOILER Hangman] Keyboard must remain active after Try Again').not.toBeNull();
    expect(await hmRetryKey!.isDisabled(), '[NO-SPOILER Hangman] Letter E must be re-enabled after Try Again').toBe(false);

    // 2. Connections (p08-connections): Exhaust all 4 mistakes -> NEVER reveal unsolved category titles + offer Try Again!
    await navigateToPage(page, { testId: 'toc-page-8', text: /connections|press sort/i });
    await page.waitForTimeout(350);

    const connMeta = await page.evaluate(async () => {
      const res = await fetch('./puzzles/vol1/p08-connections.json');
      const data = (await res.json()) as {
        categories?: Array<{ category?: string; title?: string; words: string[] }>;
        groups?: Array<{ category?: string; title?: string; words: string[] }>;
      };
      const cats = data.categories || data.groups || [];
      // Build 4 guaranteed-wrong 4-word mixes by taking index i from each of the 4 distinct categories
      const wrongSets: string[][] = [];
      for (let i = 0; i < 4; i++) {
        const combo = cats.map((c) => c.words[i]).filter(Boolean);
        if (combo.length === 4) wrongSets.push(combo);
      }
      return {
        categoryTitles: cats.map((c) => (c.category || c.title || '').trim()).filter(Boolean),
        wrongSets,
      };
    });
    expect(connMeta.categoryTitles.length, '[NO-SPOILER Connections] Must load all 4 category titles').toBe(4);
    expect(connMeta.wrongSets.length, '[NO-SPOILER Connections] Need 4 guaranteed-wrong combinations').toBe(4);

    for (const combo of connMeta.wrongSets) {
      // Clear any prior selection first if Deselect is enabled
      const deselectBtn = await firstVisible([page.getByRole('button', { name: /deselect/i })]);
      if (deselectBtn && (await deselectBtn.isEnabled())) {
        await deselectBtn.click();
        await page.waitForTimeout(80);
      }
      for (const word of combo) {
        const wordRx = new RegExp(`^${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
        const tileBtn = await firstVisible([
          page.getByRole('gridcell', { name: wordRx }),
          page.getByRole('button', { name: wordRx }),
        ]);
        expect(tileBtn, `[NO-SPOILER Connections] Tile '${word}' must be visible`).not.toBeNull();
        await tileBtn!.click();
        await page.waitForTimeout(50);
      }
      const submitBtn = await firstVisible([page.getByRole('button', { name: /submit/i })]);
      expect(submitBtn, '[NO-SPOILER Connections] Submit button must be visible').not.toBeNull();
      await submitBtn!.click();
      await page.waitForTimeout(480);
    }
    await page.waitForTimeout(350);

    const connLossCheck = await page.evaluate((titles) => {
      const bodyText = (document.body.innerText || '').toUpperCase();
      return titles.filter((t) => bodyText.includes(t.toUpperCase()));
    }, connMeta.categoryTitles);

    expect(
      connLossCheck,
      `[NO-SPOILER Connections] Losing all 4 mistakes must NEVER spoil unsolved category titles (${JSON.stringify(connLossCheck)})!`,
    ).toEqual([]);

    const connTryAgain = await firstVisible([page.getByRole('button', { name: /try again/i })]);
    expect(connTryAgain, '[NO-SPOILER Connections] Must offer a visible "Try Again" button on loss').not.toBeNull();
    const connBox = await connTryAgain!.boundingBox();
    expect(connBox && connBox.height >= 44, '[NO-SPOILER Connections] Try Again button must be >= 44px tall').toBe(true);
    await connTryAgain!.click();
    await page.waitForTimeout(250);
    // Verify reset restored 16 interactive word tiles
    const postRetrySubmit = await firstVisible([page.getByRole('button', { name: /submit/i })]);
    expect(postRetrySubmit, '[NO-SPOILER Connections] Submit control must return after Try Again').not.toBeNull();

    // Part 3: Murdle (Page 10) — wrong accusation must NEVER reveal culprit epilogue or mark SOLVED
    await navigateToPage(page, { testId: 'toc-page-10', text: /murdle|golden gear|mystery/i });
    await page.waitForTimeout(350);

    const murdleMeta = await page.evaluate(async () => {
      const res = await fetch('./puzzles/vol1/p10-murdle.json');
      const data = (await res.json()) as {
        culpritSuspectId: string;
        epilogue: string;
        suspects: Array<{ id: string; shortLabel: string }>;
        items: Array<{ id: string; shortLabel: string }>;
        locations: Array<{ id: string; shortLabel: string }>;
      };
      const wrongSuspect = data.suspects.find((s) => s.id !== data.culpritSuspectId) || data.suspects[0];
      return {
        wrongSuspectLabel: wrongSuspect.shortLabel,
        firstItemLabel: data.items[0].shortLabel,
        firstLocLabel: data.locations[0].shortLabel,
        epilogue: data.epilogue,
      };
    });

    const accuseTab = await firstVisible([page.getByRole('tab', { name: /make accusation/i })]);
    expect(accuseTab, '[NO-SPOILER Murdle] Make Accusation tab must be visible').not.toBeNull();
    await accuseTab!.click();
    await page.waitForTimeout(180);

    for (const label of [murdleMeta.wrongSuspectLabel, murdleMeta.firstItemLabel, murdleMeta.firstLocLabel]) {
      const optBtn = await firstVisible([
        page.getByRole('button', { name: new RegExp(`^${label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') }),
      ]);
      expect(optBtn, `[NO-SPOILER Murdle] Accusation option '${label}' must be visible`).not.toBeNull();
      await optBtn!.click();
      await page.waitForTimeout(60);
    }
    const submitAccuse = await firstVisible([
      page.getByRole('button', { name: /submit accusation|accuse/i }),
    ]);
    expect(submitAccuse, '[NO-SPOILER Murdle] Submit accusation button must be visible').not.toBeNull();
    await submitAccuse!.click();
    await page.waitForTimeout(300);

    const murdleSpoiled = await page.evaluate((epilogue) => {
      const bodyText = (document.body.innerText || '').toUpperCase();
      const snippet = epilogue.slice(0, 28).toUpperCase();
      return {
        leakedEpilogue: bodyText.includes(snippet),
        hasSolved: /CASE #\d+ — SOLVED/i.test(bodyText),
      };
    }, murdleMeta.epilogue);
    expect(murdleSpoiled.leakedEpilogue, '[NO-SPOILER Murdle] Wrong accusation must NEVER reveal solution epilogue').toBe(false);
    expect(murdleSpoiled.hasSolved, '[NO-SPOILER Murdle] Wrong accusation must NEVER mark case SOLVED').toBe(false);

    assertZeroErrors(errors, '[NO-SPOILER] Zero Answer Reveals on Loss');
    await context.close();
  });

  test('[PASS7-LOCK] Rebus GREEN THUMB grayscale sprout & word slots, Murdle 390x844 zero-scroll accusation, and Page 12 360x660 swatch fit, live zoom & Play Again 0% reset', async ({
    browser,
  }) => {
    test.setTimeout(90_000);

    // Part A (390x844 Portrait): Page 9 Rebus Card 4 (GREEN THUMB) + Page 10 Murdle zero-scroll accusation
    const ctx390 = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
    });
    const page390 = await ctx390.newPage();
    const err390 = attachErrorListeners(page390);

    await page390.goto('/', { waitUntil: 'networkidle' });
    await openIssueOrToc(page390);

    // 1. Page 9 Rebus Card 4 (GREEN THUMB) -> grayscale botanical sprout + word-boundary slots
    await navigateToPage(page390, { testId: 'toc-page-9', text: /rebus|sight[- ]pun/i });
    await page390.waitForTimeout(350);

    const card4Btn = await firstVisible([
      page390.getByRole('button', { name: /^(rebus )?card 4\b|^4$/i }),
      page390.locator('button').filter({ hasText: /^4$/ }),
    ]);
    expect(card4Btn, '[PASS7-LOCK Rebus] Card 4 selector button must be visible').not.toBeNull();
    await card4Btn!.click();
    await page390.waitForTimeout(250);

    const sprout = page390.locator('[data-botanical-sprout="true"]').first();
    const wordSlots = page390.locator('[data-rebus-word-slots="true"]').first();
    await expect(sprout, '[PASS7-LOCK Rebus] Card 4 (GREEN THUMB) must render [data-botanical-sprout="true"] for grayscale solvability').toBeVisible();
    await expect(wordSlots, '[PASS7-LOCK Rebus] Rebus must render [data-rebus-word-slots="true"] word-length boxes').toBeVisible();
    await page390.screenshot({ path: 'reports/sprint2-proofs/portrait_390x844_pass7_p09_green_thumb.png' });

    // 2. Page 10 Murdle wrong accusation at 390x844 -> WHO? + Accuse Culprit! fit cleanly with zero scrollbar clipping
    await navigateToPage(page390, { testId: 'toc-page-10', text: /murdle|golden gear|mystery/i });
    await page390.waitForTimeout(350);

    const accuseTab = await firstVisible([page390.getByRole('tab', { name: /make accusation/i })]);
    expect(accuseTab, '[PASS7-LOCK Murdle] Make Accusation tab must be visible').not.toBeNull();
    await accuseTab!.click();
    await page390.waitForTimeout(200);

    const murdleMeta = await page390.evaluate(async () => {
      const res = await fetch('./puzzles/vol1/p10-murdle.json');
      const data = (await res.json()) as {
        culpritSuspectId: string;
        suspects: Array<{ id: string; shortLabel: string }>;
        items: Array<{ id: string; shortLabel: string }>;
        locations: Array<{ id: string; shortLabel: string }>;
      };
      const wrongSuspect = data.suspects.find((s) => s.id !== data.culpritSuspectId) || data.suspects[0];
      return {
        wrongSuspectLabel: wrongSuspect.shortLabel,
        firstItemLabel: data.items[0].shortLabel,
        firstLocLabel: data.locations[0].shortLabel,
      };
    });

    for (const label of [murdleMeta.wrongSuspectLabel, murdleMeta.firstItemLabel, murdleMeta.firstLocLabel]) {
      const optBtn = await firstVisible([
        page390.getByRole('button', { name: new RegExp(`^${label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') }),
      ]);
      expect(optBtn, `[PASS7-LOCK Murdle] Accusation option '${label}' must be visible`).not.toBeNull();
      await optBtn!.click();
      await page390.waitForTimeout(60);
    }

    const accuseBtn = await firstVisible([page390.getByRole('button', { name: /accuse culprit|submit accusation/i })]);
    expect(accuseBtn, '[PASS7-LOCK Murdle] Accuse Culprit! button must be visible').not.toBeNull();
    await accuseBtn!.click();
    await page390.waitForTimeout(250);

    const murdleFit = await page390.evaluate(() => {
      const panel = document.querySelector('[data-murdle-accuse-panel="true"]') as HTMLElement | null;
      const whoEl = Array.from(panel?.querySelectorAll('span, div') || []).find((el) => /^WHO\?$/i.test((el.textContent || '').trim()));
      const submitEl = Array.from(panel?.querySelectorAll('button') || []).find((el) => /accuse culprit/i.test((el.textContent || '').trim()));
      const pRect = panel?.getBoundingClientRect();
      const wRect = whoEl?.getBoundingClientRect();
      const sRect = submitEl?.getBoundingClientRect();
      return {
        hasPanel: Boolean(panel),
        scrollOverflowPx: panel ? panel.scrollHeight - panel.clientHeight : 999,
        panelBottom: pRect ? pRect.bottom : 999,
        whoTop: wRect ? wRect.top : -999,
        submitBottom: sRect ? sRect.bottom : 999,
        submitClippedInsidePanel: Boolean(pRect && sRect && sRect.bottom > pRect.bottom + 2),
      };
    });
    expect(murdleFit.hasPanel, '[PASS7-LOCK Murdle] Accusation panel must mount').toBe(true);
    expect(murdleFit.whoTop, '[PASS7-LOCK Murdle] WHO? label must stay inside viewport').toBeGreaterThanOrEqual(0);
    expect(murdleFit.submitBottom, '[PASS7-LOCK Murdle] Accuse Culprit! must stay <= 844px without scrolling').toBeLessThanOrEqual(844);
    expect(murdleFit.submitClippedInsidePanel, '[PASS7-LOCK Murdle] Accuse Culprit! must NOT clip below accusation panel').toBe(false);
    expect(murdleFit.scrollOverflowPx, '[PASS7-LOCK Murdle] Accusation panel must fit with <= 2px overflow (zero scrollbar clip)').toBeLessThanOrEqual(2);
    await page390.screenshot({ path: 'reports/sprint2-proofs/portrait_390x844_pass7_p10_murdle_accuse.png' });

    assertZeroErrors(err390, '[PASS7-LOCK] 390x844 Rebus & Murdle');
    await ctx390.close();

    // Part B (360x660 Portrait-Tight): Page 12 Free Color column-8 swatch <= 360, live zoom > 1.0x, and Play Again -> 0% wipe!
    const ctx360 = await browser.newContext({
      viewport: { width: 360, height: 660 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
    });
    const page360 = await ctx360.newPage();
    const err360 = attachErrorListeners(page360);

    await page360.goto('/', { waitUntil: 'networkidle' });
    await openIssueOrToc(page360);
    await navigateToPage(page360, { testId: 'toc-page-12', text: /brass airship|nautilus|coloring/i });
    await page360.waitForTimeout(450);

    const freeBtn = await firstVisible([
      page360.getByRole('button', { name: /free\s*color|free$/i }),
      page360.locator('button[data-coloring-mode="free"]'),
    ]);
    expect(freeBtn, '[PASS7-LOCK Page 12] Free Color toggle must be visible').not.toBeNull();
    await freeBtn!.click();
    await page360.waitForTimeout(450);

    // 3a. Verify ALL 16 pigment swatches (especially column-8 #8 & #16) stay strictly <= 360px
    const swatchMetrics = await page360.evaluate(() => {
      const radios = Array.from(document.querySelectorAll('[role="radiogroup"][aria-label*="Palette" i] button[role="radio"]'));
      const clipped: string[] = [];
      let maxRight = 0;
      radios.forEach((btn, idx) => {
        const r = btn.getBoundingClientRect();
        maxRight = Math.max(maxRight, r.right);
        if (r.right > 360.5 || r.left < -0.5) {
          clipped.push(`swatch#${idx + 1}(${btn.getAttribute('aria-label')}): left=${r.left.toFixed(1)} right=${r.right.toFixed(1)}`);
        }
      });
      return { count: radios.length, maxRight, clipped };
    });
    expect(swatchMetrics.count, '[PASS7-LOCK Page 12] Must mount all 16 studio pigment swatches').toBe(16);
    expect(swatchMetrics.clipped, `[PASS7-LOCK Page 12] Column-8 swatches must stay strictly <= 360px (maxRight=${swatchMetrics.maxRight.toFixed(1)})`).toEqual([]);

    // 3b. Tap Zoom In (+) twice -> live zoom readout button must update past 1.0x (e.g. >= 1.5x), then reset to 1x
    const zoomIn = await firstVisible([page360.locator('button[aria-label="Zoom in"]')]);
    const zoomReadout = await firstVisible([page360.locator('button[aria-label="Reset zoom to 1x"]')]);
    expect(zoomIn, '[PASS7-LOCK Page 12] Zoom in (+) button must be visible').not.toBeNull();
    expect(zoomReadout, '[PASS7-LOCK Page 12] Live zoom readout/reset button must be visible').not.toBeNull();

    await zoomIn!.click();
    await page360.waitForTimeout(260);
    await zoomIn!.click();
    await page360.waitForTimeout(260);
    const zoomedText = ((await zoomReadout!.textContent()) || '').trim();
    const zoomNumMatch = zoomedText.match(/(\d+(?:\.\d+)?)\s*[×x]/i);
    const zoomedVal = zoomNumMatch ? parseFloat(zoomNumMatch[1]) : 1;
    expect(zoomedVal, `[PASS7-LOCK Page 12] Live zoom readout must update past 1.0x after tapping + twice (got "${zoomedText}")`).toBeGreaterThanOrEqual(1.5);

    await zoomReadout!.click();
    await page360.waitForTimeout(260);
    const resetZoomText = ((await zoomReadout!.textContent()) || '').trim();
    expect(resetZoomText, '[PASS7-LOCK Page 12] Tapping live zoom button must reset cleanly to 1× / 1.0×').toMatch(/^1(\.0)?[×x]$/i);

    await page360.screenshot({ path: 'reports/sprint2-proofs/portrait_360x660_pass7_p12_airship_free_color.png' });

    // 3c. Paint a broad stroke on Page 12, tap Frame Artwork, enter Admire Page, then Play Again -> Tap again to reset -> verify 0% wipe!
    const insideLinesBtn = await firstVisible([page360.locator('button[aria-label*="inside lines" i]')]);
    if (insideLinesBtn && (await insideLinesBtn.getAttribute('aria-pressed')) === 'true') {
      await insideLinesBtn.click();
      await page360.waitForTimeout(100);
    }
    const cvs = page360.locator('.fb-stage-canvas-host canvas').first();
    const cBox = await cvs.boundingBox();
    expect(cBox, '[PASS7-LOCK Page 12] Coloring canvas must be visible').not.toBeNull();
    await page360.mouse.move(cBox!.x + cBox!.width * 0.35, cBox!.y + cBox!.height * 0.42);
    await page360.mouse.down();
    await page360.mouse.move(cBox!.x + cBox!.width * 0.65, cBox!.y + cBox!.height * 0.42, { steps: 10 });
    await page360.mouse.up();
    await page360.waitForTimeout(250);

    const frameBtn = await firstVisible([page360.getByRole('button', { name: /frame artwork|update frame/i })]);
    expect(frameBtn, '[PASS7-LOCK Page 12] Frame Artwork button must be visible').not.toBeNull();
    await expect(frameBtn!).toBeEnabled();
    await frameBtn!.click();
    await page360
      .getByRole('button', { name: /admire page/i })
      .waitFor({ state: 'visible', timeout: 3500 })
      .catch(() => {});

    const admireBtn = await firstVisible([page360.getByRole('button', { name: /admire page/i })]);
    if (admireBtn) {
      await admireBtn.click();
      await page360.waitForTimeout(300);
    }

    const playAgainBtn = await firstVisible([
      page360.locator('.fb-admire-bar button', { hasText: /play again/i }),
      page360.getByRole('button', { name: /play again/i }),
    ]);
    expect(playAgainBtn, '[PASS7-LOCK Page 12] Play Again button must be visible on Admire Page').not.toBeNull();
    await playAgainBtn!.click();
    await page360.waitForTimeout(150);

    const confirmResetBtn = await firstVisible([
      page360.getByRole('button', { name: /tap again to reset/i }),
    ]);
    expect(confirmResetBtn, '[PASS7-LOCK Page 12] Double-tap confirmation "Tap again to reset" must appear').not.toBeNull();
    await confirmResetBtn!.click();
    await page360.waitForTimeout(550);

    // Play Again cleanly remounts Page 12 back to fresh 0% state (default By Number).
    // Verify 0% immediately, then open Free Color (if not already active) to prove the transparent
    // AdultColoringCanvas paint layer ALSO has 0 surviving paint pixels (zero ghost freePaintDataUrl!).
    const immediateResetText = await page360.evaluate(() => document.body.innerText || '');
    expect(
      /(?:^|[\s·])0%(?:$|[\s·])/.test(immediateResetText),
      '[PASS7-LOCK Page 12] Play Again reset must restore 0% progress immediately',
    ).toBe(true);

    const freeColorAfterReset = await firstVisible([
      page360.getByRole('button', { name: /free color/i }),
    ]);
    if (freeColorAfterReset) {
      const pressed = await freeColorAfterReset.getAttribute('aria-pressed');
      if (pressed !== 'true') {
        await freeColorAfterReset.click();
        await page360.waitForTimeout(450);
      }
    }

    const afterReset = await page360.evaluate(() => {
      const bodyText = document.body.innerText || '';
      const cvsEl = document.querySelector('.fb-stage-canvas-host canvas') as HTMLCanvasElement | null;
      let paintedSampleCount = 0;
      if (cvsEl && cvsEl.width > 0 && cvsEl.height > 0) {
        const ctx = cvsEl.getContext('2d');
        if (ctx) {
          const data = ctx.getImageData(0, 0, cvsEl.width, cvsEl.height).data;
          for (let i = 3; i < data.length; i += 64) {
            if (data[i] > 16) paintedSampleCount++;
          }
        }
      }
      let savedSolved = false;
      for (let i = 0; i < window.localStorage.length; i++) {
        const k = window.localStorage.key(i);
        if (!k || !k.startsWith('folded_back_save')) continue;
        try {
          const parsed = JSON.parse(window.localStorage.getItem(k) || '{}') as {
            puzzles?: Record<string, { solved?: boolean }>;
          };
          if (parsed.puzzles?.['p12-showcase-coloring']?.solved) savedSolved = true;
        } catch {
          // ignore
        }
      }
      return {
        hasZeroPercent: /(?:^|[\s·])0%(?:$|[\s·])/.test(bodyText),
        paintedSampleCount,
        savedSolved,
      };
    });
    expect(afterReset.hasZeroPercent, '[PASS7-LOCK Page 12] Play Again reset must restore 0% progress').toBe(true);
    expect(afterReset.paintedSampleCount, '[PASS7-LOCK Page 12] Play Again reset must wipe paint canvas pixels cleanly').toBe(0);
    expect(afterReset.savedSolved, '[PASS7-LOCK Page 12] Play Again reset must clear solved flag in storage').toBe(false);

    assertZeroErrors(err360, '[PASS7-LOCK] 360x660 Page 12 Airship Free Color & Play Again');
    await ctx360.close();

    // Part C (Desktop 1280x800): Verify rebuilt full-bleed Brass Airship scales cleanly with zero clipping
    const ctx1280 = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      deviceScaleFactor: 1,
    });
    const page1280 = await ctx1280.newPage();
    const err1280 = attachErrorListeners(page1280);
    await page1280.goto('/', { waitUntil: 'networkidle' });
    await openIssueOrToc(page1280);
    await navigateToPage(page1280, { testId: 'toc-page-12', text: /brass airship|nautilus|coloring/i });
    await page1280.waitForTimeout(450);
    const deskPlate = await page1280.evaluate(() => {
      const cvsEl = document.querySelector('.fb-stage-canvas-host canvas') as HTMLCanvasElement | null;
      const imgEl = document.querySelector('.fb-stage-canvas-host img[src*="nautilus"]') as HTMLImageElement | null;
      const host = document.querySelector('.fb-stage-canvas-host');
      const target = imgEl || cvsEl;
      const r = target?.getBoundingClientRect();
      const h = host?.getBoundingClientRect();
      const nativeW = imgEl ? imgEl.naturalWidth : cvsEl ? cvsEl.width : 0;
      const nativeH = imgEl ? imgEl.naturalHeight : cvsEl ? cvsEl.height : 0;
      return {
        ok: Boolean(target && Math.max(nativeW, nativeH) >= 1200),
        w: r?.width ?? 0,
        h: r?.height ?? 0,
        clipped: Boolean(r && h && (r.left < h.left - 3 || r.right > h.right + 3 || r.top < h.top - 3 || r.bottom > h.bottom + 3)),
      };
    });
    expect(deskPlate.ok, '[PASS7-LOCK Desktop Page 12] Rebuilt Brass Airship plate must load Ultra-HD >= 1200px').toBe(true);
    expect(deskPlate.h, '[PASS7-LOCK Desktop Page 12] Brass Airship must render at generous height >= 380px on 1280x800').toBeGreaterThanOrEqual(380);
    expect(deskPlate.clipped, '[PASS7-LOCK Desktop Page 12] Brass Airship must never clip outside stage host').toBe(false);
    await page1280.screenshot({ path: 'reports/sprint2-proofs/desktop_1280x800_pass7_p12_airship.png' });
    assertZeroErrors(err1280, '[PASS7-LOCK] Desktop 1280x800 Page 12 Airship');
    await ctx1280.close();
  });
});
