/**
 * Generates and validates the standalone 1-page US Letter PDFs and /press/ preview PNGs:
 *   - public/downloads/hey-this-is-andrew-press-kit.pdf (from /press/kit/)
 *   - public/downloads/hey-this-is-andrew-media-kit.pdf (from /media-kit/)
 *   - public/downloads/press-kit-preview.png (rendered from the actual Press Kit PDF)
 *   - public/downloads/media-kit-preview.png (rendered from the actual Media Kit PDF)
 *
 * Pre-render checks (under @media print):
 *   - Fonts loaded, images loaded/decoded, no action bars visible in print
 *   - Exact 8.5in x 11in sheet bounds, zero horizontal/vertical overflow, no transform:scale/zoom
 *   - Every visible text element >= 7.5pt (10px CSS), zero clipped descendants or overlapping sections
 *
 * Post-render real PDF validation (native PDFKit on macOS + raw PDF stream inspection):
 *   - Exact 1 page, 612x792pt US Letter, embedded Barlow Condensed + Inter + JetBrains Mono
 *   - Selectable text & route-specific content assertions (Press Kit vs Media Kit separation)
 *   - Font-size floor >= 7.5pt across all parsed PDF runs, clickable link annotations, zero localhost URLs
 *   - Normalized content-word Jaccard overlap < 50% verifying genuine structural/copy distinction
 *   - Renders 150 DPI & 300 DPI PNGs (to PDF_RENDER_DIR if set) and /press/ preview PNGs
 */
import { execFileSync, execSync } from 'node:child_process';
import fs from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const require = createRequire(import.meta.url);
const { chromium } = require(path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../../node_modules/@playwright/test',
));

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const siteRoot = path.resolve(__dirname, '..');
const distDir = path.join(siteRoot, 'dist');
const downloadsDir = path.join(siteRoot, 'public/downloads');
const renderDir = process.env.PDF_RENDER_DIR ? path.resolve(process.env.PDF_RENDER_DIR) : null;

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

