import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { headline, openRenderer, sizes } from './instagram-card.mjs';
import { findStory, prepareInstagram, ratioPlan } from './instagram-preparation.mjs';
import { storiesFor } from './instagram-stories.mjs';
import { SUBSTACK_URL } from '../automation/publication.mjs';
import articles from '../src/data/articles.json' with { type: 'json' };

test('clean whitespace, split only on the first spaced bar, preserve punctuation', () => {
  assert.deepEqual(headline(' A|B:   Coffee & Code '), ['A|B: Coffee & Code', '']);
  assert.deepEqual(headline('Tour | Part 1 | Tools'), ['Tour', 'Part 1 | Tools']);
  assert.throws(() => headline(' '), /no title/);
});

test('a video must belong to an eligible article or be an approved personal release', () => {
  const home = 'https://personal.test/';
  const article = articles.find(a => a.guid === '213641233');
  const item = {
    guid: 'substack:' + article.guid, kind: 'article', categories: ['Article'],
    title: article.title, sourceUrl: SUBSTACK_URL + '/p/' + article.slug,
    link: home + 'writing/' + article.slug + '/', pubDate: article.isoDate,
  };
  const feed = { home, sourcePolicy: 'personal-releases-v1', items: [item] };
  const choices = storiesFor(feed);
  assert.throws(() => findStory(choices, { story: item.guid, video: 'nonexistent' }), /No matching/);
  assert.throws(() => findStory(choices, { story: 'youtube:IZHdsNdnU5M' }), /No matching/);
  assert.ok(choices.some(c => c.kind === 'video' && c.video === 'IZHdsNdnU5M' && c.guid === item.guid));
  assert.equal(choices[0].kind, 'article');
  for (const change of [
    { guid: 'youtube:IZHdsNdnU5M', kind: 'video', link: 'https://youtube.com/watch?v=IZHdsNdnU5M' },
    { link: home + 'brands/be-unconventional-hq/' }, { sourceUrl: 'https://foreign.test/p/' + article.slug },
    { noSocial: true }, { pubDate: '2999-01-01' },
  ]) assert.deepEqual(storiesFor({ ...feed, items: [{ ...item, ...change }] }), []);
});

test('the default compares both but picks one, and auto and overrides render just one', () => {
  const wide = { width: 1600, height: 900 };
  for (const [kind, dimensions, recommended] of [
    ['article', wide, '3:4'], ['video', wide, '4:3'],
    ['video', { width: 800, height: 800 }, '3:4'], ['video', { width: 800, height: 1200 }, '3:4'],
  ]) {
    const plan = ratioPlan(kind, dimensions);
    assert.deepEqual(plan, { recommended, selected: recommended, render: ['4:3', '3:4'] });
    assert.deepEqual(ratioPlan(kind, dimensions, 'both'), plan);
    assert.deepEqual(ratioPlan(kind, dimensions, 'auto').render, [recommended]);
    for (const ratio of ['3:4', '4:3']) {
      assert.deepEqual(ratioPlan(kind, dimensions, ratio), { recommended, selected: ratio, render: [ratio] });
    }
  }
  assert.throws(() => ratioPlan('video', wide, '1:1'), /Choose/);
});

test('a local draft pairs the caption with one JPEG based on the rotated replacement art', async t => {
  const out = await mkdtemp(join(tmpdir(), 'htia-instagram-'));
  t.after(() => rm(out, { recursive: true, force: true }));
  const story = { kind: 'video', guid: 'release:test', title: 'A test', destination: 'ON THE SITE' };
  const art = await sharp({ create: { width: 900, height: 600, channels: 3, background: 'red' } })
    .withMetadata({ orientation: 6 }).jpeg().toBuffer();
  const draft = async () => JSON.parse(await readFile(join(out, 'video-release-test.draft.json'), 'utf8'));
  const caption = 'Preview only';
  await prepareInstagram(story, { out, art }, caption);
  assert.equal((await readdir(out)).length, 3);
  assert.deepEqual(await draft(), {
    status: 'previewed', story: story.guid, title: story.title, caption,
    recommended: '3:4', ratio: '3:4', image: join(out, 'video-release-test-3x4.jpg'),
  });
  await prepareInstagram(story, { out, art, ratio: '4:3' }, caption);
  const updated = await draft();
  assert.equal(updated.ratio, '4:3');
  assert.equal(updated.recommended, '3:4');
  assert.equal(updated.image, join(out, 'video-release-test-4x3.jpg'));
  assert.equal((await sharp(updated.image).metadata()).width, 1440);
  assert.equal((await readdir(out)).length, 3);
});

test('both designs retain every edge across ratios, with short, long and split headlines', async t => {
  const renderer = await openRenderer();
  t.after(() => renderer.close());
  for (const [ratio, size] of Object.entries(sizes)) {
    for (const [width, height, kind, title] of [
      [1600, 900, 'video', 'Tech Tour | Behind the scenes'],
      [600, 900, 'article', 'One more round'],
      [600, 600, 'article', 'How creators can keep their own editorial voice while working on a long project with many moving parts'],
    ]) {
      const input = await sharp({ create: { width, height, channels: 3, background: '#808080' } }).png().toBuffer();
      const { jpeg, layout } = await renderer.render({ kind, title, destination: 'ON THE SITE' }, input, ratio);
      const meta = await sharp(jpeg).metadata();
      assert.equal(meta.format, 'jpeg');
      assert.equal(meta.width, size.width);
      assert.equal(meta.height, size.height);
      assert.equal(layout.fit, 'contain');
      assert.ok(layout.imageWidth <= layout.frameWidth + .01 && layout.imageHeight <= layout.frameHeight + .01);
      assert.ok(Math.abs(layout.imageWidth / layout.imageHeight - width / height) < .001);
      assert.ok(layout.size >= 38);
    }
  }
  const art = await sharp({ create: { width: 10, height: 10, channels: 3, background: 'red' } }).png().toBuffer();
  await assert.rejects(renderer.render({ kind: 'article', title: 'Z'.repeat(160) }, art, '3:4'), /too long/);
  await assert.rejects(renderer.render({ title: 'Test' }, art, '1:1'), /Choose/);
});
