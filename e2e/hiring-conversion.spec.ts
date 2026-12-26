import { test, expect } from '@playwright/test';

const DISPUTED_RE = /\b80\s*(?:to|[-–—])\s*90\b|\b80\+\s*(?:python\s*)?tests\b|\b90\+\s*(?:python\s*)?tests\b|nearly 100 tests|approximately 90 tests/i;

test.describe('Creator-first & Hiring Conversion Contracts', () => {
  test('1. Homepage leads with creator-first opening, Current Work inside #overview, and exact 10-section order', async ({ page }) => {
    await page.goto('./');
    const overview = page.locator('#overview');
    await expect(overview).not.toHaveAttribute('style', /--accent/);
    await expect(overview.locator('.hh-copy h1 > span')).toHaveText(['I create.', 'I build.', 'I keep moving.']);
    await expect(overview.locator('#qa-evidence')).toHaveCount(0);

    const currentWork = overview.locator('> #current-work');
    await expect(currentWork).toHaveCount(1);
    await expect(currentWork.getByRole('heading', { level: 2, name: "What I'm working on" })).toBeVisible();
    await expect(currentWork.locator('h3')).toHaveText(['Creating', 'Building', 'Running brands']);

    const ytLink = currentWork.getByRole('link', { name: 'Watch on YouTube', exact: true });
    await expect(ytLink).toHaveAttribute('href', 'https://www.youtube.com/@HeyThisIsAndrew');
    await expect(currentWork.getByRole('link', { name: "See what I'm building", exact: true })).toHaveAttribute('href', '#building');
    await expect(currentWork.getByRole('link', { name: 'Explore my brands', exact: true })).toHaveAttribute('href', '#directory');

    // Verify DOM order inside #overview: .hh-proof before #current-work
    const isProofBeforeCurrentWork = await page.evaluate(() => {
      const proof = document.querySelector('#overview .hh-proof');
      const cw = document.querySelector('#overview > #current-work');
      return Boolean(proof && cw && (proof.compareDocumentPosition(cw) & Node.DOCUMENT_POSITION_FOLLOWING));
    });
    expect(isProofBeforeCurrentWork).toBe(true);

    // Scroll images into view and verify real image loads
    await currentWork.scrollIntoViewIfNeeded();
    const imgs = currentWork.locator('img');
    const imgCount = await imgs.count();
    expect(imgCount).toBeGreaterThan(0);
    for (let i = 0; i < imgCount; i++) {
      await imgs.nth(i).scrollIntoViewIfNeeded();
      await expect.poll(async () => imgs.nth(i).evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0)).toBe(true);
    }

    const expectedOrder = ['overview', 'directory', 'latest-videos', 'building', 'experience', 'photography', 'gear', 'ugc', 'services', 'newsletter'];
    const sections = await page.locator('#main-content .home > section').evaluateAll((els) => els.map((el) => el.id));
    expect(sections).toEqual(expectedOrder);

    // Leave and return via client navigation and re-verify order
    await overview.locator('.hh-copy').getByRole('link', { name: 'See my resume', exact: true }).click();
    await expect(page).toHaveURL(/\/resume\/$/);
    await page.goBack();
    await expect(page.locator('#overview > #current-work')).toHaveCount(1);
    const sectionsAfter = await page.locator('#main-content .home > section').evaluateAll((els) => els.map((el) => el.id));
    expect(sectionsAfter).toEqual(expectedOrder);
  });

  test('2. Proof strip shows exact 4 creator-first items and disputed test count is absent across public routes', async ({ page }) => {
    await page.goto('./');
    const items = page.locator('#overview .hh-facts li');
    await expect(items.locator('strong')).toHaveText(['YouTube', '153.8K', 'Building', '13 years']);
    await expect(items.locator('span')).toHaveText([
      'Videos, reviews and creative projects',
      'Views on one TikTok',
      'Software, websites and creative tools',
      'In the game industry',
    ]);
    await expect(items.nth(1)).toContainText('Best Camera of 2024 on TikTok, December 22, 2026');

    for (const route of ['./', './about/', './resume/', './ugc/', './work-with-me/', './brands/']) {
      await page.goto(route);
      const audit = await page.evaluate(() => {
        const text = (document.body.innerText || '').replace(/\s+/g, ' ');
        const meta = Array.from(document.querySelectorAll('meta[content]')).map((m) => m.getAttribute('content') || '').join(' ');
        const ld = Array.from(document.querySelectorAll('script[type="application/ld+json"]')).map((s) => s.textContent || '').join(' ');
        return { text, meta, ld };
      });
      expect(audit.text, `${route} body text`).not.toMatch(DISPUTED_RE);
      expect(audit.meta, `${route} meta`).not.toMatch(DISPUTED_RE);
      expect(audit.ld, `${route} JSON-LD`).not.toMatch(DISPUTED_RE);
    }
  });

  test('3. Resume page has exact Sony title, independent work, concise practice note, hiring CTA, and reachable PDF', async ({ page }) => {
    await page.goto('./resume/');
    await expect(page.getByRole('heading', { level: 1, name: 'Resume' })).toBeVisible();

    const sonyEng = page.locator('.cv-job', { hasText: 'May 2021 to February 2024' });
    await expect(sonyEng).toHaveCount(1);
    await expect(sonyEng.locator('h3')).toHaveText('Junior Software Engineer');
    await expect(sonyEng.locator('.cv-where')).toHaveText('Sony Interactive Entertainment (PlayStation)');

    const mainText = await page.locator('main').innerText();
    expect(mainText).toContain('March 2015 to May 2021');
    expect(mainText).toContain('Python');
    expect(mainText).toContain('Pytest');
    expect(mainText).toContain('Robot Framework');
    expect(mainText).toContain('PS4');
    expect(mainText).toContain('PS5');
    expect(mainText).toContain('Docker');
    expect(mainText).toContain('Kubernetes');
    expect(mainText).not.toContain('Junior Software Engineer, Test Automation');

    const practice = page.locator('.cv-practice');
    await expect(practice.getByRole('heading', { level: 2, name: 'How I test my own work' })).toBeVisible();
    await expect(practice).toContainText('844x390');

    const end = page.locator('.cv-end');
    await expect(end.locator('h2')).toHaveText('Have a role in mind?');
    const roleHref = await end.getByRole('link', { name: 'Email me about a role', exact: true }).getAttribute('href');
    expect(roleHref).toBeTruthy();
    expect(decodeURIComponent(roleHref!)).toContain('subject=QA / Test Automation Opportunity');
    await expect(end.getByRole('link', { name: 'LinkedIn', exact: true })).toHaveAttribute('href', /linkedin\.com/);

    const pdfHref = await page.locator('a[download="Andrew-Baxter-Resume.pdf"]').getAttribute('href');
    expect(pdfHref).toBeTruthy();
    const res = await page.request.get(pdfHref!);
    expect(res.status()).toBe(200);
    const body = await res.body();
    expect(body.subarray(0, 4).toString('ascii')).toBe('%PDF');
  });

  test('4. UGC and Work With Me pages meet copy, mailto, door order, and forbidden-word contracts', async ({ page }) => {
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

    await page.goto('./work-with-me/');
    await expect(page.locator('.ww-door-name')).toHaveText(['Brands', 'Bars and restaurants', 'Websites', 'Employers']);
    const doorHrefs = await page.locator('.ww-door').evaluateAll((els) => els.map((e) => e.getAttribute('href') || ''));
    expect(doorHrefs[0]).toMatch(/\/ugc\/$/);
    expect(doorHrefs[1]).toMatch(/\/ccc\/$/);
    expect(doorHrefs[2]).toBe('#start');
    expect(doorHrefs[3]).toMatch(/\/resume\/$/);
    await expect(page.locator('#start').getByRole('link', { name: /Visit BE Unconventional HQ/ })).toHaveAttribute('href', 'https://beunconventionalhq.com/');
    await expect(page.locator('.ww-press a')).toHaveAttribute('href', /\/about\/#press$/);
    await expect(page.locator('.ww-start-btn')).toHaveAttribute('href', /\/work-with-me\/design\/$/);
  });

  test('5. Brands page clears tag/footer overlap across viewports and ShortsOverlay loads real thumbnails on open', async ({ page }) => {
    for (const vp of [
      { width: 320, height: 568 },
      { width: 390, height: 844 },
      { width: 844, height: 390 },
      { width: 932, height: 430 },
      { width: 1440, height: 900 },
    ]) {
      await page.setViewportSize(vp);
      await page.goto('./brands/');
      await expect(page.getByRole('heading', { level: 1, name: 'Brands' })).toBeVisible();

      const isDesktop = vp.width >= 1024;
      for (let i = 0; i < 3; i++) {
        if (!isDesktop) {
          const ind = page.locator(`.brand-deck-indicator[data-brand-index="${i}"]`);
          await ind.click();
          await expect(ind).toHaveAttribute('aria-current', 'true');
          await expect(page.locator('.brand-tile').nth(i)).toHaveAttribute('data-depth', '0');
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
      await expect(socials).toHaveCount(3);
      for (let s = 0; s < 3; s++) {
        const box = await socials.nth(s).boundingBox();
        expect(box!.height, `${vp.width}x${vp.height} social ${s}`).toBeGreaterThanOrEqual(43.5);
      }

      const footer = page.locator('.site-footer');
      await footer.scrollIntoViewIfNeeded();
      await expect(footer).toBeInViewport();
    }

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('./ugc/');
    const poster = page.locator('[data-short-dialog] .short-dialog-poster').first();
    await expect(poster).toHaveAttribute('src', /^data:image\/gif;base64,/);

    const firstTrigger = page.locator('.short-tile-link').first();
    await firstTrigger.click();
    await expect(page.locator('[data-short-dialog][open]').first()).toBeVisible();
    await expect(poster).toHaveAttribute('src', /ytimg\.com\//);
    await page.keyboard.press('Escape');
    await expect(page.locator('[data-short-dialog][open]')).toHaveCount(0);
    await expect(firstTrigger).toBeFocused();
  });

  test('6. Six page metadata sets, OG/Twitter parity, JSON-LD Person, and sitemap exclusions are accurate', async ({ page }) => {
    const pages: [string, string, string][] = [
      ['./', 'Andrew Baxter | Creator & Software Builder | HEY_THISISANDREW', 'Andrew Baxter is a creator, photographer, and former PlayStation software engineer. Explore his YouTube videos, software, websites, photography, and brands.'],
      ['./about/', 'About Andrew Baxter | HEY_THISISANDREW', 'Meet Andrew Baxter, a creator, photographer, and former PlayStation software engineer building software, websites, videos, and independent media brands.'],
      ['./resume/', 'Andrew Baxter Resume | QA & Test Automation | HEY_THISISANDREW', "Andrew Baxter's professional experience in PlayStation QA, Python test automation, device validation, software development, and independent projects."],
      ['./ugc/', 'UGC & Product Photography | Andrew Baxter | HEY_THISISANDREW', 'Explore product videos and photography by Andrew Baxter, including camera gear, creator technology, coffee, hospitality, and lifestyle content.'],
      ['./work-with-me/', 'Work With Andrew Baxter | HEY_THISISANDREW', 'Work with Andrew Baxter on product videos, photography, website development, or explore his QA and software engineering experience.'],
      ['./brands/', 'Brands by Andrew Baxter | HEY_THISISANDREW', 'Explore the brands Andrew Baxter is building, including BE Unconventional HQ, Capture Create Caffeinate, and Sip the Magic.'],
    ];

    for (const [route, expectedTitle, expectedDesc] of pages) {
      await page.goto(route);
      await expect(page).toHaveTitle(expectedTitle);
      await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', expectedDesc);
      await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', expectedTitle);
      await expect(page.locator('meta[property="og:description"]')).toHaveAttribute('content', expectedDesc);
      await expect(page.locator('meta[name="twitter:title"]')).toHaveAttribute('content', expectedTitle);
      await expect(page.locator('meta[name="twitter:description"]')).toHaveAttribute('content', expectedDesc);
      await expect(page.locator('link[rel="canonical"]')).toHaveCount(1);
    }

    await page.goto('./');
    const jsonLdRaw = await page.locator('script[type="application/ld+json"]').first().textContent();
    const jsonLd = JSON.parse(jsonLdRaw || '{}');
    const persons = jsonLd['@graph'].filter((n: { '@type': string }) => n['@type'] === 'Person');
    expect(persons).toHaveLength(1);
    const person = persons[0];
    expect(person.jobTitle).toBeUndefined();
    expect(person.knowsAbout).toEqual(
      expect.arrayContaining(['Content creation', 'Photography', 'Python', 'Pytest', 'Robot Framework', 'Playwright', 'AI-assisted development'])
    );

    const smRes = await page.request.get('./sitemap-0.xml');
    expect(smRes.status()).toBe(200);
    const smText = await smRes.text();
    expect(smText).not.toMatch(/\/build\/<\/loc>/);
    expect(smText).toContain('/writing/');
  });
});
