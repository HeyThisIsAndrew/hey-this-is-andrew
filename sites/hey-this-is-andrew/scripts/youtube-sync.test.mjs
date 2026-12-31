import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  CHANNEL_ID,
  classifyVideoContent,
  fetchChannelUploadsApiV3,
  mergeVideos,
  parseIsoDurationSeconds,
  parseYouTubeAtomFeed,
  parseYouTubeDeletedIds,
  probeThumbnailVariants,
  pruneAndMergeVideos,
  readLongform,
  runSync,
  stableVideosSnapshot,
} from './sync-youtube.mjs';
import { buildShorts, nextShorts, PUBLIC_UPLOADS_URL, SHORTS_FEED_URL, SHORTS_PLAYLIST_ID } from './sync-shorts.mjs';

test('parseYouTubeAtomFeed correctly extracts long-form video entries', () => {
  const sampleXml = `<?xml version="1.0" encoding="UTF-8"?>
  <feed xmlns:yt="http://www.youtube.com/xml/schemas/2015" xmlns:media="http://search.yahoo.com/mrss/" xmlns="http://www.w3.org/2005/Atom">
   <entry>
    <id>yt:video:uyTtp7sUYGU</id>
    <yt:videoId>uyTtp7sUYGU</yt:videoId>
    <yt:channelId>UCNn5badDO7pbspeS6noInCw</yt:channelId>
    <title>One Data Set, Fewer Hallucinations: My Day at Google HQ</title>
    <link rel="alternate" href="https://www.youtube.com/watch?v=uyTtp7sUYGU"/>
    <published>2026-11-26T05:44:09+00:00</published>
    <media:group>
     <media:title>One Data Set, Fewer Hallucinations: My Day at Google HQ</media:title>
     <media:thumbnail url="https://i2.ytimg.com/vi/uyTtp7sUYGU/hqdefault.jpg" width="480" height="360"/>
     <media:description>Walked out of Google in Playa Vista &amp; loved it.</media:description>
    </media:group>
   </entry>
   <at:deleted-entry ref="yt:video:deleted1234" when="2026-12-01T00:00:00+00:00"/>
  </feed>`;

  const items = parseYouTubeAtomFeed(sampleXml);
  assert.equal(items.length, 1);
  assert.equal(items[0].id, 'uyTtp7sUYGU');
  assert.equal(items[0].title, 'One Data Set, Fewer Hallucinations: My Day at Google HQ');
  assert.equal(items[0].published_at, '2026-11-26T05:44:09+00:00');
  assert.equal(items[0].url, 'https://www.youtube.com/watch?v=uyTtp7sUYGU');
  assert.equal(items[0].thumbnail, 'https://i2.ytimg.com/vi/uyTtp7sUYGU/hqdefault.jpg');
  assert.equal(items[0].description, 'Walked out of Google in Playa Vista & loved it.');
  assert.deepEqual(parseYouTubeDeletedIds(sampleXml), ['deleted1234']);
});

test('mergeVideos preserves existing videos and sorts newest first', () => {
  const existing = [
    { id: 'old1', title: 'Old Video', published_at: '2026-08-01T00:00:00Z' },
    { id: 'mid1', title: 'Mid Video', published_at: '2026-09-01T00:00:00Z' },
  ];
  const newVids = [
    { id: 'new1', title: 'Newest Video', published_at: '2026-11-26T05:44:09Z' },
    { id: 'mid1', title: 'Mid Video Updated', published_at: '2026-09-01T00:00:00Z', thumbnail: 'https://img.jpg' },
  ];

  const merged = mergeVideos(existing, newVids);
  assert.equal(merged.length, 3);
  assert.equal(merged[0].id, 'new1');
  assert.equal(merged[1].id, 'mid1');
  assert.equal(merged[1].thumbnail, 'https://img.jpg');
  assert.equal(merged[2].id, 'old1');
});

test('probeThumbnailVariants handles missing maxres, picks valid sizes, and appends ETag hex version', async () => {
  const etag = '1797019776';
  const expectedHex = Number(etag).toString(16);
  const fakeFetch = async (url) => {
    if (url.includes('maxresdefault')) {
      return { ok: true, headers: new Map([['content-length', '1097'], ['etag', `"${etag}"`]]) }; // placeholder
    }
    if (url.includes('sddefault')) {
      return { ok: true, headers: new Map([['content-length', '45000'], ['etag', `"${etag}"`]]) }; // real HD
    }
    return { ok: true, headers: new Map([['content-length', '25000'], ['etag', `"${etag}"`]]) };
  };

  const res = await probeThumbnailVariants('testId', fakeFetch);
  assert.equal(res.thumbnailVersion, etag);
  assert.equal(res.thumbnail, `https://i.ytimg.com/vi/testId/sddefault.jpg?v=${expectedHex}`);
  assert.ok(res.imageSrcset.includes(`sddefault.jpg?v=${expectedHex} 640w`));
  assert.ok(!res.imageSrcset.includes('maxresdefault.jpg'));
});

