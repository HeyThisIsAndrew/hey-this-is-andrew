import { test, expect } from '@playwright/test';
import articles from '../sites/hey-this-is-andrew/src/data/articles.json' with { type: 'json' };

test.describe('Build Journal & the article reader', () => {
  test('/writing/ shows notes first with latest 3 articles, dynamic archive link, building now, and goals', async ({ page }) => {
    const pageErrors: Error[] = [];
    page.on('pageerror', (err) => pageErrors.push(err));
    await page.goto('./writing/');

    await expect(page).toHaveTitle('Build Journal · HEY_THISISANDREW');
    await expect(page.getByRole('heading', { level: 1, name: 'Build Journal' })).toBeVisible();
    const line = page.locator('.bip-line');
    await expect(line).toHaveText('I build my own apps and tools, and I write down what works and what breaks.');
    await expect(line).toBeInViewport();
    await expect(page.locator('main h2')).toHaveText(['Notes from the build', "What I'm building now", 'Goals']);

    // Lead article + 2 large editorial cards + 3 compact cards on /writing/, sorted newest first.
    const cards = page.locator('#writing .bip-list > li');
    await expect(cards).toHaveCount(6);
    const dates = (await page.locator('#writing [data-vct-meta]').allTextContents()).map((d) => Date.parse(d));
    expect(dates).toHaveLength(6);
    expect(dates).toEqual([...dates].sort((a, b) => b - a));

    // What I'm building: a status and one link each.
    const items = page.locator('#building li');
    await expect(items.locator('h3')).toHaveText(['Video repurposing tool', 'Captions tool', 'This site']);
    for (const item of await items.all()) {
      await expect(item.locator('.bip-status')).not.toBeEmpty();
      await expect(item.locator('a')).toHaveCount(1);
    }

    await expect(page.locator('main')).not.toContainText(/\d+ \/ \d+|Local Penetration|Mint Mobile|Coffee Talk/);

    // Dynamic archive link navigates to /writing/archive/
    const archiveLink = page.locator('.bip-archive-link');
    await expect(archiveLink).toHaveText(new RegExp(`All articles \\(${articles.length}\\)`));
    await archiveLink.click();
    await expect(page).toHaveURL(/\/writing\/archive\/$/);
    await expect(page.getByRole('heading', { level: 1, name: 'All articles' })).toBeVisible();
    await expect(page.locator('.archive-back-link')).toHaveAttribute('href', /\/writing\/$/);

    const yearHeadings = (await page.locator('.archive-year-group > h2').allTextContents()).map((y) => Number(y.trim()));
    expect(yearHeadings.length).toBeGreaterThanOrEqual(1);
    expect(yearHeadings).toEqual([...yearHeadings].sort((a, b) => b - a));

    const archiveRows = page.locator('.archive-row');
    await expect(archiveRows).toHaveCount(articles.length);
    const archiveDates = (await page.locator('.archive-row [data-vct-meta]').allTextContents()).map((d) => Date.parse(d));
    expect(archiveDates).toEqual([...archiveDates].sort((a, b) => b - a));

    const hrefs = await page.locator('.archive-card-link').evaluateAll((els) => els.map((el) => (el as HTMLAnchorElement).pathname));
    expect(new Set(hrefs).size).toBe(articles.length);

    // Zero overlay text inside article thumbnail containers
    await expect(page.locator('.archive-media :is(h3, p, span, time)')).toHaveCount(0);
    await expect(page.locator('.archive-item-title')).toHaveCount(articles.length);

    expect(pageErrors).toEqual([]);
  });

  test('/writing/<slug>/ renders wide editorial magazine opening, reading ToC, More Writing footer, BlogPosting JSON-LD, and SubstackGallery lightbox', async ({
    page,
    viewport,
  }) => {
    const pageErrors: Error[] = [];
    page.on('pageerror', (err) => pageErrors.push(err));

    // Article with multi-heading ToC and SEO schema
    await page.goto('./writing/scaling-a-one-person-brand-with-open/');
    await page.waitForLoadState('networkidle');

    await expect(page.locator('article h1')).toHaveCount(1);
    await expect(page.locator('article h1')).toBeVisible();
    await expect(page.locator('.article-editorial-open .article-back-link')).toHaveAttribute('href', /\/writing\/$/);
    await expect(page.locator('.article-editorial-open')).toContainText('By Andrew Baxter');
    await expect(page.locator('.article-rail-left')).toContainText('Stay Updated');
    await expect(page.locator('.article-reader-rail')).toContainText('Referrals & Tools');
    await expect(page.locator('.article-reader-rail .article-ref-item')).toHaveCount(7);
    await expect(page.locator('.article-related-section')).toBeVisible();
    await expect(page.locator('.article-footer-nav a', { hasText: 'All articles' })).toHaveAttribute('href', /\/writing\/archive\/$/);

    if ((viewport?.width ?? 1440) >= 1024) {
      const widths = await page.evaluate(() => ({
        open: document.querySelector('.article-editorial-open')!.getBoundingClientRect().width,
        prose: document.querySelector('.article-prose')!.getBoundingClientRect().width,
      }));
      expect(widths.open, 'editorial opening wider than prose column').toBeGreaterThan(widths.prose + 200);
    }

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

  test('captions article restores click-to-play YouTube embeds', async ({ page }) => {
    await page.goto('./writing/i-didnt-want-to-pay-for-a-captions/');
    const films = page.locator('.article-film');
    await expect(films).toHaveCount(2);
    await expect(films.nth(0).locator('a[href*="gAHFcs5OWRI"]')).toBeVisible();
    await expect(films.nth(1).locator('a[href*="0LxIkwrVjOI"]')).toBeVisible();
  });
});
