import test from 'node:test';
import assert from 'node:assert/strict';
import { signAutomationRequest } from '../src/auth.mjs';
import { instagramPicture } from '../src/platforms.mjs';
import social, { BlastState } from '../../../sites/hey-this-is-andrew/automation/worker.mjs';
import newsletter from '../../../sites/hey-this-is-andrew/automation/newsletter-worker.mjs';
import { SUBSTACK_URL } from '../../../sites/hey-this-is-andrew/automation/publication.mjs';
import { cardUrl, fingerprint, selectedCard } from '../../../sites/hey-this-is-andrew/automation/instagram-cards.mjs';

const home = 'https://personal.test/';
const guid = 'substack:42';
const video = 'IZHdsNdnU5M';
const image = new Uint8Array([255,216,255,217]);
const secret = 'test-only-local-key';

async function fixture(t) {
  const item = { guid, title: 'Example', kind: 'article', categories: ['Article'], summary: 'Sample',
    link: home + 'writing/sample/', sourceUrl: SUBSTACK_URL + '/p/sample', pubDate: new Date(Date.now()-1000).toISOString(),
    imageUrl: home + 'raw.jpg', instagramCards: [] };
  for (const id of [undefined, video]) for (const ratio of ['4:3','3:4']) {
    const card = { kind: id ? 'video' : 'article', video: id, ratio, recommended: ratio === (id ? '4:3' : '3:4'), sha: await fingerprint(image) };
    card.url = await cardUrl(home, item, card);
    item.instagramCards.push(card);
    if (!id && card.recommended) item.instagramImageUrl = card.url;
  }
  const data = new Map([['seeded', { at: Date.now()-10000 }]]);
  const storage = { get: k => structuredClone(data.get(k)), put: (k,v) => data.set(k,structuredClone(v)) };
  const feed = { home, sourcePolicy: 'personal-releases-v1', items: [item] };
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    calls.push({ url, body: init.body });
    if (url.endsWith('/media')) return Response.json({ id: 'container' });
    if (url.includes('status_code')) return Response.json({ status_code: 'FINISHED' });
    if (url.endsWith('/media_publish')) return Response.json({ id: 'published' });
    if (url.includes('permalink')) return Response.json({ permalink: 'https://example.test/post' });
    throw new Error('No external I/O');
  });
  const env = { SITE_URL: home, AUTOMATION_ENABLED: 'true', LIVE_PLATFORMS: 'instagram',
    AUTOMATION_SECRET: secret, FUTURE_RELEASES_ONLY: 'true', IG_USER_ID: 'test', IG_ACCESS_TOKEN: 'test-token',
    SITE: { fetch: async r => r.url === home+'dispatch.json' ? Response.json(feed)
      : new Response(image, { headers: { 'content-type': 'image/jpeg' } }) },
    BLAST_STATE: { idFromName: name => name, get: () => state } };
  const state = new BlastState({ storage }, env);
  state.templates = structuredClone(state.templates);
  state.templates.templates.article[0].approved = true;
  const result = await state.run();
  assert.equal(result.entries[0].results.instagram.status, 'previewed');
  assert.equal(result.entries[0].results.instagram.picture, item.instagramImageUrl);
  assert.equal(calls.length, 0);
  async function request(options, signed = true) {
    const body = JSON.stringify({ action: 'review-instagram', guid, ...options });
    const headers = signed ? await signAutomationRequest(secret, body) : {};
    const response = await social.fetch(new Request(home+'instagram', { method: 'POST', headers, body }), env);
    return response.ok ? response.json() : response.status;
  }
  return { request, state, item, env, data, calls };
}

test('paused handlers cannot run signed, scheduled or misconfigured jobs', async () => {
  for (const handler of [social, newsletter]) {
    const env = { AUTOMATION_ENABLED: 'false', LIVE_PLATFORMS: 'instagram', CREATE_DRAFTS: 'true' };
    assert.equal((await handler.fetch(new Request(home), env)).status, 503);
    assert.equal(await handler.scheduled({}, env), undefined);
  }
});

for (const options of [{}, { video }, { video, ratio: '3:4' }, { ratio: '4:3' }]) {
  test('signed review and one matching Instagram payload ' + JSON.stringify(options), async t => {
    const { request, calls, item, data } = await fixture(t);
    assert.equal(await request(options, false), 403);
    const review = await request(options);
    assert.ok(review.ok, review.error);
    assert.equal(review.picture, item.instagramCards.find(c => c.video === options.video &&
      c.ratio === (options.ratio || (options.video ? '4:3' : '3:4'))).url);
    const approval = { ...options, action: 'approve-instagram', revision: review.revision };
    assert.equal(await request(approval, false), 403);
    assert.equal((await request({ ...approval, revision: 'invalid' })).ok, false);
    assert.equal(calls.length, 0);
    const prior = structuredClone(data.get('item:'+guid).platforms.facebook);
    const results = await Promise.all([request(approval), request(approval)]);
    assert.equal(results.filter(r => r.ok).length, 1);
    assert.deepEqual(calls[0].body.getAll('image_url'), [review.picture]);
    assert.equal(calls[0].body.get('caption'), review.caption);
    assert.equal(calls.filter(c => c.url.endsWith('/media_publish')).length, 1);
    assert.equal(calls.length, 4);
    assert.deepEqual(data.get('item:'+guid).platforms.facebook, prior);
  });
}

test('missing, mismatched, stale, unapproved and old artwork is blocked without raw fallback', async t => {
  const { item, calls, request, state, env, data } = await fixture(t);
  const { revision } = await request({});
  const approve = () => request({ action: 'approve-instagram', revision });
  assert.equal((await request({ video: 'notEmbedded' })).ok, false);
  assert.equal((await request({ ratio: 'both' })).ok, false);
  const original = structuredClone(item);
  for (const change of [{ instagramCards: [] }, { instagramImageUrl: item.imageUrl }, { summary: 'changed' },
    { sourceUrl: 'https://foreign.example/p/sample' }, { pubDate: '2000-01-01' }, { noSocial: true }]) {
    Object.assign(item, change);
    assert.equal((await approve()).ok, false);
    Object.assign(item, original);
  }
  assert.equal(await selectedCard(home, { ...item, guid: 'substack:99' }), null);
  assert.equal(instagramPicture({ requireInstagramCard: true, imageUrl: item.imageUrl }), null);
  const fetch = env.SITE.fetch;
  env.SITE.fetch = r => r.url.endsWith('.jpg') ? new Response('changed', { headers: { 'content-type': 'image/jpeg' } }) : fetch(r);
  assert.equal((await approve()).ok, false);
  env.SITE.fetch = fetch;
  state.templates.templates.article[0].approved = false;
  assert.equal((await approve()).ok, false);
  state.templates.templates.article[0].approved = true;
  data.get('item:'+guid).seeded = true;
  assert.equal((await approve()).ok, false);
  assert.equal(calls.length, 0);
});