test('parseIsoDurationSeconds and classifyVideoContent distinguish long-form, Shorts, and live', () => {
  assert.equal(parseIsoDurationSeconds('PT45S'), 45);
  assert.equal(parseIsoDurationSeconds('PT1M30S'), 90);
  assert.equal(parseIsoDurationSeconds('PT1H2M3S'), 3723);
  assert.equal(parseIsoDurationSeconds('invalid'), null);

  assert.equal(classifyVideoContent({ durationSeconds: 58 }).contentType, 'short');
  assert.equal(classifyVideoContent({ durationSeconds: 300, title: 'Cool tip #shorts' }).contentType, 'short');
  assert.equal(classifyVideoContent({ durationSeconds: 3600, isLive: true }).contentType, 'live');
  assert.equal(classifyVideoContent({ durationSeconds: 600, title: 'Deep Dive' }).contentType, 'video');
});

test('pruneAndMergeVideos prunes deleted/private videos when authoritative and enforces 50% safety floor', () => {
  const existing = [
    { id: 'v1', title: 'One', published_at: '2026-12-01T00:00:00Z' },
    { id: 'v2', title: 'Two', published_at: '2026-11-01T00:00:00Z' },
    { id: 'v3', title: 'Three', published_at: '2026-10-01T00:00:00Z' },
    { id: 'v4', title: 'Deleted', published_at: '2026-09-01T00:00:00Z' },
  ];
  const incoming = [
    { id: 'v1', title: 'One', published_at: '2026-12-01T00:00:00Z', visibility: 'public', isShort: false, isLive: false },
    { id: 'v2', title: 'Two', published_at: '2026-11-01T00:00:00Z', visibility: 'public', isShort: false, isLive: false },
    { id: 'v3', title: 'Three', published_at: '2026-10-01T00:00:00Z', visibility: 'private', isShort: false, isLive: false },
    { id: 's1', title: 'Short', published_at: '2026-12-02T00:00:00Z', visibility: 'public', isShort: true, isLive: false },
  ];

  const { merged, pruned } = pruneAndMergeVideos(existing, incoming, { authoritative: true, includeShorts: false });
  assert.deepEqual(merged.map((v) => v.id), ['v1', 'v2']);
  assert.deepEqual(pruned.sort(), ['v3', 'v4']);

  // Safety floor trips if authoritative fetch drops below 50%
  assert.throws(
    () => pruneAndMergeVideos(existing, [incoming[0]], { authoritative: true }),
    /Safety floor triggered/,
  );

  // Atom fallback keeps older records but removes explicit deleted IDs
  const fallback = pruneAndMergeVideos(existing, [incoming[0]], { authoritative: false, knownDeletedIds: ['v4'] });
  assert.deepEqual(fallback.pruned, ['v4']);
  assert.equal(fallback.merged.length, 3);
});

