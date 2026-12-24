import { test, expect } from '@playwright/test';

/*
 * The homepage banner: the work, not the face. One line in type over a frame
 * of Andrew's, two buttons, and a rail of the newest work across the brands.
 */
test.describe('Home banner', () => {
  test('leads with words and two actions, not a portrait or a second logo', async ({ page }) => {
    await page.goto('./');
    const banner = page.locator('#overview');
    await expect(banner.getByRole('heading', { level: 2 })).toHaveText(/Building\s+media brands\s+in public\./);
    await expect(banner.getByRole('link', { name: 'Subscribe on YouTube' })).toHaveAttribute('href', /^https:\/\/www\.youtube\.com\//);
    await expect(banner.getByRole('link', { name: 'Work With Me' })).toHaveAttribute('href', /\/work-with-me\/$/);
    // One picture behind the words, decorative, and it loads.
    const frame = banner.locator('.hb-media img');
    await expect(frame).toHaveCount(1);
    await expect(frame).toHaveAttribute('alt', '');
    await expect.poll(() => frame.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBeGreaterThan(0);
    await expect(banner.locator('img[alt*="HEY_THISISANDREW"], .ui-spotlight-slide')).toHaveCount(0);
  });

  test('rail: linked work, two at most from a brand, none repeated below', async ({ page }) => {
    await page.goto('./');
    const items = page.locator('.hb-item');
    test.skip((await items.count()) === 0, 'no posts with images in this build');
    expect(await items.count()).toBeLessThanOrEqual(4);
    const rail = await items.evaluateAll((els) => els.map((el) => ({
      brand: el.querySelector('.hb-meta')!.textContent!.split('·')[0].trim(),
      href: el.querySelector<HTMLAnchorElement>('.hb-link')!.href,
      title: el.querySelector('.hb-link')!.textContent!.trim(),
    })));
    const below = await page.locator('#latest-videos a[href]').evaluateAll((els) => els.map((el) => (el as HTMLAnchorElement).href));
    for (const item of rail) {
      expect(item.href).toMatch(/^https?:\/\//);
      expect(item.title).not.toBe('');
      expect(rail.filter((other) => other.brand === item.brand).length).toBeLessThanOrEqual(2);
      expect(below).not.toContain(item.href);
    }
  });

  test('words, buttons and rail stay clear of each other, and the brands follow on closely', async ({ browser }, testInfo) => {
    const sizes = [
      { label: '13" iPad Pro landscape', width: 1376, height: 920 },
      { label: '13" iPad Pro More Space', width: 1668, height: 1143 },
      { label: '13" iPad Pro ~115% zoom', width: 1196, height: 800 },
      { label: '13" iPad Pro ~125% zoom', width: 1100, height: 736 },
      { label: '13" iPad Pro portrait', width: 1032, height: 1260 },
      { label: 'laptop', width: 1440, height: 900 },
      { label: 'phone', width: 390, height: 844 },
      { label: 'small phone', width: 320, height: 568 },
      { label: 'phone landscape', width: 844, height: 390 },
    ];
    const ctx = await browser.newContext({ baseURL: testInfo.project.use.baseURL, hasTouch: true });
    const page = await ctx.newPage();
    for (const { label, ...size } of sizes) {
      await page.setViewportSize(size);
      await page.goto('./');
      const m = await page.evaluate(() => {
        // Page positions: a reload may keep where the last one was scrolled.
        const box = (sel: string) => {
          const r = document.querySelector(sel)!.getBoundingClientRect();
          return { top: r.top + window.scrollY, bottom: r.bottom + window.scrollY };
        };
        const rail = document.querySelector<HTMLElement>('.hb-rail');
        return {
          header: box('.site-nav-spacer').bottom,
          kicker: box('.hb-kicker').top,
          title: box('.hb-title').bottom,
          actionsTop: box('.hb-actions').top,
          actions: box('.hb-actions').bottom,
          rail: rail?.offsetParent ? box('.hb-rail').top : null,
          banner: box('#overview').bottom,
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        };
      });
      expect(m.kicker, `${label}: words clear the header`).toBeGreaterThanOrEqual(m.header);
      expect(m.actionsTop, `${label}: buttons under the words`).toBeGreaterThanOrEqual(m.title);
      if (m.rail !== null) expect(m.rail - m.actions, `${label}: rail under the buttons`).toBeGreaterThanOrEqual(16);
      expect(m.overflow, `${label}: no sideways scroll`).toBeLessThanOrEqual(0);
      if (size.height >= 700) {
        expect(m.actions, `${label}: buttons on the first screen`).toBeLessThanOrEqual(size.height);
        expect(m.banner, `${label}: the brands start on the first screen`).toBeLessThan(size.height);
      }
    }
    await ctx.close();
  });
});
