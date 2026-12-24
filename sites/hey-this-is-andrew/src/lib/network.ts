// THE NETWORK, unified content layer for the Andrew ecosystem.
//
// Principle: Andrew creates something -> a source publishes it ->
// Hey, This Is Andrew pulls it in at build time -> the right part of
// the site surfaces it. Nothing here is hand-duplicated; every remote
// entry comes from a real feed with a graceful fallback.
//
// Content model (kept light on purpose, grow only when a second
// consumer needs the field):
export type NetworkBrandId = 'htia' | 'be' | 'ccc' | 'build';

export const NETWORK_BRANDS: Record<NetworkBrandId, string> = {
  htia: 'Hey, This Is Andrew',
  be: 'BE Unconventional HQ',
  ccc: 'Capture Create Caffeinate',
  build: 'The Build',
};

export type NetworkKind =
  | 'video'
  | 'short'
  | 'article'
  | 'note'
  | 'project'
  | 'photos'
  | 'deck'
  | 'product'
  | 'resource'
  | 'milestone';

export const NETWORK_KIND_LABELS: Record<NetworkKind, string> = {
  video: 'Video',
  short: 'Short',
  article: 'Article',
  note: 'Note',
  project: 'Project',
  photos: 'Photos',
  deck: 'Deck',
  product: 'Product',
  resource: 'Resource',
  milestone: 'Milestone',
};

export interface NetworkItem {
  brand: NetworkBrandId;
  kind: NetworkKind;
  title: string;
  excerpt?: string;
  /** ISO date string. */
  date: string;
  url: string;
  image?: string | null;
  /** Opens off-site (new tab, rel=noopener). */
  external?: boolean;
  /** The real publish date is unknown; never flag as new. */
  dateEstimated?: boolean;
}

// ---- Future content models (architecture only, no UI until real items exist) ----
export interface Product {
  id: string;
  name: string;
  kind: 'preset' | 'guide' | 'template' | 'workflow' | 'resource' | 'course';
  status: 'draft' | 'live';
  blurb: string;
  url?: string;
}

export interface Resource {
  id: string;
  title: string;
  kind: 'deck' | 'template' | 'guide' | 'download';
  url: string;
  note?: string;
}

/** Live products. Empty on purpose: BUILD ONCE, ADD PRODUCTS LATER.
 *  Nothing renders from this until an item has status: 'live'. */
export const PRODUCTS: Product[] = [];

/** Downloadable resources (decks, templates, guides). Same rule. */
export const RESOURCES: Resource[] = [];

import { getLatestVideos, getLatestArticles } from './latest-content';
import { getCollection } from 'astro:content';
import { cleanFeedText } from './feed-text';
import { getInstagramPhotos } from './instagram';
import { getSocialLatest } from './social-latest';
import { HIDDEN_VIDEO_IDS, plainTitle } from './videos';
import type { ImageMetadata } from 'astro';

// ---- BE Unconventional HQ: build-time RSS ingestion ----
const BE_RSS = 'https://beunconventionalhq.com/rss.xml';

async function fetchText(url: string, timeoutMs = 10000): Promise<string> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      headers: { 'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)' },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
    return await res.text();
  } finally {
    clearTimeout(t);
  }
}

function rssTag(xml: string, name: string): string | null {
  const m = xml.match(new RegExp(`<${name}>([\\s\\S]*?)</${name}>`));
  return m ? m[1].trim() : null;
}



/** og:image from an article page, so BE entries can carry imagery.
 *  Best-effort: null when the page can't be reached. */
async function fetchOgImage(url: string): Promise<string | null> {
  try {
    const html = await fetchText(url, 8000);
    const m =
      html.match(/<meta[^>]+property="og:image"[^>]+content="([^"]+)"/) ||
      html.match(/<meta[^>]+content="([^"]+)"[^>]+property="og:image"/);
    return m ? m[1] : null;
  } catch {
    return null;
  }
}

export async function getBEArticles(limit = 3): Promise<NetworkItem[]> {
  try {
    const xml = await fetchText(BE_RSS);
    const raws = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)]
      .slice(0, limit)
      .map((m) => m[1]);
    const items = await Promise.all(
      raws.map(async (entry) => {
        const title = rssTag(entry, 'title');
        const url = rssTag(entry, 'link');
        const pubDate = rssTag(entry, 'pubDate');
        if (!title || !url) return null;
        const excerpt = rssTag(entry, 'description');
        const image = await fetchOgImage(url);
        return {
          brand: 'be' as NetworkBrandId,
          kind: 'article' as NetworkKind,
          title: cleanFeedText(title),
          excerpt: excerpt ? cleanFeedText(excerpt).slice(0, 160) : undefined,
          date: pubDate ? new Date(pubDate).toISOString() : new Date(0).toISOString(),
          url,
          image,
          external: true,
        } satisfies NetworkItem;
      })
    );
    const live = items.filter((i) => i !== null) as NetworkItem[];
    return live.length > 0 ? live : BE_FALLBACKS.slice(0, limit);
  } catch {
    return BE_FALLBACKS.slice(0, limit);
  }
}

