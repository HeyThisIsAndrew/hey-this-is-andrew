#!/usr/bin/env node
/**
 * YouTube -> Local JSON ingestion sync for hey-this-is-andrew.
 *
 * Primary source (when YOUTUBE_API_KEY is set):
 *   YouTube Data API v3 (`channels.list` -> `playlistItems.list` -> `videos.list`)
 *   with explicit Shorts / long-form / live classification, deleted/private
 *   pruning (50% safety floor), and ETag `?v=<hex>` thumbnail versioning.
 *
 * Fallback source (keyless local dev or when YOUTUBE_API_KEY is unset):
 *   Public long-form Atom playlist feed:
 *   https://www.youtube.com/feeds/videos.xml?playlist_id=UULFNn5badDO7pbspeS6noInCw
 *
 * Also keeps src/data/shorts.json, every public Short (see sync-shorts.mjs).
 *
 * Never writes social-latest.json. Dry-run by default; pass --execute to write.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildShorts, readShorts, SHORTS_PLAYLIST_ID } from './sync-shorts.mjs';
import { withFileLock } from '@andrew/content-pipeline/file-lock';
import {
  isThumbnailVersion,
  parseThumbnailEtag,
  versionedThumbnail,
} from '@andrew/content-pipeline/youtube/thumbnail-version';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const CHANNEL_ID = 'UCNn5badDO7pbspeS6noInCw';
export const LONGFORM_PLAYLIST_ID = 'UULFNn5badDO7pbspeS6noInCw';
export const FEED_URL = `https://www.youtube.com/feeds/videos.xml?playlist_id=${LONGFORM_PLAYLIST_ID}`;

export const YT_THUMB_VARIANTS = [
  { name: 'maxresdefault', w: 1280 },
  { name: 'sddefault', w: 640 },
  { name: 'hqdefault', w: 480 },
];

const API_BASE = 'https://www.googleapis.com/youtube/v3';
const SHORTS_MAX_SECONDS = 61;
const PRUNE_SAFETY_FLOOR_RATIO = 0.5;
const PRUNE_MIN_EXISTING_COUNT = 4;

function decodeXmlEntities(text) {
  return String(text || '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

/**
 * Parse an ISO-8601 YouTube duration (e.g. "PT1M30S", "PT45S", "PT1H2M3S")
 * into whole seconds, or null if missing/unparseable.
 */
export function parseIsoDurationSeconds(iso) {
  if (!iso || typeof iso !== 'string') return null;
  const match = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(iso.trim());
  if (!match) return null;
  const days = Number(match[1] || 0);
  const hours = Number(match[2] || 0);
  const minutes = Number(match[3] || 0);
  const seconds = Number(match[4] || 0);
  const total = days * 86400 + hours * 3600 + minutes * 60 + seconds;
  return Number.isFinite(total) ? total : null;
}

/**
 * Classify a video as long-form ('video'), Short ('short'), or live ('live').
 */
export function classifyVideoContent({
  durationSeconds = null,
  isLive = false,
  isShortHint = false,
  title = '',
  description = '',
  tags = [],
} = {}) {
  if (isLive) {
    return { contentType: 'live', isShort: false, isLive: true, durationSeconds };
  }

  const combined = `${title} ${description} ${(Array.isArray(tags) ? tags : []).join(' ')}`.toLowerCase();
  const hasShortTag = /#shorts?\b/.test(combined);
  const shortByDuration = durationSeconds !== null && durationSeconds > 0 && durationSeconds <= SHORTS_MAX_SECONDS;
  const isShort = Boolean(isShortHint || shortByDuration || hasShortTag);

  return {
    contentType: isShort ? 'short' : 'video',
    isShort,
    isLive: false,
    durationSeconds,
  };
}

/**
 * Parses Atom XML feed entries into video records.
 * Also extracts `<at:deleted-entry ref="yt:video:..."/>` IDs for removal signals.
 */
