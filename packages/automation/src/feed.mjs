/**
 * Builds /dispatch.json, the one feed the social Worker reads. A site hands
 * over what it already has (articles, videos); this makes links absolute,
 * drops anything incomplete, and orders it newest first.
 */
import { validateFeed } from './blast.mjs';
import {
  renderAlsoHeadingHtml,
  renderEditorNoteHtml,
  renderIssueMarkerHtml,
  renderLatestHeadingHtml,
  renderStoryBoxes,
} from './newsletter-boxes.mjs';

/** Substack stores originals as PNG or HEIC; Instagram and Bluesky need a JPEG. */
export function jpegRendition(imageUrl) {
  let url;
  try { url = new URL(String(imageUrl ?? '')); } catch { return null; }
  if (url.protocol !== 'https:') return null;
  // An already transformed Substack link carries the original at its end.
  const nested = url.href.match(/\/image\/fetch\/.+\/(https?%3A%2F%2F.+)$/i);
  const original = nested ? decodeURIComponent(nested[1]) : url.href;
  if (/(^|\.)(substackcdn\.com|substack-post-media\.s3\.amazonaws\.com)$/.test(new URL(original).hostname)) {
    return `https://substackcdn.com/image/fetch/w_1200,h_675,c_fill,f_jpg,q_auto:good,fl_progressive:steep,g_auto/${encodeURIComponent(original)}`;
  }
  return /\.jpe?g$/i.test(new URL(original).pathname) ? original : null;
}

function validHttpsJpeg(imageUrl) {
  let url;
  try { url = new URL(String(imageUrl ?? '')); } catch { return null; }
  if (url.protocol !== 'https:') return null;
  return jpegRendition(url.href);
}

/**
 * entries: [{ id, kind: 'article' | 'video', title, link, summary?, pubDate,
 *             type?, section?, imageUrl?, instagramImageUrl?, workTitle?,
 *             noSocial?, subtitle?, blurb?, topic? }]
 * `id` must never change for a story (it is what stops a second post), so use
 * the platform's own id, not the page address.
 *
 * Pass `newsletter` (true or a theme object from newsletter-boxes.mjs) to
 * attach pre-rendered email story boxes and section headings for the weekly
 * Kit draft Worker.
 */
/**
 * @param {{ siteUrl: string, title: string, entries: Array<Record<string, any>>, limit?: number, newsletter?: boolean | Record<string, any> }} options
 */
export function buildDispatchFeed({ siteUrl, title, entries, limit = 30, newsletter = false }) {
  const seen = new Set();
  const items = [];
  const theme = newsletter
    ? { brandName: title, siteUrl: new URL('/', siteUrl).href, ...(typeof newsletter === 'object' ? newsletter : {}) }
    : null;
  for (const entry of entries) {
    const time = Date.parse(entry.pubDate);
    if (!entry.id || !entry.title || !entry.link || !Number.isFinite(time) || seen.has(entry.id)) continue;
    seen.add(entry.id);
    const base = {
      guid: entry.id,
      ...(entry.sourceUrl ? { sourceUrl: entry.sourceUrl } : {}),
      kind: entry.kind,
      title: String(entry.title).trim(),
      link: new URL(entry.link, siteUrl).href,
      summary: String(entry.summary ?? '').replace(/\s+/g, ' ').trim(),
      pubDate: new Date(time).toISOString(),
      categories: [entry.type ?? (entry.kind === 'video' ? 'Video' : 'Article'), entry.section].filter(Boolean),
      imageUrl: jpegRendition(entry.imageUrl),
      ...(entry.instagramImageUrl && validHttpsJpeg(entry.instagramImageUrl) ? { instagramImageUrl: validHttpsJpeg(entry.instagramImageUrl) } : {}),
      ...(entry.topic ? { topic: String(entry.topic).trim().toLowerCase() } : {}),
      ...(entry.workTitle ? { workTitle: entry.workTitle } : {}),
      ...(entry.noSocial ? { noSocial: true } : {}),
    };
    if (theme) {
      const boxes = renderStoryBoxes(
        { ...base, subtitle: entry.subtitle, blurb: entry.blurb },
        theme,
      );
      items.push({ ...base, ...boxes });
    } else {
      items.push(base);
    }
  }
  items.sort((a, b) => Date.parse(b.pubDate) - Date.parse(a.pubDate));
  const feed = {
    version: 1,
    title,
    home: new URL('/', siteUrl).href,
    items: items.slice(0, limit),
    ...(theme
      ? {
          latestHeadingHtml: renderLatestHeadingHtml(theme),
          alsoHeadingHtml: renderAlsoHeadingHtml(theme),
          issueMarkerHtml: renderIssueMarkerHtml(theme),
          editorNoteHtml: renderEditorNoteHtml(theme),
        }
      : {}),
  };
  validateFeed(feed);
  return feed;
}
