import { test, expect, type Page } from '@playwright/test';
import { followHeaderLink } from './helpers/header';
import articles from '../sites/hey-this-is-andrew/src/data/articles.json' with { type: 'json' };

async function navigate(page: Page, name: string, path: string) {
  await followHeaderLink(page, name);
  await expect(page).toHaveURL(new RegExp(`/hey-this-is-andrew/${path}/$`));
}

for (const start of ['./', './gear/']) {
  for (const reducedMotion of ['no-preference', 'reduce'] as const) {
    test(`Build Journal opens from the header twice, from ${start} with ${reducedMotion} motion`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion });
      await page.goto(start);
      await page.evaluate(() => {
        (window as any).__buildNavigation = 'same-document';
      });

      for (let visit = 0; visit < 2; visit++) {
        await navigate(page, 'Build Journal', 'writing');
        await expect(page.locator('.bip-line')).toBeVisible();
        await expect(page.locator('#building li')).toHaveCount(3);
        expect(await page.evaluate(() => (window as any).__buildNavigation)).toBe('same-document');
        await navigate(page, 'Gear', 'gear');
      }

      await page.goBack();
      await expect(page).toHaveURL(/\/hey-this-is-andrew\/writing\/$/);
      await page.goForward();
      await expect(page).toHaveURL(/\/gear\/$/);
    });
  }
}

test('Build redirect stub and /writing/ remain readable without JavaScript', async ({ browser, baseURL, request }) => {
  const redirectRes = await request.get('./build/');
  expect(redirectRes.status()).toBe(200);
  const redirectHtml = await redirectRes.text();
  expect(redirectHtml).toMatch(/<meta http-equiv="refresh" content="0;url=[^"]*\/writing\/#goals"/);
  expect(redirectHtml).toMatch(/href="[^"]*\/writing\/#goals"/);

  const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
  const page = await context.newPage();
  await page.goto('./writing/');
  await expect(page.locator('#writing h2')).toHaveText('Notes from the build');
  await expect(page.locator('#writing .bip-list li a')).toHaveCount(Math.min(4, articles.length));
  await expect(page.locator('#goals h2')).toHaveText('Goals');
  await expect(page.locator('#goals li').first()).toBeVisible();
  const archiveLink = page.locator('.bip-archive-link');
  await expect(archiveLink).toContainText(`All articles (${articles.length})`);
  await archiveLink.click();
  await expect(page).toHaveURL(/\/writing\/archive\/$/);
  await expect(page.locator('main article a')).toHaveCount(articles.length);
  await context.close();
});
