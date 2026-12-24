// The feed this site's social Worker reads (automation/). It lists only what
// Andrew published on this site's own channels: the YouTube channel and
// Coffee Talk. BE Unconventional HQ has its own feed, Worker and accounts.
import type { APIContext } from 'astro';
import { buildDispatchFeed } from '@andrew/automation/feed';
import videos from '../data/videos.json';
import { articleHref, getAllArticles } from '../lib/articles';
import { cleanFeedText } from '../lib/feed-text';

export const prerender = true;

/** The whole sentences that fit; a description cut mid-thought says nothing. */
function sentences(text: string, max = 220): string {
  const clean = cleanFeedText(text).replace(/\s+/g, ' ').trim();
  const kept = clean.slice(0, max).match(/^.*[.!?](?=\s|$)/)?.[0];
  return kept ?? '';
}

export function GET(context: APIContext) {
  const siteUrl = new URL(import.meta.env.BASE_URL, context.site).href;
  const feed = buildDispatchFeed({
    siteUrl,
    title: 'Hey This Is Andrew',
    entries: [
      ...videos.map((video) => ({
        id: `youtube:${video.id}`,
        kind: 'video' as const,
        title: cleanFeedText(video.title),
        link: video.url,
        summary: sentences(video.description),
        pubDate: video.published_at,
        imageUrl: video.thumbnail,
      })),
      ...getAllArticles().map((article) => ({
        id: `substack:${article.guid}`,
        kind: 'article' as const,
        title: cleanFeedText(article.title),
        link: articleHref(article),
        summary: cleanFeedText(article.excerpt),
        pubDate: article.isoDate,
        imageUrl: article.image,
      })),
    ],
  });
  return new Response(JSON.stringify(feed), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
}
