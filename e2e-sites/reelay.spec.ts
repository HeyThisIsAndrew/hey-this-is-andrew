import AxeBuilder from '@axe-core/playwright';
import { test, expect, type Page } from '@playwright/test';
import { address } from './helpers/sites.mjs';
import { watchOutside } from './helpers/network';

/** Reelay's menus and demos, by keyboard only, and nothing that moves for ever. */
const SITE = 'reelay';
const errorsIn = async (page: Page, within: string) => {
  const { violations } = await new AxeBuilder({ page }).include(within).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  return violations.flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.target.join(' ')} ${n.failureSummary}`));
};
/** The demos sit in rows that open, one at a time: open the one that holds this. */
async function openRowOf(page: Page, sel: string) {
  const button = page.locator(`[data-accordion-row]:has(${sel}) button[aria-expanded]`).first();
  if (!(await button.count()) || (await button.getAttribute('aria-expanded')) === 'true') return;
  await button.press('Enter');
  await expect(page.locator(sel).first()).toBeVisible();
  await page.waitForTimeout(500);
}
const focusIsIn = (page: Page, sel: string) => page.evaluate((s) => Boolean(document.querySelector(s)?.contains(document.activeElement)), sel);

test.beforeEach(async ({ context, page }) => {
  await watchOutside(context);
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

test('the menu opens, holds focus and closes by keyboard', async ({ page }) => {
  await page.goto(address(SITE));
  const button = page.locator('.mh-toggle');
  await button.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#site-menu')).toBeVisible();
  expect(await errorsIn(page, '#site-menu')).toEqual([]);
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press('Tab');
    expect(await focusIsIn(page, '.masthead'), `after ${i + 1} tabs`).toBe(true);
  }
  await page.keyboard.press('Escape');
  await expect(page.locator('#site-menu')).toBeHidden();
  await expect(button).toBeFocused();
});

test('the list of sections works by keyboard, with no hidden stops', async ({ page, isMobile }) => {
  await page.goto(address(SITE, 'ai/'));
  if (!isMobile) {
    // On a computer the list is always there, and shows its words on focus.
    const link = page.locator('[data-pn-link]').last();
    await link.focus();
    await expect(link).toBeFocused();
    await expect.poll(async () => (await link.boundingBox())?.width ?? 0).toBeGreaterThan(60);
    await page.keyboard.press('Enter');
    await expect(page.locator(`[id="${(await link.getAttribute('href'))!.slice(1)}"]`)).toBeInViewport();
    return;
  }
  const handle = page.locator('[data-pn-handle]');
  await handle.focus();
  await page.keyboard.press('Tab');
  expect(await focusIsIn(page, '#page-nav'), 'closed, its links are not stops').toBe(false);
  await handle.focus();
  await page.keyboard.press('Enter');
  await expect(handle).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('[data-pn-link]').first()).toBeVisible();
  expect(await errorsIn(page, '#page-nav')).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(handle).toHaveAttribute('aria-expanded', 'false');
  await expect(handle).toBeFocused();
});

test('every keyboard stop can be seen', async ({ page }) => {
  for (const path of ['', 'ai/', 'features/automations/', 'features/library/', 'support/']) {
    await page.goto(address(SITE, path));
    for (let i = 0; i < 60; i++) {
      await page.keyboard.press('Tab');
      const bad = await page.evaluate(() => {
        const at = document.activeElement as HTMLElement;
        if (!at || at === document.body) return '';
        const box = at.getBoundingClientRect();
        const holder = at.closest('.help-search-bar') ?? at;
        const ring = getComputedStyle(holder);
        const seen = (ring.outlineStyle !== 'none' && parseFloat(ring.outlineWidth) >= 1) || ring.boxShadow !== 'none';
        return box.width > 4 && box.height > 4 && seen ? '' : at.outerHTML.slice(0, 140);
      });
      expect(bad, `${path || 'home'}, stop ${i + 1}`).toBe('');
    }
  }
});

test('tabs move with the arrow keys and show their panel', async ({ page }) => {
  for (const [path, tabs] of [['', '.ws-tabs'], ['ai/', '.ex-tabs']]) {
    await page.goto(address(SITE, path));
    await openRowOf(page, tabs);
    const tab = page.locator(`${tabs} [role="tab"]`);
    await tab.first().focus();
    await page.keyboard.press('ArrowRight');
    await expect(tab.nth(1)).toBeFocused();
    await expect(tab.nth(1)).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator(`#${await tab.nth(1).getAttribute('aria-controls')}`)).toBeVisible();
  }
});

test('the player demo starts only when asked, and stops by keyboard', async ({ page }) => {
  await page.goto(address(SITE, 'features/library/'));
  await openRowOf(page, '[data-player-demo]');
  const time = page.locator('[data-pd-time]');
  const play = page.locator('[data-pd-play]');
  await play.scrollIntoViewIfNeeded();
  await page.waitForTimeout(1200);
  await expect(time).toHaveText('0:00');
  await play.focus();
  await page.keyboard.press('Enter');
  await expect(time).not.toHaveText('0:00');
  await expect(play).toHaveAccessibleName('Pause');
  await page.keyboard.press('Enter');
  await expect(play).toHaveAccessibleName('Play');
});

test('nothing moves by itself for more than five seconds', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  for (const path of ['', 'features/', 'features/library/', 'features/automations/', 'ai/', 'download/']) {
    await page.goto(address(SITE, path));
    const endless = await page.evaluate(() => document.getAnimations({ subtree: true } as never)
      .filter((a) => a.timeline instanceof DocumentTimeline && Number(a.effect?.getComputedTiming().endTime) > 5000)
      .map((a) => (a as CSSAnimation).animationName));
    expect(endless, path || 'home').toEqual([]);
  }
});

test('at 200 percent zoom, and on the narrowest phones, nothing scrolls sideways', async ({ page }) => {
  for (const path of ['', 'features/', 'features/automations/', 'features/library/', 'pricing/', 'support/', 'privacy/', 'security/']) {
    await page.goto(address(SITE, path));
    for (const width of [720, 320]) {
      await page.setViewportSize({ width, height: 640 });
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${path} at ${width}`).toBeLessThanOrEqual(0);
    }
  }
});