export function parseYouTubeAtomFeed(xmlText) {
  if (!xmlText || typeof xmlText !== 'string') return [];
  const entries = [];
  const entryMatches = xmlText.matchAll(/<entry>([\s\S]*?)<\/entry>/g);

  for (const match of entryMatches) {
    const block = match[1];
    const idMatch = block.match(/<yt:videoId>(.*?)<\/yt:videoId>/) || block.match(/<id>yt:video:(.*?)<\/id>/);
    const titleMatch = block.match(/<title>(.*?)<\/title>/);
    const pubMatch = block.match(/<published>(.*?)<\/published>/);
    const descMatch = block.match(/<media:description>([\s\S]*?)<\/media:description>/);
    const thumbMatch = block.match(/<media:thumbnail[^>]+url="([^"]+)"/);

    if (idMatch && idMatch[1]) {
      const id = idMatch[1].trim();
      const title = decodeXmlEntities(titleMatch ? titleMatch[1].trim() : '');
      const published = pubMatch ? pubMatch[1].trim() : new Date().toISOString();
      const description = decodeXmlEntities(descMatch ? descMatch[1].trim() : '').slice(0, 300);
      const defaultThumb = thumbMatch ? thumbMatch[1] : `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;

      entries.push({
        id,
        title,
        description,
        published_at: published,
        url: `https://www.youtube.com/watch?v=${id}`,
        thumbnail: defaultThumb,
      });
    }
  }

  return entries;
}

/** Extract deleted video IDs from Atom `<at:deleted-entry>` tags. */
export function parseYouTubeDeletedIds(xmlText) {
  if (!xmlText || typeof xmlText !== 'string') return [];
  const ids = [];
  const matches = xmlText.matchAll(/<at:deleted-entry[^>]*\bref="yt:video:([^"]+)"/g);
  for (const m of matches) {
    if (m[1]) ids.push(m[1].trim());
  }
  return ids;
}

/**
 * HEAD-probe thumbnail URLs to build responsive srcset and capture ETag version.
 */
export async function probeThumbnailVariants(videoId, fetchFn = fetch, existingVersion = '') {
  const variants = YT_THUMB_VARIANTS.map((v) => ({
    ...v,
    url: `https://i.ytimg.com/vi/${videoId}/${v.name}.jpg`,
  }));

  const probed = await Promise.all(
    variants.map(async (v) => {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 4000);
      try {
        const res = await fetchFn(v.url, { method: 'HEAD', signal: ctrl.signal });
        if (!res.ok) return { ...v, bytes: 0, etagVersion: '' };
        const len = parseInt(res.headers.get('content-length') ?? '0', 10);
        const etagVersion = parseThumbnailEtag(res.headers.get('etag'));
        return { ...v, bytes: Number.isNaN(len) ? 0 : len, etagVersion };
      } catch {
        return { ...v, bytes: 0, etagVersion: '' };
      } finally {
        clearTimeout(t);
      }
    }),
  );

  // YouTube serves a ~120px 1097-byte placeholder image for missing HD variants.
  // 20,000 bytes cleanly filters placeholders out.
  const good = probed.filter((v) => v.bytes > 20000);
  const detectedVersion =
    good.find((v) => isThumbnailVersion(v.etagVersion))?.etagVersion ||
    probed.find((v) => isThumbnailVersion(v.etagVersion))?.etagVersion ||
    (isThumbnailVersion(existingVersion) ? existingVersion : '');

  if (good.length === 0) {
    const fallback = versionedThumbnail(variants[2].url, detectedVersion);
    return {
      thumbnail: fallback,
      imageSrcset: `${fallback} 480w`,
      ...(detectedVersion ? { thumbnailVersion: detectedVersion } : {}),
    };
  }

  const versioned = good.map((v) => ({
    ...v,
    url: versionedThumbnail(v.url, detectedVersion),
  }));

  return {
    thumbnail: versioned[0].url,
    imageSrcset: versioned.map((v) => `${v.url} ${v.w}w`).join(', '),
    ...(detectedVersion ? { thumbnailVersion: detectedVersion } : {}),
  };
}

/**
 * Fetch authoritative channel uploads via YouTube Data API v3.
 * Verifies the returned channel ID matches `channelId` before returning records.
 */
