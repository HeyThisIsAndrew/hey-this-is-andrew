import { test, expect } from '@playwright/test';

/*
 * The opening shot: who Andrew is, what Andrew makes, and where to explore or
 * hire, on the first screen beside a portrait that is never cropped through.
 */
test.describe('Home opening', () => {
  test('says who, what and where to explore', async ({ page }) => {
    await page.goto('./');
    await page.evaluate(async () => {
      await document.fonts.ready;
      const img = document.querySelector<HTMLImageElement>('.hh-photo');
      if (img && !img.complete) await img.decode().catch(() => {});
    });

    const copy = page.locator('#overview .hh-copy');
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(copy.locator('h1 > span')).toHaveText(['Build in', 'Public.']);
    const fullHeading = await copy.locator('h1').evaluate((el) => (el.textContent || '').replace(/\s+/g, ' ').trim());
    expect(fullHeading).toBe('Build in Public.');
    await expect(copy.locator('.hh-who')).toHaveText('Andrew Baxter · Southern California');
    await expect(copy.locator('.hh-text')).toHaveText(
      "I'm a creator, photographer, and former PlayStation software engineer. I make videos, build brands, and ship my own software and websites. There's always something in the works."
    );
    await expect(copy.locator('a')).toHaveText(['Explore my work', 'Work with me', 'See my resume']);

    const primary = copy.locator('.hh-actions .hh-btn--main');
    await expect(primary).toHaveText('Explore my work');
    await expect(primary).toHaveAttribute('href', '#current-work');
    await expect(copy.getByRole('link', { name: 'Work with me', exact: true })).toHaveAttribute('href', /\/work-with-me\/$/);
    const cv = copy.getByRole('link', { name: 'See my resume', exact: true });
    await expect(cv).toHaveAttribute('href', /\/resume\/$/);

    await primary.click();
    await expect(page).toHaveURL(/#current-work$/);
    await expect(page.locator('#current-work h2')).toBeInViewport();
    await expect.poll(async () => {
      return page.evaluate(() => {
        const nav = document.querySelector<HTMLElement>('.site-nav');
        const h2 = document.querySelector<HTMLElement>('#current-work h2')!;
        const navBottom = nav ? nav.getBoundingClientRect().bottom : 0;
        return h2.getBoundingClientRect().top - navBottom;
      });
    }).toBeGreaterThanOrEqual(0);

    // Direct hash load clears sticky header
    await page.goto('./#current-work');
    await expect(page.locator('#current-work h2')).toBeInViewport();
    await expect.poll(async () => {
      return page.evaluate(() => {
        const nav = document.querySelector<HTMLElement>('.site-nav');
        const h2 = document.querySelector<HTMLElement>('#current-work h2')!;
        const navBottom = nav ? nav.getBoundingClientRect().bottom : 0;
        return h2.getBoundingClientRect().top - navBottom;
      });
    }).toBeGreaterThanOrEqual(0);

    // Keyboard activation from top
    await page.goto('./');
    await primary.focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/#current-work$/);
    await expect(page.locator('#current-work h2')).toBeInViewport();

    await page.goto('./');
    await cv.click();
    await expect(page).toHaveURL(/\/resume\/$/);
  });

  test('the whole face shows, the words clear it, and the buttons are on the first screen', async ({ page }) => {
    // Where the head is in portrait.jpg (1600x900), with room to spare.
    const HEAD = { left: 600, right: 1015, top: 0, bottom: 450 };
    for (const [width, height] of [[360, 780], [390, 844], [430, 932], [768, 1024], [1440, 900], [1920, 1080]]) {
      await page.setViewportSize({ width, height });
      await page.goto('./');
      await page.evaluate(async () => {
        await document.fonts.ready;
        const img = document.querySelector<HTMLImageElement>('.hh-photo');
        if (img && !img.complete) await img.decode().catch(() => {});
      });
      const m = await page.evaluate(() => {
        const frame = document.querySelector('.hh-frame')!.getBoundingClientRect();
        const img = document.querySelector<HTMLImageElement>('.hh-photo')!;
        const r = img.getBoundingClientRect();
        const scale = Math.max(r.width / 1600, r.height / 900);
        const [px, py] = getComputedStyle(img).objectPosition.split(' ').map((v) => parseFloat(v) / 100);
        const x0 = r.left + (r.width - 1600 * scale) * px;
        const y0 = r.top + (r.height - 900 * scale) * (py || 0);
        const btns = Array.from(document.querySelectorAll<HTMLElement>('.hh-actions .hh-btn')).map((b) => {
          const br = b.getBoundingClientRect();
          return { top: br.top, bottom: br.bottom, left: br.left, right: br.right, height: br.height };
        });
        const resume = document.querySelector<HTMLElement>('.hh-resume')!.getBoundingClientRect();
        const title = document.querySelector('.hh-title')!.getBoundingClientRect();
        return {
          shown: { left: (frame.left - x0) / scale, right: (frame.right - x0) / scale, top: (frame.top - y0) / scale, bottom: (frame.bottom - y0) / scale },
          face: { left: x0 + 600 * scale, right: x0 + 1015 * scale, top: y0, bottom: y0 + 450 * scale },
          frame: { width: frame.width, height: frame.height, top: frame.top },
          title: { left: title.left, right: title.right, top: title.top, bottom: title.bottom },
          btns,
          resume: { top: resume.top, bottom: resume.bottom, height: resume.height },
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        };
      });
      const at = `${width}x${height}`;
      expect(m.shown.left, `${at}: left of the head`).toBeLessThanOrEqual(HEAD.left);
      expect(m.shown.right, `${at}: right of the head`).toBeGreaterThanOrEqual(HEAD.right);
      expect(m.shown.top, `${at}: top of the head`).toBeLessThanOrEqual(HEAD.top + 1);
      expect(m.shown.bottom, `${at}: chin`).toBeGreaterThanOrEqual(HEAD.bottom);
      expect(m.frame.width * m.frame.height, `${at}: the photo is contained`).toBeLessThan(width * height * 0.6);
      const clear = m.title.top >= m.face.bottom || m.title.bottom <= m.face.top || m.title.left >= m.face.right || m.title.right <= m.face.left;
      expect(clear, `${at}: the title is not over the face`).toBe(true);
      for (const b of m.btns) {
        expect(b.bottom, `${at}: button fits in viewport`).toBeLessThanOrEqual(height);
        expect(b.right, `${at}: button right fits`).toBeLessThanOrEqual(width);
        expect(b.height, `${at}: button min 44px`).toBeGreaterThanOrEqual(43.5);
      }
      if (width === 360 && height === 780) {
        expect(m.resume.bottom, `${at}: resume link visible on first screen`).toBeLessThanOrEqual(height);
      }
      expect(m.overflow, `${at}: no sideways scroll`).toBeLessThanOrEqual(0);
    }
  });

  test('the photo column takes the size of its frame, never of the photograph, and the headline keeps two intentional lines', async ({ page }) => {
    for (const [width, height] of [[1024, 600], [1290, 640], [1290, 1000], [1440, 640], [1440, 900], [1920, 700]]) {
      await page.setViewportSize({ width, height });
      await page.goto('./');
      await page.evaluate(async () => {
        await document.fonts.ready;
      });
      const m = await page.evaluate(() => {
        const box = (s: string) => document.querySelector(s)!.getBoundingClientRect();
        const spans = Array.from(document.querySelectorAll<HTMLElement>('.hh-title > span'));
        const spanMetrics = spans.map((span) => {
          const range = document.createRange();
          range.selectNodeContents(span);
          const rects = Array.from(range.getClientRects()).filter((r) => r.width > 0 && r.height > 0);
          const distinctTops = [...new Set(rects.map((r) => Math.round(r.top)))];
          const r = span.getBoundingClientRect();
          return { top: Math.round(r.top), bottom: Math.round(r.bottom), lines: distinctTops.length };
        });
        return {
          frame: box('.hh-frame').width / box('.hh-frame').height,
          columns: getComputedStyle(document.querySelector('.hh-stage')!).gridTemplateColumns.split(' ').map(parseFloat),
          frameWidth: box('.hh-frame').width,
          spanMetrics,
        };
      });
      expect(m.frame, `${width}x${height}`).toBeCloseTo(0.8, 1);
      expect(m.columns[1], `${width}x${height}`).toBeCloseTo(m.frameWidth, 0);
      expect(m.spanMetrics, `${width}x${height}: 2 spans`).toHaveLength(2);
      for (const sm of m.spanMetrics) {
        expect(sm.lines, `${width}x${height}: 1 line per span`).toBe(1);
      }
      expect(m.spanMetrics[1].top, `${width}x${height}: span 2 below span 1`).toBeGreaterThan(m.spanMetrics[0].top);
    }
  });
});
