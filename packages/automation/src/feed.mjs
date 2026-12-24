/**
 * Builds /dispatch.json, the one feed the social Worker reads. A site hands
 * over what it already has (articles, videos); this makes links absolute,
 * drops anything incomplete, and orders it newest first.
 */
import { validateFeed } from './blast.mjs';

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

/**
 * entries: [{ id, kind: 'article' | 'video', title, link, summary?, pubDate,
 *             type?, section?, imageUrl?, workTitle?, noSocial? }]
 * `id` must never change for a story (it is what stops a second post), so use
 * the platform's own id, not the page address.
 */
export function buildDispatchFeed({ siteUrl, title, entries, limit = 30 }) {
  const seen = new Set();
  const items = [];
  for (const entry of entries) {
    const time = Date.parse(entry.pubDate);
    if (!entry.id || !entry.title || !entry.link || !Number.isFinite(time) || seen.has(entry.id)) continue;
    seen.add(entry.id);
    items.push({
      guid: entry.id,
      kind: entry.kind,
      title: String(entry.title).trim(),
      link: new URL(entry.link, siteUrl).href,
      summary: String(entry.summary ?? '').replace(/\s+/g, ' ').trim(),
      pubDate: new Date(time).toISOString(),
      categories: [entry.type ?? (entry.kind === 'video' ? 'Video' : 'Article'), entry.section].filter(Boolean),
      imageUrl: jpegRendition(entry.imageUrl),
      ...(entry.workTitle ? { workTitle: entry.workTitle } : {}),
      ...(entry.noSocial ? { noSocial: true } : {}),
    });
  }
  items.sort((a, b) => Date.parse(b.pubDate) - Date.parse(a.pubDate));
  const feed = { version: 1, title, home: new URL('/', siteUrl).href, items: items.slice(0, limit) };
  validateFeed(feed);
  return feed;
}