export async function fetchChannelUploadsApiV3({
  apiKey,
  channelId = CHANNEL_ID,
  fetchImpl = fetch,
  maxPages = 10,
  nowIso = new Date().toISOString(),
}) {
  if (!apiKey) {
    throw new Error('YOUTUBE_API_KEY is required for API v3 sync.');
  }

  const channelUrl = new URL(`${API_BASE}/channels`);
  channelUrl.searchParams.set('part', 'contentDetails,snippet');
  channelUrl.searchParams.set('id', channelId);
  channelUrl.searchParams.set('key', apiKey);

  const channelRes = await fetchImpl(channelUrl.toString());
  if (!channelRes.ok) {
    throw new Error(`channels.list failed: HTTP ${channelRes.status}`);
  }
  const channelJson = await channelRes.json();
  const channelItem = channelJson?.items?.[0];
  if (!channelItem) {
    throw new Error(`Channel not found for id=${channelId}`);
  }
  if (channelItem.id !== channelId) {
    throw new Error(`Channel ID mismatch: expected ${channelId}, got ${channelItem.id}`);
  }

  const uploadsPlaylistId = channelItem?.contentDetails?.relatedPlaylists?.uploads;
  if (!uploadsPlaylistId) {
    throw new Error(`Uploads playlist missing for channel ${channelId}`);
  }

  // YouTube's own list of the channel's Shorts: length alone cannot tell a
  // two-minute Short from a two-minute video. Without it, length decides.
  const shortIds = new Set();
  let shortsListed = false;
  for (let page = 0, token = ''; page < maxPages; page += 1) {
    const url = new URL(`${API_BASE}/playlistItems`);
    url.searchParams.set('part', 'contentDetails');
    url.searchParams.set('playlistId', SHORTS_PLAYLIST_ID);
    url.searchParams.set('maxResults', '50');
    if (token) url.searchParams.set('pageToken', token);
    url.searchParams.set('key', apiKey);
    const res = await fetchImpl(url.toString());
    if (!res.ok) {
      shortsListed = false;
      break;
    }
    const json = await res.json();
    for (const item of json?.items ?? []) if (item?.contentDetails?.videoId) shortIds.add(item.contentDetails.videoId);
    token = json?.nextPageToken || '';
    if (!token) {
      shortsListed = shortIds.size > 0;
      break;
    }
  }

  const videoIds = [];
  let pageToken = '';
  for (let page = 0; page < maxPages; page += 1) {
    const plUrl = new URL(`${API_BASE}/playlistItems`);
    plUrl.searchParams.set('part', 'contentDetails');
    plUrl.searchParams.set('playlistId', uploadsPlaylistId);
    plUrl.searchParams.set('maxResults', '50');
    if (pageToken) plUrl.searchParams.set('pageToken', pageToken);
    plUrl.searchParams.set('key', apiKey);

    const plRes = await fetchImpl(plUrl.toString());
    if (!plRes.ok) {
      throw new Error(`playlistItems.list failed: HTTP ${plRes.status}`);
    }
    const plJson = await plRes.json();
    for (const item of plJson?.items ?? []) {
      const vid = item?.contentDetails?.videoId;
      if (vid && !videoIds.includes(vid)) videoIds.push(vid);
    }
    pageToken = plJson?.nextPageToken || '';
    if (!pageToken) break;
  }

  const videos = [];
  for (let i = 0; i < videoIds.length; i += 50) {
    const chunk = videoIds.slice(i, i + 50);
    const vUrl = new URL(`${API_BASE}/videos`);
    vUrl.searchParams.set('part', 'snippet,contentDetails,status,liveStreamingDetails,statistics');
    vUrl.searchParams.set('id', chunk.join(','));
    vUrl.searchParams.set('key', apiKey);

    const vRes = await fetchImpl(vUrl.toString());
    if (!vRes.ok) {
      throw new Error(`videos.list failed: HTTP ${vRes.status}`);
    }
    const vJson = await vRes.json();
    for (const item of vJson?.items ?? []) {
      const id = item?.id;
      const snippet = item?.snippet || {};
      if (!id) continue;
      if (snippet.channelId && snippet.channelId !== channelId) {
        throw new Error(`Video ${id} belongs to unexpected channel ${snippet.channelId}`);
      }

      const privacyStatus = item?.status?.privacyStatus || 'public';
      const durationSeconds = parseIsoDurationSeconds(item?.contentDetails?.duration);
      const isLive = Boolean(
        item?.liveStreamingDetails ||
        (snippet.liveBroadcastContent && snippet.liveBroadcastContent !== 'none'),
      );
      const cls = classifyVideoContent({
        durationSeconds,
        isLive,
        title: snippet.title || '',
        description: snippet.description || '',
        tags: snippet.tags || [],
      });
      if (shortsListed && !isLive) {
        cls.isShort = shortIds.has(id);
        cls.contentType = cls.isShort ? 'short' : 'video';
      }

      const bestThumb =
        snippet.thumbnails?.maxres?.url ||
        snippet.thumbnails?.standard?.url ||
        snippet.thumbnails?.high?.url ||
        `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;

      videos.push({
        id,
        title: snippet.title || '',
        description: String(snippet.description || '').slice(0, 300),
        published_at: snippet.publishedAt || nowIso,
        url: cls.isShort
          ? `https://www.youtube.com/shorts/${id}`
          : `https://www.youtube.com/watch?v=${id}`,
        thumbnail: bestThumb,
        contentType: cls.contentType,
        isShort: cls.isShort,
        isLive: cls.isLive,
        durationSeconds: cls.durationSeconds,
        visibility: privacyStatus,
        ...(item?.statistics?.viewCount !== undefined
          ? { viewCount: Number(item.statistics.viewCount) }
          : {}),
        syncedAt: nowIso,
      });
    }
  }

  return {
    channelId: channelItem.id,
    uploadsPlaylistId,
    totalUploadIds: videoIds.length,
    videos,
    authoritative: true,
  };
}

