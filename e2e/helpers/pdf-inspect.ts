import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const SWIFT_SCRIPT = path.resolve('e2e/helpers/inspect-pdf.swift');

export interface PdfPageBox {
  widthPt: number;
  heightPt: number;
}

export interface PdfUndersizedRun {
  text: string;
  font: string;
  sizePt: number;
}

export interface PdfInspectionResult {
  filePath: string;
  byteLength: number;
  pageCount: number;
  pages: PdfPageBox[];
  embeddedBaseFonts: string[];
  kitFonts: string[];
  minFontSizePt: number;
  maxFontSizePt: number;
  undersizedRuns: PdfUndersizedRun[];
  links: string[];
  text: string;
}

/**
 * Extracts `/BaseFont /Name` entries directly from raw PDF bytes.
 * Chromium embeds subsetted fonts with a 6-letter prefix (e.g. `ABCDEF+BarlowCondensed-Bold`).
 */
export function extractEmbeddedBaseFonts(pdfBuffer: Buffer): string[] {
  const latin1 = pdfBuffer.toString('latin1');
  const matches = latin1.matchAll(/\/(?:BaseFont|FontName)\s*\/([^\s/[\]<>()]+)/g);
  const fonts = new Set<string>();
  for (const m of matches) {
    if (m[1]) fonts.add(m[1]);
  }
  return [...fonts].sort();
}

/**
 * Inspects a rendered PDF file with PDFKit on macOS or PyMuPDF on Linux, plus raw PDF dictionaries.
 */
export function inspectPdf(pdfPath: string, minFontPt = 7.45): PdfInspectionResult {
  const resolved = path.resolve(pdfPath);
  const buf = fs.readFileSync(resolved);
  if (buf.subarray(0, 5).toString('latin1') !== '%PDF-') {
    throw new Error(`Invalid PDF header in ${resolved}`);
  }

  const embeddedBaseFonts = extractEmbeddedBaseFonts(buf);

  const mac = process.platform === 'darwin';
  const script = mac ? SWIFT_SCRIPT : path.resolve('e2e/helpers/inspect-pdf.py');
  const stdout = execFileSync(mac ? 'swift' : 'python3', [script, resolved, String(minFontPt)], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    timeout: 30_000,
  });

  const parsed = JSON.parse(stdout.trim()) as Omit<PdfInspectionResult, 'byteLength' | 'embeddedBaseFonts'>;
  return {
    ...parsed,
    byteLength: buf.length,
    embeddedBaseFonts,
  };
}

export function normalizePdfText(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

/**
 * Case-insensitive text match tolerant of PDFKit kerning-induced newlines mid-word.
 */
export function pdfContains(text: string, needle: string): boolean {
  const lowerNeedle = needle.toLowerCase();
  if (normalizePdfText(text).toLowerCase().includes(lowerNeedle)) {
    return true;
  }
  const compactText = text.replace(/\s+/g, '').toLowerCase();
  const compactNeedle = lowerNeedle.replace(/\s+/g, '');
  return compactNeedle.length >= 3 && compactText.includes(compactNeedle);
}

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'from', 'that', 'this', 'are', 'was', 'were',
  'not', 'but', 'all', 'can', 'has', 'have', 'had', 'its', 'our', 'your',
  'you', 'who', 'what', 'when', 'where', 'how', 'why', 'into', 'out', 'off',
  'over', 'under', 'per', 'via', 'more', 'most', 'only', 'also', 'than',
  'then', 'they', 'them', 'their', 'about', 'after', 'before', 'between',
]);

export function tokenizeContentWords(text: string): Set<string> {
  // Collapse single-character kerning splits across newlines before tokenizing.
  const cleaned = text
    .replace(/([a-zA-Z])\n([a-zA-Z])/g, '$1$2')
    .toLowerCase()
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ');
  const tokens = cleaned
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w));
  return new Set(tokens);
}

export interface WordOverlapMetrics {
  jaccard: number;
  sharedCount: number;
  unionCount: number;
  uniqueACount: number;
  uniqueBCount: number;
}

export function computeWordOverlap(textA: string, textB: string): WordOverlapMetrics {
  const setA = tokenizeContentWords(textA);
  const setB = tokenizeContentWords(textB);
  let sharedCount = 0;
  for (const w of setA) {
    if (setB.has(w)) sharedCount++;
  }
  const unionCount = setA.size + setB.size - sharedCount;
  const jaccard = unionCount === 0 ? 0 : Number((sharedCount / unionCount).toFixed(3));
  return {
    jaccard,
    sharedCount,
    unionCount,
    uniqueACount: setA.size,
    uniqueBCount: setB.size,
  };
}
