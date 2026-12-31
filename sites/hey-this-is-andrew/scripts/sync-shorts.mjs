/**
 * Keeps src/data/shorts.json: every public Short on the channel, newest first.
 *
 * With YOUTUBE_API_KEY the full list comes from the YouTube Data API.
 * Without a key:
 *   - the channel's public Shorts feed (its newest 15) adds new ones, and
 *   - the channel's public uploads list says which are still public.
 * Neither public list ever holds an Unlisted or private video, so one that
 * stops being public drops off the next time this runs. If the uploads list
 * cannot be read, nothing older is dropped that time; anything recent that has
 * left the feed still is.
 */
import fs from 'node:fs';

const CHANNEL_KEY = 'Nn5badDO7pbspeS6noInCw';
export const SHORTS_PLAYLIST_ID = `UUSH${CHANNEL_KEY}`;
export const SHORTS_FEED_URL = `https://www.youtube.com/feeds/videos.xml?playlist_id=${SHORTS_PLAYLIST_ID}`;
export const PUBLIC_UPLOADS_URL = `https://www.youtube.com/playlist?list=UU${CHANNEL_KEY}`;
const BROWSE_URL = 'https://www.youtube.com/youtubei/v1/browse?prettyPrint=false';
const HEADERS = { 'User-Agent': 'Mozilla/5.0 (compatible; HeyThisIsAndrewContentSync/1.0)', 'Accept-Language': 'en-US' };
const MAX_PAGES = 30;
/** Never drop more than half the list in one run: that is a bad answer, not a clean-up. */
const KEEP_AT_LEAST = 0.5;

const iso = (value) => {
  const ms = Date.parse(value ?? '');
  return Number.isFinite(ms) ? new Date(ms).toISOString().replace('.000Z', 'Z') : null;
};

function* findAll(node, key) {
  if (Array.isArray(node)) for (const item of node) yield* findAll(item, key);
  else if (node && typeof node === 'object') {
    for (const [name, value] of Object.entries(node)) {
      if (name === key) yield value;
      yield* findAll(value, key);
    }
  }
}

/** Video ids, in order, and the token for the next page, if there is one. */
export function readUploadsPage(data) {
  const ids = [...findAll(data, 'lockupViewModel')].map((v) => v?.contentId).filter((id) => /^[\w-]{11}$/.test(id ?? ''));
  const next = [...findAll(data, 'continuationCommand')].map((c) => c?.token).filter(Boolean).pop() ?? null;
  return { ids: [...new Set(ids)], next };
}

/** Every public upload's id, newest first, or null when the list is not whole. */
export async function fetchPublicUploadIds(fetchImpl = fetch) {
  try {
    const res = await fetchImpl(PUBLIC_UPLOADS_URL, { headers: HEADERS });
    if (!res.ok) return null;
    const html = await res.text();
    const first = html.match(/var ytInitialData = (\{.*?\});<\/script>/s)?.[1];
    const clientVersion = html.match(/"INNERTUBE_CLIENT_VERSION":"([^"]+)"/)?.[1];
    if (!first) return null;
    const ids = [];
    let { ids: found, next } = readUploadsPage(JSON.parse(first));
    ids.push(...found);
    for (let page = 1; next; page += 1) {
      if (!clientVersion || page >= MAX_PAGES) return null;
      const more = await fetchImpl(BROWSE_URL, {
        method: 'POST',
        headers: { ...HEADERS, 'Content-Type': 'application/json' },
        body: JSON.stringify({ context: { client: { clientName: 'WEB', clientVersion, hl: 'en', gl: 'US' } }, continuation: next }),
      });
      if (!more.ok) return null;
      ({ ids: found, next } = readUploadsPage(await more.json()));
      const fresh = found.filter((id) => !ids.includes(id));
      if (fresh.length === 0) break;
      ids.push(...fresh);
    }
    return ids.length ? ids : null;
  } catch {
    return null;
  }
}

const row = (video, previous) => ({
  id: video.id,
  title: video.title || previous?.title || '',
  published_at: iso(video.published_at) ?? previous?.published_at ?? null,
  cover: previous?.cover ?? video.cover ?? 'hqdefault',
});

