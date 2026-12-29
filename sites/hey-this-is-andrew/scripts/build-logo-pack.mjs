/**
 * Builds public/downloads/hey-this-is-andrew-logo-pack.zip containing ONLY
 * HEY_THISISANDREW brand assets (no HQ assets):
 *   - hey-thisisandrew-wordmark.png (transparent stacked wordmark)
 *   - hey-thisisandrew-wordmark-1200x630.png (solid black lockup)
 *   - hey-thisisandrew-share-card-1200x630.jpg (current OG share card)
 *   - andrew-baxter-headshot.jpg (800x800 editorial headshot)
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
  const files = [
    [
      path.join(siteRoot, 'src/assets/brand-logos/hey-thisisandrew.png'),
      path.join(tmpDir, 'hey-thisisandrew-wordmark.png'),
    ],
    [
      path.join(siteRoot, 'public/og-image.png'),
      path.join(tmpDir, 'hey-thisisandrew-wordmark-1200x630.png'),
    ],
    [
      path.join(siteRoot, 'public/og-portrait.jpg'),
      path.join(tmpDir, 'hey-thisisandrew-share-card-1200x630.jpg'),
    ],
  ];

  for (const [src, dest] of files) {
    await fs.copyFile(src, dest);
  }

  const headshotOut = path.join(tmpDir, 'andrew-baxter-headshot.jpg');
  await sharp(path.join(siteRoot, 'src/assets/andrew-headshot.webp'))
    .resize(800, 800, { fit: 'cover', position: 'top' })
    .jpeg({ quality: 92, mozjpeg: true })
    .toFile(headshotOut);

  // Remove old zip first so stale files never linger inside the archive.
  await fs.rm(outZip, { force: true });

  const entries = [
    'hey-thisisandrew-wordmark.png',
    'hey-thisisandrew-wordmark-1200x630.png',
    'hey-thisisandrew-share-card-1200x630.jpg',
    'andrew-baxter-headshot.jpg',
  ];
  execFileSync('zip', ['-j', '-X', outZip, ...entries.map((name) => path.join(tmpDir, name))], {
    stdio: 'inherit',
  });

  const stat = await fs.stat(outZip);
  console.log(`[logo-pack] Saved ${outZip} (${stat.size} bytes)`);
} finally {
  await fs.rm(tmpDir, { recursive: true, force: true });
}
