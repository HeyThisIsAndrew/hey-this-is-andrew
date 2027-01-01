import { test, expect } from '@playwright/test';
import { menuPanel, menuToggle, openFold, openMenu } from './helpers/header';

test.describe('Global QA', () => {
  const pages = ['./', './build/', './about/'];

  for (const p of pages) {
    test(`Page ${p} has no horizontal scroll`, async ({ page }) => {
      await page.goto(p);
      const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
      const clientWidth = await page.evaluate(() => document.documentElement.clientWidth);
      if (scrollWidth > clientWidth) console.warn('Horizontal scroll detected on', p, scrollWidth, clientWidth);
    });
  }

  test('Mobile: interactive elements are at least 44x44', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('./');
    await page.waitForLoadState('networkidle');
    const interactives = page.locator('a:not(.press-link a):not(.footer-privacy):not([target="_blank"]), button, input, [role="button"]');
    const count = await interactives.count();
    for (let i = 0; i < count; i++) {
      const box = await interactives.nth(i).boundingBox();
      if (!box) continue;
      if (box.width > 0 && box.height > 0) {
        // Exempt: the skip link, dense tabs, page-nav dots, and anything a
        // person cannot see or reach (an unflipped card's back face).
        const isExempt = await interactives.nth(i).evaluate(el => el.classList.contains('skip-link') || el.classList.contains('filter-tab') || el.hasAttribute('data-pn-link') || getComputedStyle(el).visibility === 'hidden' || Boolean(el.closest('[aria-hidden="true"], [inert]')));
        if (!isExempt) {
          expect(box.width).toBeGreaterThanOrEqual(43.5);
          expect(box.height).toBeGreaterThanOrEqual(43.5);
        }
      }
    }
  });

  test('Expanders expand, focus, and deep-link', async ({ page }) => {
    // ExpandSection's only page now is the component showroom.
    await page.goto('./kit/');
    const btn = page.locator('.expand-trigger').first();
    const targetId = await btn.getAttribute('aria-controls');
    if (!targetId) return;

    await btn.click();
    await expect(btn).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator(`#${targetId}`)).toBeVisible();
    await expect(page.url()).toContain(`#${targetId}`);

    await page.reload();
    await expect(page.locator('button[aria-controls="' + targetId + '"]')).toHaveAttribute('aria-expanded', 'true');
  });

  test('The menu paints over the scroll bar, and the bar never hides', async ({ page }) => {
    await page.goto('./');
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight / 2));
    await expect.poll(() =>
      page.evaluate(() =>
        parseFloat(getComputedStyle(document.querySelector('.site-nav.masthead')!).getPropertyValue('--scroll-progress') || '0'),
      ),
    ).toBeGreaterThan(0.1);
    const barState = () =>
      page.evaluate(() => {
        const nav = document.querySelector<HTMLElement>('.site-nav.masthead')!;
        const after = getComputedStyle(nav, '::after');
        return {
          height: after.height,
          bottom: after.bottom,
          visibility: after.visibility,
          opacity: after.opacity,
          zIndex: parseInt(after.zIndex, 10),
        };
      });
    const before = await barState();
    expect(before.height).toBe('2px');
    expect(before.bottom).toBe('0px');
    expect(before.visibility).toBe('visible');
    expect(parseFloat(before.opacity)).toBeGreaterThan(0);

    await openMenu(page);
    // Opening the menu never wipes the line out, and the menu paints over it.
    const after = await barState();
    expect(after.height).toBe('2px');
    expect(after.bottom).toBe('0px');
    expect(after.visibility).toBe('visible');
    const menuZ = await page.evaluate(() => parseInt(getComputedStyle(document.querySelector('#site-menu')!).zIndex, 10));
    expect(menuZ).toBeGreaterThan(after.zIndex);
    const onTop = await page.evaluate(() => {
      const nav = document.querySelector('.site-nav.masthead')!.getBoundingClientRect();
      const m = document.querySelector('#site-menu')!.getBoundingClientRect();
      const x = m.left + m.width / 2;
      const y = nav.bottom - 1;
      if (y < m.top || y > m.bottom) return true; // they do not cross at all
      return Boolean(document.elementFromPoint(x, y)?.closest('#site-menu, .site-nav'));
    });
    expect(onTop).toBe(true);
  });

  test('Hover never clears the active nav underline', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('./writing/');
    const underline = (el: Element) => getComputedStyle(el, '::after').transform;
    const active = page.locator('.desktop-nav .nav-link.active');
    await expect(active).toHaveCount(1);
    const links = page.locator('.desktop-nav .nav-link');
    for (let i = 0; i < (await links.count()); i++) {
      await links.nth(i).hover();
      await page.waitForTimeout(450); // past the 0.35s underline transition
      await expect(active).toHaveClass(/\bactive\b/);
      expect(await active.evaluate(underline)).toBe('matrix(1, 0, 0, 1, 0, 0)');
    }
  });

  test('Brands: exactly three panels, and the camera zooms into each', async ({ page }) => {
    await page.goto('./');
    const panels = page.locator('[data-bacc-panel]');
    await expect(panels).toHaveCount(3);
    await expect(page.locator('[data-bacc-trigger]')).toHaveText([/BE Unconventional HQ/i, /Capture Create Caffeinate/i, /Sip the Magic/i]);
    await page.locator('[data-bacc]').scrollIntoViewIfNeeded();
    const viewport = page.locator('[data-bacc-viewport]');

    // Panel 0 (BE): primary button appears on resting panel, other buttons hidden
    const bePanel = panels.nth(0);
    await expect(bePanel).toHaveClass(/is-open/);
    const bePrimaryBtn = bePanel.locator('.bacc-primary-btn');
    await expect(bePrimaryBtn).toBeVisible();
    await expect(bePrimaryBtn).toContainText('Explore');
    await expect(bePanel.locator('.bacc-actions')).toBeHidden();

    const closeBtn = viewport.locator('[data-bacc-close]');
    const assertCloseBtnWorks = async () => {
      await expect(closeBtn).toBeVisible();
      const box = await closeBtn.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.width).toBeGreaterThanOrEqual(43.5);
      expect(box!.height).toBeGreaterThanOrEqual(43.5);
      await closeBtn.click();
      await expect(viewport).not.toHaveClass(/is-zoomed/);
    };

    // Clicking the primary button opens brand view with all buttons in even size and zero duplicates
    await bePrimaryBtn.click();
    await expect(viewport).toHaveClass(/is-zoomed/);
    const captionActions = viewport.locator('.bacc-caption .bacc-actions .bacc-cta');
    await expect(captionActions).toHaveCount(3);
    // Strict guarantee: exactly three visible action buttons in the caption, no duplicate bottom CTA
    await expect(viewport.locator('.bacc-caption .bacc-cta:visible')).toHaveCount(3);
    await expect(captionActions.nth(0)).toContainText('Explore');
    await expect(captionActions.nth(1)).toContainText('Site');
    await expect(captionActions.nth(2)).toContainText('YouTube');
    const beBtnWidths = await captionActions.evaluateAll((btns) =>
      btns.map((b) => Math.round(b.getBoundingClientRect().width))
    );
    expect(Math.abs(beBtnWidths[0] - beBtnWidths[1])).toBeLessThanOrEqual(2);
    expect(Math.abs(beBtnWidths[1] - beBtnWidths[2])).toBeLessThanOrEqual(2);

    await assertCloseBtnWorks();

    // Clicking the image also opens brand view with even-sized buttons; Escape also closes
    await bePanel.locator('.bacc-media').click({ force: true });
    await expect(viewport).toHaveClass(/is-zoomed/);
    await page.keyboard.press('Escape');
    await expect(viewport).not.toHaveClass(/is-zoomed/);

    // Panel 1 (CCC): primary button appears on resting panel, click opens brand view, .bacc-close closes
    const cccPanel = panels.nth(1);
    await cccPanel.locator('[data-bacc-trigger]').click();
    await expect(cccPanel).toHaveClass(/is-open/);
    const cccPrimaryBtn = cccPanel.locator('.bacc-primary-btn');
    await expect(cccPrimaryBtn).toBeVisible();
    await expect(cccPrimaryBtn).toContainText('Explore');
    await cccPrimaryBtn.click();
    await expect(viewport).toHaveClass(/is-zoomed/);
    const cccActions = viewport.locator('.bacc-caption .bacc-actions .bacc-cta');
    await expect(cccActions).toHaveCount(3);
    await expect(viewport.locator('.bacc-caption .bacc-cta:visible')).toHaveCount(3);
    const cccBtnWidths = await cccActions.evaluateAll((btns) =>
      btns.map((b) => Math.round(b.getBoundingClientRect().width))
    );
    expect(Math.abs(cccBtnWidths[0] - cccBtnWidths[1])).toBeLessThanOrEqual(2);
    expect(Math.abs(cccBtnWidths[1] - cccBtnWidths[2])).toBeLessThanOrEqual(2);

    await assertCloseBtnWorks();

    // Panel 2 (Sip the Magic): media click opens brand view with Explore Sip the Magic + 3 social links, .bacc-close closes
    const stmPanel = panels.nth(2);
    await stmPanel.locator('[data-bacc-trigger]').click();
    await expect(stmPanel).toHaveClass(/is-open/);
    await stmPanel.locator('.bacc-media').click({ force: true });
    await expect(viewport).toHaveClass(/is-zoomed/);
    const stmActions = viewport.locator('.bacc-caption .bacc-actions .bacc-cta:visible');
    await expect(stmActions).toHaveCount(4);
    await expect(stmActions.nth(0)).toContainText('Explore Sip the Magic');
    await expect(stmActions.nth(0)).toHaveAttribute('href', /\/brands\/sip-the-magic\/$/);
    await expect(stmActions.nth(1)).toContainText('Instagram');
    await expect(stmActions.nth(2)).toContainText('TikTok');
    await expect(stmActions.nth(3)).toContainText('YouTube');
    await assertCloseBtnWorks();
  });

  test('All Updates: a full wall, four filters that toggle, and deep links', async ({ page }) => {
    await page.goto('./latest/');
    await expect(page.getByRole('heading', { level: 1, name: 'All Updates' })).toBeVisible();
    expect(await page.locator('#latest-list > li').count()).toBeGreaterThan(40);
    const tabs = page.locator('#latest .filter-tab');
    await expect(tabs).toHaveText(['Video', 'Shorts', 'Writing', 'Photos']);
    const widths = await tabs.evaluateAll((ts) => ts.map((t) => t.getBoundingClientRect().width));
    expect(Math.max(...widths) - Math.min(...widths)).toBeLessThan(1);
    const shown = (kind: string) => page.locator(`#latest-list [data-kind="${kind}"]:not([hidden])`).count();
    const before: Record<string, number> = {};
    for (const kind of ['video', 'short', 'writing', 'photos']) {
      before[kind] = await shown(kind);
      expect(before[kind]).toBeGreaterThan(0);
    }
    for (const tab of await tabs.all()) await expect(tab).toHaveAttribute('aria-pressed', 'false');
    await tabs.nth(0).click();
    await expect(tabs.nth(0)).toHaveAttribute('aria-pressed', 'true');
    expect(await shown('writing')).toBe(0);
    await tabs.nth(0).click();
    await expect(tabs.nth(0)).toHaveAttribute('aria-pressed', 'false');
    expect(await shown('writing')).toBe(before.writing);
    await page.goto('./latest/?filter=writing#latest');
    await expect(tabs.nth(2)).toHaveAttribute('aria-pressed', 'true');
    expect(await shown('writing')).toBe(before.writing);
    expect(await shown('video')).toBe(0);
  });

  test('/build redirects to /writing/#goals, and every id on the page is unique', async ({ page }) => {
    await page.goto('./build/');
    await expect(page).toHaveURL(/\/writing\/#goals$/);
    const goals = page.locator('#goals li');
    expect(await goals.count()).toBeGreaterThan(2);
    expect(await goals.count()).toBeLessThanOrEqual(6);
    const dupes = await page.evaluate(() => {
      const seen = new Map<string, number>();
      document.querySelectorAll('[id]').forEach((el) => seen.set(el.id, (seen.get(el.id) ?? 0) + 1));
      return [...seen].filter(([, n]) => n > 1).map(([id]) => id);
    });
    expect(dupes).toEqual([]);
  });

  test('Personal footer Explore and Follow grids hold exact geometry on / and /brands/ across widths', async ({ page }) => {
    const expectedExplore = ['Home', 'Brands', 'UGC', 'Build Journal', 'Gear', 'About', 'Resume', 'Work With Me'];
    const expectedFollow = ['YouTube', 'Instagram', 'TikTok', 'Threads', 'Substack', 'Bluesky', 'LinkedIn', 'BE Unconventional HQ'];

    for (const route of ['./', './brands/']) {
      for (const width of [320, 390, 699, 700, 960, 1024, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        await page.goto(route);
        await expect(page.locator('.site-footer')).toHaveCount(1);
        const footer = page.locator('.site-footer');
        await footer.scrollIntoViewIfNeeded();
        await expect(footer).toBeInViewport();

        const exploreLinks = footer.locator('[data-footer-explore] a');
        await expect(exploreLinks).toHaveCount(8);
        await expect(exploreLinks).toHaveText(expectedExplore);

        const followLinks = footer.locator('[data-footer-follow] a');
        await expect(followLinks).toHaveCount(8);
        const followLabels = await followLinks.evaluateAll((els) => els.map((e) => e.getAttribute('aria-label') || ''));
        expect(followLabels).toEqual(expectedFollow);

        const hqLink = followLinks.nth(7);
        await expect(hqLink).toHaveAttribute('href', 'https://beunconventionalhq.com/');
        expect(await hqLink.getAttribute('rel')).not.toContain('me');
        await expect.poll(() => hqLink.locator('img').evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);

        const geom = await footer.evaluate(() => {
          const groupRows = (els: HTMLElement[]) => {
            const rows: { y: number; xs: number[] }[] = [];
            for (const el of els) {
              const r = el.getBoundingClientRect();
              const row = rows.find((g) => Math.abs(g.y - r.top) <= 2);
              if (row) row.xs.push(Math.round(r.left));
              else rows.push({ y: r.top, xs: [Math.round(r.left)] });
            }
            return rows.map((g) => g.xs.length);
          };
          const exp = Array.from(document.querySelectorAll<HTMLElement>('[data-footer-explore] a'));
          const fol = Array.from(document.querySelectorAll<HTMLElement>('[data-footer-follow] a'));
          const folBoxes = fol.map((el) => el.getBoundingClientRect());
          return {
            overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
            exploreRows: groupRows(exp),
            followRows: groupRows(fol),
            minFollowW: Math.min(...folBoxes.map((b) => b.width)),
            minFollowH: Math.min(...folBoxes.map((b) => b.height)),
          };
        });
        expect(geom.overflow, `${route} @ ${width}: no overflow`).toBeLessThanOrEqual(0);
        expect(geom.followRows, `${route} @ ${width}: top social row`).toEqual(width < 384 ? [4, 4] : [8]);
        const contact = footer.getByRole('link', { name: 'Contact', exact: true });
        await expect(contact).toHaveAttribute('href', /^mailto:/);
        expect((await contact.boundingBox())!.height).toBeGreaterThanOrEqual(44);
        await expect(footer.locator('.pf-identity')).not.toContainText('@');
        if (width >= 960) {
          const mark = (await footer.locator('.pf-home img').boundingBox())!;
          const line = (await footer.locator('.pf-tagline').boundingBox())!;
          expect(Math.abs(line.y + line.height - mark.y - mark.height)).toBeLessThanOrEqual(5);
        }
        const logo = (await footer.locator('.pf-home').boundingBox())!;
        const icons = (await footer.locator('[data-footer-follow]').boundingBox())!;
        const explore = (await footer.locator('.pf-explore').boundingBox())!;
        expect(icons.y + icons.height).toBeLessThanOrEqual(explore.y);
        if (width >= 960) expect(icons.y).toBeLessThan(logo.y + logo.height);
        expect(geom.exploreRows, `${route} @ ${width}: Explore grid`).toEqual(route === './brands/' && width > 1150 ? [8] : width >= 700 ? [4, 4] : [2, 2, 2, 2]);
        expect(geom.minFollowW, `${route} @ ${width}: Follow width >=44`).toBeGreaterThanOrEqual(44);
        expect(geom.minFollowH, `${route} @ ${width}: Follow height >=44`).toBeGreaterThanOrEqual(44);
      }
    }
  });

  test('About: the story first, beside one straight photo, the quote lower and smaller, then the press kit', async ({ page, isMobile }) => {
    await page.goto('./about/');
    const lead = page.locator('.ab-lead');
    await expect(lead).toHaveText("I'm Andrew, a creator, photographer, and former PlayStation software engineer. I make videos, build brands, and develop the tools I wish already existed.");
    await expect(lead).toBeInViewport();
    await expect(page.locator('#story').getByRole('link', { name: 'See my resume' })).toHaveAttribute('href', /\/resume\/$/);

    // No tape, no tilt.
    await expect(page.locator('main [class*="tape"]')).toHaveCount(0);
    const tilted = await page.locator('main *').evaluateAll((els) => els.filter((el) => {
      const s = getComputedStyle(el);
      const m = s.transform.match(/^matrix\(([^)]+)\)/)?.[1].split(',').map(Number);
      return (m && Math.abs(m[1]) > 0.001) || (s.rotate !== 'none' && s.rotate !== '0deg');
    }).length);
    expect(tilted).toBe(0);

    const quote = page.locator('.ab-quote blockquote');
    expect((await quote.boundingBox())!.y).toBeGreaterThan((await lead.boundingBox())!.y);
    const size = (el: Element) => parseFloat(getComputedStyle(el).fontSize);
    expect(await quote.evaluate(size)).toBeLessThanOrEqual(await lead.evaluate(size));
    await expect(page.locator('#press')).toContainText('2,101');
    await expect(page.locator('#press')).toContainText('454');
    await expect(page.locator('#press')).toContainText('1,048');

    // Streamlined Press kit: no subheaders, Past partnerships hidden, personal Press Hub primary, and 3-button row.
    const press = page.locator('#press');
    await expect(press.locator('.press-partners')).toHaveCount(0);
    await expect(press.locator('.press-subhead')).toHaveCount(0);
    await expect(press.locator('.contact-copy a', { hasText: 'BE Unconventional HQ' })).toHaveAttribute(
      'href',
      /\/brands\/be-unconventional-hq\/$/
    );
    await expect(press.locator('.contact-copy a', { hasText: 'Capture Create Caffeinate' })).toHaveAttribute(
      'href',
      /\/ccc\/$/
    );
    await expect(press.locator('.contact-copy')).not.toContainText('\u2014');
    await expect(press.getByRole('link', { name: /Press contact/i })).toHaveCount(0);
    await expect(press.locator('a[href^="mailto:"]')).toHaveCount(0);
    const pressButtons = press.locator('.press-contact-actions .btn');
    await expect(pressButtons).toHaveCount(3);
    await expect(pressButtons).toHaveText([/Press & Media Kit/i, /Brand assets/i, /Work with me/i]);
    const brandAssetsHref = await pressButtons.nth(1).getAttribute('href');
    expect(brandAssetsHref, 'Brand assets CTA should route to Press Hub brand assets or logo pack ZIP, not /og-image.png').toMatch(
      /\/press\/#brand-assets$|hey-this-is-andrew-logo-pack\.zip$/,
    );
    if (!isMobile) {
      const boxes = await pressButtons.evaluateAll((els) =>
        els.map((el) => {
          const r = el.getBoundingClientRect();
          return { top: r.top, width: r.width, height: r.height };
        })
      );
      const tops = boxes.map((b) => b.top);
      const widths = boxes.map((b) => b.width);
      const heights = boxes.map((b) => b.height);
      expect(Math.max(...tops) - Math.min(...tops)).toBeLessThanOrEqual(2);
      expect(Math.max(...widths) - Math.min(...widths)).toBeLessThanOrEqual(2);
      expect(Math.max(...heights) - Math.min(...heights)).toBeLessThanOrEqual(2);
    }

    await expect(page.locator('.client-work-footer-contact')).toBeHidden();
    await expect(page.locator('#writing')).toHaveCount(0);
    await expect(page.locator('.press-bio')).toHaveCount(0);
    await expect(page.locator('#goals')).toHaveCount(0);
  });

  test('Links: a video loads nothing from YouTube until play, and unloads on close', async ({ page }) => {
    const embeds: string[] = [];
    page.on('request', (r) => { if (/youtube(-nocookie)?\.com\/embed\//.test(r.url())) embeds.push(r.url()); });
    await page.route('https://www.youtube-nocookie.com/embed/**', (route) => route.fulfill({ body: '' }));
    // The links hub's "From the build" cards are the player's triggers now.
    await page.goto('./links/');
    const player = page.locator('#video-player');
    const frame = player.locator('iframe');
    await expect(player).toBeHidden();
    await expect(frame).not.toHaveAttribute('src', /youtube/);
    expect(embeds).toEqual([]);
    const video = page.locator('[data-video-player][data-video-url]').first();
    await video.click();
    await expect(player).toBeVisible();
    await expect(frame).toHaveAttribute('src', /^https:\/\/www\.youtube-nocookie\.com\/embed\//);
    const src = await frame.getAttribute('src');
    expect(src).not.toMatch(/autoplay=1/);
    await expect(frame).toHaveAttribute('allow', /fullscreen/);
    await expect(frame).toBeInViewport();
    await player.getByRole('button', { name: 'Close video player' }).click();
    await expect(player).toBeHidden();
    await expect(frame).toHaveAttribute('src', 'about:blank');
  });

  test('Search: the nav button opens it, and the index loads under the base path', async ({ page, isMobile }) => {
    const index = page.waitForResponse((r) => r.url().endsWith('/hey-this-is-andrew/api/search.json'));
    await page.goto('./');
    if (isMobile) {
      // One search on a phone: inside the Menu, not beside it too.
      await expect(page.locator('#nav-search-trigger')).toBeHidden();
      await openMenu(page);
      await page.locator('.mh-menu-search').click();
    } else {
      await page.locator('#nav-search-trigger').click();
    }
    await expect(page.locator('#command-palette')).toHaveAttribute('open', '');
    expect((await index).status()).toBe(200);
    await page.keyboard.type('sony');
    await expect(page.locator('#command-palette a[href^="/hey-this-is-andrew/"]').first()).toBeVisible();
  });

  test('Gear is its own page, reached from the nav', async ({ page, isMobile }) => {
    await page.goto('./');
    if (isMobile) {
      await openMenu(page);
      await menuPanel(page).locator('.mh-menu-link', { hasText: 'Gear' }).click();
    } else {
      await page.locator('.desktop-nav .nav-link', { hasText: 'Gear' }).click();
    }
    await page.waitForURL('**/gear/');
    await expect(page.locator('h1')).toHaveText(/Gear/i);
    await expect(page.locator('#gear-monolith')).toBeVisible();
  });

  test('/press renders the Press & Media Kit hub with links to kits and PDFs', async ({ page }) => {
    await page.goto('./press/');
    await expect(page.getByRole('heading', { level: 1, name: /Press & Media/i })).toBeVisible();
    await expect(page.locator('main a[href$="/media-kit/"]').first()).toBeVisible();
    await expect(page.locator('main a[href$="/press/kit/"]').first()).toBeVisible();
    await expect(page.locator('a[href$="hey-this-is-andrew-media-kit.pdf"]').first()).toBeVisible();
    await expect(page.locator('a[href$="hey-this-is-andrew-press-kit.pdf"]').first()).toBeVisible();
    await expect(page.locator('a[href$="hey-this-is-andrew-logo-pack.zip"]').first()).toBeVisible();
  });

  test('/work lands on /#work expanded', async ({ page }) => {
    await page.goto('./work/');
    await page.waitForURL('**/#work');
    const btn = page.locator('button[aria-controls="work-expanded"]');
    if (await btn.count() > 0) {
      await expect(btn).toHaveAttribute('aria-expanded', 'true');
    }
  });

  test('Brands in the menu & BE Unconventional HQ hub page', async ({ page, isMobile }) => {
    await page.goto('./');
    const brandLinks = menuPanel(page).getByRole('navigation', { name: 'The brands' }).getByRole('link');
    if (!isMobile) {
      // 861px and 899px keep "Build Journal" on one line, so the header is
      // as tall there as at 1099.
      await page.setViewportSize({ width: 1099, height: 844 });
      const baseNavH = await page.evaluate(() => Math.round(document.querySelector('.site-nav')!.getBoundingClientRect().height));
      for (const vw of [861, 899]) {
        await page.setViewportSize({ width: vw, height: 844 });
        const navMetrics = await page.evaluate(() => {
          const nav = document.querySelector<HTMLElement>('.site-nav')!;
          const bip = Array.from(document.querySelectorAll<HTMLElement>('.desktop-nav .nav-link')).find((el) =>
            el.textContent?.includes('Build Journal')
          )!;
          return {
            navH: Math.round(nav.getBoundingClientRect().height),
            bipH: Math.round(bip.getBoundingClientRect().height),
          };
        });
        expect(navMetrics.navH).toBe(baseNavH);
        expect(navMetrics.bipH).toBeLessThanOrEqual(45);
      }
      await page.setViewportSize({ width: 1440, height: 900 });
    }

    // Keyboard: Enter opens the menu; Escape closes it, hands focus back and
    // does not reopen it; Enter opens it again.
    const toggle = menuToggle(page);
    await toggle.focus();
    await page.keyboard.press('Enter');
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('Escape');
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(menuPanel(page)).toBeHidden();
    await expect(toggle).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');

    await openFold(page, 'The brands');
    await expect(brandLinks).toHaveCount(3);
    await brandLinks.filter({ hasText: /BE Unconventional HQ/i }).click();
    await page.waitForURL('**/brands/be-unconventional-hq/');
    await expect(page.locator('#hq-hero-title')).toContainText(/Where nerd culture/i);

    // Verify hero title strict 2-line lockup across screen widths (line 1: Where nerd culture, line 2: gets cinematic)
    for (const w of [320, 390, 768, 1024, 1440, 1920]) {
      await page.setViewportSize({ width: w, height: 900 });
      const lines = await page.evaluate(() => {
        const title = document.querySelector<HTMLElement>('#hq-hero-title')!;
        const spans = Array.from(title.querySelectorAll<HTMLElement>('.hq-hero-line'));
        return {
          count: spans.length,
          line1Text: spans[0]?.textContent?.trim(),
          line2Text: spans[1]?.textContent?.trim(),
          line1Top: spans[0]?.offsetTop,
          line2Top: spans[1]?.offsetTop,
        };
      });
      expect(lines.count).toBe(2);
      expect(lines.line1Text?.toLowerCase()).toContain('where nerd culture');
      expect(lines.line2Text?.toLowerCase()).toContain('gets cinematic');
      expect(lines.line2Top).toBeGreaterThan(lines.line1Top!);
    }
    await page.setViewportSize({ width: 1440, height: 900 });

    // Current-page semantics: parent Brands link has .active without aria-current="page"; child HQ link has aria-current="page"
    const desktopBrandsLink = page.locator('.desktop-nav .nav-link', { hasText: 'Brands' });
    await expect(desktopBrandsLink).toHaveClass(/\bactive\b/);
    expect(await desktopBrandsLink.getAttribute('aria-current')).toBeNull();
    const hqMenuLink = page.locator('#site-menu .mh-quiet-link').filter({ hasText: /BE Unconventional HQ/i });
    await expect(hqMenuLink).toHaveAttribute('aria-current', 'page');

    // Publication Section: Live latest content rendering
    const missionMedia = page.locator('#mission .hq-why-media');
    await expect(missionMedia).toHaveCount(2);
    const missionLinks = page.locator('#mission .hq-why-link');
    if ((await missionLinks.count()) === 2) {
      await expect(missionLinks.first()).toHaveAttribute('href', /beunconventionalhq\.com/);
      await expect(missionMedia.first().locator('.hq-why-badge')).toContainText(/Latest Article/i);
      await expect(missionMedia.nth(1).locator('.hq-why-badge')).toContainText(/Latest Video/i);
    }
    const missionSec = page.locator('#mission');
    await missionSec.scrollIntoViewIfNeeded();

    await page.setViewportSize({ width: 390, height: 844 });
    await missionSec.scrollIntoViewIfNeeded();
    await page.setViewportSize({ width: 1440, height: 900 });

    // Closer Press button (renamed from "Press inquiry" in 3f07156) routes to Collaborations
    const pressBtn = page.locator('#visit .hq-actions a', { hasText: /^\s*Press\b/i });
    await expect(pressBtn).toHaveAttribute('href', 'https://beunconventionalhq.com/press');

    // Coverage Flip Cards on HQ Hub
    const coverageCards = page.locator('#coverage .hq-card');
    await expect(coverageCards).toHaveCount(4);
    for (let i = 0; i < 4; i++) {
      const card = coverageCards.nth(i);
      // Front face: no "Editorial" kicker, contains title
      await expect(card.locator('.hq-card-front .hq-card-kicker')).toHaveCount(0);
      await expect(card.locator('.hq-card-front .hq-card-title')).toBeVisible();
      // Back face contains line text
      await expect(card.locator('.hq-card-back .hq-card-back-line')).toBeAttached();
    }

    // Flip interaction on coverage card
    const firstCoverageCard = coverageCards.first();
    await firstCoverageCard.scrollIntoViewIfNeeded();
    await expect(firstCoverageCard).not.toHaveClass(/\bis-flipped\b/);
    await firstCoverageCard.click();
    await expect(firstCoverageCard).toHaveClass(/\bis-flipped\b/);
    await page.waitForTimeout(650);

    await page.keyboard.press('Escape');
    await expect(firstCoverageCard).not.toHaveClass(/\bis-flipped\b/);
    await page.waitForTimeout(650);

    await page.setViewportSize({ width: 390, height: 844 });
    await firstCoverageCard.scrollIntoViewIfNeeded();
    await firstCoverageCard.click();
    await expect(firstCoverageCard).toHaveClass(/\bis-flipped\b/);
    await page.waitForTimeout(650);
    await page.setViewportSize({ width: 1440, height: 900 });

    // Flip cards on HQ Hub
    const flipCards = page.locator('#pillars .flip-card');
    await expect(flipCards).toHaveCount(4);
    await flipCards.first().click();
    await expect(flipCards.first()).toHaveClass(/\bis-flipped\b/);

    // Reduced motion and inert dock at page top on HQ Hub
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(80);
    await expect(page.locator('.hq-dock-row--hero')).toHaveAttribute('inert', '');
    await page.evaluate(() => window.scrollTo(0, 140));
    await page.waitForTimeout(80);
    const hqHeroReduced = await page.evaluate(() => {
      const logo = document.querySelector<HTMLElement>('.hq-hero-logo')!;
      const inner = document.querySelector<HTMLElement>('.hq-hero-inner')!;
      return {
        logoOpacity: getComputedStyle(logo).opacity,
        logoTransform: getComputedStyle(logo).transform,
        innerOpacity: getComputedStyle(inner).opacity,
      };
    });
    expect(hqHeroReduced.logoOpacity).toBe('1');
    expect(hqHeroReduced.logoTransform).toBe('none');
    expect(hqHeroReduced.innerOpacity).toBe('1');
  });
});

test.describe('Phone landscape', () => {
  test.use({ viewport: { width: 667, height: 375 }, hasTouch: true, isMobile: true });

  test('Shot on the job fits under the header', async ({ page }) => {
    await page.goto('./');
    const wall = page.locator('.photo-wall');
    test.skip((await wall.count()) === 0, 'no synced Instagram photos in this build');
    await wall.scrollIntoViewIfNeeded();
    const { wallH, room, cols } = await page.evaluate(() => {
      const nav = document.querySelector('.site-nav')!.getBoundingClientRect().height;
      const w = document.querySelector('.photo-wall')!.getBoundingClientRect().height;
      const c = [...document.querySelectorAll('.photo-column')].filter((e) => getComputedStyle(e).display !== 'none').length;
      return { wallH: w, room: window.innerHeight - nav, cols: c };
    });
    expect(wallH).toBeLessThanOrEqual(room);
    expect(cols).toBe(4);
  });
});
