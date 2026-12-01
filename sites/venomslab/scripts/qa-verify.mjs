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
  '/terminal/',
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
  terminal: {},
  replay: {},
  codeBlocks: {},
  transferBytesMobileHome: 0,
  transferBreakdown: {},
  reducedMotion: {},
  doorIntro: {},
  accessibility: {},
};

const server = spawn(
  'pnpm',
  ['--filter', 'venomslab', 'exec', 'astro', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--ignore-lock'],
  { cwd: path.resolve(SITE_DIR, '../..'), stdio: 'pipe' }
);

let browser;
try {
  await waitForServer(`${BASE_URL}/`);
  browser = await chromium.launch({ headless: true });

  // 1. Mobile homepage transfer size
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

  // 2. LabDoorIntro initial play + <1s skip + sessionStorage + reload check
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
    const page = await ctx.newPage();
    await page.goto(`${BASE_URL}/`, { waitUntil: 'domcontentloaded' });
    const doorVisibleInitial = await page.locator('#venom-door-intro').evaluate((el) => !el.hidden);
    const startSkip = Date.now();
    await page.locator('#venom-door-intro').evaluate((el) => /** @type {HTMLElement} */ (el).click());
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

  // 3. Reduced motion fallback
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

  // 4. All 3 Replay Paths + double-trigger guard
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
    const page = await ctx.newPage();
    await page.addInitScript(() => sessionStorage.setItem('venomslab_intro_seen', '1'));

    // 4a. Footer replay on homepage (and double-click protection)
    await page.goto(`${BASE_URL}/`, { waitUntil: 'networkidle' });
    await page.locator('[data-replay-intro]').scrollIntoViewIfNeeded();
    await page.locator('[data-replay-intro]').tap();
    // Rapid second tap should do nothing (still playing, single instance)
    await page.locator('[data-replay-intro]').evaluate((b) => /** @type {HTMLElement} */ (b).click());
    const replayedInPlace = await page.locator('#venom-door-intro').evaluate(
      (el) => !el.hidden && el.dataset.doorPlaying === '1'
    );
    await page.waitForFunction(() => document.getElementById('venom-door-intro')?.hidden === true, null, { timeout: 2500 });

    // 4b. Footer replay from /experiments/ -> navigates to /?intro=1, plays once, strips ?intro=1
    await page.goto(`${BASE_URL}/experiments/`, { waitUntil: 'networkidle' });
    await page.locator('[data-replay-intro]').scrollIntoViewIfNeeded();
    await page.locator('[data-replay-intro]').tap();
    await page.waitForURL((u) => u.pathname === '/', { timeout: 5000 });
    const urlStrippedAfterFooter = await page.evaluate(() => window.location.search === '');
    const playedAfterFooterNav = await page.locator('#venom-door-intro').evaluate((el) => !el.hidden);
    await page.waitForFunction(() => document.getElementById('venom-door-intro')?.hidden === true, null, { timeout: 2500 });

    // 4c. Direct /?intro=1 + reload does not loop
    await page.goto(`${BASE_URL}/?intro=1`, { waitUntil: 'domcontentloaded' });
    const directIntroVisible = await page.locator('#venom-door-intro').evaluate((el) => !el.hidden);
    const urlStrippedDirect = await page.evaluate(() => window.location.search === '');
    await page.waitForFunction(() => document.getElementById('venom-door-intro')?.hidden === true, null, { timeout: 2500 });
    await page.reload({ waitUntil: 'networkidle' });
    const reloadStaysHidden = await page.locator('#venom-door-intro').evaluate((el) => el.hidden);

    results.replay = {
      replayedInPlace,
      urlStrippedAfterFooter,
      playedAfterFooterNav,
      directIntroVisible,
      urlStrippedDirect,
      reloadStaysHidden,
    };
    await ctx.close();
  }

  // 5. Terminal Tests: Mobile tap-to-run + Desktop keyboard + all 8 commands + unknown command
  {
    // Mobile tap-to-run
    const mCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
    const mPage = await mCtx.newPage();
    await mPage.goto(`${BASE_URL}/terminal/`, { waitUntil: 'networkidle' });

    await mPage.locator('[data-term-cmd="HELP"]').tap();
    await mPage.locator('[data-term-cmd="LIST EXPERIMENTS"]').tap();
    await mPage.locator('[data-term-cmd="VIEW LAB_NOTES"]').tap();
    await mPage.locator('[data-term-cmd="IDENTIFY SUBJECT"]').tap();
    await mPage.locator('[data-term-cmd="SEARCH ARCHIVE"]').tap();
    await mPage.locator('[data-term-search="EXP"]').tap();

    const mobileOutput = await mPage.locator('#venom-term-output').textContent();
    await mPage.screenshot({ path: path.join(SHOT_DIR, 'mobile-390-terminal.png'), fullPage: true });

    // Tap OPEN THEORY_001 -> navigates to /venom-theory/theory-001/
    await mPage.locator('[data-term-cmd="OPEN THEORY_001"]').tap();
    await mPage.waitForURL((u) => u.pathname === '/venom-theory/theory-001/', { timeout: 5000 });
    const openTheoryRoute = new URL(mPage.url()).pathname;

    // Return and tap ENTER THE LAB -> navigates to /
    await mPage.goto(`${BASE_URL}/terminal/`, { waitUntil: 'networkidle' });
    await mPage.evaluate(() => sessionStorage.setItem('venomslab_intro_seen', '1'));
    await mPage.locator('[data-term-cmd="ENTER THE LAB"]').tap();
    await mPage.waitForURL((u) => u.pathname === '/', { timeout: 5000 });
    const enterLabRoute = new URL(mPage.url()).pathname;

    // Return and tap REPLAY INTRO -> clears seen, opens /?intro=1 and plays intro
    await mPage.goto(`${BASE_URL}/terminal/`, { waitUntil: 'networkidle' });
    await mPage.locator('[data-term-cmd="REPLAY INTRO"]').tap();
    await mPage.waitForURL((u) => u.pathname === '/', { timeout: 5000 });
    const terminalReplayVisible = await mPage.locator('#venom-door-intro').evaluate((el) => !el.hidden);

    results.terminal.mobile = {
      hasHelp: mobileOutput?.includes('PREDEFINED COMMANDS'),
      hasExperiments: mobileOutput?.includes('EXP_001 — Experiment 01'),
      hasLabNotes: mobileOutput?.includes('LAB_NOTE_001 — Observation 01'),
      hasSubject: mobileOutput?.includes('SUBJECT IDENTIFIED: VENOM'),
      hasSearchMatches: mobileOutput?.includes('ARCHIVE SEARCH "EXP" -> 6 MATCH(ES)'),
      openTheoryRoute,
      enterLabRoute,
      terminalReplayVisible,
    };
    await mCtx.close();

    // Desktop keyboard input + unknown command error
    const dCtx = await browser.newContext({ viewport: { width: 1440, height: 900 }, hasTouch: false });
    const dPage = await dCtx.newPage();
    await dPage.goto(`${BASE_URL}/terminal/`, { waitUntil: 'networkidle' });
    await dPage.locator('#venom-term-input').fill('INVALID CMD');
    await dPage.locator('#venom-term-input').press('Enter');
    await dPage.locator('#venom-term-input').fill('SEARCH ARCHIVE THEORY');
    await dPage.locator('#venom-term-input').press('Enter');
    await dPage.locator('#venom-term-input').fill('HELP');
    await dPage.locator('#venom-term-input').press('Enter');
    const desktopOutput = await dPage.locator('#venom-term-output').textContent();
    await dPage.screenshot({ path: path.join(SHOT_DIR, 'desktop-1440-terminal.png'), fullPage: true });
    results.terminal.desktop = {
      unknownError: desktopOutput?.includes('UNKNOWN COMMAND — TYPE HELP'),
      inlineSearchMatch: desktopOutput?.includes('VENOM THEORY_001'),
      keyboardHelp: desktopOutput?.includes('PREDEFINED COMMANDS'),
    };
    await dCtx.close();
  }

  // 6. Route matrix across 390, 430, 768, 1440 + screenshots of updated pages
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

      await page.evaluate(async () => {
        const step = Math.max(350, Math.floor(window.innerHeight * 0.7));
        for (let y = 0; y <= document.body.scrollHeight + step; y += step) {
          window.scrollTo({ top: y, behavior: 'instant' });
          await new Promise((r) => setTimeout(r, 90));
        }
        window.scrollTo({ top: 0, behavior: 'instant' });
      });
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(150);

      const metrics = await page.evaluate(() => {
        const overflow = document.documentElement.scrollWidth > window.innerWidth;
        const imgs = Array.from(document.querySelectorAll('img')).filter(
          (i) => !i.closest('dialog:not([open])')
        );
        const brokenImgs = imgs.filter((i) => !i.complete || i.naturalWidth === 0).map((i) => i.src);
        const missingAlt = imgs.filter((i) => !i.hasAttribute('alt') || i.getAttribute('alt').trim() === '').length;
        const navItems = Array.from(document.querySelectorAll('.desktop-nav .nav-link')).map((a) => a.textContent?.trim());
        const footerLinks = Array.from(document.querySelectorAll('.v-footer a')).map((a) => a.getAttribute('href'));
        const hasReplayBtn = Boolean(document.querySelector('.v-footer [data-replay-intro]'));
        const codeBlockCount = document.querySelectorAll('.v-code-block').length;
        const skipLink = Boolean(document.querySelector('.v-skip-link[href="#main-content"]'));
        return {
          overflow,
          imgCount: imgs.length,
          brokenImgs,
          missingAlt,
          navCount: navItems.length,
          navItems,
          footerLinks,
          hasReplayBtn,
          codeBlockCount,
          skipLink,
        };
      });

      if (!results.routes[route]) results.routes[route] = {};
      results.routes[route][vp.name] = {
        status,
        ...metrics,
        errorsCount: errors.length,
        failedReqsCount: failedReqs.length,
      };
      if (vp.name === 'mobile-390') {
        results.codeBlocks[route] = metrics.codeBlockCount;
      }
      errors.length = 0;
      failedReqs.length = 0;

      if (vp.name === 'mobile-390' || vp.name === 'desktop-1440') {
        const slug = route === '/' ? 'home' : route.replace(/^\/|\/$/g, '').replace(/\//g, '_');
        if (['home', 'experiments_exp-001', 'venom-theory_theory-001', 'observations'].includes(slug)) {
          await page.screenshot({ path: path.join(SHOT_DIR, `${vp.name}-${slug}.png`), fullPage: true });
        }
      }
    }

    if (vp.name === 'desktop-1440') {
      await page.goto(`${BASE_URL}/`, { waitUntil: 'networkidle' });
      await page.keyboard.press('Tab');
      results.accessibility.skipFocusedOnFirstTab = await page.evaluate(
        () => document.activeElement?.classList.contains('v-skip-link')
      );
    }

    await ctx.close();
  }

  console.log(JSON.stringify(results, null, 2));
} finally {
  if (browser) await browser.close();
  server.kill('SIGTERM');
}
