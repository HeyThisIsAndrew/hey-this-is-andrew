/**
 * Generates the downloadable single-page PDFs for HEY_THISISANDREW:
 *   - public/downloads/hey-this-is-andrew-media-kit.pdf (from /media-kit/)
 *   - public/downloads/hey-this-is-andrew-press-kit.pdf (from /press/kit/)
 *
 * Modeled on BE Unconventional HQ's scripts/generate-media-kit-pdf.mjs:
 * headless Chromium renders both standalone 8.5in x 11in sheets directly with
 * zero margins and headers/footers off, verifies each sheet fits on 1 page
 * without overflowing, and normalizes PDF timestamps for deterministic diffs.
 */
import { execSync } from 'node:child_process';
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require(path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../../node_modules/@playwright/test',
));

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const siteRoot = path.resolve(__dirname, '..');
const distDir = path.join(siteRoot, 'dist');
const downloadsDir = path.join(siteRoot, 'public/downloads');

const FIXED_PDF_DATE = "D:19700101000000+00'00'";
async function normalisePdfTimestamps(file) {
  const buf = await fs.readFile(file);
  let out = buf.toString('latin1');
  for (const key of ['CreationDate', 'ModDate']) {
    out = out.replace(new RegExp(`/${key} \\(D:[^)]*\\)`, 'g'), (match) => {
      const replacement = `/${key} (${FIXED_PDF_DATE})`;
      return replacement.length === match.length ? replacement : match;
    });
  }
  await fs.writeFile(file, Buffer.from(out, 'latin1'));
}

function countPdfPages(buf) {
  const text = buf.toString('latin1');
  const matches = text.match(/\/Type\s*\/Page\b(?!s)/g);
  return matches ? matches.length : 0;
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.pdf': 'application/pdf',
  '.ico': 'image/x-icon',
  '.zip': 'application/zip',
};

function startStaticServer(rootDir) {
  return new Promise((resolve, reject) => {
    const server = http.createServer(async (req, res) => {
      try {
        const reqPath = decodeURIComponent((req.url || '/').split('?')[0]);
        let filePath = path.join(rootDir, reqPath);
        if (!filePath.startsWith(rootDir)) {
          res.writeHead(403);
          res.end('Forbidden');
          return;
        }
        try {
          const stat = await fs.stat(filePath);
          if (stat.isDirectory()) {
            filePath = path.join(filePath, 'index.html');
          }
        } catch {
          if (!path.extname(filePath)) {
            filePath = path.join(filePath, 'index.html');
          }
        }
        const data = await fs.readFile(filePath);
        const ext = path.extname(filePath).toLowerCase();
        res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
        res.end(data);
      } catch {
        res.writeHead(404);
        res.end('Not found');
      }
    });
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
  });
}

const SHEETS = [
  { route: '/media-kit/', outFile: path.join(downloadsDir, 'hey-this-is-andrew-media-kit.pdf') },
  { route: '/press/kit/', outFile: path.join(downloadsDir, 'hey-this-is-andrew-press-kit.pdf') },
];

console.log('[media-kit-pdf] Building hey-this-is-andrew with BASE_PATH=/ ...');
execSync('pnpm build', {
  cwd: siteRoot,
  env: {
    ...process.env,
    BASE_PATH: '/',
    SITE_URL: 'https://hey-this-is-andrew.heythisisandrewb.workers.dev',
    CF_WORKERS: '0',
    ASTRO_TELEMETRY_DISABLED: '1',
  },
  stdio: 'inherit',
});

const { server, baseUrl } = await startStaticServer(distDir);
let exitCode = 0;

try {
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  try {
    await fs.mkdir(downloadsDir, { recursive: true });

    for (const { route, outFile } of SHEETS) {
      console.log(`[media-kit-pdf] Rendering ${baseUrl}${route} -> ${path.relative(siteRoot, outFile)}`);
      const page = await browser.newPage({ viewport: { width: 1000, height: 1300 } });
      try {
        await page.goto(`${baseUrl}${route}`, { waitUntil: 'networkidle', timeout: 30000 });
        await page.evaluate(async () => {
          await document.fonts.ready;
          const imgs = Array.from(document.querySelectorAll('img'));
          for (const img of imgs) {
            if (!img.complete) {
              await new Promise((resolve, reject) => {
                img.addEventListener('load', resolve, { once: true });
                img.addEventListener('error', () => reject(new Error(`Image failed: ${img.src}`)), { once: true });
              });
            }
            if (img.naturalWidth === 0) {
              throw new Error(`Image has zero width: ${img.src}`);
            }
          }
        });

        await page.emulateMedia({ media: 'print' });

        const metrics = await page.evaluate(() => {
          const sheet = document.querySelector('.page');
          const inner = document.querySelector('.sheet-inner');
          if (!sheet || !inner) throw new Error('Missing .page or .sheet-inner');
          const sheetRect = sheet.getBoundingClientRect();
          const innerRect = inner.getBoundingClientRect();
          return {
            scrollHeight: sheet.scrollHeight,
            clientHeight: sheet.clientHeight,
            innerBottom: Math.round(innerRect.bottom - sheetRect.top),
            sheetHeight: Math.round(sheetRect.height),
            overflow: sheet.scrollHeight - sheet.clientHeight,
          };
        });
        console.log(`[media-kit-pdf] Layout metrics for ${route}:`, metrics);
        if (metrics.overflow > 2) {
          throw new Error(
            `${route} overflows 11in sheet by ${metrics.overflow}px (scrollHeight=${metrics.scrollHeight}, clientHeight=${metrics.clientHeight})`,
          );
        }
        if (metrics.innerBottom > metrics.sheetHeight - 20) {
          throw new Error(
            `${route} inner content too close to bottom edge (innerBottom=${metrics.innerBottom}, sheetHeight=${metrics.sheetHeight})`,
          );
        }

        await page.pdf({
          path: outFile,
          printBackground: true,
          displayHeaderFooter: false,
          width: '8.5in',
          height: '11in',
          margin: { top: 0, bottom: 0, left: 0, right: 0 },
        });
      } finally {
        await page.close();
      }

      await normalisePdfTimestamps(outFile);
      const pdfBuf = await fs.readFile(outFile);
      const pageCount = countPdfPages(pdfBuf);
      console.log(`[media-kit-pdf] Saved ${path.relative(siteRoot, outFile)} (${pdfBuf.length} bytes, ${pageCount} page(s))`);
      if (pageCount !== 1) {
        throw new Error(`Expected exactly 1 PDF page for ${route}, got ${pageCount}`);
      }
    }
  } finally {
    await browser.close();
  }
} catch (err) {
  console.error(`[media-kit-pdf] Failed: ${err.message}`);
  exitCode = 1;
} finally {
  server.close();
}

process.exit(exitCode);