// Hardcoded fallbacks: real entries from the live feed (Sept 2026).
// The section never renders empty and the build never breaks on a feed outage.
const BE_FALLBACKS: NetworkItem[] = [
  {
    brand: 'be',
    kind: 'article',
    title: 'L.A. Comic Con 2026',
    excerpt: 'Why Downtown Los Angeles Holds the Blueprint for Convention Culture',
    date: new Date('2026-09-15T16:42:35Z').toISOString(),
    url: 'https://beunconventionalhq.com/intel/la-comic-con-2026',
    image: null,
    external: true,
  },
  {
    brand: 'be',
    kind: 'article',
    title: 'Lanterns | The Grounded Blueprint for James Gunn’s DCU',
    excerpt: 'Halfway through its first season, this detective-driven series proves that restrained power scaling and character-focused storytelling are exactly what the new cinematic universe needs.',
    date: new Date('2026-09-08T19:16:40Z').toISOString(),
    url: 'https://beunconventionalhq.com/intel/lanterns-the-grounded-blueprint-for',
    image: null,
    external: true,
  },
];

// ---- Feed assembly ----
const timeOf = (iso: string): number => {
  const t = new Date(iso).getTime();
  return Number.isNaN(t) ? 0 : t;
};

/** The live activity stream: newest first across every source.
 *  Any source that fails simply contributes nothing. */
export interface FeedDepth {
  videos?: number;
  articles?: number;
  be?: number;
}

/** `depth` is how far back to go in each source. The homepage needs the top
 *  few; /latest/ asks for everything. */
export async function getNetworkFeed(limit = 8, depth: FeedDepth = {}): Promise<NetworkItem[]> {
  const [videos, articles, beArticles, projects] = await Promise.all([
    getLatestVideos(depth.videos ?? 3).catch(() => []),
    getLatestArticles(depth.articles ?? 3).catch(() => []),
    getBEArticles(depth.be ?? 3).catch(() => []),
    getCollection('projects').catch(() => []),
  ]);

  const items: NetworkItem[] = [
    ...videos.map(
      (v): NetworkItem => ({
        brand: 'htia',
        kind: 'video',
        title: v.title,
        excerpt: v.description || undefined,
        date: v.date,
        dateEstimated: v.dateEstimated,
        url: v.url,
        image: v.image,
        external: true,
      })
    ),
    ...articles.map(
      (a): NetworkItem => ({
        brand: 'build',
        kind: a.image ? 'article' : 'note',
        title: a.title,
        excerpt: a.subtitle || undefined,
        date: a.date,
        url: a.url,
        image: a.image,
        external: a.isExternal ?? false,
      })
    ),
    ...beArticles,
    ...projects.map(
      (p): NetworkItem => ({
        brand: (p.data.brand as NetworkBrandId | undefined) ?? 'htia',
        kind: 'project',
        title: p.data.title,
        excerpt: p.data.description,
        date:
          p.data.date instanceof Date
            ? p.data.date.toISOString()
            : new Date(p.data.date).toISOString(),
        // No external link: the project's home is the work archive.
        url: p.data.link ?? `${(import.meta.env.BASE_URL ?? '/').replace(/\/?$/, '/')}#work`,
        image: p.data.image ?? null,
        external: p.data.link ? true : false,
      })
    ),
  ];

  return items
    .map((i) => ({ ...i, title: plainTitle(i.title), excerpt: i.excerpt ? cleanFeedText(i.excerpt) : undefined }))
    .sort((a, b) => timeOf(b.date) - timeOf(a.date))
    .slice(0, limit);
}

/** Everything published, for /latest/: the feed above at full depth, plus the
 *  Shorts from the social snapshot and the Capture Create Caffeinate photos. */
export async function getAllUpdates(): Promise<UpdateItem[]> {
  const [feed, photos] = await Promise.all([
    getNetworkFeed(400, { videos: 60, articles: 60, be: 60 }),
    getInstagramPhotos().catch(() => []),
  ]);
  const seen = new Set(feed.map((i) => i.url));
  const latestShorts = getSocialLatest().latest.youtube_shorts ?? [];
  const covers = await Promise.all(latestShorts.map((s) => shortCover(s.id, s.thumbnail)));
  const shorts = latestShorts.flatMap((s, i): UpdateItem[] => {
    if (!s.url || !s.title || !s.published_at || seen.has(s.url) || HIDDEN_VIDEO_IDS.has(s.id)) return [];
    return [{
      brand: 'htia',
      kind: 'short',
      title: plainTitle(s.title),
      date: s.published_at,
      url: s.url,
      image: covers[i],
      external: true,
    }];
  });
  const shots = photos.filter((p) => !p.removed).map((p): UpdateItem => ({
    brand: 'ccc',
    kind: 'photos',
    title: firstSentence(p.caption) || p.location,
    date: p.timestamp,
    url: p.permalink,
    localImage: p.image,
    external: true,
  }));
  return [...feed, ...shorts, ...shots].sort((a, b) => timeOf(b.date) - timeOf(a.date));
}

/** The tall frame YouTube keeps for most Shorts. Where there is none it
 *  answers 404 with a grey tile, so ask first and use the wide one instead. */
async function shortCover(id: string, fallback: string | null): Promise<string | null> {
  const tall = `https://i.ytimg.com/vi/${id}/oardefault.jpg`;
  try {
    const res = await fetch(tall, { method: 'HEAD', signal: AbortSignal.timeout(6000) });
    return res.ok ? tall : fallback;
  } catch {
    return fallback;
  }
}

export interface UpdateItem extends NetworkItem {
  /** A picture in this repo, so the build can size it. */
  localImage?: ImageMetadata;
}

/** Captions run long: the first sentence, cut at a word if it still does. */
function firstSentence(text: string): string {
  const clean = cleanFeedText(text ?? '').replace(/#\S+/g, '').replace(/\s+/g, ' ').trim();
  const first = clean.match(/^.*?[.!?](?=\s|$)/)?.[0] ?? clean;
  return first.length <= 90 ? first : `${first.slice(0, 88).replace(/\s+\S*$/, '')}\u2026`;
}
