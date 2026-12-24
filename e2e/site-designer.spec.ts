import { test, expect, type Page } from '@playwright/test';

/* /work-with-me/design/: the website assistant (packages/ui SiteDesigner).
 * The test build is static, so the assistant's own server is stood in for. */

const PAGE = './work-with-me/design/';
const API = '**/api/design-assistant';
const ask = (page: Page) => page.locator('.sd-ask');
const field = (page: Page) => page.locator('[data-sd-now] :is(input, textarea)').first();
const next = (page: Page) => page.getByRole('button', { name: 'Next', exact: true }).click();
const skip = (page: Page) => page.getByRole('button', { name: 'Skip this one' }).click();
const pick = (page: Page, name: string) => page.locator('.sd-option', { hasText: name }).first().click();

/** From "what should they do?" to the end. */
async function answerRest(page: Page) {
  await pick(page, 'Book a date');
  await pick(page, 'One strong page');
  await pick(page, 'Services');
  await pick(page, 'Photo gallery');
  await next(page);
  await pick(page, 'Warm and handmade');
  await pick(page, 'Forest and cream');
  await skip(page);
  await pick(page, 'Logo');
  await next(page);
  await pick(page, 'No rush');
  await skip(page);
}
async function answerAll(page: Page) {
  await field(page).fill('Golden Hour');
  await next(page);
  await field(page).fill('Mobile cocktail bar for weddings.');
  await next(page);
  await answerRest(page);
}

test('Work With Me leads to the assistant, and nothing points at a Google Form', async ({ page }) => {
  await page.goto('./work-with-me/');
  const start = page.locator('#start');
  await page.locator('.ww-door', { hasText: 'Websites' }).click();
  await expect(start.getByRole('link', { name: /Design your website/ })).toBeInViewport();
  await expect(page.locator('a[href*="docs.google.com/forms"]')).toHaveCount(0);
  await start.getByRole('link', { name: /Design your website/ }).click();
  await expect(page).toHaveURL(/\/work-with-me\/design\/$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Design your website' })).toBeVisible();
  await expect(page.locator('a[href*="docs.google.com/forms"]')).toHaveCount(0);
});

test('without AI: every question, a sketch that follows, a brief that can be changed and survives a reload', async ({ page }) => {
  await page.route(API, (route) => route.fulfill({ json: { ai: false } }));
  await page.goto(PAGE);
  await next(page);
  await expect(page.locator('[data-sd-status]')).toHaveText('Type an answer to go on.');
  await answerAll(page);

  await expect(ask(page)).toHaveText('Here is your brief.');
  const brief = page.locator('.sd-brief');
  await expect(brief).toContainText('WEBSITE BRIEF: Golden Hour');
  await expect(brief).toContainText('Mobile cocktail bar for weddings.');
  await expect(brief).toContainText('Services, Photo gallery');
  await expect(page.locator('[data-sk-headline]')).toHaveText('Golden Hour');
  await expect(page.locator('[data-sk-cta]')).toHaveText('Book a date');
  await expect(page.locator('[data-sk]')).toHaveCSS('background-color', 'rgb(22, 53, 42)');
  await expect(page.locator('[data-sk-body] [data-section]')).toHaveCount(2);

  await page.reload();
  await expect(brief).toContainText('WEBSITE BRIEF: Golden Hour');
  await page.getByRole('button', { name: 'Change: Business or project' }).click();
  await field(page).fill('Silver Hour');
  await next(page);
  await expect(brief).toContainText('WEBSITE BRIEF: Silver Hour');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);

  await page.getByRole('button', { name: 'Start over' }).click();
  await expect(ask(page)).toHaveText('What is your business or project called?');
});

test('with AI: it reacts, asks one follow-up, writes the brief and changes it on request', async ({ page }) => {
  await page.route(API, async (route) => {
    if (route.request().method() === 'GET') return route.fulfill({ json: { ai: true } });
    const body = route.request().postDataJSON();
    if (body.action === 'reply') {
      return route.fulfill({ json: { message: 'Weddings need trust fast.', followUp: body.questionId === 'what' ? 'Do you travel?' : null } });
    }
    if (body.action === 'brief') return route.fulfill({ json: { brief: `WEBSITE BRIEF: Golden Hour\n${body.followUps[0]?.answer}` } });
    return route.fulfill({ json: { message: 'Photos now come first.', brief: 'WEBSITE BRIEF: Golden Hour\nPhotos first.' } });
  });
  await page.goto(PAGE);
  await expect(page.locator('[data-sd-ai-note]')).toBeVisible();
  await field(page).fill('Golden Hour');
  await next(page);
  await field(page).fill('Mobile cocktail bar for weddings.');
  await next(page);
  await expect(ask(page)).toHaveText('Do you travel?');
  await field(page).fill('Anywhere in California.');
  await next(page);
  await expect(ask(page)).toHaveText('When someone lands on the site, what should they do?');
  await expect(page.locator('.sd-said')).toHaveText('Weddings need trust fast.');
  await answerRest(page);
  await expect(page.locator('.sd-brief')).toContainText('Anywhere in California.');
  await page.getByLabel('What should change?').fill('Photos first');
  await page.getByRole('button', { name: 'Change the brief' }).click();
  await expect(page.locator('.sd-brief')).toContainText('Photos first.');
  await expect(page.locator('[data-sd-status]')).toHaveText('Photos now come first.');
});

test('sending: the brief reaches the contact route, and a failure says so and keeps the brief', async ({ page }) => {
  await page.route(API, (route) => route.fulfill({ json: { ai: false } }));
  let ok = false;
  const sent: Record<string, string>[] = [];
  await page.route('**/api/contact', (route) => {
    sent.push(route.request().postDataJSON());
    return ok ? route.fulfill({ json: { success: true } }) : route.fulfill({ status: 503, json: { error: 'not_configured' } });
  });
  await page.goto(PAGE);
  await answerAll(page);
  await page.getByLabel('Your name').fill('Sam Rivera');
  await page.getByLabel('Your email').fill('sam@example.com');
  await page.getByRole('button', { name: 'Send it to Andrew' }).click();
  await expect(page.locator('[data-sd-status]')).toContainText('It did not send.');
  await expect(page.locator('.sd-brief')).toContainText('WEBSITE BRIEF');
  ok = true;
  await page.getByRole('button', { name: 'Send it to Andrew' }).click();
  await expect(ask(page)).toHaveText('Sent. Andrew has your brief.');
  expect(sent[1]).toMatchObject({ name: 'Sam Rivera', email: 'sam@example.com', subject: 'Website brief: Golden Hour' });
  expect(sent[1].message).toContain('Mobile cocktail bar for weddings.');
});
