// Read-only. No social API, cookies, keys, approval endpoints or local drafts.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import sharp from 'sharp';
import { selectPersonalFeed } from '../automation/sources.mjs';
import { fingerprint, selectedCard } from '../automation/instagram-cards.mjs';
import { sizes } from './instagram-card.mjs';
import { storiesFor } from './instagram-stories.mjs';
import { ratioPlan } from './instagram-preparation.mjs';

const home = 'https://hey-this-is-andrew.heythisisandrewb.workers.dev/';
const live = process.argv.includes('--live');
async function read(path, type) {
  const url = new URL(path, home);
  assert.equal(url.origin, new URL(home).origin);
  if (!live) return readFile(new URL('../dist/client' + url.pathname, import.meta.url));
  const res = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(20000) });
  assert.equal(res.status, 200, url.href);
  assert.equal(res.headers.get('content-type')?.split(';')[0], type);
  return Buffer.from(await res.arrayBuffer());
}

const feed = JSON.parse(await read('dispatch.json', 'application/json'));
assert.deepEqual(selectPersonalFeed(feed, home), feed);
const stories = storiesFor(feed);
const seen = new Set();
let unavailable = 0;
for (const item of feed.items) {
  const choices = stories.filter(s => s.guid === item.guid);
  assert.ok(choices.length && item.instagramCards);
  assert.equal(item.instagramCards.length, 2 * choices.filter(s => s.art).length);
  for (const story of choices) {
    const { video } = story;
    const selected = await selectedCard(home, item, { video });
    if (!story.art) {
      assert.equal(selected, null);
      console.warn('Missing original for', item.guid, video || '');
      unavailable++;
      continue;
    }
    const { autoOrient } = await sharp(story.art).metadata();
    assert.equal(selected?.ratio, ratioPlan(story.kind, autoOrient).recommended);
    for (const [ratio, size] of Object.entries(sizes)) {
      const card = await selectedCard(home, item, { video, ratio });
      assert.ok(card && !seen.has(card.url), item.guid);
      seen.add(card.url);
      const bytes = await read(card.url, 'image/jpeg');
      assert.equal(await fingerprint(bytes), card.sha);
      const { width, height, format, exif, xmp } = await sharp(bytes).metadata();
      assert.deepEqual({ width, height, format, exif, xmp }, { ...size, format: 'jpeg', exif: undefined, xmp: undefined });
      console.log(item.guid, video || item.kind, ratio, card.recommended ? 'selected' : 'alternate', card.url);
    }
  }
}
console.log(`Verified ${seen.size} ${live ? 'public' : 'local'} JPEGs, ${feed.items.length} releases, ${stories.filter(s => s.video).length} embedded videos, ${unavailable} missing originals.`);
if (unavailable) process.exitCode = 1;
