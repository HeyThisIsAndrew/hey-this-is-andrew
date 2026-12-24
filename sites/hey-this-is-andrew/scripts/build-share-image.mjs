/**
 * The picture people see when they share a link to this site:
 * public/og-portrait.jpg, 1200x630. The framed portrait and the two lines from
 * the homepage. Committed; run it again only when either one changes:
 *
 *   node scripts/build-share-image.mjs [path to BarlowCondensed-Bold.ttf]
 *
 * On a Mac, sharp only finds the font through a fontconfig file that names its
 * folder: set FONTCONFIG_FILE to one, and PANGOCAIRO_BACKEND=fontconfig. If
 * the letters come out in Helvetica, that is what is missing.
 *
 * public/og-image.png (the wordmark) stays as it is: the press kit offers it.
 */
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const fontfile = process.argv[2] ?? path.join(os.homedir(), 'Library/Fonts/BarlowCondensed-Bold.ttf');
const W = 1200, H = 630, M = 48;
const frame = { width: 428, height: H - 2 * M };

const text = (words, color, dpi) =>
  sharp({ text: { text: `<span foreground="${color}">${words}</span>`, font: 'Barlow Condensed Bold', fontfile, rgba: true, dpi, spacing: -14 } })
    .png().toBuffer({ resolveWithObject: true });

// The photo keeps its full height, so the whole head shows.
const photo = await sharp(path.join(root, 'src/assets/hero-media/portrait.jpg')).metadata();
const cropWidth = Math.round((photo.height * frame.width) / frame.height);
const left = Math.round(photo.width * 0.505 - cropWidth / 2);
const portrait = await sharp(path.join(root, 'src/assets/hero-media/portrait.jpg'))
  .extract({ left, top: 0, width: cropWidth, height: photo.height }).resize(frame.width, frame.height).toBuffer();

const headline = await text('I TEST THE GEAR.\nI BUILD THE TOOLS.', '#f5f5f5', 640);
const maxWidth = W - 3 * M - frame.width;
const lines = await sharp(headline.data).resize({ width: maxWidth }).toBuffer({ resolveWithObject: true });
const logo = await sharp(path.join(root, 'src/assets/brand-logos/hey-thisisandrew.png')).resize({ width: 230 }).toBuffer({ resolveWithObject: true });

await sharp({ create: { width: W, height: H, channels: 3, background: '#0a0a0a' } })
  .composite([
    { input: portrait, left: W - M - frame.width, top: M },
    { input: lines.data, left: M, top: H - M - lines.info.height },
    { input: logo.data, left: M, top: M },
  ])
  .jpeg({ quality: 88 }).toFile(path.join(root, 'public/og-portrait.jpg'));
console.log('wrote public/og-portrait.jpg', { photo: [photo.width, photo.height], left, cropWidth, lines: lines.info.height });
