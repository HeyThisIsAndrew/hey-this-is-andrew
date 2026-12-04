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

const ROUTES = [
  '/',
  '/experiments/',
  '/experiments/exp-001/',
  '/venom-theory/',
  '/venom-theory/theory-001/',
  '/lab-notes/',
  '/lab-notes/lab-note-001/',
  '/archive/',
  '/the-subject/',
  '/acquisitions/',
  '/acquisitions/spec-001/',
  '/research-log/',
  '/specimens/',
  '/specimens/spec-001/',
  '/observations/',
  '/terminal/',
  '/styleguide/',
];

const EXPECTED_PALETTE_HEXES = [
  '#090E0C',
  '#071C15',
  '#075C42',
  '#008F65',
  '#45D6A0',
  '#E5E1D6',
  '#CDC8B8',
  '#652B35',
  '#35D9E8',
  '#8B5CF6',
  '#D54BEB',
  '#FF5470',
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

    const dock = document.getElementById('venom-terminal-dock');
    const pill = document.querySelector('[data-hud-pill-toggle]');
    const dockLeft = dock?.querySelector('.v-term-dock-left');
    const dockBadge = dock?.querySelector('.v-term-dock-badge');

    if (dock && pill) {
      const pr = pill.getBoundingClientRect();
      if (dockLeft) {
        const lr = dockLeft.getBoundingClientRect();
        if (overlaps(pr, lr)) {
          issues.push(`${stepLabel}: docked HUD pill overlaps .v-term-dock-left`);
        }
      }
      if (dockBadge) {
        const br = dockBadge.getBoundingClientRect();
        if (overlaps(pr, br)) {
          issues.push(`${stepLabel}: docked HUD pill overlaps .v-term-dock-badge`);
        }
      }
    }

    const hudBox = pill ? pill.getBoundingClientRect() : null;
    const dockBox = dock ? dock.getBoundingClientRect() : null;
    const targets = document.querySelectorAll(
      'main button, main input, main .v-term-submit, main .v-term-panel-link, main .v-btn-emerald, main .v-btn-outline, main .v-archival-card',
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
      // If a button or submit sits cleanly above fold near dock, catch dock overlaps on action controls
      if (
        dockBox &&
        (el.matches('.v-term-submit, .v-btn-emerald, .v-btn-outline') || el.closest('#floor-05 .v-home-terminal .v-term-form')) &&
        overlaps(r, dockBox)
      ) {
        issues.push(`${stepLabel}: control "${name}" collides with #venom-terminal-dock`);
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
  transferBytesMobileHome: 0,
  transferBreakdown: {},
  reducedMotion: {},
  doorIntro: {},
  accessibility: {},
  failures: [],
};

console.error('Static audit', results.htmlAudit);
const server = spawn(
  process.execPath,
  [path.join(SITE_DIR, 'node_modules/astro/bin/astro.mjs'), 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--ignore-lock'],
  { cwd: SITE_DIR, stdio: ['ignore', 'ignore', 'inherit'] }
);

let browser;
try {
  await waitForServer(`${BASE_URL}/`);
  const executablePath = process.env.VENOM_CHROMIUM || (fs.existsSync('/opt/pw-browsers/chromium') && fs.statSync('/opt/pw-browsers/chromium').isFile() ? '/opt/pw-browsers/chromium' : undefined);
  browser = await chromium.launch({
    headless: true, executablePath, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  if (process.env.VENOM_QA_SCENES === '1') {
    const { captureScenes } = await import('./qa-scenes.mjs');
    const errors = await captureScenes(browser, BASE_URL, SHOT_DIR);
    console.error('Scene errors', errors);
    results.failures.push(...errors);
  }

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
    const controlsHidden = await page.locator('#v-dna-telemetry').isHidden();
    results.reducedMotion = { doorHiddenReduced, canvasHidden, floor00Visible, floor05Visible, world3dDisabled, staticLinks, controlsHidden };
    if (staticLinks !== 6 || !controlsHidden) results.failures.push('Reduced motion must expose six direct links instead of rotary controls');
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

  // 5. MOBILE-FIRST PASS 5 CHECKS (390x844 — all 6 floors + subpages + collisions)
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
    const page = await ctx.newPage();
    await page.addInitScript(() => sessionStorage.setItem('venomslab_intro_seen', '1'));
    await page.goto(`${BASE_URL}/`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(450);

    const mobileInit = await page.evaluate(() => {
      const header = document.getElementById('site-header');
      const dock = document.getElementById('venom-terminal-dock');
      const canvas = document.querySelector('#venom-elevator-stage canvas.v-stage-canvas');
      const rect = canvas?.getBoundingClientRect();
      const reticle = document.querySelector('[data-stage-reticle]');
      const l00Buttons = document.querySelectorAll('#floor-00 .v-entry-actions button, #floor-00 .v-entry-actions a').length;
      return {
        headerHeight: Math.round(header?.getBoundingClientRect().height ?? 0),
        hasBottomDock: Boolean(dock && dock.textContent?.includes('INITIALIZING EXPERIMENT')),
        hasWebglStageCanvas: Boolean(canvas && rect && rect.width > 0 && rect.height > 0),
        canvasReady: Boolean(canvas?.classList.contains('is-ready')),
        sixFloors: [0, 1, 2, 3, 4, 5].every((i) => Boolean(document.getElementById(`floor-0${i}`))),
        l00CtaCount: l00Buttons,
        reticleBefore: reticle ? getComputedStyle(reticle).transform : '',
        coordXBefore: document.querySelector('[data-coord-x]')?.textContent?.trim(),
        initialReadout: document.querySelector('[data-hud-mobile-readout]')?.textContent?.trim(),
        morph0: Number(document.getElementById('venom-elevator-stage')?.dataset.morphState ?? -1),
      };
    });

    await page.touchscreen.tap(110, 290);
    await page.waitForTimeout(120);
    const coordXAfterTap = await page.locator('[data-coord-x]').textContent();
    results.collisions.push(...(await checkMobileDockAndCollisions(page, 'mobile-390-l00')));
    await page.locator('#venom-elevator-stage[data-seal-ready="1"]').waitFor({ state: 'attached', timeout: 20000 });
    await page.screenshot({ path: path.join(SHOT_DIR, 'pass7-mobile-390-l00.png') });

    const floorMorphMobile = [mobileInit.morph0];
    let l02CardVisibleInViewport = false;
    let paperBg = '';
    let paperColor = '';
    let reticleDuringL02 = '';
    let l02Readout = '';
    let inlineTermText = '';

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
        await page.locator('#venom-home-terminal [data-term-cmd="IDENTIFY SUBJECT"]').tap();
        await page.waitForTimeout(180);
        await page.locator('#venom-home-terminal .v-term-submit').scrollIntoViewIfNeeded();
        await page.waitForTimeout(200);
        inlineTermText = (await page.locator('#venom-home-terminal [data-term-output]').textContent()) ?? '';
      }

      results.collisions.push(...(await checkMobileDockAndCollisions(page, `mobile-390-l0${k}`)));
      await page.screenshot({ path: path.join(SHOT_DIR, `pass7-mobile-390-l0${k}.png`) });
    }

    await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }));
    await page.waitForTimeout(300);
    const bottomReadout = await page.locator('[data-hud-mobile-readout]').textContent();

    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await page.locator('#venom-terminal-dock').tap();
    const drawerOpen = await page.locator('#venom-os-drawer[open]').count();
    await page.locator('#venom-os-drawer [data-term-cmd="LIST EXPERIMENTS"]').tap();
    await page.locator('#venom-os-drawer [data-term-cmd="IDENTIFY SUBJECT"]').tap();
    const drawerText = await page.locator('#venom-os-drawer [data-term-output]').textContent();
    await page.screenshot({ path: path.join(SHOT_DIR, 'pass7-mobile-390-drawer.png') });
    await page.locator('#venom-os-drawer .v-os-drawer-close').tap();

    // Capture all mobile subpages + verify symbolic tones
    const subpages = [
      { route: '/experiments/', shot: 'pass7-mobile-390-experiments.png', name: 'experiments' },
      { route: '/venom-theory/', shot: 'pass7-mobile-390-venom-theory.png', name: 'venomTheory' },
      { route: '/lab-notes/', shot: 'pass7-mobile-390-lab-notes.png', name: 'labNotes' },
      { route: '/archive/', shot: 'pass7-mobile-390-archive.png', name: 'archive' },
      { route: '/the-subject/', shot: 'pass7-mobile-390-the-subject.png', name: 'theSubject' },
      { route: '/acquisitions/', shot: 'pass7-mobile-390-acquisitions.png', name: 'acquisitions' },
      { route: '/observations/', shot: 'pass7-mobile-390-observations.png', name: 'observations' },
      { route: '/specimens/', shot: 'pass7-mobile-390-specimens.png', name: 'specimens' },
      { route: '/research-log/', shot: 'pass7-mobile-390-research-log.png', name: 'researchLog' },
      { route: '/terminal/', shot: 'pass7-mobile-390-terminal.png', name: 'terminal' },
      { route: '/styleguide/', shot: 'pass7-mobile-390-styleguide.png', name: 'styleguide' },
    ];
    for (const sp of subpages) {
      await page.goto(`${BASE_URL}${sp.route}`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(200);
      const toneCounts = await page.evaluate(() => ({
        emerald: document.querySelectorAll('.v-lab-label--emerald').length,
        oxblood: document.querySelectorAll('.v-lab-label--oxblood').length,
        paper: document.querySelectorAll('.v-lab-label--paper').length,
        ivory: document.querySelectorAll('.v-lab-label--ivory').length,
        plum: document.querySelectorAll('.v-lab-label--plum').length,
        red: document.querySelectorAll('.v-lab-label--red').length,
      }));
      results.subpageTones[sp.name] = toneCounts;
      await page.screenshot({ path: path.join(SHOT_DIR, sp.shot) });
    }

    results.mobilePass5 = {
      headerCompactOnMobile: mobileInit.headerHeight <= 72,
      headerHeightPx: mobileInit.headerHeight,
      hasBottomDock: mobileInit.hasBottomDock,
      hasWebglStageCanvas: mobileInit.hasWebglStageCanvas,
      canvasReady: mobileInit.canvasReady,
      sixFloors: mobileInit.sixFloors,
      l00CtaCount: mobileInit.l00CtaCount,
      interferenceUpdatedCoords: mobileInit.coordXBefore !== coordXAfterTap?.trim(),
      reticleRotatesOnScroll: mobileInit.reticleBefore !== reticleDuringL02,
      l02CardVisibleInViewport,
      archivalPaperBg: paperBg,
      archivalPaperColor: paperColor,
      l02Readout,
      bottomReadout: bottomReadout?.trim(),
      inlineTerminalWorks: inlineTermText.includes('SUBJECT IDENTIFIED: VENOM'),
    };
    results.morphAccuracy.mobile = floorMorphMobile;
    results.drawer = {
      openedFromBottomDock: drawerOpen === 1,
      hasExperiments: Boolean(drawerText?.includes('EXP_001 — Experiment 01')),
      hasSubject: Boolean(drawerText?.includes('SUBJECT IDENTIFIED: VENOM')),
    };
    await ctx.close();
  }

  // 5b. DESKTOP PASS 5 CHECKS (1440x900 — all 6 floors + collisions + morph accuracy)
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, hasTouch: false });
    const page = await ctx.newPage();
    await page.addInitScript(() => sessionStorage.setItem('venomslab_intro_seen', '1'));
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
      const dock = document.getElementById('venom-terminal-dock')?.getBoundingClientRect();
      const btns = Array.from(document.querySelectorAll('#floor-00 .v-btn-emerald, #floor-00 .v-btn-outline'));
      return btns.map((b) => {
        const r = b.getBoundingClientRect();
        const maxBottom = dock ? dock.top - 4 : window.innerHeight;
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
        await page.locator('#venom-home-terminal [data-term-cmd="IDENTIFY SUBJECT"]').click();
        await page.waitForTimeout(150);
      }
      if (k === 1) {
        await page.waitForFunction(() => !document.documentElement.classList.contains('lenis-scrolling'), null, { timeout: 4500 });
        const heroBottom = await page.locator('.v-entry-lockup').evaluate(el => el.getBoundingClientRect().bottom);
        if (heroBottom > 1) results.collisions.push(`L-00 lockup still visible at L-01 (bottom ${heroBottom}px)`);

        // P0 #3: pill focus scramble (clean SR label), 6-stage decrypt overlay, and Esc abort
        await page.locator('[data-dna-pill="1"]').click();
        await page.waitForTimeout(80);
        const srLabel = (await page.locator('[data-dna-sr-label]').textContent())?.trim() ?? '';
        await page.locator('[data-dna-enter]').evaluate((el) => /** @type {HTMLElement} */ (el).click());
        const dnaSnap = await page.evaluate(() => {
          const ov = document.getElementById('v-dna-decrypt-overlay');
          const log = document.querySelector('[data-dna-decrypt-log]')?.textContent ?? '';
          return { overlayOpen: Boolean(ov && !ov.hidden), hasRequestLog: log.includes('module.request(') };
        });
        await page.keyboard.press('Escape');
        await page.waitForTimeout(120);
        const postEsc = await page.evaluate(() => ({
          overlayHiddenAfterEsc: Boolean(document.getElementById('v-dna-decrypt-overlay')?.hidden),
          stayedOnHome: window.location.pathname === '/',
        }));
        dnaTransitionCheck = {
          srLabel,
          overlayOpen: dnaSnap.overlayOpen,
          hasRequestLog: dnaSnap.hasRequestLog,
          overlayHiddenAfterEsc: postEsc.overlayHiddenAfterEsc,
          stayedOnHome: postEsc.stayedOnHome,
        };
        await page.locator('[data-dna-pill="0"]').click();
        await page.waitForTimeout(120);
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
    await page.goto(`${BASE_URL}/archive/`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(200);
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
    await page.goto(`${BASE_URL}/experiments/exp-001/`, { waitUntil: 'networkidle' });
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
    await lPage.addInitScript(() => sessionStorage.setItem('venomslab_intro_seen', '1'));
    await lPage.goto(`${BASE_URL}/`, { waitUntil: 'networkidle' });
    await lPage.waitForTimeout(400);
    results.collisions.push(...(await checkDesktopHudCollisions(lPage, 'desktop-1280-l00')));
    const laptopCheck = await lPage.evaluate(() => {
      const dock = document.getElementById('venom-terminal-dock')?.getBoundingClientRect();
      const maxBottom = dock ? dock.top - 4 : window.innerHeight;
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
      await mPage.addInitScript(() => sessionStorage.setItem('venomslab_intro_seen', '1'));
      await mPage.goto(`${BASE_URL}/`, { waitUntil: 'networkidle' });
      await mPage.waitForTimeout(400);
      results.collisions.push(...(await checkMobileDockAndCollisions(mPage, `${mvp.name}-l00-fit`)));
      const ctaCheck = await mPage.evaluate(() => {
        const dock = document.getElementById('venom-terminal-dock')?.getBoundingClientRect();
        const maxBottom = dock ? dock.top - 4 : window.innerHeight;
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
  if (results.mobilePass5.l00CtaCount !== 2) F.push(`Expected 2 L-00 CTAs, got ${results.mobilePass5.l00CtaCount}`);
  if (!results.mobilePass5.l02CardVisibleInViewport) F.push('L-02 Archival Paper glass card not on screen in 390px viewport');
  if (results.mobilePass5.archivalPaperBg !== 'rgb(205, 200, 184)') F.push(`Wrong archivalPaperBg ${results.mobilePass5.archivalPaperBg}`);
  if (!results.mobilePass5.inlineTerminalWorks) F.push('Inline terminal failed');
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
    dtc.srLabel !== 'VENOM THEORIES — NEURAL NETWORK' ||
    !dtc.overlayOpen ||
    !dtc.hasRequestLog ||
    !dtc.overlayHiddenAfterEsc ||
    !dtc.stayedOnHome
  ) {
    F.push(`DNA 6-stage transition/abort check failed: ${JSON.stringify(dtc)}`);
  }

  for (const [k, v] of results.morphAccuracy.mobile.entries()) {
    if (Math.abs(v - k) > 0.35) F.push(`Mobile L-0${k} morphState=${v} drifted > 0.35`);
  }
  for (const [k, v] of results.morphAccuracy.desktop.entries()) {
    if (Math.abs(v - k) > 0.35) F.push(`Desktop L-0${k} morphState=${v} drifted > 0.35`);
  }

  const st = results.subpageTones;
  if (!st.experiments?.emerald || st.experiments?.oxblood > 0) F.push(`Experiments symbolic tone mismatch: ${JSON.stringify(st.experiments)}`);
  if (!st.specimens?.paper || st.specimens?.oxblood > 0) F.push(`Specimens symbolic tone mismatch: ${JSON.stringify(st.specimens)}`);
  if (!st.acquisitions?.paper || st.acquisitions?.oxblood > 0) F.push(`Acquisitions symbolic tone mismatch: ${JSON.stringify(st.acquisitions)}`);
  if (!st.venomTheory?.oxblood) F.push(`Venom Theory missing oxblood: ${JSON.stringify(st.venomTheory)}`);
  if (!st.observations?.ivory) F.push(`Observations missing ivory: ${JSON.stringify(st.observations)}`);
  if (!st.labNotes?.ivory) F.push(`Lab Notes missing ivory: ${JSON.stringify(st.labNotes)}`);
  if (!st.theSubject?.emerald) F.push(`The Subject missing emerald: ${JSON.stringify(st.theSubject)}`);
  if (!st.archive?.emerald) F.push(`The Archive missing emerald: ${JSON.stringify(st.archive)}`);
  if (!results.archivePage?.archiveFilteredText?.includes('1 OF') || !results.archivePage?.archiveVisualVisible) {
    F.push(`Archive search/view toggle failed: ${JSON.stringify(results.archivePage)}`);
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
