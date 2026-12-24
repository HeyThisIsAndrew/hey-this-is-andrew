import AxeBuilder from '@axe-core/playwright';
import { test, expect } from '@playwright/test';
import { SITES, address, pagesOf } from './helpers/sites.mjs';
import { KNOWN_HOSTS, KNOWN_STORAGE, TRACKING, watchOutside } from './helpers/network';

/**
 * Every page of every site, as a first-time visitor who has answered nothing:
 * it tracks nothing, breaks nothing, offers "Cookie settings" and
 * "Accessibility" in the footer, and has no WCAG 2.2 A or AA errors.
 */
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
/** Sites with a light and a dark look are checked in both. */
const LOOKS: Record<string, ('light' | 'dark')[]> = { reelay: ['light', 'dark'], 'netta-henna-and-feathered-soul': ['light', 'dark'] };

for (const site of SITES) {
  for (const look of LOOKS[site.name] ?? ['dark']) {
    for (const path of pagesOf(site)) {
      test(`${site.name} /${path}${LOOKS[site.name] ? ` (${look})` : ''}`, async ({ page, context }) => {
        await page.emulateMedia({ colorScheme: look, reducedMotion: 'reduce' });
        if (site.name.startsWith('netta')) await page.addInitScript((theme) => localStorage.setItem('netta-theme', theme), look);
        const outside = await watchOutside(context);
        const errors: string[] = [];
        page.on('pageerror', (error) => errors.push(error.message));

        await page.goto(address(site.name, path));
        // Read the whole page, the way a person would.
        await page.evaluate(async () => {
          for (let y = 0; y < document.documentElement.scrollHeight; y += innerHeight * 0.8) {
            scrollTo(0, y);
            await new Promise((done) => setTimeout(done, 25));
          }
          scrollTo(0, 0);
        });
        await page.waitForTimeout(300);

        expect(errors).toEqual([]);
        const hosts = outside.map((request) => new URL(request.url()).hostname);
        expect(hosts.filter((host) => TRACKING.test(host))).toEqual([]);
        expect(outside.filter((r) => r.resourceType() !== 'image').map((r) => new URL(r.url()).hostname).filter((host) => !KNOWN_HOSTS.includes(host))).toEqual([]);
        expect(await context.cookies()).toEqual([]);
        const stored = await page.evaluate(() => [...Object.keys(localStorage), ...Object.keys(sessionStorage)]);
        expect(stored.filter((key) => !KNOWN_STORAGE.includes(key))).toEqual([]);

        await expect(page.locator('[data-consent]')).toHaveCount(1);
        await expect(page.locator('[data-consent]')).toBeHidden();
        if (await page.locator('footer').count()) {
          await expect(page.locator('footer [data-consent-open]').first()).toBeAttached();
          await expect(page.locator('footer a[href*="accessibility"]').first()).toBeAttached();
        }

        const { violations } = await new AxeBuilder({ page }).withTags(WCAG).analyze();
        expect(violations.flatMap((v) => v.nodes.map((node) => `${v.id}: ${node.target.join(' ')} ${node.failureSummary}`))).toEqual([]);
      });
    }
  }
}
