// Exercise the actual distribution engine against the built feed. There is
// deliberately no production store, network access, token or live switch.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runBlast } from '../../../packages/automation/src/blast.mjs';
import { ALL_PLATFORMS } from '@andrew/automation/copy-engine';

const read = path => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const feed = read('../dist/dispatch.json');
const templates = read('../automation/templates.json');
const hidden = new Set(read('../src/data/hidden-videos.json'));
assert.equal(feed.title, 'Hey This Is Andrew');
assert.equal(new Set(feed.items.map(item => item.guid)).size, feed.items.length);
for (const { guid, link } of feed.items) {
  if (guid.startsWith('youtube:')) {
    const id = guid.slice(8);
    assert.ok(!hidden.has(id));
    assert.ok([`https://www.youtube.com/watch?v=${id}`, `https://www.youtube.com/shorts/${id}`].includes(link));
  } else {
    assert.ok(guid.startsWith('substack:'));
    assert.ok([new URL(feed.home).origin, 'https://thisiscoffeetalk.substack.com'].includes(new URL(link).origin));
  }
}
const sample = [feed.items.find(i => i.link.includes('/watch?')),
  feed.items.find(i => i.link.includes('/shorts/')), feed.items.find(i => i.kind === 'article')].filter(Boolean);
assert.ok(sample.length > 0);
const memory = new Map();
const denied = () => { throw new Error('No network in a preview'); };
const run = items => runBlast({
  env: { SITE_URL: feed.home, LIVE_PLATFORMS: '' }, templates,
  store: { get: k => memory.get(k), put: (k, v) => memory.set(k, v), delete: k => memory.delete(k) },
  fetchFeed: async () => ({ ...feed, items }), fetchImpl: denied, getImage: denied,
  publishers: new Proxy({}, { get: denied }),
});
const baseline = await run(feed.items.filter(item => !sample.includes(item)));
assert.equal(baseline.action, 'seeded');
assert.deepEqual(baseline.entries, []);
// Simulate the next three releases without changing the real publication times.
const items = feed.items.map(item => sample.includes(item) ? { ...item, pubDate: new Date().toISOString() } : item);
const preview = await run(items);
assert.equal(preview.entries.length, sample.length);
for (const { item, results } of preview.entries) {
  console.log('\n' + item.title);
  for (const platform of ALL_PLATFORMS) {
    const result = results[platform];
    assert.ok(['previewed', 'drafted'].includes(result.status), `${platform}: ${result.status}`);
    assert.ok(result.text);
    console.log(`[${platform}] ${result.text}`, result.card ?? '');
  }
}
assert.equal((await run(items)).action, 'nothing-new');
console.log(`Checked ${feed.items.length} items, ${sample.length} previews across ${ALL_PLATFORMS.length} destinations. No sends or repeats.`);
