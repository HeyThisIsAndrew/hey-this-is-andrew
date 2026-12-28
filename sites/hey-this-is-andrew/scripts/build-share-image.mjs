/**
 * The picture people see when they share a link to this site:
 * public/og-portrait.jpg, 1200x630. Dark matte studio backdrop with hairline
 * top/bottom rules, the official stacked HEY_THISISANDREW wordmark, and the
 * tracked uppercase tagline beneath it. Committed; rerun only when it changes:
 *
 *   node scripts/build-share-image.mjs [path to Inter-Bold.ttf]
 *
 * public/og-image.png (the wordmark) stays as it is: the press kit offers it.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import opentype from 'opentype.js';
import sharp from 'sharp';

const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');

const fontCandidates = [
  process.argv[2],
  path.join(os.homedir(), 'Library/Fonts/Inter_18pt-Bold.ttf'),
  path.join(os.homedir(), 'Library/Fonts/Inter_18pt-SemiBold.ttf'),
  require.resolve('@fontsource/syne/files/syne-latin-800-normal.woff'),
].filter(Boolean);

const fontFile = fontCandidates.find((file) => fs.existsSync(file));
if (!fontFile) throw new Error('No tagline font found. Pass a TTF/WOFF path as argv[2].');

const font = opentype.parse(fs.readFileSync(fontFile).buffer.slice(0));

const W = 1200;
const H = 630;
const S = 2; // render vector artwork at 2x for crisp hairlines and glyph edges

const RULE_X = 84;
const RULE_TOP = 66;
const RULE_BOTTOM = 564;

const LOGO_WIDTH = 524;
const LOGO_TOP = 208;

const TAG_ITEMS = ['CREATOR', 'SOFTWARE BUILDER', 'PHOTOGRAPHER'];
const TAG_FONT_SIZE = 15.5;
const TAG_TRACKING = 3.5;
const TAG_DOT_GAP = 26;
const TAG_DOT_RADIUS = 1.7;
const TAG_COLOR = '#b6b6ba';
const TAG_DOT_COLOR = '#74747a';

/** Lay out tracked uppercase glyph paths for one phrase starting at x=0. */
function trackedGlyphs(text, size, tracking) {
  let cursor = 0;
  const parts = [];
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    const glyph = font.charToGlyph(ch);
    const glyphPath = glyph.getPath(cursor, 0, size);
    const d = glyphPath.toPathData(2);
    if (d) parts.push(`<path d="${d}"/>`);
    let adv = (glyph.advanceWidth || 0) * (size / font.unitsPerEm);
    if (i < text.length - 1) {
      const next = font.charToGlyph(text[i + 1]);
      adv += font.getKerningValue(glyph, next) * (size / font.unitsPerEm) + tracking;
    }
    cursor += adv;
  }
  return { width: cursor, body: parts.join('') };
}

const logoPath = path.join(root, 'src/assets/brand-logos/hey-thisisandrew.png');
const logo = await sharp(logoPath)
  .resize({ width: LOGO_WIDTH, kernel: 'lanczos3' })
  .toBuffer({ resolveWithObject: true });

const logoLogicalH = logo.info.height;
const logoLeftPx = Math.round((W - logo.info.width) / 2);
const logoTopPx = LOGO_TOP;

// Center tagline horizontally below the wordmark.
const measured = TAG_ITEMS.map((item) => trackedGlyphs(item, TAG_FONT_SIZE * S, TAG_TRACKING * S));
const totalGap = TAG_DOT_GAP * S * 2 * (TAG_ITEMS.length - 1);
const totalWidth = measured.reduce((sum, m) => sum + m.width, 0) + totalGap;

const tagY = (LOGO_TOP + logoLogicalH + 60) * S;
// Align separator dots to cap-height midpoint of uppercase glyphs.
const capProbe = font.getPath('H', 0, 0, TAG_FONT_SIZE * S).getBoundingBox();
const dotCy = tagY + (capProbe.y1 + capProbe.y2) / 2;

let x = (W * S - totalWidth) / 2;
const tagNodes = [];
measured.forEach((m, i) => {
  tagNodes.push(`<g fill="${TAG_COLOR}" transform="translate(${x.toFixed(2)} ${tagY.toFixed(2)})">${m.body}</g>`);
  x += m.width;
  if (i < measured.length - 1) {
    const dotCx = x + TAG_DOT_GAP * S;
    tagNodes.push(`<circle cx="${dotCx.toFixed(2)}" cy="${dotCy.toFixed(2)}" r="${(TAG_DOT_RADIUS * S).toFixed(2)}" fill="${TAG_DOT_COLOR}"/>`);
    x += TAG_DOT_GAP * S * 2;
  }
});

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W * S}" height="${H * S}" viewBox="0 0 ${W * S} ${H * S}">
  <defs>
    <radialGradient id="studio-glow" cx="50%" cy="46%" r="68%" fx="50%" fy="44%">
      <stop offset="0%" stop-color="#17171a"/>
      <stop offset="48%" stop-color="#0e0e10"/>
      <stop offset="100%" stop-color="#070708"/>
    </radialGradient>
  </defs>
  <rect width="${W * S}" height="${H * S}" fill="url(#studio-glow)"/>
  <line x1="${RULE_X * S}" y1="${RULE_TOP * S}" x2="${(W - RULE_X) * S}" y2="${RULE_TOP * S}" stroke="rgba(255,255,255,0.14)" stroke-width="${S}"/>
  <line x1="${RULE_X * S}" y1="${RULE_BOTTOM * S}" x2="${(W - RULE_X) * S}" y2="${RULE_BOTTOM * S}" stroke="rgba(255,255,255,0.14)" stroke-width="${S}"/>
  ${tagNodes.join('\n  ')}
</svg>`;

const outPath = path.join(root, 'public/og-portrait.jpg');
const backdrop = await sharp(Buffer.from(svg))
  .resize(W, H, { kernel: 'lanczos3' })
  .png()
  .toBuffer();

await sharp(backdrop)
  .composite([{ input: logo.data, left: logoLeftPx, top: logoTopPx }])
  .jpeg({ quality: 92, mozjpeg: true })
  .toFile(outPath);

console.log('wrote public/og-portrait.jpg', {
  font: path.basename(fontFile),
  logoSize: [logo.info.width, logoLogicalH],
  logoLeft: logoLeftPx,
  logoTop: logoTopPx,
  tagY: Math.round(tagY / S),
  tagWidth: Math.round(totalWidth / S),
});
