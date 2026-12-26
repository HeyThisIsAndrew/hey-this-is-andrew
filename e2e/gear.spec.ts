import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';

/*
 * /gear: the whole kit on open shelves, one per category, under one search and
 * category toolbar. Data: sites/hey-this-is-andrew/src/data/gear.json.
 */

const GEAR = '/hey-this-is-andrew/gear/';
const IDS = ['gear-bodies', 'gear-lenses', 'gear-lighting', 'gear-tools', 'gear-audio', 'gear-desk', 'brew', 'gear-gaming', 'gear-edc'];
const CHIPS = ['cameras', 'lenses', 'lighting', 'support', 'audio', 'desk', 'cafe', 'gaming', 'edc'];
const TITLES = ['Cameras', 'Lenses', 'Lighting', 'Tools and Support', 'Audio', 'Command Station Desk', 'Cafe Bar', 'Gaming', 'Everyday Carry'];
const COUNTS: Record<string, number> = { cameras: 5, lenses: 9, lighting: 2, support: 10, audio: 9, desk: 8, cafe: 13, gaming: 3, edc: 2 };

/** Every product's short name by its full name, wherever it sits in the file. */
const SHORT = new Map<string, string>();
JSON.parse(readFileSync('sites/hey-this-is-andrew/src/data/gear.json', 'utf8'), (_key, value) => {
  if (value?.name && value.shortName) SHORT.set(value.name, value.shortName);
  return value;
});

