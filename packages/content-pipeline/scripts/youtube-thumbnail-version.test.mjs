import test from 'node:test';
import assert from 'node:assert/strict';
import {
  fetchThumbnailVersion,
  fetchThumbnailVersions,
  isThumbnailVersion,
  parseThumbnailEtag,
  thumbnailVersionHex,
  thumbnailVersionOf,
  versionedThumbnail,
} from '../src/youtube/thumbnail-version.ts';

test('parseThumbnailEtag handles quoted, weak, and bare decimal ETags', () => {
  assert.equal(parseThumbnailEtag('"1797019776"'), '1797019776');
  assert.equal(parseThumbnailEtag('W/"1797019776"'), '1797019776');
  assert.equal(parseThumbnailEtag('1797019776'), '1797019776');
  assert.equal(parseThumbnailEtag('"abc-not-digits"'), '');
  assert.equal(parseThumbnailEtag(null), '');
});

test('thumbnailVersionHex emits lowercase hex matching YouTube v param', () => {
  assert.equal(isThumbnailVersion('1797019776'), true);
  assert.equal(isThumbnailVersion('abc'), false);
  assert.equal(thumbnailVersionHex('1797019776'), Number('1797019776').toString(16));
  assert.equal(thumbnailVersionHex(''), '');
});

test('versionedThumbnail appends ?v=<hex> only for i.ytimg.com URLs', () => {
  const expectedHex = Number('1797019776').toString(16);
  const out = versionedThumbnail('https://i.ytimg.com/vi/abc123/maxresdefault.jpg', '1797019776');
  assert.equal(out, `https://i.ytimg.com/vi/abc123/maxresdefault.jpg?v=${expectedHex}`);
  assert.equal(thumbnailVersionOf(out), expectedHex);

  // Non-YouTube host left untouched
  const other = 'https://example.com/thumb.jpg';
  assert.equal(versionedThumbnail(other, '1797019776'), other);

  // Invalid version left untouched
  const yt = 'https://i.ytimg.com/vi/abc123/hqdefault.jpg';
  assert.equal(versionedThumbnail(yt, 'not-a-version'), yt);
});

test('fetchThumbnailVersion falls back to hqdefault and fetchThumbnailVersions batches', async () => {
  const fakeFetch = async (url) => {
    if (url.includes('/vidA/maxresdefault.jpg')) {
      return { ok: true, headers: new Headers({ etag: '"1700000001"' }) };
    }
    if (url.includes('/vidB/maxresdefault.jpg')) {
      return { ok: false, headers: new Headers() };
    }
    if (url.includes('/vidB/hqdefault.jpg')) {
      return { ok: true, headers: new Headers({ etag: 'W/"1700000002"' }) };
    }
    return { ok: false, headers: new Headers() };
  };

  assert.equal(await fetchThumbnailVersion('vidA', fakeFetch), '1700000001');
  const map = await fetchThumbnailVersions(['vidA', 'vidB', 'vidMissing'], fakeFetch, 2);
  assert.equal(map.get('vidA'), '1700000001');
  assert.equal(map.get('vidB'), '1700000002');
  assert.equal(map.has('vidMissing'), false);
});
