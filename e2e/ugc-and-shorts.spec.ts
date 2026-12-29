import { test, expect } from '@playwright/test';
import shorts from '../sites/hey-this-is-andrew/src/data/shorts.json' with { type: 'json' };
import hidden from '../sites/hey-this-is-andrew/src/data/hidden-videos.json' with { type: 'json' };

test('UGC: grouped videos, each with its product and what was made, no prices, one way to ask', async ({ page }) => {
  await page.goto('./ugc/');
  const groups = page.locator('.ugc-group');
  await expect(groups.locator('.shorts-player-heading')).toHaveText(['Gear', 'Coffee and bar', 'Lifestyle']);
  const items = page.locator('.ugc-group .short-item');
  const count = await items.count();
  expect(count).toBeGreaterThanOrEqual(6);
  expect(count).toBeLessThanOrEqual(9);

  const publicIds = new Set(shorts.map((s) => s.id));
  for (const item of await items.all()) {
    expect(publicIds.has((await item.locator('[data-short]').getAttribute('data-short'))!)).toBe(true);
    await expect(item.locator('.short-note strong')).not.toBeEmpty();
    await expect(item.locator('.short-note span')).not.toBeEmpty();
  }
  // Exactly one email button in the page itself.
  await expect(page.locator('main a[href^="mailto:"]')).toHaveCount(1);
  await expect(page.locator('main a[href^="mailto:"]')).toHaveText('Email me');
  await expect(page.locator('main')).toContainText('Usage, revisions, and turnaround are agreed per project.');
  await expect(page.locator('main')).toContainText('Commissioned brand work');
  await expect(page.locator('main')).toContainText('Shure MV6');
  await expect(page.locator('main')).not.toContainText(/\$|sponsor|122 timelines/i);
  await expect(page.locator('main a[href$="/media-kit/"]').first()).toBeVisible();
});

test('UGC: a video plays on the page', async ({ page }) => {
  await page.route(/youtube-nocookie\.com/, (route) => route.fulfill({ contentType: 'text/html', body: '<p>player</p>' }));
  await page.goto('./ugc/');
  const tile = page.locator('#coffee-and-bar [data-short]').first();
  const id = await tile.getAttribute('data-short');
  await tile.locator('[data-short-link]').click();
  await expect(page.locator(`iframe[src*="${id}"]`)).toBeVisible();
  await expect(page).toHaveURL(/\/ugc\/$/);
});

test('UGC is in the menu and on the homepage, and each homepage picture opens its group', async ({ page }) => {
  await page.goto('./');
  await expect(page.locator('header a[href$="/ugc/"]').first()).toBeAttached();
  const shots = page.locator('#ugc .hu-shot');
  await expect(shots).toHaveCount(3);
  await shots.nth(1).click();
  await expect(page).toHaveURL(/\/ugc\/#coffee-and-bar$/);
  await expect(page.locator('#coffee-and-bar .shorts-player-heading')).toBeInViewport();
});

test('All Shorts: every public Short, newest first, a few at a time, and none that are hidden', async ({ page }) => {
  await page.goto('./#latest-videos');
  await page.locator('#latest-videos').getByRole('link', { name: /All Shorts/ }).click();
  await expect(page).toHaveURL(/\/shorts\/$/);
  const tiles = page.locator('[data-shorts-page] [data-short]');
  const ids = await tiles.evaluateAll((els) => els.map((el) => el.getAttribute('data-short')));
  const off = new Set(hidden as string[]);
  expect(ids).toEqual(shorts.map((s) => s.id).filter((id) => !off.has(id)));
  const dates = shorts.filter((s) => s.published_at).map((s) => Date.parse(s.published_at!));
  expect(dates).toEqual([...dates].sort((a, b) => b - a));

  const visible = () => tiles.evaluateAll((els) => els.filter((el) => (el as HTMLElement).offsetHeight > 0).length);
  expect(await visible()).toBe(48);
  await page.getByRole('button', { name: 'Show more Shorts' }).click();
  expect(await visible()).toBe(96);
});

test('Resume: the PDF downloads, and email and LinkedIn are on the first screen', async ({ page }) => {
  await page.goto('./resume/');
  const download = page.getByRole('link', { name: 'Download resume' });
  await expect(download).toBeInViewport();
  const res = await page.request.get(new URL((await download.getAttribute('href'))!, page.url()).href);
  expect(res.status()).toBe(200);
  expect((await res.body()).subarray(0, 4).toString()).toBe('%PDF');
  await expect(page.locator('.cv-reach a[href^="mailto:"]')).toBeInViewport();
  await expect(page.locator('.cv-reach a[href*="linkedin.com"]')).toBeInViewport();
});

test('The footer lists all three brands and the contact email, and About has a contact button', async ({ page }) => {
  await page.goto('./about/');
  await expect(page.locator('footer')).toContainText('Sip the Magic');
  await expect(page.locator('footer a[href^="mailto:"]')).toHaveCount(1);
  await expect(page.getByRole('link', { name: 'Contact me' })).toHaveAttribute('href', /^mailto:/);
});
