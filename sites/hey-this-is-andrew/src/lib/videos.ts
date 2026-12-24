/**
 * The videos the site shows, newest first: videos.json without the ones named
 * in src/data/hidden-videos.json. The homepage, Links and search all read this.
 */
import committed from '../data/videos.json';
import hidden from '../data/hidden-videos.json';
import { cleanFeedText } from './feed-text';
import { formatFeedDate } from './dates';
import { getSocialLatest } from './social-latest';

interface RawVideo {
  id?: string;
  title?: string;
  published_at?: string;
  url?: string;
  thumbnail?: string;
  imageSrcset?: string;
  isShort?: boolean;
  contentType?: string;
}

export interface SiteVideo {
  id: string;
  title: string;
  href: string;
  iso: string;
  date: string;
  image: string;
  srcset: string;
}

export const HIDDEN_VIDEO_IDS = new Set<string>(hidden);

/** A feed title, without the long dashes this site never uses. */
export const plainTitle = (text: string) => cleanFeedText(text).replace(/\s*\u2014\s*/g, ': ');

const shortDate = (iso?: string | null) => {
  const ms = Date.parse(iso ?? '');
  return Number.isFinite(ms) ? formatFeedDate(new Date(ms), { month: 'short', day: 'numeric', year: 'numeric' }) : '';
};

export function getVideos(limit = Infinity): SiteVideo[] {
  return (committed as RawVideo[])
    .filter((v) => v.id && v.title && !v.isShort && v.contentType !== 'short' && !HIDDEN_VIDEO_IDS.has(v.id))
    .sort((a, b) => Date.parse(b.published_at ?? '') - Date.parse(a.published_at ?? ''))
    .slice(0, limit)
    .map((v) => ({
      id: v.id!,
      title: plainTitle(v.title!),
      href: v.url || `https://www.youtube.com/watch?v=${v.id}`,
      iso: v.published_at ?? '',
      date: shortDate(v.published_at),
      image: v.thumbnail || `https://i.ytimg.com/vi/${v.id}/maxresdefault.jpg`,
      srcset: v.imageSrcset || `https://i.ytimg.com/vi/${v.id}/maxresdefault.jpg 1280w, https://i.ytimg.com/vi/${v.id}/sddefault.jpg 640w`,
    }));
}

export function getShorts(limit = 8) {
  return (getSocialLatest().latest?.youtube_shorts ?? [])
    .filter((s) => s?.id && s.title && !HIDDEN_VIDEO_IDS.has(s.id))
    .slice(0, limit)
    .map((s) => ({
      youtubeId: s.id,
      title: plainTitle(s.title as string),
      date: shortDate(s.published_at),
      src: s.thumbnail || `https://i.ytimg.com/vi/${s.id}/hqdefault.jpg`,
      href: `https://www.youtube.com/shorts/${s.id}`,
    }));
}
