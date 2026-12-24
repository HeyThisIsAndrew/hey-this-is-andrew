import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const uiDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(fs.readFileSync(path.join(uiDir, 'package.json'), 'utf8'));
const read = (rel) => fs.readFileSync(path.join(uiDir, rel), 'utf8');

const NEW_EXPORTS = [
  ['./VideoCard.astro', './src/VideoCard.astro'],
  ['./CinematicPlayMark.astro', './src/CinematicPlayMark.astro'],
  ['./ShortsOverlay.astro', './src/ShortsOverlay.astro'],
  ['./scripts/inline-player.ts', './src/scripts/inline-player.ts'],
  ['./scripts/youtube-start.ts', './src/scripts/youtube-start.ts'],
];

for (const [subpath, target] of NEW_EXPORTS) {
  test(`exports ${subpath} -> ${target}`, () => {
    assert.equal(pkg.exports[subpath], target);
    assert.ok(fs.existsSync(path.join(uiDir, target)));
  });
}

test('new video components are token-driven, zero HQ red, zero em dashes', () => {
  for (const rel of ['src/VideoCard.astro', 'src/CinematicPlayMark.astro', 'src/ShortsOverlay.astro']) {
    const src = read(rel);
    assert.doesNotMatch(src, /#cc0000|204,\s*0,\s*0|#ef4444/i, `${rel} must not hardcode HQ red`);
    assert.doesNotMatch(src, /\u2014/, `${rel} must not contain em dashes`);
    assert.match(src, /var\(--/, `${rel} must read @andrew/tokens`);
  }
});

test('ShortsOverlay and inline-player satisfy Hard Rules 3 & 4', () => {
  const shorts = read('src/ShortsOverlay.astro');
  const player = read('src/scripts/inline-player.ts');
  const glowIdx = shorts.indexOf('class="short-dialog-glow"');
  const frameIdx = shorts.indexOf('class="short-dialog-frame"');
  assert.ok(glowIdx > -1 && frameIdx > glowIdx, 'short-dialog-glow must sit outside/before short-dialog-frame as a sibling');
  assert.match(player, /frame\.src\s*=\s*'about:blank'/);
  assert.doesNotMatch(player, /[?&]autoplay=1/);
  assert.match(player, /astro:before-swap/);
});

test('VideoCard never nests interactive <a> inside <button>', () => {
  const src = read('src/VideoCard.astro');
  const template = src.slice(src.indexOf('---', 3) + 3, src.indexOf('<style>'));
  const buttonMatches = template.match(/<button[\s\S]*?<\/button>/g) || [];
  assert.ok(buttonMatches.length > 0);
  for (const btn of buttonMatches) {
    assert.doesNotMatch(btn, /<a\b/);
  }
});

test('CommandPalette removes HQ logo, timezone, and scroll lock leaks', () => {
  const src = read('src/CommandPalette.astro');
  const noComments = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  assert.doesNotMatch(noComments, /logo-mark\.webp/);
  assert.ok(!fs.existsSync(path.join(uiDir, 'src/assets/logo-mark.webp')));
  assert.doesNotMatch(noComments, /America\/Los_Angeles/);
  assert.doesNotMatch(noComments, /__hqScrollLock/);
  assert.doesNotMatch(noComments, /rgba\(204,\s*0,\s*0/);
});

test('PhotoElevator removes CCC default copy and warms downward reels', () => {
  const src = read('src/PhotoElevator.astro');
  assert.doesNotMatch(src, /Capture Create Caffeinate|Bar and beverage/);
  assert.match(src, /setAttribute\('loading',\s*'eager'\)/);
  assert.match(src, /rootMargin:\s*'1200px 0px'/);
  assert.match(src, /isSeedTile/);
});

test('BrandAccordion lifts 3-line clamp in fullscreen caption view', () => {
  const src = read('src/BrandAccordion.astro');
  assert.match(src, /\.bacc-viewport\.is-fill \.bacc-caption \.bacc-headline\s*\{[^}]*-webkit-line-clamp:\s*unset/);
  assert.match(src, /\.bacc-caption \.bacc-headline\s*\{[^}]*-webkit-line-clamp:\s*unset/);
});

test('Nav defaults to 3-zone 4K masthead-centered layout with inert drawer and Escape close', () => {
  const src = read('src/Nav.astro');
  assert.match(src, /layout\?:\s*'masthead-centered'\s*\|\s*'classic'/);
  assert.match(src, /layout = 'masthead-centered'/);
  assert.match(src, /grid-template-columns:\s*minmax\(0,\s*1fr\)\s+auto\s+minmax\(0,\s*1fr\)/);
  assert.match(src, /<slot name="actions"\s*\/>/);
  assert.match(src, /site-nav--centered/);
  assert.match(src, /el\.inert\s*=\s*true/);
  assert.match(src, /astro:before-preparation/);
  assert.match(src, /@media \(min-width:\s*2240px\)/);
  assert.match(src, /height:\s*calc\(100dvh\s*-/);
});

test('Footer enforces 4K width, >=28px desktop targets, and visible social focus ring', () => {
  const src = read('src/Footer.astro');
  assert.match(src, /@media \(min-width:\s*2240px\)[\s\S]*?max-width:\s*none/);
  assert.match(src, /\.footer-nav a\s*\{[^}]*min-height:\s*28px/);
  assert.match(src, /\.socials a:focus-visible\s*\{[^}]*outline:\s*3px solid var\(--focus-ring/);
});
