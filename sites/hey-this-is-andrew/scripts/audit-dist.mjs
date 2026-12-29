#!/usr/bin/env node
/**
 * scripts/audit-dist.mjs: checks the BUILT site (run after `npm run build`).
 *
 *   npm run test:dist
 *
 * Every page must carry the same chrome and head (defect 36), and the brand
 * and link rules must hold on every page:
 *   - exactly one site header, one footer, one <h1> (screen-reader only on /links/), the favicon set,
 *     a <title> carrying HEY_THISISANDREW, a description, a canonical
 *   - dark theme shipped on <html>; no theme toggle rendered
 *   - no double-underscore wordmark, no em dash in visible text
 *   - no Instagram CDN URL anywhere (photos are self-hosted)
 *   - every internal link and image resolves to a built file
 *   - every target="_blank" link has rel="noopener"
 *   - no dead anchors: every internal link with a #fragment points at a page
 *     that has an element with that id
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Extract candidate URLs from an HTML `srcset` attribute per the HTML Living Standard.
 * Commas inside URLs (such as Cloudinary/Substack CDN transform segments) are preserved;
 * only trailing commas on descriptorless URLs or unparenthesized commas in descriptors separate candidates.
 */
export function parseSrcsetUrls(srcset) {
  const input = String(srcset || '');
  const urls = [];
  const isSpace = (ch) => ch === ' ' || ch === '\t' || ch === '\n' || ch === '\f' || ch === '\r';
  let pos = 0;

  while (pos < input.length) {
    while (pos < input.length && (isSpace(input[pos]) || input[pos] === ',')) pos += 1;
    if (pos >= input.length) break;

    const start = pos;
    while (pos < input.length && !isSpace(input[pos])) pos += 1;
    const rawUrl = input.slice(start, pos);

    if (rawUrl.endsWith(',')) {
      const cleaned = rawUrl.replace(/,+$/, '');
      if (cleaned) urls.push(cleaned);
      continue;
    }

    if (rawUrl) urls.push(rawUrl);

    let parens = 0;
    while (pos < input.length) {
      const ch = input[pos];
      if (ch === '(') parens += 1;
      else if (ch === ')' && parens > 0) parens -= 1;
      else if (ch === ',' && parens === 0) {
        pos += 1;
        break;
      }
      pos += 1;
    }
  }

  return urls;
}

function runAudit() {
const dist = path.resolve(process.argv[2] || 'dist');
const base = (process.env.BASE_PATH || process.env.ASTRO_BASE || '/').replace(/\/?$/, '/');
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const pages = walk(dist).filter((f) => f.endsWith('.html'));
const failures = [];
const fail = (page, msg) => failures.push(`${path.relative(dist, page)}: ${msg}`);

const count = (html, re) => (html.match(re) || []).length;
const visibleText = (html) =>
  html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<[^>]+>/g, ' ');

const idCache = new Map();
function idsOf(file) {
  if (!idCache.has(file)) {
    const html = fs.readFileSync(file, 'utf8');
    idCache.set(file, new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1])));
  }
  return idCache.get(file);
}
function pageFile(url, fromPage) {
  let u = url.split('#')[0].split('?')[0];
  if (!u) return fromPage;
  if (!u.startsWith(base)) return null;
  u = decodeURIComponent(u.slice(base.length));
  const p = path.join(dist, u);
  if (fs.existsSync(p) && fs.statSync(p).isFile()) return p.endsWith('.html') ? p : null;
  if (fs.existsSync(path.join(p, 'index.html'))) return path.join(p, 'index.html');
  return null;
}

function resolveLocal(url) {
  let u = url.split('#')[0].split('?')[0];
  if (!u) return true;
  if (!u.startsWith(base)) return false;
  u = decodeURIComponent(u.slice(base.length));
  const p = path.join(dist, u);
  return fs.existsSync(p) && fs.statSync(p).isFile() ? true : fs.existsSync(path.join(p, 'index.html')) || fs.existsSync(p + '.html');
}

