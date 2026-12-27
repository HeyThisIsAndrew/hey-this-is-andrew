import { test, expect, type Page } from '@playwright/test';
import { menuPanel, menuToggle, openFold, openMenu } from './helpers/header';
import resume from '../sites/hey-this-is-andrew/src/data/resume.json' with { type: 'json' };
import shorts from '../sites/hey-this-is-andrew/src/data/shorts.json' with { type: 'json' };
import videos from '../sites/hey-this-is-andrew/src/data/videos.json' with { type: 'json' };
import hidden from '../sites/hey-this-is-andrew/src/data/hidden-videos.json' with { type: 'json' };

const PAGES = ['./', './resume/', './about/', './writing/', './work-with-me/', './work-with-me/design/', './ugc/', './shorts/', './brands/', './brands/be-unconventional-hq/', './links/', './latest/', './gear/', './ccc/', './privacy/', './sitemap/'];

/** The part of an element that its nearest clipping parents cut off, in px. */
const cutOff = (page: Page, selector: string) =>
  page.locator(selector).first().evaluate((el) => {
    const r = el.getBoundingClientRect();
    let cut = 0;
    for (let p = el.parentElement; p; p = p.parentElement) {
      if (getComputedStyle(p).overflow === 'visible') continue;
      const c = p.getBoundingClientRect();
      if (!c.width) continue;
      cut = Math.max(cut, c.left - r.left, r.right - c.right, c.top - r.top, r.bottom - c.bottom);
    }
    return Math.round(cut);
  });