test('fetchChannelUploadsApiV3 verifies channel ID and classifies Shorts vs long-form', async () => {
  const fakeApi = async (rawUrl) => {
    const u = new URL(rawUrl);
    if (u.pathname.endsWith('/channels')) {
      return {
        ok: true,
        json: async () => ({
          items: [{ id: CHANNEL_ID, contentDetails: { relatedPlaylists: { uploads: 'UU_TEST' } } }],
        }),
      };
    }
    if (u.pathname.endsWith('/playlistItems')) {
      return {
        ok: true,
        json: async () => ({
          items: (u.searchParams.get('playlistId') === SHORTS_PLAYLIST_ID ? ['short1', 'short2'] : ['long1', 'short1', 'short2'])
            .map((videoId) => ({ contentDetails: { videoId } })),
        }),
      };
    }
    if (u.pathname.endsWith('/videos')) {
      return {
        ok: true,
        json: async () => ({
          items: [
            {
              id: 'long1',
              snippet: { channelId: CHANNEL_ID, title: 'Long Form', description: 'Desc', publishedAt: '2026-12-10T00:00:00Z' },
              contentDetails: { duration: 'PT10M12S' },
              status: { privacyStatus: 'public' },
              statistics: { viewCount: '420' },
            },
            {
              id: 'short1',
              snippet: { channelId: CHANNEL_ID, title: 'Quick Short', description: '', publishedAt: '2026-12-11T00:00:00Z' },
              contentDetails: { duration: 'PT38S' },
              status: { privacyStatus: 'public' },
            },
            {
              // Over a minute: only YouTube's own Shorts list can tell.
              id: 'short2',
              snippet: { channelId: CHANNEL_ID, title: 'Two Minute Short', description: '', publishedAt: '2026-12-12T00:00:00Z' },
              contentDetails: { duration: 'PT2M5S' },
              status: { privacyStatus: 'public' },
            },
          ],
        }),
      };
    }
    throw new Error(`Unexpected URL: ${rawUrl}`);
  };

  const result = await fetchChannelUploadsApiV3({ apiKey: 'test-key', channelId: CHANNEL_ID, fetchImpl: fakeApi });
  assert.equal(result.authoritative, true);
  assert.equal(result.videos.find((v) => v.id === 'long1').contentType, 'video');
  assert.equal(result.videos.find((v) => v.id === 'short1').contentType, 'short');
  assert.equal(result.videos.find((v) => v.id === 'short1').url, 'https://www.youtube.com/shorts/short1');

  assert.equal(result.videos.find((v) => v.id === 'short2').contentType, 'short');

  // Channel ID mismatch fails closed
  await assert.rejects(
    () => fetchChannelUploadsApiV3({ apiKey: 'test-key', channelId: 'UCWRONG', fetchImpl: fakeApi }),
    /Channel ID mismatch/,
  );
});

