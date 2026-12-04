#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const outDir = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../src/assets/temp');
fs.mkdirSync(outDir, { recursive: true });

// Venom's 9-Hex Symbolic TEMP Art Generator (ZERO crimson #C1121F, ZERO neon pink):
// - 'biofluid': Glossy #090E0C Carbon Black + #071C15 Black Emerald + #075C42 Imperial Emerald viscous folds + #45D6A0 glints + #B39A70 corners
// - 'cell':     Translucent #071C15 / #008F65 Artificial Cell membrane, concentric organelle rings, fine #45D6A0 spores
// - 'knot':     Continuous mathematical trefoil / Möbius wireframe geometry in #008F65 & #B39A70 with #652B35 Oxblood calibration axis
// - 'archival': Tactile #CDC8B8 Archival Paper / #E5E1D6 Ivory lab-note contact sheet with #090E0C grid, #075C42 traces & #B39A70 gold ticks

const CARBON = [9, 14, 12];
const BLACK_EMERALD = [7, 28, 21];
const IMPERIAL_EMERALD = [7, 92, 66];
const EMERALD = [0, 143, 101];
const BIOLUM = [69, 214, 160];
const IVORY = [229, 225, 214];
const ARCHIVAL_PAPER = [205, 200, 184];
const OXBLOOD = [101, 43, 53];
const ANTIQUE_GOLD = [179, 154, 112];

function drawLine(buf, width, height, x0, y0, x1, y1, color, alpha = 1) {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  for (let i = 0; i <= steps; i++) {
    const x = Math.round(x0 + ((x1 - x0) * i) / steps);
    const y = Math.round(y0 + ((y1 - y0) * i) / steps);
    if (x < 0 || x >= width || y < 0 || y >= height) continue;
    const idx = (y * width + x) * 3;
    buf[idx] = Math.min(255, Math.max(0, Math.round(buf[idx] * (1 - alpha) + color[0] * alpha)));
    buf[idx + 1] = Math.min(255, Math.max(0, Math.round(buf[idx + 1] * (1 - alpha) + color[1] * alpha)));
    buf[idx + 2] = Math.min(255, Math.max(0, Math.round(buf[idx + 2] * (1 - alpha) + color[2] * alpha)));
  }
}

function drawCircle(buf, width, height, cx, cy, radius, color, alpha = 0.5, dashEvery = 0) {
  const steps = Math.max(120, Math.round(radius * 2));
  for (let i = 0; i < steps; i++) {
    if (dashEvery > 0 && i % dashEvery >= dashEvery * 0.55) continue;
    const a0 = (i / steps) * Math.PI * 2;
    const a1 = ((i + 1) / steps) * Math.PI * 2;
    drawLine(
      buf,
      width,
      height,
      cx + Math.cos(a0) * radius,
      cy + Math.sin(a0) * radius,
      cx + Math.cos(a1) * radius,
      cy + Math.sin(a1) * radius,
      color,
      alpha,
    );
  }
}