/**
 * Legacy-compatible merge helper: preserves existing records and sorts newest first.
 */
export function mergeVideos(existingVideos, newVideos) {
  const map = new Map();
  for (const v of existingVideos) {
    if (v && v.id) map.set(v.id, v);
  }
  for (const v of newVideos) {
    if (!v || !v.id) continue;
    const prev = map.get(v.id) || {};
    map.set(v.id, {
      ...prev,
      ...v,
      thumbnail: v.thumbnail || prev.thumbnail,
      imageSrcset: v.imageSrcset || prev.imageSrcset,
      ...(v.thumbnailVersion || prev.thumbnailVersion
        ? { thumbnailVersion: v.thumbnailVersion || prev.thumbnailVersion }
        : {}),
    });
  }

  return Array.from(map.values()).sort(
    (a, b) => new Date(b.published_at || b.date).getTime() - new Date(a.published_at || a.date).getTime(),
  );
}

/**
 * Merge, classify, and optionally prune deleted/private videos with a 50% safety floor.
 * When `authoritative` is true (API v3 full uploads scan), videos that are missing or
 * non-public are excluded from the active snapshot and returned in `pruned`.
 */
export function pruneAndMergeVideos(
  existingVideos,
  incomingVideos,
  {
    authoritative = false,
    includeShorts = false,
    knownDeletedIds = [],
  } = {},
) {
  const deletedSet = new Set(knownDeletedIds.filter(Boolean));
  const safeExisting = Array.isArray(existingVideos) ? existingVideos.filter((v) => v && v.id) : [];

  const eligibleIncoming = (Array.isArray(incomingVideos) ? incomingVideos : []).filter((v) => {
    if (!v || !v.id) return false;
    if (deletedSet.has(v.id)) return false;
    if (v.visibility && v.visibility !== 'public') return false;
    if (v.isLive) return false;
    if (!includeShorts && v.isShort) return false;
    return true;
  });

  if (authoritative) {
    const existingActive = safeExisting.filter((v) => includeShorts || !v.isShort);
    const activeFloor = Math.ceil(existingActive.length * PRUNE_SAFETY_FLOOR_RATIO);
    if (existingActive.length >= PRUNE_MIN_EXISTING_COUNT && eligibleIncoming.length < activeFloor) {
      throw new Error(
        `Safety floor triggered: fetched ${eligibleIncoming.length} active videos vs ${existingActive.length} existing (floor ${activeFloor}). Refusing to prune.`,
      );
    }

    const incomingIds = new Set(eligibleIncoming.map((v) => v.id));
    const pruned = safeExisting
      .filter((v) => !incomingIds.has(v.id))
      .map((v) => v.id);

    const existingMap = new Map(safeExisting.map((v) => [v.id, v]));
    const merged = eligibleIncoming
      .map((v) => {
        const prev = existingMap.get(v.id) || {};
        return {
          ...prev,
          ...v,
          thumbnail: v.thumbnail || prev.thumbnail,
          imageSrcset: v.imageSrcset || prev.imageSrcset,
          ...(v.thumbnailVersion || prev.thumbnailVersion
            ? { thumbnailVersion: v.thumbnailVersion || prev.thumbnailVersion }
            : {}),
        };
      })
      .sort((a, b) => new Date(b.published_at || b.date).getTime() - new Date(a.published_at || a.date).getTime());

    return { merged, pruned, safetyTripped: false };
  }

  // Non-authoritative (Atom rolling window): keep older records, drop explicit deleted IDs.
  const keptExisting = safeExisting.filter((v) => !deletedSet.has(v.id));
  const pruned = safeExisting.filter((v) => deletedSet.has(v.id)).map((v) => v.id);
  const merged = mergeVideos(keptExisting, eligibleIncoming);
  return { merged, pruned, safetyTripped: false };
}

