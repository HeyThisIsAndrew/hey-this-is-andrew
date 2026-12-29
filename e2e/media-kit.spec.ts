import path from 'node:path';
import { test, expect, type Page } from '@playwright/test';
import { computeWordOverlap, inspectPdf, pdfContains } from './helpers/pdf-inspect';

const KIT_ROUTES = ['./press/', './press/kit/', './media-kit/'] as const;

const LIVE_URL = 'https://hey-this-is-andrew.heythisisandrewb.workers.dev/';
const PRESS_PDF_FILE = path.resolve('sites/hey-this-is-andrew/public/downloads/hey-this-is-andrew-press-kit.pdf');
const MEDIA_PDF_FILE = path.resolve('sites/hey-this-is-andrew/public/downloads/hey-this-is-andrew-media-kit.pdf');

async function assertMonochromeNoRed(page: Page) {
  const redCount = await page.evaluate(() => {
    const root = document.querySelector('.page, main') ?? document.body;
    const els = Array.from(root.querySelectorAll('*'));
    const isRed = (value: string) => {
      const m = value.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
      if (!m) return false;
      const [r, g, b] = [Number(m[1]), Number(m[2]), Number(m[3])];
      return r > 120 && r > g + 40 && r > b + 40;
    };
    return els.filter((el) => {
      const s = getComputedStyle(el);
      return isRed(s.color) || isRed(s.backgroundColor) || isRed(s.borderTopColor) || isRed(s.borderLeftColor);
    }).length;
  });
  expect(redCount, 'sheet must remain pure monochrome with zero red CSS accents').toBe(0);
}

