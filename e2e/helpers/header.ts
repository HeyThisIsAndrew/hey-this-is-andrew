import { expect, type Page } from '@playwright/test';

/* The Masthead (@andrew/ui): Menu, logo and one action, with the section
   links in a second row that is there at the top of a desktop page only. */

export const menuToggle = (page: Page) => page.locator('.site-nav [data-mh-toggle]');
export const menuPanel = (page: Page) => page.locator('#site-menu');

export async function openMenu(page: Page) {
  await menuToggle(page).click();
  await expect(menuToggle(page)).toHaveAttribute('aria-expanded', 'true');
  await expect(menuPanel(page)).toBeVisible();
}

/** Open one of the Menu's folded lists: On this page, The brands, More. */
export async function openFold(page: Page, name: string) {
  const button = menuPanel(page).getByRole('button', { name, exact: true });
  await button.click();
  await expect(button).toHaveAttribute('aria-expanded', 'true');
}

/** Follow a section link as a visitor would: on the bar while it is showing,
    in the Menu otherwise (a phone, a scrolled page, or Home). */
export async function followHeaderLink(page: Page, name: string) {
  const onBar = await page.evaluate(() => {
    const row = document.querySelector<HTMLElement>('.desktop-nav');
    return Boolean(row && row.getClientRects().length) && window.scrollY === 0;
  });
  if (onBar && name !== 'Home') {
    await page.locator('.desktop-nav').getByRole('link', { name, exact: true }).click();
    return;
  }
  await openMenu(page);
  await menuPanel(page).locator('.mh-menu-link').filter({ hasText: new RegExp(`^\\s*${name}\\s*$`) }).click();
}
