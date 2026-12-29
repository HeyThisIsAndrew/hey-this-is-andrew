import { test, expect } from '@playwright/test';

const KIT_ROUTES = ['./press/', './media-kit/', './press/kit/'];

const VERIFIED_FACTS = [
  'Andrew Baxter, Anaheim, California.',
  'Ex-PlayStation QA and engineering.',
  'Sony a7CR and a7IV shooter.',
  'Real-world gear, Sony setups, and PlayStation insights for creators who actually use their stuff.',
  '70K',
  '28.6%',
  '2,101',
  '35.1K',
  '43%',
  '454',
  '189%',
  '1,048',
  '@hey_thisisandrew',
  '@HeyThisIsAndrew',
  'PlayStation Portal and gaming hardware',
  'Search-driven camera and audio gear',
  'Practical tech and everyday carry',
  'Shure MV6 and MV88 UGC series via Cohley, 122 timelines delivered',
  'Paid UGC video for brand channels',
  'Sponsored Short, Reel, or TikTok on Hey This Is Andrew',
  'Longer YouTube review or setup guide',
  'Event and trade show coverage',
  'Product sample or loan plus affiliate',
  'Rates are discussed after a brand replies.',
  'heythisisandrewb@gmail.com',
  'heythisisandrew.studio',
];

