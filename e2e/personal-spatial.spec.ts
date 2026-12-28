import { test, expect } from '@playwright/test';
import { followHeaderLink } from './helpers/header';

const PRIMARY_ROUTES = [
  './',
  './brands/',
  './ugc/',
  './writing/',
  './gear/',
  './about/',
  './resume/',
  './work-with-me/',
] as const;

test.describe('Personal spatial material & accessibility contracts', () => {
  test('all eight primary routes render edge-to-edge opaque masthead, flush scroll progress, grounded footer, hard edges (0px radii), and zero console/page errors', async ({ page }) => {
    test.setTimeout(90_000);
    for (const vp of [
      { width: 1440, height: 900 },
      { width: 390, height: 844 },
    ]) {
      await page.setViewportSize(vp);
      for (const route of PRIMARY_ROUTES) {
        const errors: string[] = [];
        const onPageError = (err: Error) => errors.push(err.message);
        page.on('pageerror', onPageError);

        await page.goto(route);
        await page.evaluate(() => document.fonts.ready);

        const metrics = await page.evaluate(() => {
          const body = document.body;
          const nav = document.querySelector<HTMLElement>('.site-nav.masthead');
          const navRect = nav ? nav.getBoundingClientRect() : null;
          const navStyle = nav ? getComputedStyle(nav) : null;
          const navAfter = nav ? getComputedStyle(nav, '::after') : null;
          const footer = document.querySelector<HTMLElement>('.site-footer');
          const footerRect = footer ? footer.getBoundingClientRect() : null;
          const footerStyle = footer ? getComputedStyle(footer) : null;
          const pfPanel = document.querySelector<HTMLElement>('.pf-panel');
          const pfPanelStyle = pfPanel ? getComputedStyle(pfPanel) : null;
          const surface = document.querySelector<HTMLElement>('[data-ht-surface="panel"], [data-ht-surface="float"]') ?? document.querySelector<HTMLElement>('[data-ht-surface]');
          const surfaceStyle = surface ? getComputedStyle(surface) : null;
          const checked = Array.from(
            document.querySelectorAll<HTMLElement>(
              '[data-ht-surface], .btn, .hh-btn, .brand-tile, .brand-tag, .brand-tile-social, .brand-tile-dock, .ww-door, .ww-door-go, .gear-hero-caption, .bip-archive-link, .pf-panel, [data-footer-follow] a, .back-to-top',
            ),
          );
          const maxRadius = checked.reduce((max, el) => {
            const s = getComputedStyle(el);
            return Math.max(
              max,
              parseFloat(s.borderTopLeftRadius) || 0,
              parseFloat(s.borderTopRightRadius) || 0,
              parseFloat(s.borderBottomRightRadius) || 0,
              parseFloat(s.borderBottomLeftRadius) || 0,
            );
          }, 0);
          return {
            clientWidth: document.documentElement.clientWidth,
            scrollbarGutter: getComputedStyle(document.documentElement).scrollbarGutter,
            hasHtia: body.hasAttribute('data-htia'),
            navTop: navRect ? navRect.top : null,
            navLeft: navRect ? navRect.left : null,
            navWidth: navRect ? navRect.width : null,
            navBg: navStyle ? navStyle.backgroundColor : '',
            navAfterHeight: navAfter ? navAfter.height : '',
            navAfterBottom: navAfter ? navAfter.bottom : '',
            footerLeft: footerRect ? footerRect.left : null,
            footerRight: footerRect ? footerRect.right : null,
            footerBg: footerStyle ? footerStyle.backgroundColor : '',
            pfPanelHasSurface: pfPanel ? pfPanel.hasAttribute('data-ht-surface') : false,
            pfPanelShadow: pfPanelStyle ? pfPanelStyle.boxShadow : 'none',
            surfaceRadius: surfaceStyle ? parseFloat(surfaceStyle.borderTopLeftRadius) : 0,
            surfaceShadow: surfaceStyle ? surfaceStyle.boxShadow : 'none',
            maxRadius,
          };
        });

        const label = `${route} @ ${vp.width}x${vp.height}`;
        expect(metrics.hasHtia, `${label}: body[data-htia]`).toBe(true);
        expect(metrics.scrollbarGutter, `${label}: no reserved empty scrollbar gutter`).toBe('auto');
        expect(Math.abs(metrics.navTop ?? 999), `${label}: masthead top === 0`).toBeLessThanOrEqual(1);
        expect(Math.abs(metrics.navLeft ?? 999), `${label}: masthead left === 0`).toBeLessThanOrEqual(1);
        expect(Math.abs((metrics.navWidth ?? 0) - metrics.clientWidth), `${label}: masthead full width`).toBeLessThanOrEqual(1);
        expect(metrics.navBg, `${label}: masthead opaque #0d0d0d`).toBe('rgb(13, 13, 13)');
        expect(metrics.navAfterHeight, `${label}: progress bar height 2px`).toBe('2px');
        expect(metrics.navAfterBottom, `${label}: progress bar flush bottom 0px`).toBe('0px');

        expect(Math.abs(metrics.footerLeft ?? 999), `${label}: footer left === 0`).toBeLessThanOrEqual(1);
        expect(Math.abs((metrics.footerRight ?? 0) - metrics.clientWidth), `${label}: footer right === clientWidth`).toBeLessThanOrEqual(1);
        expect(metrics.footerBg, `${label}: footer opaque #0c0c0c`).toBe('rgb(12, 12, 12)');
        expect(metrics.pfPanelHasSurface, `${label}: .pf-panel has no data-ht-surface`).toBe(false);
        expect(metrics.pfPanelShadow, `${label}: .pf-panel box-shadow none`).toBe('none');

        expect(metrics.surfaceRadius, `${label}: spatial surface hard edge`).toBe(0);
        expect(metrics.surfaceShadow, `${label}: spatial surface shadow`).not.toBe('none');
        expect(metrics.maxRadius, `${label}: all interactive/surface elements hard edge`).toBe(0);

        if (route !== './brands/') {
          const canScroll = await page.evaluate(
            () => document.documentElement.scrollHeight > window.innerHeight + 100,
          );
          if (canScroll) {
            await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight / 2));
            await expect.poll(async () =>
              page.evaluate(() => {
                const nav = document.querySelector<HTMLElement>('.site-nav.masthead');
                return nav ? parseFloat(getComputedStyle(nav).getPropertyValue('--scroll-progress') || '0') : 0;
              }),
            ).toBeGreaterThan(0.1);
            const afterScroll = await page.evaluate(() => {
              const nav = document.querySelector<HTMLElement>('.site-nav.masthead');
              const navAfter = nav ? getComputedStyle(nav, '::after') : null;
              return {
                height: navAfter?.height ?? '',
                bottom: navAfter?.bottom ?? '',
                navTop: nav?.getBoundingClientRect().top ?? 999,
              };
            });
            expect(afterScroll.height, `${label}: progress height while scrolled`).toBe('2px');
            expect(afterScroll.bottom, `${label}: progress bottom flush while scrolled`).toBe('0px');
            expect(Math.abs(afterScroll.navTop), `${label}: masthead pinned top while scrolled`).toBeLessThanOrEqual(1);
          }
        }

        expect(errors, `${label}: no page errors`).toEqual([]);
        page.off('pageerror', onPageError);
      }
    }
  });

  test('masthead progress stays flush after Astro client navigation and Back', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('./');
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight / 2));
    await expect.poll(() =>
      page.evaluate(() =>
        parseFloat(getComputedStyle(document.querySelector('.site-nav.masthead')!).getPropertyValue('--scroll-progress') || '0'),
      ),
    ).toBeGreaterThan(0.1);

    await page.evaluate(() => window.scrollTo(0, 0));
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
    await followHeaderLink(page, 'Gear');
    await expect(page).toHaveURL(/\/gear\/$/);
    await page.waitForFunction(() => document.querySelector('main')?.getAttribute('data-chrome-wired') === '1');
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight / 2));
    await expect.poll(() =>
      page.evaluate(() =>
        parseFloat(getComputedStyle(document.querySelector('.site-nav.masthead')!).getPropertyValue('--scroll-progress') || '0'),
      ),
    ).toBeGreaterThan(0.1);
    const gearBar = await page.evaluate(() => {
      const s = getComputedStyle(document.querySelector('.site-nav.masthead')!, '::after');
      return { height: s.height, bottom: s.bottom };
    });
    expect(gearBar).toEqual({ height: '2px', bottom: '0px' });

    await page.goBack();
    await expect(page).toHaveURL(/\/hey-this-is-andrew\/$/);
    await page.waitForFunction(() => document.querySelector('main')?.getAttribute('data-chrome-wired') === '1');
    const backBar = await page.evaluate(() => {
      const s = getComputedStyle(document.querySelector('.site-nav.masthead')!, '::after');
      return { height: s.height, bottom: s.bottom };
    });
    expect(backBar).toEqual({ height: '2px', bottom: '0px' });
  });

  test('Level 3 floating glass renders backdrop blur on .hh-proof-rail', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('./');
    const blurValue = await page.locator('.hh-proof-rail').evaluate((el) => {
      const s = getComputedStyle(el);
      return s.backdropFilter || (s as CSSStyleDeclaration & { webkitBackdropFilter?: string }).webkitBackdropFilter || '';
    });
    expect(blurValue).toContain('blur(');
  });

  test('zero horizontal overflow across all primary routes at 320, 390, 844, 1024 and 1440px', async ({ page }) => {
    test.setTimeout(90_000);
    for (const width of [320, 390, 844, 1024, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      for (const route of PRIMARY_ROUTES) {
        await page.goto(route);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(overflow, `${route} at ${width}px`).toBeLessThanOrEqual(0);
      }
    }
  });

  test('keyboard focus indicator is visible and reduced motion disables lift translation', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('./work-with-me/');
    const door = page.locator('.ww-door').first();
    await door.focus();
    const outlineWidth = await door.evaluate((el) => parseFloat(getComputedStyle(el).outlineWidth));
    expect(outlineWidth).toBeGreaterThanOrEqual(2);
    await door.hover();
    const transform = await door.evaluate((el) => getComputedStyle(el).transform);
    expect(transform).toBe('none');
  });

  test('reduced transparency uses solid fallback with no backdrop blur', async ({ page, context }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const cdp = await context.newCDPSession(page);
    await cdp.send('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-reduced-transparency', value: 'reduce' }],
    });
    await page.goto('./');
    const styles = await page.evaluate(() => {
      const rail = getComputedStyle(document.querySelector('.hh-proof-rail')!);
      const nav = getComputedStyle(document.querySelector('.site-nav.masthead')!);
      return {
        matches: window.matchMedia('(prefers-reduced-transparency: reduce)').matches,
        railBg: rail.backgroundColor,
        railBlur: rail.backdropFilter || '',
        navBg: nav.backgroundColor,
        navBlur: nav.backdropFilter || '',
      };
    });
    expect(styles.matches, 'CDP emulated prefers-reduced-transparency: reduce').toBe(true);
    expect(styles.railBlur).not.toContain('blur(');
    expect(styles.navBlur).not.toContain('blur(');
    expect(styles.railBg).not.toMatch(/rgba\([^)]*,\s*0?\.\d+\)/);
    expect(styles.navBg).toBe('rgb(13, 13, 13)');
  });

  test('forced colors preserves legible borders and focus rings', async ({ page }) => {
    await page.emulateMedia({ forcedColors: 'active' });
    await page.goto('./');
    const surface = page.locator('[data-ht-surface]').first();
    await expect(surface).toBeVisible();
    const borderWidth = await surface.evaluate((el) => parseFloat(getComputedStyle(el).borderTopWidth));
    expect(borderWidth).toBeGreaterThanOrEqual(1);
  });

  test('Photography Elevator keeps full-color elevated photos, non-blocking pseudo-elements, and working pause/resume toggle', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('./');
    const stageWrap = page.locator('.photo-section .photo-stage-wrap');
    await stageWrap.scrollIntoViewIfNeeded();
    await expect(page.locator('.photo-wall')).toHaveAttribute('data-elevator-wired', '1');

    const audit = await page.evaluate(() => {
      const item = document.querySelector<HTMLElement>('.photo-item');
      const img = item?.querySelector<HTMLImageElement>('img');
      const stage = document.querySelector<HTMLElement>('.photo-stage-wrap');
      const stageBefore = stage ? getComputedStyle(stage, '::before') : null;
      const stageAfter = stage ? getComputedStyle(stage, '::after') : null;
      const itemAfter = item ? getComputedStyle(item, '::after') : null;
      const itemStyle = item ? getComputedStyle(item) : null;
      const imgStyle = img ? getComputedStyle(img) : null;
      const r = item?.getBoundingClientRect();
      const hit = r ? document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) : null;
      return {
        stageBeforePointer: stageBefore?.pointerEvents ?? '',
        stageAfterPointer: stageAfter?.pointerEvents ?? '',
        itemAfterPointer: itemAfter?.pointerEvents ?? '',
        itemFilter: itemStyle?.filter ?? 'none',
        imgFilter: imgStyle?.filter ?? 'none',
        itemShadow: itemStyle?.boxShadow ?? 'none',
        hitIsInsideItem: Boolean(hit && item && item.contains(hit)),
      };
    });
    expect(audit.stageBeforePointer).toBe('none');
    expect(audit.stageAfterPointer).toBe('none');
    expect(audit.itemAfterPointer).toBe('none');
    expect(audit.itemFilter === 'none' || audit.itemFilter.includes('grayscale(0)')).toBe(true);
    expect(audit.imgFilter.includes('grayscale(0)') || !audit.imgFilter.includes('grayscale(')).toBe(true);
    expect(audit.itemShadow).not.toBe('none');

    // Open fullscreen to expose the pause/resume toggle and verify it toggles cleanly
    await stageWrap.click({ position: { x: 40, y: 40 } });
    await expect(page.locator('.photo-section')).toHaveClass(/is-fullscreen/);
    const toggle = page.locator('[data-photo-reels-toggle]');
    await expect(toggle).toBeVisible();
    const beforeLabel = await toggle.getAttribute('aria-label');
    await toggle.click();
    await expect.poll(() => toggle.getAttribute('aria-label')).not.toBe(beforeLabel);
    await toggle.click();
    await expect.poll(() => toggle.getAttribute('aria-label')).toBe(beforeLabel);
    // In wall mode, .photo-credit stays hidden
    await expect(page.locator('.photo-hud .photo-credit')).toBeHidden();
    // Clicking a photo zooms in and shows dimensional location metadata in .photo-hud
    const visibleTile = await page.evaluate(() => {
      const items = [...document.querySelectorAll<HTMLElement>('#photography .photo-item')];
      for (const el of items) {
        const r = el.getBoundingClientRect();
        if (r.width < 40 || r.height < 40) continue;
        const cx = r.left + r.width / 2;
        const cy = r.top + r.height / 2;
        if (cy > 140 && cy < window.innerHeight - 140 && cx > 80 && cx < window.innerWidth - 80) {
          const hit = document.elementFromPoint(cx, cy);
          if (hit && el.contains(hit)) return { x: cx, y: cy };
        }
      }
      return null;
    });
    expect(visibleTile).toBeTruthy();
    await page.mouse.click(visibleTile!.x, visibleTile!.y);
    await expect(page.locator('.photo-section')).toHaveClass(/is-zoomed/);
    await expect(page.locator('.photo-hud .photo-credit')).toBeVisible();
    await expect(page.locator('.photo-hud .photo-credit strong')).not.toBeEmpty();
    await page.keyboard.press('Escape');
    await expect(page.locator('.photo-section')).not.toHaveClass(/is-zoomed/);
    await expect(page.locator('.photo-hud .photo-credit')).toBeHidden();
    await page.keyboard.press('Escape');
    await expect(page.locator('.photo-section')).not.toHaveClass(/is-fullscreen/);
  });

  test('/brands/ mobile carousel swipes smoothly starting over stretched CTAs without accidental navigation', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('./brands/');
    await page.evaluate(() => document.fonts.ready);

    const card0 = page.locator('[data-brand-id="be"]');
    const card1 = page.locator('[data-brand-id="ccc"]');
    const card2 = page.locator('[data-brand-id="sip-the-magic"]');
    const ind0 = page.locator('.brand-deck-indicator[data-brand-index="0"]');
    const ind1 = page.locator('.brand-deck-indicator[data-brand-index="1"]');
    const ind2 = page.locator('.brand-deck-indicator[data-brand-index="2"]');

    await expect(card0).toHaveAttribute('data-depth', '0');
    await expect(ind0).toHaveAttribute('aria-current', 'true');

    const dragCard = async (locator: typeof card0, dx: number) => {
      const box = await locator.boundingBox();
      expect(box).toBeTruthy();
      const startX = box!.x + box!.width * 0.5;
      const startY = box!.y + box!.height * 0.5;
      await page.mouse.move(startX, startY);
      await page.mouse.down();
      await page.mouse.move(startX + dx * 0.35, startY + 2, { steps: 3 });
      await page.mouse.move(startX + dx, startY + 3, { steps: 6 });
      await page.mouse.up();
    };

    // Drag left starting right on card 0's full-card stretched CTA
    await dragCard(card0, -140);
    await expect(page).toHaveURL(/\/brands\/$/);
    await expect(card1).toHaveAttribute('data-depth', '0');
    await expect(ind1).toHaveAttribute('aria-current', 'true');

    // Drag left again from center of card 1 to reach Sip the Magic
    await dragCard(card1, -140);
    await expect(page).toHaveURL(/\/brands\/$/);
    await expect(card2).toHaveAttribute('data-depth', '0');
    await expect(ind2).toHaveAttribute('aria-current', 'true');

    // Drag right from center of card 2 to return to CCC
    await dragCard(card2, 140);
    await expect(page).toHaveURL(/\/brands\/$/);
    await expect(card1).toHaveAttribute('data-depth', '0');
    await expect(ind1).toHaveAttribute('aria-current', 'true');

    // Wait for armSuppressClick() and card1's 0.42s transform transition to settle
    await page.waitForTimeout(450);

    // Tap right-hand peeking area to advance to Sip the Magic
    const card1Box = await card1.boundingBox();
    expect(card1Box).toBeTruthy();
    await page.mouse.click(card1Box!.x + card1Box!.width + 12, card1Box!.y + card1Box!.height * 0.5);
    await expect(card2).toHaveAttribute('data-depth', '0');
    await expect(ind2).toHaveAttribute('aria-current', 'true');

    // Verify clean tap (no drag) on Sip the Magic CTA still navigates
    await card2.locator('.brand-tile-cta').click();
    await expect(page).toHaveURL(/\/brands\/sip-the-magic\/$/);
  });

  test('regular pages use dark 3D studio void while brand pages run multi-scene scroll crossfades', async ({ page }) => {
    const voidRoutes = [
      './',
      './brands/',
      './writing/',
      './gear/',
      './about/',
      './work-with-me/',
    ];
    for (const route of voidRoutes) {
      await page.goto(route);
      await expect(page.locator('[data-brand-scene]'), `${route}: no background BrandScene photo`).toHaveCount(0);
    }

    const brandRoutes = [
      './ccc/',
      './brands/be-unconventional-hq/',
      './brands/sip-the-magic/',
    ];
    for (const route of brandRoutes) {
      await page.goto(route);
      const scene = page.locator('[data-brand-scene]');
      await expect(scene, `${route}: has BrandScene`).toHaveCount(1);
      const backdrop = scene.locator('.brand-scene-backdrop');
      await expect(backdrop, `${route}: backdrop aria-hidden`).toHaveAttribute('aria-hidden', 'true');
      const layers = backdrop.locator('.brand-scene-layer');
      expect(await layers.count(), `${route}: has multiple crossfade layers`).toBeGreaterThanOrEqual(2);
      if (route === './brands/be-unconventional-hq/') {
        await expect(backdrop.locator('.brand-scene-layer[data-scene-id="hero"]')).toHaveClass(/is-void/);
        await expect(backdrop.locator('.brand-scene-layer[data-scene-id="hero"] img')).toHaveCount(0);
      } else {
        const imgs = backdrop.locator('img');
        const imgCount = await imgs.count();
        expect(imgCount, `${route}: has at least one scene image`).toBeGreaterThanOrEqual(1);
        for (let i = 0; i < imgCount; i++) {
          await expect.poll(
            () => imgs.nth(i).evaluate((el) => {
              const im = el as HTMLImageElement;
              return im.complete && im.naturalWidth > 0;
            }),
            { message: `${route}: scene image ${i} loads` },
          ).toBe(true);
        }
      }
    }

    // Verify /ccc/ crossfades scene layers on scroll from #hero to #video
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('./ccc/');
    const cccScene = page.locator('[data-brand-scene="ccc"]');
    await expect(cccScene).toHaveAttribute('data-active-scene', 'hero');
    await page.locator('#video').scrollIntoViewIfNeeded();
    await page.evaluate(() => window.scrollBy(0, 120));
    await expect.poll(() => cccScene.getAttribute('data-active-scene')).toBe('video');
  });
});