/**
 * Strip volatile timestamp fields so unchanged hourly syncs do not churn git history.
 */
export function stableVideosSnapshot(videos) {
  return JSON.stringify(
    (Array.isArray(videos) ? videos : []).map((v) => {
      if (!v || typeof v !== 'object') return v;
      const { syncedAt: _syncedAt, ...rest } = v;
      return rest;
    }),
  );
}

export function writeJsonAtomic(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmp = `${filePath}.${process.pid}.tmp`;
  try {
    fs.writeFileSync(tmp, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
    fs.renameSync(tmp, filePath);
  } finally {
    fs.rmSync(tmp, { force: true });
  }
}

export function parseCliArgs(argv = process.argv.slice(2)) {
  const opts = {
    execute: argv.includes('--execute'),
    includeShorts: argv.includes('--include-shorts'),
    channelId: CHANNEL_ID,
    dataPath: path.resolve(__dirname, '../src/data/videos.json'),
    shortsOut: path.resolve(__dirname, '../src/data/shorts.json'),
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--channel-id' && argv[i + 1]) opts.channelId = argv[++i];
    else if (arg === '--out' && argv[i + 1]) opts.dataPath = path.resolve(argv[++i]);
    else if (arg === '--shorts-out' && argv[i + 1]) opts.shortsOut = path.resolve(argv[++i]);
  }
  return opts;
}

const PUBLIC_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (compatible; HeyThisIsAndrewContentSync/1.0)',
  'Accept-Language': 'en-US',
};

async function readPublic(url, fetchImpl) {
  const res = await fetchImpl(url, { headers: PUBLIC_HEADERS, signal: AbortSignal.timeout(12000) });
  if (!res.ok) throw Object.assign(new Error(`YouTube HTTP ${res.status}`), { status: res.status });
  return res.text();
}

