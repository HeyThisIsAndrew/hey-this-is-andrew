import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import releases from '../automation/site-releases.json' with { type: 'json' };
import { selectPersonalFeed } from '../automation/sources.mjs';
import { cleanFeedText } from '../src/lib/feed-text.ts';

const read = name => JSON.parse(readFileSync(new URL('../src/data/' + name + '.json', import.meta.url), 'utf8'));

// Start with a qualifying release. An embedded video may use the video layout
// for manual export, but its parent remains the only dispatch entry.
export function storiesFor(feed) {
  const articles = read('articles');
  const hidden = new Set(read('hidden-videos'));
  const videos = new Map([...read('videos'), ...read('shorts')].map(v => [v.id, v]));
  const images = read('article-images');
  return selectPersonalFeed(feed, feed.home).items.flatMap(item => {
    const article = item.kind === 'article' && articles.find(a => a.link === item.sourceUrl);
    if (article && (article.editorial?.hidden || article.editorial?.noSocial || article.noSocial)) return [];
    const release = releases.find(r => 'release:' + r.id === item.guid);
    const original = release?.imageUrl || article?.editorial?.image || article?.image;
    const local = original && URL.canParse(original, feed.home) ? new URL(original, feed.home) : null;
    const publicPath = local?.origin === new URL(feed.home).origin ? local.pathname : null;
    // Use the site's uncropped source, never the dispatch feed's 16:9 CDN crop.
    let cached = images[original];
    if (!cached && original?.includes('/image/fetch/')) {
      try { cached = images[decodeURIComponent(original.split('/').pop())]; }
      catch { /* A malformed CDN URL can still be replaced with --art. */ }
    }
    const largest = cached?.srcset?.split(', ').at(-1)?.split(' ')[0] || cached?.src;
    const path = largest || publicPath;
    const asset = /^\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_.-]+\.(?:jpe?g|webp|png)$/i.test(path)
      ? new URL('../public' + path, import.meta.url) : null;
    const art = asset && existsSync(asset) ? fileURLToPath(asset) : undefined;
    const parent = {
      guid: item.guid, title: item.title, kind: item.kind, art,
      destination: item.guid.startsWith('substack:') ? 'READ ON SUBSTACK' : 'ON THE SITE',
    };
    const choices = [parent];
    const embeds = article?.bodyHtml?.matchAll(/<youtube-embed\s+video-id="([\w-]{11})"/g) ?? [];
    for (const [, id] of embeds) {
      const video = videos.get(id);
      if (!video?.title || hidden.has(id) || !(Date.parse(video.published_at) <= Date.now()) ||
          choices.some(c => c.video === id)) continue;
      choices.push({ ...parent, video: id, kind: 'video', title: cleanFeedText(video.title), destination: 'WATCH ON YOUTUBE' });
    }
    return choices;
  });
}

export function builtStories() {
  const file = ['../dist/client/dispatch.json', '../dist/dispatch.json']
    .map(path => new URL(path, import.meta.url)).find(existsSync);
  if (!file) throw new Error('Run pnpm cf build hey-this-is-andrew first.');
  const feed = JSON.parse(readFileSync(file, 'utf8'));
  if (!feed.sourcePolicy) throw new Error('The build predates personal source checks. Run pnpm cf build hey-this-is-andrew.');
  return storiesFor(feed);
}