function inspectRawPdf(buf) {
  const text = buf.toString('latin1');
  const pages = (text.match(/\/Type\s*\/Page\b(?!s)/g) || []).length;
  const fontNames = [
    ...new Set([
      ...(text.match(/\/FontName\s*\/[^\s\/\[\]<>()]+/g) || []).map((m) => m.replace(/^\/FontName\s*\//, '')),
      ...(text.match(/\/BaseFont\s*\/[^\s\/\[\]<>()]+/g) || []).map((m) => m.replace(/^\/BaseFont\s*\//, '')),
    ]),
  ];
  const uris = [
    ...new Set(
      [...text.matchAll(/\/URI\s*\(([^)]+)\)/g)].map((m) =>
        m[1].replace(/\\([()\\])/g, '$1'),
      ),
    ),
  ];
  return { pages, fontNames, uris };
}

const SWIFT_INSPECT_AND_RENDER = `
import Foundation
import PDFKit
import AppKit

let args = CommandLine.arguments
guard args.count >= 4 else {
    fputs("Usage: inspect <pdfPath> <out150Png> <out300PngOrDash>\\n", stderr)
    exit(2)
}

let pdfPath = args[1]
let out150Path = args[2]
let out300Path = args[3]

let url = URL(fileURLWithPath: pdfPath)
guard let doc = PDFDocument(url: url) else {
    fputs("Failed to open PDF: \\(pdfPath)\\n", stderr)
    exit(1)
}
guard doc.pageCount >= 1, let page = doc.page(at: 0) else {
    fputs("PDF has no pages\\n", stderr)
    exit(1)
}

let bounds = page.bounds(for: .mediaBox)
let linkUrls = page.annotations.compactMap { $0.url?.absoluteString }
let fullText = page.string ?? ""

var minFontPt: Double = 999.0
var undersizedRuns: [[String: Any]] = []
var fontFamilies = Set<String>()

if let attr = page.attributedString {
    attr.enumerateAttribute(.font, in: NSRange(location: 0, length: attr.length)) { val, range, _ in
        if let f = val as? NSFont {
            let raw = (attr.string as NSString).substring(with: range)
            let cleaned = raw.trimmingCharacters(in: .whitespacesAndNewlines)
            if !cleaned.isEmpty {
                let pt = Double(f.pointSize)
                fontFamilies.insert(f.fontName)
                if pt < minFontPt { minFontPt = pt }
                if pt < 7.45 {
                    undersizedRuns.append([
                        "pt": (pt * 100).rounded() / 100,
                        "font": f.fontName,
                        "text": String(cleaned.prefix(60)),
                    ])
                }
            }
        }
    }
}

func renderPng(page: PDFPage, dpi: CGFloat, toPath: String) throws -> [String: Int] {
    let box = page.bounds(for: .mediaBox)
    let scale = dpi / 72.0
    let w = Int((box.width * scale).rounded())
    let h = Int((box.height * scale).rounded())
    guard let rep = NSBitmapImageRep(
        bitmapDataPlanes: nil, pixelsWide: w, pixelsHigh: h,
        bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true, isPlanar: false,
        colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0
    ) else {
        throw NSError(domain: "render", code: 1)
    }
    NSGraphicsContext.saveGraphicsState()
    guard let ctx = NSGraphicsContext(bitmapImageRep: rep) else {
        throw NSError(domain: "render", code: 2)
    }
    NSGraphicsContext.current = ctx
    let cg = ctx.cgContext
    cg.setFillColor(NSColor(red: 7.0/255.0, green: 7.0/255.0, blue: 9.0/255.0, alpha: 1.0).cgColor)
    cg.fill(CGRect(x: 0, y: 0, width: w, height: h))
    cg.scaleBy(x: scale, y: scale)
    page.draw(with: .mediaBox, to: cg)
    NSGraphicsContext.restoreGraphicsState()
    guard let png = rep.representation(using: .png, properties: [:]) else {
        throw NSError(domain: "render", code: 3)
    }
    try png.write(to: URL(fileURLWithPath: toPath))
    return ["width": w, "height": h, "bytes": png.count]
}

let img150 = try renderPng(page: page, dpi: 150.0, toPath: out150Path)
var img300: [String: Int] = [:]
if out300Path != "-" {
    img300 = try renderPng(page: page, dpi: 300.0, toPath: out300Path)
}

let payload: [String: Any] = [
    "pageCount": doc.pageCount,
    "widthPt": (Double(bounds.width) * 100).rounded() / 100,
    "heightPt": (Double(bounds.height) * 100).rounded() / 100,
    "minFontSizePt": minFontPt == 999.0 ? 0 : (minFontPt * 100).rounded() / 100,
    "undersizedRuns": undersizedRuns,
    "pdfKitFonts": Array(fontFamilies).sorted(),
    "linkAnnotations": linkUrls,
    "text": fullText,
    "render150": img150,
    "render300": img300,
]

let jsonData = try JSONSerialization.data(withJSONObject: payload, options: [])
print(String(data: jsonData, encoding: .utf8)!)
`;

async function inspectAndRenderWithPdfKit(swiftScriptPath, pdfFile, png150Path, png300Path) {
  const stdout = execFileSync(
    'swift',
    [swiftScriptPath, pdfFile, png150Path, png300Path || '-'],
    { encoding: 'utf8', maxBuffer: 20 * 1024 * 1024 },
  );
  const lines = stdout.trim().split('\n');
  const jsonLine = lines[lines.length - 1];
  return JSON.parse(jsonLine);
}

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'from', 'that', 'this', 'are', 'all', 'you', 'your',
  'our', 'his', 'her', 'not', 'but', 'has', 'have', 'was', 'were', 'into', 'over',
  'across', 'through', 'via', 'last', 'days', 'dec', '2026', 'andrew', 'baxter',
  'hey', 'thisisandrew', 'anaheim', 'california',
]);

function normalizeForPhraseCheck(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/\s+/g, '');
}

function contentWordSet(text) {
  // Collapse Chromium Type3 variable-font intra-word newlines before tokenizing
  const merged = String(text || '')
    .replace(/([a-z0-9])\n([a-z0-9])/gi, '$1$2')
    .toLowerCase();
  const tokens = merged
    .replace(/[^a-z0-9]+/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w));
  return new Set(tokens);
}

