import { test, expect, type Page } from '@playwright/test';
import { followHeaderLink } from './helpers/header';
const base = '/hey-this-is-andrew/';
async function navigateWithHeader(page: Page, name: string) {
  await followHeaderLink(page, name);
  await page.waitForFunction(() => document.querySelector('main')?.getAttribute('data-chrome-wired') === '1');
}

for (const viewport of [{ width: 390, height: 844 }, { width: 844, height: 390 }, { width: 1440, height: 900 }, { width: 3840, height: 2160 }]) {
  test(`all 61 gear products keep their text contained at ${viewport.width}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto(`${base}gear/`);
    // Every product is on the shelves from the start: no "show all" to press.
    await expect(page.locator('[data-grid-count]')).toHaveText('61 products');
    await expect(page.locator('[data-gear-item]:visible')).toHaveCount(61);
    const issues = await page.locator('[data-gear-item]').evaluateAll(cards => cards.flatMap(card => {
      const outer = card.getBoundingClientRect();
      return Array.from(card.querySelectorAll('h3, p, .store-cta')).filter(el => { const r = el.getBoundingClientRect(); return r.left < outer.left - 1 || r.right > outer.right + 1 || r.bottom > outer.bottom + 1 || el.scrollWidth > el.clientWidth + 1; }).map(el => el.textContent);
    }));
    expect(issues).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  });
}

for (const width of [390, 1440]) {
  test(`links identity, shared social icons and accessible QR dialog at ${width}`, async ({ page }) => {
    await page.setViewportSize({width,height:900});
    const requests: string[] = [];
    page.on('request', request => requests.push(request.url()));
    await page.goto(`${base}links/`);
    // One screen-reader h1 (2026-11-19); nothing visible repeats the logo.
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('h1')).toHaveClass(/\bvh\b/);
    await expect(page.locator('#scroll-progress')).toHaveCount(0);
    await expect(page.locator('.lh-profile img[alt="HEY_THISISANDREW"]')).toHaveAttribute('src', /hey-thisisandrew\..*\.png/);
    await expect(page.locator('img[alt="HEY_THISISANDREW"]')).toHaveCount(1);
    // The logo introduces the page, not a portrait.
    await expect(page.locator('.lh-portrait')).toHaveCount(0);
    await expect(page.locator('.lh-primary')).toHaveText(/Explore the full site/);
    // All seven accounts: YouTube as the main button, the rest by name.
    await expect(page.locator('.lh-channel')).toHaveText(/Subscribe on YouTube/);
    await expect(page.locator('.lh-socials .lh-social-name')).toHaveText(['Instagram', 'TikTok', 'Threads', 'Substack', 'Bluesky', 'LinkedIn']);
    await expect(page.locator(':is(.lh-channel, .lh-socials) svg')).toHaveCount(7);
    await expect(page.locator('.lh-brands a')).toHaveCount(3);
    await expect(page.locator('a[href^="mailto:"]:not(dialog a)')).toHaveCount(0);
    await expect(page.locator('.lh-tile')).toHaveCount(5);
    await expect(page.locator('a[href$="rss.xml"]')).toHaveCount(0);
    const trigger=page.getByRole('button',{name:'QR code',exact:true});
    await trigger.click();
    const dialog=page.getByRole('dialog',{name:'Keep in touch'});
    await expect(dialog).toBeVisible();
    await expect(dialog.locator('.qr-code svg')).toBeVisible();
    await expect(dialog.getByRole('link',{name:'Open my links'})).toHaveAttribute('href','https://heythisisandrew.github.io/hey-this-is-andrew/links/');
    await expect(dialog.getByRole('link',{name:'Contact'})).toHaveAttribute('href','mailto:heythisisandrewb@gmail.com');
    await expect(dialog.locator('img')).toHaveCount(0);
    // Opening focuses the dialog, never the X, so no square is drawn round it.
    await expect(dialog.getByRole('button',{name:'Close QR code'})).not.toBeFocused();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
    await trigger.click();
    await dialog.getByRole('button',{name:'Close QR code'}).click();
    await expect(dialog).toBeHidden();
    expect(requests.some(url=>url.includes('api.qrserver.com'))).toBe(false);
    expect(await page.evaluate(() => document.documentElement.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  });

  test(`router keeps menus, gear and brand navigation working on repeat visits at ${width}`, async ({ page }) => {
    await page.setViewportSize({width,height:900});
    await page.goto(`${base}gear/`);
    await page.evaluate(()=>{(window as any).__navigationIdentity='same-document';});
    for (let round=0;round<2;round++) {
      await navigateWithHeader(page,'Brands');
      await expect(page).toHaveURL(`${base}brands/`);
      await expect(page.getByRole('heading',{level:1,name:'Brands',exact:true})).toBeAttached();
      await expect(page.locator('.brand-tile')).toHaveCount(3);
      await expect(page.locator('.brand-tile-cta')).toHaveCount(3);
      await expect(page.locator('.brand-tile a a')).toHaveCount(0);
      await expect(page.locator('[data-bacc]')).toHaveCount(0);
      await page.getByRole('link',{name:'Explore BE Unconventional HQ',exact:true}).click();
      await expect(page).toHaveURL(`${base}brands/be-unconventional-hq/`);
      await navigateWithHeader(page,'Gear');
      await expect(page).toHaveURL(`${base}gear/`);
      await page.locator('#gear-search-input').fill('90mm');
      await expect(page.locator('[data-gear-item]:visible').first()).toContainText('90mm');
      await expect(page.locator('[data-grid-count]')).not.toHaveText('61 products');
      await page.locator('#gear-search-clear').click();
      await expect(page.locator('[data-gear-item]:visible')).toHaveCount(61);
      expect(await page.evaluate(()=>(window as any).__navigationIdentity)).toBe('same-document');
    }
    await navigateWithHeader(page,'Home');
    await expect(page.locator('[data-bacc]')).toHaveAttribute('data-ready','1');
    const last=page.locator('[data-bacc-trigger]').last();
    await last.click();
    await expect(last).toHaveAttribute('aria-expanded','true');
    await expect(page.locator('.photo-wall')).toHaveAttribute('data-elevator-wired','1');
    expect(await page.evaluate(()=>(window as any).__navigationIdentity)).toBe('same-document');
  });
}

for (const reducedMotion of ['no-preference', 'reduce'] as const) {
  test(`view history closes locally and page history still navigates with ${reducedMotion} motion`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion });
    await page.goto(base);
    await page.evaluate(() => { (window as any).__homeRoot = document.querySelector('main'); });
    const viewport = page.locator('[data-bacc-viewport]');
    await page.locator('[data-bacc-panel]').first().locator('.bacc-primary-btn').click();
    await expect(viewport).toHaveClass(/is-zoomed/);
    await page.evaluate(() => history.back());
    await expect(viewport).not.toHaveClass(/is-zoomed/);
    expect(await page.evaluate(() => (window as any).__homeRoot === document.querySelector('main'))).toBe(true);
    await page.locator('.photo-wall').scrollIntoViewIfNeeded();
    await page.locator('.photo-item:not([data-video-url])').first().evaluate((el: HTMLElement) => el.click());
    await expect(page.locator('html')).toHaveClass(/photo-zoom-open/);
    await page.keyboard.press('Escape');
    await expect(page.locator('html')).not.toHaveClass(/photo-zoom-open/);
    expect(await page.evaluate(() => (window as any).__homeRoot === document.querySelector('main'))).toBe(true);
    await navigateWithHeader(page, 'Gear');
    await expect(page).toHaveURL(`${base}gear/`);
    await page.evaluate(() => history.back());
    await expect(page).toHaveURL(base);
    await expect(page.locator('[data-bacc]')).toBeVisible();
  });
}
