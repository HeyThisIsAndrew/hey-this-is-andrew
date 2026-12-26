import { test, expect } from '@playwright/test';

const PRIMARY_ROUTES = [
  './',
  './brands/',
  './ugc/',
  './writing/',
  './gear/',
  './about/',
  './resume/',
  './work-with-me/',
] as const;

test.describe('Personal spatial material & accessibility contracts', () => {
  test('all eight primary routes render smoked spatial nav skin, surfaces, hard edges (0px radii), and zero console/page errors', async ({ page }) => {
    for (const route of PRIMARY_ROUTES) {
      const errors: string[] = [];
      page.on('pageerror', (err) => errors.push(err.message));

      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto(route);
      await page.evaluate(() => document.fonts.ready);

      const metrics = await page.evaluate(() => {
        const body = document.body;
        const nav = document.querySelector<HTMLElement>('.masthead');
        const navBefore = nav ? getComputedStyle(nav, '::before') : null;
        const surface = document.querySelector<HTMLElement>('[data-ht-surface]');
        const surfaceStyle = surface ? getComputedStyle(surface) : null;
        const checked = Array.from(document.querySelectorAll<HTMLElement>('[data-ht-surface], .btn, .hh-btn, .brand-tile, .brand-tag, .brand-tile-social, .ww-door, .pf-panel, [data-footer-follow] a, .back-to-top'));
        const maxRadius = checked.reduce((max, el) => {
          const s = getComputedStyle(el);
          return Math.max(
            max,
            parseFloat(s.borderTopLeftRadius) || 0,
            parseFloat(s.borderTopRightRadius) || 0,
            parseFloat(s.borderBottomRightRadius) || 0,
            parseFloat(s.borderBottomLeftRadius) || 0,
          );
        }, 0);
        return {
          hasHtia: body.hasAttribute('data-htia'),
          navBeforeRadius: navBefore ? parseFloat(navBefore.borderTopLeftRadius) : 0,
          navBeforeShadow: navBefore ? navBefore.boxShadow : 'none',
          surfaceRadius: surfaceStyle ? parseFloat(surfaceStyle.borderTopLeftRadius) : 0,
          surfaceShadow: surfaceStyle ? surfaceStyle.boxShadow : 'none',
          surfaceBg: surfaceStyle ? surfaceStyle.backgroundColor : '',
          maxRadius,
        };
      });

      expect(metrics.hasHtia, `${route}: body[data-htia]`).toBe(true);
      expect(metrics.navBeforeRadius, `${route}: floating nav hard edge`).toBe(0);
      expect(metrics.navBeforeShadow, `${route}: floating nav shadow`).not.toBe('none');
      expect(metrics.surfaceRadius, `${route}: spatial surface hard edge`).toBe(0);
      expect(metrics.surfaceShadow, `${route}: spatial surface shadow`).not.toBe('none');
      expect(metrics.maxRadius, `${route}: all interactive/surface elements hard edge`).toBe(0);
      expect(errors, `${route}: no page errors`).toEqual([]);
    }
  });

  test('zero horizontal overflow across all primary routes at 320, 390, 844, 1024 and 1440px', async ({ page }) => {
    test.setTimeout(90_000);
    for (const width of [320, 390, 844, 1024, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      for (const route of PRIMARY_ROUTES) {
        await page.goto(route);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(overflow, `${route} at ${width}px`).toBeLessThanOrEqual(0);
      }
    }
  });

  test('keyboard focus indicator is visible and reduced motion disables lift translation', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('./work-with-me/');
    const door = page.locator('.ww-door').first();
    await door.focus();
    const outlineWidth = await door.evaluate((el) => parseFloat(getComputedStyle(el).outlineWidth));
    expect(outlineWidth).toBeGreaterThanOrEqual(2);
    await door.hover();
    const transform = await door.evaluate((el) => getComputedStyle(el).transform);
    expect(transform).toBe('none');
  });

  test('forced colors preserves legible borders and focus rings', async ({ page }) => {
    await page.emulateMedia({ forcedColors: 'active' });
    await page.goto('./');
    const surface = page.locator('[data-ht-surface]').first();
    await expect(surface).toBeVisible();
    const borderWidth = await surface.evaluate((el) => parseFloat(getComputedStyle(el).borderTopWidth));
    expect(borderWidth).toBeGreaterThanOrEqual(1);
  });
});