function jaccardOverlap(a, b) {
  const intersection = [...a].filter((w) => b.has(w)).length;
  const union = new Set([...a, ...b]).size;
  return union === 0 ? 0 : intersection / union;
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
  {
    id: 'press-kit',
    route: '/press/kit/',
    outFile: path.join(downloadsDir, 'hey-this-is-andrew-press-kit.pdf'),
    previewFile: path.join(downloadsDir, 'press-kit-preview.png'),
    requiredText: [
      'PRESS KIT',
      'Andrew Baxter',
      'GAMING',
      'CAMERA & AUDIO',
      'SOFTWARE & AI',
      'CREATOR WORKFLOWS',
      'EDITORIAL STANDARDS',
      'SELECTED COVERAGE',
      'Anaheim, California',
    ],
    forbiddenText: ['Cohley', 'Rates and usage rights'],
  },
  {
    id: 'media-kit',
    route: '/media-kit/',
    outFile: path.join(downloadsDir, 'hey-this-is-andrew-media-kit.pdf'),
    previewFile: path.join(downloadsDir, 'media-kit-preview.png'),
    requiredText: [
      'MEDIA KIT',
      '70K',
      '35.1K',
      '81.2K',
      '28.6%',
      '43%',
      '189%',
      'Cohley',
      'Rates and usage rights are available on request.',
    ],
    forbiddenText: ['EDITORIAL STANDARDS', 'PRESS DESK'],
  },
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
const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'htia-pdf-check-'));
const swiftScriptPath = path.join(tmpDir, 'inspect-pdf.swift');
await fs.writeFile(swiftScriptPath, SWIFT_INSPECT_AND_RENDER, 'utf8');
if (renderDir) {
  await fs.mkdir(renderDir, { recursive: true });
}

let exitCode = 0;
const parsedResults = {};

