import AxeBuilder from '@axe-core/playwright';
import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import { SITES, TEST_TRACKERS, trackedAddress as address } from './helpers/sites.mjs';
import { isLocal } from './helpers/network';

/**
 * The cookie bar, tried out on every site with a made-up list of trackers, so
 * it is known to work before a site ever needs it. The test server swaps the
 * page's own list (src/data/trackers.ts) for this one, and stand-ins answer for
 * Google, Meta and the rest. No real tracker is contacted.
 */
/** Tag Manager's stand-in: sets its cookies, brings in a pixel, and reports each page_view. */
const GTM = `(() => {
  document.cookie = '_ga=1; path=/'; document.cookie = '_ga_X=1; path=/'; document.cookie = '_fbp=1; path=/';
  localStorage.setItem('_test_id', '1');
  (window.google_tag_manager ||= {})['GTM-TEST'] = {};
  const pixel = document.createElement('script'); pixel.src = 'https://connect.facebook.net/en_US/fbevents.js'; document.head.append(pixel);
  const hit = (item) => { if (item.event === 'page_view') fetch('https://www.google-analytics.com/g/collect?p=' + encodeURIComponent(item.page_path), { mode: 'no-cors' }); };
  window.dataLayer.forEach(hit);
  const push = window.dataLayer.push; window.dataLayer.push = (...items) => { items.forEach(hit); return push.apply(window.dataLayer, items); };
  addEventListener('pagehide', () => navigator.sendBeacon('https://www.google-analytics.com/g/collect?p=leaving'));
})();`;
const ASK = 'We use cookies to see what people read and to measure our ads. Nothing is tracked unless you say yes.';

/** Everything asked of a tracker, in order, short enough to read. */
async function withTrackers(context: BrowserContext): Promise<string[]> {
  const hits: string[] = [];
  await context.route((url) => !isLocal(url.href), (route) => {
    const url = new URL(route.request().url());
    const known = TEST_TRACKERS.some((t) => t.hosts.includes(url.hostname));
    if (!known) return route.abort();
    hits.push(url.pathname === '/g/collect' ? `page_view ${url.searchParams.get('p')}` : url.pathname);
    return route.fulfill({ contentType: 'text/javascript', body: url.pathname === '/gtm.js' ? GTM : '' });
  });
  return hits;
}

const LOADED = ['/en_US/fbevents.js', '/gtm.js', '/t.js'];
const bar = (page: Page) => page.locator('[data-consent]');
const button = (page: Page, name: string) => bar(page).getByRole('button', { name, exact: true });
const footerLink = (page: Page) => page.locator('footer [data-consent-open]').first();
const trackingLeft = async (page: Page) => [
  ...(await page.context().cookies()).map((c) => c.name),
  ...await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('_test'))),
];
/** What a page asks of its trackers is started when the browser is idle, so give it room to misbehave. */
const settle = (page: Page) => page.waitForTimeout(1300);

