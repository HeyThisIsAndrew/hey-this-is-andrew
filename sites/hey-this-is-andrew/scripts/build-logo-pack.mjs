/**
 * Builds public/downloads/ individual HEY_THISISANDREW brand assets AND
 * public/downloads/hey-this-is-andrew-logo-pack.zip (strictly personal brand, zero HQ):
 *   - public/downloads/andrew-baxter-headshot-800x800.jpg (800x800 editorial headshot)
 *   - public/downloads/hey-thisisandrew-wordmark.png (transparent stacked wordmark)
 *   - public/downloads/hey-thisisandrew-share-card-1200x630.jpg (current OG share card)
 *   - public/downloads/hey-this-is-andrew-logo-pack.zip (complete bundle + 1200x630 black lockup)
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const siteRoot = path.resolve(__dirname, '..');
const downloadsDir = path.join(siteRoot, 'public/downloads');
const outZip = path.join(downloadsDir, 'hey-this-is-andrew-logo-pack.zip');

await fs.mkdir(downloadsDir, { recursive: true });
const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'htia-logo-pack-'));

try {
  const wordmarkPublic = path.join(downloadsDir, 'hey-thisisandrew-wordmark.png');
  const shareCardPublic = path.join(downloadsDir, 'hey-thisisandrew-share-card-1200x630.jpg');
  const headshotPublic = path.join(downloadsDir, 'andrew-baxter-headshot-800x800.jpg');

  // 1. Write individually downloadable assets directly to public/downloads/
  await fs.copyFile(
    path.join(siteRoot, 'src/assets/brand-logos/hey-thisisandrew.png'),
    wordmarkPublic,
  );
  await fs.copyFile(
    path.join(siteRoot, 'public/og-portrait.jpg'),
    shareCardPublic,
  );
  await sharp(path.join(siteRoot, 'src/assets/andrew-headshot.webp'))
    .resize(800, 800, { fit: 'cover', position: 'top' })
    .jpeg({ quality: 92, mozjpeg: true })
    .toFile(headshotPublic);

  const headshotMeta = await sharp(headshotPublic).metadata();
  if (headshotMeta.width !== 800 || headshotMeta.height !== 800) {
    throw new Error(`Expected 800x800 headshot, got ${headshotMeta.width}x${headshotMeta.height}`);
  }

  // 2. Stage all 4 assets for the complete ZIP archive
  const stagedFiles = [
    [wordmarkPublic, path.join(tmpDir, 'hey-thisisandrew-wordmark.png')],
    [
      path.join(siteRoot, 'public/og-image.png'),
      path.join(tmpDir, 'hey-thisisandrew-wordmark-1200x630.png'),
    ],
    [shareCardPublic, path.join(tmpDir, 'hey-thisisandrew-share-card-1200x630.jpg')],
    [headshotPublic, path.join(tmpDir, 'andrew-baxter-headshot-800x800.jpg')],
  ];

  for (const [src, dest] of stagedFiles) {
    await fs.copyFile(src, dest);
  }

  // Remove old zip first so stale files never linger inside the archive.
  await fs.rm(outZip, { force: true });

  const entries = [
    'hey-thisisandrew-wordmark.png',
    'hey-thisisandrew-wordmark-1200x630.png',
    'hey-thisisandrew-share-card-1200x630.jpg',
    'andrew-baxter-headshot-800x800.jpg',
  ];
  execFileSync('zip', ['-j', '-X', outZip, ...entries.map((name) => path.join(tmpDir, name))], {
    stdio: 'inherit',
  });

  const stat = await fs.stat(outZip);
  console.log(
    `[logo-pack] Saved ${path.relative(siteRoot, outZip)} (${stat.size} bytes) + individual assets (${headshotMeta.width}x${headshotMeta.height} headshot)`,
  );
} finally {
  await fs.rm(tmpDir, { recursive: true, force: true });
}
