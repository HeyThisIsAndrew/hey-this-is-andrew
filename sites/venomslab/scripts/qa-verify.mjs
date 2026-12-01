#!/usr/bin/env node
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../../package.json'));
const { chromium } = require('@playwright/test');

const SITE_DIR = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const DIST_DIR = path.join(SITE_DIR, 'dist');
const SHOT_DIR = '/Users/thisisandrew/.gemini/antigravity/brain/df34d290-68a2-4eb2-943b-1615a7eae896/screenshots';
const PORT = 4399;
const BASE_URL = `http://127.0.0.1:${PORT}`;

fs.mkdirSync(SHOT_DIR, { recursive: true });

const ROUTES = [
  '/',
  '/experiments/',
  '/experiments/exp-001/',
  '/venom-theory/',
  '/venom-theory/theory-001/',
  '/research-log/',
  '/specimens/',
  '/specimens/spec-001/',
  '/observations/',
  '/styleguide/',
];

const FORBIDDEN_PATTERNS = [
  /more than art, this is observation/i,
  /where theories are tested/i,
  /the anatomy of a dream/i,
  /\$\s*3\b/,
  /herbert/i,
  /skittles/i,
  /spider-man/i,
  /peter parker/i,
  /eddie brock/i,
  /marvel/i,
];

const FORBIDDEN_NAV_LABELS = ['Shop', 'Gallery', 'About Me', "Here's my gallery"];

async function waitForServer(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`Preview server did not start within ${timeoutMs}ms`);
}

// 1. Static HTML audit across all built pages
function auditDistHtml() {
  const htmlFiles = [];
  function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith('.html')) htmlFiles.push(full);
    }
  }
  walk(DIST_DIR);

  const failures = [];
  for (const file of htmlFiles) {
    const html = fs.readFileSync(file, 'utf8');
    const rel = path.relative(DIST_DIR, file);
    for (const pat of FORBIDDEN_PATTERNS) {
      if (pat.test(html)) failures.push(`Forbidden pattern ${pat} found in ${rel}`);
    }
    // Check nav and headings do not contain rejected labels
    const stripped = html.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '');
    for (const label of FORBIDDEN_NAV_LABELS) {
      const re = new RegExp(`>${label}<`, 'i');
      if (re.test(stripped)) failures.push(`Forbidden label "${label}" found in ${rel}`);
    }
  }
  return { count: htmlFiles.length, failures };
}

const results = {
  htmlAudit: auditDistHtml(),
  routes: {},
  interactions: {},
  transferBytesMobileHome: 0,
  transferBreakdown: {},
  reducedMotion: {},
  doorIntro: {},
  accessibility: {},
};