test.describe('Gear page', () => {
  test('every shelf is open, in order, with every product on it', async ({ page }) => {
    await page.goto(GEAR);
    await expect(page).toHaveTitle(/Gear · HEY_THISISANDREW/);
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('h1')).toBeVisible();
    await expect(page.locator('.gear-lede')).toHaveText('Behind the work. Updated as it evolves.');
    await expect(page.locator('[data-affiliate-disclosure]')).toContainText('As an Amazon Associate');
    await expect(page.locator('[data-grid-count]')).toHaveText('61 products');

    const shelves = page.locator('.gear-shelf');
    await expect(shelves).toHaveCount(IDS.length);
    await expect(page.locator('.shelf-title')).toHaveText(TITLES);
    for (const [i, chip] of CHIPS.entries()) {
      await expect(shelves.nth(i)).toHaveId(IDS[i]);
      await expect(shelves.nth(i)).toHaveAttribute('data-chip', chip);
      await expect(shelves.nth(i).locator('[data-gear-item]:visible')).toHaveCount(COUNTS[chip]);
    }
    for (const hidden of ['Amaran PT1c', 'Light Dome Mini II', 'Weebill 3']) {
      await expect(page.locator('[data-gear-item]', { hasText: hidden })).toHaveCount(0);
    }
  });

  test('store buttons: short labels, unchanged links', async ({ page }) => {
    await page.goto(GEAR);
    for (const l of await page.locator('[data-gear-item] .store-cta').allTextContents()) expect(l.trim()).toMatch(/^(View on [A-Za-z. ]+|Watch my video)$/);
    const viltrox = page.locator('[data-gear-item]', { hasText: 'Viltrox AF 85mm f/2.0 EVO' });
    await expect(viltrox.locator('.store-cta', { hasText: 'View on Amazon' })).toHaveAttribute('href', 'https://link.amazon/B03iIx6Ml');
    await expect(viltrox.locator('.store-cta', { hasText: 'View on Viltrox' })).toHaveAttribute('href', 'https://viltrox.com/products/af-85mm-f2-0-fe?ref=thisisviltrox');

    const slingBag = page.locator('[data-gear-item]', { hasText: 'Double Oak Essentials Signal Sling Bag' });
    await expect(slingBag.locator('.store-cta', { hasText: 'View on Double Oak Essentials' })).toHaveAttribute(
      'href',
      'https://www.doubleoakessentials.com/products/signal-sling-bag?variant=49467504099550&sca_ref=12889227.k7Z7QXXnpN'
    );
    const bifoldWallet = page.locator('[data-gear-item]', { hasText: 'Double Oak Essentials Bifold Wallet' });
    await expect(bifoldWallet.locator('.store-cta', { hasText: 'View on Double Oak Essentials' })).toHaveAttribute(
      'href',
      'https://www.doubleoakessentials.com/products/bifold-wallet?sca_ref=12889227.k7Z7QXXnpN&sca_source=https://www.doubleoakessentials.com/products/bifold-wallet?variant=46358359474398&sca_ref=12889227.k7Z7QXXnpN'
    );
    await expect(bifoldWallet.locator('.store-cta', { hasText: 'Watch my video' })).toHaveAttribute(
      'href',
      'https://www.youtube.com/shorts/KSdt3nf3wak'
    );

    const expectedLinks: [string, string][] = [
      ['Sony a7IV', 'https://link.amazon/B0ikMLJoW'],
      ['Sony a7CR', 'https://link.amazon/B05NYlnyx'],
      ['Shure MV6 Gen 1', 'https://link.amazon/B0cAAzs9L'],
      ['Shure MV6 USB Microphone (Gen 2, Black)', 'https://link.amazon/B0e10Bwnq'],
      ['Shure MV88', 'https://link.amazon/B0il7wQlr'],
      ['iVANKY 20-in-1 Docking Station', 'https://link.amazon/B0bw1t11T'],
      ['Dell Monitors', 'https://link.amazon/B0ag9JenR'],
      ['VIVO AeroPoise Dual Monitor Stand', 'https://link.amazon/B0h9dvZzN'],
      ['iPad Pro 13-inch (M4)', 'https://link.amazon/B03Qy9Mwe'],
      ['Apple Magic Keyboard for iPad Pro 13-inch (M4 and M5)', 'https://link.amazon/B03JskWrW'],
      ['Elgato 4K X Capture Card', 'https://link.amazon/B0aHqNl1N'],
      ['Elgato Cam Link 4K', 'https://link.amazon/B075xTDni'],
      ['Hollyland Lark A1(2TX + USB-C RX), Wireless Microphone for iPhone & Android', 'https://link.amazon/B0gP08MlA'],
      ['NEEWER Pro 100% Stainless Steel Heavy Duty C Stand with Boom Arm', 'https://link.amazon/B05oKW8rf'],
      ['PlayStation DualSense Wireless Controller - for PS5, PC, MAC & Mobile', 'https://link.amazon/B0blNSk7B'],
      ['PlayStation 5 Console 1TB Bundle with DualSense Wireless Controller for PS5, PC, MAC & Mobile', 'https://link.amazon/B09m4biw5'],
      ['Logitech C920x HD Pro PC Webcam with Microphone, Full HD 1080p/30fps Video', 'https://link.amazon/B03btRHL5'],
    ];
    for (const [name, href] of expectedLinks) {
      // A button's spoken label carries the product's short name when it has one.
      const short = SHORT.get(name) ?? name;
      await expect(page.getByRole('link', { name: `View on Amazon: ${short}`, exact: true })).toHaveAttribute('href', href);
    }
  });

  test('the picture index goes to each shelf, clear of the masthead', async ({ page }) => {
    await page.goto(GEAR);
    const tiles = page.locator('.gear-index a');
    await expect(tiles).toHaveCount(IDS.length);
    for (const [i, id] of IDS.entries()) await expect(tiles.nth(i)).toHaveAttribute('href', `#${id}`);
    await tiles.nth(4).click();
    const title = page.locator('#gear-audio .shelf-title');
    await expect(title).toBeInViewport();
    await expect.poll(() => page.evaluate(() =>
      document.querySelector('#gear-audio .shelf-title')!.getBoundingClientRect().top
      - document.querySelector('.site-nav')!.getBoundingClientRect().bottom)).toBeGreaterThanOrEqual(0);
  });

  test('search and category narrow the shelves and hide the empty ones', async ({ page }) => {
    await page.goto(GEAR);
    const input = page.locator('#gear-search-input');
    const select = page.locator('#gear-category-select');
    const count = page.locator('[data-grid-count]');
    await expect(select.locator('option')).toHaveCount(10);

    await input.fill('90mm');
    await expect(page.locator('.gear-shelf:visible')).toHaveCount(1);
    await expect(page.locator('#gear-lenses [data-gear-item]:visible')).toHaveCount(1);
    await expect(page.locator('#gear-lenses [data-gear-item]:visible')).toContainText('90mm');
    await expect(count).toHaveText('1 product');

    await input.fill('zzzz');
    await expect(page.locator('#gear-empty-state')).toBeVisible();
    await expect(page.locator('.gear-shelf:visible')).toHaveCount(0);
    await page.locator('#gear-reset-btn').click();
    await expect(count).toHaveText('61 products');
    await expect(page.locator('.gear-shelf:visible')).toHaveCount(CHIPS.length);

    await select.selectOption('cafe');
    await expect(page.locator('.gear-shelf:visible')).toHaveCount(1);
    await expect(page.locator('#brew [data-gear-item]:visible')).toHaveCount(13);
    await expect(count).toHaveText('13 products');
  });

  test('the toolbar controls share one row and one height', async ({ page }) => {
    await page.goto(GEAR);
    const boxes = await page.locator('#gear-search-input, #gear-category-select').evaluateAll((els) =>
      els.map((e) => e.getBoundingClientRect()).map((r) => ({ mid: (r.top + r.bottom) / 2, h: r.height })));
    expect(Math.abs(boxes[0].mid - boxes[1].mid)).toBeLessThanOrEqual(2);
    expect(Math.abs(boxes[0].h - boxes[1].h)).toBeLessThanOrEqual(2);
  });

  test('Shop the lists: three collection tiles, unchanged destinations', async ({ page }) => {
    await page.goto('/hey-this-is-andrew/gear/');
    const tiles = page.locator('.gear-collection-tile');
    await expect(tiles).toHaveCount(3);
    await expect(tiles.nth(0)).toHaveAttribute('href', 'https://a.co/d/00WeFxoS');
    await expect(tiles.nth(1)).toHaveAttribute('href', 'https://a.co/d/0fSswpx1');
    await expect(tiles.nth(2)).toHaveAttribute('href', 'https://a.co/d/070Rc6h9');
    await expect(page.locator('[data-bottom-disclosure]')).toContainText('The Viltrox store link is an affiliate link');
    await expect(page.locator('[data-bottom-disclosure]')).toContainText('Double Oak Essentials');
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  });

  test('a link to one item lands on it, and a shelf link clears a filter hiding it', async ({ page }) => {
    await page.goto(`${GEAR}#gear-item-aputure-amaran-200d`);
    const item = page.locator('#gear-item-aputure-amaran-200d');
    await expect(item).toBeInViewport();
    await expect(item).toContainText('Aputure Amaran 200d');

    await page.locator('#gear-search-input').fill('90mm');
    await expect(item).toBeHidden();
    await page.evaluate(() => { location.hash = '#brew'; });
    await expect(page.locator('#brew .shelf-title')).toBeInViewport();
    await expect(page.locator('[data-grid-count]')).toHaveText('61 products');
  });
});