test.describe('Media Kit, Press Kit, and Hub', () => {
  test('all three routes return 200 and use the latest /og-portrait.jpg preview card', async ({ page, request }) => {
    const ogRes = await request.get('./og-portrait.jpg');
    expect(ogRes.status()).toBe(200);

    for (const route of KIT_ROUTES) {
      const res = await page.goto(route);
      expect(res?.status(), route).toBe(200);
      await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', /\/og-portrait\.jpg$/);
      await expect(page.locator('meta[property="og:image:width"]')).toHaveAttribute('content', '1200');
      await expect(page.locator('meta[property="og:image:height"]')).toHaveAttribute('content', '630');
      await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute('content', 'summary_large_image');
      await expect(page.locator('meta[name="twitter:image"]')).toHaveAttribute('content', /\/og-portrait\.jpg$/);
    }
  });

  test('/media-kit/ contains every verified Dec 28, 2026 fact, placeholders, and obeys all copy/brand rules', async ({ page }) => {
    await page.goto('./media-kit/');
    const mainText = (await page.locator('main').innerText()).replace(/\s+/g, ' ');

    for (const fact of VERIFIED_FACTS) {
      expect(mainText, `missing fact: ${fact}`).toContain(fact);
    }

    // Two clearly marked placeholders for best video links
    await expect(page.locator('.placeholder-slot')).toHaveCount(2);

    // heythisisandrew.studio must be plain text, not an active link
    await expect(page.locator('a[href*="heythisisandrew.studio"]')).toHaveCount(0);
    await expect(page.locator('a[href*="heythisisandrew.com"]')).toHaveCount(0);
    expect(mainText.toLowerCase()).toContain('domain not live yet');

    // No forbidden copy or HQ branding
    expect(mainText).not.toContain('\u2014');
    expect(mainText).not.toMatch(/\bhonest/i);
    expect(mainText).not.toMatch(/\$\s?\d/);
    expect(mainText).not.toMatch(/be unconventional hq|beunconventionalhq/i);

    // Monochrome check: no red CSS accent on sheet elements
    const redCount = await page.evaluate(() => {
      const els = Array.from(document.querySelectorAll('.page, .page *'));
      const isRed = (value: string) => {
        const m = value.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
        if (!m) return false;
        const [r, g, b] = [Number(m[1]), Number(m[2]), Number(m[3])];
        return r > 120 && r > g + 40 && r > b + 40;
      };
      return els.filter((el) => {
        const s = getComputedStyle(el);
        return isRed(s.color) || isRed(s.backgroundColor) || isRed(s.borderTopColor);
      }).length;
    });
    expect(redCount).toBe(0);
  });

  test('/press/kit/ obeys all copy/brand rules and includes verified facts & placeholders', async ({ page }) => {
    await page.goto('./press/kit/');
    const mainText = (await page.locator('main').innerText()).replace(/\s+/g, ' ');

    expect(mainText).toContain('70K');
    expect(mainText).toContain('35.1K');
    expect(mainText).toContain('189%');
    expect(mainText).toContain('2,101');
    expect(mainText).toContain('454');
    expect(mainText).toContain('1,048');
    expect(mainText).toContain('Shure MV6 and MV88 UGC series via Cohley, 122 timelines delivered');
    expect(mainText).toContain('heythisisandrew.studio');
    expect(mainText.toLowerCase()).toContain('domain not live yet');
    await expect(page.locator('.placeholder-slot')).toHaveCount(2);
    await expect(page.locator('a[href*="heythisisandrew.studio"]')).toHaveCount(0);
    expect(mainText).not.toContain('\u2014');
    expect(mainText).not.toMatch(/\bhonest/i);
    expect(mainText).not.toMatch(/\$\s?\d/);
    expect(mainText).not.toMatch(/be unconventional hq|beunconventionalhq/i);
  });

  test('downloadable PDFs and logo pack return 200 with valid magic bytes', async ({ request }) => {
    for (const pdfPath of [
      './downloads/hey-this-is-andrew-media-kit.pdf',
      './downloads/hey-this-is-andrew-press-kit.pdf',
    ]) {
      const res = await request.get(pdfPath);
      expect(res.status(), pdfPath).toBe(200);
      const buf = await res.body();
      expect(buf.subarray(0, 5).toString('latin1'), pdfPath).toBe('%PDF-');
      expect(buf.length, pdfPath).toBeGreaterThan(20_000);
    }

    const zipRes = await request.get('./downloads/hey-this-is-andrew-logo-pack.zip');
    expect(zipRes.status()).toBe(200);
    const zipBuf = await zipRes.body();
    expect(zipBuf.subarray(0, 2).toString('latin1')).toBe('PK');
    expect(zipBuf.length).toBeGreaterThan(20_000);
  });

  test('standalone sheets have zero horizontal overflow and FAB does not cover sheet content', async ({ page }) => {
    const viewports = [
      { width: 360, height: 844 },
      { width: 390, height: 844 },
      { width: 768, height: 1024 },
      { width: 1024, height: 768 },
      { width: 1280, height: 800 },
      { width: 1440, height: 900 },
    ];

    for (const route of ['./media-kit/', './press/kit/']) {
      for (const vp of viewports) {
        await page.setViewportSize(vp);
        await page.goto(route);
        const result = await page.evaluate(() => {
          const overflow = document.documentElement.scrollWidth - document.documentElement.clientWidth;
          const sheet = document.querySelector('.page')!.getBoundingClientRect();
          const fab = document.querySelector('.fab-container')!.getBoundingClientRect();
          const fabStyle = getComputedStyle(document.querySelector('.fab-container')!);
          const overlapsHorizontally =
            fabStyle.position === 'fixed' &&
            vpCheckOverlap(sheet, fab);
          function vpCheckOverlap(a: DOMRect, b: DOMRect) {
            return !(a.right <= b.left + 1 || a.left >= b.right - 1 || a.bottom <= b.top + 1 || a.top >= b.bottom - 1);
          }
          // Bottom-docked bar (821..1439) intentionally overlays bottom viewport edge above scroll padding;
          // side-rail FAB (>=1440) must never overlap the sheet horizontally.
          const sideRailOverlap = fabStyle.position === 'fixed' && window.innerWidth >= 1440 && overlapsHorizontally;
          return { overflow, sideRailOverlap };
        });
        expect(result.overflow, `${route} at ${vp.width}x${vp.height} overflow`).toBeLessThanOrEqual(0);
        expect(result.sideRailOverlap, `${route} at ${vp.width}x${vp.height} side-rail overlap`).toBe(false);
      }
    }
  });
});