for (const page of pages) {
  const raw = fs.readFileSync(page, 'utf8');
  // Redirect stubs (Astro `redirects`) are not pages: check only the target.
  if (/<meta http-equiv="refresh"/i.test(raw)) {
    const to = (raw.match(/content="\d+;\s*url=([^"]+)"/i) || [])[1];
    if (!to || !resolveLocal(to)) fail(page, `redirect to a missing page: ${to}`);
    continue;
  }
  // Attribute scans ignore inline scripts (their regexes look like markup).
  const html = raw.replace(/<script\b(?![^>]*type="application\/(?:ld\+)?json")[^>]*>[\s\S]*?<\/script>/gi, '<script></script>');
  const relPage = path.relative(dist, page);
  const bioPage = relPage === 'links/index.html';
  const standaloneSheet = relPage === 'media-kit/index.html' || relPage === 'press/kit/index.html';
  const chromeCount = bioPage || standaloneSheet ? 0 : 1;
  if (count(html, /<header[^>]*class="[^"]*site-nav/g) !== chromeCount) fail(page, 'unexpected site header count');
  if (count(html, /<footer[^>]*class="[^"]*site-footer/g) !== chromeCount) fail(page, 'unexpected site footer count');
  if (bioPage && !html.includes('data-layout="bio"')) fail(page, 'links page lacks its bio layout');
  if (standaloneSheet) {
    if (!html.includes('data-layout="one-sheet"')) fail(page, 'one-sheet lacks data-layout="one-sheet"');
    if (!/href="[^"]*\/downloads\/hey-this-is-andrew-(?:media|press)-kit\.pdf"/.test(html)) {
      fail(page, 'one-sheet missing local PDF download link');
    }
  }
  const personalLogos = [...html.matchAll(/<img\b[^>]*alt="HEY_THISISANDREW"[^>]*>/g)];
  if (personalLogos.length === 0) fail(page, 'missing personal-brand logo');
  // The links page shows its logo exactly once (the profile QR button).
  if (bioPage && personalLogos.length !== 1) fail(page, `links page logo count = ${personalLogos.length}`);
  if (bioPage && html.includes('id="scroll-progress"')) fail(page, 'links page renders the scroll progress bar');
  for (const [logo] of personalLogos) {
    if (!/src="[^"]*\/hey-thisisandrew\.[^"]+\.png"/.test(logo)) fail(page, 'personal logo does not use approved artwork');
  }
  // Every page has exactly one h1. The links page's is screen-reader only
  // (owner's call, 2026-11-19): the visible name heading stays removed
  // from the bio page (2026-11-11), the h1 is for assistive tech and SEO.
  if (count(html, /<h1[\s>]/g) !== 1) fail(page, `h1 count = ${count(html, /<h1[\s>]/g)}`);
  if (bioPage && !/<h1[^>]*class="[^"]*\bvh\b/.test(html)) fail(page, 'links page h1 is not screen-reader only');
  if (!/<html[^>]*data-theme="dark"/.test(html)) fail(page, 'html not data-theme="dark"');
  if (/id="nav-theme-toggle"/.test(html)) fail(page, 'theme toggle rendered');
  for (const icon of ['favicon.ico', 'favicon.svg', 'favicon-32.png', 'apple-touch-icon.png']) {
    if (!html.includes(`${base}${icon}`)) fail(page, `missing ${icon} link`);
  }
  const title = (html.match(/<title>([^<]*)<\/title>/) || [])[1] || '';
  if (!title.includes('HEY_THISISANDREW')) fail(page, `title lacks wordmark: "${title}"`);
  if (!/<meta name="description" content="[^"]+"/.test(html)) fail(page, 'missing meta description');
  if (!/<link rel="canonical" href="https:\/\/[^"]+"/.test(html)) fail(page, 'missing canonical');
  if (/HEY__|(^|[^Y])_THISISANDREW/.test(visibleText(html))) fail(page, 'double-underscore wordmark');
  if (/—/.test(visibleText(html))) fail(page, 'em dash in visible text');
  if (/cdninstagram\.com|fbcdn\.net/.test(html)) fail(page, 'Instagram CDN URL in page');
  for (const m of html.matchAll(/<a\b[^>]*target="_blank"[^>]*>/g)) {
    if (!/rel="[^"]*noopener/.test(m[0])) fail(page, `target=_blank without noopener: ${m[0].slice(0, 80)}`);
  }
  for (const m of html.matchAll(/\s(href|src)="([^"]+)"/g)) {
    const url = m[2];
    if (/^(https?:|mailto:|tel:|data:|#|javascript:)/.test(url) || url.startsWith('//')) continue;
    if (!resolveLocal(url)) fail(page, `broken ${m[1]}: ${url}`);
  }

  for (const m of html.matchAll(/\shref="([^"]*#[^"]+)"/g)) {
    const url = m[1];
    if (/^(https?:|mailto:|tel:)/.test(url)) continue;
    const frag = decodeURIComponent(url.split('#')[1]);
    if (!frag || frag === 'top') continue;
    const file = pageFile(url, page);
    if (!file) continue; // broken page links are reported above
    if (!idsOf(file).has(frag)) fail(page, `dead anchor: ${url}`);
  }

  // Check dropdowns DOM order vs page sections
  // Only the dropdown for the current page (e.g. Home dropdown on Home page).
  // To keep it simple: the dropdown lists anchors on its own page, in exact order.
  // Actually, let's just find the dropdown that corresponds to this page.
  // We can look for .nav-link with aria-current="page" and check its dropdown.
  const currentPageItemRegex = /<a[^>]*aria-current="page"[^>]*>([\s\S]*?)<\/li>/g;
  const currentItemMatch = [...html.matchAll(currentPageItemRegex)][0];
  if (currentItemMatch) {
    const dropdownHtml = (currentItemMatch[1].match(/<ul class="dropdown-list">([\s\S]*?)<\/ul>/) || [])[1];
    if (dropdownHtml) {
      const dropLinks = [...dropdownHtml.matchAll(/href="([^"]+)"/g)].map(m => m[1]);
      const sectionIds = [...html.matchAll(/<section[^>]+id="([^"]+)"/g)].map(m => m[1]);
      let expectedIndex = 0;
      for (const link of dropLinks) {
        if (link.startsWith('http')) continue; // Skip external (like Amazon)
        const hash = link.split('#')[1];
        if (!hash) continue;
        const foundIndex = sectionIds.indexOf(hash);
        if (foundIndex === -1) {
          fail(page, `dropdown link ${link} not found on page`);
        } else if (foundIndex < expectedIndex) {
          fail(page, `dropdown link ${link} is out of DOM order`);
        } else {
          expectedIndex = foundIndex;
        }
      }
    }
  }


  
  for (const m of html.matchAll(/<iframe\b[^>]*>/g)) {
    const iframe = m[0];
    const srcMatch = iframe.match(/\bsrc="([^"]*)"/);
    if (srcMatch && srcMatch[1] === "") {
      fail(page, 'iframe has empty src');
    }
  }

  const isHomepage = page.endsWith('index.html') && path.dirname(page) === dist;
  if (isHomepage) {
    const mainHtml = (html.match(/<main[^>]*>([\s\S]*?)<\/main>/i) || [])[1];
    if (mainHtml) {
      const mainLinks = [...mainHtml.matchAll(/href="([^"]+)"/g)].map(m => m[1]);
      for (const link of mainLinks) {
        if (!link.startsWith('http') && !link.startsWith('#') && !link.startsWith(base + '#')) {
          const allowed = [base + 'about/', base + 'about/#press', base + 'gear/', base + 'latest/', base + 'rss.xml', base + 'work-with-me/', base + 'work-with-me/design/', base + 'resume/', base + 'ugc/', base + 'shorts/'];
          // Explore and hero SpotlightBar link to Build/Writing and hosted articles.
          const isBuildRow = link === base + 'build/' || link.startsWith(base + 'build/#');
          const isWriting = link === base + 'writing/' || link.startsWith(base + 'writing/');
          // The Gear carousel's cards open their section on /gear/
          // (GearCarousel.astro); /gear/ also opens an item a link names.
          const isGearItem = link.startsWith(base + 'gear/#');
          // The UGC strip opens its group on /ugc/.
          const isUgc = link.startsWith(base + 'ugc/#');
          // The Capture Create Caffeinate and BE Unconventional HQ cards open their brand hub pages.
          const isCcc = link.startsWith(base + 'ccc/');
          const isBrands = link.startsWith(base + 'brands/');
          if (!allowed.includes(link) && !isBuildRow && !isWriting && !isGearItem && !isUgc && !isCcc && !isBrands && !link.startsWith('mailto:')) {
            fail(page, 'homepage main link to another internal page not allowed: ' + link);
          }
        }
      }
    }
  }

  
  for (const m of html.matchAll(/<[^>]+aria-hidden="true"[^>]*>([\s\S]*?)<\/\w+>/g)) {
    const hiddenContent = m[1];
    const focusableRegex = /<(a|button|input|select|textarea|summary)\b[^>]*>/gi;
    for (const fm of hiddenContent.matchAll(focusableRegex)) {
      if (!/\btabindex="-1"/.test(fm[0]) && !/\binert\b/.test(fm[0]) && !/\bdisabled\b/.test(fm[0])) {
        fail(page, 'focusable element inside aria-hidden missing tabindex="-1" or inert: ' + fm[0]);
      }
    }
  }

  for (const m of html.matchAll(/<img\b[^>]*>/g)) {
    const img = m[0];
    if (!/\balt\b/.test(img)) {
      fail(page, 'img missing alt attribute');
    } else {
      const altMatch = img.match(/\balt="([^"]*)"/);
      if (altMatch) {
        const alt = altMatch[1];
        // Real alt text is wanted (Andrew, 2026-11): describe the shot plainly.
        // Empty is fine for decoration. Never "image of" / "photo of".
        if (/^(an? )?(image|photo|picture) of\b/i.test(alt)) {
          fail(page, `img alt should describe the shot, not say "image of": "${alt}"`);
        }
      } else {
        // boolean alt attribute without equals, perfectly fine and means empty string
      }
    }
  }

  for (const m of html.matchAll(/\ssrcset="([^"]+)"/g)) {
    for (const url of parseSrcsetUrls(m[1])) {
      if (url && !/^https?:/.test(url) && !resolveLocal(url)) fail(page, `broken srcset: ${url}`);
    }
  }
}

// The local CMS is dev only (@andrew/local-cms): no page, no API code, no
// trace of it may reach the built site.
const walkAll = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walkAll(path.join(d, e.name)) : [path.join(d, e.name)]));
for (const file of walkAll(dist)) {
  if (/local-cms/i.test(path.relative(dist, file))) fail(file, 'local CMS file in the build');
  else if (/preview\//i.test(path.relative(dist, file))) fail(file, 'preview directory in the build');
  else if (/\.(html|js|mjs|json|xml)$/.test(file) && /local-cms|andrew\/local-cms/.test(fs.readFileSync(file, 'utf8'))) fail(file, 'local CMS code in the build');
}

console.log(`audit-dist: ${pages.length} pages checked.`);
if (failures.length) {
  console.error(failures.map((f) => `  FAIL ${f}`).join('\n'));
  process.exit(1);
}
console.log('audit-dist: ok');
}

const isDirectRun =
  Boolean(process.argv[1]) &&
  fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url));
if (isDirectRun) {
  runAudit();
}
