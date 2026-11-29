import { test, expect } from '@playwright/test';

/*
 * Homepage hero carousel: the portrait slide first (a logo-sized wordmark
 * with the line and the buttons), then the latest posts, each with its
 * brand's logo and the brands section's metadata chips, never a headline.
 */
test.describe('Hero carousel', () => {
  test('portrait slide: the wordmark is a logo, not the whole frame', async ({ page }) => {
    await page.goto('./');
    const lead = page.locator('.hs-carousel .ui-spotlight-slide--lead');
    await expect(lead).toHaveClass(/is-current/);
    const vw = page.viewportSize()!.width;
    const w = await lead.locator('.hs-wordmark img').evaluate((el) => el.getBoundingClientRect().width);
    expect(w).toBeLessThanOrEqual(Math.min(vw * 0.46, 360) + 1);
    // The line is said once, in the meta line beside the controls.
    await expect(lead.locator('.hs-line')).toHaveCount(0);
    await expect(page.locator('.hs-carousel [data-spotlight-meta]')).toHaveText('Creator, Photographer, Coffee Drinker. Building in Public.');
    await expect(lead.getByRole('link', { name: /Brands/ })).toBeVisible();
    await expect(lead.getByRole('link', { name: 'Work With Me' })).toBeVisible();
  });

  test('post slides: brand logo and metadata chips, no headline, linked to the post', async ({ page }) => {
    await page.goto('./');
    const posts = page.locator('.hs-carousel a.ui-spotlight-slide');
    test.skip((await posts.count()) === 0, 'no posts with images in this build');
    await expect(page.locator('.hs-carousel .ui-spotlight-title')).toHaveCount(0);
    for (const post of await posts.all()) {
      await expect(post).toHaveAttribute('href', /^https?:\/\//);
      await expect(post.locator('.ui-spotlight-logo')).toHaveAttribute('src', /\.png/);
      const chips = post.locator('.ui-spotlight-chip');
      await expect(chips).toHaveCount(2);
      await expect(chips.first()).toHaveClass(/ui-spotlight-chip--brand/);
      // No title line on the slide (the meta line shows it); still read out.
      await expect(post.locator('.ui-spotlight-title-sm')).toHaveCount(0);
      await expect(post.locator('.vh')).not.toBeEmpty();
    }

    // The first post: the chips line up with the header's logo, upper left.
    await page.locator('.hs-carousel [data-spotlight-next]').click();
    const current = page.locator('.hs-carousel a.ui-spotlight-slide.is-current');
    const [slide, meta, logo] = await Promise.all([
      current.evaluate((el) => el.getBoundingClientRect().toJSON()),
      current.locator('.ui-spotlight-meta-block').evaluate((el) => el.getBoundingClientRect().toJSON()),
      page.locator('.site-nav .wordmark').evaluate((el) => el.getBoundingClientRect().toJSON()),
    ]);
    expect(Math.abs(meta.left - logo.left)).toBeLessThanOrEqual(2);
    expect(meta.top - slide.top).toBeLessThan(80);
    await expect(page.locator('.hs-carousel [data-spotlight-meta]')).toContainText(' · ');
  });

  test('overlay controls stay clear of hero CTA in current viewport and under safe-area inset', async ({ page }) => {
    await page.goto('./');
    const carousel = page.locator('.hs-carousel');
    const cta = page.locator('.hs-cta');
    const controls = page.locator('.hs-carousel .ui-spotlight-controls');

    const checkClearance = async () => {
      const [ctaBox, ctrlBox] = await Promise.all([
        cta.evaluate((el) => el.getBoundingClientRect().toJSON()),
        controls.evaluate((el) => el.getBoundingClientRect().toJSON()),
      ]);
      expect(ctrlBox.top - ctaBox.bottom).toBeGreaterThanOrEqual(16);
    };

    await checkClearance();

    const safeBottom = page.viewportSize()!.width <= 599 ? '34px' : '20px';
    await carousel.evaluate((el, v) => el.style.setProperty('--spotlight-safe-bottom', v), safeBottom);
    await checkClearance();
  });

  test('13-inch iPad Pro viewports and zoom states keep controls clear of hero CTA and post slide content', async ({ browser }, testInfo) => {
    const baseURL = testInfo.project.use.baseURL;
    const iPadViewports = [
      { label: '13" iPad Pro 100% landscape', width: 1376, height: 920 },
      { label: '13" iPad Pro More Space / zoomed out', width: 1668, height: 1143 },
      { label: '13" iPad Pro ~115% zoom', width: 1196, height: 800 },
      { label: '13" iPad Pro ~125% zoom', width: 1100, height: 736 },
      { label: '13" iPad Pro 100% portrait', width: 1032, height: 1260 },
    ];

    for (const vp of iPadViewports) {
      const ctx = await browser.newContext({
        baseURL,
        viewport: { width: vp.width, height: vp.height },
        hasTouch: true,
        isMobile: true,
      });
      const page = await ctx.newPage();
      await page.goto('./');

      const carousel = page.locator('.hs-carousel');
      const controls = carousel.locator('.ui-spotlight-controls');
      const cta = carousel.locator('.hs-cta');

      for (const safeBottom of ['0px', '20px']) {
        await carousel.evaluate((el, v) => el.style.setProperty('--spotlight-safe-bottom', v), safeBottom);
        const [ctaBox, ctrlBox] = await Promise.all([
          cta.evaluate((el) => el.getBoundingClientRect().toJSON()),
          controls.evaluate((el) => el.getBoundingClientRect().toJSON()),
        ]);
        expect(
          ctrlBox.top - ctaBox.bottom,
          `${vp.label} lead CTA clearance at safe-area ${safeBottom}`
        ).toBeGreaterThanOrEqual(16);
      }

      const posts = carousel.locator('a.ui-spotlight-slide');
      if ((await posts.count()) > 0) {
        await carousel.locator('[data-spotlight-next]').click();
        const current = carousel.locator('a.ui-spotlight-slide.is-current');
        const body = current.locator('.ui-spotlight-body');
        const slideCta = current.locator('.ui-spotlight-cta');
        const [bodyBox, slideCtaBox, ctrlBox] = await Promise.all([
          body.evaluate((el) => el.getBoundingClientRect().toJSON()),
          slideCta.evaluate((el) => el.getBoundingClientRect().toJSON()),
          controls.evaluate((el) => el.getBoundingClientRect().toJSON()),
        ]);
        expect(
          ctrlBox.top - bodyBox.bottom,
          `${vp.label} post body clearance`
        ).toBeGreaterThanOrEqual(16);
        expect(
          ctrlBox.top - slideCtaBox.bottom,
          `${vp.label} post CTA clearance`
        ).toBeGreaterThanOrEqual(16);
      }

      await ctx.close();
    }
  });
});
