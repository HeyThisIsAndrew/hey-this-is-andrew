#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const outDir = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../src/assets/temp');
fs.mkdirSync(outDir, { recursive: true });

// Restrained museum-grade placeholder generator:
// - Mode 'liquid': deep obsidian (#0B0B10) & oxblood (#4A0E12) viscous fluid with subtle bone-silver wet specular highlights (ZERO neon pink).
// - Mode 'contour': monochrome silver-on-carbon procedural vector contour strands (IMG_1276 aesthetic).
// - Mode 'wireframe': clinical FORM STUDY geometric wireframe & reticle coordinate grid (IMG_1278 aesthetic).
// - Mode 'notebook': muted charcoal & subtle aged-paper (#E8E0C8) study texture with fine graphite grid & contour trace.

function drawLine(buf, width, height, x0, y0, x1, y1, color, alpha = 1) {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  for (let i = 0; i <= steps; i++) {
    const x = Math.round(x0 + ((x1 - x0) * i) / steps);
    const y = Math.round(y0 + ((y1 - y0) * i) / steps);
    if (x < 0 || x >= width || y < 0 || y >= height) continue;
    const idx = (y * width + x) * 3;
    buf[idx] = Math.min(255, Math.round(buf[idx] * (1 - alpha) + color[0] * alpha));
    buf[idx + 1] = Math.min(255, Math.round(buf[idx + 1] * (1 - alpha) + color[1] * alpha));
    buf[idx + 2] = Math.min(255, Math.round(buf[idx + 2] * (1 - alpha) + color[2] * alpha));
  }
}

function addGridAndReticles(buf, width, height, gridStep = 64, lineAlpha = 0.06, accentColor = [142, 17, 30]) {
  const gridColor = [242, 240, 235];
  for (let x = gridStep; x < width; x += gridStep) {
    for (let y = 0; y < height; y++) {
      const idx = (y * width + x) * 3;
      buf[idx] = Math.min(255, Math.round(buf[idx] * (1 - lineAlpha) + gridColor[0] * lineAlpha));
      buf[idx + 1] = Math.min(255, Math.round(buf[idx + 1] * (1 - lineAlpha) + gridColor[1] * lineAlpha));
      buf[idx + 2] = Math.min(255, Math.round(buf[idx + 2] * (1 - lineAlpha) + gridColor[2] * lineAlpha));
    }
  }
  for (let y = gridStep; y < height; y += gridStep) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 3;
      buf[idx] = Math.min(255, Math.round(buf[idx] * (1 - lineAlpha) + gridColor[0] * lineAlpha));
      buf[idx + 1] = Math.min(255, Math.round(buf[idx + 1] * (1 - lineAlpha) + gridColor[1] * lineAlpha));
      buf[idx + 2] = Math.min(255, Math.round(buf[idx + 2] * (1 - lineAlpha) + gridColor[2] * lineAlpha));
    }
  }

  // Subtle corner reticle L-brackets
  const m = 48;
  const len = 28;
  drawLine(buf, width, height, m, m, m + len, m, accentColor, 0.55);
  drawLine(buf, width, height, m, m, m, m + len, accentColor, 0.55);
  drawLine(buf, width, height, width - m, m, width - m - len, m, accentColor, 0.55);
  drawLine(buf, width, height, width - m, m, width - m, m + len, accentColor, 0.55);
  drawLine(buf, width, height, m, height - m, m + len, height - m, gridColor, 0.35);
  drawLine(buf, width, height, m, height - m, m, height - m - len, gridColor, 0.35);
  drawLine(buf, width, height, width - m, height - m, width - m - len, height - m, gridColor, 0.35);
  drawLine(buf, width, height, width - m, height - m, width - m, height - m - len, gridColor, 0.35);
}