test.describe('Homepage', () => {
  test('a small video changes the big one, and the big one opens the player', async ({ page }) => {
    await page.goto('./');
    const picker = page.locator('[data-video-picker]');
    await picker.scrollIntoViewIfNeeded();
    const lead = picker.locator('[data-picker-lead] > .vct');
    const picks = picker.locator('[data-pick]');
    expect(await picks.count()).toBeGreaterThan(2);
    for (const id of await picks.evaluateAll((els) => els.map((el) => (el as HTMLElement).dataset.pick!))) expect(hidden).not.toContain(id);

    const second = picks.nth(1);
    const title = (await second.getAttribute('data-pick-title'))!;
    await second.click();
    await expect(lead.locator('[data-vct-title]')).toHaveText(title);
    await expect(second).toHaveAttribute('aria-pressed', 'true');
    await expect(picks.first()).toHaveAttribute('aria-pressed', 'false');
    // Choosing never leaves the page or opens anything.
    await expect(page.locator('#video-player')).toBeHidden();

    await lead.click();
    const player = page.locator('#video-player');
    await expect(player).toBeVisible();
    await expect(player.locator('iframe')).toHaveAttribute('src', new RegExp((await second.getAttribute('data-pick'))!));
    await page.keyboard.press('Escape');
    await expect(player).toBeHidden();
  });

  test('the picker and the player work by keyboard, and focus comes back', async ({ page }) => {
    await page.goto('./');
    const picker = page.locator('[data-video-picker]');
    await picker.scrollIntoViewIfNeeded();
    const third = picker.locator('[data-pick]').nth(2);
    await third.focus();
    await page.keyboard.press('Enter');
    await expect(third).toHaveAttribute('aria-pressed', 'true');
    const lead = picker.locator('[data-picker-lead] > .vct');
    await lead.focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#video-player')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#video-player')).toBeHidden();
    await expect(lead).toBeFocused();
  });

  for (const [width, height] of [[360, 780], [390, 844], [768, 1024], [1440, 900]]) {
    test(`the whole HQ logo shows in the brand carousel and its zoom at ${width}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto('./');
      const viewport = page.locator('#directory [data-bacc-viewport]');
      await viewport.scrollIntoViewIfNeeded();
      const panel = page.locator('#brand-be');
      if (!(await panel.evaluate((el) => el.classList.contains('is-open')))) await panel.click();
      await expect(panel).toHaveClass(/is-open/);

      // Full-bleed theater environment (never distressed be-logo.png or camera gear)
      const bgImg = panel.locator('.bacc-media img');
      await expect.poll(() =>
        bgImg.evaluate((el) => {
          const im = el as HTMLImageElement;
          return im.complete && im.naturalWidth > 0 && !/be-logo|sony|camera|mic/i.test(im.currentSrc);
        }),
      ).toBe(true);

      // Reconstructed HQ Dispatch wordmark renders via ::before and fits inside viewport
      await expect.poll(() =>
        panel.locator('.bacc-media').evaluate((el) => parseFloat(getComputedStyle(el, '::before').opacity)),
      ).toBeGreaterThan(0.95);
      const openWordmark = await panel.locator('.bacc-media').evaluate((el) => {
        const ps = getComputedStyle(el, '::before');
        const r = el.getBoundingClientRect();
        const w = parseFloat(ps.width);
        const l = parseFloat(ps.left);
        return {
          content: ps.content,
          bg: ps.backgroundImage,
          opacity: parseFloat(ps.opacity),
          width: w,
          left: r.left + l,
          right: r.left + l + w,
        };
      });
      expect(openWordmark.content).not.toBe('none');
      expect(openWordmark.bg).toContain('hq-dispatch');
      expect(openWordmark.opacity).toBeGreaterThan(0.9);
      expect(openWordmark.width).toBeGreaterThan(100);
      expect(openWordmark.left).toBeGreaterThanOrEqual(-4);
      expect(openWordmark.right).toBeLessThanOrEqual(width + 4);

      await panel.click({ position: { x: 30, y: 60 } });
      await expect(viewport).toHaveClass(/is-zoomed/);
      await page.waitForTimeout(950);
      const zoomWordmark = await viewport.locator('.bacc-caption[data-brand-id="be"]').evaluate((el) => {
        const ps = getComputedStyle(el, '::before');
        const r = el.getBoundingClientRect();
        const w = parseFloat(ps.width);
        const h = parseFloat(ps.height);
        return {
          content: ps.content,
          bg: ps.backgroundImage,
          opacity: parseFloat(ps.opacity),
          width: w,
          height: h,
          viewportW: r.width,
        };
      });
      expect(zoomWordmark.content).not.toBe('none');
      expect(zoomWordmark.bg).toContain('hq-dispatch');
      expect(zoomWordmark.opacity).toBeGreaterThan(0.9);
      expect(zoomWordmark.width).toBeGreaterThan(120);
      expect(zoomWordmark.width).toBeLessThanOrEqual(width + 2);
      expect(zoomWordmark.height).toBeGreaterThan(20);
      await page.keyboard.press('Escape');
      await expect(viewport).not.toHaveClass(/is-zoomed/);
    });
  }

  test('the brand zoom opens and closes by keyboard', async ({ page }) => {
    await page.goto('./');
    const viewport = page.locator('#directory [data-bacc-viewport]');
    const trigger = page.locator('#directory [data-bacc-trigger]').nth(1);
    await trigger.focus();
    await page.keyboard.press('Enter');
    if (!/is-zoomed/.test((await viewport.getAttribute('class')) ?? '')) await page.keyboard.press('Enter');
    await expect(viewport).toHaveClass(/is-zoomed/);
    await page.keyboard.press('Escape');
    await expect(viewport).not.toHaveClass(/is-zoomed/);
  });

  test('Sip the Magic is linked across primary navigation, opens its accordion zoom and live route, and keeps backward-compatible hash deep linking', async ({ page }) => {
    for (const path of ['./', './brands/', './about/', './sitemap/']) {
      await page.goto(path);
      const stmLinks = page.locator('a[href*="/brands/sip-the-magic/"]');
      expect(await stmLinks.count(), `${path}: links to /brands/sip-the-magic/`).toBeGreaterThan(0);
      await expect(menuPanel(page).locator('a[href*="/brands/sip-the-magic/"]')).toHaveCount(1);
      if (path !== './brands/') {
        // /brands/ uses the compact footer (no secondary brand links group).
        await expect(page.locator('.site-footer a[href*="/brands/sip-the-magic/"]')).toHaveCount(1);
      }
    }

    await page.goto('./');
    await openMenu(page);
    await openFold(page, 'The brands');
    await expect(menuPanel(page).getByRole('link', { name: 'Sip the Magic', exact: true })).toHaveAttribute('href', /\/brands\/sip-the-magic\/$/);
    await page.keyboard.press('Escape');

    const panel = page.locator('#directory [data-bacc-panel]').nth(2);
    await expect(panel.locator('svg').first()).toBeAttached();
    // Decorative nighttime pier environment renders in the carousel backdrop while authentic photo feed stays empty
    await expect.poll(() =>
      panel.locator('.bacc-media img').evaluate((el) => {
        const im = el as HTMLImageElement;
        return im.complete && im.naturalWidth > 0;
      }),
    ).toBe(true);
    await expect(panel).not.toContainText(/Coming soon/i);
    await panel.locator('[data-bacc-trigger]').click();
    await expect(panel).toHaveClass(/is-open/);
    await panel.locator('.bacc-primary-btn').click();
    const viewport = page.locator('#directory [data-bacc-viewport]');
    await expect(viewport).toHaveClass(/is-zoomed/);
    const sipActions = viewport.locator('.bacc-caption .bacc-actions .bacc-cta:visible');
    await expect(sipActions).toHaveCount(4);
    await expect(sipActions.nth(0)).toHaveText(/Explore Sip the Magic/i);
    await expect(sipActions.nth(0)).toHaveAttribute('href', /\/brands\/sip-the-magic\/$/);
    await expect(sipActions.nth(1)).toHaveText(/Instagram/i);
    await expect(sipActions.nth(2)).toHaveText(/TikTok/i);
    await expect(sipActions.nth(3)).toHaveText(/YouTube/i);
    await page.keyboard.press('Escape');
    await expect(viewport).not.toHaveClass(/is-zoomed/);

    // Verify /brands/sip-the-magic/ page content
    const res = await page.goto('./brands/sip-the-magic/');
    expect(res?.status()).toBe(200);
    await expect(page.locator('#photo-diary')).toHaveCount(0);
    await expect(page.locator('.photo-wall')).toHaveCount(0);
    const mainText = await page.locator('main').innerText();
    expect(mainText).not.toMatch(/Placeholder|on the way/i);
    await expect(page.getByRole('link', { name: /Explore the guide/i })).toHaveAttribute('href', '#drink-diaries');
    for (const area of ['Disneyland', 'Disney California Adventure', 'Downtown Disney']) {
      await expect(page.locator('#drink-diaries')).toContainText(area);
    }
    const socialLinks = page.locator('#connect .stm-social-actions a');
    await expect(socialLinks).toHaveCount(3);
    await expect(socialLinks).toHaveText([/Instagram/i, /TikTok/i, /YouTube/i]);

    // Backward-compatible hash deep link still opens #brand-sip-the-magic on the homepage
    await page.goto('./#brand-sip-the-magic');
    await expect(page.locator('#brand-sip-the-magic')).toHaveClass(/is-open/);
  });
});

test('Brands: the whole HQ logo, once', async ({ page }) => {
  for (const [width, height] of [[360, 780], [390, 844], [768, 1024], [1440, 900]]) {
    await page.setViewportSize({ width, height });
    await page.goto('./brands/');
    const tile = page.locator('[data-brand-id="be"]');
    await expect(tile.locator('img')).toHaveCount(1);
    expect(await cutOff(page, '[data-brand-id="be"] img')).toBeLessThanOrEqual(0);
  }
  await page.goto('./brands/be-unconventional-hq/');
  await expect(page.locator('main')).toContainText('2024');
  await expect(page.locator('main')).not.toContainText('Founded in 2026');
});

test.describe('Menu lists', () => {
  test('On this page, The brands and More stay closed until tapped, and close again with the menu', async ({ page }) => {
    await page.goto('./');
    await openMenu(page);
    const panel = menuPanel(page);
    for (const name of ['On this page', 'The brands', 'More']) {
      await expect(panel.getByRole('button', { name, exact: true })).toHaveAttribute('aria-expanded', 'false');
    }
    // Closed: folded flat, and out of reach of a tap, a key or a screen reader.
    const brands = panel.locator('[data-disclosure]', { hasText: 'BE Unconventional HQ' });
    const height = () => brands.evaluate((el) => Math.round(el.getBoundingClientRect().height));
    await expect(brands).toHaveJSProperty('inert', true);
    expect(await height()).toBe(0);

    await openFold(page, 'The brands');
    await expect(brands).toHaveJSProperty('inert', false);
    await expect.poll(height).toBeGreaterThan(40);
    // Opening another one leaves this one open.
    await openFold(page, 'More');
    await expect(brands).toHaveJSProperty('inert', false);

    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();
    await expect(menuToggle(page)).toBeFocused();
    await openMenu(page);
    await expect(panel.getByRole('button', { name: 'The brands', exact: true })).toHaveAttribute('aria-expanded', 'false');
  });

  test('a closed list cannot be reached with Tab', async ({ page }) => {
    await page.goto('./');
    await openMenu(page);
    const seen: string[] = [];
    for (let i = 0; i < 24; i++) {
      await page.keyboard.press('Tab');
      seen.push(await page.evaluate(() => document.activeElement?.closest('.mh-fold-list') ? 'inside a closed list' : document.activeElement?.textContent?.trim() ?? ''));
    }
    expect(seen).toContain('The brands');
    expect(seen).not.toContain('inside a closed list');
  });
});

test.describe('Resume', () => {
  test('one tap from the homepage, with every job, date and employer as given', async ({ page }) => {
    await page.goto('./');
    await page.getByRole('link', { name: 'See my resume' }).first().click();
    await expect(page.getByRole('heading', { level: 1, name: 'Resume' })).toBeVisible();
    for (const job of resume.jobs) {
      const row = page.locator('.cv-job', { has: page.getByText(job.when, { exact: true }) });
      await expect(row.getByRole('heading', { level: 3 })).toHaveText(job.role);
      await expect(row.locator('.cv-where')).toHaveText(job.where);
    }
    for (const game of resume.games) await expect(page.locator('.cv-games')).toContainText(game.title);
    await expect(page.getByRole('link', { name: 'LinkedIn' }).first()).toHaveAttribute('href', resume.linkedin);
  });

  test('no phone number or address in its HTML, and it prints black on white', async ({ page, request }) => {
    const html = await (await request.get('./resume/')).text();
    expect(html).not.toMatch(/tel:/);
    expect(html).not.toMatch(/\(?\d{3}\)?[-. ]\d{3}[-. ]\d{4}/);
    await page.goto('./resume/');
    await page.emulateMedia({ media: 'print' });
    await expect(page.locator('.site-nav')).toBeHidden();
    await expect(page.locator('.site-footer')).toBeHidden();
    await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(255, 255, 255)');
    await expect(page.locator('.cv-job h3').first()).toHaveCSS('color', 'rgb(0, 0, 0)');
  });
});

test('Work With Me: four choices first, Brands on top, each to its own place', async ({ page }) => {
  await page.goto('./work-with-me/');
  const doors = page.locator('.ww-door');
  await expect(doors.locator('.ww-door-name')).toHaveText(['Brands', 'Bars and restaurants', 'Websites', 'Employers']);
  for (const door of await doors.all()) await expect(door.locator('.ww-door-name')).toBeInViewport();
  const hrefs = await doors.evaluateAll((els) => els.map((el) => el.getAttribute('href')!.replace('/hey-this-is-andrew', '')));
  expect(hrefs).toEqual(['/ugc/', '/ccc/', '#start', '/resume/']);
  await page.locator('.ww-press a').click();
  await expect(page).toHaveURL(/\/about\/#press$/);
  await expect(page.locator('#press-heading')).toBeInViewport();
});

test('Work With Me: the start box is dark, with one clear button', async ({ page }) => {
  await page.goto('./work-with-me/#start');
  const box = page.locator('.ww-start');
  await box.scrollIntoViewIfNeeded();
  await expect(box.locator('.ww-start-btn')).toBeInViewport();
  const light = await page.locator('main *').evaluateAll((els) => els.filter((el) => {
    const [r, g, b, a = 1] = getComputedStyle(el).backgroundColor.match(/[\d.]+/g)!.map(Number);
    const size = el.getBoundingClientRect();
    return Math.min(r, g, b) > 150 && a > 0.4 && size.width > 60 && size.height > 70;
  }).map((el) => el.className));
  expect(light).toEqual([]);
});

test.describe('Search', () => {
  const search = async (page: Page, words: string) => {
    await page.locator('#cmd-palette-input').fill(words);
    await expect(page.locator('.cmd-result-item').first()).toBeVisible();
    return page.locator('.cmd-result-item').evaluateAll((els) => els.slice(0, 2).map((el) => new URL((el as HTMLAnchorElement).href).pathname.split('/').filter(Boolean).pop()));
  };

  test('plain words find the right page first', async ({ page }) => {
    await page.goto('./');
    await page.keyboard.press('ControlOrMeta+k');
    await expect(page.locator('#command-palette')).toHaveAttribute('open', '');
    await expect(page.locator('.cmd-result-item').first()).toBeVisible();
    expect(await search(page, 'hire')).toEqual(['work-with-me', 'resume']);
    expect((await search(page, 'ugc'))[0]).toBe('ugc');
    expect((await search(page, 'shorts'))[0]).toBe('shorts');
    for (const word of ['prices', 'website']) expect((await search(page, word))[0], word).toBe('work-with-me');
    for (const word of ['resume', 'résumé', 'experience', 'QA', 'PlayStation']) expect((await search(page, word))[0], word).toBe('resume');
    // A result with no picture has no empty box.
    await expect(page.locator('.cmd-result-item[data-type="page"] .cmd-result-image')).toHaveCount(0);
  });

  test('the index has every page and shown video, and no amounts', async ({ request }) => {
    const text = await (await request.get('./api/search.json')).text();
    const videoTitles = videos.map((v) => v.title.replace(/[\u2060\s]+/g, ' ').trim()).filter((t) => /\$\s?\d/.test(t));
    let sanitized = text;
    for (const title of videoTitles) sanitized = sanitized.replaceAll(title, '');
    expect(sanitized).not.toMatch(/\$\s?\d/);
    const items = JSON.parse(text) as { title: string; id: string; type: string }[];
    for (const title of ['Work With Me', 'UGC', 'All Shorts', 'Resume', 'About', 'Press kit', 'Links', 'Capture Create Caffeinate']) expect(items.map((i) => i.title)).toContain(title);
    expect(items.filter((i) => i.type === 'video').length).toBeGreaterThan(5);
    for (const id of hidden) expect(items.map((i) => i.id)).not.toContain(id);
  });
});

test('Links: Work with me sits right under YouTube, and the resume is there', async ({ page }) => {
  await page.goto('./links/');
  const youtube = (await page.locator('.lh-channel').boundingBox())!;
  const work = (await page.locator('.lh-hire').boundingBox())!;
  expect(work.y - (youtube.y + youtube.height)).toBeLessThan(24);
  await expect(page.locator('.lh-utility').getByRole('link', { name: /Resume/ })).toHaveAttribute('href', /\/resume\/$/);
});

test('no prices and no leftovers on any page, and the share picture is there', async ({ request }) => {
  // Real synced YouTube video/Short titles may mention a product's MSRP.
  const titles = [...shorts, ...videos].map((s) => s.title.replace(/[\u2060\s]+/g, ' ').trim()).filter((t) => /\$\s?\d/.test(t));
  for (const path of PAGES) {
    let html = (await (await request.get(path)).text()).replace(/<(script|style)\b[\s\S]*?<\/\1>/g, '').replace(/&#39;/g, "'").replace(/&#38;|&amp;/g, '&');
    for (const title of titles) html = html.replaceAll(title.replace(/(\s*#[a-z]\w*)+$/i, ''), '');
    expect(html, path).not.toMatch(/\$\s?\d/);
    expect(html, path).not.toMatch(/\b0 \/ 11\b|Founded in 2026|Local Penetration|docs\.google\.com\/forms/);
    expect(html, path).not.toContain('\u2014');
  }
  const home = await (await request.get('./')).text();
  expect(home).toMatch(/property="og:image" content="[^"]*\/og-portrait\.jpg"/);
  expect((await request.get('./og-portrait.jpg')).ok()).toBe(true);
});

test('nothing scrolls sideways at any size', async ({ page }) => {
  test.setTimeout(120_000);
  for (const width of [360, 390, 430, 768, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    for (const path of PAGES) {
      await page.goto(path);
      const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(over, `${path} at ${width}`).toBeLessThanOrEqual(0);
    }
  }
});