function addGridAndReticles(buf, width, height, gridStep = 64, lineAlpha = 0.08, gridColor = EMERALD, cornerColor = ANTIQUE_GOLD) {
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

  const m = 48;
  const len = 30;
  drawLine(buf, width, height, m, m, m + len, m, cornerColor, 0.72);
  drawLine(buf, width, height, m, m, m, m + len, cornerColor, 0.72);
  drawLine(buf, width, height, width - m, m, width - m - len, m, cornerColor, 0.72);
  drawLine(buf, width, height, width - m, m, width - m, m + len, cornerColor, 0.72);
  drawLine(buf, width, height, m, height - m, m + len, height - m, EMERALD, 0.48);
  drawLine(buf, width, height, m, height - m, m, height - m - len, EMERALD, 0.48);
  drawLine(buf, width, height, width - m, height - m, width - m - len, height - m, EMERALD, 0.48);
  drawLine(buf, width, height, width - m, height - m, width - m, height - m - len, EMERALD, 0.48);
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

      if (mode === 'biofluid') {
        const wx = nx + 0.36 * Math.sin(ny * 2.2 + p1) + 0.16 * Math.cos(nx * 2.9 - p2);
        const wy = ny + 0.36 * Math.cos(nx * 2.0 + p2) + 0.16 * Math.sin(ny * 2.5 + p3);
        const rDist = Math.hypot(wx * 0.88, wy * 0.8);
        const field =
          Math.sin(wx * 2.7 + Math.cos(wy * 2.3 + p1) * 1.1) * 0.5 +
          Math.cos(wy * 3.1 - Math.sin(wx * 2.1 + p2) * 1.0) * 0.35 +
          Math.sin((wx + wy) * 3.4 + p3) * 0.15;

        const ridge = Math.max(0, 1 - Math.abs(field));
        const fold = Math.pow(ridge, 3.4);
        const wetSpec = Math.pow(ridge, 18.0);
        const mask = Math.exp(-rDist * rDist * 1.02);

        // Carbon Black #090E0C -> Black Emerald #071C15 -> Imperial Emerald #075C42 -> Biolum #45D6A0 glint
        let r = CARBON[0];
        let g = CARBON[1];
        let b = CARBON[2];

        const bodyAmt = mask * (0.3 + 0.55 * (0.5 + 0.5 * field));
        r += bodyAmt * 2;
        g += bodyAmt * 42;
        b += bodyAmt * 30;

        const emFold = mask * fold * 0.78;
        r += emFold * 2;
        g += emFold * 92;
        b += emFold * 66;

        const spec = mask * wetSpec * 0.62;
        r += spec * 88;
        g += spec * 204;
        b += spec * 152;

        buf[idx] = Math.min(200, Math.round(r));
        buf[idx + 1] = Math.min(228, Math.round(g));
        buf[idx + 2] = Math.min(182, Math.round(b));
      } else if (mode === 'cell') {
        // Translucent microscopic Artificial Cell membrane (#071C15 / #008F65 / #45D6A0)
        const d = Math.hypot(nx * 1.05, ny * 0.86);
        const wobble = 0.08 * Math.sin(Math.atan2(ny, nx) * 5 + p1) + 0.04 * Math.cos(Math.atan2(ny, nx) * 3 - p2);
        const membraneDist = Math.abs(d - (0.64 + wobble));
        const ring = Math.exp(-Math.pow(membraneDist * 20.0, 2));
        const nucleus = Math.exp(-Math.pow(Math.hypot(nx - 0.08, ny + 0.04) * 5.2, 2));
        const organ = Math.exp(-Math.pow(Math.hypot(nx + 0.22, ny - 0.16) * 8.5, 2));
        const glow = Math.exp(-d * d * 1.6) * 0.45;

        const lum = ring * 0.85 + nucleus * 0.42 + organ * 0.28 + glow;
        buf[idx] = Math.min(210, Math.round(BLACK_EMERALD[0] + lum * 42));
        buf[idx + 1] = Math.min(225, Math.round(BLACK_EMERALD[1] + lum * 155));
        buf[idx + 2] = Math.min(180, Math.round(BLACK_EMERALD[2] + lum * 112));
      } else if (mode === 'knot') {
        const rDist = Math.hypot(nx * 0.9, ny * 0.85);
        const glow = Math.exp(-rDist * rDist * 2.1) * 0.26;
        buf[idx] = Math.round(CARBON[0] + glow * IMPERIAL_EMERALD[0]);
        buf[idx + 1] = Math.round(CARBON[1] + glow * IMPERIAL_EMERALD[1]);
        buf[idx + 2] = Math.round(CARBON[2] + glow * IMPERIAL_EMERALD[2]);
      } else {
        // 'archival': Physical Archival Paper #CDC8B8 / Ivory #E5E1D6 contact sheet texture
        const wave = Math.sin(nx * 2.8 + ny * 2.2 + p1) * Math.cos(ny * 3.1 - p2);
        const fiber = 0.5 + 0.5 * wave;
        const trace = Math.exp(-Math.pow(Math.abs(Math.sin((nx * 1.6 + ny * 1.9) * 3.8 + p3)) * 16.0, 2));
        buf[idx] = Math.max(20, Math.min(234, Math.round(ARCHIVAL_PAPER[0] - fiber * 14 - trace * 112)));
        buf[idx + 1] = Math.max(20, Math.min(228, Math.round(ARCHIVAL_PAPER[1] - fiber * 12 - trace * 84)));
        buf[idx + 2] = Math.max(20, Math.min(214, Math.round(ARCHIVAL_PAPER[2] - fiber * 14 - trace * 88)));
      }
    }
  }

  if (mode === 'biofluid') {
    addGridAndReticles(buf, width, height, 84, 0.055, EMERALD, ANTIQUE_GOLD);
  } else if (mode === 'cell') {
    addGridAndReticles(buf, width, height, 72, 0.06, EMERALD, BIOLUM);
    const cx = width / 2;
    const cy = height / 2;
    drawCircle(buf, width, height, cx, cy, Math.min(width, height) * 0.34, BIOLUM, 0.35, 16);
    drawCircle(buf, width, height, cx - 75, cy - 55, 48, EMERALD, 0.45);
    drawCircle(buf, width, height, cx + 90, cy + 72, 34, ANTIQUE_GOLD, 0.45);
  } else if (mode === 'knot') {
    addGridAndReticles(buf, width, height, 72, 0.07, IMPERIAL_EMERALD, ANTIQUE_GOLD);
    const cx = width / 2;
    const cy = height / 2;
    const scale = Math.min(width, height) * 0.25;
    const pts = 240;
    for (let strand = 0; strand < 3; strand++) {
      const col = strand === 0 ? BIOLUM : strand === 1 ? EMERALD : ANTIQUE_GOLD;
      const offset = strand * 0.08;
      for (let i = 0; i < pts; i++) {
        const t0 = (i / pts) * Math.PI * 2;
        const t1 = ((i + 1) / pts) * Math.PI * 2;
        const x0 = cx + (Math.sin(t0 + seed) + (2 + offset) * Math.sin(2 * t0)) * scale * 0.48;
        const y0 = cy + (Math.cos(t0 + seed) - (2 + offset) * Math.cos(2 * t0)) * scale * 0.56;
        const x1 = cx + (Math.sin(t1 + seed) + (2 + offset) * Math.sin(2 * t1)) * scale * 0.48;
        const y1 = cy + (Math.cos(t1 + seed) - (2 + offset) * Math.cos(2 * t1)) * scale * 0.56;
        drawLine(buf, width, height, x0, y0, x1, y1, col, 0.55);
      }
    }
    drawCircle(buf, width, height, cx, cy, Math.min(width, height) * 0.38, EMERALD, 0.3, 18);
    drawLine(buf, width, height, cx - 340, cy, cx + 340, cy, OXBLOOD, 0.65);
    drawLine(buf, width, height, cx, cy - 440, cx, cy + 440, ANTIQUE_GOLD, 0.4);
  } else {
    addGridAndReticles(buf, width, height, 60, 0.14, [9, 14, 12], OXBLOOD);
    const cx = width / 2;
    const cy = height / 2;
    drawCircle(buf, width, height, cx, cy, Math.min(width, height) * 0.3, IMPERIAL_EMERALD, 0.55, 14);
    drawLine(buf, width, height, 64, height * 0.78, width - 64, height * 0.78, ANTIQUE_GOLD, 0.85);
    drawLine(buf, width, height, 64, height * 0.22, width - 64, height * 0.22, ANTIQUE_GOLD, 0.85);
  }

  const outPath = path.join(outDir, filename);
  await sharp(buf, { raw: { width, height, channels: 3 } })
    .jpeg({ quality: 84, mozjpeg: true })
    .toFile(outPath);

  const stat = fs.statSync(outPath);
  console.log(`Generated ${filename} (${width}x${height}, ${(stat.size / 1024).toFixed(1)} KB, ${mode})`);
}

const tasks = [
  { filename: 'temp-specimen-01.jpg', width: 1080, height: 1350, seed: 1.2, mode: 'biofluid' },
  { filename: 'temp-specimen-02.jpg', width: 1080, height: 1350, seed: 2.5, mode: 'cell' },
  { filename: 'temp-specimen-03.jpg', width: 1080, height: 1350, seed: 3.4, mode: 'knot' },
  { filename: 'temp-specimen-04.jpg', width: 1080, height: 1350, seed: 4.8, mode: 'biofluid' },
  { filename: 'temp-specimen-05.jpg', width: 1080, height: 1350, seed: 5.9, mode: 'cell' },
  { filename: 'temp-specimen-06.jpg', width: 1080, height: 1350, seed: 6.7, mode: 'archival' },
  { filename: 'temp-observation-01.jpg', width: 1080, height: 1920, seed: 7.3, mode: 'knot' },
  { filename: 'temp-observation-02.jpg', width: 1080, height: 1920, seed: 8.6, mode: 'archival' },
  { filename: 'temp-observation-03.jpg', width: 1080, height: 1920, seed: 9.4, mode: 'biofluid' },
];

for (const task of tasks) {
  await generatePlate(task);
}