function assertCopyGuardrails(text: string, routeLabel: string, options?: { allowHqCrossRoute?: boolean }) {
  expect(text, `${routeLabel}: no em dash`).not.toContain('\u2014');
  expect(text, `${routeLabel}: no forbidden word "honest"`).not.toMatch(/\bhonest/i);
  // Real PlayStation Portal video title mentions its $250 MSRP; strip that title before asserting zero rates/prices.
  const withoutMsrpVideoTitle = text.replace(/Worth\s+\$250\s+in\s+2026/gi, 'Worth [MSRP] in 2026');
  expect(withoutMsrpVideoTitle, `${routeLabel}: no invented/published dollar rates`).not.toMatch(/\$\s?\d/);
  if (!options?.allowHqCrossRoute) {
    expect(text, `${routeLabel}: no BE Unconventional HQ branding`).not.toMatch(/be unconventional hq|beunconventionalhq/i);
  }
  expect(text, `${routeLabel}: no stale "122 timelines"`).not.toMatch(/122 timelines/i);
  expect(text, `${routeLabel}: no unowned domain`).not.toMatch(/heythisisandrew\.studio|domain not live yet/i);
  expect(text, `${routeLabel}: no old tagline`).not.toContain('Real-world gear');
  expect(text, `${routeLabel}: no raw TikTok URLs rendered as visible text`).not.toMatch(/https?:\/\/(?:www\.)?tiktok\.com\/t\//i);
}

test.describe('Press Hub, Press Kit, Media Kit & Rendered PDFs', () => {
  test('all three routes return 200 and serve valid OG/Twitter portrait metadata', async ({ page, request }) => {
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

  test('Press Kit (/press/kit/) is built for editorial/PR inquiries and does NOT duplicate Media Kit commercial pitch', async ({ page }) => {
    await page.goto('./press/kit/');
    const main = page.locator('main');
    const mainText = (await main.innerText()).replace(/\s+/g, ' ').trim();
    const lower = mainText.toLowerCase();

    // 1. Distinct editorial masthead & creator bio
    expect(lower).toContain('press kit');
    expect(lower).toContain('build in public');
    expect(lower).toContain('andrew baxter');
    expect(lower).toContain('anaheim');
    expect(lower).toContain('playstation');
    // Must not imply current Sony employment
    expect(mainText).not.toMatch(/\bcurrently\s+(?:at\s+)?(?:sony|playstation)\b/i);

    // 2. Four editorial coverage categories with custom monochrome SVG marks
    for (const category of ['gaming', 'camera', 'software', 'creator workflows']) {
      expect(lower, `Press Kit missing coverage category: ${category}`).toContain(category);
    }
    const categorySvgs = await main.evaluate((root) => {
      const svgs = Array.from(root.querySelectorAll('svg'));
      return svgs
        .filter((svg) => !svg.closest('footer, .social-row, .sheet-bottom, nav'))
        .map((svg) => {
          const r = svg.getBoundingClientRect();
          const shapes = svg.querySelectorAll('path, circle, rect, line, polygon, polyline, ellipse').length;
          return { width: r.width, height: r.height, shapes };
        })
        .filter((s) => s.width >= 12 && s.height >= 12 && s.shapes >= 1);
    });
    expect(categorySvgs.length, 'Press Kit should render custom SVG marks for all 4 coverage categories').toBeGreaterThanOrEqual(4);

    // 3. Compact audience summary + link to Media Kit
    await expect(page.locator('a[href*="/media-kit"]').first()).toBeVisible();

    // 4. Selected editorial pieces (clickable titles, no raw URLs displayed, no paid Shure UGC)
    expect(lower).toContain('selected coverage');
    const externalEditorialLinks = await main.evaluate((root) => {
      const anchors = Array.from(root.querySelectorAll<HTMLAnchorElement>('a[href]'));
      return anchors
        .filter((a) => !a.closest('footer, nav'))
        .filter((a) => {
          const href = a.getAttribute('href') || '';
          return (
            /youtube\.com|youtu\.be|\/writing\/|tiktok\.com/i.test(href) &&
            !/^https?:\/\/(?:www\.)?(?:youtube\.com\/@|instagram\.com\/|tiktok\.com\/@)/i.test(href)
          );
        })
        .map((a) => ({
          href: a.getAttribute('href') || '',
          text: (a.textContent || '').replace(/\s+/g, ' ').trim(),
        }));
    });
    expect(externalEditorialLinks.length, 'Press Kit should link at least 3 verified editorial pieces').toBeGreaterThanOrEqual(3);
    for (const item of externalEditorialLinks) {
      expect(item.text, 'editorial piece link should be descriptive, not a raw URL').not.toMatch(/^https?:\/\//i);
      expect(item.href, 'Press Kit must not list paid Shure UGC TikTok as editorial coverage').not.toContain('ZPFtnVoLs');
    }

    // 5. Editorial standards + Anaheim / SoCal coverage availability
    expect(lower).toContain('editorial standards');
    expect(mainText, 'Press Kit missing LA / Los Angeles availability').toMatch(/\b(?:la|los angeles)\b/i);
    for (const region of ['anaheim', 'orange county', 'palm springs', 'san diego']) {
      expect(lower, `Press Kit missing SoCal region: ${region}`).toContain(region);
    }

    // 6. Production capabilities (verified gear)
    expect(mainText).toMatch(/a7CR|a7IV/i);

    // 7. Press inquiry path + website link + loaded imagery
    await expect(main.locator('a[href^="mailto:heythisisandrewb@gmail.com"]').first()).toBeVisible();
    await expect(main.locator(`a[href^="${LIVE_URL.replace(/\/$/, '')}"]`).first()).toBeVisible();
    const imgWidths = await main.locator('img').evaluateAll((imgs) =>
      imgs.map((img) => ({ alt: (img as HTMLImageElement).alt, w: (img as HTMLImageElement).naturalWidth })),
    );
    expect(imgWidths.length).toBeGreaterThanOrEqual(2);
    for (const img of imgWidths) {
      expect(img.w, `Press Kit broken image: ${img.alt}`).toBeGreaterThan(0);
    }

    // 8. Negative distinctiveness: Press Kit must NOT duplicate Media Kit commercial pitch
    expect(lower, 'Press Kit must not showcase paid Shure UGC campaign').not.toContain('cohley');
    expect(lower, 'Press Kit must not showcase Shure UGC series').not.toContain('ugc series');
    expect(lower, 'Press Kit must not include commercial rates line').not.toContain('rates and usage rights are available on request');
    expect(lower, 'Press Kit must not include commercial partnership formats').not.toContain('paid ugc for brand channels');

    // 9. Copy & monochrome guardrails
    assertCopyGuardrails(mainText, '/press/kit/');
    await assertMonochromeNoRed(page);
  });

  test('Media Kit (/media-kit/) is built for brand/UGC partnerships and is structurally distinct from Press Kit', async ({ page }) => {
    await page.goto('./media-kit/');
    const main = page.locator('main');
    const mainText = (await main.innerText()).replace(/\s+/g, ' ').trim();
    const lower = mainText.toLowerCase();

    // 1. Commercial intro & identity
    expect(lower).toContain('media kit');
    expect(lower).toContain('andrew baxter');
    expect(lower).toContain('playstation');

    // 2. Verified platform view totals (never summed into fake unique reach)
    for (const viewStat of ['70k', '35.1k', '81.2k']) {
      expect(lower, `Media Kit missing verified view total: ${viewStat}`).toContain(viewStat);
    }
    expect(lower, 'Media Kit must not claim summed unique reach across mismatched windows').not.toContain('unique reach');

    // 3. Supporting follower table & handles
    for (const count of ['2,101', '454', '1,048', '39', '@hey_thisisandrew', '@heythisisandrew']) {
      expect(lower, `Media Kit missing follower/handle fact: ${count}`).toContain(count);
    }

    // 4. Discovery insights (zero fabricated demographics)
    for (const insight of ['28.6%', '43%', '189%']) {
      expect(lower, `Media Kit missing discovery insight: ${insight}`).toContain(insight);
    }
    expect(mainText, 'Media Kit must not invent age/gender demographics').not.toMatch(/\b(?:male|female)\s*\d+%|\b18[-–]34\b/i);

    // 5. Featured Shure UGC showcase via Cohley separated from organic 16.1K Portal example
    expect(lower).toContain('shure');
    expect(lower).toContain('mv6');
    expect(lower).toContain('mv88');
    expect(lower).toContain('cohley');
    expect(lower).toContain('playstation portal');
    expect(lower).toContain('16.1k');

    // Clickable descriptive links (no raw TikTok URL text)
    const portalLink = main.locator('a[href="https://www.tiktok.com/t/ZPFtn4EAB/"]').first();
    const shureLink = main.locator('a[href="https://www.tiktok.com/t/ZPFtnVoLs/"]').first();
    await expect(portalLink).toBeVisible();
    await expect(shureLink).toBeVisible();
    expect((await portalLink.innerText()).trim()).not.toMatch(/^https?:\/\//i);
    expect((await shureLink.innerText()).trim()).not.toMatch(/^https?:\/\//i);

    // 6. Partnership formats & exact rates note
    expect(mainText).toContain('Rates and usage rights are available on request.');
    expect(lower).not.toContain('rates discussed after reply');

    // 7. Production capabilities
    expect(mainText).toMatch(/a7CR|a7IV/i);

    // 8. Commercial contact + links to /ugc/, /work-with-me/, /gear/
    await expect(main.locator('a[href^="mailto:heythisisandrewb@gmail.com"]').first()).toBeVisible();
    await expect(main.locator('a[href*="/ugc"]').first()).toBeVisible();
    await expect(main.locator('a[href*="/work-with-me"]').first()).toBeVisible();
    await expect(main.locator('a[href*="/gear"]').first()).toBeVisible();

    // All images loaded cleanly
    const imgWidths = await main.locator('img').evaluateAll((imgs) =>
      imgs.map((img) => ({ alt: (img as HTMLImageElement).alt, w: (img as HTMLImageElement).naturalWidth })),
    );
    expect(imgWidths.length).toBeGreaterThanOrEqual(2);
    for (const img of imgWidths) {
      expect(img.w, `Media Kit broken image: ${img.alt}`).toBeGreaterThan(0);
    }

    // 9. Negative distinctiveness: Media Kit must NOT duplicate Press Kit editorial record & standards
    expect(lower, 'Media Kit must not repeat Press Kit SoCal press coverage line').not.toContain('palm springs');
    expect(lower, 'Media Kit must not repeat Press Kit Editorial Standards section').not.toContain('editorial standards');
    expect(lower, 'Media Kit must not repeat Press Kit embargoes bullet').not.toContain('embargoes honored');

    // 10. Copy & monochrome guardrails
    assertCopyGuardrails(mainText, '/media-kit/');
    await assertMonochromeNoRed(page);
  });

  test('Press Hub (/press/) surfaces both kits early with PDF previews, individual Brand Assets, and separated contact paths', async ({ page, request }) => {
    // Desktop above-the-fold verification
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('./press/');

    await expect(page.getByRole('heading', { level: 1, name: /Press & Media/i })).toBeVisible();

    const pressKitView = page.locator('main a[href$="/press/kit/"]').first();
    const mediaKitView = page.locator('main a[href$="/media-kit/"]').first();
    const pressKitPdf = page.locator('main a[href$="hey-this-is-andrew-press-kit.pdf"]').first();
    const mediaKitPdf = page.locator('main a[href$="hey-this-is-andrew-media-kit.pdf"]').first();

    for (const loc of [pressKitView, mediaKitView, pressKitPdf, mediaKitPdf]) {
      await expect(loc).toBeVisible();
      const box = await loc.boundingBox();
      expect(box, 'kit action must have bounding box').not.toBeNull();
      expect(box!.y, 'Press & Media Kit actions should be visible above the fold on 1440x900 desktop').toBeLessThan(900);
    }

    // Generated PDF preview images on /press/ must load cleanly
    const previewImgs = page.locator('main img');
    expect(await previewImgs.count(), '/press/ should display kit preview images').toBeGreaterThanOrEqual(2);
    for (const img of await previewImgs.all()) {
      await img.scrollIntoViewIfNeeded();
      await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0)).toBe(true);
    }

    // Brand Assets: individual downloads (800x800 headshot, wordmark, share card) + complete ZIP
    const zipLink = page.locator('main a[href$="hey-this-is-andrew-logo-pack.zip"]').first();
    await expect(zipLink).toBeVisible();

    const downloadLinks = await page.locator('main a[download], main a[href*="/downloads/"], main a[href*="og-portrait"], main a[href*="og-image"]').evaluateAll((els) =>
      els.map((a) => ({
        href: (a as HTMLAnchorElement).getAttribute('href') || '',
        download: (a as HTMLAnchorElement).getAttribute('download') || '',
        text: (a.textContent || '').replace(/\s+/g, ' ').trim(),
      })),
    );

    const headshotAsset = downloadLinks.find((l) => /headshot|portrait/i.test(`${l.href} ${l.download} ${l.text}`) && !/og-portrait/i.test(l.href));
    const wordmarkAsset = downloadLinks.find((l) => /wordmark|logo/i.test(`${l.href} ${l.download} ${l.text}`) && !/\.zip$/i.test(l.href));
    const shareCardAsset = downloadLinks.find((l) => /og-portrait|share[- ]?card/i.test(`${l.href} ${l.download} ${l.text}`));

    expect(headshotAsset, 'Press Hub must provide an individually downloadable 800x800 headshot').toBeTruthy();
    expect(wordmarkAsset, 'Press Hub must provide an individually downloadable wordmark').toBeTruthy();
    expect(shareCardAsset, 'Press Hub must provide an individually downloadable share card').toBeTruthy();

    // Verify all asset download URLs return HTTP 200 and non-empty payloads
    for (const asset of [headshotAsset!, wordmarkAsset!, shareCardAsset!]) {
      const targetUrl = new URL(asset.href, page.url()).href;
      const res = await request.get(targetUrl);
      expect(res.status(), `asset ${asset.href}`).toBe(200);
      expect((await res.body()).length, `asset ${asset.href} bytes`).toBeGreaterThan(2_000);
    }

    // Verify individually downloadable headshot is genuinely 800x800
    const headshotDims = await page.evaluate(async (href) => {
      const img = new Image();
      img.src = new URL(href, window.location.href).href;
      await img.decode();
      return { width: img.naturalWidth, height: img.naturalHeight };
    }, headshotAsset!.href);
    expect(headshotDims, 'individually downloadable headshot must be 800x800').toEqual({ width: 800, height: 800 });

    const zipRes = await request.get('./downloads/hey-this-is-andrew-logo-pack.zip');
    expect(zipRes.status()).toBe(200);
    const zipBuf = await zipRes.body();
    expect(zipBuf.subarray(0, 2).toString('latin1')).toBe('PK');
    expect(zipBuf.length).toBeGreaterThan(20_000);

    // Contact paths: press & brand inquiries
    const mailtos = page.locator('main a[href^="mailto:heythisisandrewb@gmail.com"]');
    expect(await mailtos.count(), 'Press Hub should provide direct press and brand contact paths').toBeGreaterThanOrEqual(2);

    // Mobile 390x844 early discoverability
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('./press/');
    const firstKitActionBox = await page.locator('main a[href$="/press/kit/"], main a[href$="/media-kit/"]').first().boundingBox();
    expect(firstKitActionBox).not.toBeNull();
    expect(firstKitActionBox!.y, 'first kit CTA must be immediately discoverable near top on 390x844 mobile').toBeLessThan(844);

    const hubText = (await page.locator('main').innerText()).replace(/\s+/g, ' ');
    assertCopyGuardrails(hubText, '/press/', { allowHqCrossRoute: true });
  });

  test('built Press Kit and Media Kit PDFs pass real PDF parsing, 1-page US Letter, >=7.5pt font floor, links, and distinctiveness checks', async ({ request }, testInfo) => {
    test.skip(testInfo.project.name === 'chromium-mobile', 'PDF binary inspection is viewport-independent');
    for (const pdfPath of ['./downloads/hey-this-is-andrew-press-kit.pdf', './downloads/hey-this-is-andrew-media-kit.pdf']) {
      const res = await request.get(pdfPath);
      expect(res.status(), pdfPath).toBe(200);
      const buf = await res.body();
      expect(buf.subarray(0, 5).toString('latin1'), pdfPath).toBe('%PDF-');
      expect(buf.length, pdfPath).toBeGreaterThan(20_000);
    }

    const pressPdf = inspectPdf(PRESS_PDF_FILE, 7.45);
    const mediaPdf = inspectPdf(MEDIA_PDF_FILE, 7.45);

    for (const [label, report] of [
      ['Press Kit PDF', pressPdf],
      ['Media Kit PDF', mediaPdf],
    ] as const) {
      expect(report.pageCount, `${label}: exact 1-page PDF`).toBe(1);
      expect(report.pages[0].widthPt, `${label}: US Letter width 612pt`).toBeCloseTo(612, 0);
      expect(report.pages[0].heightPt, `${label}: US Letter height 792pt`).toBeCloseTo(792, 0);
      const fontList = report.embeddedBaseFonts.join(' ');
      expect(fontList, `${label}: embeds Barlow Condensed`).toMatch(/BarlowCondensed/i);
      expect(fontList, `${label}: embeds Inter`).toMatch(/Inter/i);
      expect(fontList, `${label}: embeds JetBrains Mono`).toMatch(/JetBrainsMono/i);
      expect(
        report.minFontSizePt,
        `${label}: font size floor >= 7.5pt (undersized: ${JSON.stringify(report.undersizedRuns.slice(0, 5))})`,
      ).toBeGreaterThanOrEqual(7.45);
      expect(report.undersizedRuns, `${label}: zero text runs below 7.5pt`).toEqual([]);
      expect(report.links.length, `${label}: clickable link annotations present`).toBeGreaterThanOrEqual(4);
      expect(
        report.links.some((l) => l.startsWith('mailto:heythisisandrewb@gmail.com')),
        `${label}: clickable mailto link annotation`,
      ).toBe(true);
      expect(report.text.length, `${label}: selectable text present`).toBeGreaterThan(400);
      expect(report.text, `${label}: zero em dashes`).not.toContain('\u2014');
      expect(report.text, `${label}: zero "honest"`).not.toMatch(/\bhonest/i);
      expect(report.text, `${label}: zero BE Unconventional HQ references`).not.toMatch(/be unconventional hq|beunconventionalhq/i);
    }

    // Press Kit PDF route-specific content
    for (const required of ['Press Kit', 'Andrew Baxter', 'Anaheim', 'Palm Springs', 'San Diego', 'Editorial Standards']) {
      expect(pdfContains(pressPdf.text, required), `Press PDF missing: ${required}`).toBe(true);
    }
    expect(pdfContains(pressPdf.text, 'Cohley'), 'Press PDF must not duplicate Media Kit Shure/Cohley showcase').toBe(false);
    expect(pdfContains(pressPdf.text, 'Rates and usage rights'), 'Press PDF must not contain commercial rates note').toBe(false);

    // Media Kit PDF route-specific content
    for (const required of [
      'Media Kit',
      'Baxter',
      '70K',
      '35.1K',
      '81.2K',
      '28.6%',
      '43%',
      '189%',
      'Cohley',
      'Rates and usage rights are available on request',
    ]) {
      expect(pdfContains(mediaPdf.text, required), `Media PDF missing: ${required}`).toBe(true);
    }
    expect(pdfContains(mediaPdf.text, 'Palm Springs'), 'Media PDF must not duplicate Press Kit SoCal availability').toBe(false);
    expect(pdfContains(mediaPdf.text, 'Editorial Standards'), 'Media PDF must not duplicate Press Kit Editorial Standards').toBe(false);

    // Objective distinctiveness: Press vs Media content-word overlap must stay genuinely distinct
    const overlap = computeWordOverlap(pressPdf.text, mediaPdf.text);
    expect(
      overlap.jaccard,
      `Press vs Media PDF word overlap too high (jaccard=${overlap.jaccard}, shared=${overlap.sharedCount}/${overlap.unionCount})`,
    ).toBeLessThan(0.55);
  });
});

test('kit previews and product photographs keep the complete subject in view', async ({ page }) => {
  await page.goto('./press/');
  const assets = page.locator('.asset-preview-img');
  await expect(assets).toHaveCount(3);
  for (const asset of await assets.all()) await expect(asset).toHaveCSS('object-fit', 'contain');
  await page.setViewportSize({ width: 390, height: 844 });
  for (const link of await page.locator('.kit-choice-actions a').all()) {
    await expect(link).toBeInViewport({ ratio: 1 });
  }
  await page.goto('./media-kit/');
  for (const media of ['screen', 'print'] as const) {
    await page.emulateMedia({ media });
    const stills = page.locator('.mk-work-thumb');
    await expect(stills).toHaveCount(2);
    for (const still of await stills.all()) {
      await expect(still).toHaveCSS('object-fit', 'contain');
      const difference = await still.evaluate(async (node: HTMLImageElement) => {
        await node.decode();
        return Math.abs(node.clientHeight - node.clientWidth * node.naturalHeight / node.naturalWidth);
      });
      expect(difference).toBeLessThan(2);
    }
  }
  await page.emulateMedia({ media: 'screen' });
  await page.goto('./ugc/');
  for (const width of [390, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    await page.evaluate(() => document.fonts.ready);
    const heading = await page.locator('#ugc-photos-title').boundingBox();
    const first = await page.locator('.ugc-photo-frame').first().boundingBox();
    expect(heading!.y + heading!.height).toBeLessThanOrEqual(first!.y);
    expect(Math.abs(first!.width / first!.height - 0.8)).toBeLessThan(0.01);
  }
});