test('stableVideosSnapshot ignores syncedAt and runSync dry-run does not touch disk', async () => {
  const a = [{ id: 'v1', title: 'Same', syncedAt: '2026-12-20T00:00:00Z' }];
  const b = [{ id: 'v1', title: 'Same', syncedAt: '2026-12-23T00:00:00Z' }];
  assert.equal(stableVideosSnapshot(a), stableVideosSnapshot(b));

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'yt-sync-test-'));
  try {
    const outPath = path.join(tmpDir, 'videos.json');
    const atomXml = `<feed><entry><yt:videoId>vid1</yt:videoId><title>Video One</title><published>2026-12-20T00:00:00Z</published></entry></feed>`;
    const fakeFetch = async (_url, init) => {
      if (init?.method === 'HEAD') return { ok: false, headers: new Map() };
      return { ok: true, text: async () => atomXml };
    };
    const res = await runSync({ execute: false, apiKey: '', dataPath: outPath, fetchImpl: fakeFetch });
    assert.equal(res.merged.length, 1);
    assert.equal(fs.existsSync(outPath), false);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

const short = (id, day) => ({ id, title: `Short ${id}`, published_at: day ? `2026-12-${day}T00:00:00Z` : null, cover: 'maxresdefault' });
const ids = (list) => list.map((s) => s.id);

test('Shorts: new ones go first, and one that is no longer public drops off', () => {
  const existing = [short('c', '10'), short('b', '05'), short('a', null)];
  const feed = [short('d', '12'), short('c', '10')];

  // Every id still public.
  assert.deepEqual(ids(nextShorts(existing, feed, { publicIds: ['d', 'x', 'c', 'b', 'a'] })), ['d', 'c', 'b', 'a']);
  // An old one went Unlisted or private: it left the public list.
  assert.deepEqual(ids(nextShorts(existing, feed, { publicIds: ['d', 'c', 'a'] })), ['d', 'c', 'a']);
  // The public list cannot be read: a recent one missing from the feed still goes.
  assert.deepEqual(ids(nextShorts([short('hidden', '11'), ...existing], feed)), ['d', 'c', 'b', 'a']);
  // A broken public list never empties the page.
  assert.deepEqual(ids(nextShorts(existing, feed, { publicIds: ['zzz'] })), ['d', 'c', 'b', 'a']);
});

test('Shorts: with a key the whole list is replaced, dates fill in, and a bad answer is refused', () => {
  const existing = [short('b', '05'), short('a', null)];
  const next = nextShorts(existing, [short('a', '01'), short('b', '05'), short('c', '09')], { complete: true });
  assert.deepEqual(ids(next), ['c', 'b', 'a']);
  assert.equal(next[2].published_at, '2026-12-01T00:00:00Z');
  assert.throws(() => nextShorts([...existing, short('c', '02'), short('d', '03')], [short('a', '01')], { complete: true }), /Refusing/);
});

test('Shorts: without a key it reads the public feed and list, and an unreadable list keeps the older ones', async () => {
  const entry = `<entry><yt:videoId>newshort001</yt:videoId><title>New one</title><published>2026-12-20T00:00:00+00:00</published></entry>`;
  const page = (list) => `var ytInitialData = ${JSON.stringify({ rows: list.map((contentId) => ({ lockupViewModel: { contentId } })) })};</script>`;
  const fake = (listOk) => async (url) => {
    if (url === SHORTS_FEED_URL) return { ok: true, text: async () => entry };
    if (url === PUBLIC_UPLOADS_URL) return listOk ? { ok: true, text: async () => page(['newshort001', 'oldshort001']) } : { ok: false, status: 429 };
    return { ok: true, headers: new Map([['content-length', '50000']]) };
  };
  const existing = [{ ...short('oldshort001', '01') }, { ...short('goneshort01', '01') }];
  const read = await buildShorts({ existing, parseFeed: parseYouTubeAtomFeed, fetchImpl: fake(true) });
  assert.deepEqual(ids(read), ['newshort001', 'oldshort001']);
  assert.equal(read[0].cover, 'maxresdefault');
  const blocked = await buildShorts({ existing, parseFeed: parseYouTubeAtomFeed, fetchImpl: fake(false) });
  assert.deepEqual(ids(blocked), ['newshort001', 'oldshort001', 'goneshort01']);
});

test('YouTube retries 503s and recovers on the playlist without touching the channel', async () => {
  let calls = 0;
  const result = await readLongform({
    sleep: async () => {},
    fetchImpl: async () => ++calls === 1 ? new Response('', { status: 503 })
      : new Response('<feed><entry><yt:videoId>new</yt:videoId><title>New</title></entry></feed>'),
  });
  assert.equal(calls, 2);
  assert.equal(result.videos[0].id, 'new');
});

test('playlist outage admits only verified public long-form uploads and never prunes', async () => {
  const ids = ['newUpload01','wrongUser01','shortClip01','unlisted001','liveVideo01','oldUpload01'];
  const tab = {
    selected: true, endpoint: { commandMetadata: { webCommandMetadata: { url: '/@HeyThisIsAndrew/videos' } } },
    content: { richGridRenderer: { contents: ids.map(contentId => ({ richItemRenderer: { content: {
      lockupViewModel: { contentType: 'LOCKUP_CONTENT_TYPE_VIDEO', contentId },
    } } })) } },
  };
  const data = { metadata: { channelMetadataRenderer: { externalId: CHANNEL_ID } },
    contents: { twoColumnBrowseResultsRenderer: { tabs: [{ tabRenderer: tab }] } } };
  const opts = {
    sleep: async () => {}, existingById: new Map([[ids[5], {}]]),
    fetchImpl: async url => {
      if (url.includes('/feeds/')) return new Response('', { status: 503 });
      if (url.endsWith('/videos')) return new Response(`var ytInitialData = ${JSON.stringify(data)};</script>`);
      const id = new URL(url).searchParams.get('v');
      assert.notEqual(id, ids[5]);
      const player = { playabilityStatus: { status: 'OK' }, videoDetails: { videoId: id, title: 'Title',
        channelId: id === ids[1] ? 'other' : CHANNEL_ID, isPrivate: false, isLiveContent: id === ids[4] },
        microformat: { playerMicroformatRenderer: { isShortsEligible: id === ids[2], isUnlisted: id === ids[3],
          publishDate: '2025-01-01T11:30:00-08:00' } } };
      return new Response(`var ytInitialPlayerResponse = ${JSON.stringify(player)};</script>`);
    },
  };
  const result = await readLongform(opts);
  assert.deepEqual(result.videos.map(v => v.id), [ids[0]]);
  assert.deepEqual(result.deleted, []);
  data.metadata.channelMetadataRenderer.externalId = 'other';
  await assert.rejects(readLongform(opts), /Cannot verify/);
});

test('Shorts fallback adds a verified upload without dropping the previous snapshot', async () => {
  const existing = [{ id: 'older', title: 'Previous', published_at: '2025-04-01T00:00:00Z', cover: 'hqdefault' }];
  const updated = await buildShorts({
    existing,
    fetchImpl: async () => new Response('', { status: 503 }),
    fallback: async () => [{ id: 'latest', title: 'New Short', published_at: '2025-04-02T00:00:00Z' }],
  });
  assert.deepEqual(updated.map(s => s.id), ['latest', 'older']);
  assert.deepEqual(updated[1], existing[0]);
});
