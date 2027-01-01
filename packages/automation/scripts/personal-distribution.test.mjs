import test from 'node:test';
import assert from 'node:assert/strict';
import { articleEntry, siteEntries, selectPersonalFeed } from '../../../sites/hey-this-is-andrew/automation/sources.mjs';
import { SUBSTACK_URL } from '../../../sites/hey-this-is-andrew/automation/publication.mjs';
import templates from '../../../sites/hey-this-is-andrew/automation/templates.json' with { type: 'json' };
import { buildDispatchFeed } from '../src/feed.mjs';
import { createSocialWorker } from '../src/worker.mjs';
import { checkAccounts } from '../src/accounts.mjs';
import { digest } from '../src/blast.mjs';

const site = 'https://personal.test/';
const date = new Date(Date.now() - 60000).toISOString();
const article = {
  guid: '123', title: 'An article', isoDate: date, link: SUBSTACK_URL + '/p/story',
  hasBody: true, image: 'https://personal.test/cover.jpg',
};
const local = site + 'writing/story/';
const entry = articleEntry(article, local, site);
const feed = entries => ({
  ...buildDispatchFeed({ siteUrl: site, title: 'Hey This Is Andrew', entries }),
  sourcePolicy: 'personal-releases-v1',
});
const release = { approved: true, type: 'Video', id: 'demo', path: '/gear/#demo', title: 'A demo', pubDate: date };
const memory = () => {
  const map = new Map();
  return { get: k => structuredClone(map.get(k)), put: (k,v) => map.set(k,structuredClone(v)) };
};

test('personal articles require a trusted source AND destination, even with local mirrors', () => {
  assert.equal(entry.id, 'substack:123');
  assert.equal(articleEntry({ ...article, link: local }, local, site).id, 'site:story');
  assert.equal(articleEntry({ ...article, hasBody: false }, article.link, site).id, entry.id);
  for (const url of ['https://www.youtube.com/watch?v=abc', 'https://beunconventionalhq.com/p/story',
    site + 'brands/be-unconventional-hq/', SUBSTACK_URL + '.evil.test/p/story',
    SUBSTACK_URL + '@evil.test/p/story', 'https://another.substack.com/p/story', site + 'ccc/']) {
    assert.equal(articleEntry({ ...article, link: url }, local, site), null);
    assert.equal(articleEntry(article, url, site), null);
  }
  for (const extra of [{ noSocial: true }, { editorial: { hidden: true } }, { hasBody: false }]) {
    assert.equal(articleEntry({ ...article, ...extra }, local, site), null);
  }
  assert.throws(() => selectPersonalFeed({ home: site, items: [] }, site));
  assert.throws(() => selectPersonalFeed(feed([entry]), 'https://another.test/'));
});

test('a publication rename keeps numeric and URL-fallback identities stable', () => {
  const renamed = 'https://new-name.test';
  for (const guid of [article.guid, article.link]) {
    const original = articleEntry({ ...article, guid }, local, site);
    const link = renamed + '/p/story';
    const next = articleEntry({ ...article, link, guid: guid === article.link ? link : guid }, link, site, renamed);
    assert.equal(original.id, next.id);
    assert.equal(selectPersonalFeed(feed([next]), site, renamed).items.length, 1);
    assert.equal(selectPersonalFeed(feed([next]), site).items.length, 0);
  }
});

test('a dated, approved site video is eligible, a listing or external source is not', () => {
  for (const path of ['/latest/', '/brands/be-unconventional-hq/', '/ccc/', '/shorts/', '//other.test/',
    '/gear/../ccc/', 'https://youtube.com/watch?v=123']) {
    assert.throws(() => siteEntries(site, [{ ...release, path }]));
  }
  assert.deepEqual(siteEntries(site, [{ ...release, approved: false }, { ...release, hidden: true }]), []);
  const [video] = siteEntries(site, [release]);
  const mixed = feed([video, { ...video, id: 'youtube:123', link: 'https://youtube.com/watch?v=123' }]);
  assert.deepEqual(selectPersonalFeed(mixed, site).items, []);
  const result = selectPersonalFeed(mixed, site, SUBSTACK_URL, Date.now(), [release]);
  assert.deepEqual(result.items.map(i => i.guid), ['release:demo']);
  assert.equal(result.items[0].link, site + 'gear/#demo');
});

