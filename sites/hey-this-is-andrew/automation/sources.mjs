import releases from './site-releases.json' with { type: 'json' };
import { SUBSTACK_URL } from './publication.mjs';

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/i;

// Check the original source as well as the rendered destination. A foreign
// publication must not become eligible just because we have a local mirror.
function storyPath(value, siteUrl, publication) {
  if (typeof value !== 'string' || !value.trim()) return null;
  let url;
  try { url = new URL(value, siteUrl); } catch { return null; }
  if (url.username || url.password) return null;
  const site = new URL(siteUrl);
  const local = url.origin === site.origin;
  const prefix = local ? new URL('writing/', site).pathname : '/p/';
  if (!local && url.origin !== publication) return null;
  if (!url.pathname.startsWith(prefix)) return null;
  const slug = url.pathname.slice(prefix.length).replace(/\/$/, '');
  if (!slugPattern.test(slug) || ['archive', 'topic', 'page'].includes(slug)) return null;
  return { local, slug };
}

export function articleEntry(article, href, siteUrl, publication = SUBSTACK_URL) {
  const source = storyPath(article.link, siteUrl, publication);
  const target = storyPath(href, siteUrl, publication);
  if (!source || !target || source.slug !== target.slug || article.editorial?.hidden ||
      article.noSocial || article.editorial?.noSocial || (target.local && !article.hasBody)) return null;
  const id = source.local ? `site:${source.slug}`
    : `substack:${/^\d+$/.test(article.guid) ? article.guid : source.slug}`;
  return {
    id, kind: 'article', title: article.title, link: href,
    sourceUrl: new URL(article.link, siteUrl).href,
    summary: article.excerpt, pubDate: article.isoDate, imageUrl: article.image,
  };
}

// Site-native work has no automatic publish timestamp. The owner explicitly
// opts in a dated release, pointing at its own published page or section.
// The build also verifies the rendered page and any fragment before deployment.
export function siteEntries(siteUrl, records = releases, now = Date.now()) {
  const ids = new Set();
  return records.filter(r => r.approved === true && !r.noSocial && !r.hidden).flatMap(r => {
    if (!slugPattern.test(r.id ?? '') || ids.has(r.id) || !r.title?.trim() ||
        !['Article', 'Video', 'Short'].includes(r.type) || !Number.isFinite(Date.parse(r.pubDate)) ||
        !/^\/(?:[a-z0-9-]+\/)*(?:#[a-z0-9-]+)?$/.test(r.path) ||
        /^\/(?:brands|ccc|latest|shorts|links|api|build|writing\/archive)\//.test(r.path) ||
        /^\/#(?:brand-|directory|latest-|andrew-latest-|ccc|hq|shorts)/.test(r.path) ||
        r.path === '/' || r.path === '/writing/') {
      throw new Error('Invalid or duplicate personal site release: ' + r.id);
    }
    ids.add(r.id);
    if (Date.parse(r.pubDate) > now) return [];
    const link = new URL(r.path.slice(1), siteUrl).href;
    return [{
      id: 'release:' + r.id, kind: r.type === 'Article' ? 'article' : 'video', type: r.type,
      sourceUrl: link, link, title: r.title.trim(), pubDate: new Date(r.pubDate).toISOString(),
      summary: r.summary ?? '', imageUrl: r.imageUrl,
    }];
  });
}

// Re-check inside BOTH Workers, including signed runs and manual retries.
// A pre-migration feed lacks sourceUrl. Do not seed state from that feed.
export function selectPersonalFeed(feed, siteUrl, publication = SUBSTACK_URL, now = Date.now(), records = releases) {
  if (feed?.home !== new URL(siteUrl).href || !Array.isArray(feed.items) ||
      feed.sourcePolicy !== 'personal-releases-v1') throw new Error('Expected the personal release feed');
  const approved = new Map(siteEntries(siteUrl, records, now).map(r => [r.id, r]));
  const seen = new Set();
  const links = new Set();
  const items = feed.items.filter(item => {
    if (!item?.guid || seen.has(item.guid) || links.has(item.link) || item.noSocial || !(Date.parse(item.pubDate) <= now)) return false;
    const release = approved.get(item.guid);
    if (release) {
      if (release.link !== item.link || release.link !== item.sourceUrl || release.pubDate !== item.pubDate ||
          release.title !== item.title || release.kind !== item.kind || release.type !== item.categories?.[0]) return false;
      links.add(item.link);
      seen.add(item.guid);
      return true;
    }
    if (item.kind !== 'article' || item.categories?.[0] !== 'Article') return false;
    const source = storyPath(item.sourceUrl, siteUrl, publication);
    const target = storyPath(item.link, siteUrl, publication);
    if (!source || !target || source.slug !== target.slug || seen.has(source.slug)) return false;
    if (source.local ? item.guid !== `site:${source.slug}`
      : !/^substack:\d+$/.test(item.guid) && item.guid !== `substack:${source.slug}`) return false;
    links.add(item.link);
    seen.add(source.slug);
    seen.add(item.guid);
    return true;
  });
  return { ...feed, items };
}