for (const site of SITES) {
  test.describe(site.name, () => {
    let hits: string[];
    const home = address(site.name);
    test.beforeEach(async ({ context, page }) => {
      hits = await withTrackers(context);
      // Venom Lab's opening doors and 3D scene are not what is tested here, and
      // drawing them without a graphics card takes most of a minute.
      if (site.name === 'venomslab') await page.emulateMedia({ reducedMotion: 'reduce' });
      await context.addInitScript(() => sessionStorage.setItem('venomslab_intro_seen', '1'));
    });

    test('nothing before an answer: not by scrolling, clicking or waiting half a minute', async ({ page }) => {
      await page.clock.install();
      await page.goto(home);
      await expect(bar(page)).toBeVisible();
      await expect(bar(page).locator('[data-consent-text]')).toHaveText(ASK);
      await page.mouse.move(200, 300);
      await page.mouse.wheel(0, 1200);
      await page.mouse.click(4, 400);
      await page.keyboard.press('Shift');
      await page.clock.fastForward(31_000);
      await settle(page);
      expect(hits).toEqual([]);
      expect(await page.evaluate(() => 'dataLayer' in window)).toBe(false);
      expect(await trackingLeft(page)).toEqual([]);
      // Ignoring it is not a yes on the next page either.
      await page.reload();
      await settle(page);
      await expect(bar(page)).toBeVisible();
      expect(hits).toEqual([]);
    });

    test('Accept: each tracker loads once, and the page counts once, now and on the next visit', async ({ page }) => {
      await page.goto(home);
      await button(page, 'Accept').click();
      await expect(bar(page)).toBeHidden();
      await expect.poll(() => [...hits].sort()).toEqual([...LOADED, 'page_view /'].sort());
      await settle(page);
      expect(hits).toHaveLength(4);
      hits.length = 0;
      await page.goto('about:blank');
      hits.length = 0;
      await page.goto(home);
      await settle(page);
      await expect(bar(page)).toBeHidden();
      expect([...hits].sort()).toEqual([...LOADED, 'page_view /'].sort());
    });

    test('No thanks: nothing, now or on the next visit, and the bar stays away', async ({ page }) => {
      await page.goto(home);
      await button(page, 'No thanks').click();
      await expect(bar(page)).toBeHidden();
      await settle(page);
      await page.reload();
      await settle(page);
      await expect(bar(page)).toBeHidden();
      expect(hits).toEqual([]);
      expect(await trackingLeft(page)).toEqual([]);
    });

    test('Global Privacy Control is a no, with no bar', async ({ page }) => {
      await page.addInitScript(() => Object.defineProperty(Navigator.prototype, 'globalPrivacyControl', { get: () => true }));
      await page.goto(home);
      await settle(page);
      await expect(bar(page)).toBeHidden();
      await footerLink(page).click();
      await expect(bar(page)).toContainText('Global Privacy Control');
      await expect(button(page, 'Accept')).toBeHidden();
      expect(hits).toEqual([]);
    });

    test('changing yes to no stops everything at once and deletes the cookies', async ({ page }) => {
      await page.goto(home);
      await button(page, 'Accept').click();
      await expect.poll(() => hits.length).toBe(4);
      expect(await trackingLeft(page)).toContain('_ga');
      hits.length = 0;
      await footerLink(page).click();
      await expect(bar(page)).toContainText('Tracking is on right now.');
      await Promise.all([page.waitForEvent('load'), button(page, 'No thanks').click()]);
      await settle(page);
      expect(hits).toEqual([]); // not even the "leaving" beacon
      expect(await trackingLeft(page)).toEqual([]);
      await expect(bar(page)).toBeHidden();
      // And back again.
      await footerLink(page).click();
      await expect(bar(page)).toContainText('Tracking is off right now.');
      await button(page, 'Accept').click();
      await expect.poll(() => [...hits].sort()).toEqual([...LOADED, 'page_view /'].sort());
    });

    test('the answer lasts six months, and a new tracker asks again', async ({ page }) => {
      await page.goto(home);
      await button(page, 'Accept').click();
      const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('cookie-choice')!));
      const months = (saved.until - Date.now()) / (30.4 * 24 * 3600 * 1000);
      expect(months).toBeGreaterThan(5.9);
      expect(months).toBeLessThan(6.2);
      for (const change of [{ until: Date.now() - 1 }, { trackers: ['gtm-test'] }]) {
        await page.evaluate((record) => localStorage.setItem('cookie-choice', JSON.stringify(record)), { ...saved, ...change });
        await page.goto('about:blank');
        hits.length = 0;
        await page.goto(home);
        await expect(bar(page)).toBeVisible();
        await settle(page);
        expect(hits).toEqual([]);
      }
    });

    test('works by keyboard, and gives focus back', async ({ page }) => {
      await page.goto(home);
      await expect(bar(page)).toBeVisible();
      // Reached early: right after the skip link.
      await page.keyboard.press('Tab');
      await expect(page.locator(':focus')).toHaveText(/skip/i);
      await page.keyboard.press('Tab');
      await expect(button(page, 'Accept')).toBeFocused();
      await expect(button(page, 'Accept')).toHaveCSS('outline-style', 'solid');
      await page.keyboard.press('Tab');
      await expect(button(page, 'No thanks')).toBeFocused();
      await page.keyboard.press('Escape'); // closing it is a no
      await expect(bar(page)).toBeHidden();
      expect(await page.evaluate(() => JSON.parse(localStorage.getItem('cookie-choice')!).answer)).toBe('no');

      await footerLink(page).focus();
      await page.keyboard.press('Enter');
      await expect(bar(page).locator('[data-consent-text]')).toBeFocused();
      await page.keyboard.press('Escape');
      await expect(bar(page)).toBeHidden();
      await expect(footerLink(page)).toBeFocused();
      expect(hits).toEqual([]);
    });

    test('small, fair and out of the way', async ({ page }) => {
      await page.addInitScript(() => {
        (window as any).shifts = [];
        new PerformanceObserver((list) => list.getEntries().forEach((e: any) => e.sources.forEach((s: any) => {
          if (s.node?.closest?.('[data-consent]')) (window as any).shifts.push(e.value);
        }))).observe({ type: 'layout-shift', buffered: true });
      });
      await page.goto(home);
      await expect(bar(page)).toBeVisible();
      const look = (name: string) => button(page, name).evaluate((el) => {
        const { fontSize, fontWeight, color, backgroundColor, borderColor } = getComputedStyle(el);
        const { width, height } = el.getBoundingClientRect();
        return { fontSize, fontWeight, color, backgroundColor, borderColor, width: Math.round(width), height: Math.round(height) };
      });
      // Solid, so the words never mix with the page behind them.
      expect(await bar(page).evaluate((el) => getComputedStyle(el).backgroundColor)).toMatch(/^(rgb\(|#|color\(srgb [\d. ]+\)$)/);
      expect(await look('Accept')).toEqual(await look('No thanks'));
      expect((await look('Accept')).height).toBeGreaterThanOrEqual(44);
      const box = (await bar(page).boundingBox())!;
      const view = page.viewportSize()!;
      expect(box.height / view.height).toBeLessThan(0.25);
      expect(Math.round(box.y + box.height)).toBe(view.height);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
      expect(await page.evaluate(() => (window as any).shifts)).toEqual([]);
      // The very end of the page can be scrolled clear of the bar.
      await footerLink(page).scrollIntoViewIfNeeded();
      await page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
      await expect.poll(async () => {
        const link = await footerLink(page).boundingBox();
        return link ? Math.round(link.y + link.height) <= Math.ceil((await bar(page).boundingBox())!.y) : false;
      }).toBe(true);

      const { violations } = await new AxeBuilder({ page }).include('[data-consent]').analyze();
      expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.failureSummary)}`)).toEqual([]);
    });
  });
}

test('sites that change page without reloading count each page once', async ({ page, context }) => {
  const hits = await withTrackers(context);
  await page.goto(address('hey-this-is-andrew', 'about/'));
  await button(page, 'Accept').click();
  await expect.poll(() => hits.filter((h) => h.startsWith('page_view'))).toEqual(['page_view /about/']);
  await page.locator('footer a[href="/privacy/"], footer a[href="/privacy"]').first().click();
  await expect(page).toHaveURL(/\/privacy\/?$/);
  await settle(page);
  expect(hits.filter((h) => h.startsWith('page_view')).map((h) => h.replace(/\/$/, ''))).toEqual(['page_view /about', 'page_view /privacy']);
  expect(hits.filter((h) => h === '/gtm.js')).toHaveLength(1);
});

test('an unanswered bar follows the reader from page to page', async ({ page, context }) => {
  const hits = await withTrackers(context);
  await page.goto(address('hey-this-is-andrew', 'about/'));
  await expect(bar(page)).toBeVisible();
  await page.locator('footer a[href="/privacy/"], footer a[href="/privacy"]').first().click();
  await expect(page).toHaveURL(/\/privacy\/?$/);
  await expect(bar(page)).toBeVisible();
  await settle(page);
  expect(hits).toEqual([]);
});
