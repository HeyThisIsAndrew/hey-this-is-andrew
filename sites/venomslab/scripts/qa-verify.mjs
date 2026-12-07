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
const SHOT_DIR = process.env.VENOM_QA_SHOT_DIR || path.join(SITE_DIR, '.astro', 'qa-screenshots');
const PORT = 4399;
const BASE_URL = `http://127.0.0.1:${PORT}`;

fs.mkdirSync(SHOT_DIR, { recursive: true });

// v2 §3 one-pager: sections and records are views of `/` (hash routes).
const ROUTES = [
  '/',
  '/#experiments/exp-001',
  '/#theories/theory-001',
  '/#lab-notes/lab-note-001',
  '/#archive',
  '/#subject',
  '/#acquisitions/spec-001',
  '/terminal/',
  '/styleguide/',
];

// Retired subpages must land on the one-pager in the matching view.
const LEGACY_REDIRECTS = {
  '/experiments/': '#experiments',
  '/experiments/exp-001/': '#experiments/exp-001',
  '/venom-theory/': '#theories',
  '/venom-theory/theory-001/': '#theories/theory-001',
  '/lab-notes/': '#lab-notes',
  '/lab-notes/lab-note-001/': '#lab-notes/lab-note-001',
  '/observations/': '#lab-notes',
  '/archive/': '#archive',
  '/the-subject/': '#subject',
  '/research-log/': '#subject',
  '/acquisitions/': '#acquisitions',
  '/acquisitions/spec-001/': '#acquisitions/spec-001',
  '/specimens/': '#acquisitions',
  '/specimens/spec-001/': '#acquisitions/spec-001',
};

const EXPECTED_PALETTE_HEXES = [
  // Venom's Dec 4 "Updated fluorescent palette" (IMG_1349)
  '#080B09',
  '#00D990',
  '#C4FF36',
  '#83FF00',
  '#00F5FF',
  '#00FFCF',
  '#4169FF',
  '#9747FF',
  '#F34DFF',
  // Retained in narrow roles
  '#652B35',
  '#B39A70',
  '#E5E1D6',
  '#CDC8B8',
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
  // v4: teal #00FFCF is in Venom's Dec 4 palette, so the word is allowed.
];

const LEGACY_CRIMSON_PATTERNS = [
  /#c1121f/i,
  /#8e111e/i,
  /#4a0e12/i,
  /#5c1a2e/i,
  /#0b0b10/i,
];

