// Only published personal content enters social distribution and Kit drafts.
import type { APIContext } from 'astro';
import { buildDispatchFeed } from '@andrew/automation/feed';
import { articleHref, getAllArticles } from '../lib/articles';
import { cleanFeedText } from '../lib/feed-text';
import { HTIA_NEWSLETTER_THEME } from '../../email/theme.mjs';
import { articleEntry, selectPersonalFeed, siteEntries } from '../../automation/sources.mjs';

export const prerender = true;

export function GET(context: APIContext) {
  const siteUrl = new URL(import.meta.env.BASE_URL.replace(/\/?$/, '/'), context.site).href;
  const entries = getAllArticles().flatMap(article => {
    const entry = articleEntry(article, articleHref(article), siteUrl);
    if (!entry || !(Date.parse(entry.pubDate) <= Date.now())) return [];
    return [{ ...entry, title: cleanFeedText(entry.title), summary: cleanFeedText(entry.summary) }];
  });
  const feed = buildDispatchFeed({
    siteUrl, title: 'Hey This Is Andrew', entries: [...entries, ...siteEntries(siteUrl)],
    newsletter: { ...HTIA_NEWSLETTER_THEME, siteUrl },
  });
  return Response.json(selectPersonalFeed({ ...feed, home: siteUrl, sourcePolicy: 'personal-releases-v1' }, siteUrl));
}