test('the actual Worker sends only a fresh personal story to the Page, once', async t => {
  const approved = structuredClone(templates);
  approved.templates.article[0].approved = true;
  const { BlastState } = createSocialWorker({ templates: approved, selectFeed: selectPersonalFeed });
  const storage = memory();
  const requests = [];
  const current = feed([entry]);
  const story = current.items[0];
  current.items.unshift(
    { ...story, guid: 'substack:456', sourceUrl: 'https://elsewhere.test/p/story' },
    { ...story, guid: 'youtube:abc', kind: 'video', link: 'https://youtube.com/watch?v=abc' },
    { ...story, guid: 'substack:567', link: site + 'brands/be-unconventional-hq/' },
    { ...story, guid: 'substack:678', noSocial: true },
    { ...story, guid: 'substack:789', pubDate: '2999-01-01' },
  );
  const env = { SITE_URL: site, SITE: { fetch: () => Response.json(current) }, FUTURE_RELEASES_ONLY: 'true',
    LIVE_PLATFORMS: 'facebook', FB_PAGE_ID: '1234', FB_PAGE_ACCESS_TOKEN: 'fake-page-token' };
  const engine = new BlastState({ storage }, env);
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    requests.push({ url, init });
    return Response.json({ id: '1234_987' });
  });
  const seed = await engine.run();
  assert.equal(seed.count, 1);
  await engine.run({ repost: story.guid });
  assert.equal(requests.length, 0);
  // Simulate a different installation that started before the story.
  const fresh = memory();
  fresh.put('seeded', { at: Date.parse(date) - 1 });
  const active = new BlastState({ storage: fresh }, env);
  const first = await active.run();
  assert.equal(first.entries[0].results.facebook.id, '1234_987');
  assert.equal((await active.run()).action, 'nothing-new');
  assert.equal(requests.length, 1);
  assert.match(requests[0].url, /graph.facebook.com\/v24.0\/1234\/feed$/);
  assert.equal(requests[0].init.method, 'POST');
  assert.match(requests[0].init.body.get('link'), /writing\/story\/\?utm_source=facebook/);
  assert.match(requests[0].init.body.get('message'), /An article/);
  assert.equal((await active.run({ repost: 'youtube:abc' })).ok, false);
  assert.equal(requests.length, 1);
});

test('preflight checks identity without publishing or revealing tokens', async () => {
  const env = { FB_PAGE_ID: '1', FB_PAGE_ACCESS_TOKEN: 'fake-token', IG_USER_ID: '2',
    IG_ACCESS_TOKEN: 'fake-token', IG_GRAPH_HOST: 'graph.instagram.com', IG_USERNAME: 'owner',
    BUFFER_API_KEY: 'fake-token', BUFFER_X_CHANNEL_ID: 'x1', BUFFER_LINKEDIN_CHANNEL_ID: 'li1' };
  const check = await checkAccounts(['facebook','instagram','x','linkedin','threads'], env, async (url, init) => {
    assert.equal(init.headers.Authorization, 'Bearer fake-token');
    assert.ok(!url.includes('fake-token'));
    if (init.body) {
      const { query } = JSON.parse(init.body);
      assert.match(query, /^query /);
      return Response.json({ data: query.includes('organizations') ? { account: { organizations: [{ id: 'abc' }] } }
        : { channels: [{ id: 'x1', service: 'twitter' }, { id: 'li1', service: 'facebook' }] } });
    }
    return Response.json(url.includes('instagram') ? { user_id: '2', username: 'owner' } : { id: '3', category: 'Page' });
  });
  assert.deepEqual(check.map(r => r.ok), [false,true,true,false,false]);
  assert.ok(!JSON.stringify(check).includes('fake-token'));
});

test('Instagram Login keeps a rotated secret until its original is replaced', async t => {
  const { BlastState } = createSocialWorker({ templates });
  const storage = memory();
  const env = { LIVE_PLATFORMS: 'instagram', IG_GRAPH_HOST: 'graph.instagram.com', IG_USER_ID: '2', IG_ACCESS_TOKEN: 'original' };
  storage.put('instagram:token', { source: await digest('original'), refreshedAt: 0 });
  const engine = new BlastState({ storage }, env);
  const fetch = t.mock.method(globalThis, 'fetch', async url => {
    assert.match(url, /^https:\/\/graph.instagram.com\/refresh_access_token\?grant_type=ig_refresh_token/);
    return Response.json({ access_token: 'rotated' });
  });
  assert.equal((await engine.metaTokens(true)).IG_ACCESS_TOKEN, 'rotated');
  assert.equal((await engine.metaTokens(false)).IG_ACCESS_TOKEN, 'rotated');
  env.IG_ACCESS_TOKEN = 'replacement';
  assert.deepEqual(await engine.metaTokens(true), {});
  assert.equal(fetch.mock.callCount(), 1);
});
