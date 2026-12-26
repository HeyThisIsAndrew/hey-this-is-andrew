import { test, expect } from '@playwright/test';

test.describe('Build Journal & the article reader', () => {
  test('/writing/ says what it is, then building, notes and goals, with every article in one list, newest first', async ({ page }) => {
    const pageErrors: Error[] = [];
    page.on('pageerror', (err) => pageErrors.push(err));
    await page.goto('./writing/');

    await expect(page).toHaveTitle('Build Journal · HEY_THISISANDREW');
    await expect(page.getByRole('heading', { level: 1, name: 'Build Journal' })).toBeVisible();
    const line = page.locator('.bip-line');
    await expect(line).toHaveText('I build my own apps and tools, and I write down what works and what breaks.');
    await expect(line).toBeInViewport();
    await expect(page.locator('main h2')).toHaveText(["What I'm building now", 'Notes from the build', 'Goals']);

    // What I'm building: a status and one link each.
    const items = page.locator('#building li');
    await expect(items.locator('h3')).toHaveText(['Reelay', 'Captions tool', 'This site']);
    for (const item of await items.all()) {
      await expect(item.locator('.bip-status')).not.toBeEmpty();
      await expect(item.locator('a')).toHaveCount(1);
    }

    const dates = (await page.locator('#writing [data-vct-meta]').allTextContents()).map((d) => Date.parse(d));
    expect(dates.length).toBeGreaterThan(4);
    expect(dates).toEqual([...dates].sort((a, b) => b - a));

    await expect(page.locator('main')).not.toContainText(/\d+ \/ \d+|Local Penetration|Mint Mobile|Coffee Talk/);
    expect(pageErrors).toEqual([]);
  });

  test('/writing/<slug>/ renders ArticleReader, ToC, BlogPosting JSON-LD, and SubstackGallery lightbox', async ({
    page,
    viewport,
  }) => {
    const pageErrors: Error[] = [];
    page.on('pageerror', (err) => pageErrors.push(err));

    // Article with multi-heading ToC and SEO schema
    await page.goto('./writing/scaling-a-one-person-brand-with-open/');
    await page.waitForLoadState('networkidle');

    await expect(page.locator('article h1')).toBeVisible();

    const hasBlogPostingSchema = await page.evaluate(() => {
      const scripts = Array.from(document.querySelectorAll('script[type="application/ld+json"]'));
      return scripts.some((s) => {
        try {
          const data = JSON.parse(s.textContent || '{}');
          return data['@type'] === 'BlogPosting';
        } catch {
          return false;
        }
      });
    });
    expect(hasBlogPostingSchema).toBe(true);

    if ((viewport?.width ?? 1440) >= 1000) {
      const toc = page.locator('[data-article-toc]');
      await expect(toc).toBeVisible();
      expect(await toc.locator('[data-article-toc-link]').count()).toBeGreaterThanOrEqual(2);
    }

    // Article with an embedded Substack gallery and local WebP renditions
    await page.goto('./writing/dev-diary-my-journey-as-a-technical/');
    await page.waitForLoadState('networkidle');

    await expect(page.locator('article h1')).toBeVisible();

    const articleImages = page.locator('article img[src*="/article-images/"]');
    const imgCount = await articleImages.count();
    expect(imgCount).toBeGreaterThanOrEqual(1);
    for (let i = 0; i < imgCount; i++) {
      await articleImages.nth(i).scrollIntoViewIfNeeded();
      await expect
        .poll(() =>
          articleImages.nth(i).evaluate((el) => {
            const img = el as HTMLImageElement;
            return img.complete && img.naturalWidth > 0;
          }),
        )
        .toBe(true);
    }

    const galleryWrapper = page.locator('substack-gallery .substack-gallery-wrapper').first();
    await expect(galleryWrapper).toBeVisible();

    const triggers = galleryWrapper.locator('.substack-gallery-trigger');
    expect(await triggers.count()).toBeGreaterThanOrEqual(2);

    await triggers.first().click();

    const lightbox = page.locator('dialog#substack-lightbox[open]');
    await expect(lightbox).toBeVisible();

    const lightboxImg = lightbox.locator('.substack-lightbox-img');
    await expect(lightboxImg).toBeVisible();
    const firstLightboxSrc = await lightboxImg.getAttribute('src');

    const rightArrow = lightbox.locator('.right-arrow');
    if (await rightArrow.isEnabled()) {
      await rightArrow.click();
      await expect(lightboxImg).not.toHaveAttribute('src', firstLightboxSrc || '');
    }

    await page.keyboard.press('Escape');
    await expect(page.locator('#substack-lightbox')).toHaveCount(0);

    expect(pageErrors).toEqual([]);
  });

  test('/writing/ fills a 4K screen (3840x2160)', async ({ page }) => {
    await page.setViewportSize({ width: 3840, height: 2160 });
    await page.goto('./writing/');
    const m = await page.evaluate(() => ({
      list: document.querySelector('.bip-list')!.getBoundingClientRect().width,
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    }));
    expect(m.list).toBeGreaterThanOrEqual(2450);
    expect(m.overflow).toBeLessThanOrEqual(0);
  });

  test('searching for Build in Public returns a working Build Journal result', async ({ page }) => {
    await page.goto('./');
    await page.keyboard.press('ControlOrMeta+k');
    await expect(page.locator('#command-palette')).toHaveAttribute('open', '');
    await page.locator('#cmd-palette-input').fill('Build in Public');
    const firstResult = page.locator('.cmd-result-item', { hasText: 'Build Journal' }).first();
    await expect(firstResult).toBeVisible();
    await firstResult.click();
    await expect(page).toHaveURL(/\/writing\/$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Build Journal' })).toBeVisible();
  });
});
