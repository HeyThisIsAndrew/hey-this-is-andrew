import { test, expect } from '@playwright/test';

/*
 * The opening shot: who Andrew is, what Andrew does and how to hire them, on
 * the first screen, beside a portrait that is never cropped through.
 */
test.describe('Home opening', () => {
  test('says who, what and how to hire', async ({ page }) => {
    await page.goto('./');
    const hero = page.locator('#overview');
    await expect(hero.getByText('Andrew Baxter, Southern California')).toBeVisible();
    await expect(hero.getByRole('heading', { level: 1 })).toHaveText(/I test the gear\.\s+I build the tools\./);
    await expect(hero.getByRole('link', { name: 'Work with me' })).toHaveAttribute('href', /\/work-with-me\/$/);
    await expect(hero.getByRole('link', { name: 'Watch on YouTube' })).toHaveAttribute('href', /^https:\/\/www\.youtube\.com\//);
    await hero.getByRole('link', { name: 'See my resume' }).click();
    await expect(page).toHaveURL(/\/resume\/$/);
  });

  test('the whole face shows, the words clear it, and the buttons are on the first screen', async ({ page }) => {
    // Where the head is in portrait.jpg (1600x900), with room to spare.
    const HEAD = { left: 600, right: 1015, top: 0, bottom: 450 };
    for (const [width, height] of [[360, 780], [390, 844], [430, 932], [768, 1024], [1440, 900], [1920, 1080]]) {
      await page.setViewportSize({ width, height });
      await page.goto('./');
      const m = await page.evaluate(() => {
        const frame = document.querySelector('.hh-frame')!.getBoundingClientRect();
        const img = document.querySelector<HTMLImageElement>('.hh-photo')!;
        const r = img.getBoundingClientRect();
        const scale = Math.max(r.width / 1600, r.height / 900);
        const [px, py] = getComputedStyle(img).objectPosition.split(' ').map((v) => parseFloat(v) / 100);
        const x0 = r.left + (r.width - 1600 * scale) * px;
        const y0 = r.top + (r.height - 900 * scale) * (py || 0);
        const buttons = document.querySelector('.hh-actions')!.getBoundingClientRect();
        const title = document.querySelector('.hh-title')!.getBoundingClientRect();
        return {
          shown: { left: (frame.left - x0) / scale, right: (frame.right - x0) / scale, top: (frame.top - y0) / scale, bottom: (frame.bottom - y0) / scale },
          face: { left: x0 + 600 * scale, right: x0 + 1015 * scale, top: y0, bottom: y0 + 450 * scale },
          frame: { width: frame.width, height: frame.height, top: frame.top },
          title: { left: title.left, right: title.right, top: title.top, bottom: title.bottom },
          buttons: buttons.bottom,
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
      expect(m.buttons, `${at}: buttons on the first screen`).toBeLessThanOrEqual(height);
      expect(m.overflow, `${at}: no sideways scroll`).toBeLessThanOrEqual(0);
    }
  });

  test('the photo column takes the size of its frame, never of the photograph, and the headline keeps its room', async ({ page }) => {
    // Safari gave an auto column the photograph's full width at these sizes.
    for (const [width, height, lines] of [[1024, 600, 2], [1290, 640, 2], [1290, 1000, 3], [1440, 640, 2], [1440, 900, 2], [1920, 700, 2]]) {
      await page.setViewportSize({ width, height });
      await page.goto('./');
      const m = await page.evaluate(() => {
        const box = (s: string) => document.querySelector(s)!.getBoundingClientRect();
        const title = document.querySelector('.hh-title')!;
        return {
          frame: box('.hh-frame').width / box('.hh-frame').height,
          columns: getComputedStyle(document.querySelector('.hh-stage')!).gridTemplateColumns.split(' ').map(parseFloat),
          frameWidth: box('.hh-frame').width,
          lines: Math.round(title.getBoundingClientRect().height / parseFloat(getComputedStyle(title).lineHeight)),
        };
      });
      expect(m.frame, `${width}x${height}`).toBeCloseTo(0.8, 1);
      expect(m.columns[1], `${width}x${height}`).toBeCloseTo(m.frameWidth, 0);
      expect(m.lines, `${width}x${height}`).toBeLessThanOrEqual(lines);
    }
  });
});
