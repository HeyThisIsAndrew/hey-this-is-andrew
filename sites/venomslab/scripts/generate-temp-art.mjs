#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const outDir = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../src/assets/temp');
fs.mkdirSync(outDir, { recursive: true });

// Generate an abstract, glossy obsidian/deep-red/plum procedural liquid field
// using domain-warped multi-octave trigonometric interference and specular sheen.
// Zero faces, zero text, zero Marvel IP.
async function generateAbstractLiquid({ filename, width, height, seed, withTempAccent }) {
  const buf = Buffer.alloc(width * height * 3);

  const p1 = seed * 1.37;
  const p2 = seed * 2.41;
  const p3 = seed * 0.79;

  for (let y = 0; y < height; y++) {
    const ny = (y / height) * 2 - 1;
    for (let x = 0; x < width; x++) {
      const nx = (x / width) * 2 - 1;

      // Domain warp
      const wx = nx + 0.42 * Math.sin(ny * 2.6 + p1) + 0.18 * Math.cos(nx * 3.1 - p2);
      const wy = ny + 0.42 * Math.cos(nx * 2.3 + p2) + 0.18 * Math.sin(ny * 2.9 + p3);

      const rDist = Math.hypot(wx * 0.9, wy * 0.78);
      const v1 = Math.sin(wx * 3.2 + Math.cos(wy * 2.7 + p1) * 1.4);
      const v2 = Math.cos(wy * 3.8 - Math.sin(wx * 2.5 + p2) * 1.3);
      const v3 = Math.sin((wx + wy) * 4.6 + p3);

      const ridge = 1 - Math.abs(v1 * 0.55 + v2 * 0.35 + v3 * 0.25);
      const gloss = Math.pow(Math.max(0, ridge), 4.2);
      const specular = Math.pow(Math.max(0, ridge), 14.0);
      const plume = Math.exp(-rDist * rDist * (1.25 + 0.25 * Math.sin(p1)));

      // Base: obsidian #0B0B10 (11, 11, 16)
      let r = 11;
      let g = 11;
      let b = 16;

      // Plum undertone (#5C1A2E -> 92, 26, 46)
      const plumAmt = plume * (0.45 + 0.55 * (0.5 + 0.5 * v2));
      r += plumAmt * 68;
      g += plumAmt * 14;
      b += plumAmt * 30;

      // Deep red liquid ribbon (#8E111E -> 142, 17, 30)
      const redAmt = plume * gloss * 1.15;
      r += redAmt * 136;
      g += redAmt * 10;
      b += redAmt * 22;

      // Hair-red specular crest (#C1121F -> 193, 18, 31) + wet gloss highlight
      r += specular * 145;
      g += specular * 42;
      b += specular * 54;

      // Subtle bone-white wet reflection filament on sharp liquid folds
      const wetEdge = Math.pow(Math.max(0, ridge), 26.0) * plume;
      r += wetEdge * 120;
      g += wetEdge * 115;
      b += wetEdge * 118;

      // Optional subtle TEMP accent refraction (#2EC4B6 -> 46, 196, 182) on select placeholders
      if (withTempAccent) {
        const tempBand = Math.pow(Math.max(0, Math.sin(wx * 5.0 - wy * 3.5 + p3)), 18.0) * plume * 0.55;
        r += tempBand * 35;
        g += tempBand * 168;
        b += tempBand * 158;
      }

      const idx = (y * width + x) * 3;
      buf[idx] = Math.min(255, Math.max(0, Math.round(r)));
      buf[idx + 1] = Math.min(255, Math.max(0, Math.round(g)));
      buf[idx + 2] = Math.min(255, Math.max(0, Math.round(b)));
    }
  }

  const outPath = path.join(outDir, filename);
  await sharp(buf, { raw: { width, height, channels: 3 } })
    .jpeg({ quality: 82, mozjpeg: true })
    .toFile(outPath);

  const stat = fs.statSync(outPath);
  console.log(`Generated ${filename} (${width}x${height}, ${(stat.size / 1024).toFixed(1)} KB)`);
}

const tasks = [
  { filename: 'temp-specimen-01.jpg', width: 1080, height: 1350, seed: 1.1, withTempAccent: false },
  { filename: 'temp-specimen-02.jpg', width: 1080, height: 1350, seed: 2.3, withTempAccent: true },
  { filename: 'temp-specimen-03.jpg', width: 1080, height: 1350, seed: 3.7, withTempAccent: false },
  { filename: 'temp-specimen-04.jpg', width: 1080, height: 1350, seed: 4.9, withTempAccent: false },
  { filename: 'temp-specimen-05.jpg', width: 1080, height: 1350, seed: 6.2, withTempAccent: true },
  { filename: 'temp-specimen-06.jpg', width: 1080, height: 1350, seed: 7.4, withTempAccent: false },
  { filename: 'temp-observation-01.jpg', width: 1080, height: 1920, seed: 8.5, withTempAccent: false },
  { filename: 'temp-observation-02.jpg', width: 1080, height: 1920, seed: 9.8, withTempAccent: false },
  { filename: 'temp-observation-03.jpg', width: 1080, height: 1920, seed: 11.2, withTempAccent: false },
];

for (const task of tasks) {
  await generateAbstractLiquid(task);
}