async function generatePlate({ filename, width, height, seed, mode }) {
  const buf = Buffer.alloc(width * height * 3);
  const p1 = seed * 1.41;
  const p2 = seed * 2.13;
  const p3 = seed * 0.87;

  for (let y = 0; y < height; y++) {
    const ny = (y / height) * 2 - 1;
    for (let x = 0; x < width; x++) {
      const nx = (x / width) * 2 - 1;
      const idx = (y * width + x) * 3;

      if (mode === 'liquid') {
        const wx = nx + 0.36 * Math.sin(ny * 2.2 + p1) + 0.16 * Math.cos(nx * 2.9 - p2);
        const wy = ny + 0.36 * Math.cos(nx * 2.0 + p2) + 0.16 * Math.sin(ny * 2.5 + p3);
        const rDist = Math.hypot(wx * 0.88, wy * 0.8);
        const field =
          Math.sin(wx * 2.7 + Math.cos(wy * 2.3 + p1) * 1.1) * 0.5 +
          Math.cos(wy * 3.1 - Math.sin(wx * 2.1 + p2) * 1.0) * 0.35 +
          Math.sin((wx + wy) * 3.4 + p3) * 0.15;

        const ridge = Math.max(0, 1 - Math.abs(field));
        const fold = Math.pow(ridge, 3.6);
        const wetSpec = Math.pow(ridge, 20.0);
        const mask = Math.exp(-rDist * rDist * 1.05);

        // Obsidian base #0B0B10
        let r = 11;
        let g = 11;
        let b = 15;

        // Plum / Oxblood viscous body (#4A0E12 / #5C1A2E) — restrained dark crimson, NO magenta saturation
        const bodyAmt = mask * (0.25 + 0.55 * (0.5 + 0.5 * field));
        r += bodyAmt * 66;
        g += bodyAmt * 8;
        b += bodyAmt * 14;

        // Deep red fold (#8E111E) — capped carefully so it never becomes neon pink
        const redFold = mask * fold * 0.72;
        r += redFold * 92;
        g += redFold * 8;
        b += redFold * 10;

        // Glossy warm bone-silver specular glint (R/G/B balanced so highlight reads wet & dark, not pink)
        const spec = mask * wetSpec * 0.65;
        r += spec * 135;
        g += spec * 124;
        b += spec * 122;

        buf[idx] = Math.min(210, Math.round(r));
        buf[idx + 1] = Math.min(185, Math.round(g));
        buf[idx + 2] = Math.min(185, Math.round(b));
      } else if (mode === 'contour') {
        // Monochrome silver-on-carbon flowing procedural vector contours (IMG_1276 tile)
        const wx = nx + 0.32 * Math.sin(ny * 2.4 + p1);
        const wy = ny + 0.32 * Math.cos(nx * 2.2 + p2);
        const wave = Math.sin(wx * 5.2 + Math.cos(wy * 4.4 + p3) * 2.2);
        const contour = Math.exp(-Math.pow(Math.abs(wave) * 14.0, 2));
        const subWave = Math.sin((wx - wy) * 8.5 + p2);
        const subLine = Math.exp(-Math.pow(Math.abs(subWave) * 22.0, 2)) * 0.45;
        const vignette = Math.exp(-(nx * nx * 0.7 + ny * ny * 0.65));

        const lum = (contour * 0.62 + subLine * 0.35) * (0.35 + 0.65 * vignette);
        const oxTint = vignette * 0.14;
        buf[idx] = Math.min(235, Math.round(14 + oxTint * 54 + lum * 175));
        buf[idx + 1] = Math.min(230, Math.round(14 + oxTint * 10 + lum * 172));
        buf[idx + 2] = Math.min(232, Math.round(16 + oxTint * 14 + lum * 176));
      } else if (mode === 'wireframe') {
        // Carbon ground + subtle deep plum center field
        const rDist = Math.hypot(nx * 0.9, ny * 0.85);
        const glow = Math.exp(-rDist * rDist * 2.2) * 0.22;
        buf[idx] = Math.round(12 + glow * 64);
        buf[idx + 1] = Math.round(12 + glow * 14);
        buf[idx + 2] = Math.round(16 + glow * 26);
      } else {
        // Notebook: muted charcoal & subtle aged-paper (#E8E0C8) atmospheric gradient
        const wave = Math.sin(nx * 3.0 + ny * 2.4 + p1) * Math.cos(ny * 3.6 - p2);
        const grain = 0.5 + 0.5 * wave;
        const contour = Math.exp(-Math.pow(Math.abs(Math.sin((nx * 1.7 + ny * 2.1) * 4.5 + p3)) * 18.0, 2));
        buf[idx] = Math.min(220, Math.round(18 + grain * 18 + contour * 92));
        buf[idx + 1] = Math.min(212, Math.round(18 + grain * 16 + contour * 86));
        buf[idx + 2] = Math.min(198, Math.round(20 + grain * 13 + contour * 74));
      }
    }
  }

  if (mode === 'wireframe') {
    addGridAndReticles(buf, width, height, 72, 0.065, [193, 18, 31]);
    // Draw delicate FORM STUDY geometric mesh lines in muted silver / sci-green
    const cx = width / 2;
    const cy = height / 2;
    const silver = [180, 182, 186];
    const sage = [95, 113, 97];
    const crimson = [142, 17, 30];
    const rings = 7;
    for (let k = 1; k <= rings; k++) {
      const rx = 60 + k * 42;
      const ry = 90 + k * 56;
      const pts = 48;
      for (let i = 0; i < pts; i++) {
        const a0 = (i / pts) * Math.PI * 2;
        const a1 = ((i + 1) / pts) * Math.PI * 2;
        const w0 = 1 + 0.14 * Math.sin(a0 * 3 + seed + k * 0.4);
        const w1 = 1 + 0.14 * Math.sin(a1 * 3 + seed + k * 0.4);
        drawLine(
          buf,
          width,
          height,
          cx + Math.cos(a0) * rx * w0,
          cy + Math.sin(a0) * ry * w0,
          cx + Math.cos(a1) * rx * w1,
          cy + Math.sin(a1) * ry * w1,
          k % 2 === 0 ? silver : sage,
          0.42
        );
      }
    }
    // Cross-axis calibration lines
    drawLine(buf, width, height, cx - 340, cy, cx + 340, cy, crimson, 0.55);
    drawLine(buf, width, height, cx, cy - 460, cx, cy + 460, silver, 0.3);
  } else if (mode === 'contour') {
    addGridAndReticles(buf, width, height, 90, 0.04, [142, 17, 30]);
  } else if (mode === 'notebook') {
    addGridAndReticles(buf, width, height, 60, 0.075, [95, 113, 97]);
  }

  const outPath = path.join(outDir, filename);
  await sharp(buf, { raw: { width, height, channels: 3 } })
    .jpeg({ quality: 84, mozjpeg: true })
    .toFile(outPath);

  const stat = fs.statSync(outPath);
  console.log(`Generated ${filename} (${width}x${height}, ${(stat.size / 1024).toFixed(1)} KB, ${mode})`);
}

const tasks = [
  { filename: 'temp-specimen-01.jpg', width: 1080, height: 1350, seed: 1.2, mode: 'liquid' },
  { filename: 'temp-specimen-02.jpg', width: 1080, height: 1350, seed: 2.5, mode: 'contour' },
  { filename: 'temp-specimen-03.jpg', width: 1080, height: 1350, seed: 3.4, mode: 'wireframe' },
  { filename: 'temp-specimen-04.jpg', width: 1080, height: 1350, seed: 4.8, mode: 'liquid' },
  { filename: 'temp-specimen-05.jpg', width: 1080, height: 1350, seed: 5.9, mode: 'contour' },
  { filename: 'temp-specimen-06.jpg', width: 1080, height: 1350, seed: 6.7, mode: 'liquid' },
  { filename: 'temp-observation-01.jpg', width: 1080, height: 1920, seed: 7.3, mode: 'wireframe' },
  { filename: 'temp-observation-02.jpg', width: 1080, height: 1920, seed: 8.6, mode: 'notebook' },
  { filename: 'temp-observation-03.jpg', width: 1080, height: 1920, seed: 9.4, mode: 'liquid' },
];

for (const task of tasks) {
  await generatePlate(task);
}
