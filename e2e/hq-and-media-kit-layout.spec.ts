import { expect, test } from '@playwright/test';

test('HQ card and page share the same background and unmasked crown', async ({ page }) => {
  const backdrop = (selector: string) => page.locator(selector).evaluate((node) => {
    const crown = getComputedStyle(node, '::after');
    return {
      canvas: getComputedStyle(node).background,
      artwork: crown.backgroundImage,
      mask: crown.maskImage,
      opacity: Number(crown.opacity),
    };
  });

  await page.goto('./brands/');
  const tile = page.locator('.brand-tile[data-brand-id="be"]');
  await expect(tile.locator('.brand-tile-teaser, .brand-tile-scrim')).toHaveCount(0);
  const card = await backdrop('.brand-tile[data-brand-id="be"] .brand-tile-visual');
  expect(card.canvas).toContain('radial-gradient');
  expect(card.artwork).not.toBe('none');
  expect(card.mask).toBe('none');
  expect(card.opacity).toBeGreaterThan(0);
  expect(card.opacity).toBeLessThan(0.2);

  await page.goto('./brands/be-unconventional-hq/');
  expect(await backdrop('.hq-brand-scene [data-scene-id="hero"]')).toEqual(card);
});

test('media kit contact rows share a left edge on screen and in print', async ({ page }) => {
  await page.goto('./media-kit/');
  for (const media of ['screen', 'print'] as const) {
    await page.emulateMedia({ media });
    if (media === 'print') await page.setViewportSize({ width: 816, height: 1056 });
    const edges = await page.locator(
      '.mk-cta-heading, .mk-cta-email, .mk-site-link:first-child, .mk-social-link:first-child',
    ).evaluateAll((items) => items.map(item => item.getBoundingClientRect().left));
    expect(edges).toHaveLength(4);
    expect(Math.max(...edges) - Math.min(...edges), media).toBeLessThan(1);
  }
});
