import AxeBuilder from '@axe-core/playwright';
import { test, expect } from '@playwright/test';

const ALL_14_VIEWPORTS = [
  { width: 320, height: 568 },
  { width: 360, height: 800 },
  { width: 390, height: 844 },
  { width: 430, height: 932 },
  { width: 768, height: 1024 },
  { width: 820, height: 1180 },
  { width: 821, height: 1180 },
  { width: 1024, height: 768 },
  { width: 1280, height: 800 },
  { width: 1366, height: 768 },
  { width: 1440, height: 900 },
  { width: 1920, height: 1080 },
  { width: 2560, height: 1440 },
  { width: 3840, height: 2160 },
] as const;

test.describe('Kits Rebuild & Sitewide Finishing Regressions', () => {
  test('Mobile /latest/ filter buttons never wrap single words across 320px, 360px, 390px, 430px and filter/keyboard work', async ({ page }) => {
    for (const width of [320, 360, 390, 430]) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto('./latest/');
      await page.evaluate(() => document.fonts?.ready);

      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, `/latest/ horizontal overflow at ${width}px`).toBeLessThanOrEqual(0);

      const tabs = page.locator('#latest .filter-tab');
      await expect(tabs).toHaveText(['Video', 'Shorts', 'Writing', 'Photos']);

      const metrics = await tabs.evaluateAll((buttons) =>
        buttons.map((btn) => {
          const el = btn as HTMLElement;
          const rect = el.getBoundingClientRect();
          const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
          const lineTops = new Set<number>();
          let node = walker.nextNode();
          while (node) {
            if ((node.textContent || '').trim().length > 0) {
              const range = document.createRange();
              range.selectNodeContents(node);
              for (const r of Array.from(range.getClientRects())) {
                if (r.width > 0 && r.height > 0) {
                  lineTops.add(Math.round(r.top / 3) * 3);
                }
              }
            }
            node = walker.nextNode();
          }
          return {
            label: (el.textContent || '').trim(),
            lineCount: lineTops.size,
            height: Math.round(rect.height),
            width: Math.round(rect.width),
            scrollWidth: el.scrollWidth,
            clientWidth: el.clientWidth,
          };
        }),
      );

      for (const m of metrics) {
        expect(m.lineCount, `/latest/ tab "${m.label}" wrapped at ${width}px`).toBe(1);
        expect(m.scrollWidth, `/latest/ tab "${m.label}" clipped horizontally at ${width}px`).toBeLessThanOrEqual(m.clientWidth + 1);
        expect(m.height, `/latest/ tab "${m.label}" unexpected wrapped height at ${width}px`).toBeLessThanOrEqual(52);
      }
    }

    // Functional toggle & keyboard interaction at 390px
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('./latest/');
    const tabs = page.locator('#latest .filter-tab');
    const shownCount = (kind: string) => page.locator(`#latest-list [data-kind="${kind}"]:not([hidden])`).count();
    const initialWriting = await shownCount('writing');
    expect(initialWriting).toBeGreaterThan(0);

    await tabs.nth(0).click();
    await expect(tabs.nth(0)).toHaveAttribute('aria-pressed', 'true');
    expect(await shownCount('writing')).toBe(0);

    // Keyboard activation toggles off / switches filters
    await tabs.nth(2).focus();
    await page.keyboard.press('Enter');
    await expect(tabs.nth(2)).toHaveAttribute('aria-pressed', 'true');
    expect(await shownCount('writing')).toBe(initialWriting);
    expect(await shownCount('video')).toBe(0);

    await page.keyboard.press('Space');
    await expect(tabs.nth(2)).toHaveAttribute('aria-pressed', 'false');
    expect(await shownCount('video')).toBeGreaterThan(0);
  });

  test('820px vs 821px typography continuity on /press/kit/ and /media-kit/ plus mobile top Download PDF access', async ({ page }) => {
    for (const route of ['./press/kit/', './media-kit/']) {
      const sizes: Record<number, { bodySize: number; overflow: number }> = {};

      for (const width of [820, 821]) {
        await page.setViewportSize({ width, height: 1180 });
        await page.goto(route);
        await page.evaluate(() => document.fonts?.ready);

        sizes[width] = await page.evaluate(() => {
          const paragraphs = Array.from(document.querySelectorAll<HTMLElement>('main p')).filter((p) => {
            const text = (p.textContent || '').trim();
            const r = p.getBoundingClientRect();
            return text.length >= 45 && r.width > 120 && r.height > 12 && getComputedStyle(p).display !== 'none';
          });
          const bodySize = paragraphs.length
            ? Math.max(...paragraphs.map((p) => parseFloat(getComputedStyle(p).fontSize)))
            : parseFloat(getComputedStyle(document.body).fontSize);
          return {
            bodySize: Number(bodySize.toFixed(2)),
            overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          };
        });

        expect(sizes[width].overflow, `${route} at ${width}px overflow`).toBeLessThanOrEqual(0);
        expect(sizes[width].bodySize, `${route} at ${width}px body font-size must stay readable (>=14px)`).toBeGreaterThanOrEqual(14);
      }

      const ratio = Math.min(sizes[820].bodySize, sizes[821].bodySize) / Math.max(sizes[820].bodySize, sizes[821].bodySize);
      expect(
        ratio,
        `${route} sudden typography cliff between 820px (${sizes[820].bodySize}px) and 821px (${sizes[821].bodySize}px)`,
      ).toBeGreaterThanOrEqual(0.75);

      // Mobile 390x844: Download PDF action must be reachable near the top, not buried 2,700px down
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(route);
      const pdfCta = page.locator('a[href$=".pdf"]:visible').first();
      await expect(pdfCta).toBeVisible();
      const pdfBox = await pdfCta.boundingBox();
      expect(pdfBox, `${route} mobile PDF button missing box`).not.toBeNull();
      expect(pdfBox!.y, `${route} mobile Download PDF button should be near top of document`).toBeLessThan(700);
    }
  });

  test('14-viewport layout matrix passes with zero horizontal overflow and zero console/page errors', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name === 'chromium-mobile', 'matrix explicitly covers all 14 desktop, tablet, and mobile viewports');
    test.setTimeout(180_000);
    const routes = ['./press/', './press/kit/', './media-kit/', './latest/'];

    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => pageErrors.push(err.message));

    for (const route of routes) {
      await page.goto(route);
      for (const vp of ALL_14_VIEWPORTS) {
        await page.setViewportSize(vp);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(overflow, `${route} overflow at ${vp.width}x${vp.height}`).toBeLessThanOrEqual(0);
      }
    }

    expect(consoleErrors, 'zero console errors across 14-viewport matrix').toEqual([]);
    expect(pageErrors, 'zero uncaught page errors across 14-viewport matrix').toEqual([]);
  });

  test('Cross-route data consistency: /about/, /press/, /press/kit/, and /media-kit/ never show conflicting current follower counts', async ({ page }) => {
    // Extract canonical counts from /media-kit/
    await page.goto('./media-kit/');
    const mediaText = (await page.locator('main').innerText()).replace(/\s+/g, ' ');
    expect(mediaText).toContain('2,101');
    expect(mediaText).toContain('454');
    expect(mediaText).toContain('1,048');

    // Verify /about/#press does not contradict verified counts with stale values
    await page.goto('./about/');
    const aboutPressText = (await page.locator('#press').innerText()).replace(/\s+/g, ' ');
    for (const staleCount of ['2,136', '1,014', '1,009', '449', '447']) {
      expect(aboutPressText, `/about/#press contains stale conflicting count ${staleCount}`).not.toContain(staleCount);
    }
    expect(aboutPressText).toContain('2,101');
    expect(aboutPressText).toContain('454');
    expect(aboutPressText).toContain('1,048');

    // Verify /press/ and /press/kit/ never display conflicting stale counts
    for (const route of ['./press/', './press/kit/']) {
      await page.goto(route);
      const text = (await page.locator('main').innerText()).replace(/\s+/g, ' ');
      for (const staleCount of ['2,136', '1,014', '1,009', '449', '447']) {
        expect(text, `${route} contains stale conflicting count ${staleCount}`).not.toContain(staleCount);
      }
    }
  });

  test('Accessibility, contrast, focus visibility, reduced motion, and mobile touch targets on kit & latest routes', async ({ page, browserName }) => {
    const routes = ['./press/', './press/kit/', './media-kit/', './latest/'];
    const tabKey = browserName === 'webkit' ? 'Alt+Tab' : 'Tab';

    for (const route of routes) {
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto(route);
      await page.evaluate(() => document.fonts?.ready);

      // WCAG 2.1 AA automated audit (includes color-contrast)
      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
        .analyze();
      const blocking = results.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious');
      expect(
        blocking.map((v) => `${v.id} (${v.impact}): ${v.nodes.length} node(s)`),
        `${route}: zero critical/serious WCAG AA violations`,
      ).toEqual([]);

      // Keyboard focus visibility check on first focusable interactive control
      await page.keyboard.press(tabKey);
      await page.keyboard.press(tabKey);
      const focusCheck = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement | null;
        if (!el || el === document.body) return { focused: false, hasIndicator: false, tag: 'BODY' };
        const s = getComputedStyle(el);
        const outlineW = parseFloat(s.outlineWidth || '0');
        const hasOutline = s.outlineStyle !== 'none' && outlineW >= 1;
        const hasShadow = s.boxShadow !== 'none' && s.boxShadow !== '';
        return { focused: true, hasIndicator: hasOutline || hasShadow, tag: el.tagName };
      });
      expect(focusCheck.focused, `${route}: Tab must move focus onto an interactive element`).toBe(true);
      expect(focusCheck.hasIndicator, `${route}: focused ${focusCheck.tag} must have visible focus indicator`).toBe(true);

      // Reduced motion check (0s or global <= 0.01ms reset counts as disabled)
      await page.emulateMedia({ reducedMotion: 'reduce' });
      const activeTransitions = await page.evaluate(() => {
        const buttons = Array.from(document.querySelectorAll<HTMLElement>('main a, main button, nav a')).slice(0, 12);
        return buttons
          .map((el) => ({ text: (el.textContent || '').trim().slice(0, 24), dur: getComputedStyle(el).transitionDuration }))
          .filter((b) =>
            b.dur
              .split(',')
              .map((part) => parseFloat(part.trim()) || 0)
              .some((sec) => sec > 0.001),
          );
      });
      expect(activeTransitions, `${route}: prefers-reduced-motion should disable interactive transitions`).toEqual([]);
      await page.emulateMedia({ reducedMotion: 'no-preference' });

      // Mobile 390x844 touch target floor (>= 44px height on primary buttons/actions)
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(route);
      const undersizedButtons = await page.evaluate(() => {
        const controls = Array.from(
          document.querySelectorAll<HTMLElement>('main button, nav a.action-fab, main a[class*="btn"], main a[download]'),
        );
        return controls
          .filter((el) => {
            const s = getComputedStyle(el);
            const r = el.getBoundingClientRect();
            return s.display !== 'none' && s.visibility !== 'hidden' && r.width > 0 && r.height > 0 && !el.classList.contains('filter-tab');
          })
          .map((el) => {
            const r = el.getBoundingClientRect();
            return { text: (el.textContent || '').trim().slice(0, 30), w: Math.round(r.width), h: Math.round(r.height) };
          })
          .filter((b) => b.h < 43.5);
      });
      expect(undersizedButtons, `${route}: primary mobile buttons/downloads must meet 44px height`).toEqual([]);
    }
  });

  test('Sitewide finishing checks: captions article media metadata, /work-with-me/ kit routes, and /links/ mobile Bluesky handle', async ({ page }) => {
    // 1. /writing/i-didnt-want-to-pay-for-a-captions/ hero & embeds
    await page.goto('./writing/i-didnt-want-to-pay-for-a-captions/');
    const heroImgs = await page.locator('article img').evaluateAll((imgs) =>
      imgs.map((img) => ({ src: (img as HTMLImageElement).src, alt: (img as HTMLImageElement).alt })),
    );
    for (const img of heroImgs) {
      expect(img.src.toLowerCase(), 'captions article must not show Imposter Syndrome thumbnail').not.toContain('imposter');
      expect(img.alt.toLowerCase(), 'captions article alt must not reference Imposter Syndrome').not.toContain('imposter');
    }

    const films = page.locator('.article-film');
    await expect(films).toHaveCount(2);
    const filmLabels = await films.evaluateAll((els) =>
      els.map((el) => (el.textContent || '').replace(/\s+/g, ' ').trim()),
    );
    expect(filmLabels[0], 'two YouTube embeds in captions article must not share identical duplicate labels').not.toBe(filmLabels[1]);
    const chromeText = await page.evaluate(() =>
      Array.from(
        document.querySelectorAll('.article-editorial-open, .article-rail-left, .article-reader-rail, .article-related-section'),
      )
        .map((el) => (el.textContent || '').replace(/\s+/g, ' '))
        .join(' '),
    );
    expect(chromeText, 'writing article reader chrome must not contain forbidden word "honest"').not.toMatch(/\bhonest/i);

    // Secondary imported article with two YouTube embeds must also carry distinct titles
    await page.goto('./writing/how-my-ugc-journey-is-going-and-how/');
    const ugcFilms = page.locator('.article-film');
    await expect(ugcFilms).toHaveCount(2);
    const ugcFilmLabels = await ugcFilms.evaluateAll((els) =>
      els.map((el) => (el.textContent || '').replace(/\s+/g, ' ').trim()),
    );
    expect(ugcFilmLabels[0], 'two YouTube embeds in UGC article must have distinct labels').not.toBe(ugcFilmLabels[1]);

    // 2. /work-with-me/ routes directly to /press/kit/ and exposes /media-kit/
    await page.goto('./work-with-me/');
    await expect(page.locator('.ww-press a')).toHaveAttribute('href', /\/press\/kit\/$/);
    await expect(page.locator('main a[href$="/media-kit/"]').first()).toBeVisible();

    // 3. /links/ at 390x844: zero overflow, Bluesky handle fits cleanly, Press/Media Kit link present
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('./links/');
    const linksOverflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(linksOverflow, '/links/ mobile horizontal overflow').toBeLessThanOrEqual(0);
    await expect(page.locator('main a[href*="/press"], main a[href*="/media-kit"]').first()).toBeVisible();

    const blueskyTruncated = await page.evaluate(() => {
      const bsky = Array.from(document.querySelectorAll<HTMLElement>('main a')).find((a) =>
        /bsky\.app/i.test(a.getAttribute('href') || ''),
      );
      if (!bsky) return false;
      return bsky.scrollWidth > bsky.clientWidth + 2;
    });
    expect(blueskyTruncated, '/links/ Bluesky tile must not truncate handle horizontally at 390px').toBe(false);
  });
});