try {
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  try {
    await fs.mkdir(downloadsDir, { recursive: true });

    for (const sheet of SHEETS) {
      const { id, route, outFile, previewFile, requiredText, forbiddenText } = sheet;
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
            if (typeof img.decode === 'function') {
              await img.decode();
            }
            if (img.naturalWidth === 0) {
              throw new Error(`Image has zero width: ${img.src}`);
            }
          }
        });

        await page.emulateMedia({ media: 'print' });

        const metrics = await page.evaluate(() => {
          const sheetEl = document.querySelector('.page');
          const innerEl = document.querySelector('.sheet-inner');
          if (!sheetEl || !innerEl) throw new Error('Missing .page or .sheet-inner');
          const sheetRect = sheetEl.getBoundingClientRect();
          const innerRect = innerEl.getBoundingClientRect();

          // Check no screen action bars or FABs remain visible in print
          const hiddenViolations = [];
          for (const sel of ['.kit-topbar', '.fab-container', '.action-fab']) {
            for (const el of document.querySelectorAll(sel)) {
              const cs = getComputedStyle(el);
              const r = el.getBoundingClientRect();
              if (cs.display !== 'none' && (r.width > 0 || r.height > 0)) {
                hiddenViolations.push(`${sel} visible (${r.width}x${r.height})`);
              }
            }
          }

          // Check no transform:scale or zoom hacks
          const scaleViolations = [];
          for (const el of [document.documentElement, document.body, sheetEl, innerEl]) {
            const cs = getComputedStyle(el);
            if (cs.transform && cs.transform !== 'none') {
              scaleViolations.push(`${el.tagName}.${el.className}: transform=${cs.transform}`);
            }
            if (cs.zoom && cs.zoom !== '1' && cs.zoom !== 'normal') {
              scaleViolations.push(`${el.tagName}.${el.className}: zoom=${cs.zoom}`);
            }
          }

          // Check every visible descendant stays within sheet bounds & font size >= 7.5pt (10px CSS)
          let maxDescendantBottom = 0;
          let maxDescendantRight = 0;
          const undersizedCss = [];
          const walker = document.createTreeWalker(innerEl, NodeFilter.SHOW_ELEMENT);
          let node = walker.currentNode;
          while (node) {
            if (node instanceof HTMLElement) {
              const cs = getComputedStyle(node);
              if (cs.display !== 'none' && cs.visibility !== 'hidden' && !node.classList.contains('vh')) {
                const r = node.getBoundingClientRect();
                if (r.width > 0 && r.height > 0) {
                  const relBottom = r.bottom - sheetRect.top;
                  const relRight = r.right - sheetRect.left;
                  if (relBottom > maxDescendantBottom) maxDescendantBottom = relBottom;
                  if (relRight > maxDescendantRight) maxDescendantRight = relRight;

                  const hasDirectText = Array.from(node.childNodes).some(
                    (c) => c.nodeType === Node.TEXT_NODE && c.textContent && c.textContent.trim().length > 0,
                  );
                  if (hasDirectText) {
                    const px = parseFloat(cs.fontSize);
                    const pt = Math.round(((px * 72) / 96) * 100) / 100;
                    if (pt < 7.45) {
                      undersizedCss.push({
                        tag: node.tagName.toLowerCase(),
                        cls: node.className,
                        pt,
                        text: node.textContent.trim().slice(0, 48),
                      });
                    }
                  }
                }
              }
            }
            node = walker.nextNode();
          }

          // Check direct children of .sheet-inner do not overlap vertically
          const sectionOverlaps = [];
          const children = Array.from(innerEl.children).filter(
            (c) => getComputedStyle(c).display !== 'none',
          );
          for (let i = 1; i < children.length; i += 1) {
            const prev = children[i - 1].getBoundingClientRect();
            const curr = children[i].getBoundingClientRect();
            if (curr.top < prev.bottom - 1) {
              sectionOverlaps.push(
                `${children[i - 1].className} overlaps ${children[i].className} by ${Math.round(prev.bottom - curr.top)}px`,
              );
            }
          }

          const loadedFonts = [...document.fonts]
            .filter((f) => f.status === 'loaded')
            .map((f) => `${f.family}:${f.weight}`);

          return {
            sheetWidth: Math.round(sheetRect.width),
            sheetHeight: Math.round(sheetRect.height),
            scrollWidth: sheetEl.scrollWidth,
            clientWidth: sheetEl.clientWidth,
            scrollHeight: sheetEl.scrollHeight,
            clientHeight: sheetEl.clientHeight,
            overflowX: sheetEl.scrollWidth - sheetEl.clientWidth,
            overflowY: sheetEl.scrollHeight - sheetEl.clientHeight,
            innerBottom: Math.round(innerRect.bottom - sheetRect.top),
            innerRight: Math.round(innerRect.right - sheetRect.left),
            maxDescendantBottom: Math.round(maxDescendantBottom),
            maxDescendantRight: Math.round(maxDescendantRight),
            hiddenViolations,
            scaleViolations,
            undersizedCss,
            sectionOverlaps,
            loadedFonts: [...new Set(loadedFonts)].sort(),
          };
        });

        console.log(`[media-kit-pdf] Pre-render print metrics (${route}):`, {
          sheet: `${metrics.sheetWidth}x${metrics.sheetHeight}`,
          overflowX: metrics.overflowX,
          overflowY: metrics.overflowY,
          innerBottom: metrics.innerBottom,
          maxDescendantBottom: metrics.maxDescendantBottom,
          loadedFonts: metrics.loadedFonts.length,
        });

        if (metrics.hiddenViolations.length) {
          throw new Error(`${route} screen chrome visible in print: ${metrics.hiddenViolations.join('; ')}`);
        }
        if (metrics.scaleViolations.length) {
          throw new Error(`${route} uses forbidden print scale/zoom: ${metrics.scaleViolations.join('; ')}`);
        }
        if (metrics.overflowX > 2) {
          throw new Error(`${route} horizontal overflow in print: ${metrics.overflowX}px`);
        }
        if (metrics.overflowY > 2) {
          throw new Error(`${route} vertical overflow in print: ${metrics.overflowY}px`);
        }
        if (metrics.maxDescendantBottom > metrics.sheetHeight - 16) {
          throw new Error(
            `${route} descendant too close to bottom edge (${metrics.maxDescendantBottom}px / ${metrics.sheetHeight}px)`,
          );
        }
        if (metrics.maxDescendantRight > metrics.innerRight + 2) {
          throw new Error(
            `${route} descendant clips printable right margin (${metrics.maxDescendantRight}px > ${metrics.innerRight}px)`,
          );
        }
        if (metrics.sectionOverlaps.length) {
          throw new Error(`${route} overlapping sections: ${metrics.sectionOverlaps.join('; ')}`);
        }
        if (metrics.undersizedCss.length) {
          throw new Error(
            `${route} has print CSS text under 7.5pt: ${JSON.stringify(metrics.undersizedCss.slice(0, 5))}`,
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
      const raw = inspectRawPdf(pdfBuf);

      const png150 = renderDir
        ? path.join(renderDir, `${id}-150dpi.png`)
        : path.join(tmpDir, `${id}-150dpi.png`);
      const png300 = renderDir ? path.join(renderDir, `${id}-300dpi.png`) : '-';

      const pdfKit = await inspectAndRenderWithPdfKit(swiftScriptPath, outFile, png150, png300);
      parsedResults[id] = { raw, pdfKit };

      // Validate real PDF geometry, fonts, links, text floor, and content
      if (raw.pages !== 1 || pdfKit.pageCount !== 1) {
        throw new Error(`${id} expected 1 PDF page, got raw=${raw.pages}, pdfKit=${pdfKit.pageCount}`);
      }
      if (Math.abs(pdfKit.widthPt - 612) > 1 || Math.abs(pdfKit.heightPt - 792) > 1) {
        throw new Error(`${id} expected US Letter 612x792pt, got ${pdfKit.widthPt}x${pdfKit.heightPt}pt`);
      }
      for (const fam of ['BarlowCondensed', 'Inter', 'JetBrainsMono']) {
        if (!raw.fontNames.some((n) => n.includes(fam))) {
          throw new Error(`${id} missing embedded font family ${fam} (found: ${raw.fontNames.join(', ')})`);
        }
      }
      if (pdfKit.minFontSizePt < 7.45 || pdfKit.undersizedRuns.length > 0) {
        throw new Error(
          `${id} PDF has text below 7.5pt (min=${pdfKit.minFontSizePt}pt): ${JSON.stringify(pdfKit.undersizedRuns.slice(0, 5))}`,
        );
      }
      if (pdfKit.linkAnnotations.length < 5) {
        throw new Error(`${id} expected >= 5 clickable link annotations, got ${pdfKit.linkAnnotations.length}`);
      }
      const badLinks = [...new Set([...pdfKit.linkAnnotations, ...raw.uris])].filter((u) =>
        /localhost|127\.0\.0\.1/i.test(u),
      );
      if (badLinks.length > 0) {
        throw new Error(`${id} PDF contains local/dev link annotations: ${badLinks.join(', ')}`);
      }

      const normalizedText = pdfKit.text.replace(/\s+/g, ' ');
      const compactText = normalizeForPhraseCheck(pdfKit.text);
      if (/—/.test(normalizedText)) {
        throw new Error(`${id} PDF contains forbidden em dash`);
      }
      if (/\bhonest\b/i.test(normalizedText)) {
        throw new Error(`${id} PDF contains forbidden word "honest"`);
      }
      if (/tiktok\.com\/t\//i.test(compactText)) {
        throw new Error(`${id} PDF prints raw TikTok tracking URL as visible text`);
      }
      if (/hey-this-is-andrew\.heythisisandrewb\.workers\.dev/i.test(compactText)) {
        throw new Error(`${id} PDF prints raw Workers domain URL as visible text`);
      }
      for (const req of requiredText) {
        if (!compactText.includes(normalizeForPhraseCheck(req))) {
          throw new Error(`${id} PDF missing expected content: "${req}"`);
        }
      }
      for (const forb of forbiddenText) {
        if (compactText.includes(normalizeForPhraseCheck(forb))) {
          throw new Error(`${id} PDF contains forbidden cross-kit content: "${forb}"`);
        }
      }

      // Generate crisp web preview PNG directly from the real 150 DPI PDF render
      await sharp(png150)
        .resize(680, 880, { fit: 'contain' })
        .png({ compressionLevel: 9, palette: false })
        .toFile(previewFile);

      console.log(
        `[media-kit-pdf] Verified ${path.relative(siteRoot, outFile)}: ` +
          `${pdfBuf.length}B, ${pdfKit.pageCount}p (${pdfKit.widthPt}x${pdfKit.heightPt}pt), ` +
          `minFont=${pdfKit.minFontSizePt}pt, links=${pdfKit.linkAnnotations.length}, ` +
          `preview=${path.relative(siteRoot, previewFile)}`,
      );
    }

    // Verify genuine distinction between Press Kit and Media Kit extracted PDF text
    const pressWords = contentWordSet(parsedResults['press-kit'].pdfKit.text);
    const mediaWords = contentWordSet(parsedResults['media-kit'].pdfKit.text);
    const overlap = jaccardOverlap(pressWords, mediaWords);
    const overlapPct = Math.round(overlap * 1000) / 10;
    console.log(
      `[media-kit-pdf] Cross-kit content-word overlap: ${overlapPct}% ` +
        `(press=${pressWords.size} words, media=${mediaWords.size} words)`,
    );
    if (overlap >= 0.5) {
      throw new Error(`Press Kit and Media Kit overlap too high (${overlapPct}% >= 50%)`);
    }
  } finally {
    await browser.close();
  }
} catch (err) {
  console.error(`[media-kit-pdf] Failed: ${err.message}`);
  exitCode = 1;
} finally {
  server.close();
  await fs.rm(tmpDir, { recursive: true, force: true });
}

process.exit(exitCode);
