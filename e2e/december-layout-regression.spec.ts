import { test, expect } from '@playwright/test';

test('homepage progress and gear panels use the same edges as their headings and work grid', async ({ page }) => {
  for (const width of [390, 1440, 3840]) {
    await page.setViewportSize({width, height: width === 3840 ? 2160 : 900});
    await page.goto('./');
    const bounds = await page.evaluate(() => {
      const rect = (sel: string) => {
        const r = document.querySelector(sel)!.getBoundingClientRect();
        return [r.left, r.right];
      };
      return [rect('.hh-proof'), rect('.hcw'), rect('.hg-head'), rect('.hg-strip')];
    });
    for (const [a,b] of [[0,1],[2,3]]) {
      expect(Math.abs(bounds[a][0]-bounds[b][0])).toBeLessThan(2);
      expect(Math.abs(bounds[a][1]-bounds[b][1])).toBeLessThan(2);
    }
    expect(await page.locator('.hh-who').evaluate(e => getComputedStyle(e,'::before').content)).toBe('none');
  }
});

test('HQ article/video chapter backdrops follow paired cards on downward and upward scroll', async ({ page }) => {
  // Present deterministic images so an external CDN timeout cannot mask wrong wiring.
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=', 'base64');
  await page.route('https://beunconventionalhq.com/api/latest-posts.json', route => route.abort());
  await page.route('https://**/*', async route => {
    if (route.request().resourceType() === 'image') return route.fulfill({contentType:'image/png',body:png});
    return route.continue();
  });
  await page.goto('./brands/be-unconventional-hq/');
  const root = page.locator('[data-brand-scene="be"]');
  const pairs = [['article','mission','#hq-why-top'],['video','coverage','#hq-why-bottom'],['article','mission','#hq-why-top']];
  for (const [kind, scene, selector] of pairs) {
    const card = page.locator(`[data-hq-latest="${kind}"] .hq-photo`);
    const source = await card.getAttribute('src');
    // A genuinely missing feed item is a deliberate void, not another kind's image.
    const row = page.locator(selector);
    await row.evaluate(el => window.scrollTo({top:scrollY + el.getBoundingClientRect().top - innerHeight * .20,behavior:'instant'}));
    await expect(root).toHaveAttribute('data-active-scene',scene);
    const layer = root.locator(`[data-scene-id="${scene}"]`);
    if (source) await expect(layer.locator('img')).toHaveAttribute('src',source);
    else await expect(layer).toHaveClass(/is-void/);
  }
  expect(await page.locator('.hq-founder-img').evaluate(e=>e.getBoundingClientRect().width)).toBeGreaterThan(90);
});

test('original McLaren artwork and current captions cover, plus booking link', async ({ page }) => {
  await page.goto('./writing/');
  const vibe = page.locator('a[href*="is-vibe-coding-cheating"] img').first();
  const image = await vibe.getAttribute('src');
  expect(image).toContain('/article-images/');
  await expect(vibe).toHaveAttribute('width','2048');
  await expect(vibe).toHaveAttribute('height','2048');
  await vibe.scrollIntoViewIfNeeded();
  await expect.poll(() => vibe.evaluate((e:HTMLImageElement)=>e.complete && e.naturalWidth > 0)).toBeTruthy();
  await page.goto('./ugc/');
  await expect(page.getByRole('link',{name:/Book on Collabstr/})).toHaveAttribute('href','https://collabstr.com/thisisandrew');
});

test('hospitality package layout uses balanced columns, with no compressed card column', async ({ page }) => {
  for (const width of [1440,3840]) {
    await page.setViewportSize({width,height:width===3840?2160:900});
    await page.goto('./ccc/#pricing');
    const media = await page.locator('.ccc-pricing-media').boundingBox();
    const cards = await page.locator('.ccc-pricing-cards').boundingBox();
    expect(media!.width / cards!.width).toBeGreaterThan(.85);
    expect(media!.width / cards!.width).toBeLessThan(1.15);
    expect(cards!.width).toBeGreaterThan(width===3840 ? 800 : 400);
  }
});