// Read data as JSON only. The public Videos tab excludes the Shorts and Live tabs.
// It is never an authoritative inventory, so it cannot prune our snapshot.
export async function latestPublicVideos(channelId, existingById, fetchImpl, tab = 'videos') {
  const shorts = tab === 'shorts';
  const html = await readPublic(`https://www.youtube.com/@HeyThisIsAndrew/${tab}`, fetchImpl);
  const data = JSON.parse(html.match(/var ytInitialData = (\{.*?\});<\/script>/s)?.[1] ?? 'null');
  const selected = data?.contents?.twoColumnBrowseResultsRenderer?.tabs?.find(t => t.tabRenderer?.selected)?.tabRenderer;
  if (data?.metadata?.channelMetadataRenderer?.externalId !== channelId ||
      !selected?.endpoint?.commandMetadata?.webCommandMetadata?.url?.endsWith('/' + tab)) {
    throw new Error('Cannot verify the public YouTube Videos tab');
  }
  const ids = (selected.content?.richGridRenderer?.contents ?? []).map(row => {
    const item = row.richItemRenderer?.content;
    if (shorts) return item?.shortsLockupViewModel?.onTap?.innertubeCommand?.reelWatchEndpoint?.videoId;
    const card = item?.lockupViewModel;
    return card?.contentType === 'LOCKUP_CONTENT_TYPE_VIDEO' ? card.contentId : item?.videoRenderer?.videoId;
  }).filter(id => /^[\w-]{11}$/.test(id ?? '')).slice(0, 6);
  if (!ids.length) throw new Error('Empty YouTube Videos tab');
  const videos = [];
  for (const id of new Set(ids)) {
    if (existingById.has(id)) continue;
    const url = `https://www.youtube.com/watch?v=${id}`;
    const page = await readPublic(url, fetchImpl);
    const player = JSON.parse(page.match(/var ytInitialPlayerResponse = (\{.*?\});<\/script>/s)?.[1] ?? 'null');
    const v = player?.videoDetails;
    const meta = player?.microformat?.playerMicroformatRenderer;
    if (player?.playabilityStatus?.status !== 'OK' || v?.videoId !== id || v.channelId !== channelId ||
        v.isPrivate !== false || v.isLiveContent !== false || meta?.isUnlisted !== false ||
        meta.isShortsEligible !== shorts || meta.liveBroadcastDetails || !v.title ||
        !Number.isFinite(Date.parse(meta.publishDate)) || Date.parse(meta.publishDate) > Date.now()) continue;
    videos.push({ id, title: v.title, description: (v.shortDescription ?? '').slice(0, 300),
      published_at: new Date(meta.publishDate).toISOString(), url,
      thumbnail: `https://i.ytimg.com/vi/${id}/hqdefault.jpg` });
  }
  if (!videos.length && !existingById.has(ids[0])) throw new Error('Could not verify the newest upload');
  return videos;
}

export async function readLongform({ feedUrl = FEED_URL, channelId = CHANNEL_ID, existingById, fetchImpl,
  sleep = ms => new Promise(resolve => setTimeout(resolve, ms)) }) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const xml = await readPublic(feedUrl, fetchImpl);
      const videos = parseYouTubeAtomFeed(xml);
      if (!videos.length) throw new Error('Empty YouTube Atom response');
      return { videos, deleted: parseYouTubeDeletedIds(xml) };
    } catch (err) {
      if (err.status && err.status < 500 && ![408, 429].includes(err.status)) throw err;
      if (attempt < 2) await sleep(1000 * 2 ** attempt);
    }
  }
  console.warn('[sync-youtube] Atom unavailable, checking the public Videos tab.');
  return { videos: await latestPublicVideos(channelId, existingById, fetchImpl), deleted: [] };
}