// Launch astro preview
const server = spawn(
  'pnpm',
  ['--filter', 'venomslab', 'exec', 'astro', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--ignore-lock'],
  { cwd: path.resolve(SITE_DIR, '../..'), stdio: 'pipe' }
);

let browser;
try {
  await waitForServer(`${BASE_URL}/`);
  browser = await chromium.launch({ headless: true });

  // 2. Measure mobile homepage transfer size cleanly (fresh context, cache disabled)
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
    const page = await ctx.newPage();
    let totalBytes = 0;
    const byType = {};
    page.on('response', async (res) => {
      try {
        const headers = res.headers();
        const len = Number(headers['content-length'] || 0);
        const bodyLen = len || (await res.body().catch(() => Buffer.alloc(0))).length;
        const type = res.request().resourceType();
        totalBytes += bodyLen;
        byType[type] = (byType[type] || 0) + bodyLen;
      } catch {}
    });
    await page.goto(`${BASE_URL}/`, { waitUntil: 'networkidle' });
    results.transferBytesMobileHome = totalBytes;
    results.transferBreakdown = byType;
    await ctx.close();
  }

  // 3. Test LabDoorIntro sequence, screenshot mid-boot, <1s skip, sessionStorage persistence
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
    const page = await ctx.newPage();
    await page.goto(`${BASE_URL}/`, { waitUntil: 'domcontentloaded' });
    const doorVisibleInitial = await page.locator('#venom-door-intro').evaluate((el) => !el.hidden);
    const startSkip = Date.now();
    await page.locator('#venom-door-intro').evaluate((el) => el.click());
    await page.waitForFunction(() => {
      const el = document.getElementById('venom-door-intro');
      return !el || el.hidden;
    }, null, { timeout: 1200 });
    const skipDurationMs = Date.now() - startSkip;
    const seenFlag = await page.evaluate(() => sessionStorage.getItem('venomslab_intro_seen'));
    await page.reload({ waitUntil: 'networkidle' });
    const doorHiddenOnReload = await page.locator('#venom-door-intro').evaluate((el) => el.hidden);
    results.doorIntro = { doorVisibleInitial, skipDurationMs, seenFlag, doorHiddenOnReload };
    await ctx.close();
  }

  // 4. Test reduced motion fallback
  {
    const ctx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      reducedMotion: 'reduce',
    });
    const page = await ctx.newPage();
    await page.goto(`${BASE_URL}/`, { waitUntil: 'networkidle' });
    const doorHiddenReduced = await page.locator('#venom-door-intro').evaluate((el) => el.hidden);
    const canvasHidden = await page.locator('.v-liquid-canvas').evaluate((el) => getComputedStyle(el).display === 'none');
    results.reducedMotion = { doorHiddenReduced, canvasHidden };
    await ctx.close();
  }

  // 5. Route checks across 390px, 430px, 768px, 1440px
  const viewports = [
    { name: 'mobile-390', width: 390, height: 844, hasTouch: true },
    { name: 'mobile-430', width: 430, height: 932, hasTouch: true },
    { name: 'tablet-768', width: 768, height: 1024, hasTouch: true },
    { name: 'desktop-1440', width: 1440, height: 900, hasTouch: false },
  ];

  for (const vp of viewports) {
    const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, hasTouch: vp.hasTouch });
    const page = await ctx.newPage();
    await page.addInitScript(() => sessionStorage.setItem('venomslab_intro_seen', '1'));

    const errors = [];
    const failedReqs = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', (err) => errors.push(String(err)));
    page.on('requestfailed', (req) => failedReqs.push(`${req.url()} (${req.failure()?.errorText})`));

    for (const route of ROUTES) {
      const resp = await page.goto(`${BASE_URL}${route}`, { waitUntil: 'networkidle' });
      const status = resp?.status() ?? 0;

      // Scroll down incrementally (instant, bypassing smooth scroll) so lazy-loaded below-fold images enter viewport and decode
      await page.evaluate(async () => {
        const step = Math.max(350, Math.floor(window.innerHeight * 0.7));
        for (let y = 0; y <= document.body.scrollHeight + step; y += step) {
          window.scrollTo({ top: y, behavior: 'instant' });
          await new Promise((r) => setTimeout(r, 90));
        }
        window.scrollTo({ top: 0, behavior: 'instant' });
      });
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(200);

      const metrics = await page.evaluate(() => {
        const overflow = document.documentElement.scrollWidth > window.innerWidth;
        const imgs = Array.from(document.querySelectorAll('img')).filter(
          (i) => !i.closest('dialog:not([open])')
        );
        const brokenImgs = imgs.filter((i) => !i.complete || i.naturalWidth === 0).map((i) => i.src);
        const missingAlt = imgs.filter((i) => !i.hasAttribute('alt') || i.getAttribute('alt').trim() === '').length;
        const tempBadges = document.querySelectorAll('.v-temp-badge').length;
        const navItems = Array.from(document.querySelectorAll('.desktop-nav .nav-link')).map((a) => a.textContent?.trim());
        const footerLinks = Array.from(document.querySelectorAll('.v-footer a')).map((a) => a.getAttribute('href'));
        const h1Count = document.querySelectorAll('h1').length;
        const skipLink = Boolean(document.querySelector('.v-skip-link[href="#main-content"]'));
        const ogTitle = document.querySelector('meta[property="og:title"]')?.getAttribute('content') || '';
        return {
          overflow,
          imgCount: imgs.length,
          brokenImgs,
          missingAlt,
          tempBadges,
          navItems,
          footerLinks,
          h1Count,
          skipLink,
          ogTitle,
        };
      });

      if (!results.routes[route]) results.routes[route] = {};
      results.routes[route][vp.name] = { status, ...metrics, errorsCount: errors.length, failedReqsCount: failedReqs.length };
      errors.length = 0;
      failedReqs.length = 0;

      // Capture screenshots at 390px and 1440px for key routes
      if (vp.name === 'mobile-390' || vp.name === 'desktop-1440') {
        const slug = route === '/' ? 'home' : route.replace(/^\/|\/$/g, '').replace(/\//g, '_');
        if (['home', 'experiments', 'experiments_exp-001', 'specimens', 'observations', 'research-log', 'venom-theory', 'styleguide'].includes(slug)) {
          await page.screenshot({ path: path.join(SHOT_DIR, `${vp.name}-${slug}.png`), fullPage: slug === 'home' });
        }
      }
    }

    // Touch & keyboard interactive tests on mobile-390 and desktop-1440
    if (vp.name === 'mobile-390') {
      await page.goto(`${BASE_URL}/`, { waitUntil: 'networkidle' });
      // Test mobile menu drawer
      await page.locator('.menu-btn').tap();
      const drawerOpened = await page.locator('#mobile-menu').evaluate((el) => !el.hidden && el.classList.contains('open'));
      await page.locator('.menu-btn').tap();
      // Test Enter the Lab smooth scroll
      await page.locator('a', { hasText: 'Enter the Lab' }).tap();
      await page.waitForTimeout(400);
      const scrollYAfterCta = await page.evaluate(() => window.scrollY);
      // Test motion pause toggle
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.locator('#venom-motion-toggle').tap();
      const toggleLabelAfter = await page.locator('#venom-motion-toggle').textContent();

      // Test Experiment detail fullscreen inspection <dialog>
      await page.goto(`${BASE_URL}/experiments/exp-001/`, { waitUntil: 'networkidle' });
      await page.locator('#inspect-primary-exp-001').tap();
      const dialogOpen = await page.locator('dialog[open]').count();
      await page.locator('[data-zoom-toggle]').tap();
      const zoomed = await page.locator('[data-zoom-toggle]').getAttribute('aria-pressed');
      await page.locator('.v-viewer-btn--close').tap();
      const dialogClosed = (await page.locator('dialog[open]').count()) === 0;

      results.interactions.mobile = {
        drawerOpened,
        scrollYAfterCta,
        toggleLabelAfter: toggleLabelAfter?.trim(),
        dialogOpen: dialogOpen === 1,
        zoomed: zoomed === 'true',
        dialogClosed,
      };
    }

    if (vp.name === 'desktop-1440') {
      await page.goto(`${BASE_URL}/`, { waitUntil: 'networkidle' });
      await page.keyboard.press('Tab');
      const skipFocused = await page.evaluate(() => document.activeElement?.classList.contains('v-skip-link'));
      results.accessibility.skipFocusedOnFirstTab = skipFocused;
    }

    await ctx.close();
  }

  console.log(JSON.stringify(results, null, 2));
} finally {
  if (browser) await browser.close();
  server.kill('SIGTERM');
}