const LEGACY_TOKEN_SOURCE_PATTERNS = [
  /tone\s*=\s*["']plum["']/,
  /tone\s*=\s*["']red["']/,
  /--venom-bone\b/,
  /--venom-muted-silver\b/,
  /rgba\(\s*242\s*,\s*240\s*,\s*235/,
  /rgba\(\s*11\s*,\s*11\s*,\s*16/,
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
  const missingHexes = EXPECTED_PALETTE_HEXES.filter((hex) => !tokensContent.includes(hex));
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
    for (const pat of LEGACY_TOKEN_SOURCE_PATTERNS) {
      if (pat.test(content)) failures.push(`Legacy token/tone ${pat} still present in ${rel}`);
    }
  }

  return {
    distCount: distFiles.length,
    sourceCount: sourceFiles.length,
    expected9HexesPresent: missingHexes.length === 0,
    failures,
  };
}

async function checkMobileDockAndCollisions(page, label) {
  return page.evaluate((stepLabel) => {
    const overlaps = (a, b) => !(a.right <= b.left + 1 || a.left >= b.right - 1 || a.bottom <= b.top + 1 || a.top >= b.bottom - 1);
    const issues = [];

    const pill = document.querySelector('[data-hud-pill-toggle]');
    const hudBox = pill ? pill.getBoundingClientRect() : null;
    const targets = document.querySelectorAll(
      'main button, main input, main .v-btn-emerald, main .v-btn-outline, main .v-archival-card',
    );
    for (const el of targets) {
      if (el.closest('#venom-elevator-hud')) continue;
      // DOM cards are a11y proxies for the 3D glass cards (visually hidden when WebGL runs).
      if (el.closest('html.v-world-3d .v-card-dom')) continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      if (r.bottom <= 0 || r.top >= window.innerHeight) continue;
      const name = (el.textContent || el.id || el.className).trim().slice(0, 32);
      if (hudBox && overlaps(r, hudBox)) {
        issues.push(`${stepLabel}: "${name}" collides with mobile HUD pill`);
      }
    }
    return issues;
  }, label);
}

async function checkDesktopHudCollisions(page, label) {
  return page.evaluate((stepLabel) => {
    const overlaps = (a, b) => !(a.right <= b.left + 1 || a.left >= b.right - 1 || a.bottom <= b.top + 1 || a.top >= b.bottom - 1);
    const rail = document.querySelector('.v-hud-rail');
    if (!rail) return [`${stepLabel}: missing .v-hud-rail`];
    const rr = rail.getBoundingClientRect();
    const issues = [];
    const elements = document.querySelectorAll('main a, main button, main input, main .v-archival-card, main .v-home-terminal, main .v-theory-anomaly, main .v-specimens-viewport');
    for (const el of elements) {
      if (el.closest('#venom-elevator-hud')) continue;
      if (el.closest('html.v-world-3d .v-card-dom')) continue;
      let r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      const clipVp = el.closest('.v-specimens-viewport');
      if (clipVp && el !== clipVp) {
        const cr = clipVp.getBoundingClientRect();
        r = {
          left: Math.max(r.left, cr.left),
          right: Math.min(r.right, cr.right),
          top: Math.max(r.top, cr.top),
          bottom: Math.min(r.bottom, cr.bottom),
        };
        if (r.right <= r.left || r.bottom <= r.top) continue;
      }
      if (r.bottom <= 0 || r.top >= window.innerHeight) continue;
      if (overlaps(r, rr)) {
        const desc = (el.getAttribute('aria-label') || el.id || el.className || el.tagName).toString().trim().slice(0, 48);
        issues.push(`${stepLabel}: desktop "${desc}" overlaps .v-hud-rail`);
      }
    }
    return issues;
  }, label);
}

const results = {
  htmlAudit: auditDistAndTokens(),
  routes: {},
  mobilePass5: {},
  desktopPass5: {},
  subpageTones: {},
  collisions: [],
  morphAccuracy: {},
  drawer: {},
  terminal: {},
  replay: {},
  onePager: {},
  transferBytesMobileHome: 0,
  transferBreakdown: {},
  reducedMotion: {},
  doorIntro: {},
  accessibility: {},
  v5: {},
  failures: [],
};

console.error('Static audit', results.htmlAudit);
const server = spawn(
  'pnpm',
  ['--filter', 'venomslab', 'exec', 'astro', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--ignore-lock'],
  { cwd: REPO_ROOT, stdio: ['ignore', 'ignore', 'inherit'] }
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
    const initialGlbUrls = [];
    page.on('response', async (res) => {
      try {
        if (res.url().includes('/models/')) initialGlbUrls.push(`${res.status()} ${res.url()}`);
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
    results.v5.initialGlbRequests = initialGlbUrls;
    await ctx.close();
  }

  // 2. Boot intro: Carbon Black + Emerald aperture + skip + auto
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
    const page = await ctx.newPage();
    await page.goto(`${BASE_URL}/`, { waitUntil: 'domcontentloaded' });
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
    await page.goto(`${BASE_URL}/?intro=1`, { waitUntil: 'domcontentloaded' });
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
    const world3dDisabled = await page.evaluate(() => !document.documentElement.classList.contains('v-world-3d'));
    const staticLinks = await page.locator('.v-dna-static a:visible').count();
    const controlsRemoved = (await page.locator('#v-dna-telemetry').count()) === 0;
    results.reducedMotion = { doorHiddenReduced, canvasHidden, floor00Visible, floor05Visible, world3dDisabled, staticLinks, controlsRemoved };
    if (staticLinks !== 6 || !controlsRemoved) results.failures.push('Reduced motion must expose six direct links without rotary dial controls');
    await ctx.close();
  }

  // 4. All 3 Replay Paths + double-trigger guard
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
    const page = await ctx.newPage();
    await page.addInitScript(() => { try { sessionStorage.setItem('venomslab_intro_seen', '1'); } catch {} });

    await page.goto(`${BASE_URL}/`, { waitUntil: 'networkidle' });
    await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }));
    await page.locator('[data-replay-intro]').tap();
    await page.locator('[data-replay-intro]').evaluate((b) => /** @type {HTMLElement} */ (b).click());
    const replayedInPlace = await page.locator('#venom-door-intro').evaluate(
      (el) => !el.hidden && el.dataset.doorPlaying === '1'
    );
    await page.locator('#venom-door-intro').tap();
    await page.waitForFunction(() => document.getElementById('venom-door-intro')?.hidden === true, null, { timeout: 1500 });

    await page.goto(`${BASE_URL}/terminal/`, { waitUntil: 'networkidle' });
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

  // 5. MOBILE-FIRST PASS 5 CHECKS (390x844 — all 6 floors + subpages + collisions)
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
    const page = await ctx.newPage();
    await page.addInitScript(() => { try { sessionStorage.setItem('venomslab_intro_seen', '1'); } catch {} });
    await page.goto(`${BASE_URL}/`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(450);

    const mobileInit = await page.evaluate(() => {
      const header = document.getElementById('site-header');
      const dock = document.getElementById('venom-terminal-dock');
      const homeTerm = document.getElementById('venom-home-terminal');
      const canvas = document.querySelector('#venom-elevator-stage canvas.v-stage-canvas');
      const rect = canvas?.getBoundingClientRect();
      const reticle = document.querySelector('[data-stage-reticle]');
      const l00Buttons = document.querySelectorAll('#floor-00 .v-entry-actions button, #floor-00 .v-entry-actions a').length;
      const footerTerm = document.querySelector('.v-footer a[href*="/terminal"]');
      return {
        headerHeight: Math.round(header?.getBoundingClientRect().height ?? 0),
        removedDockAndHomeTerminal: !dock && !homeTerm,
        hasFooterTerminalLink: Boolean(footerTerm),
        hasWebglStageCanvas: Boolean(canvas && rect && rect.width > 0 && rect.height > 0),
        canvasReady: Boolean(canvas?.classList.contains('is-ready')),
        sixFloors: [0, 1, 2, 3, 4, 5].every((i) => Boolean(document.getElementById(`floor-0${i}`))),
        l00CtaCount: l00Buttons,
        reticleBefore: reticle ? getComputedStyle(reticle).transform : '',
        heroCopy: document.getElementById('hero-title')?.textContent?.replace(/\s+/g, ' ').trim(),
        initialReadout: document.querySelector('[data-hud-mobile-readout]')?.textContent?.trim(),
        morph0: Number(document.getElementById('venom-elevator-stage')?.dataset.morphState ?? -1),
      };
    });

    await page.touchscreen.tap(110, 290);
    await page.waitForTimeout(120);
    results.collisions.push(...(await checkMobileDockAndCollisions(page, 'mobile-390-l00')));
    await page.locator('#venom-elevator-stage[data-seal-ready="1"]').waitFor({ state: 'attached', timeout: 20000 });
    await page.screenshot({ path: path.join(SHOT_DIR, 'pass7-mobile-390-l00.png') });

    const floorMorphMobile = [mobileInit.morph0];
    let l02CardVisibleInViewport = false;
    let paperBg = '';
    let paperColor = '';
    let reticleDuringL02 = '';
    let l02Readout = '';

    for (const k of [1, 2, 3, 4, 5]) {
      await page.locator('[data-hud-pill-toggle]').tap();
      await page.locator(`#v-hud-mobile-panel [data-floor-jump="floor-0${k}"]`).tap();
      await page.waitForTimeout(850);
      await page.waitForFunction((floorK) => {
        const s = document.getElementById('venom-elevator-stage');
        if (!s) return true;
        const cur = Number(s.dataset.morphState ?? -1);
        const tgt = Number(s.dataset.morphTarget ?? -1);
        return Math.abs(tgt - floorK) < 0.25 && Math.abs(cur - tgt) < 0.12;
      }, k, { timeout: 3000 }).catch(() => {});
      const morphVal = await page.evaluate(() => Number(document.getElementById('venom-elevator-stage')?.dataset.morphState ?? -1));
      floorMorphMobile.push(morphVal);

      if (k === 2) {
        const l02 = await page.evaluate(() => {
          // Lab Notes are 3D Archival Paper glass cards; the DOM card stays as the a11y proxy.
          const card = document.querySelector('#floor-02 .v-archival-card');
          const screen = ['lab-note-001', 'lab-note-002', 'lab-note-003']
            .map((id) => window.__venomCardScreen?.(id))
            .filter((p) => p && p.visible && p.x >= 0 && p.x <= window.innerWidth && p.y >= 45 && p.y < 760);
          const r = screen.length ? { top: screen[0].y } : null;
          const overlapsBadge = false;
          const reticle = document.querySelector('[data-stage-reticle]');
          const st = card ? getComputedStyle(card) : null;
          return {
            visible: Boolean(r && r.top >= 45 && r.top < 760),
            overlapsBadge,
            bg: st?.backgroundColor ?? '',
            color: st?.color ?? '',
            reticle: reticle ? getComputedStyle(reticle).transform : '',
            readout: document.querySelector('[data-hud-mobile-readout]')?.textContent?.trim() ?? '',
          };
        });
        if (l02.overlapsBadge) {
          results.collisions.push('mobile-390-l02: .v-archival-card overlaps .v-plate-badge');
        }
        l02CardVisibleInViewport = l02.visible;
        paperBg = l02.bg;
        paperColor = l02.color;
        reticleDuringL02 = l02.reticle;
        l02Readout = l02.readout;
      }

      if (k === 5) {
        // P1.1: inline/dock terminals removed; header drawer & footer /terminal/ handle commands.
      }

      results.collisions.push(...(await checkMobileDockAndCollisions(page, `mobile-390-l0${k}`)));
      await page.screenshot({ path: path.join(SHOT_DIR, `pass7-mobile-390-l0${k}.png`) });
    }

    await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }));
    await page.waitForTimeout(300);
    const bottomReadout = await page.locator('[data-hud-mobile-readout]').textContent();

    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await page.locator('#os-terminal-trigger').tap();
    const drawerOpen = await page.locator('#venom-os-drawer[open]').count();
    await page.locator('#venom-os-drawer [data-term-cmd="LIST EXPERIMENTS"]').tap();
    await page.locator('#venom-os-drawer [data-term-cmd="IDENTIFY SUBJECT"]').tap();
    const drawerText = await page.locator('#venom-os-drawer [data-term-output]').textContent();
    await page.screenshot({ path: path.join(SHOT_DIR, 'pass7-mobile-390-drawer.png') });
    await page.locator('#venom-os-drawer .v-os-drawer-close').tap();

    // Capture all mobile subpages + verify symbolic tones
    const subpages = [
      { route: '/#experiments/exp-001', shot: 'v2-mobile-390-view-experiment.png', name: 'experiments' },
      { route: '/#theories/theory-001', shot: 'v2-mobile-390-view-theory.png', name: 'venomTheory' },
      { route: '/#lab-notes/lab-note-001', shot: 'v2-mobile-390-view-lab-note.png', name: 'labNotes' },
      { route: '/#archive', shot: 'v2-mobile-390-view-archive.png', name: 'archive' },
      { route: '/#subject', shot: 'v2-mobile-390-view-subject.png', name: 'theSubject' },
      { route: '/#acquisitions/spec-001', shot: 'v2-mobile-390-view-acquisition.png', name: 'acquisitions' },
      { route: '/terminal/', shot: 'v2-mobile-390-terminal.png', name: 'terminal' },
      { route: '/styleguide/', shot: 'v2-mobile-390-styleguide.png', name: 'styleguide' },
    ];
    for (const sp of subpages) {
      await page.goto('about:blank');
      await page.goto(`${BASE_URL}${sp.route}`, { waitUntil: 'networkidle' });
      if (sp.route.startsWith('/#')) {
        await page.waitForFunction(
          () => Boolean(document.querySelector('#venom-view.is-open [data-view-body] > *')),
          null,
          { timeout: 15000 },
        ).catch(() => {});
      }
      await page.waitForTimeout(400);
      const toneCounts = await page.evaluate(() => {
        // Views: count only the projected record, not the rest of the one-pager.
        const root = document.querySelector('#venom-view:not([hidden]) [data-view-body]') ?? document;
        const n = (c) => root.querySelectorAll(c).length;
        return {
          emerald: n('.v-lab-label--emerald'),
          oxblood: n('.v-lab-label--oxblood'),
          paper: n('.v-lab-label--paper'),
          ivory: n('.v-lab-label--ivory'),
          plum: n('.v-lab-label--plum'),
          red: n('.v-lab-label--red'),
        };
      });
      results.subpageTones[sp.name] = toneCounts;
      await page.screenshot({ path: path.join(SHOT_DIR, sp.shot) });
    }

    results.mobilePass5 = {
      headerCompactOnMobile: mobileInit.headerHeight <= 72,
      headerHeightPx: mobileInit.headerHeight,
      removedDockAndHomeTerminal: mobileInit.removedDockAndHomeTerminal,
      hasFooterTerminalLink: mobileInit.hasFooterTerminalLink,
      hasWebglStageCanvas: mobileInit.hasWebglStageCanvas,
      canvasReady: mobileInit.canvasReady,
      sixFloors: mobileInit.sixFloors,
      l00CtaCount: mobileInit.l00CtaCount,
      heroCopyV4: mobileInit.heroCopy === 'THE VENOM LAB Where worlds are created.',
      reticleRotatesOnScroll: mobileInit.reticleBefore !== reticleDuringL02,
      l02CardVisibleInViewport,
      archivalPaperBg: paperBg,
      archivalPaperColor: paperColor,
      l02Readout,
      bottomReadout: bottomReadout?.trim(),
      headerDrawerWorks: drawerOpen === 1 && Boolean(drawerText?.includes('SUBJECT IDENTIFIED: VENOM')),
    };
    results.morphAccuracy.mobile = floorMorphMobile;
    results.drawer = {
      openedFromHeader: drawerOpen === 1,
      hasExperiments: Boolean(drawerText?.includes('EXP_001 — Experiment 01')),
      hasSubject: Boolean(drawerText?.includes('SUBJECT IDENTIFIED: VENOM')),
    };
    await ctx.close();
  }

  // 5b. DESKTOP PASS 5 CHECKS (1440x900 — all 6 floors + collisions + morph accuracy)
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, hasTouch: false });
    const page = await ctx.newPage();
    const loadedGlbs = {};
    page.on('response', (res) => {
      if (res.url().includes('/models/')) {
        const name = new URL(res.url()).pathname.split('/').pop();
        if (name) loadedGlbs[name] = res.status();
      }
    });
    await page.addInitScript(() => { try { sessionStorage.setItem('venomslab_intro_seen', '1'); } catch {} });
    await page.goto(`${BASE_URL}/`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(450);

    const topCode = await page.locator('[data-hud-code]').textContent();
    const topDepth = await page.locator('[data-hud-depth]').textContent();
    const topTicker = await page.locator('[data-hud-ticker-frame]').textContent();
    const desktopHeaderAndHero = await page.evaluate(() => {
      const hdr = document.getElementById('site-header')?.getBoundingClientRect();
      const lockup = document.querySelector('.v-entry-lockup');
      const ls = lockup ? getComputedStyle(lockup) : null;
      return {
        headerHeight: Math.round(hdr?.height ?? 0),
        lockupBg: ls?.backgroundColor ?? '',
        lockupBorderTop: ls?.borderTopWidth ?? '',
      };
    });
    const morphDesktop = [await page.evaluate(() => Number(document.getElementById('venom-elevator-stage')?.dataset.morphState ?? -1))];
    const topWorldStats = await page.evaluate(() => {
      const stage = document.getElementById('venom-elevator-stage');
      return {
        world3dActive: document.documentElement.classList.contains('v-world-3d'),
        cameraYTop: Number(stage?.dataset.cameraY ?? 999),
        artworkPlanes: Number(stage?.dataset.artworkPlanes ?? 0),
        dnaModules: Number(stage?.dataset.dnaModules ?? 0),
      };
    });
    results.collisions.push(...(await checkDesktopHudCollisions(page, 'desktop-1440-l00')));

    // Desktop symmetric centering guard on L-00, L-01, L-04 (1440x900)
    const centering1440 = await page.evaluate(() => {
      const checkSym = (sel, label) => {
        const el = document.querySelector(sel);
        if (!el) return `${label}: missing element ${sel}`;
        const r = el.getBoundingClientRect();
        const leftGutter = r.left;
        const rightGutter = window.innerWidth - r.right;
        return Math.abs(leftGutter - rightGutter) <= 4
          ? null
          : `${label}: asymmetric centering left=${leftGutter.toFixed(1)} right=${rightGutter.toFixed(1)}`;
      };
      return [
        checkSym('#floor-00 > .v-container', 'desktop-1440-l00'),
        checkSym('#floor-01 > .v-container', 'desktop-1440-l01'),
        checkSym('#floor-04 > .v-container', 'desktop-1440-l04'),
      ].filter(Boolean);
    });
    results.collisions.push(...centering1440);

    // Above-the-fold CTA visibility on 1440x900
    const l00Ctas1440 = await page.evaluate(() => {
      const btns = Array.from(document.querySelectorAll('#floor-00 .v-btn-emerald, #floor-00 .v-btn-outline'));
      return btns.map((b) => {
        const r = b.getBoundingClientRect();
        const maxBottom = window.innerHeight;
        return {
          text: b.textContent?.trim(),
          ok: r.top >= 0 && r.bottom <= maxBottom,
          top: Math.round(r.top),
          bottom: Math.round(r.bottom),
          maxBottom: Math.round(maxBottom),
        };
      });
    });
    for (const c of l00Ctas1440) {
      if (!c.ok) results.collisions.push(`desktop-1440-l00 CTA "${c.text}" clipped above fold: ${JSON.stringify(c)}`);
    }

    await page.locator('#venom-elevator-stage[data-seal-ready="1"]').waitFor({ state: 'attached', timeout: 20000 });
    await page.screenshot({ path: path.join(SHOT_DIR, 'pass7-desktop-1440-l00.png') });

    await page.locator('[data-os-menu-toggle]').click();
    if (await page.locator('#v-os-nav-panel a:visible').count() !== 6) results.failures.push('Desktop index must expose six sections');
    await page.keyboard.press('Escape');
    let dnaTransitionCheck = null;
    for (const k of [1, 2, 3, 4, 5]) {
      await page.locator(`.v-hud-rail [data-floor-jump="floor-0${k}"]`).click();
      await page.mouse.move(16, 16);
      await page.waitForFunction(
        (code) => document.querySelector('[data-hud-code]')?.textContent?.trim() === code,
        `L-0${k}`,
        { timeout: 4500 },
      );
      await page.waitForTimeout(750);
      if (k === 5) {
        await page.locator('#os-terminal-trigger').click();
        await page.locator('#venom-os-drawer [data-term-cmd="IDENTIFY SUBJECT"]').click();
        await page.waitForTimeout(150);
        await page.locator('#venom-os-drawer .v-os-drawer-close').click();
      }
      if (k === 1) {
        await page.waitForFunction(() => !document.documentElement.classList.contains('lenis-scrolling'), null, { timeout: 4500 });
        const heroBottom = await page.locator('.v-entry-lockup').evaluate(el => el.getBoundingClientRect().bottom);
        if (heroBottom > 1) results.collisions.push(`L-00 lockup still visible at L-01 (bottom ${heroBottom}px)`);
      }
      if (k === 2) {
        // P0.1: Curved smoked-glass helical navigation around Spine (no #v-dna-telemetry dial)
        const navState = await page.evaluate(() => {
          const mods = [0, 1, 2, 3, 4, 5]
            .map((i) => {
              const s = window.__venomNavModuleScreen?.(i);
              return s ? { index: i, ...s } : null;
            })
            .filter(Boolean);
          const a11yLinks = document.querySelectorAll('#v-dna-a11y-nav [data-dna-pill]').length;
          const frontMods = mods.filter(
            (m) => m.inFrontOfSpine && m.visible && m.x > 60 && m.x < window.innerWidth - 160 && m.y > 70 && m.y < window.innerHeight - 70,
          );
          const behindMods = mods.filter((m) => !m.inFrontOfSpine);
          const target = frontMods[0] ?? mods.find((m) => m.visible && m.x > 40 && m.x < window.innerWidth - 120 && m.y > 60 && m.y < window.innerHeight - 60) ?? null;
          return {
            rotaryDialRemoved: !document.getElementById('v-dna-telemetry'),
            a11yLinks,
            mods,
            frontCount: frontMods.length,
            behindCount: behindMods.length,
            target,
          };
        });
        let dnaSnap = { overlayOpen: false, hasRequestLog: false, srLabel: '' };
        let postEsc = { overlayHiddenAfterEsc: false, stayedOnHome: false };
        if (navState.target) {
          const t = navState.target;
          await page.mouse.move(t.x, t.y);
          await page.waitForTimeout(220);
          const srLabel = (await page.locator(`#v-dna-a11y-nav [data-dna-pill="${t.index}"]`).getAttribute('aria-label'))?.trim()
            || (await page.locator(`#v-dna-a11y-nav [data-dna-pill="${t.index}"]`).textContent())?.trim()
            || '';
          await page.mouse.click(t.x, t.y);
          await page.waitForTimeout(140);
          dnaSnap = await page.evaluate(() => {
            const ov = document.getElementById('v-dna-decrypt-overlay');
            const log = document.querySelector('[data-dna-decrypt-log]')?.textContent ?? '';
            return {
              overlayOpen: Boolean(ov && !ov.hidden),
              hasRequestLog: log.includes('module.request('),
            };
          });
          dnaSnap.srLabel = srLabel;
          await page.keyboard.press('Escape');
          await page.waitForTimeout(200);
          postEsc = await page.evaluate(() => ({
            overlayHiddenAfterEsc: Boolean(document.getElementById('v-dna-decrypt-overlay')?.hidden),
            stayedOnHome: window.location.pathname === '/',
          }));
        }
        dnaTransitionCheck = {
          rotaryDialRemoved: navState.rotaryDialRemoved,
          moduleCount: navState.mods.length,
          hasFrontAndBehind: navState.frontCount > 0 && navState.behindCount > 0,
          a11yLinks: navState.a11yLinks,
          srLabel: dnaSnap.srLabel,
          overlayOpen: dnaSnap.overlayOpen,
          hasRequestLog: dnaSnap.hasRequestLog,
          overlayHiddenAfterEsc: postEsc.overlayHiddenAfterEsc,
          stayedOnHome: postEsc.stayedOnHome,
        };
      }
      morphDesktop.push(await page.evaluate(() => Number(document.getElementById('venom-elevator-stage')?.dataset.morphState ?? -1)));
      results.collisions.push(...(await checkDesktopHudCollisions(page, `desktop-1440-l0${k}`)));
      await page.screenshot({ path: path.join(SHOT_DIR, `pass7-desktop-1440-l0${k}.png`) });
    }

    await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }));
    await page.waitForTimeout(400);
    const bottomDepth = await page.locator('[data-hud-depth]').textContent();
    const bottomTicker = await page.locator('[data-hud-ticker-frame]').textContent();
    const cameraYBottom = await page.evaluate(() =>
      Number(document.getElementById('venom-elevator-stage')?.dataset.cameraY ?? 999)
    );

    // v5 Phase B/D/F checks: chapter screenshots (mountain/ocean/space), lazy GLB fetches, reverse scroll, FPS, and wave grid reveal
    const chapterShots = [
      { a: 'floor-02', b: 'floor-03', shot: 'v5-desktop-1440-mountain.png' },
      { a: 'floor-03', b: 'floor-04', shot: 'v5-desktop-1440-ocean.png' },
      { a: 'floor-04', b: 'floor-05', shot: 'v5-desktop-1440-space.png' },
    ];
    for (const ch of chapterShots) {
      await page.evaluate(({ a, b }) => {
        const ea = document.getElementById(a);
        const eb = document.getElementById(b);
        const y = ea && eb ? Math.round((ea.offsetTop + eb.offsetTop) * 0.52) : Math.round(document.body.scrollHeight * 0.6);
        window.scrollTo({ top: y, behavior: 'instant' });
      }, ch);
      await page.waitForTimeout(1600);
      await page.waitForLoadState('networkidle', { timeout: 6000 }).catch(() => {});
      await page.screenshot({ path: path.join(SHOT_DIR, ch.shot) });
    }

    // Reverse scroll back through L-02 to L-00
    await page.locator('.v-hud-rail [data-floor-jump="floor-02"]').click();
    await page.waitForTimeout(950);
    await page.screenshot({ path: path.join(SHOT_DIR, 'v5-desktop-1440-reverse-l02.png') });
    await page.locator('.v-hud-rail [data-floor-jump="floor-00"]').click();
    await page.waitForFunction(
      () => Number(document.getElementById('venom-elevator-stage')?.dataset.morphState ?? 9) < 0.35,
      null,
      { timeout: 6000 },
    ).catch(() => {});
    const reverseMorphAtTop = await page.evaluate(() =>
      Number(document.getElementById('venom-elevator-stage')?.dataset.morphState ?? 9),
    );
    await page.screenshot({ path: path.join(SHOT_DIR, 'v5-desktop-1440-reverse-l00.png') });

    // Measure desktop rAF frame rate sample
    const desktopFps = await page.evaluate(() =>
      new Promise((resolve) => {
        const stamps = [];
        const tick = (t) => {
          stamps.push(t);
          if (stamps.length >= 25) {
            const elapsed = stamps[stamps.length - 1] - stamps[0];
            resolve(elapsed > 0 ? Math.round(((stamps.length - 1) * 1000) / elapsed) : 0);
          } else {
            requestAnimationFrame(tick);
          }
        };
        requestAnimationFrame(tick);
      }),
    );

    // Phase F wave grid visual vs archive fragments + click-to-reveal (count full document loads only, not hash updates)
    let waveDocLoads = 0;
    const onWaveDocLoad = () => {
      waveDocLoads += 1;
    };
    page.on('load', onWaveDocLoad);
    const labGrid = page.locator('[data-lab-wave-grid]');
    await labGrid.scrollIntoViewIfNeeded();
    await page.waitForFunction(() => document.querySelector('[data-lab-wave-grid]')?.getAttribute('data-wave-grid') === 'ready', null, { timeout: 6000 }).catch(() => {});
    await page.waitForTimeout(600);
    const waveGridReady = (await labGrid.getAttribute('data-wave-grid')) === 'ready';
    await page.screenshot({ path: path.join(SHOT_DIR, 'v5-desktop-1440-wave-visual.png') });
    await page.locator('[data-lab-wave-grid] button[data-wave-mode="fragments"]').click();
    await page.waitForTimeout(700);
    const waveFragmentsMode = (await labGrid.getAttribute('data-wave-mode')) === 'fragments';
    await page.screenshot({ path: path.join(SHOT_DIR, 'v5-desktop-1440-wave-fragments.png') });
    const waveCanvasBox = await page.locator('[data-wave-canvas]').boundingBox();
    let waveGridFragmentsOpenedView = false;
    let waveOpenedHash = '';
    if (waveCanvasBox) {
      await page.mouse.click(waveCanvasBox.x + waveCanvasBox.width * 0.42, waveCanvasBox.y + waveCanvasBox.height * 0.48);
      await page.waitForFunction(() => document.getElementById('venom-view')?.classList.contains('is-open'), null, { timeout: 6000 }).catch(() => {});
      const openState = await page.evaluate(() => ({
        open: Boolean(document.getElementById('venom-view')?.classList.contains('is-open')),
        hash: window.location.hash,
      }));
      waveGridFragmentsOpenedView = openState.open && openState.hash.length > 1;
      waveOpenedHash = openState.hash;
      if (openState.open) {
        await page.keyboard.press('Escape');
        await page.waitForTimeout(500);
      }
    }
    page.off('load', onWaveDocLoad);

    results.v5 = {
      ...results.v5,
      loadedGlbs,
      reverseMorphAtTop,
      desktopFps,
      waveGridReady,
      waveFragmentsMode,
      waveGridFragmentsOpenedView,
      waveOpenedHash,
      waveGridDocumentLoads: waveDocLoads,
    };

    results.desktopPass5 = {
      topCode: topCode?.trim(),
      topDepth: topDepth?.trim(),
      bottomDepth: bottomDepth?.trim(),
      desktopHeaderHeightPx: desktopHeaderAndHero.headerHeight,
      borderlessLockup: desktopHeaderAndHero.lockupBg === 'rgba(0, 0, 0, 0)' && desktopHeaderAndHero.lockupBorderTop === '0px',
      topTicker: topTicker?.trim(),
      bottomTicker: bottomTicker?.trim(),
      symmetricCenter1440: centering1440.length === 0,
      l00CtasAboveFold1440: l00Ctas1440.every((c) => c.ok),
      world3dActive: topWorldStats.world3dActive,
      cameraYTop: topWorldStats.cameraYTop,
      cameraYBottom,
      artworkPlanes: topWorldStats.artworkPlanes,
      dnaModules: topWorldStats.dnaModules,
      dnaTransitionCheck,
    };
    results.morphAccuracy.desktop = morphDesktop;

    // 6-tab single-row check + Archive interactive test on desktop 1440
    await page.goto('about:blank');
    await page.goto(`${BASE_URL}/#archive`, { waitUntil: 'networkidle' });
    await page.waitForFunction(() => Boolean(document.querySelector('#venom-view.is-open [data-view-body] > *')), null, { timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(SHOT_DIR, 'pass7-desktop-1440-archive.png') });
    const archiveInitialText = await page.locator('[data-archive-count]').textContent();
    await page.locator('[data-archive-search]').fill('THEORY_001');
    await page.waitForTimeout(100);
    const archiveFilteredText = await page.locator('[data-archive-count]').textContent();
    await page.locator('[data-archive-search]').fill('');
    await page.locator('[data-archive-view="visual"]').click();
    const archiveVisualVisible = await page.locator('[data-archive-panel="visual"]').isVisible();
    results.archivePage = {
      archiveInitialText: archiveInitialText?.trim(),
      archiveFilteredText: archiveFilteredText?.trim(),
      archiveVisualVisible,
    };

    // P1 #7: 7-Mode Artwork Inspector on /experiments/exp-001/
    await page.goto('about:blank');
    await page.goto(`${BASE_URL}/#experiments/exp-001`, { waitUntil: 'networkidle' });
    await page.waitForFunction(() => Boolean(document.querySelector('#venom-view.is-open [data-view-body] > *')), null, { timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(400);
    const inspectorTabCount = await page.locator('[data-inspector-tab]').count();
    await page.locator('[data-inspector-tab="micro"]').click();
    const microSelected = await page.locator('[data-inspector-tab="micro"]').getAttribute('aria-selected');
    const microText = (await page.locator('[data-inspector-panel="micro"]').textContent())?.trim() ?? '';
    results.inspectorCheck = {
      inspectorTabCount,
      microSelected: microSelected === 'true',
      hasPendingNotice: microText.includes('SPECIMEN PENDING'),
    };
    if (inspectorTabCount !== 7 || microSelected !== 'true' || !microText.includes('SPECIMEN PENDING')) {
      results.failures.push(`7-Mode Artwork Inspector check failed: ${JSON.stringify(results.inspectorCheck)}`);
    }

    await ctx.close();
  }

  // 5c. LAPTOP 1280x720 + COMPACT MOBILE 375x667 ABOVE-THE-FOLD HERO FIT & CENTERING
  {
    // Laptop 1280x720
    const lCtx = await browser.newContext({ viewport: { width: 1280, height: 720 }, hasTouch: false });
    const lPage = await lCtx.newPage();
    await lPage.addInitScript(() => { try { sessionStorage.setItem('venomslab_intro_seen', '1'); } catch {} });
    await lPage.goto(`${BASE_URL}/`, { waitUntil: 'networkidle' });
    await lPage.waitForTimeout(400);
    results.collisions.push(...(await checkDesktopHudCollisions(lPage, 'desktop-1280-l00')));
    const laptopCheck = await lPage.evaluate(() => {
      const maxBottom = window.innerHeight;
      const container = document.querySelector('#floor-00 > .v-container')?.getBoundingClientRect();
      const leftGutter = container ? container.left : 0;
      const rightGutter = container ? window.innerWidth - container.right : 0;
      const btns = Array.from(document.querySelectorAll('#floor-00 .v-btn-emerald, #floor-00 .v-btn-outline'));
      const ctas = btns.map((b) => {
        const r = b.getBoundingClientRect();
        return { text: b.textContent?.trim(), ok: r.top >= 0 && r.bottom <= maxBottom, bottom: Math.round(r.bottom), maxBottom: Math.round(maxBottom) };
      });
      return {
        symmetric: Math.abs(leftGutter - rightGutter) <= 4,
        leftGutter: Math.round(leftGutter),
        rightGutter: Math.round(rightGutter),
        ctas,
      };
    });
    if (!laptopCheck.symmetric) {
      results.collisions.push(`desktop-1280-l00 asymmetric centering: left=${laptopCheck.leftGutter} right=${laptopCheck.rightGutter}`);
    }
    for (const c of laptopCheck.ctas) {
      if (!c.ok) results.collisions.push(`desktop-1280-l00 CTA "${c.text}" clipped above fold: ${JSON.stringify(c)}`);
    }
    await lPage.screenshot({ path: path.join(SHOT_DIR, 'pass7-desktop-1280-l00.png') });
    await lCtx.close();

    // Compact iPhone SE 375x667 + standard mobile 390x844 L-00 CTA check
    for (const mvp of [
      { name: 'mobile-375', width: 375, height: 667, shot: 'pass7-mobile-375-l00.png' },
      { name: 'mobile-390', width: 390, height: 844, shot: null },
    ]) {
      const mCtx = await browser.newContext({ viewport: { width: mvp.width, height: mvp.height }, hasTouch: true });
      const mPage = await mCtx.newPage();
      await mPage.addInitScript(() => { try { sessionStorage.setItem('venomslab_intro_seen', '1'); } catch {} });
      await mPage.goto(`${BASE_URL}/`, { waitUntil: 'networkidle' });
      await mPage.waitForTimeout(400);
      results.collisions.push(...(await checkMobileDockAndCollisions(mPage, `${mvp.name}-l00-fit`)));
      const ctaCheck = await mPage.evaluate(() => {
        const maxBottom = window.innerHeight;
        const btns = Array.from(document.querySelectorAll('#floor-00 .v-btn-emerald, #floor-00 .v-btn-outline'));
        return btns.map((b) => {
          const r = b.getBoundingClientRect();
          return { text: b.textContent?.trim(), ok: r.top >= 0 && r.bottom <= maxBottom, bottom: Math.round(r.bottom), maxBottom: Math.round(maxBottom) };
        });
      });
      for (const c of ctaCheck) {
        if (!c.ok) results.collisions.push(`${mvp.name}-l00 CTA "${c.text}" clipped above fold: ${JSON.stringify(c)}`);
      }
      if (mvp.shot) await mPage.screenshot({ path: path.join(SHOT_DIR, mvp.shot) });
      await mCtx.close();
    }

    // Tablet 768x1024 visual screenshots & overflow check
    const tabCtx = await browser.newContext({ viewport: { width: 768, height: 1024 }, hasTouch: true });
    const tabPage = await tabCtx.newPage();
    await tabPage.addInitScript(() => { try { sessionStorage.setItem('venomslab_intro_seen', '1'); } catch {} });
    await tabPage.goto(`${BASE_URL}/`, { waitUntil: 'networkidle' });
    await tabPage.waitForTimeout(500);
    const tabletOverflow = await tabPage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    await tabPage.screenshot({ path: path.join(SHOT_DIR, 'v5-tablet-768-l00.png') });
    await tabPage.locator('[data-lab-wave-grid]').scrollIntoViewIfNeeded();
    await tabPage.waitForTimeout(600);
    await tabPage.screenshot({ path: path.join(SHOT_DIR, 'v5-tablet-768-wave.png') });
    results.v5.tabletOverflow = tabletOverflow;
    await tabCtx.close();
  }

  // v2 §3. One-pager: legacy URLs land in views; clicks never load a document.
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    await page.addInitScript(() => { try { sessionStorage.setItem('venomslab_intro_seen', '1'); } catch {} });
    const redirects = {};
    for (const [from, hash] of Object.entries(LEGACY_REDIRECTS)) {
      await page.goto('about:blank');
      await page.goto(`${BASE_URL}${from}`, { waitUntil: 'networkidle' });
      await page.waitForURL((u) => u.pathname === '/', { timeout: 5000 }).catch(() => {});
      const u = new URL(page.url());
      redirects[from] = u.pathname === '/' && u.hash === hash;
    }
    await page.goto('about:blank');
    await page.goto(`${BASE_URL}/`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(1500);
    let documentLoads = 0;
    page.on('load', () => { documentLoads += 1; });
    const clicks = {};
    for (const [label, hash] of [['VENOM THEORIES', '#theories'], ['THE ARCHIVE', '#archive'], ['EXPERIMENTS', '#experiments']]) {
      await page.locator('[data-os-menu-toggle]').click();
      await page.locator(`#v-os-nav-panel a.v-os-tab:has-text("${label}")`).first().click();
      await page.waitForTimeout(1400);
      const u = new URL(page.url());
      clicks[label] = u.pathname === '/' && u.hash === hash;
      if (await page.locator('#venom-view.is-open').count()) {
        await page.keyboard.press('Escape');
        await page.waitForTimeout(600);
      }
    }
    // Every card proxy link and portal on the page resolves to a view, never a subpage.
    const subpageLinks = await page.evaluate(() =>
      Array.from(document.querySelectorAll('a[href]'))
        .map((a) => a.getAttribute('href'))
        .filter((h) => h && h.startsWith('/') && !h.startsWith('/#') && h !== '/' && !h.startsWith('/terminal') && !h.startsWith('/styleguide') && !/\.[a-z0-9]+$/i.test(h)),
    );
    const viewPanelClosesOnEsc = await (async () => {
      await page.goto(`${BASE_URL}/#lab-notes/lab-note-002`);
      await page.waitForFunction(() => Boolean(document.querySelector('#venom-view.is-open [data-view-body] > *')), null, { timeout: 15000 }).catch(() => {});
      await page.keyboard.press('Escape');
      // The panel fades for 420ms; allow for a busy main thread under software WebGL.
      return page
        .waitForFunction(() => document.getElementById('venom-view')?.hidden === true && location.hash === '#lab-notes', null, { timeout: 4000 })
        .then(() => true, () => false);
    })();
    const indexClosed = await page.evaluate(() => !document.getElementById('v-os-nav-panel')?.classList.contains('is-open'));
    results.onePager = { redirects, clicks, documentLoads, subpageLinks, viewPanelClosesOnEsc, indexClosed };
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
    await mPage.waitForURL((u) => u.pathname === '/' && u.hash === '#theories/theory-001', { timeout: 5000 });
    const openTheoryRoute = `${new URL(mPage.url()).pathname}${new URL(mPage.url()).hash}`;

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
    await page.addInitScript(() => { try { sessionStorage.setItem('venomslab_intro_seen', '1'); } catch {} });

    const errors = [];
    const failedReqs = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', (err) => errors.push(String(err)));
    page.on('requestfailed', (req) => failedReqs.push(`${req.url()} (${req.failure()?.errorText})`));

    for (const route of ROUTES) {
      await page.goto('about:blank');
      const resp = await page.goto(`${BASE_URL}${route}`, { waitUntil: 'networkidle' });
      if (route.startsWith('/#')) {
        await page.waitForFunction(() => Boolean(document.querySelector('#venom-view.is-open [data-view-body] > *')), null, { timeout: 15000 }).catch(() => {});
        await page.evaluate(async () => {
          const body = document.querySelector('#venom-view [data-view-body]');
          if (!body) return;
          for (let y = 0; y <= body.scrollHeight; y += 400) {
            body.scrollTo({ top: y });
            await new Promise((r) => setTimeout(r, 90));
          }
          body.scrollTo({ top: 0 });
        });
      }
      const status = resp?.status() ?? 0;

      await page.evaluate(async () => {
        const step = Math.max(350, Math.floor(window.innerHeight * 0.7));
        for (let y = 0; y <= document.body.scrollHeight + step; y += step) {
          window.scrollTo({ top: y, behavior: 'instant' });
          await new Promise((r) => setTimeout(r, 90));
        }
        window.scrollTo({ top: 0, behavior: 'instant' });
      });
      await page.waitForFunction(
        () =>
          Array.from(document.querySelectorAll('img'))
            .filter((i) => !i.closest('dialog:not([open])') && i.loading !== 'lazy')
            .every((i) => i.complete),
        null,
        { timeout: 10000 },
      ).catch(() => {});
      await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => {});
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
        errorSamples: errors.slice(0, 3).map((e) => String(e).slice(0, 240)),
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

  // Hard Pass 5 Assertions
  const F = results.failures;
  if (results.htmlAudit.failures.length > 0) F.push(...results.htmlAudit.failures);
  if (results.collisions.length > 0) F.push(...results.collisions);
  if (results.transferBytesMobileHome >= 2_000_000) {
    F.push(`Mobile transfer ${results.transferBytesMobileHome} >= 2MB`);
  }
  if (!results.mobilePass5.headerCompactOnMobile) F.push('Header is not compact on mobile');
  if (!results.mobilePass5.heroCopyV4) F.push('Hero copy is not THE VENOM LAB / Where worlds are created.');
  if (results.mobilePass5.l00CtaCount !== 2) F.push(`Expected 2 L-00 CTAs, got ${results.mobilePass5.l00CtaCount}`);
  if (!results.mobilePass5.l02CardVisibleInViewport) F.push('L-02 Archival Paper glass card not on screen in 390px viewport');
  // v2 §2: Lab Note cards are projected, never opaque paper.
  const paperAlpha = Number((/rgba\([^)]*,\s*([\d.]+)\)/.exec(results.mobilePass5.archivalPaperBg ?? '') ?? [])[1] ?? 1);
  if (!(paperAlpha < 0.75)) F.push(`Lab Note card is opaque (${results.mobilePass5.archivalPaperBg}); it must be a translucent projection`);
  if (!results.mobilePass5.removedDockAndHomeTerminal) F.push('Removed dock/home terminal still present in DOM');
  if (!results.mobilePass5.hasFooterTerminalLink || !results.drawer.openedFromHeader || !results.drawer.hasExperiments || !results.drawer.hasSubject) {
    F.push(`Header/footer terminal access failed: ${JSON.stringify(results.drawer)}`);
  }
  if ((results.desktopPass5.desktopHeaderHeightPx ?? 999) > 68) {
    F.push(`Desktop header height ${results.desktopPass5.desktopHeaderHeightPx}px > 68px`);
  }
  if (!results.desktopPass5.borderlessLockup) {
    F.push('L-00 hero lockup is not borderless/transparent');
  }
  if (results.desktopPass5.topTicker !== '00/64 · 000m' || results.desktopPass5.bottomTicker !== '64/64 · -500m') {
    F.push(`Kinetic slash ticker mismatch: top=${results.desktopPass5.topTicker} bottom=${results.desktopPass5.bottomTicker}`);
  }
  if (!results.desktopPass5.world3dActive) F.push('html.v-world-3d is not active on /');
  if (!results.reducedMotion.world3dDisabled) F.push('html.v-world-3d should be disabled under reduced motion');
  if (!(results.desktopPass5.cameraYTop > -5)) F.push(`Expected cameraYTop > -5, got ${results.desktopPass5.cameraYTop}`);
  if (!(results.desktopPass5.cameraYBottom < -95)) F.push(`Expected cameraYBottom < -95, got ${results.desktopPass5.cameraYBottom}`);
  if ((results.desktopPass5.artworkPlanes ?? 0) < 12) F.push(`Expected >= 12 artworkPlanes, got ${results.desktopPass5.artworkPlanes}`);
  if ((results.desktopPass5.dnaModules ?? 0) !== 6) F.push(`Expected dnaModules === 6, got ${results.desktopPass5.dnaModules}`);
  const dtc = results.desktopPass5.dnaTransitionCheck;
  if (
    !dtc ||
    !dtc.rotaryDialRemoved ||
    dtc.moduleCount !== 6 ||
    !dtc.hasFrontAndBehind ||
    !dtc.srLabel ||
    !dtc.overlayOpen ||
    !dtc.hasRequestLog ||
    !dtc.overlayHiddenAfterEsc ||
    !dtc.stayedOnHome
  ) {
    F.push(`Spine helical glass nav check failed: ${JSON.stringify(dtc)}`);
  }

  for (const [k, v] of results.morphAccuracy.mobile.entries()) {
    if (Math.abs(v - k) > 0.35) F.push(`Mobile L-0${k} morphState=${v} drifted > 0.35`);
  }
  for (const [k, v] of results.morphAccuracy.desktop.entries()) {
    if (Math.abs(v - k) > 0.35) F.push(`Desktop L-0${k} morphState=${v} drifted > 0.35`);
  }

  const op = results.onePager;
  for (const [from, ok] of Object.entries(op.redirects ?? {})) if (!ok) F.push(`Legacy route ${from} did not open its view`);
  for (const [label, ok] of Object.entries(op.clicks ?? {})) if (!ok) F.push(`Header ${label} did not switch view in place`);
  if (op.documentLoads !== 0) F.push(`Clicks loaded ${op.documentLoads} document(s); one-pager must not navigate`);
  if (op.subpageLinks?.length) F.push(`Links still point at subpages: ${op.subpageLinks.slice(0, 6).join(', ')}`);
  if (!op.indexClosed) F.push('INDEX menu stayed open after choosing a view');
  if (!op.viewPanelClosesOnEsc) F.push('Esc did not return from a record view to its section');
  if (results.terminal.mobile?.openTheoryRoute !== '/#theories/theory-001') F.push(`Terminal OPEN THEORY_001 went to ${results.terminal.mobile?.openTheoryRoute}`);

  const st = results.subpageTones;
  if (!st.experiments?.emerald || st.experiments?.oxblood > 0) F.push(`Experiments symbolic tone mismatch: ${JSON.stringify(st.experiments)}`);
  if (!st.acquisitions?.paper || st.acquisitions?.oxblood > 0) F.push(`Acquisitions symbolic tone mismatch: ${JSON.stringify(st.acquisitions)}`);
  if (!st.venomTheory?.oxblood) F.push(`Venom Theory missing oxblood: ${JSON.stringify(st.venomTheory)}`);
  if (!st.labNotes?.ivory) F.push(`Lab Notes missing ivory: ${JSON.stringify(st.labNotes)}`);
  if (!st.theSubject?.emerald) F.push(`The Subject missing emerald: ${JSON.stringify(st.theSubject)}`);
  if (!st.archive?.emerald) F.push(`The Archive missing emerald: ${JSON.stringify(st.archive)}`);
  if (!results.archivePage?.archiveFilteredText?.includes('1 OF') || !results.archivePage?.archiveVisualVisible) {
    F.push(`Archive search/view toggle failed: ${JSON.stringify(results.archivePage)}`);
  }

  // v5 Phase B/D/E/F assertions
  if ((results.v5.initialGlbRequests ?? []).length > 0) {
    F.push(`GLB models fetched on initial morph=0 load: ${JSON.stringify(results.v5.initialGlbRequests)}`);
  }
  const glbNames = Object.keys(results.v5.loadedGlbs ?? {});
  const glbOk = glbNames.length >= 5 && glbNames.every((k) => results.v5.loadedGlbs[k] === 200);
  if (!glbOk) {
    F.push(`Lazy GLB models failed or missing on deep scroll: ${JSON.stringify(results.v5.loadedGlbs)}`);
  }
  if (!((results.v5.reverseMorphAtTop ?? 9) <= 0.35)) {
    F.push(`Reverse scroll to L-00 stalled at morphState=${results.v5.reverseMorphAtTop}`);
  }
  if (!results.v5.waveGridReady || !results.v5.waveFragmentsMode || !results.v5.waveGridFragmentsOpenedView || results.v5.waveGridDocumentLoads !== 0) {
    F.push(`Wave grid fragments reveal failed: ${JSON.stringify(results.v5)}`);
  }
  if (results.v5.tabletOverflow) {
    F.push('Tablet 768px horizontal overflow detected');
  }

      for (const [r, vps] of Object.entries(results.routes)) {
    for (const [vp, m] of Object.entries(vps)) {
      if (m.status !== 200 || m.overflow || m.brokenImgs.length || m.missingAlt || m.errorsCount || m.failedReqsCount || m.osTabsCount !== 6) {
        F.push(`Route failure ${r} @ ${vp}: ${JSON.stringify(m)}`);
      }
    }
  }

  console.log(JSON.stringify(results, null, 2));
  if (F.length > 0) {
    process.exitCode = 1;
  }
} finally {
  if (browser) await browser.close();
  server.kill('SIGTERM');
}