test('HQ live revalidation updates the exact same article and video backdrop, including new srcset', async ({page}) => {
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=', 'base64');
  const posts = ['video','article'].map(kind => ({
    id: 'test-'+kind,
    kind,
    title: 'Updated '+kind,
    url: 'https://beunconventionalhq.com/test-'+kind,
    publishedAt:new Date(Date.now()-1000).toISOString(),
    image:{src:'https://example.com/'+kind+'.png',candidates:[]},
  }));
  await page.route('https://example.com/**', route => route.fulfill({contentType:'image/png',body:png}));
  await page.route('https://beunconventionalhq.com/api/latest-posts.json', route => route.fulfill({
    contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},
    body:JSON.stringify({version:1,items:posts}),
  }));
  await page.goto('./brands/be-unconventional-hq/');
  for (const [kind,scene] of [['article','mission'],['video','coverage']]) {
    const card = page.locator(`[data-hq-latest="${kind}"] .hq-photo`);
    await expect(card).toHaveAttribute('src',`https://example.com/${kind}.png`,{timeout:12000});
    await expect(card).toHaveAttribute('srcset','');
    const source = await page.locator(`[data-scene-id="${scene}"]`).evaluate(el =>
      (el.querySelector('img') || el.querySelector('template')?.content.querySelector('img'))?.getAttribute('src')
    );
    expect(source).toBe(`https://example.com/${kind}.png`);
  }
});

test('personal layout keeps the same edges and proportions on phones and 4K', async ({page}) => {
  for (const width of [390, 1440, 3840]) {
    await page.setViewportSize({width, height:width === 3840 ? 2160 : 900});
    await page.goto('./');
    const footer = await page.locator('.pf-panel').boundingBox();
    expect(footer!.width).toBeGreaterThanOrEqual(width - 144);
    const tile = await page.locator('.hu-shot').first().boundingBox();
    expect(tile!.height).toBeGreaterThan(tile!.width);
    const newest = await page.locator('#current-work [data-video-url]').first().getAttribute('data-video-url');
    expect(newest).toBeTruthy();
    expect(await page.locator('#latest-videos [data-video-url]').evaluateAll(els => els.map(el => el.getAttribute('data-video-url')))).not.toContain(newest);
    await page.locator('.mh-toggle').click();
    await page.locator('.mh-fold-btn').first().click();
    for (const selector of ['.mh-fold-btn', '.mh-quiet-link']) {
      const labels = page.locator(selector);
      await expect(labels.first()).toBeAttached();
      expect(await labels.evaluateAll(els => els.every(el => getComputedStyle(el).textTransform === 'uppercase'))).toBe(true);
    }
    await page.goto('./ugc/');
    const actions = await page.locator('.ugc-head-actions a').evaluateAll(els => els.map(e => [e.clientWidth, e.clientHeight]));
    expect(actions).toHaveLength(3);
    expect(actions).toEqual([actions[0], actions[0], actions[0]]);
    await page.goto('./about/');
    const box = (selector: string) => page.locator(selector).first().boundingBox();
    const story = await box('.ab-story');
    for (const selector of ['.contact-copy', '.press-contact-actions', '.ab-quote']) {
      const target = await box(selector);
      expect(Math.abs(target!.x - story!.x)).toBeLessThan(2);
      expect(Math.abs(target!.width - story!.width)).toBeLessThan(2);
    }
    if (width >= 768) expect(Math.abs((await box('.ab-photo'))!.height - (await box('.ab-copy'))!.height)).toBeLessThan(2);
    await expect(page.locator('.ab-quote blockquote')).toHaveCSS('text-align', 'center');
    await page.goto('./ccc/');
    expect(Math.abs((await box('#how > .container'))!.width - (await box('#pricing > .container'))!.width)).toBeLessThan(2);
    await expect(page.locator('.ccc-pricing-media img')).toHaveCSS('object-fit', 'contain');
    await page.goto('./work-with-me/');
    const logo = page.locator('[data-lane="03"] .ww-door-img');
    await expect(logo).toHaveCSS('object-fit', 'contain');
    await expect(logo).toHaveAttribute('src', /hq-dispatch.*\.svg/);
  }
});
