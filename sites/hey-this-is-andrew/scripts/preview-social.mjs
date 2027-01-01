// Exercise the actual distribution engine against the built feed. There is
// deliberately no production store, network access, token or live switch.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { selectPersonalFeed } from '../automation/sources.mjs';
import { runBlast } from '../../../packages/automation/src/blast.mjs';
import { ALL_PLATFORMS } from '@andrew/automation/copy-engine';
import { storiesFor } from './instagram-stories.mjs';
import { findStory, listStories, prepareInstagram, previewOptions } from './instagram-preparation.mjs';

const read = path => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const feed = read(existsSync(new URL('../dist/client/dispatch.json', import.meta.url)) ? '../dist/client/dispatch.json' : '../dist/dispatch.json');
assert.deepEqual(selectPersonalFeed(feed, feed.home), feed);
const templates = read('../automation/templates.json');
assert.equal(feed.title, 'Hey This Is Andrew');
assert.equal(new Set(feed.items.map(item => item.guid)).size, feed.items.length);
assert.ok(feed.latestHeadingHtml && feed.issueMarkerHtml && feed.editorNoteHtml, 'dispatch.json missing pre-rendered newsletter chrome');
for (const item of feed.items) {
  assert.ok(item.featuredHtml && item.latestHtml, `dispatch.json item ${item.guid} missing newsletter boxes`);
}
const options = previewOptions();
const stories = storiesFor(feed);
if (options.list) {
  listStories(stories);
  process.exit(0);
}
// An embedded video changes only the Instagram design. Always use the
// qualifying parent release for the copy engine and all tracked links.
const choice = options.story ? findStory(stories, options) : undefined;
const sample = choice ? feed.items.filter(item => item.guid === choice.guid)
  : [...new Map(feed.items.map(item => [item.categories[0], item])).values()].slice(0, 3);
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
// Simulate the chosen releases without changing the real publication times.
const items = feed.items.map(item => sample.includes(item) ? { ...item, pubDate: new Date().toISOString() } : item);
const preview = await run(items);
assert.equal(preview.entries.length, sample.length);
for (const { item, type, results } of preview.entries) {
  if (item.categories?.[0] === 'Short') assert.equal(type, 'short', 'Shorts must route to short template set');
  console.log('\n' + item.title + ` [${type}]`);
  for (const platform of ALL_PLATFORMS) {
    const result = results[platform];
    assert.ok(['previewed', 'drafted'].includes(result.status), `${platform}: ${result.status}`);
    assert.ok(result.text);
    console.log(`[${platform}] ${result.text}`, result.card ?? '');
    if (platform === 'instagram') {
      const story = choice ?? stories.find(s => s.guid === item.guid && !s.video);
      if (choice || story?.art) await prepareInstagram(story, options, result.text);
      else console.log(`No local Instagram artwork. Check --list and supply --story ${item.guid} --art FILE.`);
    }
  }
}
assert.equal((await run(items)).action, 'nothing-new');
console.log(`Checked ${feed.items.length} items, ${sample.length} preview(s) across ${ALL_PLATFORMS.length} destinations. No sends or repeats.`);
