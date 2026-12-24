import AxeBuilder from '@axe-core/playwright';
import { test, expect, type Page } from '@playwright/test';
import { address } from './helpers/sites.mjs';
import { watchOutside } from './helpers/network';

/**
 * HEY_THISISANDREW's menus and pop-ups, by keyboard only: each opens, holds the
 * focus, has no accessibility errors while open, closes with Escape, and gives
 * the focus back to the button that opened it.
 */
const SITE = 'hey-this-is-andrew';
const POPUPS: { name: string; page: string; opener: string; panel: string }[] = [
  { name: 'menu', page: '', opener: '.mh-toggle', panel: '#site-menu' },
  { name: 'video player', page: '', opener: '[data-video-player]', panel: '#video-player' },
  { name: 'referrals', page: 'gear/', opener: '[data-referrals-open]', panel: '#gear-referrals-modal' },
  { name: 'inquiry form', page: 'ccc/', opener: 'a[data-open-ccc-modal]', panel: '#ccc-inquiry-modal' },
  { name: 'QR code', page: 'links/', opener: '[data-qr-open]', panel: '#links-hub-qr' },
  { name: 'photo wall', page: 'brands/sip-the-magic/', opener: '.photo-column:visible .photo-item:not([tabindex="-1"])', panel: '.photo-viewport' },
];
const errorsIn = async (page: Page, within: string) => {
  const { violations } = await new AxeBuilder({ page }).include(within).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  return violations.flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.target.join(' ')} ${n.failureSummary}`));
};

test.beforeEach(async ({ context, page }) => {
  await watchOutside(context);
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

for (const { name, page: path, opener, panel } of POPUPS) {
  test(`${name}: opens, holds focus and closes by keyboard`, async ({ page }) => {
    await page.goto(address(SITE, path));
    await page.waitForLoadState('load');
    const button = page.locator(opener).first();
    await button.scrollIntoViewIfNeeded();
    await button.focus();
    await page.waitForTimeout(300);
    await page.keyboard.press('Enter');
    const box = page.locator(panel).first();
    await expect(box).toBeVisible();
    await page.waitForTimeout(700);
    expect(await page.evaluate(() => document.activeElement === document.body)).toBe(false);
    expect(await errorsIn(page, panel)).toEqual([]);
    // Tab right round, and never land on the page behind.
    for (let i = 0; i < 45; i++) {
      await page.keyboard.press('Tab');
      const lost = await page.evaluate((sel) => {
        const at = document.activeElement;
        const holder = document.querySelector(sel);
        if (!at || at === document.body || holder?.contains(at) || at.closest('.mh, header, [data-photo-hud], [data-photo-actions]')) return '';
        return at.outerHTML.slice(0, 160);
      }, panel);
      expect(lost, `after ${i + 1} tabs`).toBe('');
    }
    // Inside a YouTube frame, Escape belongs to YouTube: Tab on to the player's own buttons first.
    while (await page.evaluate(() => document.activeElement?.tagName === 'IFRAME')) await page.keyboard.press('Tab');
    await page.keyboard.press('Escape');
    if (name !== 'photo wall') await expect(box).toBeHidden();
    // The photo wall repeats its photos, so the copy that was open counts as the same one.
    const photo = await button.getAttribute('data-photo-index');
    await expect(photo ? page.locator(`[data-photo-index="${photo}"]:focus`) : button).toBeFocused();
  });
}

test('search: opens by keyboard, finds a page and closes', async ({ page }) => {
  await page.goto(address(SITE));
  await page.keyboard.press('Control+k');
  const input = page.locator('#cmd-palette-input');
  await expect(input).toBeFocused();
  await input.fill('gear');
  await expect(page.locator('#cmd-palette-results [role="option"]').first()).toBeVisible();
  expect(await errorsIn(page, '#command-palette')).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(input).toBeHidden();
});

test('the moving photo wall has a pause button', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto(address(SITE, 'brands/sip-the-magic/'));
  const toggle = page.locator('[data-photo-reels-toggle]');
  await toggle.scrollIntoViewIfNeeded();
  const moving = () => page.evaluate(() => [...document.querySelectorAll('.photo-track')].flatMap((t) => t.getAnimations()).filter((a) => a.playState === 'running').length);
  await expect.poll(moving).toBeGreaterThan(0);
  await toggle.focus();
  await page.keyboard.press('Enter');
  await expect(toggle).toHaveAccessibleName('Play moving photos');
  await expect.poll(moving).toBe(0);
  await page.keyboard.press('Enter');
  await expect(toggle).toHaveAccessibleName('Pause moving photos');
  await page.mouse.move(2, 2);
  await expect.poll(moving).toBeGreaterThan(0);
});

test('at 200 percent zoom, and on the narrowest phones, nothing scrolls sideways', async ({ page }) => {
  for (const path of ['', 'about/', 'gear/', 'ccc/', 'writing/', 'work-with-me/', 'resume/']) {
    await page.goto(address(SITE, path));
    for (const width of [720, 320]) {
      await page.setViewportSize({ width, height: 640 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${path} at ${width}`).toBeLessThanOrEqual(0);
    }
  }
});
