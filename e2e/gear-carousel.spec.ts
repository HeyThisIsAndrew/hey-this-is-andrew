import { test, expect } from '@playwright/test';

// The homepage gear strip (HomeGear.astro), the /gear/ deep links it relies on
// (GearGrid.astro), and the referrals rotator on /gear/ (StorefrontCTA.astro).

test('gear strip: all 9 categories in one slim row, and every tile opens its part of /gear/', async ({ page }) => {
  await page.goto('./');
  await expect(page.locator('#gear a', { hasText: 'See all gear' })).toHaveAttribute('href', /\/gear\/$/);
  const strip = page.locator('#gear .hg-strip');
  await strip.scrollIntoViewIfNeeded();
  const links = strip.locator('.hg-list a');
  await expect(links).toHaveCount(9);
  expect((await strip.boundingBox())!.height).toBeLessThan(260);
  const targets = await links.evaluateAll((els) => els.map((el) => (el as HTMLAnchorElement).hash));
  expect(targets).toContain('#gear-edc');
  await links.first().click();
  await expect(page).toHaveURL(/\/gear\/#gear-/);
  for (const hash of targets) await expect(page.locator(hash)).toHaveCount(1);
});

test('gear strip: every picture is whole on the dark backdrop, and EDC renders its visible mark', async ({ page }) => {
  await page.goto('./');
  await page.locator('#gear .hg-strip').scrollIntoViewIfNeeded();
  const tiles = await page.locator('#gear .hg-pic').evaluateAll((els) =>
    els.map((el) => {
      const box = el.getBoundingClientRect();
      const img = el.querySelector('img');
      if (img) {
        const pic = img.getBoundingClientRect();
        return {
          kind: 'img',
          fits: pic.top >= box.top - 0.5 && pic.bottom <= box.bottom + 0.5 && pic.left >= box.left - 0.5 && pic.right <= box.right + 0.5,
          contained: getComputedStyle(img).objectFit === 'contain',
          background: getComputedStyle(el).backgroundColor,
        };
      }
      const mark = el.querySelector<HTMLElement>('.hg-mark');
      return {
        kind: 'mark',
        text: mark?.textContent?.trim() ?? '',
        background: getComputedStyle(el).backgroundColor,
      };
    }),
  );
  expect(tiles).toHaveLength(9);
  const imgTiles = tiles.filter((t) => t.kind === 'img');
  const markTiles = tiles.filter((t) => t.kind === 'mark');
  expect(imgTiles).toHaveLength(8);
  expect(markTiles).toHaveLength(1);
  for (const tile of imgTiles) expect(tile).toEqual({ kind: 'img', fits: true, contained: true, background: 'rgb(13, 13, 13)' });
  expect(markTiles[0]).toEqual({ kind: 'mark', text: 'EDC', background: 'rgb(13, 13, 13)' });
  await expect(page.locator('#gear .hg-pic .hg-mark')).toBeVisible();
});

test('/gear/ section and item links land on their section', async ({ page }) => {
  for (const id of ['gear-lenses', 'brew', 'gear-audio']) {
    await page.goto(`./gear/#${id}`);
    await expect(page.locator(`#${id}`)).toBeInViewport();
  }
  await page.goto('./gear/#gear-item-aputure-amaran-200d');
  await expect(page.locator('#gear-item-aputure-amaran-200d')).toBeInViewport();
});

test('unified BannerRotator (kit + referrals) on /gear/ plus All referrals modal', async ({ page }) => {
  const expectedTitles = ['Full kit', 'DaVinci Resolve', 'Mint Mobile', 'inKind', 'Fetch', 'Instacart', 'Rakuten'];

  for (const route of ['./gear/']) {
    await page.goto(route);
    const rotator = page.getByRole('complementary', { name: 'Referrals and kit' });
    await expect(rotator.locator('[data-banner-rotator] [data-rotator-slide]', { hasText: 'Mint Mobile' }))
      .toHaveAttribute('href', 'https://my.mintmobile.com/refer/pHvGFQz');
    await expect(rotator.locator('[data-banner-rotator] [data-rotator-slide] .ui-rotator-title-full'))
      .toHaveText(expectedTitles);

    const dialog = rotator.locator('[data-referrals-dialog]');
    await expect(dialog).not.toHaveAttribute('open', '');

    await rotator.getByRole('button', { name: /All referrals/i }).click();
    await expect(dialog).toHaveAttribute('open', '');
    await expect(dialog.locator('.referrals-dialog-disclosure')).toContainText('Amazon Associate');
    await expect(dialog.locator('.referrals-card-title')).toHaveText(expectedTitles);

    // Esc closes the modal
    await page.keyboard.press('Escape');
    await expect(dialog).not.toHaveAttribute('open', '');

    // Reopen and close with the bare X button
    await rotator.getByRole('button', { name: /All referrals/i }).click();
    await expect(dialog).toHaveAttribute('open', '');
    await dialog.getByRole('button', { name: 'Close referrals' }).click();
    await expect(dialog).not.toHaveAttribute('open', '');

    // Reopen and light-dismiss by clicking outside the dialog box
    await rotator.getByRole('button', { name: /All referrals/i }).click();
    await expect(dialog).toHaveAttribute('open', '');
    await page.mouse.click(5, 5);
    await expect(dialog).not.toHaveAttribute('open', '');
  }
});

test('mobile 390x844 edge-to-edge shelves, framed flip-card rotator, and scrollable modal', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });

  // /gear/ shelves span 0..390 edge-to-edge and BannerRotator has HQ framed geometry
  await page.goto('./gear/');
  const gearMetrics = await page.evaluate(() => {
    const doc = document.documentElement;
    const box = (sel: string) => {
      const r = document.querySelector(sel)?.getBoundingClientRect();
      return r ? { left: Math.round(r.left), right: Math.round(r.right), width: Math.round(r.width), height: Math.round(r.height) } : null;
    };
    return {
      overflow: doc.scrollWidth > doc.clientWidth,
      edge: Math.round(document.body.getBoundingClientRect().right),
      panels: box('#gear-monolith'),
      panel: box('.gear-shelf'),
      rotator: box('[data-banner-rotator] .ui-rotator-grid'),
    };
  });
  expect(gearMetrics.overflow).toBe(false);
  for (const key of ['panels', 'panel'] as const) {
    expect(gearMetrics[key]?.left).toBe(0);
    expect(gearMetrics[key]?.right).toBe(gearMetrics.edge);
  }
  // Framed: within 20px of the page width (370 of a phone's 390).
  expect(gearMetrics.rotator?.width).toBeGreaterThanOrEqual(gearMetrics.edge - 20);
  expect(gearMetrics.rotator?.height).toBeLessThanOrEqual(120);

  await page.getByRole('button', { name: /All referrals/i }).click();
  const modalMetrics = await page.evaluate(() => {
    const dialog = document.querySelector<HTMLDialogElement>('[data-referrals-dialog]');
    const body = dialog?.querySelector<HTMLElement>('.referrals-dialog-body');
    return {
      open: Boolean(dialog?.open),
      overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
      rectWidth: dialog ? Math.round(dialog.getBoundingClientRect().width) : 0,
      scrollHeight: body ? body.scrollHeight : 0,
      clientHeight: body ? body.clientHeight : 0,
    };
  });
  expect(modalMetrics.open).toBe(true);
  expect(modalMetrics.overflow).toBe(false);
  expect(modalMetrics.rectWidth).toBeLessThanOrEqual(390);
  expect(modalMetrics.scrollHeight).toBeGreaterThanOrEqual(modalMetrics.clientHeight);
});
