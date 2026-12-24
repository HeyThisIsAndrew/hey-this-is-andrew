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
  runSync,
  stableVideosSnapshot,
} from './sync-youtube.mjs';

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
          items: [
            { contentDetails: { videoId: 'long1' } },
            { contentDetails: { videoId: 'short1' } },
          ],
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
