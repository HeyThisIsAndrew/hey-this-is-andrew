import { test, expect } from '@playwright/test';

test.describe('Hiring & Brand Conversion Contracts', () => {
  test('Homepage leads with QA positioning, monochrome hero, proof strip, and QA evidence inside #overview', async ({ page }) => {
    await page.goto('./');
    const overview = page.locator('#overview');
    await expect(overview.getByRole('heading', { level: 1 })).toHaveText(/QA engineer\.\s+Test automation\./);
    await expect(overview).not.toHaveAttribute('style', /--accent/);
    await expect(overview.getByRole('link', { name: 'See my resume' })).toHaveAttribute('href', /\/resume\/$/);

    const facts = overview.locator('.hh-facts strong');
    await expect(facts).toHaveText(['9 yrs', '80-90', '3', 'Docker / K8s']);

    const qaEvidence = overview.locator('#qa-evidence');
    await expect(qaEvidence).toBeVisible();
    await expect(qaEvidence.getByRole('heading', { level: 2, name: 'What I tested' })).toBeVisible();
    await expect(qaEvidence.locator('.hh-qa-item')).toHaveCount(3);
    await expect(qaEvidence.getByRole('link', { name: 'Full resume' })).toHaveAttribute('href', /\/resume\/$/);
    await expect(qaEvidence.getByRole('link', { name: 'Email me about a role' })).toHaveAttribute(
      'href',
      /subject=QA%20%2F%20Test%20Automation%20Opportunity/
    );

    const sections = await page.locator('#main-content .home > section').evaluateAll((els) => els.map((el) => el.id));
    expect(sections).toHaveLength(10);
  });

  test('Resume page has exact Sony title, QA practice section, hiring CTA, and reachable PDF', async ({ page }) => {
    await page.goto('./resume/');
    const mainText = await page.locator('main').innerText();
    expect(mainText).toContain('Junior Software Engineer');
    expect(mainText).not.toContain('Junior Software Engineer, Test Automation');

    const practice = page.locator('.cv-practice');
    await expect(practice.getByRole('heading', { level: 2, name: 'How I test my own work' })).toBeVisible();
    await expect(practice).toContainText('844x390');

    const end = page.locator('.cv-end');
    await expect(end).toContainText('Hiring for QA or test automation?');
    await expect(end.getByRole('link', { name: 'Email me about a role' })).toHaveAttribute(
      'href',
      /subject=QA%20%2F%20Test%20Automation%20Opportunity/
    );
    await expect(end.getByRole('link', { name: 'LinkedIn' })).toHaveAttribute('href', /linkedin\.com/);

    const pdfHref = await page.locator('a[download="Andrew-Baxter-Resume.pdf"]').getAttribute('href');
    expect(pdfHref).toBeTruthy();
    const res = await page.request.get(pdfHref!);
    expect(res.status()).toBe(200);
  });

  test('UGC page includes deliverables, photography link, process, channel metrics, and zero forbidden words', async ({ page }) => {
    await page.goto('./ugc/');
    await expect(page.locator('.ugc-jump')).toHaveAttribute('href', '#order');
    await expect(page.getByRole('link', { name: 'See my photography' })).toHaveAttribute('href', /#photography$/);
    await expect(page.getByRole('heading', { level: 3, name: 'How it works' })).toBeVisible();
    await expect(page.getByRole('heading', { level: 3, name: 'Tell me about your project' })).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: 'From my own channels' })).toBeVisible();
    await expect(page.locator('.ugc-channels')).toContainText('153.8K');
    await expect(page.locator('.ugc-channels')).toContainText('87.5K');
    await expect(page.locator('.ugc-channels')).toContainText('December 22, 2026');

    const mainMailtos = page.locator('main a[href^="mailto:"]');
    await expect(mainMailtos).toHaveCount(1);
    await expect(mainMailtos).toHaveText('Email me');

    const mainText = await page.locator('main').innerText();
    expect(mainText).not.toMatch(/\$|\bpaid\b|sponsor|partner/i);
  });

  test('Brands page has zero tag/footer overlap at 844x390 landscape, 390x844 portrait, and 1440x900 desktop', async ({ page }) => {
    for (const vp of [
      { width: 844, height: 390 },
      { width: 390, height: 844 },
      { width: 1440, height: 900 },
    ]) {
      await page.setViewportSize(vp);
      await page.goto('./brands/');
      await expect(page.getByRole('heading', { level: 1, name: 'Brands' })).toBeVisible();

      const isDesktop = vp.width >= 1024;
      for (let i = 0; i < 3; i++) {
        if (!isDesktop) {
          await page.locator(`.brand-deck-indicator[data-brand-index="${i}"]`).click();
          await page.waitForTimeout(150);
        }
        const geom = await page.evaluate((idx) => {
          const tile = document.querySelectorAll<HTMLElement>('.brand-tile')[idx];
          const tags = tile.querySelector<HTMLElement>('.brand-tile-tags')!.getBoundingClientRect();
          const foot = tile.querySelector<HTMLElement>('.brand-tile-footer')!.getBoundingClientRect();
          return {
            tagsBottom: tags.bottom,
            footTop: foot.top,
            overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          };
        }, i);
        expect(geom.tagsBottom, `${vp.width}x${vp.height} card ${i}: tags clear footer`).toBeLessThanOrEqual(geom.footTop - 4);
        expect(geom.overflow, `${vp.width}x${vp.height} card ${i}: no horizontal overflow`).toBeLessThanOrEqual(0);
      }

      const socials = page.locator('[data-brand-id="sip-the-magic"] .brand-tile-social');
      const count = await socials.count();
      for (let s = 0; s < count; s++) {
        const box = await socials.nth(s).boundingBox();
        expect(box!.height, `${vp.width}x${vp.height} social ${s}`).toBeGreaterThanOrEqual(43.5);
      }

      await expect(page.locator('.site-footer')).toBeAttached();
    }
  });

  test('Metadata, JSON-LD knowsAbout, and sitemap exclusions are accurate', async ({ page }) => {
    await page.goto('./');
    await expect(page).toHaveTitle(/QA Engineer/);
    const jsonLdRaw = await page.locator('script[type="application/ld+json"]').first().textContent();
    const jsonLd = JSON.parse(jsonLdRaw || '{}');
    const person = jsonLd['@graph'].find((n: { '@type': string }) => n['@type'] === 'Person');
    expect(person.knowsAbout).toEqual(expect.arrayContaining(['Python', 'Pytest', 'Robot Framework', 'Playwright']));

    const smRes = await page.request.get('./sitemap-0.xml');
    expect(smRes.status()).toBe(200);
    const smText = await smRes.text();
    expect(smText).not.toMatch(/\/build\/<\/loc>/);
    expect(smText).toContain('/writing/');
  });

  test('ShortsOverlay dialog uses transparent GIF placeholder and loads real thumbnail on open', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('./ugc/');
    const poster = page.locator('[data-short-dialog] .short-dialog-poster').first();
    await expect(poster).toHaveAttribute('src', /^data:image\/gif;base64,/);

    await page.locator('.short-tile-link').first().click();
    await expect(page.locator('[data-short-dialog][open]').first()).toBeVisible();
    await expect(poster).toHaveAttribute('src', /ytimg\.com\//);
  });
});
