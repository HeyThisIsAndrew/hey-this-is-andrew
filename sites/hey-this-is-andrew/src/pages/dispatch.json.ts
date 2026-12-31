// The feed this site's social Worker reads (automation/). It lists only what
// Andrew published on this site's own channels: the YouTube channel and
// Coffee Talk. BE Unconventional HQ has its own feed, Worker and accounts.
import type { APIContext } from 'astro';
import { buildDispatchFeed } from '@andrew/automation/feed';
import videos from '../data/videos.json';
import { getShorts, getVideos } from '../lib/videos';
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
  // Use the same visibility rules as the homepage. Reclassification between
  // long-form and Shorts must never announce the same YouTube ID twice.
  const summaries = new Map(videos.map(video => [video.id, video.description]));
  const feed = buildDispatchFeed({
    siteUrl,
    title: 'Hey This Is Andrew',
    entries: [
      ...getVideos().map((video) => ({
        id: `youtube:${video.id}`,
        kind: 'video' as const,
        title: cleanFeedText(video.title),
        link: video.href,
        summary: sentences(summaries.get(video.id) ?? ""),
        pubDate: video.iso,
        imageUrl: video.image,
      })),
      ...getShorts().map((short) => ({
        id: `youtube:${short.youtubeId}`,
        kind: 'video' as const,
        title: short.title,
        link: short.href,
        pubDate: short.iso,
        imageUrl: short.cover,
        section: 'Shorts',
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
    ].filter(entry => Date.parse(entry.pubDate) <= Date.now()),
  });
  return new Response(JSON.stringify(feed), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
}
