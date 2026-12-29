import { test, expect } from '@playwright/test';

const KIT_ROUTES = ['./press/', './media-kit/', './press/kit/'];

const LIVE_URL = 'https://hey-this-is-andrew.heythisisandrewb.workers.dev/';
const SOCAL_LINE =
  'Based in Anaheim, available for Los Angeles, Orange County, Palm Springs, and San Diego coverage.';

const SHARED_FACTS = [
  'Build in Public',
  'Andrew Baxter',
  'CREATOR & PHOTOGRAPHER',
  'Anaheim, California',
  'Ex-PlayStation QA and engineering.',
  'Sony a7CR and a7IV shooter covering gaming hardware, cameras, and audio.',
  '70K',
  '28.6%',
  '2,101',
  '35.1K',
  '43%',
  '454',
  '189%',
  '1,048',
  'Facebook',
  '39 followers',
  '81.2K views last 30 days',
  '@hey_thisisandrew',
  '@HeyThisIsAndrew',
  'Tech',
  'AI & Development',
  'UGC & Build in Public',
  'Shure MV6 and MV88 UGC series via Cohley, full short-form series delivered for brand channels',
  'Why Does the New Japan PlayStation Portal Have Internal Storage?',
  'TikTok, 16.1K views, search-driven gaming hardware coverage.',
  'https://www.tiktok.com/t/ZPFtn4EAB/',
  'Shure MV6 Gen 2',
  'TikTok, paid brand UGC via Cohley.',
  'https://www.tiktok.com/t/ZPFtnVoLs/',
  'heythisisandrewb@gmail.com',
  LIVE_URL,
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
      if (route === './press/') {
        const hubText = (await page.locator('main').innerText()).replace(/\s+/g, ' ');
        expect(hubText).not.toContain('Real-world gear');
        expect(hubText).toContain('Build in Public');
        expect(hubText).toContain('AI & Development');
        expect(hubText).toContain('UGC & Build in Public');
      }
    }
  });

  test('/media-kit/ contains updated facts, featured TikTok cards & stills, live URL, and obeys copy/brand rules', async ({ page }) => {
    await page.goto('./media-kit/');
    const mainText = (await page.locator('main').innerText()).replace(/\s+/g, ' ');

    for (const fact of [
      ...SHARED_FACTS,
      'Paid UGC for brand channels',
      'Sponsored Short, Reel, or TikTok',
      'YouTube review or setup guide',
      'Event & trade show coverage',
      'Sample or loan plus affiliate',
      'Rates discussed after reply.',
    ]) {
      expect(mainText.toLowerCase(), `missing fact: ${fact}`).toContain(fact.toLowerCase());
    }

    await expect(page.locator('.sheet-kicker')).toContainText(/Media Kit\s*\|\s*Build in Public/i);
    await expect(page.locator('.sheet-tagline')).toHaveCount(0);
    await expect(page.locator('.pillar-index')).toHaveCount(0);
    expect(mainText).not.toContain('Real-world gear');

    // Two real featured video cards with loaded stills and clickable TikTok URLs
    await expect(page.locator('.proof-video-card')).toHaveCount(2);
    await expect(page.locator('.proof-video-card a[href="https://www.tiktok.com/t/ZPFtn4EAB/"]').first()).toBeVisible();
    await expect(page.locator('.proof-video-card a[href="https://www.tiktok.com/t/ZPFtnVoLs/"]').first()).toBeVisible();
    const stillWidths = await page.locator('.proof-video-thumb').evaluateAll((imgs) =>
      imgs.map((img) => (img as HTMLImageElement).naturalWidth),
    );
    expect(stillWidths.every((w) => w > 0)).toBe(true);

    // Live website URL in footer, no old studio placeholder or old Shure count
    await expect(page.locator(`footer a[href="${LIVE_URL}"]`)).toBeVisible();
    expect(mainText.toLowerCase()).not.toContain('heythisisandrew.studio');
    expect(mainText.toLowerCase()).not.toContain('domain not live yet');
    expect(mainText).not.toContain('122 timelines');
    // SoCal coverage line is Press Kit ONLY
    expect(mainText).not.toContain(SOCAL_LINE);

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

  test('/press/kit/ contains updated facts, Anaheim/SoCal coverage line, featured TikTok cards, and obeys copy/brand rules', async ({ page }) => {
    await page.goto('./press/kit/');
    const mainText = (await page.locator('main').innerText()).replace(/\s+/g, ' ');

    for (const fact of [...SHARED_FACTS, SOCAL_LINE]) {
      expect(mainText.toLowerCase(), `missing fact: ${fact}`).toContain(fact.toLowerCase());
    }

    await expect(page.locator('.sheet-kicker')).toContainText(/Press Kit\s*\|\s*Build in Public/i);
    await expect(page.locator('.sheet-tagline')).toHaveCount(0);
    await expect(page.locator('.pillar-index')).toHaveCount(0);
    expect(mainText).not.toContain('Real-world gear');

    await expect(page.locator('.proof-video-card')).toHaveCount(2);
    await expect(page.locator(`footer a[href="${LIVE_URL}"]`)).toBeVisible();
    const stillWidths = await page.locator('.proof-video-thumb').evaluateAll((imgs) =>
      imgs.map((img) => (img as HTMLImageElement).naturalWidth),
    );
    expect(stillWidths.every((w) => w > 0)).toBe(true);
    expect(mainText.toLowerCase()).not.toContain('heythisisandrew.studio');
    expect(mainText.toLowerCase()).not.toContain('domain not live yet');
    expect(mainText).not.toContain('122 timelines');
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
          const sideRailOverlap = fabStyle.position === 'fixed' && window.innerWidth >= 1440 && overlapsHorizontally;
          return { overflow, sideRailOverlap };
        });
        expect(result.overflow, `${route} at ${vp.width}x${vp.height} overflow`).toBeLessThanOrEqual(0);
        expect(result.sideRailOverlap, `${route} at ${vp.width}x${vp.height} side-rail overlap`).toBe(false);
      }
    }
  });
});