export async function runSync(options = {}) {
  const cli = parseCliArgs();
  const execute = options.execute ?? cli.execute;
  const includeShorts = options.includeShorts ?? cli.includeShorts;
  const channelId = options.channelId ?? cli.channelId;
  const feedUrl = options.feedUrl ?? FEED_URL;
  const dataPath = options.dataPath ?? cli.dataPath;
  // Tests that point dataPath elsewhere never touch the real Shorts file.
  const shortsOut = options.shortsOut ?? (options.dataPath ? null : cli.shortsOut);
  const apiKey = options.apiKey ?? (process.env.YOUTUBE_API_KEY || '').trim();
  const fetchImpl = options.fetchImpl ?? fetch;

  let existing = [];
  if (fs.existsSync(dataPath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
      if (Array.isArray(parsed)) existing = parsed;
    } catch {
      existing = [];
    }
  }
  const existingById = new Map(existing.map((v) => [v.id, v]));

  let incoming = [];
  let authoritative = false;
  let knownDeletedIds = [];
  let shorts = [];

  if (apiKey) {
    console.log(`[sync-youtube] Fetching authoritative uploads via API v3 for channel ${channelId}`);
    const apiResult = await fetchChannelUploadsApiV3({ apiKey, channelId, fetchImpl });
    authoritative = apiResult.authoritative;
    incoming = apiResult.videos;
    shorts = incoming.filter((v) => v.isShort && v.visibility === 'public' && !v.isLive);
    console.log(`[sync-youtube] API v3 returned ${incoming.length} videos (${shorts.length} shorts).`);
  } else {
    console.log(`[sync-youtube] YOUTUBE_API_KEY not set; fetching Atom feed fallback: ${feedUrl}`);
    const result = await readLongform({ feedUrl, channelId, existingById, fetchImpl });
    incoming = result.videos;
    knownDeletedIds = result.deleted;
    console.log(`[sync-youtube] Received ${incoming.length} long-form videos.`);
  }

  for (const item of incoming) {
    if (!includeShorts && item.isShort) continue;
    if (item.isLive) continue;
    if (item.visibility && item.visibility !== 'public') continue;
    try {
      const prevVersion = existingById.get(item.id)?.thumbnailVersion || '';
      const thumbs = await probeThumbnailVariants(item.id, fetchImpl, prevVersion);
      item.thumbnail = thumbs.thumbnail;
      item.imageSrcset = thumbs.imageSrcset;
      if (thumbs.thumbnailVersion) item.thumbnailVersion = thumbs.thumbnailVersion;
    } catch (err) {
      console.warn(`[sync-youtube] Thumbnail probe failed for ${item.id}:`, err);
    }
  }

  const { merged, pruned } = pruneAndMergeVideos(existing, incoming, {
    authoritative,
    includeShorts,
    knownDeletedIds,
  });

  if (pruned.length > 0) {
    console.log(`[sync-youtube] Pruned ${pruned.length} deleted/private/removed video(s).`);
  }
  console.log(`[sync-youtube] Total active videos: ${merged.length}`);

  const changed = stableVideosSnapshot(existing) !== stableVideosSnapshot(merged);

  // The Shorts list stands on its own: if YouTube will not answer, the last
  // good list stays and the videos above still sync.
  if (shortsOut) {
    try {
      const listed = readShorts(shortsOut);
      const next = await buildShorts({
        existing: listed,
        apiShorts: apiKey ? shorts : null,
        fallback: () => latestPublicVideos(channelId, new Map(listed.map(s => [s.id, s])), fetchImpl, 'shorts'),
        parseFeed: parseYouTubeAtomFeed,
        fetchImpl,
      });
      const shortsChanged = JSON.stringify(listed) !== JSON.stringify(next);
      console.log(`[sync-youtube] Public Shorts: ${next.length} (changed=${shortsChanged}).`);
      if (execute && shortsChanged && next.length > 0) {
        await withFileLock(shortsOut, () => writeJsonAtomic(shortsOut, next));
        console.log(`[sync-youtube] Written ${next.length} Shorts to ${shortsOut}`);
      }
      shorts = next;
    } catch (err) {
      console.warn('[sync-youtube] Shorts list kept as it was:', err instanceof Error ? err.message : err);
    }
  }

  if (execute) {
    if (changed) {
      await withFileLock(dataPath, () => {
        writeJsonAtomic(dataPath, merged);
      });
      console.log(`[sync-youtube] Written updated snapshot to ${dataPath}`);
    } else {
      console.log('[sync-youtube] Snapshot unchanged; skipping write.');
    }
  } else {
    console.log(`[sync-youtube] Dry-run complete (changed=${changed}). Pass --execute to write to disk.`);
  }

  return { merged, pruned, shorts, changed, authoritative };
}

const isDirectRun =
  Boolean(process.argv[1]) &&
  fs.realpathSync(process.argv[1]) === fs.realpathSync(__filename);
if (isDirectRun) {
  runSync().catch((err) => {
    console.error('[sync-youtube] Fatal error:', err);
    process.exit(1);
  });
}