/**
 * The next list. `complete` means `incoming` is the whole public list (API);
 * otherwise it is the feed's newest few, and `publicIds` (or null) says what
 * is still public.
 */
export function nextShorts(existing, incoming, { complete = false, publicIds = null } = {}) {
  const before = new Map(existing.map((s) => [s.id, s]));
  const byDate = (a, b) => Date.parse(b.published_at ?? '') - Date.parse(a.published_at ?? '');
  const live = [...incoming].filter((v) => v?.id && v.title).sort(byDate);

  if (complete) {
    if (live.length < existing.length * KEEP_AT_LEAST) {
      throw new Error(`Shorts: ${live.length} came back, ${existing.length} are listed. Refusing to drop that many.`);
    }
    return live.map((v) => row(v, before.get(v.id)));
  }

  const inFeed = new Set(live.map((v) => v.id));
  const fresh = live.filter((v) => !before.has(v.id)).map((v) => row(v));
  const oldest = live.length ? Date.parse(live.at(-1).published_at) : Infinity;
  const updated = new Map(live.map((v) => [v.id, v]));
  let list = [...fresh, ...existing.map((s) => (updated.has(s.id) ? row(updated.get(s.id), s) : s))]
    // Newer than the feed's oldest but not in the feed: no longer public.
    .filter((s) => inFeed.has(s.id) || !s.published_at || Date.parse(s.published_at) <= oldest);

  if (publicIds) {
    const place = new Map(publicIds.map((id, i) => [id, i]));
    const listed = list.filter((s) => place.has(s.id) || inFeed.has(s.id));
    const older = (rows) => rows.filter((s) => !inFeed.has(s.id)).length;
    if (older(listed) >= older(list) * KEEP_AT_LEAST) {
      list = listed.sort((a, b) => (place.get(a.id) ?? -1) - (place.get(b.id) ?? -1));
    }
  }
  return list;
}

/** The largest cover YouTube has: a missing one answers 404 or a tiny grey tile. */
export async function findCover(id, fetchImpl = fetch) {
  for (const name of ['maxresdefault', 'sddefault']) {
    try {
      const res = await fetchImpl(`https://i.ytimg.com/vi/${id}/${name}.jpg`, { method: 'HEAD' });
      if (res.ok && Number(res.headers.get('content-length') ?? 0) > 3000) return name;
    } catch { /* try the next one */ }
  }
  return 'hqdefault';
}

export function readShorts(file) {
  if (!fs.existsSync(file)) return [];
  const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
  return Array.isArray(parsed) ? parsed : [];
}

/** `apiShorts`: the whole public list when there is a key, else null. */
export async function buildShorts({ existing, apiShorts = null, parseFeed, fetchImpl = fetch, fallback }) {
  let list;
  if (apiShorts) {
    list = nextShorts(existing, apiShorts, { complete: true });
  } else {
    let feed;
    try {
      const res = await fetchImpl(SHORTS_FEED_URL, { headers: HEADERS, signal: AbortSignal.timeout(12000) });
      if (!res.ok) throw new Error(`Shorts feed failed: HTTP ${res.status}`);
      feed = parseFeed(await res.text());
      if (!feed.length) throw new Error('Empty Shorts feed');
    } catch (error) {
      if (!fallback) throw error;
      console.warn('[sync-youtube] Shorts Atom unavailable, checking the public Shorts tab.');
      // The tab is a sample. Never infer removals from missing entries here.
      const fresh = await fallback();
      list = [...fresh.map(v => row(v)), ...existing]
        .sort((a, b) => Date.parse(b.published_at ?? '') - Date.parse(a.published_at ?? ''));
    }
    if (!list) {
      const publicIds = await fetchPublicUploadIds(fetchImpl);
      if (!publicIds) console.warn('[sync-youtube] Public uploads list not readable this time; older Shorts were not re-checked.');
      list = nextShorts(existing, feed, { publicIds });
    }
  }
  const known = new Map(existing.map((s) => [s.id, s.cover]));
  for (const short of list) {
    if (!known.get(short.id)) short.cover = await findCover(short.id, fetchImpl);
  }
  return list;
}
