#!/usr/bin/env node
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../../package.json'));
const { chromium } = require('@playwright/test');

const SITE_DIR = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const REPO_ROOT = path.resolve(SITE_DIR, '../..');
const DIST_DIR = path.join(SITE_DIR, 'dist');
const TOKENS_FILE = path.join(REPO_ROOT, 'packages/tokens/themes/venomslab.css');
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

const EXPECTED_9_HEXES = [
  '#090E0C',
  '#071C15',
  '#075C42',
  '#008F65',
  '#45D6A0',
  '#E5E1D6',
  '#CDC8B8',
  '#652B35',
  '#B39A70',
];

const GLOBAL_FORBIDDEN_PATTERNS = [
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
  /2ec4b6/i,
  /accent-temp/i,
];

const PALETTE_FORBIDDEN_PATTERNS = [
  /\baqua\b/i,
  /\bteal\b/i,
  /\bcyan\b/i,
];

const LEGACY_CRIMSON_PATTERNS = [
  /#c1121f/i,
  /#8e111e/i,
  /#4a0e12/i,
  /#5c1a2e/i,
  /#0b0b10/i,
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

function collectFiles(dir, exts) {
  const files = [];
  if (!fs.existsSync(dir)) return files;
  function walk(cur) {
    for (const entry of fs.readdirSync(cur, { withFileTypes: true })) {
      const full = path.join(cur, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (exts.some((ext) => entry.name.endsWith(ext))) files.push(full);
    }
  }
  walk(dir);
  return files;
}

function auditDistAndTokens() {
  const distFiles = collectFiles(DIST_DIR, ['.html', '.css', '.js', '.mjs']);
  const sourceFiles = [
    ...collectFiles(path.join(SITE_DIR, 'src'), ['.astro', '.ts', '.css', '.json']),
    ...collectFiles(path.join(REPO_ROOT, 'packages/ui/src/venomslab'), ['.astro', '.ts', '.css']),
    TOKENS_FILE,
  ].filter((f) => fs.existsSync(f));

  const failures = [];

  const tokensContent = fs.readFileSync(TOKENS_FILE, 'utf8').toUpperCase();
  const missingHexes = EXPECTED_9_HEXES.filter((hex) => !tokensContent.includes(hex));
  for (const hex of missingHexes) {
    failures.push(`Missing locked 9-hex token ${hex} in packages/tokens/themes/venomslab.css`);
  }

  for (const file of distFiles) {
    const content = fs.readFileSync(file, 'utf8');
    const rel = path.relative(DIST_DIR, file);
    for (const pat of GLOBAL_FORBIDDEN_PATTERNS) {
      if (pat.test(content)) failures.push(`Forbidden pattern ${pat} found in dist/${rel}`);
    }
    if (file.endsWith('.html') || file.endsWith('.css')) {
      for (const pat of PALETTE_FORBIDDEN_PATTERNS) {
        if (pat.test(content)) failures.push(`Palette violation ${pat} found in dist/${rel}`);
      }
    }
    if (file.endsWith('.html')) {
      const stripped = content.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '');
      for (const label of FORBIDDEN_NAV_LABELS) {
        const re = new RegExp(`>${label}<`, 'i');
        if (re.test(stripped)) failures.push(`Forbidden label "${label}" found in dist/${rel}`);
      }
    }
  }

  for (const file of sourceFiles) {
    const content = fs.readFileSync(file, 'utf8');
    const rel = path.relative(REPO_ROOT, file);
    for (const pat of PALETTE_FORBIDDEN_PATTERNS) {
      if (pat.test(content)) failures.push(`Palette violation ${pat} found in ${rel}`);
    }
    for (const pat of LEGACY_CRIMSON_PATTERNS) {
      if (pat.test(content)) failures.push(`Legacy crimson hex ${pat} still present in ${rel}`);
    }
  }

  return {
    distCount: distFiles.length,
    sourceCount: sourceFiles.length,
    expected9HexesPresent: missingHexes.length === 0,
    failures,
  };
}

const results = {
  htmlAudit: auditDistAndTokens(),
  routes: {},
  mobileFirstPass4: {},
  desktopPass4: {},
  drawer: {},
  terminal: {},
  replay: {},
  transferBytesMobileHome: 0,
  transferBreakdown: {},
  reducedMotion: {},
  doorIntro: {},
  accessibility: {},
};

const server = spawn(
  'pnpm',
  ['--filter', 'venomslab', 'exec', 'astro', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--ignore-lock'],
  { cwd: REPO_ROOT, stdio: 'pipe' }
);

let browser;
try {
  await waitForServer(`${BASE_URL}/`);
  browser = await chromium.launch({ headless: true });

  // 1. Mobile homepage transfer size (< 2 MB target)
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

  // 2. Boot intro: Carbon Black + Emerald aperture + readable (~2.2s) + skip
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
    const page = await ctx.newPage();
    await page.goto(`${BASE_URL}/`, { waitUntil: 'load' });
    const doorVisibleInitial = await page.locator('#venom-door-intro').evaluate((el) => !el.hidden);
    await page.waitForTimeout(1050);
    const stillVisibleAt1050ms = await page.locator('#venom-door-intro').evaluate((el) => !el.hidden);
    const startSkip = Date.now();
    await page.locator('#venom-door-enter').tap();
    await page.waitForFunction(() => document.getElementById('venom-door-intro')?.hidden === true, null, { timeout: 1500 });
    const skipDurationMs = Date.now() - startSkip;
    const seenFlag = await page.evaluate(() => sessionStorage.getItem('venomslab_intro_seen'));
    await page.reload({ waitUntil: 'networkidle' });
    const doorHiddenOnReload = await page.locator('#venom-door-intro').evaluate((el) => el.hidden);

    const autoStart = Date.now();
    await page.goto(`${BASE_URL}/?intro=1`, { waitUntil: 'load' });
    await page.waitForFunction(() => document.getElementById('venom-door-intro')?.hidden === true, null, { timeout: 4000 });
    const autoDurationMs = Date.now() - autoStart;

    results.doorIntro = {
      doorVisibleInitial,
      stillVisibleAt1050ms,
      skipDurationMs,
      autoDurationMs,
      seenFlag,
      doorHiddenOnReload,
    };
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
    const canvasHidden = await page.locator('.v-stage-canvas').evaluate((el) => getComputedStyle(el).display === 'none');
    const floor00Visible = await page.locator('#floor-00').evaluate((el) => Number(getComputedStyle(el).opacity) === 1);
    const floor05Visible = await page.locator('#floor-05').evaluate((el) => Number(getComputedStyle(el).opacity) === 1);
    results.reducedMotion = { doorHiddenReduced, canvasHidden, floor00Visible, floor05Visible };
    await ctx.close();
  }

  // 4. All 3 Replay Paths + double-trigger guard
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
    const page = await ctx.newPage();
    await page.addInitScript(() => sessionStorage.setItem('venomslab_intro_seen', '1'));

    await page.goto(`${BASE_URL}/`, { waitUntil: 'networkidle' });
    await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }));
    await page.locator('[data-replay-intro]').tap();
    await page.locator('[data-replay-intro]').evaluate((b) => /** @type {HTMLElement} */ (b).click());
    const replayedInPlace = await page.locator('#venom-door-intro').evaluate(
      (el) => !el.hidden && el.dataset.doorPlaying === '1'
    );
    await page.locator('#venom-door-intro').tap();
    await page.waitForFunction(() => document.getElementById('venom-door-intro')?.hidden === true, null, { timeout: 1500 });

    await page.goto(`${BASE_URL}/experiments/`, { waitUntil: 'networkidle' });
    await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }));
    await page.locator('[data-replay-intro]').tap();
    await page.waitForURL((u) => u.pathname === '/', { timeout: 5000 });
    const urlStrippedAfterFooter = await page.evaluate(() => window.location.search === '');
    const playedAfterFooterNav = await page.locator('#venom-door-intro').evaluate((el) => !el.hidden);
    await page.locator('#venom-door-intro').tap();
    await page.waitForFunction(() => document.getElementById('venom-door-intro')?.hidden === true, null, { timeout: 1500 });

    results.replay = {
      replayedInPlace,
      urlStrippedAfterFooter,
      playedAfterFooterNav,
    };
    await ctx.close();
  }

  // 5. MOBILE-FIRST PASS 4 CHECKS (390x844 — priority!)
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
    const page = await ctx.newPage();
    await page.addInitScript(() => sessionStorage.setItem('venomslab_intro_seen', '1'));
    await page.goto(`${BASE_URL}/`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(350);

    const mobileInit = await page.evaluate(() => {
      const header = document.getElementById('site-header');
      const dock = document.getElementById('venom-terminal-dock');
      const canvas = document.querySelector('#venom-elevator-stage canvas.v-stage-canvas');
      const rect = canvas?.getBoundingClientRect();
      const reticle = document.querySelector('[data-stage-reticle]');
      return {
        headerHeight: Math.round(header?.getBoundingClientRect().height ?? 0),
        hasBottomDock: Boolean(dock && dock.textContent?.includes('INITIALIZING EXPERIMENT')),
        hasWebglStageCanvas: Boolean(canvas && rect && rect.width > 0 && rect.height > 0),
        canvasReady: Boolean(canvas?.classList.contains('is-ready')),
        sixFloors: [0, 1, 2, 3, 4, 5].every((i) => Boolean(document.getElementById(`floor-0${i}`))),
        reticleBefore: reticle ? getComputedStyle(reticle).transform : '',
        coordXBefore: document.querySelector('[data-coord-x]')?.textContent?.trim(),
        initialReadout: document.querySelector('[data-hud-mobile-readout]')?.textContent?.trim(),
      };
    });

    // Touch interference updates X_/Y_/Z_
    await page.touchscreen.tap(110, 290);
    await page.waitForTimeout(100);
    const coordXAfterTap = await page.locator('[data-coord-x]').textContent();

    await page.screenshot({ path: path.join(SHOT_DIR, 'pass4-mobile-390-l00.png') });

    // Jump to L-02 (Archival Paper manuscript cards over Artificial Cell)
    await page.locator('[data-hud-pill-toggle]').tap();
    await page.locator('#v-hud-mobile-panel [data-floor-jump="floor-02"]').tap();
    await page.waitForTimeout(750);
    const paperCheck = await page.evaluate(() => {
      const card = document.querySelector('#floor-02 .v-archival-card');
      const reticle = document.querySelector('[data-stage-reticle]');
      const paperStyle = card ? getComputedStyle(card) : null;
      return {
        bg: paperStyle?.backgroundColor,
        color: paperStyle?.color,
        reticleDuringL02: reticle ? getComputedStyle(reticle).transform : '',
        paperTransform: paperStyle?.transform,
        readout: document.querySelector('[data-hud-mobile-readout]')?.textContent?.trim(),
      };
    });
    await page.screenshot({ path: path.join(SHOT_DIR, 'pass4-mobile-390-l02-paper.png') });

    // Jump to L-04 (Mutating V & Specimens)
    await page.locator('[data-hud-pill-toggle]').tap();
    await page.locator('#v-hud-mobile-panel [data-floor-jump="floor-04"]').tap();
    await page.waitForTimeout(750);
    await page.screenshot({ path: path.join(SHOT_DIR, 'pass4-mobile-390-l04-v.png') });

    // Jump to L-05 (The Singularity & Sublevel Terminal)
    await page.locator('[data-hud-pill-toggle]').tap();
    await page.locator('#v-hud-mobile-panel [data-floor-jump="floor-05"]').tap();
    await page.waitForTimeout(750);
    await page.locator('#venom-home-terminal [data-term-cmd="IDENTIFY SUBJECT"]').tap();
    await page.waitForTimeout(150);
    const inlineTermText = await page.locator('#venom-home-terminal [data-term-output]').textContent();
    await page.screenshot({ path: path.join(SHOT_DIR, 'pass4-mobile-390-l05.png') });

    await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }));
    await page.waitForTimeout(250);
    const bottomReadout = await page.locator('[data-hud-mobile-readout]').textContent();

    // Tap bottom pinned #venom-terminal-dock to open mobile touch-friendly drawer
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await page.locator('#venom-terminal-dock').tap();
    const drawerOpen = await page.locator('#venom-os-drawer[open]').count();
    await page.locator('#venom-os-drawer [data-term-cmd="LIST EXPERIMENTS"]').tap();
    await page.locator('#venom-os-drawer [data-term-cmd="IDENTIFY SUBJECT"]').tap();
    const drawerText = await page.locator('#venom-os-drawer [data-term-output]').textContent();
    await page.screenshot({ path: path.join(SHOT_DIR, 'pass4-mobile-390-drawer.png') });
    await page.locator('#venom-os-drawer .v-os-drawer-close').tap();

    results.mobileFirstPass4 = {
      headerCompactOnMobile: mobileInit.headerHeight <= 72,
      headerHeightPx: mobileInit.headerHeight,
      hasBottomDock: mobileInit.hasBottomDock,
      hasWebglStageCanvas: mobileInit.hasWebglStageCanvas,
      canvasReady: mobileInit.canvasReady,
      sixFloors: mobileInit.sixFloors,
      interferenceUpdatedCoords: mobileInit.coordXBefore !== coordXAfterTap?.trim(),
      reticleRotatesOnScroll: mobileInit.reticleBefore !== paperCheck.reticleDuringL02,
      archivalPaperBg: paperCheck.bg,
      archivalPaperColor: paperCheck.color,
      l02Readout: paperCheck.readout,
      bottomReadout: bottomReadout?.trim(),
      inlineTerminalWorks: Boolean(inlineTermText?.includes('SUBJECT IDENTIFIED: VENOM')),
    };
    results.drawer = {
      openedFromBottomDock: drawerOpen === 1,
      hasExperiments: Boolean(drawerText?.includes('EXP_001 — Experiment 01')),
      hasSubject: Boolean(drawerText?.includes('SUBJECT IDENTIFIED: VENOM')),
    };
    await ctx.close();
  }

  // 5b. DESKTOP PASS 4 CHECKS (1440x900)
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, hasTouch: false });
    const page = await ctx.newPage();
    await page.addInitScript(() => sessionStorage.setItem('venomslab_intro_seen', '1'));
    await page.goto(`${BASE_URL}/`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(350);

    const topCode = await page.locator('[data-hud-code]').textContent();
    const topDepth = await page.locator('[data-hud-depth]').textContent();
    await page.screenshot({ path: path.join(SHOT_DIR, 'pass4-desktop-1440-l00.png') });

    await page.locator('.v-hud-rail [data-floor-jump="floor-02"]').click();
    await page.waitForFunction(
      () => document.querySelector('[data-hud-code]')?.textContent?.trim() === 'L-02',
      null,
      { timeout: 4000 },
    );
    await page.waitForTimeout(650);
    await page.screenshot({ path: path.join(SHOT_DIR, 'pass4-desktop-1440-l02-paper.png') });

    await page.locator('.v-hud-rail [data-floor-jump="floor-04"]').click();
    await page.waitForFunction(
      () => document.querySelector('[data-hud-code]')?.textContent?.trim() === 'L-04',
      null,
      { timeout: 4000 },
    );
    await page.waitForTimeout(650);
    await page.screenshot({ path: path.join(SHOT_DIR, 'pass4-desktop-1440-l04-v.png') });

    await page.locator('.v-hud-rail [data-floor-jump="floor-05"]').click();
    await page.waitForFunction(
      () => document.querySelector('[data-hud-code]')?.textContent?.trim() === 'L-05',
      null,
      { timeout: 4000 },
    );
    await page.waitForTimeout(650);
    await page.screenshot({ path: path.join(SHOT_DIR, 'pass4-desktop-1440-l05.png') });

    await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }));
    await page.waitForTimeout(250);
    const bottomDepth = await page.locator('[data-hud-depth]').textContent();

    results.desktopPass4 = {
      topCode: topCode?.trim(),
      topDepth: topDepth?.trim(),
      bottomDepth: bottomDepth?.trim(),
    };
    await ctx.close();
  }

  // 6. Standalone /terminal/ checks (mobile tap + desktop keyboard)
  {
    const mCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
    const mPage = await mCtx.newPage();
    await mPage.goto(`${BASE_URL}/terminal/`, { waitUntil: 'networkidle' });
    await mPage.locator('#venom-terminal [data-term-cmd="HELP"]').tap();
    await mPage.locator('#venom-terminal [data-term-cmd="LIST EXPERIMENTS"]').tap();
    await mPage.locator('#venom-terminal [data-term-cmd="VIEW LAB_NOTES"]').tap();
    await mPage.locator('#venom-terminal [data-term-cmd="IDENTIFY SUBJECT"]').tap();
    await mPage.locator('#venom-terminal [data-term-cmd="SEARCH ARCHIVE"]').tap();
    await mPage.locator('#venom-terminal [data-term-search="EXP"]').tap();
    const mobileOutput = await mPage.locator('#venom-term-output').textContent();

    await mPage.locator('#venom-terminal [data-term-cmd="OPEN THEORY_001"]').tap();
    await mPage.waitForURL((u) => u.pathname === '/venom-theory/theory-001/', { timeout: 5000 });
    const openTheoryRoute = new URL(mPage.url()).pathname;

    await mPage.goto(`${BASE_URL}/terminal/`, { waitUntil: 'networkidle' });
    await mPage.evaluate(() => sessionStorage.setItem('venomslab_intro_seen', '1'));
    await mPage.locator('#venom-terminal [data-term-cmd="ENTER THE LAB"]').tap();
    await mPage.waitForURL((u) => u.pathname === '/', { timeout: 5000 });
    const enterLabRoute = new URL(mPage.url()).pathname;

    await mPage.goto(`${BASE_URL}/terminal/`, { waitUntil: 'networkidle' });
    await mPage.locator('#venom-terminal [data-term-cmd="REPLAY INTRO"]').tap();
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
    results.terminal.desktop = {
      unknownError: desktopOutput?.includes('UNKNOWN COMMAND — TYPE HELP'),
      inlineSearchMatch: desktopOutput?.includes('VENOM THEORY_001'),
      keyboardHelp: desktopOutput?.includes('PREDEFINED COMMANDS'),
    };
    await dCtx.close();
  }

  // 7. Route matrix across 390, 430, 768, 1440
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
        const osTabsCount = document.querySelectorAll('.v-os-tab').length;
        const hasReplayBtn = Boolean(document.querySelector('.v-footer [data-replay-intro]'));
        const hasFooterTerminal = Boolean(document.querySelector('.v-footer a[href*="/terminal"]'));
        const skipLink = Boolean(document.querySelector('.v-skip-link[href="#main-content"]'));
        return {
          overflow,
          imgCount: imgs.length,
          brokenImgs,
          missingAlt,
          osTabsCount,
          hasReplayBtn,
          hasFooterTerminal,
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
      errors.length = 0;
      failedReqs.length = 0;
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
